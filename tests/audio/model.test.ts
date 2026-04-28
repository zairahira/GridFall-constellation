import type { GameControllerSnapshot } from '../../src/controller';
import { type TapResolution } from '../../src/engine';
import { createAudioCuePlan, shouldPlayRejectCue } from '../../src/audio';
import { createMotionProfile } from '../../src/renderer';

const createSnapshot = (
  lastResolution: TapResolution | null,
): GameControllerSnapshot => ({
  levels: [],
  currentLevel: {
    id: 'level-a',
    name: 'level-a',
    grid: {
      rows: 1,
      cols: 2,
      cells: [['r', 'r']],
    },
    goal: {
      tiles: 2,
      moves: 1,
    },
  },
  gameState: {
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
    movesLeft: 1,
    goal: {
      tiles: 2,
      moves: 1,
    },
    limits: {},
    minGroupSize: 2,
    status: 'playing',
    endReason: null,
    levelId: 'level-a',
    levelName: 'level-a',
  },
  lastResolution,
  lastTapPosition: null,
  inputLocked: false,
  pendingEvents: [],
  interactionId: 1,
  turnId: 0,
});

describe('audio model', () => {
  it('creates ordered cue plans from controller events', () => {
    const plan = createAudioCuePlan(
      [
        {
          type: 'clear',
          group: [
            { row: 0, col: 0 },
            { row: 0, col: 1 },
          ],
          totalTilesCleared: 2,
          movesLeft: 3,
        },
        {
          type: 'crack',
          tiles: [],
          thawed: [{ row: 1, col: 1 }],
        },
        {
          type: 'fall',
          moves: [{ col: 0, fromRow: 0, toRow: 1, distance: 1 }],
        },
        {
          type: 'win',
          reason: 'goal-reached',
        },
      ],
      createMotionProfile(false),
    );

    expect(plan.map((item) => item.cue)).toEqual([
      'clear',
      'crack',
      'fall',
      'win',
    ]);
    expect(plan[1].delayMs).toBeGreaterThan(plan[0].delayMs);
  });

  it('detects rejected taps for the reject cue', () => {
    expect(
      shouldPlayRejectCue(
        createSnapshot({
          state: {} as GameControllerSnapshot['gameState'],
          group: [],
          changed: false,
          rejectedReason: 'group-too-small',
          thawed: [],
          cracked: [],
          gravityMoves: [],
        }),
      ),
    ).toBe(true);
  });
});
