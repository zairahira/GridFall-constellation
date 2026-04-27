import { type GameControllerSnapshot } from '../../src/controller';
import {
  createEmptyCell,
  createTileCell,
  type Grid,
  type Position,
} from '../../src/engine';
import {
  createInvalidTapFeedback,
  createMotionProfile,
  createPreGravityGrid,
  createTurnAnimationSpec,
} from '../../src/renderer';

const createSnapshot = (
  overrides: Partial<GameControllerSnapshot>,
): GameControllerSnapshot => ({
  levels: [],
  currentLevel: {
    id: 'level-a',
    grid: {
      rows: 2,
      cols: 2,
      cells: [
        ['r', 'r'],
        ['fr', ''],
      ],
    },
    goal: {
      tiles: 2,
      moves: 2,
    },
  },
  gameState: {
    grid: [
      [createEmptyCell(), createEmptyCell()],
      [createTileCell('red', false), createEmptyCell()],
    ],
    tilesCleared: 2,
    colorsCleared: { blue: 0, green: 0, purple: 0, yellow: 0, red: 2 },
    colorPopsRemaining: {},
    movesLeft: 1,
    goal: {
      tiles: 2,
      moves: 2,
    },
    limits: {},
    minGroupSize: 2,
    status: 'win',
    endReason: 'goal-reached',
    levelId: 'level-a',
    levelName: 'level-a',
  },
  lastResolution: null,
  lastTapPosition: null,
  inputLocked: false,
  pendingEvents: [],
  interactionId: 0,
  turnId: 0,
  ...overrides,
});

describe('renderer animation helpers', () => {
  it('builds the pre-gravity grid from clear and crack events', () => {
    const startGrid: Grid = [
      [createTileCell('red'), createTileCell('red')],
      [createTileCell('red', true), createEmptyCell()],
    ];

    const result = createPreGravityGrid(
      startGrid,
      [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
      ],
      [],
      [{ row: 1, col: 0 }],
    );

    expect(result[0][0].type).toBe('empty');
    expect(result[0][1].type).toBe('empty');
    expect(result[1][0]).toMatchObject({
      type: 'tile',
      frozen: false,
      hp: 1,
    });
  });

  it('creates a turn animation spec with fall moves and outcome', () => {
    const startGrid: Grid = [
      [createTileCell('red'), createTileCell('red')],
      [createTileCell('red', true), createEmptyCell()],
    ];
    const snapshot = createSnapshot({
      inputLocked: true,
      pendingEvents: [
        {
          type: 'clear',
          group: [
            { row: 0, col: 0 },
            { row: 0, col: 1 },
          ],
          totalTilesCleared: 2,
          movesLeft: 1,
        },
        {
          type: 'crack',
          tiles: [],
          thawed: [{ row: 1, col: 0 }],
        },
        {
          type: 'fall',
          moves: [{ col: 0, fromRow: 1, toRow: 1, distance: 0 }],
        },
        {
          type: 'win',
          reason: 'goal-reached',
        },
      ],
      turnId: 3,
    });

    const spec = createTurnAnimationSpec(
      startGrid,
      snapshot,
      createMotionProfile(false),
    );

    expect(spec).not.toBeNull();
    expect(spec?.turnId).toBe(3);
    expect(spec?.outcome).toBe('win');
    expect(spec?.clearGroup).toEqual([
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);
  });

  it('creates invalid tap feedback using the tapped position', () => {
    const tappedPosition: Position = { row: 1, col: 1 };
    const feedback = createInvalidTapFeedback(
      createSnapshot({
        lastResolution: {
          state: {} as GameControllerSnapshot['gameState'],
          group: [],
          changed: false,
          rejectedReason: 'group-too-small',
          thawed: [],
          cracked: [],
          gravityMoves: [],
        },
        lastTapPosition: tappedPosition,
        interactionId: 7,
      }),
      createMotionProfile(false),
    );

    expect(feedback).toEqual({
      interactionId: 7,
      position: tappedPosition,
      reason: 'group-too-small',
      durationMs: 280,
    });
  });
});
