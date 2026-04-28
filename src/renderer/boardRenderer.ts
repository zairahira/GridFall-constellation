import {
  Application,
  Container,
  Graphics,
  Text,
  type FederatedPointerEvent,
  type Graphics as GraphicsInstance,
  type Ticker,
} from 'pixi.js';
import {
  cloneGrid,
  type Cell,
  type Grid,
  type Position,
  type RejectedTapReason,
} from '../engine';
import type { GameControllerSnapshot } from '../controller';
import {
  createHiddenDestinationSet,
  createInvalidTapFeedback,
  createMovingSourceSet,
  createTurnAnimationSpec,
  getCellAt,
  getPositionKey,
  type InvalidTapFeedback,
  type TurnAnimationSpec,
} from './animation';
import type { MotionProfile } from './motion';

const TILE_COLORS = {
  blue: 0x3b82f6,
  green: 0x4ade80,
  purple: 0xc084fc,
  yellow: 0xfde047,
  red: 0xf87171,
  orange: 0xfb923c,
  cyan: 0x22d3ee,
} as const;

const TILE_SHADOWS = {
  blue: 0x1e3a8a,
  green: 0x15803d,
  purple: 0x7c3aed,
  yellow: 0xca8a04,
  red: 0xdc2626,
  orange: 0xc2410c,
  cyan: 0x0e7490,
} as const;

interface BoardRendererOptions {
  onCellTap: (position: Position) => void;
  onTurnAnimationComplete: () => void;
  motionProfile: MotionProfile;
}

interface CellView {
  row: number;
  col: number;
  container: Container;
  base: Graphics;
  overlay: Graphics;
}

interface LayoutMetrics {
  boardX: number;
  boardY: number;
  boardWidth: number;
  boardHeight: number;
  cellSize: number;
  gap: number;
  cornerRadius: number;
}

interface ActiveTurnAnimation {
  spec: TurnAnimationSpec;
  elapsedMs: number;
  completionNotified: boolean;
}

