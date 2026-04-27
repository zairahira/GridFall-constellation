import {
  applyGravity,
  computeStarsEarned,
  createGameState,
  createGridFromLevel,
  getGroupAt,
  resolveTap,
  type LevelDefinition,
} from '../../src/engine';

const createLevel = (
  cells: LevelDefinition['grid']['cells'],
  goalTiles: number | undefined = 2,
  goalMoves = 3,
  overrides: Partial<LevelDefinition> = {},
): LevelDefinition => ({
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
  ...overrides,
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
      createLevel([['r'], [''], ['s'], ['b'], ['']], 2, 3),
    );

    const result = applyGravity(grid);

    expect(
      result.grid.map((row) =>
        row[0].type === 'tile' ? row[0].color : row[0].type,
      ),
    ).toEqual(['empty', 'red', 'stone', 'empty', 'blue']);
  });

  it('rejects groups smaller than minGroupSize', () => {
    const state = createGameState(
      createLevel(
        [
          ['r', 'r', ''],
          ['b', 'b', 'b'],
          ['g', 'g', 'g'],
        ],
        6,
        4,
        { rules: { minGroupSize: 3 } },
      ),
    );

    expect(state.status).toBe('playing');

    const rejected = resolveTap(state, { row: 0, col: 0 });
    expect(rejected.changed).toBe(false);
    expect(rejected.rejectedReason).toBe('group-too-small');

    const accepted = resolveTap(state, { row: 1, col: 0 });
    expect(accepted.changed).toBe(true);
    expect(accepted.group).toHaveLength(3);
  });

  it('rejects taps that would exceed a color pop limit', () => {
    const state = createGameState(
      createLevel(
        [
          ['r', 'r', 'r', 'r'],
          ['b', 'b', '', ''],
        ],
        2,
        3,
        { limits: { popsByColor: { red: 2 } } },
      ),
    );

    const rejected = resolveTap(state, { row: 0, col: 0 });
    expect(rejected.changed).toBe(false);
    expect(rejected.rejectedReason).toBe('color-limit-exceeded');
    expect(rejected.state.movesLeft).toBe(3);
  });

  it('tracks color clears and decrements pop limits', () => {
    const state = createGameState(
      createLevel(
        [
          ['r', 'r', 'b', 'b'],
          ['g', 'g', 'p', 'p'],
        ],
        4,
        4,
        { limits: { popsByColor: { red: 2 } } },
      ),
    );

    const result = resolveTap(state, { row: 0, col: 0 });
    expect(result.state.colorsCleared.red).toBe(2);
    expect(result.state.colorPopsRemaining.red).toBe(0);
  });

  it('wins when per-color goals are met', () => {
    const state = createGameState(
      createLevel(
        [
          ['r', 'r', 'b', 'b'],
          ['g', 'g', 'p', 'p'],
        ],
        undefined,
        3,
        { goal: { moves: 3, colors: { red: 2 } } },
      ),
    );

    const result = resolveTap(state, { row: 0, col: 0 });
    expect(result.state.status).toBe('win');
    expect(result.state.endReason).toBe('goal-reached');
  });

  it('triple-frozen tile takes three hits to thaw', () => {
    const state = createGameState(
      createLevel(
        [
          ['r', 'ffr'],
          ['r', 'r'],
        ],
        10,
        4,
      ),
    );

    expect(state.grid[0][1]).toMatchObject({
      type: 'tile',
      frozen: true,
      hp: 3,
      maxHp: 3,
    });

    // 2 cells (0,0 + 1,1) are adjacent to ffr → 2 hits → cracked, not thawed.
    const result = resolveTap(state, { row: 0, col: 0 });
    expect(result.thawed).toEqual([]);
    expect(result.cracked).toContainEqual({ row: 0, col: 1, remainingHp: 1 });
  });

  it('computes stars from moves remaining', () => {
    expect(computeStarsEarned(5, { three: 4, two: 2 })).toBe(3);
    expect(computeStarsEarned(3, { three: 4, two: 2 })).toBe(2);
    expect(computeStarsEarned(1, { three: 4, two: 2 })).toBe(1);
    expect(computeStarsEarned(5, undefined)).toBe(0);
  });

  it('awards a win when the final move also exhausts moves', () => {
    const state = createGameState(createLevel([['r', 'r']], 2, 1));

    const resolution = resolveTap(state, { row: 0, col: 0 });

    expect(resolution.state.tilesCleared).toBe(2);
    expect(resolution.state.movesLeft).toBe(0);
    expect(resolution.state.status).toBe('win');
    expect(resolution.state.endReason).toBe('goal-reached');
  });
});
