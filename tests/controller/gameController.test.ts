import { createGameController } from '../../src/controller';
import type { LevelDefinition } from '../../src/engine';

const createLevel = (
  id: string,
  cells: LevelDefinition['grid']['cells'],
  goalTiles = 2,
  goalMoves = 3,
): LevelDefinition => ({
  id,
  name: id,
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

describe('game controller', () => {
  it('loads levels and resets the current level state', () => {
    const firstLevel = createLevel(
      'first-level',
      [
        ['r', 'r'],
        ['', ''],
      ],
      2,
      2,
    );
    const secondLevel = createLevel(
      'second-level',
      [
        ['b', 'b'],
        ['', ''],
      ],
      2,
      2,
    );
    const controller = createGameController(
      [firstLevel, secondLevel],
      'second-level',
    );

    expect(controller.getSnapshot().currentLevel.id).toBe('second-level');

    controller.tapCell({ row: 0, col: 0 });
    controller.completeTurn();

    expect(controller.getSnapshot().gameState.tilesCleared).toBe(2);

    controller.resetLevel();

    expect(controller.getSnapshot().currentLevel.id).toBe('second-level');
    expect(controller.getSnapshot().gameState.tilesCleared).toBe(0);
    expect(controller.getSnapshot().gameState.movesLeft).toBe(2);

    controller.loadLevel('first-level');

    expect(controller.getSnapshot().currentLevel.id).toBe('first-level');
    expect(controller.getSnapshot().gameState.grid[0][0]).toMatchObject({
      type: 'tile',
      color: 'red',
    });
  });

  it('emits crack and lose events for a move that ends the game', () => {
    const controller = createGameController([
      createLevel(
        'crack-and-lose',
        [
          ['r', 'r'],
          ['', 'fr'],
        ],
        3,
        1,
      ),
    ]);

    controller.tapCell({ row: 0, col: 0 });

    expect(controller.getSnapshot().pendingEvents).toEqual([
      {
        type: 'clear',
        group: [
          { row: 0, col: 0 },
          { row: 0, col: 1 },
        ],
        totalTilesCleared: 2,
        movesLeft: 0,
      },
      {
        type: 'crack',
        tiles: [{ row: 1, col: 1, remainingHp: 1 }],
        thawed: [],
      },
      {
        type: 'lose',
        reason: 'moves-exhausted',
      },
    ]);
    expect(controller.getSnapshot().inputLocked).toBe(true);
  });

  it('emits fall and win events for a successful turn', () => {
    const controller = createGameController([
      createLevel(
        'fall-and-win',
        [
          ['r', 'r', ''],
          ['r', 'fr', ''],
          ['', '', ''],
        ],
        3,
        1,
      ),
    ]);

    controller.tapCell({ row: 0, col: 0 });

    expect(controller.getSnapshot().pendingEvents).toEqual([
      {
        type: 'clear',
        group: [
          { row: 0, col: 0 },
          { row: 1, col: 0 },
          { row: 0, col: 1 },
        ],
        totalTilesCleared: 3,
        movesLeft: 0,
      },
      {
        type: 'crack',
        tiles: [],
        thawed: [{ row: 1, col: 1 }],
      },
      {
        type: 'fall',
        moves: [{ col: 1, fromRow: 1, toRow: 2, distance: 1 }],
      },
      {
        type: 'win',
        reason: 'goal-reached',
      },
    ]);
  });

  it('ignores taps while a resolved turn is still locked', () => {
    const controller = createGameController([
      createLevel(
        'lock-test',
        [
          ['r', 'r'],
          ['b', 'b'],
        ],
        4,
        2,
      ),
    ]);

    const firstResolution = controller.tapCell({ row: 0, col: 0 });
    const secondResolution = controller.tapCell({ row: 1, col: 0 });

    expect(firstResolution?.changed).toBe(true);
    expect(secondResolution).toBeNull();
    expect(controller.getSnapshot().gameState.tilesCleared).toBe(2);

    controller.completeTurn();
    controller.tapCell({ row: 1, col: 0 });

    expect(controller.getSnapshot().gameState.tilesCleared).toBe(4);
  });

  it('records invalid tap metadata for renderer feedback', () => {
    const controller = createGameController([
      createLevel(
        'invalid-tap',
        [
          ['r', 'g'],
          ['g', 'g'],
        ],
        3,
        3,
      ),
    ]);

    controller.tapCell({ row: 0, col: 0 });

    expect(controller.getSnapshot().lastResolution?.changed).toBe(false);
    expect(controller.getSnapshot().lastResolution?.rejectedReason).toBe(
      'group-too-small',
    );
    expect(controller.getSnapshot().lastTapPosition).toEqual({
      row: 0,
      col: 0,
    });
    expect(controller.getSnapshot().interactionId).toBe(1);
    expect(controller.getSnapshot().inputLocked).toBe(false);
  });
});
