import { hasLegalMove } from './group';
import type { EndReason, GameStatus, Goal, Grid } from './types';

export interface GameStatusResult {
  status: GameStatus;
  endReason: EndReason;
}

export const evaluateGameStatus = (grid: Grid, tilesCleared: number, movesLeft: number, goal: Goal): GameStatusResult => {
  if (tilesCleared >= goal.tiles) {
    return {
      status: 'win',
      endReason: 'goal-reached',
    };
  }

  if (movesLeft === 0) {
    return {
      status: 'lose',
      endReason: 'moves-exhausted',
    };
  }

  if (!hasLegalMove(grid)) {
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

