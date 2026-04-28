import {
  createGridFromLevel,
  hasLegalMove,
  TILE_COLORS,
  type CellCode,
  type ColorCount,
  type LevelDefinition,
  type LevelLimits,
  type LevelRules,
  type LevelStars,
  type TileColor,
} from '../engine';

const CODE_TO_COLOR: Record<string, TileColor> = {
  b: 'blue',
  g: 'green',
  p: 'purple',
  y: 'yellow',
  r: 'red',
  o: 'orange',
  c: 'cyan',
};

const VALID_JSON_CELL_CODES = new Set<CellCode>([
  '',
  's',
  'b',
  'g',
  'p',
  'y',
  'r',
  'o',
  'c',
  'fb',
  'fg',
  'fp',
  'fy',
  'fr',
  'fo',
  'fc',
  'ffb',
  'ffg',
  'ffp',
  'ffy',
  'ffr',
  'ffo',
  'ffc',
  null,
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const parsePositiveInteger = (value: unknown, label: string): number => {
  if (!Number.isInteger(value) || (value as number) <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }

  return value as number;
};

const parseNonNegativeInteger = (value: unknown, label: string): number => {
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new Error(`${label} must be a non-negative integer.`);
  }

  return value as number;
};

const parseOptionalString = (
  value: unknown,
  label: string,
): string | undefined => {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string when provided.`);
  }

  return value;
};

const parseCellCodeValue = (
  value: unknown,
  label: string,
): Exclude<CellCode, undefined> => {
  if (
    (typeof value === 'string' || value === null) &&
    VALID_JSON_CELL_CODES.has(value as CellCode)
  ) {
    return value as Exclude<CellCode, undefined>;
  }

  throw new Error(`${label} contains an invalid cell code: ${String(value)}.`);
};

const parseColorCount = (value: unknown, label: string): ColorCount => {
  if (!isRecord(value)) {
    throw new Error(
      `${label} must be an object mapping colors to positive integers.`,
    );
  }

  const result: ColorCount = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!TILE_COLORS.includes(key as TileColor)) {
      throw new Error(`${label}.${key} is not a valid tile color.`);
    }
    result[key as TileColor] = parsePositiveInteger(entry, `${label}.${key}`);
  }
  return result;
};

const countClearableCells = (level: LevelDefinition): number =>
  level.grid.cells
    .flat()
    .filter(
      (cellCode) => cellCode !== '' && cellCode !== null && cellCode !== 's',
    ).length;

const countCellsByColor = (
  level: LevelDefinition,
): Record<TileColor, number> => {
  const tally: Record<TileColor, number> = {
    blue: 0,
    green: 0,
    purple: 0,
    yellow: 0,
    red: 0,
    orange: 0,
    cyan: 0,
  };

  for (const code of level.grid.cells.flat()) {
    if (code == null || code === '' || code === 's') continue;
    const colorKey = code.replace(/^f+/, '');
    const color = CODE_TO_COLOR[colorKey];
    if (color) {
      tally[color] += 1;
    }
  }

  return tally;
};

const parseGoal = (
  rawGoal: Record<string, unknown>,
  source: string,
): LevelDefinition['goal'] => {
  const moves = parsePositiveInteger(rawGoal.moves, `${source}.goal.moves`);

  const tiles =
    rawGoal.tiles !== undefined
      ? parsePositiveInteger(rawGoal.tiles, `${source}.goal.tiles`)
      : undefined;

  const colors =
    rawGoal.colors !== undefined
      ? parseColorCount(rawGoal.colors, `${source}.goal.colors`)
      : undefined;

  if (tiles === undefined && (!colors || Object.keys(colors).length === 0)) {
    throw new Error(`${source}.goal must specify tiles, colors, or both.`);
  }

  return { moves, tiles, colors };
};

const parseLimits = (raw: unknown, source: string): LevelLimits | undefined => {
  if (raw === undefined) return undefined;
  if (!isRecord(raw)) {
    throw new Error(`${source}.limits must be an object.`);
  }

  const limits: LevelLimits = {};
  if (raw.popsByColor !== undefined) {
    limits.popsByColor = parseColorCount(
      raw.popsByColor,
      `${source}.limits.popsByColor`,
    );
  }
  return limits;
};

const parseRules = (raw: unknown, source: string): LevelRules | undefined => {
  if (raw === undefined) return undefined;
  if (!isRecord(raw)) {
    throw new Error(`${source}.rules must be an object.`);
  }

  const rules: LevelRules = {};
  if (raw.minGroupSize !== undefined) {
    const value = parsePositiveInteger(
      raw.minGroupSize,
      `${source}.rules.minGroupSize`,
    );
    if (value < 2) {
      throw new Error(`${source}.rules.minGroupSize must be at least 2.`);
    }
    rules.minGroupSize = value;
  }
  return rules;
};

const parseStars = (raw: unknown, source: string): LevelStars | undefined => {
  if (raw === undefined) return undefined;
  if (!isRecord(raw)) {
    throw new Error(`${source}.stars must be an object.`);
  }

  const three = parseNonNegativeInteger(raw.three, `${source}.stars.three`);
  const two = parseNonNegativeInteger(raw.two, `${source}.stars.two`);

  if (three < two) {
    throw new Error(
      `${source}.stars.three must be greater than or equal to stars.two.`,
    );
  }

  return { three, two };
};

export const normalizeLevelDefinition = (
  rawLevel: unknown,
  source = 'level',
): LevelDefinition => {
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

  if (rawLevel.grid.cells.length !== rows) {
    throw new Error(
      `${source}.grid.cells must contain exactly ${rows} row(s).`,
    );
  }

  const cells = rawLevel.grid.cells.map((row, rowIndex) => {
    if (!Array.isArray(row)) {
      throw new Error(`${source}.grid.cells[${rowIndex}] must be an array.`);
    }

    if (row.length !== cols) {
      throw new Error(
        `${source}.grid.cells[${rowIndex}] must contain exactly ${cols} column(s).`,
      );
    }

    return row.map((cellValue, colIndex) =>
      parseCellCodeValue(
        cellValue,
        `${source}.grid.cells[${rowIndex}][${colIndex}]`,
      ),
    );
  });

  const goal = parseGoal(rawLevel.goal, source);
  const limits = parseLimits(rawLevel.limits, source);
  const rules = parseRules(rawLevel.rules, source);
  const stars = parseStars(rawLevel.stars, source);

  if (stars && (stars.three > goal.moves || stars.two > goal.moves)) {
    throw new Error(
      `${source}.stars thresholds must be at most goal.moves (${goal.moves}).`,
    );
  }

  const level: LevelDefinition = {
    id: parseOptionalString(rawLevel.id, `${source}.id`),
    name: parseOptionalString(rawLevel.name, `${source}.name`),
    grid: {
      rows,
      cols,
      cells,
    },
    goal,
    limits,
    rules,
    stars,
  };

  const clearableTiles = countClearableCells(level);

  if (typeof goal.tiles === 'number' && goal.tiles > clearableTiles) {
    throw new Error(
      `${source}.goal.tiles exceeds the clearable tile count of ${clearableTiles}.`,
    );
  }

  if (goal.colors) {
    const cellsByColor = countCellsByColor(level);
    for (const [color, required] of Object.entries(goal.colors) as [
      TileColor,
      number,
    ][]) {
      if (typeof required !== 'number') continue;
      if (required > cellsByColor[color]) {
        throw new Error(
          `${source}.goal.colors.${color} requires ${required} but only ${cellsByColor[color]} ${color} tile(s) exist.`,
        );
      }
    }
  }

  if (limits?.popsByColor) {
    const cellsByColor = countCellsByColor(level);
    for (const [color, popsAllowed] of Object.entries(limits.popsByColor) as [
      TileColor,
      number,
    ][]) {
      if (typeof popsAllowed !== 'number') continue;
      if (popsAllowed > cellsByColor[color]) {
        throw new Error(
          `${source}.limits.popsByColor.${color} of ${popsAllowed} is impossible: only ${cellsByColor[color]} ${color} tile(s) exist.`,
        );
      }
    }
  }

  const minGroupSize = rules?.minGroupSize ?? 2;
  if (!hasLegalMove(createGridFromLevel(level), minGroupSize)) {
    throw new Error(`${source} must contain at least one legal first move.`);
  }

  return level;
};
