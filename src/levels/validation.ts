import { createGridFromLevel, hasLegalMove, type CellCode, type LevelDefinition } from '../engine';

const VALID_JSON_CELL_CODES = new Set<CellCode>(['', 's', 'b', 'g', 'p', 'y', 'r', 'fb', 'fg', 'fp', 'fy', 'fr', null]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const parsePositiveInteger = (value: unknown, label: string): number => {
  if (!Number.isInteger(value) || (value as number) <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }

  return value as number;
};

const parseOptionalString = (value: unknown, label: string): string | undefined => {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string when provided.`);
  }

  return value;
};

const parseCellCodeValue = (value: unknown, label: string): Exclude<CellCode, undefined> => {
  if ((typeof value === 'string' || value === null) && VALID_JSON_CELL_CODES.has(value)) {
    return value;
  }

  throw new Error(`${label} contains an invalid cell code: ${String(value)}.`);
};

const countClearableCells = (level: LevelDefinition): number =>
  level.grid.cells.flat().filter((cellCode) => cellCode !== '' && cellCode !== null && cellCode !== 's').length;

export const normalizeLevelDefinition = (rawLevel: unknown, source = 'level'): LevelDefinition => {
  if (!isRecord(rawLevel)) {
    throw new Error(`${source} must be an object.`);
  }

  if (!isRecord(rawLevel.grid)) {
    throw new Error(`${source}.grid must be an object.`);
  }

  if (!isRecord(rawLevel.goal)) {
    throw new Error(`${source}.goal must be an object.`);
  }

  if (!Array.isArray(rawLevel.grid.cells)) {
    throw new Error(`${source}.grid.cells must be a 2D array.`);
  }

  const rows = parsePositiveInteger(rawLevel.grid.rows, `${source}.grid.rows`);
  const cols = parsePositiveInteger(rawLevel.grid.cols, `${source}.grid.cols`);
  const tiles = parsePositiveInteger(rawLevel.goal.tiles, `${source}.goal.tiles`);
  const moves = parsePositiveInteger(rawLevel.goal.moves, `${source}.goal.moves`);

  if (rawLevel.grid.cells.length !== rows) {
    throw new Error(`${source}.grid.cells must contain exactly ${rows} row(s).`);
  }

  const cells = rawLevel.grid.cells.map((row, rowIndex) => {
    if (!Array.isArray(row)) {
      throw new Error(`${source}.grid.cells[${rowIndex}] must be an array.`);
    }

    if (row.length !== cols) {
      throw new Error(`${source}.grid.cells[${rowIndex}] must contain exactly ${cols} column(s).`);
    }

    return row.map((cellValue, colIndex) =>
      parseCellCodeValue(cellValue, `${source}.grid.cells[${rowIndex}][${colIndex}]`),
    );
  });

  const level: LevelDefinition = {
    id: parseOptionalString(rawLevel.id, `${source}.id`),
    name: parseOptionalString(rawLevel.name, `${source}.name`),
    grid: {
      rows,
      cols,
      cells,
    },
    goal: {
      tiles,
      moves,
    },
  };

  const clearableTiles = countClearableCells(level);

  if (level.goal.tiles > clearableTiles) {
    throw new Error(`${source}.goal.tiles exceeds the clearable tile count of ${clearableTiles}.`);
  }

  if (!hasLegalMove(createGridFromLevel(level))) {
    throw new Error(`${source} must contain at least one legal first move.`);
  }

  return level;
};

