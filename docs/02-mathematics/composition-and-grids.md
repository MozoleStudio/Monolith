# Composition and Grids

Spacing sets the intervals; composition defines **which container owns each gap**, how grouping reads without extra borders, and how columns emerge automatically from container width and readable line lengths.

## Epistemological Boundary: Mathematics × Human Only

As defined in [The Three Axes](../01-axioms/the-three-axes.md), **Physics has no seat in composition**. Every layout rule comes from two sources:

- **Mathematics:** Integer divisions (`1/2, 1/3, 1/4`), exact ratios ($\gamma : 1$), and monotone containment ordering.
- **Human perception:** Gestalt organization, working memory chunk capacity, proportional step discrimination, and reading measure bounds.

## Perceptual Grouping Science

Three empirical findings determine how users read layout structure:

1. **Proximity and Similarity (Wertheimer, 1923):** Closer elements register as one group before their labels are read. Separation between unrelated groups MUST clearly exceed separation between related peers.
2. **Law of Common Region (Palmer, 1992):** Elements inside a shared bounded surface (background tint, border, or elevated card) group together even across wider gaps. Because enclosing boxes override proximity, prefer whitespace and alignment first; add a container box only when items form a distinct interactive or semantic unit.
3. **Working Memory Capacity (Cowan, 2001):** Unrehearsed human focus holds roughly **$4 \pm 1$ discrete chunks**. Monolith caps spatial hierarchy at four containment levels and applies a `>= 1.2×` (`20%`) convention between canonical levels, staying well above human length JND (`~3–5%`).

## The Four Containment Levels

The ten steps of [Rhythm and Spacing](rhythm-and-spacing.md) form one continuous scale; authors pick among **four containment levels**:

| Level | Semantic Containment | Canonical Step | Secondary Fine-Tune Family | Role |
| :---: | :--- | :--- | :--- | :--- |
| **1** | Inside one control | `micro` | `hairline`, `inline`, `micro` | Icon-to-label, badge seam, tight pill strip |
| **2** | Between peers | `sibling` | `tight`, `snug`, `sibling` | Adjacent cards, form fields, grid tiles, peer actions |
| **3** | Between blocks in a section | `block` | `loose`, `block` | Stacked paragraphs, heading-to-body groups, panel subsections |
| **4** | Between major regions | `section` | `gutter`, `section` | Page bands, workspace zones, primary outer margins |

### Strict Monotonicity Law

Except for framed application-shell panes below, a container MUST separate its interior children by strictly less than it is separated from its own siblings or enclosing boundary ($\text{internal} < \text{external}$):

$$\text{Level}_1 < \text{Level}_2 < \text{Level}_3 < \text{Level}_4$$

For adjacent canonical levels (`micro`, `sibling`, `block`, `section`), the resolved outer gap MUST be at least `1.2×` the actual inner gap. Evaluate each parent-child pair after local container sizing, intensity scaling, and clamping, especially across density boundaries; if a pair falls below `1.2×`, adjust the intensity or regroup the content. Secondary fine-tune steps must preserve strict ordering across levels and may coincide within the same level ([Rhythm and Spacing](rhythm-and-spacing.md)).

## Container Ownership Model

Parents own the spacing between their children; **a component MUST NEVER declare outer margins**. Ownership splits cleanly across three nested structural roles:

