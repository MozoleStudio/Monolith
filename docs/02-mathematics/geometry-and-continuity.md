# Geometry and Continuity

Every bounded surface in Monolith participates in a single continuous curvature language. Corners neither pinch awkwardly on compact controls nor bloat into circles on large panels, and nested boundaries remain optically equidistant along every straight wall and every $45^\circ$ diagonal.

---

## Cubic Superellipse and $G^2$ Curvature Continuity

A conventional rounded rectangle joins a straight edge (zero curvature, $\kappa = 0$) to a circular arc (constant curvature, $\kappa = 1/R$). Although the tangent direction matches at the join ($G^1$ continuity), curvature jumps discontinuously from $0$ to $1/R$. Barsky & DeRose (1989) formalize this distinction between tangent ($G^1$) and curvature ($G^2$) continuity for parametric splines; removing the curvature step eliminates the geometric pinch at the straight-to-curve join.

Monolith replaces circular arcs with the **Lamé cubic superellipse** (Lamé, 1818) of exponent $n = 3$:

$$\left|\frac{x}{R}\right|^{3} + \left|\frac{y}{R}\right|^{3} = 1$$

### Proof of $G^2$ Minimality at $n = 3$

Consider a corner quadrant parametrized near the vertical straight-edge join ($x \to R$, $y \to 0$). Expanding $x(y) = R\bigl(1 - (y/R)^n\bigr)^{1/n}$ to leading order yields:

$$x(y) \approx R - \frac{R}{n}\left(\frac{y}{R}\right)^n, \qquad x'(y) \approx -\left(\frac{y}{R}\right)^{n-1}, \qquad x''(y) \approx -\frac{n-1}{R}\left(\frac{y}{R}\right)^{n-2}$$

