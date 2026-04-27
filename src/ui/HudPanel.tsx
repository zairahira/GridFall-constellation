import type {
  GameControllerEvent,
  GameControllerSnapshot,
} from '../controller';
import type { LevelDefinition } from '../engine';

interface HudPanelProps {
  snapshot: GameControllerSnapshot;
  currentLevelNumber: number;
  totalLevels: number;
  completedCount: number;
  completedLevelIds: Set<string>;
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

export const HudPanel = ({
  snapshot,
  currentLevelNumber,
  totalLevels,
  completedCount,
  completedLevelIds,
  nextLevel,
  resolutionLabel,
  eventLabel,
  onLevelChange,
  onReset,
  onNextLevel,
}: HudPanelProps) => {
  const goalProgress = Math.min(
    100,
    (snapshot.gameState.tilesCleared / snapshot.gameState.goal.tiles) * 100,
  );

  return (
    <section className="panel hud-panel">
      <div className="hero-block">
        <div className="hero-row">
          <h1>Calm Collapse</h1>
          <span className={getStatusTone(snapshot.gameState.status)}>
            {getStatusLabel(snapshot.gameState.status)}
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
          <strong>{snapshot.gameState.movesLeft}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Goal</span>
          <strong>
            {snapshot.gameState.tilesCleared} / {snapshot.gameState.goal.tiles}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Turn Lock</span>
          <strong>{snapshot.inputLocked ? 'Resolving' : 'Ready'}</strong>
        </div>
      </div>

      <div className="goal-track" aria-hidden="true">
        <div
          className="goal-track__fill"
          style={{ width: `${goalProgress}%` }}
        />
      </div>

      <label className="level-picker">
        <span className="stat-label">Jump to Level</span>
        <select
          value={snapshot.currentLevel.id}
          onChange={(event) => onLevelChange(event.target.value)}
        >
          {snapshot.levels.map((level) => (
            <option key={level.id} value={level.id}>
              {completedLevelIds.has(level.id ?? '') ? '✓ ' : ''}
              {level.name ?? level.id}
            </option>
          ))}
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
