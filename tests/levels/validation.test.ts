import { starterLevels, normalizeLevelDefinition } from '../../src/levels';

describe('level validation', () => {
  it('loads the starter levels catalog', () => {
    expect(starterLevels).toHaveLength(8);
    expect(starterLevels.map((level) => level.id)).toEqual([
      'tutorial-01',
      'tutorial-02',
      'tutorial-03',
      'tutorial-04',
      'tutorial-05',
      'tutorial-06',
      'tutorial-07',
      'tutorial-08',
    ]);
  });

  it('rejects invalid cell codes', () => {
    expect(() =>
      normalizeLevelDefinition(
        {
          grid: {
            rows: 1,
            cols: 2,
            cells: [['r', 'x']],
          },
          goal: {
            tiles: 1,
            moves: 1,
          },
        },
        'invalid-code',
      ),
    ).toThrow(
      'invalid-code.grid.cells[0][1] contains an invalid cell code: x.',
    );
  });

  it('rejects ragged rows', () => {
    expect(() =>
      normalizeLevelDefinition(
        {
          grid: {
            rows: 2,
            cols: 2,
            cells: [['r', 'r'], ['g']],
          },
          goal: {
            tiles: 2,
            moves: 2,
          },
        },
        'ragged-level',
      ),
    ).toThrow('ragged-level.grid.cells[1] must contain exactly 2 column(s).');
  });

  it('rejects impossible tile goals', () => {
    expect(() =>
      normalizeLevelDefinition(
        {
          grid: {
            rows: 2,
            cols: 2,
            cells: [
              ['r', 's'],
              ['', null],
            ],
          },
          goal: {
            tiles: 2,
            moves: 2,
          },
        },
        'impossible-goal',
      ),
    ).toThrow(
      'impossible-goal.goal.tiles exceeds the clearable tile count of 1.',
    );
  });

  it('rejects levels without a legal first move', () => {
    expect(() =>
      normalizeLevelDefinition(
        {
          grid: {
            rows: 2,
            cols: 2,
            cells: [
              ['r', 'g'],
              ['p', 'y'],
            ],
          },
          goal: {
            tiles: 1,
            moves: 2,
          },
        },
        'no-first-move',
      ),
    ).toThrow('no-first-move must contain at least one legal first move.');
  });
});
