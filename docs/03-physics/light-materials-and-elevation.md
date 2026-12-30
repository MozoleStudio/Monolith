# Light, Materials, and Elevation

Humans read interface depth cleanly when light behaves consistently across the whole canvas: one overhead light source, predictable shadow falloff with height, refraction confined to glass rims, and crisp grazing reflections.

## Single Overhead Area-Light Geometry

Every Monolith interface shares **one virtual overhead area light** tilted forward from the vertical zenith at $\theta_L = \arctan(1/2) \approx 26.57^\circ$ (`63.43°` above the horizon), with emitter angular aperture $\tan\alpha_L = n / 2 = 3/2$.

### Octave Elevation Series

Elevated surfaces occupy four discrete physical heights $z_k$ forming an exact **octave ($2\times$) progression** from $M / 12 = 5\text{ u}$, where every level is a clean rational fraction of $M = 60\text{ u}$:

$$z_k = \frac{M}{12} \cdot 2^{k - 1} \quad (k \in \{1, 2, 3, 4\}) \implies z \in \{5\text{ u},\; 10\text{ u},\; 20\text{ u},\; 40\text{ u}\}$$

### Two-Component Shadow Projection and Opacity Falloff

Each elevated slab at height $z$ casts two shadows:

1. **Directional Key Shadow (Area-Light Penumbra):** Shifts downward by $y_{\text{key}}(z) = z \tan\theta_L = \frac{1}{2} z$, with penumbra blur growing linearly as $b_{\text{key}}(z) = z \tan\alpha_L = \frac{n}{2} z = 1.5 z$. At Level 4 ($z = 40\text{ u}$), the penumbra equals $b_{\text{key}} = 60\text{ u} = M$.
2. **Contact Shadow (Ambient Occlusion):** Tight darkening directly under the surface footprint, keeping its vertical offset at $y_{\text{contact}} = 1\text{ u}$ across all levels while ambient spread widens gently as $b_{\text{contact}}(z) = 1 + z / 4$.

As a Monolith profile convention, peak shadow opacity dilutes hyperbolically with elevation height. Serialize opacity with at least the precision printed in the table:

$$\alpha_{\text{key}}(z) = \frac{2^{-2}}{1 + \dfrac{z}{M / 2}}, \qquad \alpha_{\text{contact}}(z) = \frac{2^{-n}}{1 + \dfrac{z}{M / 4}}$$

| Elevation Level | Height $z$ | Fraction of $M$ | Key Shadow ($y,\; b,\; \alpha$) | Contact Shadow ($y,\; b,\; \alpha$) | Typical Surfaces |
| :---: | :---: | :---: | :--- | :--- | :--- |
| **Level 0** | `0 u` | `0` | None | None | Ground canvas, recessed tracks, flat regions |
| **Level 1** | `5 u` | $M / 12$ | `y = 2.5 u`, `b = 7.5 u`, $\alpha = 0.214$ | `y = 1.0 u`, `b = 2.25 u`, $\alpha = 0.094$ | Elevated cards, active segmented pills |
| **Level 2** | `10 u` | $M / 6$ | `y = 5.0 u`, `b = 15.0 u`, $\alpha = 0.188$ | `y = 1.0 u`, `b = 3.50 u`, $\alpha = 0.075$ | Menus, popovers, selects, tooltips, date pickers |
| **Level 3** | `20 u` | $M / 3$ | `y = 10.0 u`, `b = 30.0 u`, $\alpha = 0.150$ | `y = 1.0 u`, `b = 6.00 u`, $\alpha = 0.054$ | Drawers, floating sheets, notifications (`Toast`) |
| **Level 4** | `40 u` | $2M / 3$ | `y = 20.0 u`, `b = 60.0 u`, $\alpha = 0.107$ | `y = 1.0 u`, `b = 11.00 u`, $\alpha = 0.034$ | Blocking modals, command palettes, fullscreen overlays |

### Dark-Polarity Top Specular Edge

On dark grounds (`L ≈ 0.145`), cast shadows lose contrast against the dark canvas. Elevated surfaces in dark polarity MUST add a `1 u` top-edge inner specular highlight at double Fresnel normal reflectance ($2 F_0 = 0.08$, neutral warm ink) so raised planes stay separated cleanly from their ground.

### Elevation Is Independent of Spatial Stacking Order

Physical elevation height $z_k$ sizes the shadow to match a surface's footprint and lift; it is independent of z-depth overlap rank ([Navigation and Orientation](../06-patterns/navigation-and-orientation.md)). A tooltip or toast stacks *above* a modal dialog so alerts are never hidden, while keeping a compact Level 2 or Level 3 shadow proportionate to its small size.

## Optical Glass: Snell Refraction and Fresnel Specular Rims

Translucent surfaces model thin curved slabs of **dielectric optical crown glass** ($n_{\text{glass}} = 1.50$, matching $n / 2$ numerically):

$$n_{\text{glass}} = 1.50$$

### 1. Snell's Law and the Cubic Meniscus Profile

Foreground text inside a glass panel stays undistorted; optical refraction bends background detail only along the curved perimeter rim.

When light crosses from air ($n_1 = 1.00$) into curved glass ($n_2 = 1.50$), rays bend per **Snell's Law** ($n_1 \sin\theta_1 = n_2 \sin\theta_2$) proportionally to surface slope. Monolith therefore divides each glass slab into a **flat optical reading center** and a **cubic superellipse meniscus rim**:

