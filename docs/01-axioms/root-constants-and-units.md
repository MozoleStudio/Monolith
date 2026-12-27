# Root Constants and Units

A generative interface system requires the smallest possible set of root constants from which all structural proportions emerge, paired with a physical unit system tied to human biology rather than screen hardware. Monolith fixes exactly **two root mathematical parameters** ($M = 60$, $n = 3$) and **two physical human anchors** (foveolar visual angle $\theta_M = 1.25^\circ$ and anatomical hand floor $L_{\text{hand}} = 9.6\text{ mm}$).

---

## The Two Root Mathematical Parameters

### 1. The Base Measure: $M = 60$

Sixty is a **superior highly composite number** (Ramanujan, 1915) with twelve integer divisors:

$$\operatorname{div}(60) = \{1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30, 60\}$$

It is the smallest integer simultaneously divisible by `1, 2, 3, 4, 5, 6`. That divisibility avoids compounding fractional rounding errors across common integer subdivisions:

- **Spatial division:** Halves (`30`), thirds (`20`), quarters (`15`), fifths (`12`), sixths (`10`), tenths (`6`), twelfths (`5`), fifteenths (`4`), and compound ratios (`24, 36, 40, 45, 48`) are all exact integers.
- **Harmonic control sizing:** Primary ergonomic heights (`20, 24, 30, 36, 40, 45, 48 u`) are exact **fractions of $M$** (`M/3`, `2M/5`, `M/2`, `3M/5`, `2M/3`, `3M/4`, `4M/5`). Only some are integer divisors, and the elevation octaves (`5, 10, 20, 40 u`) stay inside the same measure, so no size introduces sub-unit drift.
- **Temporal resonance:** Sixty aligns natively with canonical display refresh families (`60 / 120 / 240 Hz`), sexagesimal angular arcminutes (`1° = 60'`), and human cadence limits (`stagger cap = M = 60 ms`).

### 2. The Cubic Exponent: $n = 3$

The integer $n = 3$ appears in four areas across geometry, vision science, optics, and kinematics:

1. **Geometric Continuity ($G^2$):** Along a Lamé superellipse $|x/a|^n + |y/b|^n = 1$, curvature near an axis join scales as $\kappa(y) \propto (n - 1)y^{n-2}$. At $n = 2$ (a circle), curvature jumps abruptly from $0$ to $1/R$. At **$n = 3$**, curvature rises linearly from $\kappa = 0$, making $n = 3$ the **smallest integer exponent** that achieves $G^2$ continuity at straight-to-curve joins while preserving interior clearance ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)).
2. **Perceptual Lightness Psychophysics:** In **Stevens's Power Law** (Stevens, 1957), perceived brightness scales with physical luminance as $\psi(Y) \propto Y^{0.33} \approx Y^{1/3}$ under classic dark-adapted test conditions. Modern perceptually uniform color spaces, including CIELAB and **Oklab/OKLCH** (Ottosson, 2020), model cone compression using the **cube root** $x^{1/n} = x^{1/3}$ ([Color and Perception](../03-physics/color-and-perception.md)).
3. **Biomechanical Smoothness and Optical Continuity:** Human reaching movements minimize squared **jerk**, the **third** time derivative of position $\dddot{x}$ (Flash & Hogan, 1985), yielding the $C^2$ quintic polynomial that shares zero first and second endpoint derivatives with Perlin's `smootherstep` used for spatial fades ([Motion and Kinematics](../03-physics/motion-and-kinematics.md)). Meanwhile, optical crown glass carries refractive index $n_{\text{glass}} \approx 1.50$ (numerically coincident with $n / 2$), and the chosen interface mass model scales by the cube root of area $m(A) = (A / M^2)^{1/3}$.
4. **Binary Subdivision Depth:** Depth $n = 3$ yields $2^n = 8$ micro-subdivisions of an em (`1/8, 2/8, 3/8, 4/8`) and fixes the exact fluid body-text growth margin $2^{-n} = 1/8 = 12.5\%$ ([Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md)).

---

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

---

## The Dimensionless Unit `u` and Foveolar Projection

Pixels are artifacts of display manufacturing, not properties of human vision. A `15 px` character held `350 mm` from the eye occupies a completely different retinal image than `15 px` viewed across a living room at `2.5 m` or floating in a spatial display at `1.5 m`.

Monolith measures all geometry in the dimensionless **Monolith unit (`u`)**, anchored optically to human retinal anatomy:

> **Optical Anchor (Curcio et al., 1990):** The human **foveola** (the central rod-free cone mosaic responsible for highest-acuity reading and fine discrimination) has an average horizontal diameter of $0.350\text{ mm}$ on the retina, subtending an angular diameter of **$\theta_M = 1.25^\circ$** ($75$ arcminutes).

Setting the base measure $M = 60\text{ u}$ equal to one foveolar diameter fixes the exact angular subtense of one Monolith unit:

$$\theta_u = \frac{\theta_M}{M} = \frac{1.25^\circ}{60} = 1.25' = \frac{1^\circ}{48} \approx 0.020833^\circ$$

