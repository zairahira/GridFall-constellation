import {
  computeStarsEarned,
  type GameState,
  type LevelDefinition,
} from '../engine';
import { getEndStateCopy } from './model';

interface BoardOverlayProps {
  gameState: GameState;
  currentLevelName: string;
  nextLevel: LevelDefinition | null;
  starsEarned: number;
  onReset: () => void;
  onNextLevel: () => void;
}

const renderStars = (earned: number, total = 3): string =>
  '★'.repeat(earned) + '☆'.repeat(Math.max(0, total - earned));

export const BoardOverlay = ({
  gameState,
  currentLevelName,
  nextLevel,
  starsEarned,
  onReset,
  onNextLevel,
}: BoardOverlayProps) => {
  if (gameState.status === 'playing') {
    return null;
  }

  const copy = getEndStateCopy(gameState);
  const nextLabel = nextLevel?.name ?? nextLevel?.id ?? 'Finish';
  const turnStars =
    gameState.status === 'win' && gameState.stars
      ? computeStarsEarned(gameState.movesLeft, gameState.stars)
      : 0;
  const bestStars = Math.max(starsEarned, turnStars);
  const tilesGoalDisplay =
    typeof gameState.goal.tiles === 'number'
      ? `${gameState.tilesCleared} / ${gameState.goal.tiles}`
      : `${gameState.tilesCleared}`;

  return (
    <div className="board-overlay">
      <div className="overlay-card">
        <p className="overlay-kicker">{currentLevelName}</p>
        <h2>{copy.title}</h2>
        <p className="overlay-body">{copy.body}</p>
        {gameState.stars ? (
          <p
            className="overlay-stars"
            aria-label={`Stars earned: ${turnStars} of 3`}
          >
            {renderStars(turnStars)}
            {bestStars > turnStars ? ` (best ${renderStars(bestStars)})` : ''}
          </p>
        ) : null}
        <div className="overlay-metrics">
          <div>
            <span className="stat-label">Cleared</span>
            <strong>{tilesGoalDisplay}</strong>
          </div>
          <div>
            <span className="stat-label">Moves Left</span>
            <strong>{gameState.movesLeft}</strong>
          </div>
        </div>
        <div className="overlay-actions">
          <button
            className="action-button action-button--secondary"
            onClick={onReset}
            type="button"
          >
            Restart Level
          </button>
          {gameState.status === 'win' && nextLevel ? (
            <button
              className="action-button"
              onClick={onNextLevel}
              type="button"
            >
              Next: {nextLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
