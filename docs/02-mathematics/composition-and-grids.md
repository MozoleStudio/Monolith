# Composition and Grids

Spacing defines the intervals available to an interface. Composition defines **which box owns each decision**, how perceptual grouping communicates hierarchy without borders, and how columns emerge naturally from container width and readable content bounds.

---

## Epistemological Boundary: Mathematics × Human Only

Light, refraction, and momentum obey physical conservation laws. Empty space on a page does not. As established in [The Three Axes](../01-axioms/the-three-axes.md), **Physics has no seat in composition**. Every compositional rule answers to two sources:

- **Mathematics:** Integer divisions (`1/2, 1/3, 1/4`), exact geometric ratios ($\gamma : 1$), and monotone containment ordering.
- **Human perception:** Gestalt organization, working memory chunk limits, Weber step discrimination, and reading measure bounds.

---

## Perceptual Grouping Science

Three empirical findings govern how humans parse an interface into coherent groups:

1. **Classical Gestalt Proximity and Similarity (Wertheimer, 1923):** Elements positioned closer together are perceived as a unified group before their content is read. For grouping to succeed, the distance separating *unrelated* groups MUST exceed the distance separating *related* peers by a clearly discriminable ratio.
2. **The Law of Common Region (Palmer, 1992):** Elements enclosed within a shared bounded region (a background surface shift, border, or elevated card) are perceived as a unified group even when they sit relatively far apart. Common Region can **override proximity and similarity**, so unnecessary enclosing boxes create false boundaries that compete with spacing rhythm. Prefer whitespace and alignment first; introduce an enclosing surface only when a group forms a distinct interactive or semantic unit.
3. **Working Memory Capacity and Perceptual Levels (Cowan, 2001):** Pure human focus of attention holds approximately **$4 \pm 1$ discrete chunks** without rehearsal. Beyond four nested levels of spatial containment, observers lose track of what belongs to what. Furthermore, under **Weber–Fechner** proportional scaling (where length JND is `~3–5%`), Monolith uses a `>= 1.2×` (`20%`) margin between containment levels (not between consecutive spacing-ladder steps within one level) so neighboring hierarchical levels remain clearly distinct.

---

## The Four Containment Levels

The ten steps of [Rhythm and Spacing](rhythm-and-spacing.md) form a continuous ruler, not ten independent semantic choices. Authors select among **four perceptually distinct containment levels**, corresponding directly to Cowan's capacity ceiling:

| Level | Semantic Containment | Canonical Step | Secondary Fine-Tune Family | Role |
| :---: | :--- | :--- | :--- | :--- |
| **1** | Inside one control | `micro` | `hairline`, `inline`, `micro` | Icon-to-label, badge seam, tight pill strip |
| **2** | Between peers | `sibling` | `tight`, `snug`, `sibling` | Adjacent cards, form fields, grid tiles, peer actions |
| **3** | Between blocks in a section | `block` | `loose`, `block` | Stacked paragraphs, heading-to-body groups, panel subsections |
| **4** | Between major regions | `section` | `gutter`, `section` | Page bands, workspace zones, primary outer margins |

### Strict Monotonicity Law

A container MUST NEVER separate its interior children by more than it is separated from its own siblings or parent boundary:

$$\text{Level}_1 < \text{Level}_2 < \text{Level}_3 < \text{Level}_4$$

Because Monolith derives Level 4 in Dense directly above the line box (`gutter = L · r`, `section = min(L · r^3, 3L)`) and clamps `intensity` modulation above the preceding level ([Rhythm and Spacing](rhythm-and-spacing.md)), strict monotonicity holds identically at every container width across both Editorial and Dense profiles.

---

## Container Ownership Model

Ad-hoc outer margins attached to individual widgets cause the same spatial relationship to be re-decided inconsistently across a product. Monolith enforces strict **container ownership** across three nested structural roles:

1. **Region (Page or Workspace Band):** Owns outer horizontal `gutter`, maximum content span (`132 ch`, roughly two reading columns plus gutter), vertical `section` rhythm, and establishes a local container-width scaling context ($t(W)$).
2. **Section (Semantic Group Inside a Region):** Owns gaps between its direct children (declared once as Level `1..4` with optional intensity) and MAY constrain long-form text to the reading measure `[60 ch, 72 ch]`.
3. **Card / Component (Content Unit):** Owns ONLY its interior padding (via the corner law) and internal Level 1–3 structure. **A component MUST NEVER declare outer margins.**

Two adjacent cards do not negotiate the gap between themselves; their parent Section owns the Level 2 (`sibling`) gap, and the enclosing Region owns the Level 4 (`gutter`) distance to the viewport edge.

