# Iconography and Symbols

Icons look uneven in a toolbar whenever symbols mix mismatched frames, stroke weights, or purely geometric bounding-box centering. Monolith ties iconography directly to $M = 60$, $n = 3$, typographic stem weight, and optical mass balance.

## Harmonic Icon Grid (Fractions of `M = 60`)

Every icon frame is an **exact rational fraction of $M = 60\text{ u}$**, matched to the text and control tier beside it:

| Tier | Frame Size $S_{\text{icon}}$ | Fraction of $M$ | Optical Stroke $w = S_{\text{icon}} / 12$ | Optical Trim Margin ($2^{-n} S$) | Paired Context |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **`xs`** | `12 u` | $M / 5$ | `1.00 u` | `1.50 u` | Dense metadata badges, inline indicators, sort chevrons |
| **`sm`** | `15 u` | $M / 4$ | `1.25 u` | `1.88 u` | Editorial inline text icons, dense `24–30 u` controls |
| **`md`** | `20 u` | $M / 3$ | `1.67 u` | `2.50 u` | Default Editorial `36 u` menu rows and `40–45 u` buttons, inputs |
| **`lg`** | `24 u` | $2M / 5$ | `2.00 u` | `3.00 u` | Primary navigation bars, `48 u` hero actions, alert headers |
| **`xl`** | `30 u` | $M / 2$ | `2.50 u` | `3.75 u` | Empty-state emblems, feature tiles, confirmation headers |

### Stroke-to-Type Optical Parity
Medium-weight typefaces carry vertical stems near `1/12` to `1/10` of their em square. Setting icon stroke width to $w = S_{\text{icon}} / 12$ gives icons placed next to labels at `inline` (`0.25 B`) spacing matching visual density.

Use optical size cuts (`12–15 u` compact, `20–24 u` standard, `30 u+` display) instead of linearly scaling one master canvas across sizes. Each cut preserves $w \approx S_{\text{icon}} / 12$ and keeps interior counter gaps at least equal to the icon's `1/8` trim margin ($S_{\text{icon}} / 8$, which is `1.5 u` at the `12 u` `xs` frame; this is separate from the fluid spacing ladder's `hairline` step $B / 8$).

## Optical Mass Compensation and Centroid Alignment

Human vision judges size by **enclosed area (optical mass)** and visual balance by **center of mass (centroid)**, not by outer bounding boxes.

### Equal-Area Keyline Proportions
Inside a frame of side $S$ with binary-depth outer trim $2^{-n} S = S / 8$, the baseline square fills $a = \frac{3}{4} S$. A circle inside the same $a \times a$ box holds only $\pi / 4 \approx 78.5\%$ of the square's area and looks visibly smaller. To equalize perceived weight, primary shapes extend into the trim margin:

- **Square / compact rectangle:** Side $a = 0.75\, S$ (`100%` baseline area).
- **Circle:** Diameter $d = (1 + 2^{-n})\, a = 1.125\, a$ (`~0.84 S`), matching the exact geometric equal-area circle ($d = a \cdot \dfrac{2}{\sqrt{\pi}} \approx 1.128\, a$) within `0.3%` while staying a closed-form $M$/$n$ ratio.
- **Horizontal / vertical rectangles:** Long axis extends to `~0.85 S`, short axis narrows to `~0.66 S`, holding area near $0.85 \times 0.66 \approx 0.75^2$.
- **Diagonal or pointed silhouettes (triangles, diamonds, stars):** Apices extend to `~0.88 S` so pointed tips carry the same visual weight as blunt squares.

### Optical Centroid Alignment (The Play-Triangle Law)
Centering an asymmetric glyph (play triangle, directional arrow, speech bubble) by its bounding box pulls the shape visually backward toward its heavier side. For a right-pointing triangle of width $b$, the geometric midpoint sits at $b / 2$, while its **centroid** sits at **$b / n = b / 3$** from the vertical base. Aligning the centroid to the container center shifts the glyph optically forward by $b / 6$ so it looks centered inside round or superellipse buttons.

## Cubic Geometry Harmony and Semantic Polarity

1. **Shared curvature language:** Enclosed icon frames, badges, and rounded stroke corners SHOULD echo cubic superellipse ($n = 3$) smoothness and avoid abrupt circular-to-straight joins or sharp `0 u` miter spikes unless sharpness carries meaning (warning triangle apex, cursor pointer).
2. **Outline vs. Filled State Polarity:**
   - **Inactive / default chrome:** Use **outlined** glyphs (stroke $w = S / 12$) so navigation bars and toolbars stay quiet within the attention budget ([Cognition and Attention](../04-human/cognition-and-attention.md)).
   - **Active / selected destination or toggle:** Switch to the **filled** variant of the same silhouette (paired with accent or high-contrast ink) so active state reads without relying on hue alone.
3. **Label Parity:** Icons without universal recognition (beyond Close `×`, Search, Back/Forward, Play/Pause, Menu, and Plus) MUST pair with a visible text label, or in dense expert toolbars with an immediate keyboard-accessible `Tooltip` showing name and shortcut.
4. **Contrast Compliance:** Every interactive icon MUST satisfy at least APCA $|L_c| \ge 45$ (preferred $\ge 60$) against its active surface (`Surface 1–3`). Passive structural icons MUST reach $\ge 30$; purely decorative icons carrying no meaning are exempt.

## Directional Mirroring Rules

Icons obey reading-direction semantics in right-to-left (RTL) locales ([Internationalization and Continuity](../05-communication/internationalization-and-continuity.md)):

- **MUST mirror in RTL:** Icons depicting reading order, text alignment, timeline progression, navigation back/forward, undo/redo history, indented lists, and entry/exit direction.
- **MUST NOT mirror in RTL:** Physical objects without reading direction (search magnifier, clock hands, checkmarks, padlock, gear, trash bin, media playback triangles tied to hardware convention, and brand marks).

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Geometry and Continuity](geometry-and-continuity.md)
- [Typography and Reading](typography-and-reading.md)
- [Internationalization and Continuity](../05-communication/internationalization-and-continuity.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
