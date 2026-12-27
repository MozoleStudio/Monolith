# Iconography and Symbols

Icons are the highest-density visual vocabulary in an interface after written language. When symbols use arbitrary bounding boxes, inconsistent stroke weights, or purely geometric centering, a toolbar looks uneven even when every item sits on an exact pixel grid. Monolith binds iconography directly to $M = 60$, $n = 3$, typographic stroke rhythm, and human optical mass perception.

---

## Harmonic Icon Grid (Fractions of `M = 60`)

Icon optical frames never pick arbitrary pixel squares. Every icon size is an **exact rational fraction of $M = 60\text{ u}$**, paired directly with the typography and control height it accompanies:

| Tier | Frame Size $S_{\text{icon}}$ | Fraction of $M$ | Optical Stroke $w = S_{\text{icon}} / 12$ | Optical Trim Margin ($2^{-n} S$) | Paired Context |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **`xs`** | `12 u` | $M / 5$ | `1.00 u` | `1.50 u` | Dense metadata badges, inline indicators, sort chevrons |
| **`sm`** | `15 u` | $M / 4$ | `1.25 u` | `1.88 u` | Editorial inline text icons, dense `24–30 u` controls |
| **`md`** | `20 u` | $M / 3$ | `1.67 u` | `2.50 u` | Default Editorial `40–45 u` buttons, inputs, menu rows |
| **`lg`** | `24 u` | $2M / 5$ | `2.00 u` | `3.00 u` | Primary navigation bars, `48 u` hero actions, alert headers |
| **`xl`** | `30 u` | $M / 2$ | `2.50 u` | `3.75 u` | Empty-state emblems, feature tiles, confirmation headers |

### Stroke-to-Type Optical Parity
Because standard medium-weight typefaces carry vertical stem widths near `1/12` to `1/10` of their em-square, setting icon stroke weight to $w = S_{\text{icon}} / 12$ gives an icon placed beside text at `inline` (`0.25 B`) spacing matching visual density without vanishing or overpowering the adjacent label.

- **Optical scaling over raw stretching:** Scaling a `12 u` icon up to `30 u` by multiplying its canvas makes strokes bloated and clumsy; scaling a `30 u` icon down to `12 u` collapses interior counters into unreadable blobs. Maintain optical size cuts (compact `12–15 u`, standard `20–24 u`, display `30 u+`) that preserve $w \approx S_{\text{icon}} / 12$ and keep internal counter gaps at least equal to the icon's `1/8` trim margin ($S_{\text{icon}} / 8$, which is `1.5 u` at the `12 u` `xs` frame; distinct from the fluid spacing ladder's `hairline` step $B / 8$).

---

## Optical Mass Compensation and Centroid Alignment

Human vision judges visual size by **enclosed area (optical mass)** and visual center by **center of mass (centroid)**, not by outer bounding rectangles.

### Equal-Area Keyline Proportions
Inside an optical frame of side $S$ with binary-depth outer trim $2^{-n} S = S / 8$, the core square occupies $a = \frac{3}{4} S$. A circle drawn inside the same square bounding box $a \times a$ contains only $\pi / 4 \approx 78.5\%$ of the square's area and appears noticeably smaller to the eye.

To achieve **equal perceived visual mass**, primary geometric shapes extend systematically into the outer optical trim:

- **Square / compact rectangle:** Side $a = 0.75\, S$ (`100%` baseline area).
- **Circle:** Diameter $d = (1 + 2^{-n})\, a = 1.125\, a$ (`~0.84 S`), the canonical binary-depth overshoot into the trim margin. The strict geometric equal-area circle, $d = a \cdot \dfrac{2}{\sqrt{\pi}} \approx 1.128\, a$, is `0.3%` wider and is the alternative only where an engine must preserve exact enclosed area; Monolith adopts the closed-form `1.125` because it stays a pure $M$/$n$ constant.
- **Horizontal / vertical rectangles:** Long axis extends to `~0.85 S`, short axis contracts to `~0.66 S`, preserving equal area $0.85 \times 0.66 \approx 0.75^2$.
- **Diagonal or pointed silhouettes (triangles, diamonds, stars):** Apices extend to `~0.88 S` so pointed tips do not appear shrunk relative to blunt squares.

### Optical Centroid Alignment (The Play-Triangle Law)
Centering an asymmetric glyph (such as a media play triangle, directional arrow, or speech bubble) by its outer bounding rectangle pulls the shape visibly backward toward its heaviest side.

For a right-pointing triangle of width $b$, the geometric center lies at $b / 2$, whereas its **center of mass (centroid)** lies at **$b / n = b / 3$** from the vertical base. Aligning the **centroid**, not the bounding box midpoint, to the container center shifts the triangle optically forward by $b / 6$, making it look centered inside circular or superellipse buttons.

---

## Cubic Geometry Harmony and Semantic Polarity

1. **Shared curvature language:** Enclosed icon boxes, badges, and rounded stroke corners SHOULD echo Monolith's cubic superellipse ($n = 3$) smoothness rather than abrupt circular-to-straight notches or razor-sharp `0 u` miter spikes (except where literal geometric sharpness carries semantic meaning, such as a warning triangle apex or cursor pointer).
2. **Outline vs. Filled State Polarity:**
   - **Inactive / default chrome:** Use **outlined** glyphs (stroke $w = S / 12$) so navigation bars and toolbars preserve calm visual air and stay within the attention budget ([Cognition and Attention](../04-human/cognition-and-attention.md)).
   - **Active / selected destination or toggled bookmark:** Transition to the **filled** variant of the exact same silhouette (paired with semantic accent or high-contrast ink) so active state reads instantaneously without relying solely on hue.
3. **Label Parity:** Abstract icons without universal cultural recognition (beyond ubiquitous primitives like Close `×`, Search, Back/Forward, Play/Pause, Menu, and Plus) MUST be paired with a visible concise text label, or in dense expert toolbars with an immediate keyboard-accessible `Tooltip` disclosing both name and shortcut.
4. **Contrast Compliance:** Every interactive icon MUST satisfy at least APCA $|L_c| \ge 45$ (preferred $\ge 60$) against its active surface (`Surface 1–3`). Passive icons conveying structural cues MUST stay $\ge 30$; purely decorative icons carrying no meaning or structural cue are exempt.

---

## Directional Mirroring Rules

Icons obey clear cultural and reading-direction semantics in right-to-left (RTL) locales ([Internationalization and Continuity](../05-communication/internationalization-and-continuity.md)):

- **MUST mirror in RTL:** Icons depicting reading order, text alignment, timeline progression, navigation back/forward, undo/redo history, indented lists, and entry/exit direction.
- **MUST NOT mirror in RTL:** Physical real-world objects without reading direction (search magnifier, clock hands, checkmarks, padlock, gear, trash bin, media playback triangles aligned to physical hardware convention, and brand marks).

---

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Geometry and Continuity](geometry-and-continuity.md)
- [Typography and Reading](typography-and-reading.md)
- [Internationalization and Continuity](../05-communication/internationalization-and-continuity.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
