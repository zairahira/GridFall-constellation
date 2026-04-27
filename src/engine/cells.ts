import type { Cell, TileCell, TileColor } from './types';

export const createEmptyCell = (): Cell => ({ type: 'empty' });

export const createStoneCell = (): Cell => ({ type: 'stone' });

export const createTileCell = (color: TileColor, frozen = false): TileCell => ({
  type: 'tile',
  color,
  frozen,
  hp: frozen ? 2 : 1,
});

export const isTileCell = (cell: Cell): cell is TileCell => cell.type === 'tile';

export const isFrozenTile = (cell: Cell): cell is TileCell => isTileCell(cell) && cell.frozen;

export const isNormalTile = (cell: Cell): cell is TileCell => isTileCell(cell) && !cell.frozen;

export const cloneCell = (cell: Cell): Cell => {
  if (cell.type === 'tile') {
    return { ...cell };
  }

  return { ...cell };
};

export const cloneGrid = (grid: Cell[][]): Cell[][] => grid.map((row) => row.map(cloneCell));

