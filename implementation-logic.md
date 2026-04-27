# calm collapse — Generic Implementation Logic (no language-specific code)

This document describes a generic, language-agnostic implementation approach for the game: data shapes, processing order, and algorithms. It is intended as an implementation blueprint, not a concrete code drop.

## 1) Recommended module boundaries

- **Grid engine (pure logic)**: all rules that transform `{ grid, tilesCleared, movesLeft }` → new state.
- **Renderer (UI)**: draws cells based on state; plays animations; never mutates game rules directly.
- **Controller (game loop)**: loads levels, handles input, runs “tap lifecycle” (select → clear → thaw → gravity → end check), prevents overlapping actions.
- **Audio (optional)**: events like `clear`, `crack`, `fall`, `win`, `lose`.

## 2) Core data model

### 2.1 Cell model

Represent each cell as one of:

- **Empty**: `{ type: "empty" }`
- **Stone**: `{ type: "stone" }`
- **Tile**: `{ type: "tile", color, frozen, hp }`

Where:

- `color ∈ { blue, green, purple, yellow, red }`
- `frozen ∈ { true, false }`
- `hp`: integer; normal tiles use `1`, frozen tiles start at `2`

### 2.2 Grid model

- `grid` is a 2D matrix: `grid[row][col]` for `row ∈ [0..rows-1]`, `col ∈ [0..cols-1]`.
- `rows = grid.length`
- `cols = grid[0].length`

### 2.3 Game state model

- `tilesCleared`: integer, starts at `0`
- `movesLeft`: integer, starts at `goal.moves`
- `goal`: `{ tiles, moves }`

## 3) How a grid should look (authoring + visualization)

### 3.1 Authoring grid (level input)

Author levels as a 2D array of compact cell codes:

- `r g b y p` = normal color tiles
- `fr fg fb` = frozen red/green/blue (and similarly `fy`, `fp`)
- `s` = stone
- `""` (or `null`) = empty

Example (8×8), shown as a matrix of codes:

Row\Col  0   1   2   3   4   5   6   7
0       y   y   g   g   p   p   r   r
1       y   s   g   s   p   s   r   r
2       b   b   y   r   r   s   y   y
3       b   s   fb  r   r   fg  s   y
4       p   p   s   r   r   s   g   g
5       p   r   r   b   b   y   g   g
6       p   r   b   b   y   y   g   s
7       s   p   b   y   y   g   g   s

### 3.2 Runtime grid (engine representation)

When parsing the authored codes, map them into the cell model:

- `""/null` → empty cell
- `s` → stone
- single-letter color → tile with `{ frozen:false, hp:1 }`
- `fX` (e.g., `fb`) → tile with `{ frozen:true, hp:2 }`, color = `X`’s mapped color

## 4) Tap lifecycle (the turn pipeline)

Implement each user tap as a deterministic pipeline:

1. **Select group** (flood fill from tap position)
2. **Validate** (group must be size ≥ 2)
3. **Apply tap**:
   - clear group
   - decrement move
   - apply thaw hits to adjacent frozen tiles
   - increment `tilesCleared`
4. **Apply gravity** (per column; stones split columns into segments)
5. **Check end state** (win/lose/playing)

This sequence should be run atomically (i.e., input is ignored while it runs).

## 5) Group selection algorithm (flood fill)

**Inputs**: `grid`, `(row, col)` tapped.

**Rules**:

- If tapped cell is not a tile, or is a frozen tile: return empty group.
- Target color is the tapped tile’s color.
- Traverse orthogonal neighbors only (4-directional).
- Include neighbor tiles if:
  - type is tile,
  - color matches target,
  - neighbor is not frozen.

**Output**: list of `{row, col}` positions for the connected component.

Implementation notes:

- Use BFS (queue) or DFS (stack); keep a `visited` boolean matrix.
- Do not include diagonals.

## 6) Tap resolution (clear + thaw hits)

Given a valid group (size ≥ 2):

### 6.1 Clear

- For each position in group: set that cell to empty.
- `tilesCleared += groupSize`

