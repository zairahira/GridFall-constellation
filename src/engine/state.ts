import { hasLegalMove } from './group';
import type {
  ColorCount,
  EndReason,
  GameStatus,
  Goal,
  Grid,
  TileColor,
} from './types';

export interface GameStatusResult {
  status: GameStatus;
  endReason: EndReason;
}

export interface GameStatusInput {
  grid: Grid;
  tilesCleared: number;
  colorsCleared: Record<TileColor, number>;
  movesLeft: number;
  goal: Goal;
  minGroupSize: number;
}

const isGoalSatisfied = (
  tilesCleared: number,
  colorsCleared: Record<TileColor, number>,
  goal: Goal,
): boolean => {
  let hasRequirement = false;

  if (typeof goal.tiles === 'number') {
    hasRequirement = true;
    if (tilesCleared < goal.tiles) {
      return false;
    }
  }

  if (goal.colors) {
    for (const [color, required] of Object.entries(goal.colors) as [
      TileColor,
      number,
    ][]) {
      if (typeof required !== 'number') continue;
      hasRequirement = true;
      if ((colorsCleared[color] ?? 0) < required) {
        return false;
      }
    }
  }

  return hasRequirement;
};

export const computeStarsEarned = (
  movesLeft: number,
  stars: { three: number; two: number } | undefined,
): number => {
  if (!stars) return 0;
  if (movesLeft >= stars.three) return 3;
  if (movesLeft >= stars.two) return 2;
  return 1;
};

export const isColorLimitExhausted = (popsRemaining: ColorCount): boolean => {
  for (const value of Object.values(popsRemaining)) {
    if (typeof value === 'number' && value <= 0) {
      return true;
    }
  }
  return false;
};

export const evaluateGameStatus = (
  input: GameStatusInput,
): GameStatusResult => {
  if (isGoalSatisfied(input.tilesCleared, input.colorsCleared, input.goal)) {
    return {
      status: 'win',
      endReason: 'goal-reached',
    };
  }

  if (input.movesLeft === 0) {
    return {
      status: 'lose',
      endReason: 'moves-exhausted',
    };
  }

  if (!hasLegalMove(input.grid, input.minGroupSize)) {
    return {
      status: 'lose',
      endReason: 'no-legal-moves',
    };
  }

  return {
    status: 'playing',
    endReason: null,
  };
};
