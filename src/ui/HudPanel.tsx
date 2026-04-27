import type {
  GameControllerEvent,
  GameControllerSnapshot,
} from '../controller';
import {
  computeStarsEarned,
  TILE_COLORS,
  type LevelDefinition,
  type TileColor,
} from '../engine';

interface HudPanelProps {
  snapshot: GameControllerSnapshot;
  currentLevelNumber: number;
  totalLevels: number;
  completedCount: number;
  completedLevelIds: Set<string>;
  levelStars: Record<string, number>;
  nextLevel: LevelDefinition | null;
  resolutionLabel: string;
  eventLabel: string;
  onLevelChange: (levelId: string) => void;
  onReset: () => void;
  onNextLevel: () => void;
}

const getStatusLabel = (
  status: GameControllerSnapshot['gameState']['status'],
) => {
  switch (status) {
    case 'playing':
      return 'In Progress';
    case 'win':
      return 'Cleared';
    case 'lose':
      return 'Blocked';
  }
};

const getStatusTone = (status: GameControllerSnapshot['gameState']['status']) =>
  `status-pill status-pill--${status}`;

const getEventChips = (events: GameControllerEvent[]) => {
  if (events.length === 0) return ['idle'];
  return events.map((event) => {
    switch (event.type) {
      case 'clear':
        return `clear ${event.group.length}`;
      case 'crack':
        return `crack ${event.tiles.length + event.thawed.length}`;
      case 'fall':
        return `fall ${event.moves.length}`;
      case 'win':
        return 'win';
      case 'lose':
        return 'lose';
    }
  });
};

const renderStars = (earned: number, total = 3): string =>
  '★'.repeat(earned) + '☆'.repeat(Math.max(0, total - earned));

export const HudPanel = ({
  snapshot,
  currentLevelNumber,
  totalLevels,
  completedCount,
  completedLevelIds,
  levelStars,
  nextLevel,
  resolutionLabel,
  eventLabel,
  onLevelChange,
  onReset,
  onNextLevel,
}: HudPanelProps) => {
  const { gameState } = snapshot;
  const { goal, colorsCleared, colorPopsRemaining, minGroupSize, stars } =
    gameState;
  const liveStars = stars ? computeStarsEarned(gameState.movesLeft, stars) : 0;

  const tilesGoal = typeof goal.tiles === 'number' ? goal.tiles : null;
  const tileProgress = tilesGoal
    ? Math.min(100, (gameState.tilesCleared / tilesGoal) * 100)
    : 0;

  const colorGoals: { color: TileColor; required: number; cleared: number }[] =
    goal.colors
      ? (Object.entries(goal.colors) as [TileColor, number][])
          .filter(([, n]) => typeof n === 'number')
          .map(([color, required]) => ({
            color,
            required,
            cleared: colorsCleared[color] ?? 0,
          }))
      : [];

  const popLimits: { color: TileColor; remaining: number }[] =
    TILE_COLORS.filter(
      (color) => typeof colorPopsRemaining[color] === 'number',
    ).map((color) => ({
      color,
      remaining: Math.max(0, colorPopsRemaining[color] as number),
    }));

  return (
    <section className="panel hud-panel">
      <div className="hero-block">
        <div className="hero-row">
          <h1>Calm Collapse</h1>
          <span className={getStatusTone(gameState.status)}>
            {getStatusLabel(gameState.status)}
          </span>
        </div>
      </div>

      <div className="level-summary">
        <div>
          <span className="stat-label">Level</span>
          <strong>
            {currentLevelNumber} / {totalLevels}
          </strong>
          <p>{snapshot.currentLevel.name ?? snapshot.currentLevel.id}</p>
        </div>
        <div>
          <span className="stat-label">Completed</span>
          <strong>
            {completedCount} / {totalLevels}
          </strong>
          <p>
            {completedCount === totalLevels
              ? 'All levels cleared!'
              : `${totalLevels - completedCount} remaining`}
          </p>
        </div>
      </div>

      <div className="stats">
        <div className="stat-card">
          <span className="stat-label">Moves Left</span>
          <strong>{gameState.movesLeft}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">{tilesGoal ? 'Tiles' : 'Cleared'}</span>
          <strong>
            {tilesGoal
              ? `${gameState.tilesCleared} / ${tilesGoal}`
              : gameState.tilesCleared}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Stars</span>
          <strong>{stars ? renderStars(liveStars) : '—'}</strong>
        </div>
      </div>

      {tilesGoal ? (
        <div className="goal-track" aria-hidden="true">
          <div
            className="goal-track__fill"
            style={{ width: `${tileProgress}%` }}
          />
        </div>
      ) : null}

      {colorGoals.length > 0 ? (
        <div className="feed-card">
          <span className="stat-label">Color Goals</span>
          <div className="event-chip-row">
            {colorGoals.map(({ color, required, cleared }) => (
              <span
                key={color}
                className={`event-chip event-chip--${color}${
                  cleared >= required ? ' event-chip--done' : ''
                }`}
              >
                {color}: {Math.min(cleared, required)} / {required}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {popLimits.length > 0 ? (
        <div className="feed-card">
          <span className="stat-label">Pop Limits</span>
          <div className="event-chip-row">
            {popLimits.map(({ color, remaining }) => (
              <span
                key={color}
                className={`event-chip event-chip--${color}${
                  remaining === 0 ? ' event-chip--locked' : ''
                }`}
              >
                {color}: {remaining} left
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {minGroupSize > 2 ? (
        <div className="feed-card">
          <span className="stat-label">Rule</span>
          <p>Groups of {minGroupSize}+ only</p>
        </div>
      ) : null}

      <label className="level-picker">
        <span className="stat-label">Jump to Level</span>
        <select
          value={snapshot.currentLevel.id}
          onChange={(event) => onLevelChange(event.target.value)}
        >
          {snapshot.levels.map((level) => {
            const id = level.id ?? '';
            const earned = levelStars[id] ?? 0;
            return (
              <option key={id} value={id}>
                {completedLevelIds.has(id) ? '✓ ' : ''}
                {level.name ?? id}
                {earned > 0 ? ` (${renderStars(earned)})` : ''}
              </option>
            );
          })}
        </select>
      </label>

      <div className="action-row">
        <button className="action-button" onClick={onReset} type="button">
          Restart
        </button>
        <button
          className="action-button action-button--secondary"
          disabled={!nextLevel}
          onClick={onNextLevel}
          type="button"
        >
          Next Level
        </button>
      </div>

      <div className="feed-card">
        <span className="stat-label">Tap Result</span>
        <p>{resolutionLabel}</p>
      </div>

      <div className="feed-card">
        <span className="stat-label">Event Stream</span>
        <div className="event-chip-row">
          {getEventChips(snapshot.pendingEvents).map((chip) => (
            <span key={chip} className="event-chip">
              {chip}
            </span>
          ))}
        </div>
        <p>{eventLabel}</p>
      </div>
    </section>
  );
};