Because curvature along the join is $\kappa(y) = |x''| / \bigl(1 + (x')^2\bigr)^{3/2}$, near $y = 0$:

$$\kappa(y) \approx \frac{n - 1}{R}\left(\frac{y}{R}\right)^{n-2}$$

- For **$n = 2$ (circle):** $\kappa(0) = 1/R \neq 0$, a discontinuous curvature jump ($G^1$ only).
- For **$n = 3$ (cubic superellipse):** $\kappa(y) \approx \dfrac{2y}{R^2} \to 0$ linearly as $y \to 0$. Thus $n = 3$ is the **smallest integer exponent achieving $G^2$ curvature continuity** with straight edges.
- For **$n \ge 4$:** Curvature approaches zero faster ($\kappa \propto y^2$), flattening the corner toward a square and collapsing the interior optical room needed for tight concentric nesting.

### Parametric Curve and Renderer Equivalence

For any renderer constructing superellipse paths directly, one corner quadrant of radius $R$ is sampled parametrically over $\theta \in [0, \pi/2]$ as:

$$x(\theta) = R \cdot \cos^{2/3}(\theta), \qquad y(\theta) = R \cdot \sin^{2/3}(\theta)$$

For engines that support only circular arcs, scaling the circular radius by the exact reciprocal diagonal factor $1 / \gamma \approx 0.70435$ preserves the visual corner footprint along the $45^\circ$ diagonal so text clearance and nested alignment remain intact:

$$R_{\text{circular-fallback}} = \frac{R}{\gamma} \approx 0.70435\, R$$

---

## Hyperbolic Corner Radius Law

A standalone shape NEVER declares a hardcoded corner radius. Its outer radius $R_{\text{outer}} = R(S_0)$ derives solely from its shorter layout dimension $S_0 = \min(\text{width}, \text{height})$ and the active density cap $M_p$ ($M = 60\text{ u}$ in Editorial, $M/n = 20\text{ u}$ in Dense):

$$R(S_0) = \frac{M_p \cdot S_0}{S_0 + 2 M_p}$$

### Asymptotic Behavior

- **Small elements ($S_0 \ll 2 M_p$):** The ratio $R(S_0) / S_0 = \dfrac{M_p}{S_0 + 2 M_p}$ approaches $0.5$ from below, yielding soft, ergonomic capsules without degenerating into rigid circles.
- **Large surfaces ($S_0 \gg 2 M_p$):** $R(S_0)$ approaches $M_p$ asymptotically, preventing sheets, dialogs, and full-canvas panels from acquiring exaggerated corners.
- **Strictly monotone and scale-free:** Increasing the shorter side strictly increases the standalone radius under the same profile.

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

---

## Border-Aware Concentric Nesting and the $\gamma$ Derivation

When a rounded child sits inside a rounded container separated by uniform interior padding $P$ along both straight walls, the inner curve looks parallel to the outer curve only if the Euclidean gap along the $45^\circ$ corner diagonal ALSO equals $P$.

### Exact Derivation of $\gamma$

Place the outer box corner vertex at $(0, 0)$ with superellipse radius $R_{\text{outer}}$ centered at $(R_{\text{outer}}, R_{\text{outer}})$. Along the $45^\circ$ diagonal ($x = y$), the superellipse satisfies $2(1 - d/R)^n = 1$, giving an axial inset $d = R(1 - 2^{-1/n})$ and a diagonal distance from the square vertex to the curve:

$$D_{\text{diag}}(R) = \sqrt{2}\, R \left(1 - 2^{-1/n}\right)$$

An inner box inset by padding $P$ along both edges shifts its corner vertex diagonally inward by $\sqrt{2}\, P$. Requiring the diagonal distance between the two curves to equal $P$ gives:

$$\Bigl(\sqrt{2}\, P + D_{\text{diag}}(R_{\text{inner}})\Bigr) - D_{\text{diag}}(R_{\text{outer}}) = P$$

Solving for $R_{\text{outer}} - R_{\text{inner}}$:

$$R_{\text{outer}} - R_{\text{inner}} = \frac{\sqrt{2} - 1}{\sqrt{2}\left(1 - 2^{-1/n}\right)}\, P = \frac{2 - \sqrt{2}}{2 - 2^{1 - 1/n}}\, P = \gamma(n)\, P$$

- For **$n = 2$ (circles):** $\gamma(2) = \dfrac{2 - \sqrt{2}}{2 - \sqrt{2}} = 1$, recovering the familiar $R_{\text{inner}} = R_{\text{outer}} - P$.
- For **$n = 3$ (cubic superellipses):** $\gamma(3) = \dfrac{2 - \sqrt{2}}{2 - 2^{2/3}} \approx 1.41975$.

### Accounting for Stroke Border Thickness $b$

An outer container's stroke border of thickness $b$ steps inward linearly along the normal to the outer wall, reducing the usable inner wall radius to $R_{\text{outer}} - b$ before interior padding $P$ begins. Therefore, the exact nested corner radius is:

$$R_{\text{inner}} = \operatorname{clamp}\!\left(0,\; R_{\text{outer}} - b - \gamma \cdot P,\; R\left(S_{\text{inner}}\right)\right)$$

Because $R'(S) \le 0.5$ and $R(S_{\text{inner}}) \le S_{\text{inner}} / 2$ for all non-negative inputs ($S_0 > 0, P \ge 0, b \ge 0$), clamping the upper bound to $S_{\text{inner}} / 2$ is algebraically identical to clamping to $R(S_{\text{inner}})$.

Omitting $b$ introduces a $b$-unit diagonal mismatch visible immediately on compact bordered shells (segmented controls, navigation strips, menus). Across multi-level tight nesting of depth $k$, border widths accumulate linearly and paddings accumulate scaled by $\gamma$:

$$R_{\text{nested}} = \operatorname{clamp}\!\left(0,\; R_{\text{root}} - \sum_{i=1}^{k} b_i - \gamma \sum_{i=1}^{k} P_i,\; R\left(S_{\text{child}}\right)\right)$$

### Elevated Layer Isolation

Transient elevated surfaces (menus, dialogs, popovers, command palettes) detach spatially from the container that triggered them. They MUST start a fresh standalone geometric nesting root so an ancestor strip's border or padding never leaks across a depth boundary ([Overlays and Depth](../06-patterns/overlays-and-depth.md)).

---

## Corner-Derived Padding and Two-Layer Discipline

Interior padding inside any rounded container is never an arbitrary free parameter; it derives directly from the outer corner radius $R$ produced by the unified equation above:

$$R(S_0, P) = \operatorname{clamp}\!\left(0,\; \frac{M_p \cdot S_0}{S_0 + 2 M_p} - b - \gamma \cdot P,\; R\left(S_{\text{inner}}\right)\right)$$

where $b$ is the accumulated outer border thickness (`0 u` on borderless surfaces) and $S_{\text{inner}}$ is the child's short side when solving for a nested element; for a container's own content-box padding limit, the upper clamp does not apply and the expression reduces to $R_{\text{outer}} - b - \gamma \cdot P$.

Matching Monolith's three-tier surface hierarchy (`Surface 1` ground $\to$ `Surface 2` container $\to$ `Surface 3` nested element) and Palmer's Law of Common Region ([Composition and Grids](composition-and-grids.md)), **structural containment stays bounded to two rounded layers on a canvas** (outer container $\to$ direct nested element or content). Avoid nesting three or more concentric full-bleed rounded cards inside one another.

Only two corner-derived padding families exist, each matched to what sits inside the container:

1. **Concentric Shell Padding ($P = R / 4$, or exact child solve):** Used whenever the interior holds **bounded rounded children hugging the outer wall**: segmented strips, toolbars, menus, tab bars, tag inputs, or a nested inner tile. Substituting $P = R / 4$ into $R - \gamma P$ preserves $1 - \gamma / 4 \approx 64.5\%$ of the outer radius, keeping straight-wall and $45^\circ$ diagonal gaps identically equal to $P$.
2. **Card / Panel Padding ($P_{\text{md}} = \lceil R / \gamma \rceil$, $P_{\text{lg}} = R$):** Used whenever the interior holds **rectangular content blocks** (headings, prose, forms, media) and small free-standing controls. At $P = R / \gamma$, the formula $R - \gamma P$ reaches `0`: the sharp corner of the rectangular content bounding box sits at the same Euclidean distance $P$ from the outer curve along the $45^\circ$ diagonal as along the straight walls. Use `md` ($\lceil R / \gamma \rceil$) as the automatic default for rectangular block containers (`Card`, `GlassSurface`, `Dialog`, `Popover`, `AlertDialog`), and `lg` ($R$) where content starts at the flat edge past the corner curve (applied automatically as horizontal inset on single-line controls, or selected optionally on cards needing a full-radius breathing frame). Enclosed free-standing controls evaluate the standalone formula $R(S_{\text{inner}})$ (with $b = 0$ and $P = 0$). Do not place a second full-bleed rounded card flush against `Card md` or `Card lg` padding, as its own rounded corners pull away from the $45^\circ$ diagonal and break corner-to-wall parity.

> **Table values are unrounded intermediates.** The $R$, $C(R)$, and $R / \gamma$ panel-pad columns of the corner-radius table are reported before pixel rounding; the ceiling ($\lceil R / \gamma \rceil$, $\lceil C(R) \rceil$) is applied only when emitting whole-unit pixels, so rendered padding is never smaller than the figure printed in the table.

### Dense Multi-Control Cramping Guard

In Dense mode ($M_p = 20\text{ u}$), outer radii saturate near `17 u`. For a fixed child solve, compute $P_* = (R_{\text{outer}} - b - R_{\text{child}})/\gamma$ and compare it **before rounding**. When back-solving concentric shell padding around fixed inner controls in multi-row panels (such as color pickers or calendars), if the solved concentric padding falls narrower than the inner control's own card padding ($R_{\text{child}} / \gamma$), the panel promotes to $P_{\text{md}} = \lceil R_{\text{outer}} / \gamma \rceil$ with standalone inner radii so outer walls remain wider than internal row gaps. Equality stays concentric. Only after this decision may the renderer snap the tight inset.

---

## Corner Clearance and Invariant Measurement

### Minimum Safe Clearance $C(R)$

Straight-edged content (text baselines, tabular columns, code blocks, and scrollbar tracks) MUST stay clear of the corner's inward bow. The exact axial intrusion of a cubic superellipse of radius $R$ at its $45^\circ$ diagonal is:

$$C(R) = R \left(1 - 2^{-1/3}\right) \approx 0.20630\, R$$

- **Scrollbars:** Vertical and horizontal scrollbar tracks inside rounded regions MUST inset their endpoints by at least $\lceil C(R) \rceil$ so thumbs never clip or collide with the corner curve.
- **Monospace and data surfaces:** Horizontal scroll containers inside titled panels MUST share the header's safe horizontal padding ($\ge \lceil C(R) \rceil$) so scroll tracks align optically with content columns.

### Layout-Space Measurement Invariance

Dynamic containers MUST compute $S_0 = \min(\text{width}, \text{height})$ exclusively from **layout-space geometry**, never from post-transform screen bounding boxes. Transient scale, rotation, or entrance animations distort projected bounding boxes; feeding distorted dimensions back into $R(S_0)$ causes radii to flicker mid-motion.

A shell whose own height animates open or closed (a disclosure, accordion or tree) resolves $S_0$ against its **settled** block size, not against the size it has on the current frame. While the motion runs, the settled size is the block size plus every height change still owed by the transitions inside it, so $R(S_0)$ and the interior inset derived from it hold one value for the whole motion. A binding MUST NOT re-derive the radius every frame from the animating height. Radius and inset may converge over the first few frames, because the inset feeds back into the height, and MUST then stay constant until the motion ends. Layout changes below one pixel (a height settling from a transition to `auto`) are rounding, not a resize.

### Flush Containers (`padding = 0`)

A card or panel with zero interior padding is a **flush** container: its content is full-bleed and follows the container's outline. The container clips its content to its own inner superellipse, $R_{\text{inner}} = R - b$ with $b$ the border width, so rectangular media, charts and illustrations never overhang the rounded corners. The clip is applied by an inner wrapper rather than by the outer shell, so an outward focus ring and the elevation shadow are not cut. Surfaces nested directly inside a flush container draw no corner of their own; the container owns the outline.

### Directional Section Sheets (`corners` and Overlap)

Full-bleed polarity transitions (such as a light sheet rising over a dark opening section) MAY round only their leading edge (`top` or `bottom`) while keeping the trailing edge square (`0 u`), or square all edges (`none`). Rounded edges MUST still evaluate their radius from the exact hyperbolic law $R(S_0)$ (no arbitrary fixed corner literals). When an overlapping top-rounded sheet pulls over the preceding band, its negative block-start overlap binds directly to its own resolved corner radius ($-R$) so the preceding ground remains visible behind both superellipse cutouts without manual pixel offsets.

---

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Rhythm and Spacing](rhythm-and-spacing.md)
- [Composition and Grids](composition-and-grids.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Overlays and Depth](../06-patterns/overlays-and-depth.md)