interface InvalidFeedbackState {
  spec: InvalidTapFeedback;
  elapsedMs: number;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const easeOutCubic = (value: number): number => 1 - (1 - value) ** 3;
const easeInOutCubic = (value: number): number =>
  value < 0.5 ? 4 * value * value * value : 1 - (-2 * value + 2) ** 3 / 2;

const tintForReason: Record<RejectedTapReason, number> = {
  'out-of-bounds': 0xfb7185,
  'not-a-normal-tile': 0xf59e0b,
  'group-too-small': 0xfb7185,
  'color-limit-exceeded': 0xf472b6,
  'game-over': 0x94a3b8,
};

const destroyChildren = (container: Container) => {
  const children = container.removeChildren();
  children.forEach((child) => child.destroy({ children: true }));
};

const drawRoundedRect = (
  graphics: GraphicsInstance,
  size: number,
  cornerRadius: number,
  fillColor: number,
  strokeColor: number,
  strokeWidth: number,
  alpha = 1,
) => {
  graphics
    .roundRect(0, 0, size, size, cornerRadius)
    .fill({ color: fillColor, alpha })
    .stroke({
      width: strokeWidth,
      color: strokeColor,
      alpha: Math.min(1, alpha + 0.05),
    });
};

const drawStone = (
  graphics: GraphicsInstance,
  size: number,
  cornerRadius: number,
) => {
  drawRoundedRect(
    graphics,
    size,
    cornerRadius,
    0x334155,
    0x94a3b8,
    Math.max(2, size * 0.04),
    1,
  );
  graphics
    .moveTo(size * 0.18, size * 0.28)
    .lineTo(size * 0.42, size * 0.16)
    .lineTo(size * 0.7, size * 0.28)
    .lineTo(size * 0.84, size * 0.54)
    .lineTo(size * 0.66, size * 0.78)
    .lineTo(size * 0.32, size * 0.72)
    .lineTo(size * 0.18, size * 0.46)
    .stroke({ width: Math.max(2, size * 0.035), color: 0xe2e8f0, alpha: 0.4 });
  graphics
    .moveTo(size * 0.3, size * 0.32)
    .lineTo(size * 0.62, size * 0.6)
    .moveTo(size * 0.56, size * 0.22)
    .lineTo(size * 0.42, size * 0.68)
    .stroke({ width: Math.max(1, size * 0.025), color: 0xf8fafc, alpha: 0.18 });
};

const drawTile = (
  graphics: GraphicsInstance,
  cell: Extract<Cell, { type: 'tile' }>,
  size: number,
  cornerRadius: number,
) => {
  const fillColor = TILE_COLORS[cell.color];
  const shadowColor = TILE_SHADOWS[cell.color];

  graphics
    .roundRect(0, size * 0.08, size, size * 0.92, cornerRadius)
    .fill({ color: shadowColor, alpha: 0.95 });

  graphics
    .roundRect(0, 0, size, size * 0.92, cornerRadius)
    .fill({ color: fillColor, alpha: 1 })
    .stroke({ width: Math.max(2, size * 0.04), color: 0xffffff, alpha: 0.16 });

  graphics
    .roundRect(
      size * 0.12,
      size * 0.12,
      size * 0.76,
      size * 0.22,
      cornerRadius * 0.8,
    )
    .fill({ color: 0xffffff, alpha: cell.color === 'yellow' ? 0.24 : 0.18 });

  if (!cell.frozen) {
    return;
  }

  graphics
    .roundRect(
      size * 0.05,
      size * 0.05,
      size * 0.9,
      size * 0.82,
      cornerRadius * 0.9,
    )
    .stroke({ width: Math.max(3, size * 0.05), color: 0xe0f2fe, alpha: 0.85 });

  graphics
    .circle(size * 0.74, size * 0.24, size * 0.08)
    .fill({ color: 0xffffff, alpha: 0.24 });

  const damage = Math.max(0, cell.maxHp - cell.hp);

  if (damage >= 1) {
    graphics
      .moveTo(size * 0.24, size * 0.22)
      .lineTo(size * 0.48, size * 0.5)
      .lineTo(size * 0.36, size * 0.72)
      .stroke({ width: Math.max(2, size * 0.03), color: 0xf8fafc, alpha: 0.6 });
  }

  if (damage >= 2) {
    graphics
      .moveTo(size * 0.52, size * 0.16)
      .lineTo(size * 0.62, size * 0.42)
      .lineTo(size * 0.76, size * 0.68)
      .stroke({
        width: Math.max(2, size * 0.03),
        color: 0xf8fafc,
        alpha: 0.85,
      });
  }

  if (cell.maxHp >= 3) {
    graphics
      .roundRect(
        size * 0.16,
        size * 0.16,
        size * 0.68,
        size * 0.68,
        cornerRadius * 0.7,
      )
      .stroke({
        width: Math.max(2, size * 0.035),
        color: 0xbae6fd,
        alpha: 0.5,
      });
  }
};

const drawEmpty = (
  graphics: GraphicsInstance,
  size: number,
  cornerRadius: number,
) => {
  drawRoundedRect(
    graphics,
    size,
    cornerRadius,
    0x0f172a,
    0x1e293b,
    Math.max(1, size * 0.025),
    0.92,
  );
  graphics
    .roundRect(
      size * 0.16,
      size * 0.16,
      size * 0.68,
      size * 0.68,
      cornerRadius * 0.75,
    )
    .stroke({ width: Math.max(1, size * 0.02), color: 0x334155, alpha: 0.45 });
};

const drawCellGraphic = (
  graphics: GraphicsInstance,
  cell: Cell,
  size: number,
  cornerRadius: number,
) => {
  graphics.clear();

  if (cell.type === 'empty') {
    drawEmpty(graphics, size, cornerRadius);
    return;
  }

  if (cell.type === 'stone') {
    drawStone(graphics, size, cornerRadius);
    return;
  }

  drawTile(graphics, cell, size, cornerRadius);
};

const computeLayout = (
  width: number,
  height: number,
  rows: number,
  cols: number,
): LayoutMetrics => {
  const inset = clamp(Math.min(width, height) * 0.06, 18, 34);
  const gap = clamp(
    Math.min(width / Math.max(cols, 1), height / Math.max(rows, 1)) * 0.08,
    6,
    12,
  );
  const availableWidth = Math.max(120, width - inset * 2);
  const availableHeight = Math.max(120, height - inset * 2);
  const cellSize = Math.floor(
    Math.min(
      (availableWidth - gap * Math.max(0, cols - 1)) / Math.max(cols, 1),
      (availableHeight - gap * Math.max(0, rows - 1)) / Math.max(rows, 1),
    ),
  );
  const boardWidth = cellSize * cols + gap * Math.max(0, cols - 1);
  const boardHeight = cellSize * rows + gap * Math.max(0, rows - 1);

  return {
    boardX: Math.round((width - boardWidth) / 2),
    boardY: Math.round((height - boardHeight) / 2),
    boardWidth,
    boardHeight,
    cellSize,
    gap,
    cornerRadius: Math.max(12, Math.round(cellSize * 0.24)),
  };
};

export class PixiBoardRenderer {
  private readonly options: BoardRendererOptions;
  private readonly app = new Application();
  private readonly stageRoot = new Container();
  private readonly boardRoot = new Container();
  private readonly overlayRoot = new Container();
  private readonly statusText = new Text({
    text: '',
    anchor: 0.5,
    style: {
      fill: 0xf8fafc,
      fontFamily: 'Georgia, ui-serif, serif',
      fontSize: 22,
      fontWeight: '700',
      letterSpacing: 1.2,
    },
  });
  private readonly backdrop = new Graphics();
  private readonly innerFrame = new Graphics();
  private host: HTMLDivElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private snapshot: GameControllerSnapshot | null = null;
  private stableGrid: Grid | null = null;
  private cellViews: CellView[][] = [];
  private layout: LayoutMetrics = {
    boardX: 0,
    boardY: 0,
    boardWidth: 0,
    boardHeight: 0,
    cellSize: 0,
    gap: 0,
    cornerRadius: 16,
  };
  private activeTurnAnimation: ActiveTurnAnimation | null = null;
  private invalidFeedback: InvalidFeedbackState | null = null;
  private handledInteractionId = 0;
  private motionProfile: MotionProfile;

