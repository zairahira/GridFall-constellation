export type TileColor = 'blue' | 'green' | 'purple' | 'yellow' | 'red';

export type CellCode =
  | ''
  | 's'
  | 'b'
  | 'g'
  | 'p'
  | 'y'
  | 'r'
  | 'fb'
  | 'fg'
  | 'fp'
  | 'fy'
  | 'fr'
  | null
  | undefined;

export interface Position {
  row: number;
  col: number;
}

export interface EmptyCell {
  type: 'empty';
}

export interface StoneCell {
  type: 'stone';
}

export interface TileCell {
  type: 'tile';
  color: TileColor;
  frozen: boolean;
  hp: number;
}

export type Cell = EmptyCell | StoneCell | TileCell;
export type Grid = Cell[][];

export interface Goal {
  tiles: number;
  moves: number;
}

export interface LevelGridDefinition {
  rows: number;
  cols: number;
  cells: CellCode[][];
}

export interface LevelDefinition {
  id?: string;
  name?: string;
  grid: LevelGridDefinition;
  goal: Goal;
}

export type GameStatus = 'playing' | 'win' | 'lose';
export type EndReason = 'goal-reached' | 'moves-exhausted' | 'no-legal-moves' | null;

export interface GameState {
  grid: Grid;
  tilesCleared: number;
  movesLeft: number;
  goal: Goal;
  status: GameStatus;
  endReason: EndReason;
  levelId?: string;
  levelName?: string;
}

export interface GravityMove {
  col: number;
  fromRow: number;
  toRow: number;
  distance: number;
}

export type RejectedTapReason = 'out-of-bounds' | 'not-a-normal-tile' | 'group-too-small' | 'game-over';

export interface CrackedTile {
  row: number;
  col: number;
  remainingHp: number;
}

export interface TapResolution {
  state: GameState;
  group: Position[];
  changed: boolean;
  rejectedReason?: RejectedTapReason;
  thawed: Position[];
  cracked: CrackedTile[];
  gravityMoves: GravityMove[];
}

