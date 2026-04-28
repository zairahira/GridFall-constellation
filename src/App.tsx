import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { trackEvent } from './analytics';
import { useGameAudio } from './audio';
import { createGameController, useGameController } from './controller';
import { computeStarsEarned, type Goal, type TileColor } from './engine';
import { starterLevels } from './levels';
import {
  loadProgress,
  loadSettings,
  saveProgress,
  saveSettings,
} from './persistence';
import { createMotionProfile, PixiBoard } from './renderer';
import { BoardOverlay, getLevelProgress } from './ui';

const SETTINGS_DEFAULTS = {
  soundEnabled: true,
  reducedMotion:
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  autoAdvance: false,
};

const getGoalSummary = (goal: Goal): string => {
  const movePart = `in ${goal.moves} move${goal.moves === 1 ? '' : 's'}`;
  if (typeof goal.tiles === 'number') {
    return `Clear ${goal.tiles} tile${goal.tiles === 1 ? '' : 's'} ${movePart}`;
  }
  if (goal.colors) {
    const colorParts = (Object.entries(goal.colors) as [TileColor, number][])
      .filter(([, n]) => typeof n === 'number')
      .map(([color, n]) => `${n} ${color}`);
    return `Clear ${colorParts.join(' and ')} ${movePart}`;
  }
  return `Use ${movePart}`;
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
  const { soundEnabled, reducedMotion, autoAdvance } = settings;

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

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveProgress({
      completedLevelIds: [...completedLevelIds],
      currentLevelId: snapshot.currentLevel.id ?? null,
      levelStars,
    });
  }, [completedLevelIds, levelStars, snapshot.currentLevel.id]);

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

  const handleReset = () => {
    trackEvent({ type: 'level_restart', levelId: snapshot.currentLevel.id! });
    startTransition(() => controller.resetLevel());
  };

  const handlePrevLevel = () => {
    const prevLevel = snapshot.levels[levelProgress.currentIndex - 1];
    if (!prevLevel?.id) return;
    startTransition(() => controller.loadLevel(prevLevel.id!));
  };

  const handleNextLevel = () => {
    const nextLevelId = levelProgress.nextLevel?.id;
    if (!nextLevelId) return;
    startTransition(() => controller.loadLevel(nextLevelId));
  };

  // Derived display values
  const { gameState } = snapshot;
  const {
    goal,
    colorsCleared,
    colorPopsRemaining,
    minGroupSize,
    movesLeft,
    tilesCleared,
  } = gameState;

  const tilesGoal = typeof goal.tiles === 'number' ? goal.tiles : null;
  const tileProgress = tilesGoal
    ? Math.min(100, (tilesCleared / tilesGoal) * 100)
    : 0;
  const hasPrevLevel = levelProgress.currentIndex > 0;

  type ColorChip = {
    color: TileColor;
    required: number;
    cleared: number;
    popsLeft: number | null;
  };

  const colorChips: ColorChip[] = goal.colors
    ? (Object.entries(goal.colors) as [TileColor, number][])
        .filter(([, n]) => typeof n === 'number')
        .map(([color, required]) => {
          const cleared = colorsCleared[color] ?? 0;
          const popLimit = colorPopsRemaining[color];
          const shortfall = required - cleared;
          const popsLeft =
            typeof popLimit === 'number' && popLimit < shortfall
              ? Math.max(0, popLimit)
              : null;
          return { color, required, cleared, popsLeft };
        })
    : [];

  const levelName =
    snapshot.currentLevel.name ?? snapshot.currentLevel.id ?? '';
  const currentLevelNumber = levelProgress.currentIndex + 1;
  const totalLevels = levelProgress.totalLevels;
  const goalSummary = getGoalSummary(goal);

  const chipNodes =
    colorChips.length > 0
      ? colorChips.map(({ color, required, cleared, popsLeft }) => {
          const done = cleared >= required;
          const blocked = !done && popsLeft === 0;
          return (
            <span
              key={color}
              className={`event-chip event-chip--${color}${
                done ? ' event-chip--done' : ''
              }${blocked ? ' event-chip--locked' : ''}`}
            >
              <span className="event-chip__label">{color}</span>
              <span className="event-chip__value">
                {Math.min(cleared, required)} / {required}
              </span>
              {!done && popsLeft !== null ? (
                <span className="event-chip__meta">{popsLeft} left</span>
              ) : null}
            </span>
          );
        })
      : null;

  const ruleNode =
    minGroupSize > 2 ? (
      <span className="event-chip event-chip--rule">
        groups {minGroupSize}+
      </span>
    ) : null;

  const progressNode = tilesGoal ? (
    <div className="goal-track" aria-hidden="true">
      <div className="goal-track__fill" style={{ width: `${tileProgress}%` }} />
    </div>
  ) : null;

  const showGoalText = !chipNodes && Boolean(tilesGoal);

  const navButtons = (
    <>
      <button
        className="action-button action-button--nav"
        disabled={!hasPrevLevel}
        onClick={handlePrevLevel}
        type="button"
        aria-label="Previous level"
      >
        ←
      </button>
      <button
        className="action-button action-button--secondary"
        onClick={handleReset}
        type="button"
      >
        Restart
      </button>
      <button
        className="action-button action-button--nav"
        disabled={!levelProgress.nextLevel}
        onClick={handleNextLevel}
        type="button"
        aria-label="Next level"
      >
        →
      </button>
    </>
  );

  return (
    <main className="app-shell app-shell--game">
      <section className="panel board-panel">
        <div className="top-bar" aria-hidden="true">
          <div className="top-bar__left">
            <span className="top-bar__level">
              {currentLevelNumber}/{totalLevels}
            </span>
            <strong className="top-bar__name">{levelName}</strong>
          </div>
          <div className="top-bar__moves">
            <span className="stat-label">Moves</span>
            <strong className="moves-display">{movesLeft}</strong>
          </div>
        </div>

        <div className="board-region">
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
            starsEarned={0}
            onReset={handleReset}
            onNextLevel={handleNextLevel}
          />
        </div>

        <aside className="side-region">
          <div className="side-block side-level">
            <span className="stat-label">
              Level {currentLevelNumber} / {totalLevels}
            </span>
            <strong className="side-level__name">{levelName}</strong>
          </div>

          <div className="side-block side-moves">
            <span className="stat-label">Moves Left</span>
            <strong className="moves-display">{movesLeft}</strong>
          </div>

          <div className="side-block side-goal">
            <span className="stat-label">Goal</span>
            {showGoalText ? (
              <p className="side-goal__text">{goalSummary}</p>
            ) : null}
            {progressNode}
            {chipNodes || ruleNode ? (
              <div className="chip-row">
                {chipNodes}
                {ruleNode}
              </div>
            ) : null}
          </div>

          <div className="side-block side-actions">
            <div className="action-row">{navButtons}</div>
          </div>
        </aside>

        <div className="mobile-footer">
          {progressNode}
          {chipNodes || ruleNode ? (
            <div className="chip-row">
              {chipNodes}
              {ruleNode}
            </div>
          ) : null}
          <div className="action-row">{navButtons}</div>
        </div>
      </section>
    </main>
  );
}

export default App;