### 6.2 Spend move

- `movesLeft -= 1`

### 6.3 Thaw hits to adjacent frozen tiles

For each cleared position `(r, c)`:

- For each of its 4 neighbors `(nr, nc)` in-bounds:
  - If the neighbor is a frozen tile:
    - `hp -= 1`
    - If `hp <= 0`:
      - set `frozen = false`
      - set `hp = 1` (now behaves like a normal tile)

Important behavior:

- A frozen tile can take multiple hits in one move if adjacent to multiple cleared cells.
- Thawing does not clear the tile; it only makes it eligible for grouping in later moves.

## 7) Gravity algorithm (stones as floors)

**Goal**: tiles fall “down” (increasing row index) to fill empty spaces, without passing stones.

Recommended approach per column:

- Maintain `writeRow`, starting at the bottom row.
- Iterate `row` from bottom → top:
  - If cell is **stone**:
    - set `writeRow = row - 1` (stone becomes the floor for the segment above)
  - Else if cell is **tile**:
    - move this tile to `writeRow` (if different), set the original to empty
    - decrement `writeRow`
  - Else if cell is **empty**: do nothing

No new tiles are created. Only vertical movement occurs.

Optional (useful for animation):

- Record each moved tile as `{ col, fromRow, toRow, distance }`.

## 8) End-state rules

After gravity:

- If `tilesCleared >= goal.tiles` → `win`
- Else if `movesLeft == 0` → `lose`
- Else → `playing`

## 9) Controller responsibilities (generic)

### 9.1 Input gating

- Ignore taps while a tap lifecycle is running (prevents race conditions and double-spends).

### 9.2 Level load/reset

On level load:

- Parse level data into grid.
- Set `tilesCleared = 0`.
- Set `movesLeft = goal.moves`.
- Render initial board and HUD.

### 9.3 HUD values

Display:

- current level number/id
- `movesLeft`
- `tilesCleared / goal.tiles`

## 10) Solvability checks (recommended for “every level must have a solution”)

Because there is no randomness and no tile spawning, you can validate solvability offline:

- Define a **state** as the full grid + `tilesCleared` + `movesLeft`.
- Define **actions** as all tap positions that produce a group ≥ 2.
- Simulate transitions using the exact tap lifecycle (clear → hits → gravity → end check).
- Search for any path to win within `goal.moves`:
  - BFS/DFS with pruning, or A* with a heuristic (e.g., remaining tiles to clear).

Practical constraints for a solver:

- Hash/canonicalize grid states to avoid revisiting.
- Prune when `movesLeft` is 0 or when even clearing *all remaining tiles* can’t reach `goal.tiles`.

## 11) “Special tiles” usage guideline

Do not include stones/frozen tiles “just because”:

- Each stone/frozen element should enforce a specific decision constraint (ordering, gating, gravity shaping, teaching).
- Prefer the minimum number needed to achieve the intended puzzle structure.

## 12) Implementation constraints (avoid unsolvable / annoying / repetitive levels)

These are constraints on the *engine + controller behavior* that must be correct and consistent. Violating them can silently turn a designed-solvable level into an unsolvable one, or make play feel unfair/repetitive.

### 12.1 Correctness constraints (solvability-critical)