  constructor(options: BoardRendererOptions) {
    this.options = options;
    this.motionProfile = options.motionProfile;
  }

  setMotionProfile(motionProfile: MotionProfile) {
    this.motionProfile = motionProfile;
  }

  async mount(host: HTMLDivElement) {
    this.host = host;

    await this.app.init({
      resizeTo: host,
      antialias: true,
      autoDensity: true,
      backgroundAlpha: 0,
    });

    host.appendChild(this.app.canvas);
    this.stageRoot.addChild(
      this.backdrop,
      this.innerFrame,
      this.boardRoot,
      this.overlayRoot,
      this.statusText,
    );
    this.app.stage.addChild(this.stageRoot);
    this.app.ticker.add(this.tick, this);

    this.resizeObserver = new ResizeObserver(() => {
      this.renderFrame();
    });
    this.resizeObserver.observe(host);

    if (this.snapshot) {
      this.renderFrame();
    }
  }

  destroy() {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.app.ticker.remove(this.tick, this);
    this.app.destroy({ removeView: true }, { children: true });
  }

  update(snapshot: GameControllerSnapshot) {
    const priorSnapshot = this.snapshot;
    const priorStableGrid = this.stableGrid ? cloneGrid(this.stableGrid) : null;

    this.snapshot = snapshot;

    if (!priorSnapshot || !priorStableGrid) {
      this.stableGrid = cloneGrid(snapshot.gameState.grid);
      this.handledInteractionId = snapshot.interactionId;
      this.activeTurnAnimation = null;
      this.invalidFeedback = null;
      this.renderFrame();
      return;
    }

    const turnAnimationSpec = createTurnAnimationSpec(
      priorStableGrid,
      snapshot,
      this.motionProfile,
    );

    if (
      turnAnimationSpec &&
      turnAnimationSpec.turnId !== this.activeTurnAnimation?.spec.turnId
    ) {
      this.activeTurnAnimation = {
        spec: turnAnimationSpec,
        elapsedMs: 0,
        completionNotified: false,
      };
      this.invalidFeedback = null;
      this.renderFrame();
      return;
    }

    if (snapshot.interactionId !== this.handledInteractionId) {
      this.handledInteractionId = snapshot.interactionId;
      const invalidFeedback = createInvalidTapFeedback(
        snapshot,
        this.motionProfile,
      );
      if (invalidFeedback) {
        this.invalidFeedback = {
          spec: invalidFeedback,
          elapsedMs: 0,
        };
      }
    }

    if (!snapshot.inputLocked && snapshot.pendingEvents.length === 0) {
      this.activeTurnAnimation = null;
      this.stableGrid = cloneGrid(snapshot.gameState.grid);
      if (!snapshot.lastResolution) {
        this.invalidFeedback = null;
      }
    }

    this.renderFrame();
  }

