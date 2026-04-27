import { cloneGrid, createEmptyCell, isFrozenTile, isNormalTile } from './cells';
import { applyGravity } from './gravity';
import { getOrthogonalNeighbors, getGroupAt, isInBounds } from './group';
import { createGridFromLevel } from './level';
import { evaluateGameStatus } from './state';
import type { GameState, LevelDefinition, Position, TapResolution } from './types';

const createRejectedResolution = (state: GameState, rejectedReason: TapResolution['rejectedReason']): TapResolution => ({
  state,
  group: [],
  changed: false,
  rejectedReason,
  thawed: [],
  cracked: [],
  gravityMoves: [],
});

export const createGameState = (level: LevelDefinition): GameState => {
  const grid = createGridFromLevel(level);
  const tilesCleared = 0;
  const movesLeft = level.goal.moves;
  const { status, endReason } = evaluateGameStatus(grid, tilesCleared, movesLeft, level.goal);

  return {
    grid,
    goal: level.goal,
    tilesCleared,
    movesLeft,
    status,
    endReason,
    levelId: level.id,
    levelName: level.name,
  };
};

const positionKey = (position: Position): string => `${position.row},${position.col}`;

export const resolveTap = (state: GameState, position: Position): TapResolution => {
  if (state.status !== 'playing') {
    return createRejectedResolution(state, 'game-over');
  }

  if (!isInBounds(state.grid, position)) {
    return createRejectedResolution(state, 'out-of-bounds');
  }

  const tappedCell = state.grid[position.row][position.col];

  if (!isNormalTile(tappedCell)) {
    return createRejectedResolution(state, 'not-a-normal-tile');
  }

  const group = getGroupAt(state.grid, position);

  if (group.length < 2) {
    return createRejectedResolution(state, 'group-too-small');
  }

  const nextGrid = cloneGrid(state.grid);
  const hitCounts = new Map<string, number>();

  for (const tilePosition of group) {
    nextGrid[tilePosition.row][tilePosition.col] = createEmptyCell();

    for (const neighbor of getOrthogonalNeighbors(state.grid, tilePosition)) {
      if (!isFrozenTile(nextGrid[neighbor.row][neighbor.col])) {
        continue;
      }

      const key = positionKey(neighbor);
      hitCounts.set(key, (hitCounts.get(key) ?? 0) + 1);
    }
  }

  const thawed: Position[] = [];
  const cracked: TapResolution['cracked'] = [];

  for (const [key, hits] of hitCounts.entries()) {
    const [rowValue, colValue] = key.split(',');
    const row = Number(rowValue);
    const col = Number(colValue);
    const frozenTile = nextGrid[row][col];

    if (!isFrozenTile(frozenTile)) {
      continue;
    }

    const remainingHp = frozenTile.hp - hits;

    if (remainingHp <= 0) {
      nextGrid[row][col] = {
        ...frozenTile,
        frozen: false,
        hp: 1,
      };
      thawed.push({ row, col });
      continue;
    }

    nextGrid[row][col] = {
      ...frozenTile,
      hp: remainingHp,
    };
    cracked.push({ row, col, remainingHp });
  }

  const gravityResult = applyGravity(nextGrid);
  const tilesCleared = state.tilesCleared + group.length;
  const movesLeft = state.movesLeft - 1;
  const statusResult = evaluateGameStatus(gravityResult.grid, tilesCleared, movesLeft, state.goal);

  return {
    state: {
      ...state,
      grid: gravityResult.grid,
      tilesCleared,
      movesLeft,
      status: statusResult.status,
      endReason: statusResult.endReason,
    },
    group,
    changed: true,
    thawed,
    cracked,
    gravityMoves: gravityResult.movedTiles,
  };
};

