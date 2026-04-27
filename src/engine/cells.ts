import type { Cell, TileCell, TileColor } from './types';

export const createEmptyCell = (): Cell => ({ type: 'empty' });

export const createStoneCell = (): Cell => ({ type: 'stone' });

export const createTileCell = (
  color: TileColor,
  frozen = false,
  hp?: number,
): TileCell => {
  const resolvedHp = hp ?? (frozen ? 2 : 1);
  return {
    type: 'tile',
    color,
    frozen,
    hp: resolvedHp,
    maxHp: resolvedHp,
  };
};

export const isTileCell = (cell: Cell): cell is TileCell =>
  cell.type === 'tile';

export const isFrozenTile = (cell: Cell): cell is TileCell =>
  isTileCell(cell) && cell.frozen;

export const isNormalTile = (cell: Cell): cell is TileCell =>
  isTileCell(cell) && !cell.frozen;

export const cloneCell = (cell: Cell): Cell => {
  if (cell.type === 'tile') {
    return { ...cell };
  }

  return { ...cell };
};

export const cloneGrid = (grid: Cell[][]): Cell[][] =>
  grid.map((row) => row.map(cloneCell));