- Measure normalized radial position in the cubic superellipse norm $\rho(x, y) = \bigl(|x|^3 + |y|^3\bigr)^{1/3}$ across the panel's half-extent square ($\rho \in [0, 2^{1/3}]$, with $\rho = 1$ at axis midpoints).
- Inside $\rho \le \rho_0$, where $\rho_0 = 2(1 - 2^{-1/n}) \approx 0.413$ (twice the unit corner clearance), the surface is flat and introduces zero distortion.
- Outside $\rho > \rho_0$, the rim rises along Perlin's $C^2$ quintic ramp $m(s) = 6s^5 - 15s^4 + 10s^3$ with $s = \min\!\left(1,\; \frac{\rho - \rho_0}{1 - \rho_0}\right) \in [0, 1]$ (Perlin, 2002), clamping smoothly at $s = 1$ with zero first and second derivatives over $\rho \in [1, 2^{1/3}]$.

Bindings using precomputed displacement maps approximate the slope of this meniscus profile instead of evaluating Snell's Law per ray at runtime.

### 2. Schlick Fresnel Specular Rims (Schlick, 1994)

Dielectric reflectance rises sharply near grazing angles according to **Schlick's Fresnel approximation**:

$$F(\theta) = F_0 + (1 - F_0)(1 - \cos\theta)^5, \qquad F_0 = \left(\frac{n_{\text{glass}} - 1}{n_{\text{glass}} + 1}\right)^2 = \left(\frac{0.5}{2.5}\right)^2 = 0.04$$

| Incidence Angle $\theta$ | Fresnel Reflectance $F(\theta)$ | Visual Effect on Glass Surface |
| :---: | :---: | :--- |
| `0°` (Head-on center) | `4.00%` | Clear transmission with zero milky haze over text |
| `45°` (Mid-bevel) | `4.21%` | Gentle ambient sheen |
| `60°` (Outer meniscus) | `7.00%` | Emerging specular gradient |
| `75°` (Rim curvature) | `25.47%` | Crisp luminous edge catchlight |
| `85°` (Grazing bevel) | `64.85%` | Defined specular rim separating slab from background |
| `90°` (Exact tangent) | `100.00%` | Total grazing reflection |

Evaluating $F(\theta)$ at `85°` ($F(85^\circ) \approx 64.85\%$) sets the upper rim catchlight, and `60°` ($F(60^\circ) = 7.00\%$) sets the lower bevel, keeping the panel center optically clean while defining its edges. Platform bindings MUST preserve these specular rim layers whenever elevation shadows are applied.

## Three-Tier Optical Material Taxonomy

Assign every surface to one of three material roles:

1. **Opaque Structural Surfaces (`Surface 1 / 2 / 3`):** Default for static page content, cards, forms, data tables, and inline workspaces. Static reading content MUST NEVER sit on live refracting glass.
2. **Clear Optical Glass (Compact Floating Chrome):** Reserved exclusively for persistent single-row navigation chrome (floating navigation strips). Uses zero artificial tint, neutral saturation, and live meniscus rim refraction.
3. **Frosted Readability Glass (Top-Level Transient Overlays):** Reserved for transient floating surfaces opening directly over solid grounds (dialogs, drawers, menus, popovers, command palettes, tooltips, and toasts). Blurs high-frequency background detail *before* meniscus refraction and applies a neutral ground-matched frost veil so background text never interferes with foreground labels.

### The Single-Active Frosted Glass Law

> **Invariant:** At most **one** live frosted-glass refraction pass MAY be active along any vertical visual stack.

When a secondary overlay (select listbox, date picker, tooltip, or confirmation menu) opens inside or above an already frosted overlay (dialog or drawer), the nested overlay MUST step down to **opaque `Surface 3`** while retaining its assigned elevation shadow. Limiting stacks to one live frosted pass prevents double refraction, muddy backgrounds, contrast loss, and compositor stalls.

## Mach-Band-Free Scrims ($C^2$ Attenuation)

Linear darkening backdrops (`opacity: 0 -> 0.5`) create slope breaks at their edges that retinal lateral inhibition turns into bright and dark illusory halos called **Mach bands** (Mach, 1865).

Blocking overlay scrims MUST follow the **$C^2$ quintic `smootherstep` curve** ($6t^5 - 15t^4 + 10t^3$, Perlin, 2002), whose first and second derivatives vanish at both endpoints. Bindings without analytical shader scrims approximate this curve with multi-stop radial gradients ([Web and React Binding](../07-bindings/web-and-react.md)). Blocking scrims MUST NOT add an extra backdrop blur behind an already frosted panel.

### Reduced-Transparency Fallback

When a user requests reduced transparency, either via an OS preference query or an application toggle on platforms lacking one, **every Clear and Frosted optical glass surface MUST collapse unconditionally to opaque `Surface 2`** (or `Surface 3` when nested) with backdrop blur and refraction disabled, preserving elevation shadows and borders ([Universal Accessibility](../04-human/universal-accessibility.md)).

## Related

- [Color and Perception](color-and-perception.md)
- [Motion and Kinematics](motion-and-kinematics.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Overlays and Depth](../06-patterns/overlays-and-depth.md)
- [Binding Contract](../07-bindings/binding-contract.md)
