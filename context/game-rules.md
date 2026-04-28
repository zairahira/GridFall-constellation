# calm collapse — Game Logic (spec)

This document describes the *game rules and state transitions* as implemented by the current project. It intentionally contains **no code**.

## 1) Core objective

- Each level defines a **tile-clear goal** `goal.tiles` and a **move budget** `goal.moves`.
- You **win** as soon as `tilesCleared >= goal.tiles`.
- You **lose** when `movesLeft == 0` *and* the win condition is not already met.

Notes:
- Only tiles that are actually removed from the board count toward `tilesCleared`. Thawing/chipping frozen tiles does **not** increase the cleared count.
- Stone tiles are never cleared.

## 2) Board model

The board is a rectangular grid `rows × cols`. Each cell is exactly one of:

- **Empty**: contains nothing.
- **Stone**: indestructible blocker; never moves; blocks falling in its column.
- **Tile**: colored, may be frozen or normal, and may move due to gravity.

### Tile colors

Tiles come in these colors (names reflect the runtime model):

- `blue`, `green`, `purple`, `yellow`, `red`

### Frozen tiles (hit points)

A frozen tile has:

- `frozen = true`
- `hp = 2` initially

A normal tile has:

- `frozen = false`
- `hp = 1`

Frozen tiles can fall due to gravity like any other tile, but they cannot be selected into groups while frozen.

## 3) Level data format (inputs)

Levels are stored as JSON with:

- `grid.rows`, `grid.cols`
- `grid.cells`: 2D array of cell codes (strings or empty)
- `goal.tiles`, `goal.moves`

Cell code semantics:

- `""` or `null`/missing: empty cell
- `"s"`: stone cell
- `"b"|"g"|"p"|"y"|"r"`: normal colored tile
- `"fb"|"fg"|"fp"|"fy"|"fr"`: frozen tile of that color (starts frozen with `hp=2`)

### Legends (progressive)

When describing or designing levels, the shorthand “legend” typically evolves as mechanics are introduced:

**Legend — Colors only (early/tutorial)**
- `r g b y p` = normal color tiles

**Legend — Adds frozen**
- `fr fg fb` = frozen red/green/blue (same pattern applies to other colors, e.g. `fy`, `fp`)

**Legend — Adds stones**
- `s` = stone

## 4) Game state (per playthrough)

The game state needed for logic is:

- `grid`: the current board (cells as described above)
- `tilesCleared`: integer counter (starts at 0 each level)
- `movesLeft`: integer counter (starts at `goal.moves`)
- `goal`: `{ tiles, moves }` from the level

The UI additionally uses an input lock while resolving a move; it does not affect the underlying rules.

## 5) What a “move” is

A player action becomes a **move** only if it successfully clears a group:

- Tapping a cell that does not produce a clearable group costs **0** moves.
- Clearing any valid group costs **exactly 1** move (independent of group size).

## 6) Group selection (tap → flood fill)

When the player taps a cell `(row, col)`:

1. If the tapped cell is **not a normal (non-frozen) tile**, no group is formed.
2. Otherwise, form a **group** by taking the tapped tile and all tiles that are:
   - orthogonally adjacent (up/down/left/right; no diagonals),
   - the **same color** as the tapped tile,
   - **not frozen**,
   - connected via a path of such tiles.
3. If the resulting group size is `< 2`, the tap is rejected (no clear, no move spent).

Important: Frozen tiles are excluded from group membership and cannot be the starting point of a group.

## 7) Tap resolution (state transition)

If a valid group (size ≥ 2) is formed, resolve the move in this order:

1. **Clear the group**
   - Every cell in the group becomes **empty**.
   - `tilesCleared += groupSize`.
2. **Spend one move**
   - `movesLeft -= 1`.