  private readonly tick = (ticker: Ticker) => {
    const deltaMs = ticker.deltaMS;
    let needsRender = false;

    if (this.activeTurnAnimation) {
      this.activeTurnAnimation.elapsedMs = Math.min(
        this.activeTurnAnimation.spec.totalDurationMs,
        this.activeTurnAnimation.elapsedMs + deltaMs,
      );
      needsRender = true;

      if (
        this.activeTurnAnimation.elapsedMs >=
          this.activeTurnAnimation.spec.totalDurationMs &&
        !this.activeTurnAnimation.completionNotified
      ) {
        this.activeTurnAnimation.completionNotified = true;
        this.stableGrid = cloneGrid(this.activeTurnAnimation.spec.finalGrid);
        this.options.onTurnAnimationComplete();
      }
    }

    if (this.invalidFeedback) {
      this.invalidFeedback.elapsedMs = Math.min(
        this.invalidFeedback.spec.durationMs,
        this.invalidFeedback.elapsedMs + deltaMs,
      );
      needsRender = true;

      if (
        this.invalidFeedback.elapsedMs >= this.invalidFeedback.spec.durationMs
      ) {
        this.invalidFeedback = null;
      }
    }

    if (needsRender) {
      this.renderFrame();
    }
  };

  private ensureCellViews(rows: number, cols: number) {
    const matchesDimensions =
      this.cellViews.length === rows &&
      this.cellViews.every((row) => row.length === cols);

    if (matchesDimensions) {
      return;
    }

    destroyChildren(this.boardRoot);
    this.cellViews = [];

    for (let row = 0; row < rows; row += 1) {
      const viewRow: CellView[] = [];

      for (let col = 0; col < cols; col += 1) {
        const container = new Container();
        const base = new Graphics();
        const overlay = new Graphics();

        container.addChild(base, overlay);
        container.eventMode = 'static';
        container.cursor = 'pointer';
        container.on('pointertap', (_event: FederatedPointerEvent) => {
          this.options.onCellTap({ row, col });
        });
        this.boardRoot.addChild(container);
        viewRow.push({ row, col, container, base, overlay });
      }

      this.cellViews.push(viewRow);
    }
  }

  private renderFrame() {
    if (!this.snapshot || !this.host) {
      return;
    }

    const rows = this.snapshot.gameState.grid.length;
    const cols = this.snapshot.gameState.grid[0]?.length ?? 0;

    if (rows === 0 || cols === 0) {
      return;
    }

    this.ensureCellViews(rows, cols);
    this.layout = computeLayout(
      this.host.clientWidth,
      this.host.clientHeight,
      rows,
      cols,
    );
    this.drawBackdrop();

    if (this.activeTurnAnimation) {
      this.drawAnimatedBoard(this.activeTurnAnimation);
    } else {
      this.drawStaticBoard(this.stableGrid ?? this.snapshot.gameState.grid);
    }

    if (this.invalidFeedback) {
      this.applyInvalidFeedback(this.invalidFeedback);
    }

    this.drawStatusOverlay();
  }

  private drawBackdrop() {
    const width = this.host?.clientWidth ?? 0;
    const height = this.host?.clientHeight ?? 0;

    this.backdrop.clear();
    this.backdrop
      .roundRect(10, 10, Math.max(0, width - 20), Math.max(0, height - 20), 28)
      .fill({ color: 0x020617, alpha: 0.24 })
      .stroke({ width: 1, color: 0x67e8f9, alpha: 0.12 });

    this.innerFrame.clear();
    this.innerFrame
      .roundRect(
        this.layout.boardX - 12,
        this.layout.boardY - 12,
        this.layout.boardWidth + 24,
        this.layout.boardHeight + 24,
        this.layout.cornerRadius + 10,
      )
      .stroke({ width: 2, color: 0xe2e8f0, alpha: 0.08 });
  }

  private drawStaticBoard(grid: Grid) {
    this.overlayRoot.visible = false;
    destroyChildren(this.overlayRoot);

    this.cellViews.forEach((rowViews, row) => {
      rowViews.forEach((view, col) => {
        const cell = grid[row][col];
        this.positionCell(view, row, col, 0);
        drawCellGraphic(
          view.base,
          cell,
          this.layout.cellSize,
          this.layout.cornerRadius,
        );
        view.base.alpha = 1;
        view.base.scale.set(1);
        view.overlay.clear();
        view.overlay.alpha = 1;
        view.overlay.position.set(0, 0);
        view.overlay.scale.set(1);
        view.container.alpha = 1;
        view.container.rotation = 0;
      });
    });
  }

