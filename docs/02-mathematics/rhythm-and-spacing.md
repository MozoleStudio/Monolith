# Rhythm and Spacing

Spatial intervals signal grouping before a reader reads a single word. Monolith derives every layout gap and control height from **four upstream anchors**, introducing no independent spacing constants.

## The Four Anchors

| Anchor | Governing Expression | Source | Controls |
| :--- | :--- | :--- | :--- |
| **Corner law** | $R_{\text{inner}} = R_{\text{outer}} - b - \gamma P$ | [Geometry and Continuity](geometry-and-continuity.md) | Interior padding inside rounded shells and panels |
| **Line box** | $L(t) = B(t) + \dfrac{M}{2^n}$ | [Typography and Reading](typography-and-reading.md) | Vertical block rhythm and interactive row pitch |
| **Type ladder** | $B(t) \cdot r(t)^k$ and $B(t) / r_{\text{neg}}^k$ | [Typography and Reading](typography-and-reading.md) | Sibling, gutter, and section spacing |
| **Ergonomic floor** | Harmonic fractions of $M = 60\text{ u}$ + $L_{\text{hand}} = 9.6\text{ mm}$ | [Root Constants and Units](../01-axioms/root-constants-and-units.md) | Interactive control heights and touch target bounds |

Interior padding inside any rounded shell belongs exclusively to the corner law, never to the spacing ladder.

## Binary Cube-Depth Micro Steps

With root exponent $n = 3$, binary subdivision of one body em $B(t)$ terminates at depth $2^n = 8$, yielding four exact micro intervals:

$$\frac{1}{8} B, \qquad \frac{2}{8} B, \qquad \frac{3}{8} B, \qquad \frac{4}{8} B$$

The smallest interval (`hairline` $= 2^{-n} B$) shares the same $2^{-n} = 0.125$ constant that sets fluid body growth. Basing micro steps on em fractions keeps Dense strictly tighter than Editorial at every width: because Dense uses a milder negative type ratio ($\gamma^{1/4} < \sqrt{\gamma}$), ladder-based micro steps would invert and grow larger in Dense than in Editorial.

## The Ten Monotone Spacing Steps

| Step | Anchor | Editorial Formula | Dense Formula | Structural Relationship |
| :--- | :--- | :--- | :--- | :--- |
| **`hairline`** | em ($2^{-n}$) | $\frac{1}{8} B$ | $\frac{1}{8} B$ | Optical seam between an icon and its tight frame |
| **`inline`** | em | $\frac{2}{8} B = \frac{1}{4} B$ | $\frac{1}{4} B$ | Icon to label inside one control |
| **`micro`** | em | $\frac{3}{8} B$ | $\frac{3}{8} B$ | Tight cluster of tags, chips, or segmented controls |
| **`tight`** | em | $\frac{4}{8} B = \frac{1}{2} B$ | $\frac{1}{2} B$ | Default item gap inside a menu, toolbar, or list |
| **`snug`** | ladder | $B / r_{\text{neg}}^2$ | $B / r_{\text{neg}}^2$ | Breathing room between taller rows |
| **`sibling`** | ladder | $B / r_{\text{neg}}$ | $B / r_{\text{neg}}$ | Peer cards, fields, or tiles in a row or column |
| **`loose`** | ladder | $B \cdot r^0 = B$ | $B \cdot r^0 = B$ | Grouped sub-blocks inside a panel |
| **`block`** | line box | $L = B + M/2^n$ | $L = B + M/2^n$ | Stacked paragraphs and structural sub-sections |
| **`gutter`** | ladder / rhythm | $B \cdot r^3$ | $L \cdot r$ | Region edge margins and primary grid gutters |
| **`section`** | capped | $\min(B \cdot r^6,\; 5 L)$ | $\min(L \cdot r^3,\; 3 L)$ | Separation between major page regions |

### Verified Computed Table (All Widths Strictly Monotone)

Every row is strictly ordered (`hairline < inline < micro < tight < snug < sibling < loose < block < gutter < section`). At equal container width, nine Dense steps stay smaller than their Editorial counterparts; `snug` is the exact fixed point ($B_{\text{ed}}/\gamma$) where the Dense body shift and squared negative-step divisor cancel.

