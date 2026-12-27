# Rhythm and Spacing

Spatial intervals communicate structural membership before a reader parses text. Monolith derives every spacing interval and interactive control height from **four upstream anchors**, introducing zero independent constants.

---

## The Four Anchors

| Anchor | Governing Expression | Source | Controls |
| :--- | :--- | :--- | :--- |
| **Corner law** | $R_{\text{inner}} = R_{\text{outer}} - b - \gamma P$ | [Geometry and Continuity](geometry-and-continuity.md) | Interior padding inside rounded shells and panels |
| **Line box** | $L(t) = B(t) + \dfrac{M}{2^n}$ | [Typography and Reading](typography-and-reading.md) | Vertical block rhythm and interactive row pitch |
| **Type ladder** | $B(t) \cdot r(t)^k$ and $B(t) / r_{\text{neg}}^k$ | [Typography and Reading](typography-and-reading.md) | Sibling, gutter, and section spacing |
| **Ergonomic floor** | Harmonic fractions of $M = 60\text{ u}$ + $L_{\text{hand}} = 9.6\text{ mm}$ | [Root Constants and Units](../01-axioms/root-constants-and-units.md) | Interactive control heights and touch target bounds |

Interior padding inside any rounded shell is never chosen from the spacing ladder; it belongs exclusively to the corner law.

---

## Binary Cube-Depth Micro Steps

Because the root exponent is $n = 3$, binary subdivision of one body em $B(t)$ terminates naturally at depth $2^n = 8$. The four micro intervals are therefore exact eighths of the body em:

$$\frac{1}{8} B, \qquad \frac{2}{8} B, \qquad \frac{3}{8} B, \qquad \frac{4}{8} B$$

The smallest interval (`hairline` $= 2^{-n} B$) uses the exact same constant $2^{-n} = 0.125$ that governs fluid body growth. Basing micro steps on em fractions rather than negative powers of $r(t)$ guarantees profile monotonicity: because Dense uses a milder negative ratio ($\gamma^{1/4} < \sqrt{\gamma}$), ladder-based micro steps would invert and become *larger* in Dense than in Editorial. Em fractions keep Dense strictly tighter across every width.

---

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

Every row satisfies `hairline < inline < micro < tight < snug < sibling < loose < block < gutter < section`. At equal container width, nine Dense steps are strictly smaller than their Editorial counterparts. The exception is `snug`: both profiles yield $B_{\text{ed}}/\gamma$ because the Dense body and its squared negative-step divisor each decrease by a factor of $\sqrt{\gamma}$.

| Profile & Width | `hairline` | `inline` | `micro` | `tight` | `snug` | `sibling` | `loose` | `block` | `gutter` | `section` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Editorial `360 u`** | `1.88` | `3.75` | `5.62` | `7.50` | `10.57` | `12.59` | `15.00` | `22.50` | `25.38` | `42.93` |
| **Editorial `900 u`** | `2.02` | `4.04` | `6.05` | `8.07` | `11.37` | `13.55` | `16.14` | `23.64` | `37.59` | `87.54` |
| **Editorial `1440 u`** | `2.11` | `4.22` | `6.33` | `8.44` | `11.89` | `14.16` | `16.88` | `24.38` | `48.29` | `121.88` *(cap)* |
| **Dense `360 u`** | `1.57` | `3.15` | `4.72` | `6.29` | `10.57` | `11.53` | `12.59` | `20.09` | `21.93` | `26.13` |
| **Dense `900 u`** | `1.69` | `3.39` | `5.08` | `6.77` | `11.37` | `12.41` | `13.55` | `21.05` | `24.23` | `32.12` |
| **Dense `1440 u`** | `1.77` | `3.54` | `5.31` | `7.08` | `11.89` | `12.97` | `14.16` | `21.66` | `25.81` | `36.65` |

### Section Cap Law
Unbounded geometric growth on wide monitors separates sections so far apart that visual continuity breaks. Section spacing caps at `5 L` (`(M/12) · L`) in Editorial and `3 L` (`n · L`) in Dense. When a layout seems to need more than five vertical line-box units of empty space, reduce or regroup the content structure instead of adding margin.

### Intensity Modulator and Monotonicity Guard
When a surface requires a subtle tonal shift without inventing new tokens, containers accept a single three-state **intensity** multiplier applied to their active step:
- **`compact`:** $0.75\times$ (`3/4`)
- **`regular`:** $1.00\times$ (`1`)
- **`roomy`:** $1.25\times$ (`5/4`)

