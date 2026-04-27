import { applyGravity, createGameState, createGridFromLevel, getGroupAt, resolveTap, type LevelDefinition } from '../../src/engine';

const createLevel = (cells: LevelDefinition['grid']['cells'], goalTiles = 2, goalMoves = 3): LevelDefinition => ({
  id: 'test-level',
  grid: {
    rows: cells.length,
    cols: cells[0].length,
    cells,
  },
  goal: {
    tiles: goalTiles,
    moves: goalMoves,
  },
});

describe('engine rules', () => {
  it('does not spend a move on an invalid tap', () => {
    const state = createGameState(
      createLevel(
        [
          ['r', 'r', 'b'],
          ['g', '', 'y'],
          ['p', 'b', 'y'],
        ],
        2,
        4,
      ),
    );

    const resolution = resolveTap(state, { row: 1, col: 0 });

    expect(resolution.changed).toBe(false);
    expect(resolution.rejectedReason).toBe('group-too-small');
    expect(resolution.state.movesLeft).toBe(4);
    expect(resolution.state.tilesCleared).toBe(0);
  });

  it('prevents frozen tiles from starting or joining groups', () => {
    const level = createLevel(
      [
        ['fr', 'r'],
        ['r', 'r'],
      ],
      3,
      3,
    );
    const state = createGameState(level);

    expect(getGroupAt(state.grid, { row: 0, col: 0 })).toEqual([]);

    const resolution = resolveTap(state, { row: 0, col: 1 });

    expect(resolution.group).toEqual([
      { row: 0, col: 1 },
      { row: 1, col: 1 },
      { row: 1, col: 0 },
    ]);
    expect(resolution.group).not.toContainEqual({ row: 0, col: 0 });
  });

  it('accumulates multiple thaw hits in a single move', () => {
    const state = createGameState(
      createLevel(
        [
          ['r', 'r', ''],
          ['r', 'fr', ''],
          ['', '', ''],
        ],
        3,
        3,
      ),
    );

    const resolution = resolveTap(state, { row: 0, col: 0 });

    expect(resolution.changed).toBe(true);
    expect(resolution.thawed).toContainEqual({ row: 1, col: 1 });
    expect(resolution.cracked).toEqual([]);
    expect(resolution.state.grid[2][1]).toMatchObject({
      type: 'tile',
      color: 'red',
      frozen: false,
      hp: 1,
    });
  });

  it('keeps gravity segmented by stones', () => {
    const grid = createGridFromLevel(
      createLevel(
        [['r'], [''], ['s'], ['b'], ['']],
        2,
        3,
      ),
    );

    const result = applyGravity(grid);

    expect(result.grid.map((row) => row[0].type === 'tile' ? row[0].color : row[0].type)).toEqual([
      'empty',
      'red',
      'stone',
      'empty',
      'blue',
    ]);
  });

  it('awards a win when the final move also exhausts moves', () => {
    const state = createGameState(
      createLevel(
        [['r', 'r']],
        2,
        1,
      ),
    );

    const resolution = resolveTap(state, { row: 0, col: 0 });

    expect(resolution.state.tilesCleared).toBe(2);
    expect(resolution.state.movesLeft).toBe(0);
    expect(resolution.state.status).toBe('win');
    expect(resolution.state.endReason).toBe('goal-reached');
  });
});
