import type { GameState, LevelDefinition } from '../engine';

export interface LevelProgress {
  currentIndex: number;
  totalLevels: number;
  nextLevel: LevelDefinition | null;
}

export interface EndStateCopy {
  title: string;
  body: string;
}

export const getLevelProgress = (
  levels: LevelDefinition[],
  currentLevelId?: string,
): LevelProgress => {
  const currentIndex = Math.max(
    0,
    levels.findIndex((level) => level.id === currentLevelId),
  );
  const nextLevel = levels[currentIndex + 1] ?? null;

  return {
    currentIndex,
    totalLevels: levels.length,
    nextLevel,
  };
};

export const getEndStateCopy = (gameState: GameState): EndStateCopy => {
  if (gameState.status === 'win') {
    return {
      title: 'Level Cleared',
      body: `You cleared ${gameState.tilesCleared} tile${gameState.tilesCleared === 1 ? '' : 's'} and hit the goal before the board closed.`,
    };
  }

  if (gameState.endReason === 'no-legal-moves') {
    return {
      title: 'No Legal Groups',
      body: 'The board has no connected groups of normal tiles large enough to clear.',
    };
  }

  return {
    title: 'Moves Spent',
    body: 'You ran out of moves before reaching the goal.',
  };
};