### Core Structural Primitives

Every conforming platform exposes five minimal layout ownership primitives:

- **`Region`:** Band-level container owning edge gutters, vertical section rhythm, maximum span (`132 ch`), and local $t(W)$ adaptation.
- **`Section`:** Group container owning child stacking rhythm and optional reading-measure constraint.
- **`Stack`:** One-dimensional vertical flow governed by a grouping level (`1..4`).
- **`Cluster`:** Wrapping horizontal flow for peer items (tags, toolbar actions, metadata) governed by a grouping level (`1..2`).
- **`Prose`:** Long-form text container locking horizontal measure to `[60 ch, 72 ch]` with Level 3 (`block`) paragraph cadence.

---

## Consequential Columns and Intrinsic Grids

Hardcoded 12-column viewport breakpoints couple layout structure to obsolete screen widths and fail inside split panes, sidebars, and resizable windows. In Monolith, **column count is never authored; it is observed from the container**.

### Intrinsic Column Equation

A row inside a container of live inline width $W$ admits $k$ columns whenever $k$ minimum-useful cards plus $(k - 1)$ peer gaps fit without squeezing text below legibility:

$$k = \operatorname{clamp}\!\left(1,\; \left\lfloor \frac{W + \text{gap}}{\text{cardMin} + \text{gap}} \right\rfloor,\; k_{\max}\right)$$

- **`cardMin` is character-derived:** Editorial uses `26 ch`, Dense uses `22 ch`, roughly half a compact reading measure so every grid tile sustains scannable multi-word copy while collapsing to 1 column at $W_{\min} = 6M = 360\text{ u}$ with zero horizontal overflow.
- **Explicit proportional splits:** When a layout requires deliberate fixed ratios rather than uniform cards, ONLY integer divisions (`1/2`, `1/3`, `1/4`) or the canonical $\gamma : 1$ split are permitted. Arbitrary decimal or unaligned splits (such as `0.37 / 0.63` or `5/12`) introduce unjustified constants and are forbidden unless recorded as a structural exception.

### Weight-Driven Bento Grids

A bento tile declares a semantic **weight** $w \in \{1, 2, 3, \dots\}$ (how many column tracks it spans when space allows), never a screen-width breakpoint. Given the container's live column count $k$ computed from the exact equation above, the tile's active span is simply:

$$\text{span} = \min(w,\; k)$$

Because column count and tile spans evaluate from the same live container width $W$, `cardMin`, and `gap`, span transitions and column wraps remain mathematically synchronized at every width.

### Asymmetric Split ($\gamma : 1$)

Primary-plus-secondary workspaces (such as main canvas + inspector, or reading pane + table of contents) divide width along the exact cubic concentric factor $\gamma : 1 \approx 1.42 : 1$, wrapping vertically once either pane drops below its typographic minimum (`38 ch` primary, `28 ch` secondary). Using $\gamma$ ties macro workspace asymmetry directly to the same root constant that shapes every corner and typographic step.

### Compact Single-Label Tile Strips (`TileStrip`)

Rich content cards inside `BentoGrid` remain bounded to at most `4` columns so multi-line copy never collapses into narrow columns. When a band presents short single-label or icon-plus-label attribute tiles (such as pillar tags or compact spec chips), a dedicated equal-width **`TileStrip`** MAY arrange up to `6` equal tracks on wide viewports and MUST step down (`6 -> 3 -> 2` tracks at the `10M = 600 u` and `7M = 420 u` container-width thresholds; see [Bibliography](../07-bindings/bibliography.md)) as inline width narrows, preserving zero horizontal overflow at $W_{\min} = 6M = 360\text{ u}$.

---

## Panel Widths and Zero-Overflow Discipline

- **Typographic panel bounds:** Transient panels (menus, popovers, tooltips, dialogs, drawers, command palettes) declare their horizontal bounds in character units (`20 ch` compact menu floor up to `72 ch` readable dialog ceiling), never raw pixel literals.
- **Zero horizontal overflow at $6M = 360\text{ u}$:** Every composition and pattern MUST resolve inside $W_{\min} = 360\text{ u}$ without forcing horizontal document overflow. Dense tables, code listings, and multi-item action strips MUST contain their own internal horizontal scrolling or wrapping boundaries.

---

## Related

- [The Three Axes](../01-axioms/the-three-axes.md)
- [Geometry and Continuity](geometry-and-continuity.md)
- [Rhythm and Spacing](rhythm-and-spacing.md)
- [Cognition and Attention](../04-human/cognition-and-attention.md)
- [Navigation and Orientation](../06-patterns/navigation-and-orientation.md)
