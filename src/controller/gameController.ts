import {
  createGameState,
  resolveTap,
  type LevelDefinition,
  type Position,
} from '../engine';
import type {
  GameController,
  GameControllerEvent,
  GameControllerSnapshot,
} from './types';

const resolveLevel = (
  levels: LevelDefinition[],
  levelId?: string,
): LevelDefinition => {
  if (levels.length === 0) {
    throw new Error('Game controller requires at least one level.');
  }

  if (!levelId) {
    return levels[0];
  }

  const level = levels.find((entry) => entry.id === levelId);

  if (!level) {
    throw new Error(`Unknown level id: ${levelId}`);
  }

  return level;
};

const buildEvents = (
  snapshot: GameControllerSnapshot,
): GameControllerEvent[] => {
  const resolution = snapshot.lastResolution;

  if (!resolution || !resolution.changed) {
    return [];
  }

  const events: GameControllerEvent[] = [
    {
      type: 'clear',
      group: resolution.group,
      totalTilesCleared: snapshot.gameState.tilesCleared,
      movesLeft: snapshot.gameState.movesLeft,
    },
  ];

  if (resolution.cracked.length > 0 || resolution.thawed.length > 0) {
    events.push({
      type: 'crack',
      tiles: resolution.cracked,
      thawed: resolution.thawed,
    });
  }

  if (resolution.gravityMoves.length > 0) {
    events.push({
      type: 'fall',
      moves: resolution.gravityMoves,
    });
  }

  if (
    snapshot.gameState.status === 'win' &&
    snapshot.gameState.endReason === 'goal-reached'
  ) {
    events.push({
      type: 'win',
      reason: snapshot.gameState.endReason,
    });
  }

  if (
    snapshot.gameState.status === 'lose' &&
    snapshot.gameState.endReason &&
    snapshot.gameState.endReason !== 'goal-reached'
  ) {
    events.push({
      type: 'lose',
      reason: snapshot.gameState.endReason,
    });
  }

  return events;
};

export const createGameController = (
  levels: LevelDefinition[],
  initialLevelId?: string,
): GameController => {
  const listeners = new Set<() => void>();
  let interactionId = 0;
  let turnId = 0;

  const createSnapshot = (level: LevelDefinition): GameControllerSnapshot => ({
    levels,
    currentLevel: level,
    gameState: createGameState(level),
    lastResolution: null,
    lastTapPosition: null,
    inputLocked: false,
    pendingEvents: [],
    interactionId,
    turnId,
  });

  let snapshot = createSnapshot(resolveLevel(levels, initialLevelId));

  const notify = () => {
    listeners.forEach((listener) => listener());
  };

  const replaceLevel = (level: LevelDefinition) => {
    snapshot = createSnapshot(level);
    notify();
  };

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    loadLevel: (levelId) => {
      replaceLevel(resolveLevel(levels, levelId));
    },
    resetLevel: () => {
      replaceLevel(snapshot.currentLevel);
    },
    tapCell: (position: Position) => {
      if (snapshot.inputLocked) {
        return null;
      }

      const resolution = resolveTap(snapshot.gameState, position);
      interactionId += 1;

      if (!resolution.changed) {
        snapshot = {
          ...snapshot,
          lastResolution: resolution,
          lastTapPosition: position,
          pendingEvents: [],
          interactionId,
        };
        notify();
        return resolution;
      }

      turnId += 1;
      snapshot = {
        ...snapshot,
        gameState: resolution.state,
        lastResolution: resolution,
        lastTapPosition: position,
        inputLocked: true,
        pendingEvents: [],
        interactionId,
        turnId,
      };
      snapshot = {
        ...snapshot,
        pendingEvents: buildEvents(snapshot),
      };
      notify();
      return resolution;
    },
    completeTurn: () => {
      if (!snapshot.inputLocked && snapshot.pendingEvents.length === 0) {
        return;
      }

      snapshot = {
        ...snapshot,
        inputLocked: false,
        pendingEvents: [],
      };
      notify();
    },
  };
};