| Profile & Width | `hairline` | `inline` | `micro` | `tight` | `snug` | `sibling` | `loose` | `block` | `gutter` | `section` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Editorial `360 u`** | `1.88` | `3.75` | `5.62` | `7.50` | `10.57` | `12.59` | `15.00` | `22.50` | `25.38` | `42.93` |
| **Editorial `900 u`** | `2.02` | `4.04` | `6.05` | `8.07` | `11.37` | `13.55` | `16.14` | `23.64` | `37.59` | `87.54` |
| **Editorial `1440 u`** | `2.11` | `4.22` | `6.33` | `8.44` | `11.89` | `14.16` | `16.88` | `24.38` | `48.29` | `121.88` *(cap)* |
| **Dense `360 u`** | `1.57` | `3.15` | `4.72` | `6.29` | `10.57` | `11.53` | `12.59` | `20.09` | `21.93` | `26.13` |
| **Dense `900 u`** | `1.69` | `3.39` | `5.08` | `6.77` | `11.37` | `12.41` | `13.55` | `21.05` | `24.23` | `32.12` |
| **Dense `1440 u`** | `1.77` | `3.54` | `5.31` | `7.08` | `11.89` | `12.97` | `14.16` | `21.66` | `25.81` | `36.65` |

### Section Cap Law
Unbounded geometric growth on wide monitors separates bands so far apart that visual continuity breaks. Section spacing caps at `5 L` (`(M/12) · L`) in Editorial and `3 L` (`n · L`) in Dense. Over $W \in [360, 1440]\text{ u}$, Editorial reaches its `5 L` cap on wide containers (`138.20 u` clamps to `121.88 u` at `1440 u`). In Dense mode at regular intensity, $r_{\text{dense}}(1)^3 = \gamma^{3/2} \approx 1.692$, so `section` peaks at `1.692 L` and stays below the `3 L` ceiling. When a layout appears to need more than five line-box units of empty space, simplify or regroup the content instead of adding margin.

### Intensity Modulator and Two-Layer Monotonicity Rules

When a surface needs slightly tighter or more open pacing without adding new tokens, containers accept one three-state **intensity** multiplier applied to the active step:

- **`compact`:** $0.75\times$ (`3/4`)
- **`regular`:** $1.00\times$ (`1`)
- **`roomy`:** $1.25\times$ (`5/4`)

Multiply the selected step, then enforce the `hairline` minimum and the profile's `section` cap (`5 L` or `3 L`). Two distinct rules protect visual hierarchy whenever intensity varies:

1. **Local Inversion Guard (Single Container):** On Levels 2–4 (including secondary fine-tune steps), a `compact` gap MUST clamp at least one `hairline` above the preceding canonical level at regular intensity in the same context, preventing a scaled step from collapsing into a lower tier:
   - **Level 2 (`tight`, `snug`, `sibling`):** $\ge \text{micro} + \text{hairline}$.
   - **Level 3 (`loose`, `block`):** $\ge \text{sibling} + \text{hairline}$.
   - **Level 4 (`gutter`, `section`):** MUST clamp strictly above `block` ($\ge \text{block} + \text{hairline}$). In Dense at `360 u`, unguarded `compact section` drops to `19.60 u` (below `block` at `20.09 u`), so both compact Level 4 steps clamp to `21.66 u`. Equality within Level 4 is permitted.
2. **Nested-Pair Separation Check (Parent vs. Child):** Authors MUST NOT nest a `roomy` interior inside a `compact` container. Across every actual nested pair, outer and inner canonical gaps still satisfy the `>= 1.2×` containment check in [Composition and Grids](composition-and-grids.md) after local sizing, intensity, and clamping. For example, in Dense at `360 u`, `compact section` (`21.66 u`) around `regular block` (`20.09 u`) satisfies the local inversion guard (`+1 hairline`) but gives only `1.078×` separation; use `regular section` (`26.13 u`) around `regular block` to reach `1.301×`.

## Harmonic Ergonomic Control Heights

