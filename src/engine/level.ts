import { createEmptyCell, createStoneCell, createTileCell } from './cells';
import type { Cell, CellCode, Grid, LevelDefinition, TileColor } from './types';

const NORMAL_TILE_CODES = new Set<NonNullable<CellCode>>([
  'b',
  'g',
  'p',
  'y',
  'r',
  'o',
  'c',
]);
const FROZEN_TILE_CODES = new Set<NonNullable<CellCode>>([
  'fb',
  'fg',
  'fp',
  'fy',
  'fr',
  'fo',
  'fc',
]);
const TRIPLE_FROZEN_TILE_CODES = new Set<NonNullable<CellCode>>([
  'ffb',
  'ffg',
  'ffp',
  'ffy',
  'ffr',
  'ffo',
  'ffc',
]);

const COLOR_BY_CODE: Record<string, TileColor> = {
  b: 'blue',
  g: 'green',
  p: 'purple',
  y: 'yellow',
  r: 'red',
  o: 'orange',
  c: 'cyan',
};

export const parseCellCode = (code: CellCode): Cell => {
  if (code == null || code === '') {
    return createEmptyCell();
  }

  if (code === 's') {
    return createStoneCell();
  }

  if (NORMAL_TILE_CODES.has(code)) {
    return createTileCell(COLOR_BY_CODE[code], false);
  }

  if (FROZEN_TILE_CODES.has(code)) {
    return createTileCell(COLOR_BY_CODE[code.slice(1)], true, 2);
  }

  if (TRIPLE_FROZEN_TILE_CODES.has(code)) {
    return createTileCell(COLOR_BY_CODE[code.slice(2)], true, 3);
  }

  throw new Error(`Unsupported cell code: ${String(code)}`);
};

const validatePositiveInteger = (value: number, label: string): void => {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
};

export const createGridFromLevel = (level: LevelDefinition): Grid => {
  validatePositiveInteger(level.grid.rows, 'grid.rows');
  validatePositiveInteger(level.grid.cols, 'grid.cols');
  validatePositiveInteger(level.goal.moves, 'goal.moves');

  if (level.grid.cells.length !== level.grid.rows) {
    throw new Error(
      `Expected ${level.grid.rows} rows but received ${level.grid.cells.length}.`,
    );
  }

  return level.grid.cells.map((row, rowIndex) => {
    if (row.length !== level.grid.cols) {
      throw new Error(
        `Row ${rowIndex} expected ${level.grid.cols} columns but received ${row.length}.`,
      );
    }

    return row.map(parseCellCode);
  });
};