  private drawAnimatedBoard(animation: ActiveTurnAnimation) {
    const { spec } = animation;
    const clearProgress = clamp(
      animation.elapsedMs / spec.clearDurationMs,
      0,
      1,
    );
    const fallElapsedMs = Math.max(
      0,
      animation.elapsedMs - spec.clearDurationMs,
    );
    const fallProgress =
      spec.fallDurationMs === 0
        ? 1
        : clamp(fallElapsedMs / spec.fallDurationMs, 0, 1);
    const endElapsedMs = Math.max(
      0,
      animation.elapsedMs - spec.clearDurationMs - spec.fallDurationMs,
    );
    const endProgress =
      spec.endDurationMs === 0
        ? 0
        : clamp(endElapsedMs / spec.endDurationMs, 0, 1);
    const hiddenDestinations = createHiddenDestinationSet(spec.fallMoves);
    const movingSources = createMovingSourceSet(spec.fallMoves);
    const showFinalGrid = fallProgress >= 1;

    destroyChildren(this.overlayRoot);
    this.overlayRoot.visible = true;

    this.cellViews.forEach((rowViews, row) => {
      rowViews.forEach((view, col) => {
        const key = getPositionKey({ row, col });
        const clearHit = spec.clearGroup.some(
          (position) => position.row === row && position.col === col,
        );
        const crackedHit = spec.cracked.find(
          (tile) => tile.row === row && tile.col === col,
        );
        const thawedHit = spec.thawed.some(
          (position) => position.row === row && position.col === col,
        );
        let cell: Cell;

        if (showFinalGrid) {
          cell = spec.finalGrid[row][col];
        } else if (movingSources.has(key)) {
          cell = { type: 'empty' };
        } else if (hiddenDestinations.has(key)) {
          cell = { type: 'empty' };
        } else {
          cell = spec.preGravityGrid[row][col];
        }

        this.positionCell(view, row, col, 0);
        drawCellGraphic(
          view.base,
          cell,
          this.layout.cellSize,
          this.layout.cornerRadius,
        );
        view.base.alpha = 1;
        view.base.scale.set(1);
        view.overlay.clear();
        view.overlay.position.set(0, 0);
        view.overlay.scale.set(1);
        view.container.alpha = 1;
        view.container.rotation = 0;

        if (clearHit && clearProgress < 1) {
          const sourceCell = getCellAt(this.stableGrid ?? spec.preGravityGrid, {
            row,
            col,
          });

          if (sourceCell) {
            const fade = 1 - easeOutCubic(clearProgress);
            drawCellGraphic(
              view.overlay,
              sourceCell,
              this.layout.cellSize,
              this.layout.cornerRadius,
            );
            view.overlay.alpha = fade;
            view.overlay.scale.set(1 - clearProgress * 0.18);
            view.overlay.position.set(
              this.layout.cellSize * clearProgress * 0.08,
              this.layout.cellSize * clearProgress * 0.08,
            );
          }
        }

        if ((crackedHit || thawedHit) && clearProgress < 1) {
          const shimmer = 0.45 + Math.sin(clearProgress * Math.PI) * 0.4;
          view.overlay
            .roundRect(
              4,
              4,
              this.layout.cellSize - 8,
              this.layout.cellSize - 8,
              this.layout.cornerRadius * 0.85,
            )
            .stroke({
              width: Math.max(3, this.layout.cellSize * 0.05),
              color: thawedHit ? 0x67e8f9 : 0xffffff,
              alpha: shimmer,
            });
          if (crackedHit) {
            view.overlay
              .moveTo(this.layout.cellSize * 0.24, this.layout.cellSize * 0.18)
              .lineTo(this.layout.cellSize * 0.48, this.layout.cellSize * 0.54)
              .lineTo(this.layout.cellSize * 0.38, this.layout.cellSize * 0.74)
              .stroke({
                width: Math.max(2, this.layout.cellSize * 0.03),
                color: 0xffffff,
                alpha: 0.7,
              });
          }
        }
      });
    });

    if (spec.fallMoves.length > 0 && fallProgress < 1) {
      spec.fallMoves.forEach((move) => {
        const sourcePosition = { row: move.fromRow, col: move.col };
        const destinationPosition = { row: move.toRow, col: move.col };
        const movingCell = getCellAt(spec.preGravityGrid, sourcePosition);
        const sourcePoint = this.cellOrigin(
          sourcePosition.row,
          sourcePosition.col,
        );
        const destinationPoint = this.cellOrigin(
          destinationPosition.row,
          destinationPosition.col,
        );

        if (!movingCell || !sourcePoint || !destinationPoint) {
          return;
        }

        const tileGraphic = new Graphics();
        const rise = 1 - easeInOutCubic(fallProgress);
        const x = sourcePoint.x;
        const y =
          sourcePoint.y +
          (destinationPoint.y - sourcePoint.y) * easeInOutCubic(fallProgress);

        drawCellGraphic(
          tileGraphic,
          movingCell,
          this.layout.cellSize,
          this.layout.cornerRadius,
        );
        tileGraphic.position.set(x, y - rise * 8);
        tileGraphic.alpha = 1;
        this.overlayRoot.addChild(tileGraphic);
      });
    }

    if (spec.outcome && endProgress > 0) {
      const frameColor = spec.outcome === 'win' ? 0x4ade80 : 0xfb7185;
      const alpha = easeOutCubic(endProgress) * 0.36;
      const pulse = 1 + Math.sin(endProgress * Math.PI) * 0.015;

      this.innerFrame.clear();
      this.innerFrame
        .roundRect(
          this.layout.boardX - 14,
          this.layout.boardY - 14,
          (this.layout.boardWidth + 28) * pulse,
          (this.layout.boardHeight + 28) * pulse,
          this.layout.cornerRadius + 12,
        )
        .stroke({ width: 4, color: frameColor, alpha });
    }
  }

