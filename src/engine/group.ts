import { isNormalTile } from './cells';
import type { Grid, Position } from './types';

const NEIGHBOR_STEPS = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

export const isInBounds = (grid: Grid, position: Position): boolean =>
  position.row >= 0 &&
  position.row < grid.length &&
  position.col >= 0 &&
  position.col < grid[0].length;

export const getOrthogonalNeighbors = (
  grid: Grid,
  position: Position,
): Position[] =>
  NEIGHBOR_STEPS.map((step) => ({
    row: position.row + step.row,
    col: position.col + step.col,
  })).filter((neighbor) => isInBounds(grid, neighbor));

export const getGroupAt = (grid: Grid, origin: Position): Position[] => {
  if (!isInBounds(grid, origin)) {
    return [];
  }

  const startingCell = grid[origin.row][origin.col];

  if (!isNormalTile(startingCell)) {
    return [];
  }

  const queue: Position[] = [origin];
  const visited = Array.from({ length: grid.length }, () =>
    Array.from({ length: grid[0].length }, () => false),
  );
  const group: Position[] = [];

  visited[origin.row][origin.col] = true;

  while (queue.length > 0) {
    const current = queue.shift()!;
    group.push(current);

    for (const neighbor of getOrthogonalNeighbors(grid, current)) {
      if (visited[neighbor.row][neighbor.col]) {
        continue;
      }

      const cell = grid[neighbor.row][neighbor.col];

      if (!isNormalTile(cell) || cell.color !== startingCell.color) {
        continue;
      }

      visited[neighbor.row][neighbor.col] = true;
      queue.push(neighbor);
    }
  }

  return group;
};

export const hasLegalMove = (grid: Grid, minGroupSize = 2): boolean => {
  for (let row = 0; row < grid.length; row += 1) {
    for (let col = 0; col < grid[row].length; col += 1) {
      if (getGroupAt(grid, { row, col }).length >= minGroupSize) {
        return true;
      }
    }
  }

  return false;
};
