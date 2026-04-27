import type { CellCode, LevelDefinition } from '../engine';

interface LevelDebugPanelProps {
  level: LevelDefinition;
}

const CELL_DISPLAY: Record<string, string> = {
  '': '·',
  s: 'S',
  r: 'R',
  g: 'G',
  b: 'B',
  y: 'Y',
  p: 'P',
  fr: '[R]',
  fg: '[G]',
  fb: '[B]',
  fy: '[Y]',
  fp: '[P]',
  ffr: '[[R]]',
  ffg: '[[G]]',
  ffb: '[[B]]',
  ffy: '[[Y]]',
  ffp: '[[P]]',
};

const countsByCode = (cells: CellCode[][]): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const code of cells.flat()) {
    const key = code ?? '';
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
};

export const LevelDebugPanel = ({ level }: LevelDebugPanelProps) => {
  const counts = countsByCode(level.grid.cells);
  const clearable = Object.entries(counts)
    .filter(([k]) => k !== '' && k !== 's')
    .reduce((sum, [, n]) => sum + n, 0);

  return (
    <section className="panel debug-panel">
      <p className="eyebrow">Debug</p>
      <h2>Level Inspector</h2>

      <div className="debug-meta">
        <span>
          <span className="stat-label">ID</span> {level.id ?? '—'}
        </span>
        <span>
          <span className="stat-label">Grid</span> {level.grid.rows}×
          {level.grid.cols}
        </span>
        <span>
          <span className="stat-label">Goal</span>{' '}
          {typeof level.goal.tiles === 'number'
            ? `${level.goal.tiles}/${clearable}`
            : `colors`}{' '}
          in {level.goal.moves} moves
        </span>
      </div>

      <div className="debug-grid" aria-label="Level grid preview">
        {level.grid.cells.map((row, r) => (
          <div key={r} className="debug-grid__row">
            {row.map((code, c) => {
              const key = code ?? '';
              const label = CELL_DISPLAY[key] ?? key;
              const isFrozen =
                key.startsWith('f') && key.length > 1 && key !== 's';
              const isStone = key === 's';
              const isEmpty = key === '';
              return (
                <span
                  key={c}
                  className={[
                    'debug-cell',
                    isFrozen && 'debug-cell--frozen',
                    isStone && 'debug-cell--stone',
                    isEmpty && 'debug-cell--empty',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  title={`(${r},${c}) ${key || 'empty'}`}
                >
                  {label}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      <div className="debug-counts">
        <span className="stat-label">Cell counts</span>
        <div className="debug-count-row">
          {Object.entries(counts)
            .filter(([k]) => k !== '')
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([code, n]) => (
              <span key={code} className="debug-count-chip">
                {code}: {n}
              </span>
            ))}
        </div>
      </div>
    </section>
  );
};
