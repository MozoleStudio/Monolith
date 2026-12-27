# Light, Materials, and Elevation

Depth in a natural environment is never communicated by arbitrary drop shadows or stacked frosted glass panes. Humans infer elevation and material properties because physical light obeys consistent geometric optics: a single coherent light source, soft shadows with predictable falloff, refraction at dielectric boundaries, and grazing-angle specular reflections.

---

## Single Overhead Area-Light Geometry

Every Monolith interface is illuminated by **one virtual overhead area light** positioned slightly forward of the zenith at elevation angle $\theta_L = \arctan(1/2) \approx 26.57^\circ$, with an emitter angular aperture $\tan\alpha_L = n / 2 = 3/2$.

### Octave Elevation Series

Floating surfaces occupy four discrete physical heights $z_k$ forming an exact **octave ($2\times$) geometric progression** anchored at $M / 12 = 5\text{ u}$, where every level is an exact rational fraction of $M = 60\text{ u}$:

$$z_k = \frac{M}{12} \cdot 2^{k - 1} \quad (k \in \{1, 2, 3, 4\}) \implies z \in \{5\text{ u},\; 10\text{ u},\; 20\text{ u},\; 40\text{ u}\}$$

### Two-Component Shadow Projection and Opacity Falloff

An elevated opaque slab at height $z$ casts two physically distinct shadow components:

1. **Directional Key Shadow (Area-Light Penumbra):** Displaced downward along the light ray by $y_{\text{key}}(z) = z \tan\theta_L = \frac{1}{2} z$, with penumbra blur radius growing linearly with height $b_{\text{key}}(z) = z \tan\alpha_L = \frac{n}{2} z = 1.5 z$. At Level 4 ($z = 40\text{ u}$), the penumbra reaches exactly $b_{\text{key}} = 60\text{ u} = M$.
2. **Contact Shadow (Ambient Occlusion):** Tight darkening anchored directly beneath the surface footprint where ambient skylight is occluded, keeping its vertical offset anchored at $y_{\text{contact}} = 1\text{ u}$ across all levels while its ambient spread widens gently as $b_{\text{contact}}(z) = 1 + z / 4$.

Monolith models the dilution of peak opacity with a hyperbolic falloff. This is a profile convention inspired by spreading penumbrae, not a proof of flux conservation. Preserve at least the precision of the table when serializing opacity:

$$\alpha_{\text{key}}(z) = \frac{2^{-2}}{1 + \dfrac{z}{M / 2}}, \qquad \alpha_{\text{contact}}(z) = \frac{2^{-n}}{1 + \dfrac{z}{M / 4}}$$

| Elevation Level | Height $z$ | Fraction of $M$ | Key Shadow ($y,\; b,\; \alpha$) | Contact Shadow ($y,\; b,\; \alpha$) | Typical Surfaces |
| :---: | :---: | :---: | :--- | :--- | :--- |
| **Level 0** | `0 u` | `0` | None | None | Ground canvas, recessed tracks, flat regions |
| **Level 1** | `5 u` | $M / 12$ | `y = 2.5 u`, `b = 7.5 u`, $\alpha = 0.214$ | `y = 1.0 u`, `b = 2.25 u`, $\alpha = 0.094$ | Elevated cards, active segmented pills |
| **Level 2** | `10 u` | $M / 6$ | `y = 5.0 u`, `b = 15.0 u`, $\alpha = 0.188$ | `y = 1.0 u`, `b = 3.50 u`, $\alpha = 0.075$ | Menus, popovers, selects, tooltips, date pickers |
| **Level 3** | `20 u` | $M / 3$ | `y = 10.0 u`, `b = 30.0 u`, $\alpha = 0.150$ | `y = 1.0 u`, `b = 6.00 u`, $\alpha = 0.054$ | Drawers, floating sheets, notifications (`Toast`) |
| **Level 4** | `40 u` | $2M / 3$ | `y = 20.0 u`, `b = 60.0 u`, $\alpha = 0.107$ | `y = 1.0 u`, `b = 11.00 u`, $\alpha = 0.034$ | Blocking modals, command palettes, fullscreen overlays |

### Dark-Polarity Top Specular Edge

On dark grounds (`L ≈ 0.145`), external cast shadows lose perceptual separation against the dark canvas. Because the same overhead light illuminates the upper bevel of every elevated slab, elevated surfaces in dark polarity MUST receive a subtle `1 u` top-edge inner specular highlight at double Fresnel normal reflectance ($2 F_0 = 0.08$, neutral warm ink) so depth remains legible even when cast shadows blend into the ground.

### Elevation Is Independent of Spatial Stacking Order

Physical elevation height $z_k$ models shadow geometry proportional to a surface's footprint and detachment. It is **decoupled** from z-depth overlap ordering ([Navigation and Orientation](../06-patterns/navigation-and-orientation.md)). A compact tooltip or toast stacks *above* a modal dialog so critical hints are never hidden behind modals, while retaining a tight Level 2 or Level 3 shadow so a small pill does not cast a massive `60 u` modal penumbra.

---

## Optical Glass: Snell Refraction and Fresnel Specular Rims

Translucent optical surfaces in Monolith are modeled as thin curved slabs of **dielectric optical crown glass** (`n_glass ≈ 1.50`, numerically matching $n / 2$):

$$n_{\text{glass}} = 1.50$$

Two classical optical laws govern how this material looks and preserves legibility:

### 1. Snell's Law and the Cubic Meniscus Profile

