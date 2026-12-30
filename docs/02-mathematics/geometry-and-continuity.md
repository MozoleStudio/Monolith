# Geometry and Continuity

Every rounded surface in Monolith follows one curvature system: cubic superellipse corners ($n = 3$) sized automatically from the element's shorter edge, with nested children kept optically equidistant along both straight walls and $45^\circ$ diagonals. Designers never pick manual corner radii or hand-tune nested padding; the geometry resolves from container size, border width, and density profile.

## Cubic Superellipse and $G^2$ Curvature Continuity

A circular rounded rectangle joins a straight edge ($\kappa = 0$) to a circular arc ($\kappa = 1/R$). The tangent matches at the join ($G^1$ continuity), but curvature jumps discontinuously from $0$ to $1/R$, creating a visible pinch at the transition (Barsky & DeRose, 1989).

Monolith uses the **Lamé cubic superellipse** (Lamé, 1818) of exponent $n = 3$ so straight walls flow smoothly into corners with zero curvature step:

$$\left|\frac{x}{R}\right|^{3} + \left|\frac{y}{R}\right|^{3} = 1$$

### Proof of $G^2$ Minimality at $n = 3$

Along a corner quadrant near the vertical straight-edge join ($x \to R$, $y \to 0$), expanding $x(y) = R\bigl(1 - (y/R)^n\bigr)^{1/n}$ to leading order gives:

$$x(y) \approx R - \frac{R}{n}\left(\frac{y}{R}\right)^n, \qquad x'(y) \approx -\left(\frac{y}{R}\right)^{n-1}, \qquad x''(y) \approx -\frac{n-1}{R}\left(\frac{y}{R}\right)^{n-2}$$