3. **Damage adjacent frozen tiles (“thaw hits”)**
   - For each cleared cell in the group, inspect its 4 orthogonal neighbors.
   - If a neighbor is a **frozen tile**, it takes **1 hit**: `hp -= 1`.
   - If a frozen tile’s `hp` reaches `0` (or below), it becomes a **normal tile**:
     - `frozen = false`
     - `hp = 1`

Clarifications:
- A single frozen tile can take **multiple hits in the same move** if it is adjacent to multiple cleared cells.
- Frozen tiles are **not removed** by hits; hits only thaw them into a normal tile when `hp` is exhausted.

## 8) Gravity resolution

After the tap effects are applied, gravity runs to settle tiles downward:

- Gravity acts **per column**, independently.
- Tiles fall straight down through empty cells.
- Stone cells behave like immovable “floors” that split a column into independent vertical segments:
  - Tiles above a stone fall only within the space above that stone.
  - Tiles never pass through stones.
- There is **no spawning** of new tiles; gravity only relocates existing tiles.

## 9) End-of-turn checks

After gravity:

1. Check end state:
   - If `tilesCleared >= goal.tiles` → **win**
   - Else if `movesLeft == 0` → **lose**
   - Else → continue playing

## 10) Practical implications / edge cases

- **Frozen tiles are “unplayable” until thawed**: because they cannot be tapped or included in groups while `frozen=true`.
- **Thawing requires adjacency to a cleared group**, not tapping the frozen tile itself.
- **“Two taps” vs “two hits” wording**: some UI copy may describe frozen tiles as taking two taps; mechanically, thawing is driven by *adjacent clear hits* (potentially multiple in one move), and the tile still must be cleared later as part of a normal group.
- **Goal feasibility depends on destructible count**: only non-stone tiles can ever contribute to `tilesCleared`.
- **Win takes precedence over running out of moves**: if the final move hits/exceeds the tile goal, the result is a win even if `movesLeft` becomes 0 afterward.

## 11) Level design constraints (solvability + meaningful blockers)

This game is deterministic (no tile spawning, no randomness), so “solvable” means: **there exists at least one sequence of valid clears (groups ≥ 2) of length ≤ `goal.moves` that reaches `tilesCleared >= goal.tiles`.** Every shipped level should satisfy that.

### Hard constraints (must hold)

- **Clearable tile bound**: `goal.tiles` must be ≤ the count of non-stone tiles present in the level (since stones never clear and no new tiles spawn).
- **At least one legal first move**: the initial grid must contain at least one group of size ≥ 2 consisting of non-frozen tiles (otherwise the player cannot spend any moves).
- **No unreachable frozen** (if frozen is used): every frozen tile must be positioned such that it can receive at least one adjacency hit along some valid line of play (i.e., it cannot be permanently isolated from all possible clears by stones/edges/empties).
- **A full solution exists**: validate (by manual playtesting or an offline solver) that the level can reach the goal within the move budget.

### Anti-frustration constraints (strongly recommended)

- **Avoid early dead states**: try to prevent common play lines from quickly producing a board with *no* groups ≥ 2 before the goal is met (a “stuck” board). Because there is no reshuffle/spawn, stuck states are terminal.
- **Don’t require “gotcha” precision unless intended**: if the design intent isn’t an exact-move puzzle, avoid layouts where a single non-obvious early choice makes the level unwinnable.

### “Don’t add special tiles just because” (design intent required)

If you include **stones** or **frozen tiles**, each one should have a clear purpose in the puzzle structure, such as:

- Teaching the mechanic (early/tutorial levels).
- Enforcing a dependency chain (e.g., thaw-gate a region; force ordering).
- Shaping gravity outcomes (stones as segment floors that create distinct settling behavior).
- Capping group sizes / preventing trivial large clears in a controlled, explainable way.

Guideline: prefer the **minimum** number of stones/frozen tiles needed to create the intended constraint; remove any that do not change decision-making.

## 11) Legends

Legend:
- `r g b y p` = normal color tiles
- `fr fg fb` = frozen red/green/blue
- `s` = stone
