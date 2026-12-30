# Root Constants and Units

Monolith builds all structural proportions from **two mathematical root parameters** ($M = 60$, $n = 3$) and **two physical human anchors**: the foveolar visual angle ($\theta_M = 1.25^\circ$) and the direct-touch hand floor ($L_{\text{hand}} = 9.6\text{ mm}$).

## The Two Root Mathematical Parameters

### 1. The Base Measure: $M = 60$

Sixty is a **superior highly composite number** (Ramanujan, 1915) with twelve integer divisors:

$$\operatorname{div}(60) = \{1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30, 60\}$$

It is the smallest integer divisible without remainder by `1, 2, 3, 4, 5, 6`. That divisibility keeps common spatial subdivisions exact integers without compounding rounding error:

- **Spatial division:** Halves (`30`), thirds (`20`), quarters (`15`), fifths (`12`), sixths (`10`), tenths (`6`), twelfths (`5`), fifteenths (`4`), and compound ratios (`24, 36, 40, 45, 48`) resolve as whole units.
- **Harmonic control sizing:** Primary ergonomic heights (`20, 24, 30, 36, 40, 45, 48 u`) are exact **fractions of $M$** (`M/3`, `2M/5`, `M/2`, `3M/5`, `2M/3`, `3M/4`, `4M/5`). Together with the elevation octaves (`5, 10, 20, 40 u`), every height resolves to a clean integer with zero sub-unit drift.
- **Temporal convention:** Sixty aligns with canonical display refresh families (`60 / 120 / 240 Hz`), sexagesimal angular arcminutes (`1° = 60'`), and the Class V batch-stagger ceiling (`60 ms`), which keeps staggered batch arrivals inside the `400 ms` Doherty flow ceiling.

### 2. The Cubic Exponent: $n = 3$

The integer $n = 3$ governs four structures across geometry, vision science, optics, and kinematics:

1. **Geometric Continuity ($G^2$):** Along a Lamé superellipse $|x/a|^n + |y/b|^n = 1$, curvature near an axis join scales as $\kappa(y) \propto (n - 1)y^{n-2}$. A circle ($n = 2$) jumps abruptly from curvature $0$ to $1/R$. At **$n = 3$**, curvature rises linearly from $\kappa = 0$, making it the **smallest integer exponent** that achieves $G^2$ continuity at straight-to-curve joins while retaining interior clearance ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)).
2. **Perceptual Lightness Psychophysics:** In **Stevens's Power Law** (Stevens, 1957), perceived brightness scales with physical luminance as $\psi(Y) \propto Y^{0.33} \approx Y^{1/3}$ under classic dark-adapted conditions. Perceptually uniform color spaces, including CIELAB and **Oklab/OKLCH** (Ottosson, 2020), model cone compression with the cube root $x^{1/n} = x^{1/3}$ ([Color and Perception](../03-physics/color-and-perception.md)).
3. **Biomechanical Smoothness and Optical Continuity:** Human reaching trajectories minimize squared **jerk**, the third time derivative of position $\dddot{x}$ (Flash & Hogan, 1985), producing the $C^2$ quintic polynomial shared with Perlin's `smootherstep` for spatial fades ([Motion and Kinematics](../03-physics/motion-and-kinematics.md)). Optical crown glass carries refractive index $n_{\text{glass}} \approx 1.50$ (matching $n / 2$ numerically), and interface mass scales by the bounded cube root of area $m(A) = \operatorname{clamp}\!\left(0.5,\; (A / M^2)^{1/3},\; 4\right)$.
4. **Binary Subdivision Depth:** Depth $n = 3$ yields $2^n = 8$ micro-subdivisions of an em (`1/8, 2/8, 3/8, 4/8`) and sets the fluid body-text growth margin $2^{-n} = 1/8 = 12.5\%$ ([Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md)).

## Derived Mathematical Constants

Every dimensionless mathematical constant in Monolith derives algebraically from $M$ and $n$ with zero free parameters:

