import { starterLevels, normalizeLevelDefinition } from '../../src/levels';

describe('level validation', () => {
  it('loads the starter levels catalog', () => {
    expect(starterLevels).toHaveLength(40);
    expect(starterLevels.map((level) => level.id)).toEqual([
      'level-01',
      'level-02',
      'level-03',
      'level-04',
      'level-05',
      'level-06',
      'level-07',
      'level-08',
      'level-09',
      'level-10',
      'level-11',
      'level-12',
      'level-13',
      'level-14',
      'level-15',
      'level-16',
      'level-17',
      'level-18',
      'level-19',
      'level-20',
      'level-21',
      'level-22',
      'level-23',
      'level-24',
      'level-25',
      'level-26',
      'level-27',
      'level-28',
      'level-29',
      'level-30',
      'level-31',
      'level-32',
      'level-33',
      'level-34',
      'level-35',
      'level-36',
      'level-37',
      'level-38',
      'level-39',
      'level-40',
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
