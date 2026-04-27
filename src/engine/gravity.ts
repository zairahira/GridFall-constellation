import { cloneGrid, createEmptyCell } from './cells';
import type { Cell, GravityMove, Grid } from './types';

export interface GravityResult {
  grid: Grid;
  movedTiles: GravityMove[];
}

export const applyGravity = (grid: Grid): GravityResult => {
  const nextGrid = cloneGrid(grid);
  const movedTiles: GravityMove[] = [];
  const rows = nextGrid.length;
  const cols = nextGrid[0].length;

  for (let col = 0; col < cols; col += 1) {
    let writeRow = rows - 1;

    for (let row = rows - 1; row >= 0; row -= 1) {
      const cell = nextGrid[row][col];

      if (cell.type === 'stone') {
        writeRow = row - 1;
        continue;
      }

      if (cell.type !== 'tile') {
        continue;
      }

      if (row !== writeRow) {
        const movedCell: Cell = { ...cell };
        nextGrid[writeRow][col] = movedCell;
        nextGrid[row][col] = createEmptyCell();
        movedTiles.push({
          col,
          fromRow: row,
          toRow: writeRow,
          distance: writeRow - row,
        });
      }

      writeRow -= 1;
    }
  }

  return { grid: nextGrid, movedTiles };
};

