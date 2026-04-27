import type { GameState } from '../engine';
import type { LevelDefinition } from '../engine';
import { getEndStateCopy } from './model';

interface BoardOverlayProps {
  gameState: GameState;
  currentLevelName: string;
  nextLevel: LevelDefinition | null;
  onReset: () => void;
  onNextLevel: () => void;
}

export const BoardOverlay = ({ gameState, currentLevelName, nextLevel, onReset, onNextLevel }: BoardOverlayProps) => {
  if (gameState.status === 'playing') {
    return null;
  }

  const copy = getEndStateCopy(gameState);
  const nextLabel = nextLevel?.name ?? nextLevel?.id ?? 'Finish';

  return (
    <div className="board-overlay">
      <div className="overlay-card">
        <p className="overlay-kicker">{currentLevelName}</p>
        <h2>{copy.title}</h2>
        <p className="overlay-body">{copy.body}</p>
        <div className="overlay-metrics">
          <div>
            <span className="stat-label">Cleared</span>
            <strong>
              {gameState.tilesCleared} / {gameState.goal.tiles}
            </strong>
          </div>
          <div>
            <span className="stat-label">Moves Left</span>
            <strong>{gameState.movesLeft}</strong>
          </div>
        </div>
        <div className="overlay-actions">
          <button className="action-button action-button--secondary" onClick={onReset} type="button">
            Restart Level
          </button>
          {gameState.status === 'win' && nextLevel ? (
            <button className="action-button" onClick={onNextLevel} type="button">
              Next: {nextLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
