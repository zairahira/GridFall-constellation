import {
  cloneGrid,
  createEmptyCell,
  isFrozenTile,
  isNormalTile,
} from './cells';
import { applyGravity } from './gravity';
import { getOrthogonalNeighbors, getGroupAt, isInBounds } from './group';
import { createGridFromLevel } from './level';
import { evaluateGameStatus } from './state';
import {
  TILE_COLORS,
  type ColorCount,
  type GameState,
  type LevelDefinition,
  type Position,
  type TapResolution,
  type TileColor,
} from './types';

const createRejectedResolution = (
  state: GameState,
  rejectedReason: TapResolution['rejectedReason'],
): TapResolution => ({
  state,
  group: [],
  changed: false,
  rejectedReason,
  thawed: [],
  cracked: [],
  gravityMoves: [],
});

const createEmptyColorTally = (): Record<TileColor, number> => ({
  blue: 0,
  green: 0,
  purple: 0,
  yellow: 0,
  red: 0,
});

const cloneColorCount = (counts: ColorCount): ColorCount => {
  const clone: ColorCount = {};
  for (const color of TILE_COLORS) {
    if (typeof counts[color] === 'number') {
      clone[color] = counts[color];
    }
  }
  return clone;
};

export const createGameState = (level: LevelDefinition): GameState => {
  const grid = createGridFromLevel(level);
  const tilesCleared = 0;
  const colorsCleared = createEmptyColorTally();
  const movesLeft = level.goal.moves;
  const minGroupSize = level.rules?.minGroupSize ?? 2;
  const limits = level.limits ?? {};
  const colorPopsRemaining: ColorCount = limits.popsByColor
    ? cloneColorCount(limits.popsByColor)
    : {};

  const { status, endReason } = evaluateGameStatus({
    grid,
    tilesCleared,
    colorsCleared,
    movesLeft,
    goal: level.goal,
    minGroupSize,
  });

  return {
    grid,
    goal: level.goal,
    limits,
    minGroupSize,
    stars: level.stars,
    tilesCleared,
    colorsCleared,
    colorPopsRemaining,
    movesLeft,
    status,
    endReason,
    levelId: level.id,
    levelName: level.name,
  };
};

const positionKey = (position: Position): string =>
  `${position.row},${position.col}`;

export const resolveTap = (
  state: GameState,
  position: Position,
): TapResolution => {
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

  if (group.length < state.minGroupSize) {
    return createRejectedResolution(state, 'group-too-small');
  }

  const groupColor = tappedCell.color;
  const popLimit = state.colorPopsRemaining[groupColor];

  if (typeof popLimit === 'number' && group.length > popLimit) {
    return createRejectedResolution(state, 'color-limit-exceeded');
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
        maxHp: 1,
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
  const colorsCleared: Record<TileColor, number> = { ...state.colorsCleared };
  colorsCleared[groupColor] = (colorsCleared[groupColor] ?? 0) + group.length;
  const colorPopsRemaining: ColorCount = { ...state.colorPopsRemaining };
  if (typeof colorPopsRemaining[groupColor] === 'number') {
    colorPopsRemaining[groupColor] =
      (colorPopsRemaining[groupColor] as number) - group.length;
  }
  const movesLeft = state.movesLeft - 1;
  const statusResult = evaluateGameStatus({
    grid: gravityResult.grid,
    tilesCleared,
    colorsCleared,
    movesLeft,
    goal: state.goal,
    minGroupSize: state.minGroupSize,
  });

  return {
    state: {
      ...state,
      grid: gravityResult.grid,
      tilesCleared,
      colorsCleared,
      colorPopsRemaining,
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
