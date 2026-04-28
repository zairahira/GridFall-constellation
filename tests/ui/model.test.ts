import { type GameState, type LevelDefinition } from '../../src/engine';
import { getEndStateCopy, getLevelProgress } from '../../src/ui/model';

const createLevel = (id: string): LevelDefinition => ({
  id,
  name: id,
  grid: {
    rows: 1,
    cols: 2,
    cells: [['r', 'r']],
  },
  goal: {
    tiles: 2,
    moves: 1,
  },
});

const createState = (overrides: Partial<GameState>): GameState => ({
  grid: [],
  tilesCleared: 0,
  colorsCleared: {
    blue: 0,
    green: 0,
    purple: 0,
    yellow: 0,
    red: 0,
    orange: 0,
    cyan: 0,
  },
  colorPopsRemaining: {},
  movesLeft: 0,
  goal: {
    tiles: 2,
    moves: 1,
  },
  limits: {},
  minGroupSize: 2,
  status: 'playing',
  endReason: null,
  levelId: 'a',
  levelName: 'a',
  ...overrides,
});

describe('ui model helpers', () => {
  it('finds the current level index and next level', () => {
    const levels = [createLevel('a'), createLevel('b'), createLevel('c')];
    const progress = getLevelProgress(levels, 'b');

    expect(progress.currentIndex).toBe(1);
    expect(progress.totalLevels).toBe(3);
    expect(progress.nextLevel?.id).toBe('c');
  });

  it('returns win copy for cleared states', () => {
    const copy = getEndStateCopy(
      createState({
        status: 'win',
        tilesCleared: 8,
      }),
    );

    expect(copy.title).toBe('Level Cleared');
    expect(copy.body).toContain('8');
  });

  it('returns no-legal-moves copy for stuck losses', () => {
    const copy = getEndStateCopy(
      createState({
        status: 'lose',
        endReason: 'no-legal-moves',
      }),
    );

    expect(copy.title).toBe('No Legal Groups');
  });
});
