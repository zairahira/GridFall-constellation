import type {
  CrackedTile,
  EndReason,
  GameState,
  GravityMove,
  LevelDefinition,
  Position,
  TapResolution,
} from '../engine';

export type GameControllerEvent =
  | {
      type: 'clear';
      group: Position[];
      totalTilesCleared: number;
      movesLeft: number;
    }
  | {
      type: 'crack';
      tiles: CrackedTile[];
      thawed: Position[];
    }
  | {
      type: 'fall';
      moves: GravityMove[];
    }
  | {
      type: 'win';
      reason: Extract<EndReason, 'goal-reached'>;
    }
  | {
      type: 'lose';
      reason: Exclude<EndReason, 'goal-reached' | null>;
    };

export interface GameControllerSnapshot {
  levels: LevelDefinition[];
  currentLevel: LevelDefinition;
  gameState: GameState;
  lastResolution: TapResolution | null;
  lastTapPosition: Position | null;
  inputLocked: boolean;
  pendingEvents: GameControllerEvent[];
  interactionId: number;
  turnId: number;
}

export interface GameController {
  getSnapshot: () => GameControllerSnapshot;
  subscribe: (listener: () => void) => () => void;
  loadLevel: (levelId: string) => void;
  resetLevel: () => void;
  tapCell: (position: Position) => TapResolution | null;
  completeTurn: () => void;
}
