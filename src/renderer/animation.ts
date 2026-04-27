import {
  cloneGrid,
  createEmptyCell,
  isFrozenTile,
  type Cell,
  type CrackedTile,
  type EndReason,
  type Grid,
  type GravityMove,
  type Position,
  type RejectedTapReason,
} from '../engine';
import type { GameControllerEvent, GameControllerSnapshot } from '../controller';
import type { MotionProfile } from './motion';

const positionKey = (position: Position): string => `${position.row},${position.col}`;

export interface InvalidTapFeedback {
  interactionId: number;
  position: Position;
  reason: RejectedTapReason;
  durationMs: number;
}

export interface TurnAnimationSpec {
  turnId: number;
  clearGroup: Position[];
  cracked: CrackedTile[];
  thawed: Position[];
  fallMoves: GravityMove[];
  preGravityGrid: Grid;
  finalGrid: Grid;
  outcome: 'win' | 'lose' | null;
  outcomeReason: EndReason;
  clearDurationMs: number;
  fallDurationMs: number;
  endDurationMs: number;
  totalDurationMs: number;
}

type FallEvent = Extract<GameControllerEvent, { type: 'fall' }>;

const getEvent = <TType extends GameControllerEvent['type']>(
  events: GameControllerEvent[],
  type: TType,
): Extract<GameControllerEvent, { type: TType }> | null =>
  (events.find((event) => event.type === type) as Extract<GameControllerEvent, { type: TType }> | undefined) ?? null;

const applyCrackEvents = (grid: Grid, cracked: CrackedTile[], thawed: Position[]) => {
  cracked.forEach(({ row, col, remainingHp }) => {
    const cell = grid[row]?.[col];

    if (!cell || !isFrozenTile(cell)) {
      return;
    }

    grid[row][col] = {
      ...cell,
      hp: remainingHp,
    };
  });

  thawed.forEach(({ row, col }) => {
    const cell = grid[row]?.[col];

    if (!cell || cell.type !== 'tile') {
      return;
    }

    grid[row][col] = {
      ...cell,
      frozen: false,
      hp: 1,
    };
  });
};

export const createPreGravityGrid = (
  startGrid: Grid,
  clearGroup: Position[],
  cracked: CrackedTile[],
  thawed: Position[],
): Grid => {
  const nextGrid = cloneGrid(startGrid);

  clearGroup.forEach(({ row, col }) => {
    if (nextGrid[row]?.[col]) {
      nextGrid[row][col] = createEmptyCell();
    }
  });

  applyCrackEvents(nextGrid, cracked, thawed);

  return nextGrid;
};

export const createInvalidTapFeedback = (
  snapshot: GameControllerSnapshot,
  motionProfile: MotionProfile,
): InvalidTapFeedback | null => {
  if (!snapshot.lastResolution || snapshot.lastResolution.changed || !snapshot.lastTapPosition) {
    return null;
  }

  return {
    interactionId: snapshot.interactionId,
    position: snapshot.lastTapPosition,
    reason: snapshot.lastResolution.rejectedReason ?? 'group-too-small',
    durationMs: motionProfile.invalidTapDurationMs,
  };
};

export const createTurnAnimationSpec = (
  startGrid: Grid,
  snapshot: GameControllerSnapshot,
  motionProfile: MotionProfile,
): TurnAnimationSpec | null => {
  if (snapshot.pendingEvents.length === 0) {
    return null;
  }

  const clearEvent = getEvent(snapshot.pendingEvents, 'clear');

  if (!clearEvent) {
    return null;
  }

  const crackEvent = getEvent(snapshot.pendingEvents, 'crack');
  const fallEvent = getEvent(snapshot.pendingEvents, 'fall') as FallEvent | null;
  const winEvent = getEvent(snapshot.pendingEvents, 'win');
  const loseEvent = getEvent(snapshot.pendingEvents, 'lose');
  const cracked = crackEvent?.tiles ?? [];
  const thawed = crackEvent?.thawed ?? [];
  const fallMoves = fallEvent?.moves ?? [];
  const preGravityGrid = createPreGravityGrid(startGrid, clearEvent.group, cracked, thawed);
  const clearDurationMs = motionProfile.clearDurationMs;
  const fallDurationMs = fallMoves.length > 0 ? motionProfile.fallDurationMs : 0;
  const endDurationMs = winEvent || loseEvent ? motionProfile.endDurationMs : 0;
  const totalDurationMs = clearDurationMs + fallDurationMs + endDurationMs;

  return {
    turnId: snapshot.turnId,
    clearGroup: clearEvent.group,
    cracked,
    thawed,
    fallMoves,
    preGravityGrid,
    finalGrid: cloneGrid(snapshot.gameState.grid),
    outcome: winEvent ? 'win' : loseEvent ? 'lose' : null,
    outcomeReason: winEvent?.reason ?? loseEvent?.reason ?? null,
    clearDurationMs,
    fallDurationMs,
    endDurationMs,
    totalDurationMs,
  };
};

export const createHiddenDestinationSet = (fallMoves: TurnAnimationSpec['fallMoves']): Set<string> =>
  new Set(fallMoves.map((move) => positionKey({ row: move.toRow, col: move.col })));

export const createMovingSourceSet = (fallMoves: TurnAnimationSpec['fallMoves']): Set<string> =>
  new Set(fallMoves.map((move) => positionKey({ row: move.fromRow, col: move.col })));

export const getCellAt = (grid: Grid, position: Position): Cell | null => grid[position.row]?.[position.col] ?? null;

export const getPositionKey = positionKey;