**Monotonicity Guard:** Applying `compact (0.75×)` MUST NEVER invert containment hierarchy ($\text{Level}_{i,\text{eff}} > \text{Level}_{i-1}$). Specifically, `compact` is permitted on Levels 1 through 3; Level 4 (`section` and `gutter`) MUST clamp strictly above `block` (`L`) so Dense compact regions at $360\text{ u}$ (`0.75 × 26.13 = 19.60 u < 20.09 u`) never collapse below internal paragraph rhythm. The ordering `L1 < L2 < L3 < L4` compares one `intensity` profile across levels, so a `compact` Level 4 is measured against `block` and never against a `roomy` level nested inside it.

---

## Harmonic Ergonomic Control Heights

Interactive controls remain decoupled from container progress $t(W)$ so motor targets stay predictable across resizes. Every nominal control height is an **exact rational fraction of $M = 60\text{ u}$**, guaranteeing zero sub-unit rounding drift, while interactive targets obey the Monolith minimum (`24 u = 2M/5`) for precision pointers and the **Dual Scaling Theorem** (`>= 9.6 mm` where physical scale is measurable) for direct touch. `45 u = 3M/4` is a visual size, not a constant physical length:

| Tier | Editorial Height | Editorial Fraction | Dense Height | Dense Fraction | Role |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`xs`** | `20 u` | $M / 3$ | `20 u` | $M / 3$ | Badges, status pills, passive indicators; interactive use requires a separate compliant hit area |
| **`chip`** | `30 u` | $M / 2$ | `24 u` | $2M / 5$ | Compact interactive tags, filter chips, sidebar items |
| **`row`** | `36 u` | $3M / 5$ | `24 u` | $2M / 5$ | Menu rows, list items, tree rows, option rows |
| **`sm`** | `40 u` | $2M / 3$ | `24 u` | $2M / 5$ | Toolbar buttons, compact inputs, floating strip actions |
| **`md`** | `45 u` | $3M / 4$ | `30 u` | $M / 2$ | Default buttons, form inputs, selects, tabs |
| **`lg`** | `48 u` | $4M / 5$ | `36 u` | $3M / 5$ | Primary calls to action, large search bars, full-screen menu items |

### Row-Height Verification and Coarse-Pointer Expansion
- **Single-line height fit (`xs = 20 u`, `Dense sm/chip = 24 u`):** Single-line badges, buttons, and inputs resolve typography at `lineHeight = 1.0` vertically centered inside their outer height ([Typography and Reading](typography-and-reading.md)). Even with `1 u` top and bottom borders (`18 u` and `22 u` interior height), an `xs = 20 u` badge holding the `-1` label step (`12.59 u` Editorial `t = 0`) leaves `>= 2.7 u` per side (at `15.00 u` primary text, clearance drops to `1.5 u` per side), and a `24 u` Dense control holding `12.59 u` leaves `>= 4.7 u` per side.
- **Editorial `row` (`36 u`):** Multi-line-capable menu/tree row accommodates `lineBox(15) = 22.50 u` plus paired vertical `micro` padding (`2 × 5.62 u = 11.25 u`) = `33.75 u`, rounding up to `3M/5 = 36 u`.
- **Dense `row` (`24 u`):** Single-line interactive row accommodates `12.59 u` glyphs at `lineHeight = 1.0` with `~5.7 u` vertical breathing per side (or full `lineBox = 20.09 u` with `~1.95 u` unbordered clearance) while satisfying the WCAG 2.2 SC 2.5.8 target floor (`24 u`).
- **Direct touch expansion:** Whenever the active input modality is direct touch, any interactive control (`chip`, `row`, `sm`, `md`, `lg`) MUST expand its interactive hit area (or vertical pitch) to satisfy $\max(h_u \cdot 1\text{ u}(D),\; 9.6\text{ mm})$, preventing accidental adjacent taps ([Pointing and Motor Control](../04-human/pointing-and-motor-control.md)).

---

## Invariants

1. **No raw literal gaps or margins.** Authoring an arbitrary spatial literal breaks fluid scaling and profile switching; every gap declares an intent step or grouping level ([Composition and Grids](composition-and-grids.md)).
2. **Minimum visible space is `hairline`.** Intervals smaller than $2^{-n} B$ read as alignment defects rather than deliberate separation.
3. **Uniform peer rhythm.** Siblings in the same row or list SHOULD share one step; mixing adjacent steps among peers fractures visual scanning.
4. **Negative offsets are positioning, not spacing.** Deliberate overlaps (such as stacked avatars) express spatial layering and are exempt from spacing minimums.

---

## Related

- [Geometry and Continuity](geometry-and-continuity.md)
- [Typography and Reading](typography-and-reading.md)
- [Composition and Grids](composition-and-grids.md)
- [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)