Interactive controls stay decoupled from container progress $t(W)$ so motor targets remain stable when a window resizes. Every nominal control height is an **exact rational fraction of $M = 60\text{ u}$**, eliminating sub-unit drift.

Two scaling floors govern effective hit areas: precision pointers require at least `24 u` (`2M/5`), and direct touch obeys the [Dual Scaling Theorem](../01-axioms/root-constants-and-units.md) (`>= 9.6 mm` where physical scale is measurable). Because `45 u = 3M/4` is a visual unit size and not a fixed millimeter length, physical touch height expands independently on close-viewing screens. All nominal heights act as minimums (`min-height`): under text or angular magnification, any text-bearing control whose label outgrows its nominal height MUST expand vertically without clipping.

| Tier | Editorial Height | Editorial Fraction | Dense Height | Dense Fraction | Role |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`xs`** | `20 u` | $M / 3$ | `20 u` | $M / 3$ | Badges, status pills, passive indicators; interactive use requires a separate compliant hit area |
| **`chip`** | `30 u` | $M / 2$ | `24 u` | $2M / 5$ | Compact interactive tags, filter chips, sidebar items |
| **`row`** | `36 u` | $3M / 5$ | `24 u` | $2M / 5$ | Menu rows, list items, tree rows, option rows |
| **`sm`** | `40 u` | $2M / 3$ | `24 u` | $2M / 5$ | Toolbar buttons, compact inputs, floating strip actions |
| **`md`** | `45 u` | $3M / 4$ | `30 u` | $M / 2$ | Default buttons, form inputs, selects, tabs |
| **`lg`** | `48 u` | $4M / 5$ | `36 u` | $3M / 5$ | Primary calls to action, large search bars, full-screen menu items |

### Row-Height Fit and Direct-Touch Expansion
- **Single-line clearance (`xs = 20 u`, `Dense sm/chip = 24 u`):** Single-line badges, buttons, and inputs set typography at `lineHeight = 1.0`, vertically centered ([Typography and Reading](typography-and-reading.md)). Inside `1 u` top and bottom borders (`18 u` and `22 u` inner height), an `xs = 20 u` badge with `-1` label type (`12.59 u` Editorial `t = 0`) retains `>= 2.7 u` clearance per side (`1.5 u` at `15.00 u` primary text), and a `24 u` Dense control with `12.59 u` text retains `>= 4.7 u` per side.
- **Editorial `row` (`36 u`):** Holds `lineBox(15) = 22.50 u` plus paired vertical `micro` padding (`2 × 5.62 u = 11.25 u`) = `33.75 u`, rounding up to `3M/5 = 36 u`.
- **Dense `row` (`24 u`):** Holds `12.59 u` glyphs at `lineHeight = 1.0` with `~5.7 u` clearance per side (or full `lineBox = 20.09 u` with `~1.95 u` unbordered clearance) while meeting WCAG 2.2 SC 2.5.8 (`24 u`).
- **Direct touch expansion:** Under direct touch, interactive controls (`chip`, `row`, `sm`, `md`, `lg`) MUST expand their hit area or row pitch to satisfy $\max(h_u \cdot 1\text{ u}(D),\; 9.6\text{ mm})$, preventing accidental adjacent taps ([Pointing and Motor Control](../04-human/pointing-and-motor-control.md)).

## Invariants

1. **No raw literal gaps or margins.** Every layout interval declares a named step or grouping level ([Composition and Grids](composition-and-grids.md)) so fluid scaling and density switching stay coherent.
2. **Minimum visible space is `hairline`.** Gaps narrower than $2^{-n} B$ read as alignment mistakes.
3. **Uniform peer rhythm.** Siblings in one row or list SHOULD share one step; mixing adjacent steps among peers disrupts scanning.
4. **Negative offsets are positioning, not spacing.** Deliberate overlaps (such as stacked avatars) express spatial layering and are exempt from spacing floors.

## Related

- [Geometry and Continuity](geometry-and-continuity.md)
- [Typography and Reading](typography-and-reading.md)
- [Composition and Grids](composition-and-grids.md)
- [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)