| Constant | Formula | Value | Primary Role |
| :--- | :---: | :---: | :--- |
| Base measure | $M$ | `60 u` | Editorial corner cap, control harmonic base, elevation and duration reference |
| Cubic exponent | $n$ | `3` | Superellipse order, cube-root progress, binary micro depth, mass scaling |
| Concentric factor | $\gamma = \dfrac{2 - \sqrt{2}}{2 - 2^{1 - 1/n}}$ | `1.41975` | Exact $45^\circ$ diagonal nesting multiplier; Editorial desktop type ratio; asymmetric split ratio |
| Square-root ratio | $\sqrt{\gamma}$ | `1.19153` | Editorial mobile ratio; Dense desktop ratio; Editorial-to-Dense body shift |
| Fourth-root ratio | $\gamma^{1/4}$ | `1.09157` | Dense mobile ratio and Dense negative-step divisor |
| Binary cube depth | $2^{-n}$ | `0.125` | `12.5%` fluid body-text growth; hairline spacing unit (`1/8 em`) |
| Corner clearance factor | $1 - 2^{-1/n}$ | `0.20630` | Inward superellipse bow fraction $C(R) = (1 - 2^{-1/3}) R$ |
| Meniscus flat core | $\rho_0 = 2(1 - 2^{-1/n})$ | `0.41260` | Flat distortion-free reading center of cubic meniscus glass |
| Circular fallback scale | $1 / \gamma$ | `0.70435` | Equivalent circular radius multiplier when a renderer lacks native superellipses |
| Superellipse log parameter | $k = \log_2(n)$ | `1.58496` | Logarithmic superellipse parameterization for curve-shaping engines |
| Inverse cubic quantum | $\Delta_0 = \dfrac{1}{n \cdot 2^n} = \dfrac{1}{24}$ | `0.04167` | Optical tracking coefficient and base perceptual OKLCH lightness step ($\Delta L_0$) |
| Tactile damping ratio | $\zeta_{\text{tactile}} = 1 / \sqrt{\gamma}$ | `0.83926` | Lively tactile spring damping (`0.78%` peak overshoot) |
| Disabled attenuation | $\gamma^{-n}$ | `0.34944` | Perceptual opacity ceiling for non-interactive disabled controls |

## The Dimensionless Unit `u` and Foveolar Projection

Design every dimension in Monolith units (`u`), never raw hardware pixels. A `15 px` character held `350 mm` from the eye spans a different retinal angle than `15 px` viewed across a living room at `2.5 m` or floating in a headset at `1.5 m`. Anchoring `1 u` to a fixed visual angle lets one coordinate system project cleanly to any screen and viewing distance.

> **Optical Anchor (Curcio et al., 1990):** The human **foveola** (the central rod-free cone mosaic used for high-acuity reading) averages $0.350\text{ mm}$ across on the retina, subtending an angular diameter of **$\theta_M = 1.25^\circ$** ($75$ arcminutes).

Setting the base measure $M = 60\text{ u}$ equal to one foveolar diameter fixes the exact angular subtense of one Monolith unit:

$$\theta_u = \frac{\theta_M}{M} = \frac{1.25^\circ}{60} = 1.25' = \frac{1^\circ}{48} \approx 0.020833^\circ$$

At viewing distance $D$ (in millimeters from the cornea to the display plane), one Monolith unit projects to physical length via:

$$1\text{ u}(D) = 2 D \tan\!\left(\frac{\theta_u}{2}\right) \approx D \cdot \frac{\pi}{8640} \approx 3.636 \times 10^{-4}\, D$$

### Reference Optical Alignment

At the W3C reference desktop viewing distance ($D = 711.2\text{ mm} = 28\text{ in}$), $M \equiv 1.25^\circ$ maps transparently onto standard visual thresholds:

