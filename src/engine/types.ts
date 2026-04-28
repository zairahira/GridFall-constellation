export type TileColor =
  | 'blue'
  | 'green'
  | 'purple'
  | 'yellow'
  | 'red'
  | 'orange'
  | 'cyan';

export const TILE_COLORS: readonly TileColor[] = [
  'blue',
  'green',
  'purple',
  'yellow',
  'red',
  'orange',
  'cyan',
] as const;

export type CellCode =
  | ''
  | 's'
  | 'b'
  | 'g'
  | 'p'
  | 'y'
  | 'r'
  | 'o'
  | 'c'
  | 'fb'
  | 'fg'
  | 'fp'
  | 'fy'
  | 'fr'
  | 'fo'
  | 'fc'
  | 'ffb'
  | 'ffg'
  | 'ffp'
  | 'ffy'
  | 'ffr'
  | 'ffo'
  | 'ffc'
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
  maxHp: number;
}

export type Cell = EmptyCell | StoneCell | TileCell;
export type Grid = Cell[][];

export type ColorCount = Partial<Record<TileColor, number>>;

export interface Goal {
  moves: number;
  tiles?: number;
  colors?: ColorCount;
}

export interface LevelLimits {
  popsByColor?: ColorCount;
}

export interface LevelRules {
  minGroupSize?: number;
}

export interface LevelStars {
  three: number;
  two: number;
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
  limits?: LevelLimits;
  rules?: LevelRules;
  stars?: LevelStars;
}

export type GameStatus = 'playing' | 'win' | 'lose';
export type EndReason =
  | 'goal-reached'
  | 'moves-exhausted'
  | 'no-legal-moves'
  | null;

export interface GameState {
  grid: Grid;
  tilesCleared: number;
  colorsCleared: Record<TileColor, number>;
  colorPopsRemaining: ColorCount;
  movesLeft: number;
  goal: Goal;
  limits: LevelLimits;
  minGroupSize: number;
  stars?: LevelStars;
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

export type RejectedTapReason =
  | 'out-of-bounds'
  | 'not-a-normal-tile'
  | 'group-too-small'
  | 'color-limit-exceeded'
  | 'game-over';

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