  private drawStatusOverlay() {
    if (!this.snapshot) {
      return;
    }

    if (this.activeTurnAnimation?.spec.outcome) {
      this.statusText.text =
        this.activeTurnAnimation.spec.outcome === 'win'
          ? 'GOAL HIT'
          : 'BOARD LOCKED';
      this.statusText.style.fill =
        this.activeTurnAnimation.spec.outcome === 'win' ? 0x86efac : 0xfda4af;
      this.statusText.alpha = 0.88;
    } else if (this.invalidFeedback) {
      const reason = this.invalidFeedback.spec.reason;
      this.statusText.text =
        reason === 'group-too-small'
          ? 'Group too small'
          : reason === 'not-a-normal-tile'
            ? 'Frozen, stone, or empty'
            : reason === 'color-limit-exceeded'
              ? 'Color pop limit'
              : 'Tap ignored';
      this.statusText.style.fill =
        tintForReason[this.invalidFeedback.spec.reason];
      this.statusText.alpha =
        0.92 -
        clamp(
          this.invalidFeedback.elapsedMs / this.invalidFeedback.spec.durationMs,
          0,
          1,
        ) *
          0.3;
    } else {
      this.statusText.text = '';
      this.statusText.alpha = 0;
    }

    this.statusText.position.set(
      this.host!.clientWidth / 2,
      Math.max(28, this.layout.boardY - 20),
    );
  }

  private applyInvalidFeedback(feedback: InvalidFeedbackState) {
    const targetView =
      this.cellViews[feedback.spec.position.row]?.[feedback.spec.position.col];

    if (!targetView) {
      return;
    }

    const progress = clamp(feedback.elapsedMs / feedback.spec.durationMs, 0, 1);
    const amplitude =
      Math.sin(progress * Math.PI * 5) *
      (1 - progress) *
      Math.max(4, this.layout.cellSize * 0.05);
    const origin = this.cellOrigin(
      feedback.spec.position.row,
      feedback.spec.position.col,
    );

    if (!origin) {
      return;
    }

    targetView.container.position.set(origin.x + amplitude, origin.y);
    targetView.overlay.clear();
    targetView.overlay
      .roundRect(
        2,
        2,
        this.layout.cellSize - 4,
        this.layout.cellSize - 4,
        this.layout.cornerRadius * 0.9,
      )
      .stroke({
        width: Math.max(3, this.layout.cellSize * 0.05),
        color: tintForReason[feedback.spec.reason],
        alpha: 0.85 - progress * 0.4,
      });
  }

  private positionCell(
    view: CellView,
    row: number,
    col: number,
    offsetX: number,
  ) {
    const point = this.cellOrigin(row, col);

    if (!point) {
      return;
    }

    view.container.position.set(point.x + offsetX, point.y);
  }

  private cellOrigin(row: number, col: number) {
    return {
      x: this.layout.boardX + col * (this.layout.cellSize + this.layout.gap),
      y: this.layout.boardY + row * (this.layout.cellSize + this.layout.gap),
    };
  }
}