- **Desktop reference ($D = 711.2\text{ mm}$):** $1\text{ u} = 0.2586\text{ mm}$, sitting within `2.3%` of the W3C optical reference pixel (`0.2646 mm`, $0.0213^\circ$). That difference falls below the human Weber length discrimination threshold (`~3–5%`).
- **Legibility floor ($M / 5 = 12\text{ u}$):** Subtends $15.0'$ em-height at $1.25'/\text{u}$ (about `10.8'` cap-height for a typeface with a `0.72` cap-to-em ratio). Treat `12 u` as a logical floor for captions and metadata, not a proof of measured glyph height.
- **Editorial body ($B_0 = M / 4 = 15\text{ u}$ to $B_1 = 16.875\text{ u}$):** Subtends $18.75'$ to $21.1'$ em-height at $1.25'/\text{u}$. For typical Latin faces (`cap/em ≈ 0.70–0.73`, `x-height/em ≈ 0.50–0.55`), `step 0` renders at `~13.5'–15.2'` cap-height and `~9.4'–11.6'` x-height at the `711.2 mm` reference distance, below ISO 9241-303's `16'` cap-height minimum and Legge & Bigelow's `12'` x-height CPS. At typical desk viewing distances (`~500–550 mm`, where desktop `1 u` subtends `~1.65'–1.82'`), those same sizes clear both thresholds. Formal glyph-metric compliance always requires measuring the deployed font ([Typography and Reading](../02-mathematics/typography-and-reading.md)).

## The Dual Scaling Theorem

Visual size and touch target size obey **two separate physical laws**, so typography and hit boxes never scale in lockstep across devices:

1. **The eye scales angularly with distance $D$:** Doubling viewing distance requires doubling physical size to preserve retinal angle.
2. **The human hand stays physically constant:** Holding a touchscreen closer shrinks $1\text{ u}(D)$ in millimeters, while the fingertip (`16–20 mm` pad width, Dandekar et al., 2003) and thumb (`9.2–9.6 mm` accurate tap zone, Parhi, Karlson & Bederson, 2006) remain unchanged.

The **Dual Scaling Theorem** replaces per-device point tables with one rule:

$$S_{\text{visual}}(D) = s_u \cdot 1\text{ u}(D)$$

$$S_{\text{target}}(D, \text{modality}) = \begin{cases} \max\!\bigl(s_u \cdot 1\text{ u}(D),\; L_{\text{hand}}\bigr) & \text{if direct tactile contact (touch)} \\[6pt] \max\!\bigl(s_u,\; 72\bigr) \cdot 1\text{ u}(D) & \text{if eye-gaze / spatial (XR)} \\[6pt] s_u \cdot 1\text{ u}(D) & \text{if indirect pointer or remote} \end{cases}$$

Here $L_{\text{hand}} = 9.6\text{ mm}$ adopts the stricter serial-tapping threshold to cover both discrete and serial operations (Parhi, Karlson & Bederson, 2006).

### Cross-Medium Projection Table

Evaluating the same root laws ($M = 60\text{ u}$, $B_0 = 15\text{ u}$, medium control $s_u = 45\text{ u}$) across seven viewing distances yields these physical projections whenever viewing distance and display density are known:

| Medium Class | Typical Viewing Distance $D$ | `1 u` (mm) | Base Measure $M = 60\text{ u}$ | Body $B_0 = 15\text{ u}$ | Angular `md` (`45 u`) | Effective Interactive Target (`md`) | Governing Regime |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Wrist / Watch** | `250 mm` | `0.091 mm` | `5.45 mm` | `1.36 mm` | `4.09 mm` | **`9.60 mm`** (`105.6 u`) | Anatomical touch floor dominates |
| **Handheld Phone** | `350 mm` | `0.127 mm` | `7.64 mm` | `1.91 mm` | `5.73 mm` | **`9.60 mm`** (`75.4 u`) | Anatomical touch floor dominates |
| **Tablet** | `450 mm` | `0.164 mm` | `9.82 mm` | `2.45 mm` | `7.36 mm` | **`9.60 mm`** (`58.7 u`) | Anatomical touch floor dominates |
| **Laptop / Near Desk** | `550 mm` | `0.200 mm` | `12.00 mm` | `3.00 mm` | `9.00 mm` | **`9.00 mm`** (`45.0 u`) | Indirect pointer (angular) |
| **Desktop Reference** | `711.2 mm` | `0.259 mm` | `15.52 mm` | `3.88 mm` | `11.64 mm` | **`11.64 mm`** (`45.0 u`) | Indirect pointer (angular) |
| **Spatial / XR** | `1500 mm` | `0.545 mm` | `32.72 mm` | `8.18 mm` | `24.54 mm` | **`39.27 mm`** (`72.0 u`) | Gaze/pinch angular floor (`1.50°` target) |
| **Living-Room Display** | `2500 mm` | `0.909 mm` | `54.54 mm` | `13.64 mm` | `40.91 mm` | **`40.91 mm`** (`45.0 u`) | 10-foot viewing (angular) |

On watches and phones, direct-touch targets expand to meet the $9.6\text{ mm}$ hand floor while body type remains `1.36–1.91 mm`. On spatial headsets at `1.5 m`, interactive targets expand to `39.3 mm` (`72 u`, `1.50°` angular subtense) to clear `~1°` hardware eye-tracking error; platform comfort guidelines such as visionOS often specify wider `60 pt` (`~3.3°` at `1 m`) targets for primary actions.

## Related

- [The Three Axes](the-three-axes.md)
- [Adaptation and Density](adaptation-and-density.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)
- [Binding Contract](../07-bindings/binding-contract.md)