With curvature $\kappa(y) = |x''| / \bigl(1 + (x')^2\bigr)^{3/2}$, near $y = 0$:

$$\kappa(y) \approx \frac{n - 1}{R}\left(\frac{y}{R}\right)^{n-2}$$

- **$n = 2$ (circle):** $\kappa(0) = 1/R \neq 0$, leaving a discontinuous curvature jump ($G^1$ only).
- **$n = 3$ (cubic superellipse):** $\kappa(y) \approx \dfrac{2y}{R^2} \to 0$ linearly as $y \to 0$. This is the **smallest integer exponent achieving $G^2$ curvature continuity** with straight edges.
- **$n \ge 4$:** Curvature vanishes faster ($\kappa \propto y^2$), squaring off the corner and reducing optical room for tight concentric nesting.

### Parametric Curve and Circular Fallback

Renderers constructing superellipse paths sample one corner quadrant over $\theta \in [0, \pi/2]$ as:

$$x(\theta) = R \cdot \cos^{2/3}(\theta), \qquad y(\theta) = R \cdot \sin^{2/3}(\theta)$$

Engines limited to circular arcs multiply $R$ by the reciprocal diagonal factor $1 / \gamma \approx 0.70435$ so the $45^\circ$ corner footprint, text clearance, and borderless concentric alignment match:

$$R_{\text{circular-fallback}} = \frac{R}{\gamma} \approx 0.70435\, R$$

On bordered nested shells of stroke width $b$, applying $1 / \gamma$ uniformly to $(R_{\text{outer}} - b - \gamma P)$ yields $R_{\text{outer}} / \gamma - b / \gamma - P$ instead of $R_{\text{outer}} / \gamma - b - P$, a sub-unit difference of $b(1 - 1 / \gamma) \approx 0.30\, b$ (`~0.30 u` on a `1 u` border). Focus rings avoid even this residual by keeping ring width and inset border width outside the $1 / \gamma$ factor ([Web and React Binding](../07-bindings/web-and-react.md)).

## Hyperbolic Corner Radius Law

A standalone surface never declares a literal corner radius. Its outer radius $R_{\text{outer}} = R(S_0)$ derives from its shorter layout dimension $S_0 = \min(\text{width}, \text{height})$ and the active density cap $M_p$ ($M = 60\text{ u}$ in Editorial, $M/n = 20\text{ u}$ in Dense):

$$R(S_0) = \frac{M_p \cdot S_0}{S_0 + 2 M_p}$$

- **Small controls ($S_0 \ll 2 M_p$):** $R(S_0) / S_0 = \dfrac{M_p}{S_0 + 2 M_p}$ approaches $0.5$ from below, forming soft capsules without collapsing into rigid circles.
- **Large panels ($S_0 \gg 2 M_p$):** $R(S_0)$ approaches $M_p$ asymptotically, keeping dialogs, sheets, and wide surfaces crisp and controlled.
- **Monotonic growth:** Widening the shorter side strictly increases the standalone radius within a profile.

| Short Side $S_0$ | Editorial $R$ ($M_p = 60\text{ u}$) | Editorial Clearance $C(R)$ | Editorial Panel Pad $R/\gamma$ | Dense $R$ ($M_p = 20\text{ u}$) | Dense Clearance $C(R)$ | Dense Panel Pad $R/\gamma$ |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `20 u` | `8.57 u` | `1.77 u` | `6.04 u` | `6.67 u` | `1.38 u` | `4.70 u` |
| `24 u` | `10.00 u` | `2.06 u` | `7.04 u` | `7.50 u` | `1.55 u` | `5.28 u` |
| `30 u` | `12.00 u` | `2.48 u` | `8.45 u` | `8.57 u` | `1.77 u` | `6.04 u` |
| `36 u` | `13.85 u` | `2.86 u` | `9.75 u` | `9.47 u` | `1.95 u` | `6.67 u` |
| `45 u` | `16.36 u` | `3.38 u` | `11.53 u` | `10.59 u` | `2.18 u` | `7.46 u` |
| `48 u` | `17.14 u` | `3.54 u` | `12.07 u` | `10.91 u` | `2.25 u` | `7.68 u` |
| `60 u` | `20.00 u` | `4.13 u` | `14.09 u` | `12.00 u` | `2.48 u` | `8.45 u` |
| `120 u` | `30.00 u` | `6.19 u` | `21.13 u` | `15.00 u` | `3.09 u` | `10.57 u` |
| `240 u` | `40.00 u` | `8.25 u` | `28.17 u` | `17.14 u` | `3.54 u` | `12.07 u` |
| `480 u` | `48.00 u` | `9.90 u` | `33.81 u` | `18.46 u` | `3.81 u` | `13.00 u` |

## Border-Aware Concentric Nesting and the $\gamma$ Derivation

When a rounded child sits inside a rounded container with uniform wall padding $P$, the curves look parallel only when the diagonal gap across the $45^\circ$ corner also equals $P$. For circular arcs, subtracting $P$ suffices ($R_{\text{inner}} = R_{\text{outer}} - P$). Because cubic superellipses bow further into their corner than circles, equal diagonal separation requires subtracting $\gamma P \approx 1.42\, P$.

### Exact Derivation of $\gamma$

Place the outer corner vertex at $(0, 0)$ with superellipse radius $R_{\text{outer}}$ centered at $(R_{\text{outer}}, R_{\text{outer}})$. Along the $45^\circ$ diagonal ($x = y$), the curve satisfies $2(1 - d/R)^n = 1$, giving axial inset $d = R(1 - 2^{-1/n})$ and diagonal distance from the vertex:

$$D_{\text{diag}}(R) = \sqrt{2}\, R \left(1 - 2^{-1/n}\right)$$

Insetting an inner box by $P$ along both walls shifts its vertex inward by $\sqrt{2}\, P$. Requiring the diagonal gap between the two curves to equal $P$ gives:

$$\Bigl(\sqrt{2}\, P + D_{\text{diag}}(R_{\text{inner}})\Bigr) - D_{\text{diag}}(R_{\text{outer}}) = P$$

Solving for $R_{\text{outer}} - R_{\text{inner}}$:

$$R_{\text{outer}} - R_{\text{inner}} = \frac{\sqrt{2} - 1}{\sqrt{2}\left(1 - 2^{-1/n}\right)}\, P = \frac{2 - \sqrt{2}}{2 - 2^{1 - 1/n}}\, P = \gamma(n)\, P$$

- **$n = 2$ (circles):** $\gamma(2) = \dfrac{2 - \sqrt{2}}{2 - \sqrt{2}} = 1$, recovering $R_{\text{inner}} = R_{\text{outer}} - P$.
- **$n = 3$ (cubic superellipses):** $\gamma(3) = \dfrac{2 - \sqrt{2}}{2 - 2^{2/3}} \approx 1.41975$.

### Accounting for Stroke Border Thickness $b$

Border width $b$ is measured along the straight edges, placing the inner border wall at radius $R_{\text{outer}} - b$ before padding begins (diagonal stroke thickness $2^{1/6} b$). The nested corner radius is:

$$R_{\text{inner}} = \operatorname{clamp}\!\left(0,\; R_{\text{outer}} - b - \gamma \cdot P,\; R\left(S_{\text{inner}}\right)\right)$$

Two cases govern the upper clamp:

- **Full-span inner box ($S_{\text{inner}} = S_0 - 2(P + b)$):** Because $R'(S) \le 0.5$ everywhere and $\gamma > 1$, the Mean Value Theorem gives $R(S_0) - R(S_{\text{inner}}) \le P + b$, so $R(S_0) - b - \gamma P \le R(S_{\text{inner}}) \le S_{\text{inner}} / 2$ always holds. Neither upper clamp binds, so clamping to $S_{\text{inner}} / 2$ produces the same value as clamping to $R(S_{\text{inner}})$.
- **Independent smaller child ($S_{\text{child}} < S_0 - 2(P + b)$):** Here $R(S_{\text{child}}) < S_{\text{child}} / 2$. Implementations MUST clamp against the child's own hyperbolic radius $R(S_{\text{child}})$, never the looser $S_{\text{child}} / 2$ bound.

Across multi-level tight nesting of depth $k$, borders sum linearly and paddings sum scaled by $\gamma$ until a clamp binds; once clamped, subsequent nesting continues from that resolved radius:

$$R_{\text{nested}} = \operatorname{clamp}\!\left(0,\; R_{\text{root}} - \sum_{i=1}^{k} b_i - \gamma \sum_{i=1}^{k} P_i,\; R\left(S_{\text{child}}\right)\right)$$

### Elevated Layer Isolation

Transient elevated surfaces (menus, dialogs, popovers, command palettes) detach spatially from their trigger container. They MUST start a fresh standalone nesting root so an ancestor strip's border or padding never leaks across a depth boundary ([Overlays and Depth](../06-patterns/overlays-and-depth.md)).

## Corner-Derived Padding and Two-Layer Discipline

Interior padding inside a rounded container comes from the container's outer radius $R$, never from the layout spacing ladder. Matching the three-tier surface hierarchy (`Surface 1` ground $\to$ `Surface 2` container $\to$ `Surface 3` nested element) and Palmer's Law of Common Region ([Composition and Grids](composition-and-grids.md)), **structural containment stops at two rounded layers on a canvas** (outer container $\to$ direct nested element or content). Avoid nesting three or more full-bleed rounded cards inside one another.

The unified equation below governs both nested child radii and content-box padding limits:

$$R(S_0, P) = \operatorname{clamp}\!\left(0,\; \frac{M_p \cdot S_0}{S_0 + 2 M_p} - b - \gamma \cdot P,\; R\left(S_{\text{inner}}\right)\right)$$

For a container's own content-box padding limit, the upper clamp does not apply and the expression reduces to $R_{\text{outer}} - b - \gamma \cdot P$ (with $b = 0$ on borderless surfaces).

Two primary padding presets cover standard rounded containers (minimal corner-clearance chrome such as standalone rounded scroll areas and single-line `CodeBlock` headers uses $\lceil C(R) \rceil$, defined below):

1. **Concentric Shell Padding ($P = R / 4$, or exact child solve):** Use when rounded children hug the outer wall, such as segmented strips, toolbars, menus, tab bars, and tag inputs. Before border subtraction and clamping, $P = R / 4$ keeps $1 - \gamma / 4 \approx 64.5\%$ of the outer radius, maintaining equal straight and diagonal gaps while unclamped. To align with a fixed child radius, solve $P_* = (R - b - R_{\text{child}})/\gamma$ when feasible, subject to the Dense cramping guard below.
2. **Card / Panel Padding ($P_{\text{md}} = \lceil R / \gamma \rceil$, $P_{\text{lg}} = R$):** Use when the container holds rectangular content (headings, prose, forms, media) or free-standing controls. At $P = R / \gamma$, $R - \gamma P = 0$, placing the sharp corner of the rectangular content box at distance $P$ from both the straight walls and the $45^\circ$ corner curve:
   - **`md` ($P_{\text{md}} = \lceil R / \gamma \rceil$):** Automatic default for rectangular block containers (`Card`, `GlassSurface`, `Dialog`, `Popover`, `AlertDialog`).
   - **`lg` ($P_{\text{lg}} = R$):** Starts content cleanly past the corner curve; used automatically as horizontal inset on single-line controls and optionally on cards needing a full-radius frame.
   - **Enclosed controls:** Free-standing controls inside card padding resolve their standalone radius $R(S_{\text{inner}})$ (with $b = 0$, $P = 0$). Avoid placing a full-bleed rounded card flush against `md` or `lg` padding, as its corners pull away from the $45^\circ$ diagonal and break wall-to-corner parity.

> **Rounding stage:** Table columns for $R$, $C(R)$, and $R / \gamma$ show exact unrounded intermediates. Apply the ceiling ($\lceil R / \gamma \rceil$, $\lceil C(R) \rceil$) only when emitting whole-unit coordinates so rendered padding is never smaller than the tabulated figure.

### Dense Multi-Control Cramping Guard

In Dense mode ($M_p = 20\text{ u}$), mid-sized panels land around `15–18 u` outer radius (`17.14 u` at $S_0 = 240\text{ u}$), approaching the `20 u` cap gradually. When back-solving concentric shell padding around fixed inner controls in multi-row panels (such as calendars or color pickers), compute $P_* = (R_{\text{outer}} - b - R_{\text{child}})/\gamma$ and compare it **before rounding** against the inner control's card padding ($R_{\text{child}} / \gamma$): if $P_* < R_{\text{child}} / \gamma$, promote the panel to $P_{\text{md}} = \lceil R_{\text{outer}} / \gamma \rceil$ with standalone inner radii so outer walls stay wider than internal row gaps. Equality stays concentric, and the renderer snaps the tight inset only after this check completes.

## Corner Clearance and Invariant Measurement

### Minimum Safe Clearance $C(R)$

Straight-edged content (text baselines, table columns, code listings, and scrollbar tracks) MUST stay clear of the corner's inward bow. The axial intrusion of a cubic superellipse at $45^\circ$ is:

$$C(R) = R \left(1 - 2^{-1/3}\right) \approx 0.20630\, R$$

- **Scrollbars:** A standalone rounded `ScrollArea` owning radius $R$ insets both track endpoints by at least $\lceil C(R) \rceil$. A recessed child scroller inside an outer rounded host follows the host corner-clearance formula in [Data, Media, and Content](../06-patterns/data-media-and-content.md#code-surfaces-and-corner-safe-scrollbars), whose host inset drops to `0` once the track clears the corner zone ($d \ge R$).
- **Monospace and data surfaces:** Horizontal scroll containers inside titled panels share the header's safe horizontal padding ($\ge \lceil C(R) \rceil$) so scroll tracks align visually with content columns.

### Layout-Space Measurement Invariance

Dynamic containers MUST compute $S_0 = \min(\text{width}, \text{height})$ from **layout-space geometry**, never post-transform screen bounds. Entrance scales, rotations, and translations distort projected boxes and would cause radii to flicker mid-motion.

A shell whose block size animates open or closed (disclosure, accordion, tree) resolves $S_0$ against its **settled** block size, computed as current block size plus any height change remaining in its active child transitions. Bindings MUST NOT recompute $R(S_0)$ every frame from an animating height. Because interior padding feeds back into measured height, radius and inset may settle over the opening frames and MUST then hold constant for the rest of the transition. Sub-unit shifts below `1 u` when an animated height settles to intrinsic content are rounding, not a resize.

### Flush Containers (`padding = 0`)

A card or panel with zero interior padding is a **flush** container whose full-bleed content follows the outer silhouette. Clip content to the inner superellipse $R_{\text{inner}} = R - b$ on an inner wrapper so the outer shell's outward focus ring and elevation shadow stay intact. Surfaces directly inside a flush container draw no independent corners; the container owns the outline.

### Directional Section Sheets (`corners` and Overlap)

Full-bleed polarity transitions (such as a light section rising over a dark opening band) MAY round only their leading edge (`top` or `bottom`) while keeping the trailing edge square (`0 u`), or square all edges (`none`). Rounded edges still resolve from $R(S_0)$ with no literal radii. When a top-rounded sheet overlaps the band above it, bind its negative block-start overlap directly to its own resolved corner radius ($-R$) so the preceding ground remains visible behind both superellipse cutouts.

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Rhythm and Spacing](rhythm-and-spacing.md)
- [Composition and Grids](composition-and-grids.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Overlays and Depth](../06-patterns/overlays-and-depth.md)
