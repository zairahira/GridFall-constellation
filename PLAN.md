# Calm Collapse — Phase-wise Implementation Plan

## Phase 0 — Project Setup

- Create a `Vite + React + TypeScript` app shell.
- Add `PixiJS`, `Vitest`, `Playwright`, linting, formatting, and a basic folder structure.
- Define core types from `logic.md` and `implementation-logic.md`.
- Exit criteria: app boots, test runner works, and folders are ready.

## Phase 1 — Core Engine

- Implement pure game logic in `src/engine/`: cell parsing, grid model, state model, flood fill, and valid-group detection.
- Implement the move pipeline exactly as specified: clear → spend move → thaw hits → gravity → end check.
- Add legal-move detection and stuck-board detection.
- Exit criteria: engine runs without any UI dependency.

## Phase 2 — Engine Validation

- Add unit tests for rule-critical behavior:
  - invalid taps cost `0` moves
  - frozen tiles cannot start or join groups
  - thaw hits stack from multiple cleared neighbors
  - stones split gravity into segments
  - win takes priority over `movesLeft == 0`
- Exit criteria: all core rules are covered and deterministic.

## Phase 3 — Level System

- Define the level JSON schema based on `logic.md`.
- Add a level parser/validator with loud failures for bad codes, ragged rows, or mismatched dimensions.
- Create a starter set of tutorial and test levels.
- Exit criteria: levels load reliably and invalid data is rejected clearly.

## Phase 4 — Game Controller

- Build a controller layer in `src/controller/` to orchestrate level load, reset, tap handling, input locking, and end states.
- Keep the controller separate from renderer and engine.
- Add event outputs for `clear`, `crack`, `fall`, `win`, and `lose`.
- Exit criteria: one full move lifecycle works from user input to updated state.

## Phase 5 — Board Renderer

- Build `PixiJS` board rendering in `src/renderer/`.
- Render normal tiles, frozen tiles, cracked frozen state, stones, empty cells, and falling/clear animations.
- Add tap feedback for invalid selections.
- Exit criteria: board is fully playable visually.

## Phase 6 — React UI Shell

- Build HUD and app UI in `src/ui/`: moves left, cleared/goal, level label, restart, next level, win/lose overlays, and settings.
- Connect the React shell to controller state cleanly.
- Exit criteria: complete playable loop with game UI around the board.

## Phase 7 — Audio and Polish

- Add sound triggers for `clear`, `crack`, `fall`, `win`, and `lose`.
- Add animation timing polish, subtle feedback, responsive layout, and mobile-friendly input.
- Exit criteria: game feels production-quality for MVP.

## Phase 8 — Content Tooling

- Build a small level preview/debug screen.
- Add an offline level validator and, later, a solver using the same engine rules.
- Use tooling to verify shipped levels are solvable.
- Exit criteria: level creation becomes repeatable and safe.

## Phase 9 — Scale Features

- Add persistence for progress and settings.
- Add analytics hooks, remote level delivery, A/B tuning, and feature flags if needed.
- Prepare `Capacitor` packaging for mobile.
- Exit criteria: project is ready to grow beyond MVP.

## Suggested Timeline

- Week 1: Phases 0–2
- Week 2: Phases 3–5
- Week 3: Phases 6–7
- Week 4+: Phases 8–9