- **Exact rule parity everywhere**: the tap lifecycle used in gameplay must match the lifecycle used in any tester/solver tooling (same group rules, hit rules, gravity, and end checks). Even small mismatches can produce “solvable in solver, not solvable in game” bugs.
- **Moves decrement only on a valid clear**: reject taps that produce group size `< 2` without spending moves. Spending moves on invalid taps can make intended solutions impossible.
- **Frozen tiles are not groupable until thawed**: do not allow frozen tiles to be selected as the origin of a flood fill or included in a group. Allowing them changes reachable states and trivializes/invalidates puzzles.
- **Adjacency hits are computed per cleared cell, with accumulation**: a frozen tile must be able to take multiple hits in a single move if adjacent to multiple cleared cells; hits must not be “deduped” by frozen tile position.
- **Hit timing is after the clear, before gravity**: apply group removal first, then apply thaw hits on neighbors, then apply gravity. Changing this order alters reachable configurations and can break designed dependency chains.
- **Gravity must be column-local and stone-segmented**: tiles fall only vertically; stones must act as immovable floors splitting a column into independent segments. If tiles can pass stones (or if stones don’t reset the segment write position), puzzle structure collapses.
- **No tile spawning / refilling**: if the implementation adds implicit spawning (even accidentally), it changes the game from deterministic finite-state to stochastic/infinite, invalidating move budgets and solvability expectations.
- **Deterministic iteration order**: when multiple tiles fall, the final grid must not depend on iteration quirks (e.g., scanning direction bugs). The same input state must always produce the same output state.
- **Bounds + parsing validation**: invalid cell codes, ragged `cells` arrays, or inconsistent `rows/cols` should fail loudly (or be normalized deterministically). Silent mis-parses can create levels that are “unsolvable” only because the runtime grid isn’t what was authored.

### 12.2 Anti-softlock constraints (avoid terminal “stuck boards” feeling)

Because there is no reshuffle, no spawn, and invalid taps cost nothing, a “stuck” board (no groups ≥ 2) is terminal until restart. Implementation should therefore:

- **Expose terminal stuck state** (recommended): detect when there are *no* legal moves while `tilesCleared < goal.tiles` and `movesLeft > 0`, and treat it as a loss (or a clear, explicit “No moves” end). Leaving the player to manually discover “nothing works” is frustrating.
- **Compute “legal move exists” from the same rule as taps**: legal-move detection must ignore frozen tiles and require groups ≥ 2, or it will misreport availability.

### 12.3 UX / pacing constraints (avoid annoyance)

- **Input locking across the full lifecycle**: prevent overlapping taps while a move is resolving (clear → hits → gravity → end check). Overlaps can double-spend moves or apply gravity from the wrong baseline grid.
- **Clear feedback on rejected taps** (recommended): if a tap produces group size `< 2` or hits a frozen/stone/empty cell, give subtle feedback (e.g., shake/flash) so the player understands it didn’t “count.”
- **Consistent selection rules**: avoid any UI affordance (hover, highlight) that suggests frozen tiles are tappable/clearable; this reduces “trial taps” that feel repetitive.
- **Frozen tiles must look unmistakably different**: ensure frozen (and “cracked frozen”, if you show intermediate HP) is clearly distinguishable from normal neighbors via overlay/border/glow/filter so players can plan without misreads.

### 12.4 Variety constraints (avoid repetitive feel driven by implementation shortcuts)

Repetition often comes from the engine collapsing distinct mechanics into the same outcome. Avoid these implementation shortcuts:

- **Don’t treat frozen as “just a color variant”**: frozen is a state with different interactivity; if you accidentally allow grouping or make thawing happen without adjacency hits, it becomes a cosmetic effect and levels feel samey.
- **Don’t treat stones as “just unclickable tiles”**: stones must also shape gravity (segment floors). If stones only block taps but don’t affect falling, they stop creating interesting structural puzzles.
- **Avoid hidden randomness**: keep resolution deterministic so level design can reliably craft unique, learnable patterns rather than “try again until it works.”

## 13) Audio events to retain (current sound set)

Retain these gameplay sounds and their triggers (names are conceptual; implementation may differ):

- **Group clear “clink”**: play once when a valid group (size ≥ 2) is cleared.
- **Frozen crack / shatter**: play when at least one frozen tile takes a hit but remains frozen (i.e., `hp` decreases but is still > 0 after hits).
- **Fall / settle**: play after gravity if at least one tile actually moved.
- **Win sting**: play when the end state becomes `win`.
- **Lose tone**: play when the end state becomes `lose`.

Implementation constraints:

- Create/resume audio only after a user gesture (common browser requirement).
- Avoid tying audio timing to frame-perfect animation events; trigger based on rule events (clear/crack/fall/win/lose) so behavior stays consistent across renderers.