1. **Region (Page or Workspace Band):** Owns outer horizontal `gutter`, maximum content span (`132 ch`, roughly two reading columns of `60 ch` plus a `12 ch` gutter), and vertical Level 4 (`section`) rhythm between sibling sections. Establishes a local $t(W)$ scaling context.
2. **Section (Semantic Group Inside a Region):** Owns gaps between its direct children at **Level 1–3** (with optional intensity) when placed inside a `Region`, or up to Level 4 when standing alone outside a `Region`. Establishes a local $t(W)$ context by default; when constrained to a reading target (`[60 ch, 72 ch]`), it follows the same width rule as `Prose` and inherits its enclosing type scale unless local containment is requested explicitly.
3. **Card / Component (Content Unit):** Owns ONLY its corner-derived interior padding and internal rhythm strictly below the gap separating peer cards. Inside a `Region`, cards use internal Level 1 or Level 2 rhythm so their parent `Section` separates peer cards at Level 2 or Level 3 (staying strictly below the `Region`'s Level 4 rhythm). A unit complex enough to require internal Level 3 (`block`) rhythm MUST either sit in a standalone `Section` outside a `Region` (separated at Level 4) or be promoted directly to a `Section` itself.

- **Additional local-width hosts:** `BentoGrid` and each pane of `SplitLayout` (`SplitMain`, `SplitSide`) establish local $t(W)$ contexts from their own inline width; `TileStrip` evaluates its `7M` and `10M` column-stepping thresholds from its own inline width.
- **Framed application-shell exception (`AppShell`):** Persistent framed workspace panes (header, sidebar, main canvas, complementary inspector, and footer) separate at Level 2 (`sibling`) so adjacent rounded shells avoid corner-triangle seams ([Navigation and Orientation](../06-patterns/navigation-and-orientation.md)). Unframed major page bands inside a `Region` separate at Level 4 (`section`).

### Core Structural Primitives

Every conforming platform exposes five minimal layout ownership primitives:

- **`Region`:** Band-level container owning edge gutters, vertical section rhythm, maximum span (`132 ch`), and local $t(W)$ adaptation.
- **`Section`:** Group container owning child stacking rhythm and optional reading-measure constraint.
- **`Stack`:** One-dimensional vertical flow governed by a grouping level (`1..4`).
- **`Cluster`:** Wrapping horizontal flow for peer items (tags, toolbar actions, metadata) governed by a grouping level (`1..2`).
- **`Prose`:** Long-form text container with a `[60 ch, 72 ch]` target capped by available inline space ([Typography and Reading](typography-and-reading.md)) and Level 3 (`block`) paragraph cadence.

## Consequential Columns and Intrinsic Grids

Column count is never authored via fixed viewport breakpoints; it is observed from the container's live width and readable card minimums.

### Intrinsic Column Equation

A container of live inline width $W$ holds $k$ columns whenever $k$ minimum-width cards plus $(k - 1)$ peer gaps fit without squeezing text below legibility:

$$k = \operatorname{clamp}\!\left(1,\; \left\lfloor \frac{W + \text{gap}}{\text{cardMin}_u + \text{gap}} \right\rfloor,\; k_{\max}\right)$$

- **`cardMin` is character-derived:** Editorial uses `26 ch`, Dense uses `22 ch`, converted to Monolith units ($\text{cardMin}_u = N_{\text{ch}} \cdot \operatorname{ch}_u$) using the active typeface's `0`-advance width (`1 ch`) before dividing alongside $W$ and $\text{gap}$. Roughly half a compact reading column keeps multi-word card copy scannable. Because column count depends on the live font's `ch` width (typically `0.5–0.6 em`), a `360 u` Dense row can hold two tiles whenever both clear `22 ch`, collapsing to one column as soon as the next tile would fall short, with zero horizontal overflow at $W_{\min} = 6M = 360\text{ u}$.
- **Explicit proportional splits:** When fixed proportions are required, ONLY integer divisions (`1/2`, `1/3`, `1/4`) or the canonical $\gamma : 1$ split are permitted. Arbitrary decimal splits (such as `0.37 / 0.63` or `5/12`) are forbidden without a recorded structural exception.

### Weight-Driven Bento Grids

A bento tile declares a semantic **weight** $w \in \{1, 2, 3, \dots\}$ indicating how many column tracks it spans when space permits. From the container's live column count $k$, the tile's active span is:

$$\text{span} = \min(w,\; k)$$

Because column count and spans compute from the same live container width $W$, `cardMin`, and `gap`, span changes and column wraps stay synchronized at every width.

### Asymmetric Split ($\gamma : 1$)

Primary-plus-secondary workspaces (main canvas + inspector, reading pane + table of contents) split width along the cubic concentric ratio $\gamma : 1 \approx 1.42 : 1$, stacking vertically once either pane drops below its typographic minimum (`38 ch` primary, `28 ch` secondary).

### Compact Single-Label Tile Strips (`TileStrip`)

Multi-line content cards in `BentoGrid` cap at `4` columns to preserve readable copy. Short single-label or icon-plus-label tiles (attribute tags, spec chips) MAY use an equal-width **`TileStrip`** of up to `6` tracks on wide containers, stepping down `6 -> 3 -> 2` at the `10M = 600 u` and `7M = 420 u` container thresholds ([Constant Provenance Ledger](../07-bindings/bibliography.md)) with zero horizontal overflow at $W_{\min} = 6M = 360\text{ u}$.

## Panel Widths and Zero-Overflow Discipline

- **Typographic panel bounds:** Transient panels (menus, popovers, tooltips, dialogs, drawers, command palettes) declare horizontal bounds in character units, from a `20 ch` compact menu floor up to `72 ch` readable dialog ceiling. Always cap the resolved width, including its minimum, at the space remaining after required viewport clearances.
- **Zero horizontal overflow at $6M = 360\text{ u}$:** Every composition MUST resolve inside $W_{\min} = 360\text{ u}$ without horizontal document scroll. Wide tables, code listings, and dense action strips MUST provide their own bounded internal scrolling or wrapping.

## Related

- [The Three Axes](../01-axioms/the-three-axes.md)
- [Geometry and Continuity](geometry-and-continuity.md)
- [Rhythm and Spacing](rhythm-and-spacing.md)
- [Cognition and Attention](../04-human/cognition-and-attention.md)
- [Navigation and Orientation](../06-patterns/navigation-and-orientation.md)
