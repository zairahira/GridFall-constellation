import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { trackEvent } from './analytics';
import { useGameAudio } from './audio';
import {
  createGameController,
  useGameController,
  type GameControllerEvent,
} from './controller';
import { computeStarsEarned, type TapResolution } from './engine';
import { starterLevels } from './levels';
import {
  loadProgress,
  loadSettings,
  saveProgress,
  saveSettings,
} from './persistence';
import { createMotionProfile, PixiBoard } from './renderer';
import {
  BoardOverlay,
  HudPanel,
  LevelDebugPanel,
  SettingsPanel,
  getLevelProgress,
} from './ui';

const SETTINGS_DEFAULTS = {
  soundEnabled: true,
  reducedMotion:
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  autoAdvance: false,
  showEventFeed: true,
  showDebugPanel: false,
};

const REJECTION_LABELS: Record<string, string> = {
  'out-of-bounds': 'Out of bounds.',
  'not-a-normal-tile': 'Tap a normal tile.',
  'group-too-small': 'Group too small.',
  'color-limit-exceeded': 'Color pop limit reached.',
  'game-over': 'Game over.',
};

const getResolutionLabel = (resolution: TapResolution | null): string => {
  if (!resolution) {
    return 'Tap any connected group of normal tiles.';
  }

  if (!resolution.changed) {
    const reason = resolution.rejectedReason ?? 'unknown';
    return REJECTION_LABELS[reason] ?? `Rejected: ${reason}.`;
  }

  return [
    `Cleared ${resolution.group.length} tile(s)`,
    resolution.thawed.length > 0 ? `thawed ${resolution.thawed.length}` : null,
    resolution.cracked.length > 0
      ? `cracked ${resolution.cracked.length}`
      : null,
    resolution.gravityMoves.length > 0
      ? `moved ${resolution.gravityMoves.length}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
};

const getEventLabel = (events: GameControllerEvent[]): string => {
  if (events.length === 0) {
    return 'No controller events pending.';
  }

  return events
    .map((event) => {
      switch (event.type) {
        case 'clear':
          return `clear ${event.group.length}`;
        case 'crack':
          return `crack ${event.tiles.length + event.thawed.length}`;
        case 'fall':
          return `fall ${event.moves.length}`;
        case 'win':
          return 'win';
        case 'lose':
          return `lose (${event.reason})`;
      }
    })
    .join(' · ');
};

function App() {
  const controller = useMemo(() => {
    const { currentLevelId } = loadProgress();
    const validId = starterLevels.find((l) => l.id === currentLevelId)?.id;
    return createGameController(starterLevels, validId ?? starterLevels[0].id);
  }, []);

  const snapshot = useGameController(controller);

  const [settings, setSettings] = useState(() =>
    loadSettings(SETTINGS_DEFAULTS),
  );
  const {
    soundEnabled,
    reducedMotion,
    autoAdvance,
    showEventFeed,
    showDebugPanel,
  } = settings;

  const [completedLevelIds, setCompletedLevelIds] = useState<Set<string>>(
    () => new Set(loadProgress().completedLevelIds),
  );

  const [levelStars, setLevelStars] = useState<Record<string, number>>(
    () => loadProgress().levelStars,
  );

  const autoAdvanceKeyRef = useRef<string | null>(null);
  const lastEndKeyRef = useRef('');

  const motionProfile = useMemo(
    () => createMotionProfile(reducedMotion),
    [reducedMotion],
  );
  const levelProgress = useMemo(
    () => getLevelProgress(snapshot.levels, snapshot.currentLevel.id),
    [snapshot.currentLevel.id, snapshot.levels],
  );

  // Persist settings whenever they change
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Persist progress whenever completed set or current level changes
  useEffect(() => {
    saveProgress({
      completedLevelIds: [...completedLevelIds],
      currentLevelId: snapshot.currentLevel.id ?? null,
      levelStars,
    });
  }, [completedLevelIds, levelStars, snapshot.currentLevel.id]);

  // Analytics: level_start on level change
  const prevLevelIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (snapshot.currentLevel.id === prevLevelIdRef.current) return;
    prevLevelIdRef.current = snapshot.currentLevel.id;
    trackEvent({
      type: 'level_start',
      levelId: snapshot.currentLevel.id!,
      levelName: snapshot.currentLevel.name,
    });
  }, [snapshot.currentLevel.id]);

  // Analytics + progress: detect win/lose at end of each turn
  useEffect(() => {
    const status = snapshot.gameState.status;
    if (status === 'playing') return;

    const endKey = `${snapshot.currentLevel.id}:${snapshot.turnId}`;
    if (endKey === lastEndKeyRef.current) return;
    lastEndKeyRef.current = endKey;

    const movesUsed =
      snapshot.gameState.goal.moves - snapshot.gameState.movesLeft;

    if (status === 'win') {
      const levelId = snapshot.currentLevel.id!;
      const earned = computeStarsEarned(
        snapshot.gameState.movesLeft,
        snapshot.gameState.stars,
      );
      setCompletedLevelIds((prev) => {
        if (prev.has(levelId)) return prev;
        const next = new Set(prev);
        next.add(levelId);
        return next;
      });
      if (earned > 0) {
        setLevelStars((prev) => {
          const previousBest = prev[levelId] ?? 0;
          if (earned <= previousBest) return prev;
          return { ...prev, [levelId]: earned };
        });
      }
      trackEvent({
        type: 'level_complete',
        levelId,
        movesUsed,
        tilesCleared: snapshot.gameState.tilesCleared,
      });
    } else {
      trackEvent({
        type: 'level_fail',
        levelId: snapshot.currentLevel.id!,
        reason: snapshot.gameState.endReason ?? 'unknown',
        movesUsed,
        tilesCleared: snapshot.gameState.tilesCleared,
      });
    }
  }, [snapshot.turnId, snapshot.gameState.status, snapshot.currentLevel.id]);

  useGameAudio({ enabled: soundEnabled, snapshot, motionProfile });

  // Unlock input after animation completes
  useEffect(() => {
    if (!snapshot.inputLocked) return;
    const timerId = window.setTimeout(
      () => controller.completeTurn(),
      motionProfile.unlockDelayMs,
    );
    return () => window.clearTimeout(timerId);
  }, [
    controller,
    motionProfile.unlockDelayMs,
    snapshot.inputLocked,
    snapshot.turnId,
  ]);

  // Auto-advance to next level after win
  useEffect(() => {
    const nextLevelId = levelProgress.nextLevel?.id;
    if (snapshot.gameState.status !== 'win' || !autoAdvance || !nextLevelId)
      return;

    const key = `${snapshot.currentLevel.id}:${snapshot.turnId}`;
    if (autoAdvanceKeyRef.current === key) return;
    autoAdvanceKeyRef.current = key;

    const timerId = window.setTimeout(() => {
      startTransition(() => controller.loadLevel(nextLevelId));
    }, 1400);

    return () => window.clearTimeout(timerId);
  }, [
    autoAdvance,
    controller,
    levelProgress.nextLevel,
    snapshot.currentLevel.id,
    snapshot.gameState.status,
    snapshot.turnId,
  ]);

  const set = <K extends keyof typeof settings>(
    key: K,
    value: (typeof settings)[K],
  ) => setSettings((prev) => ({ ...prev, [key]: value }));

  const handleReset = () => {
    trackEvent({ type: 'level_restart', levelId: snapshot.currentLevel.id! });
    startTransition(() => controller.resetLevel());
  };

  const handleLevelChange = (levelId: string) => {
    startTransition(() => controller.loadLevel(levelId));
  };

  const handleNextLevel = () => {
    const nextLevelId = levelProgress.nextLevel?.id;
    if (!nextLevelId) return;
    startTransition(() => controller.loadLevel(nextLevelId));
  };

  return (
    <main className="app-shell app-shell--game">
      <div className="shell-sidebar">
        <HudPanel
          snapshot={snapshot}
          currentLevelNumber={levelProgress.currentIndex + 1}
          totalLevels={levelProgress.totalLevels}
          completedCount={completedLevelIds.size}
          completedLevelIds={completedLevelIds}
          levelStars={levelStars}
          nextLevel={levelProgress.nextLevel}
          resolutionLabel={getResolutionLabel(snapshot.lastResolution)}
          eventLabel={getEventLabel(snapshot.pendingEvents)}
          onLevelChange={handleLevelChange}
          onReset={handleReset}
          onNextLevel={handleNextLevel}
        />
        <SettingsPanel
          soundEnabled={soundEnabled}
          reducedMotion={reducedMotion}
          autoAdvance={autoAdvance}
          showEventFeed={showEventFeed}
          showDebugPanel={showDebugPanel}
          onSoundEnabledChange={(v) => set('soundEnabled', v)}
          onReducedMotionChange={(v) => set('reducedMotion', v)}
          onAutoAdvanceChange={(v) => set('autoAdvance', v)}
          onShowEventFeedChange={(v) => set('showEventFeed', v)}
          onShowDebugPanelChange={(v) => set('showDebugPanel', v)}
        />
      </div>

      <section className="panel board-panel">
        <div className="board-stage-wrap">
          <PixiBoard
            snapshot={snapshot}
            onCellTap={({ row, col }) => controller.tapCell({ row, col })}
            onTurnAnimationComplete={() => controller.completeTurn()}
            motionProfile={motionProfile}
          />
          <BoardOverlay
            gameState={snapshot.gameState}
            currentLevelName={
              snapshot.currentLevel.name ??
              snapshot.currentLevel.id ??
              'Current Level'
            }
            nextLevel={levelProgress.nextLevel}
            starsEarned={
              snapshot.currentLevel.id
                ? (levelStars[snapshot.currentLevel.id] ?? 0)
                : 0
            }
            onReset={handleReset}
            onNextLevel={handleNextLevel}
          />
        </div>
        {showEventFeed ? (
          <div className="board-feed">
            <span className="stat-label">Controller Feed</span>
            <p>{getEventLabel(snapshot.pendingEvents)}</p>
          </div>
        ) : null}
      </section>

      {showDebugPanel ? (
        <LevelDebugPanel level={snapshot.currentLevel} />
      ) : null}
    </main>
  );
}

export default App;
