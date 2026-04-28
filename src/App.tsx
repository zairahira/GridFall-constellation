import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { trackEvent } from './analytics';
import { useGameAudio } from './audio';
import { createGameController, useGameController } from './controller';
import {
  computeStarsEarned,
  TILE_COLORS,
  type Goal,
  type TileColor,
} from './engine';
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

  const colorGoals: { color: TileColor; required: number; cleared: number }[] =
    goal.colors
      ? (Object.entries(goal.colors) as [TileColor, number][])
          .filter(([, n]) => typeof n === 'number')
          .map(([color, required]) => ({
            color,
            required,
            cleared: colorsCleared[color] ?? 0,
          }))
      : [];

  const popLimits: { color: TileColor; remaining: number }[] =
    TILE_COLORS.filter(
      (color) => typeof colorPopsRemaining[color] === 'number',
    ).map((color) => ({
      color,
      remaining: Math.max(0, colorPopsRemaining[color] as number),
    }));

  const levelName =
    snapshot.currentLevel.name ?? snapshot.currentLevel.id ?? '';
  const currentLevelNumber = levelProgress.currentIndex + 1;
  const totalLevels = levelProgress.totalLevels;

  return (
    <main className="app-shell app-shell--game">
      <section className="panel board-panel">
        <div className="game-info-bar">
          <div className="game-info-bar__level">
            <span className="stat-label">
              Level {currentLevelNumber} / {totalLevels}
            </span>
            <strong>{levelName}</strong>
          </div>
          <div className="game-info-bar__goal">
            <span className="stat-label">Goal</span>
            <p>{getGoalSummary(goal)}</p>
          </div>
          <div className="game-info-bar__moves">
            <span className="stat-label">Moves Left</span>
            <strong className="moves-display">{movesLeft}</strong>
          </div>
        </div>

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
            starsEarned={0}
            onReset={handleReset}
            onNextLevel={handleNextLevel}
          />
        </div>

        {tilesGoal ? (
          <div className="goal-track" aria-hidden="true">
            <div
              className="goal-track__fill"
              style={{ width: `${tileProgress}%` }}
            />
          </div>
        ) : null}

        {colorGoals.length > 0 ? (
          <div className="game-chips">
            {colorGoals.map(({ color, required, cleared }) => (
              <span
                key={color}
                className={`event-chip event-chip--${color}${
                  cleared >= required ? ' event-chip--done' : ''
                }`}
              >
                {color}: {Math.min(cleared, required)} / {required}
              </span>
            ))}
          </div>
        ) : null}

        {popLimits.length > 0 ? (
          <div className="game-chips">
            {popLimits.map(({ color, remaining }) => (
              <span
                key={color}
                className={`event-chip event-chip--${color}${
                  remaining === 0 ? ' event-chip--locked' : ''
                }`}
              >
                {color}: {remaining} left
              </span>
            ))}
          </div>
        ) : null}

        {minGroupSize > 2 ? (
          <p className="game-rule">Groups of {minGroupSize}+ only</p>
        ) : null}

        <div className="game-footer">
          <div className="action-row">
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
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