At any viewing distance $D$ (measured in millimeters from the observer's cornea to the display plane), one Monolith unit projects to exact physical size via trigonometry:

$$1\text{ u}(D) = 2 D \tan\!\left(\frac{\theta_u}{2}\right) \approx D \cdot \frac{\pi}{8640} \approx 3.636 \times 10^{-4}\, D$$

### Immediate Biological Alignment

Without tuning a single extra constant, fixing $M \equiv 1.25^\circ$ places every core Monolith dimension squarely on measured human visual standards:

- **Legibility floor ($M / 5 = 12\text{ u}$):** Subtends $15.0'$ em-height (`~10.8'` cap-height, assuming a `0.72` cap-height-to-em ratio). This is a design floor, not a guarantee of actual glyph height or individual acuity.
- **Editorial body ($B_0 = M / 4 = 15\text{ u}$ to $B_1 = 16.875\text{ u}$):** Subtends $18.75'$ to $21.1'$ em-height. Compare the actual glyph height with the **ISO 9241-303** preferred character-height band (`20'–22'`) and the font's x-height with the **Legge & Bigelow (2011)** fluent reading window ($0.2^\circ\text{–}2.0^\circ$). Em-height alone cannot establish either result.
- **Standard reference desktop ($D = 711.2\text{ mm} = 28\text{ in}$):** $1\text{ u} = 0.2586\text{ mm}$, which sits within `2.3%` of the W3C optical reference pixel (`0.2646 mm`, $0.0213^\circ$), below the human Weber length discrimination threshold (`~3–5%`).

---

## The Dual Scaling Theorem

Visual acuity and human manual anatomy obey **two different physical laws**:

1. **The eye scales angularly with distance $D$:** Moving a display twice as far away requires doubling physical dimensions to preserve constant retinal angular size.
2. **The human hand is physically invariant:** Moving a touchscreen closer to the face shrinks $1\text{ u}(D)$ in millimeters, but the human fingertip (`16–20 mm` pad width, Dandekar et al., 2003) and thumb (`9.2–9.6 mm` minimum accurate tap zone, Parhi, Karlson & Bederson, 2006) do not shrink.

Monolith replaces per-device point tables with one rule, the **Dual Scaling Theorem**:

$$S_{\text{visual}}(D) = s_u \cdot 1\text{ u}(D)$$

$$S_{\text{target}}(D, \text{modality}) = \begin{cases} \max\!\bigl(s_u \cdot 1\text{ u}(D),\; L_{\text{hand}}\bigr) & \text{if direct tactile contact (touch)} \\[6pt] \max\!\bigl(s_u,\; 72\bigr) \cdot 1\text{ u}(D) & \text{if eye-gaze / spatial (XR)} \\[6pt] s_u \cdot 1\text{ u}(D) & \text{if indirect pointer or remote} \end{cases}$$

where $L_{\text{hand}} = 9.6\text{ mm}$ is the conservative floor for both serial and discrete operations, using the larger serial threshold (Parhi, Karlson & Bederson, 2006).

### Cross-Medium Projection Table

Evaluating the exact same root laws ($M = 60\text{ u}$, $B_0 = 15\text{ u}$, medium control $s_u = 45\text{ u}$) across seven viewing distances gives these reference projections when physical scale and distance are known:

| Medium Class | Typical Viewing Distance $D$ | `1 u` (mm) | Base Measure $M = 60\text{ u}$ | Body $B_0 = 15\text{ u}$ | Angular `md` (`45 u`) | Effective Interactive Target (`md`) | Governing Regime |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Wrist / Watch** | `250 mm` | `0.091 mm` | `5.45 mm` | `1.36 mm` | `4.09 mm` | **`9.60 mm`** (`105.6 u`) | Anatomical touch floor dominates |
| **Handheld Phone** | `350 mm` | `0.127 mm` | `7.64 mm` | `1.91 mm` | `5.73 mm` | **`9.60 mm`** (`75.4 u`) | Anatomical touch floor dominates |
| **Tablet** | `450 mm` | `0.164 mm` | `9.82 mm` | `2.45 mm` | `7.36 mm` | **`9.60 mm`** (`58.7 u`) | Anatomical touch floor dominates |
| **Laptop / Near Desk** | `550 mm` | `0.200 mm` | `12.00 mm` | `3.00 mm` | `9.00 mm` | **`9.00 mm`** (`45.0 u`) | Indirect pointer — angular |
| **Desktop Reference** | `711.2 mm` | `0.259 mm` | `15.52 mm` | `3.88 mm` | `11.64 mm` | **`11.64 mm`** (`45.0 u`) | Indirect pointer — angular |
| **Spatial / XR** | `1500 mm` | `0.545 mm` | `32.72 mm` | `8.18 mm` | `24.54 mm` | **`39.27 mm`** (`72.0 u`) | Gaze/pinch — angular floor (`1.50°` target) |
| **Living-Room Display** | `2500 mm` | `0.909 mm` | `54.54 mm` | `13.64 mm` | `40.91 mm` | **`40.91 mm`** (`45.0 u`) | 10-foot viewing — angular |

On phones and watches, direct-touch targets expand to satisfy the $9.6\text{ mm}$ hand-biomechanics floor while typography stays at $1.36\text{–}1.91\text{ mm}$. On spatial headsets at $1.5\text{ m}$, targets expand to $39.3\text{ mm}$ (`72 u`, `1.50°` angular subtense) to clear `~1°` hardware eye-tracking error (platform comfort guidelines such as visionOS use wider `60 pt`, `~3.3°` hits at `1 m`).

---

## Related

- [The Three Axes](the-three-axes.md)
- [Adaptation and Density](adaptation-and-density.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)
- [Binding Contract](../07-bindings/binding-contract.md)