When light passes from air ($n_1 = 1.00$) into curved glass ($n_2 = 1.50$), rays bend according to **Snell's Law** ($n_1 \sin\theta_1 = n_2 \sin\theta_2$) proportionally to the local surface slope. If refraction occurred uniformly across the center of a UI panel, foreground typography would distort and blur.

Monolith shapes its glass slab with a **flat optical reading center** bounded by a curved **cubic superellipse meniscus perimeter**. Measuring normalized radial position in the cubic superellipse norm $\rho(x, y) = \bigl(|x|^3 + |y|^3\bigr)^{1/3} \in [0, 1]$, the flat reading window spans $\rho \le \rho_0$, where $\rho_0 = 2(1 - 2^{-1/n}) \approx 0.413$ (twice the unit corner clearance). Outside $\rho_0$, the meniscus profile rises along the $C^2$ quintic ramp $m(s) = 6s^5 - 15s^4 + 10s^3$ for $s = \frac{\rho - \rho_0}{1 - \rho_0}$ (Perlin, 2002), bending background detail along the rim while keeping central typography undistorted. Bindings using precomputed displacement maps approximate the meniscus slope profile derived from this curve rather than evaluating Snell's Law per ray at runtime.

### 2. Schlick Fresnel Specular Rims (Schlick, 1994)

Dielectric reflectance varies dramatically with incidence angle $\theta$ according to **Schlick's Fresnel approximation**:

$$F(\theta) = F_0 + (1 - F_0)(1 - \cos\theta)^5, \qquad F_0 = \left(\frac{n_{\text{glass}} - 1}{n_{\text{glass}} + 1}\right)^2 = \left(\frac{0.5}{2.5}\right)^2 = 0.04$$

| Incidence Angle $\theta$ | Fresnel Reflectance $F(\theta)$ | Visual Effect on Glass Surface |
| :---: | :---: | :--- |
| `0°` (Head-on center) | `4.00%` | Crystal-clear transmission; zero milky washout over text |
| `45°` (Mid-bevel) | `4.21%` | Gentle ambient sheen |
| `60°` (Outer meniscus) | `7.00%` | Emerging specular gradient |
| `75°` (Rim curvature) | `25.47%` | Crisp, luminous edge catchlight |
| `85°` (Grazing bevel) | `64.85%` | Defined optical specular rim separating slab from background |
| `90°` (Exact tangent) | `100.00%` | Total grazing reflection |

This optical approximation explains why Monolith glass remains clean across its interior while carrying sharp top and bottom specular rim catchlights along its perimeter. Any platform implementation MUST protect these specular rim highlights from being overwritten when elevation shadows are applied.

---

## Three-Tier Optical Material Taxonomy

Optical materials divide into three functional tiers:

1. **Opaque Structural Surfaces (`Surface 1 / 2 / 3`):** Default for all static page content, cards, forms, data tables, and inline workspaces. Static content MUST NEVER sit on live refracting glass, which adds visual noise during sustained reading.
2. **Clear Optical Glass (Compact Floating Chrome):** Reserved exclusively for persistent navigation chrome (such as floating navigation strips) carrying a single concise row of controls. Uses zero artificial tint, neutral saturation, and live meniscus refraction around the perimeter.
3. **Frosted Readability Glass (Top-Level Transient Overlays):** Reserved for transient floating surfaces opening directly over solid page or card grounds (dialogs, drawers, menus, popovers, command palettes, tooltips, and notifications). Pre-scatters (blurs) background high-frequency detail *before* meniscus refraction and applies a neutral polarity frost veil matched to the root ground hue so background text never collides with foreground labels.

### The Single-Active Frosted Glass Law

> **Invariant:** At most **one** live frosted-glass refraction pass MAY be active along any vertical visual stack.

When a secondary overlay (such as a select dropdown, date picker, tooltip, or confirmation menu) opens *inside or above* an already active frosted overlay (such as a frosted dialog or drawer), the nested surface MUST step down to **opaque `Surface 3`** while retaining its assigned elevation shadow. Prohibiting stacked frosted passes prevents double optical refraction, compounded background muddiness, contrast collapse, and compositor stalls.

---

## Mach-Band-Free Scrims ($C^2$ Attenuation)

Linear darkening backdrops (`opacity: 0 -> 0.5`) exhibit first-derivative slope discontinuities at their edges. Due to retinal lateral inhibition, the human visual system amplifies second-derivative discontinuities into illusory bright and dark halos known as **Mach bands** (Mach, 1865).

Monolith attenuating scrims behind blocking overlays MUST follow the **$C^2$ quintic `smootherstep` profile** ($6t^5 - 15t^4 + 10t^3$, Perlin, 2002), whose first and second derivatives vanish identically at both endpoints, suppressing Mach banding while keeping focus anchored on the elevated surface. CSS bindings approximate this continuous $C^2$ curve using multi-stop radial gradients (see [Web and React Binding](../07-bindings/web-and-react.md)). Blocking scrims MUST NOT apply an additional backdrop blur behind an already frosted modal panel.

### Reduced-Transparency Fallback

When a user requests reduced transparency, **every Clear and Frosted optical glass surface MUST collapse unconditionally to opaque `Surface 2`** (or `Surface 3` when nested) with all backdrop refraction and blur disabled, preserving elevation shadows and specular borders ([Universal Accessibility](../04-human/universal-accessibility.md)).

---

## Related

- [Color and Perception](color-and-perception.md)
- [Motion and Kinematics](motion-and-kinematics.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Overlays and Depth](../06-patterns/overlays-and-depth.md)
- [Binding Contract](../07-bindings/binding-contract.md)
