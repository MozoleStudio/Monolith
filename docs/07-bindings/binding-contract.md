# Platform Binding Contract

Parts I through VI define Monolith independently of any rendering API, programming language, or operating system. This contract specifies the **eight mandatory conformance modules** that any platform binding (Web, iOS/macOS, Android, native desktop such as Rust/C++/Skia/egui, custom GPU renderers, or spatial XR) MUST implement to be certified Monolith-compliant.

---

## 1. Unit Projection and Dual Scaling Binding

A binding MUST map the dimensionless Monolith unit (`1 u`) to native logical coordinates using the platform's canonical viewing distance $D$ and display density ([Root Constants and Units](../01-axioms/root-constants-and-units.md)):

$$1\text{ u}(D) = 2 D \tan\!\left(\frac{1.25^\circ}{120}\right)$$

- **Indirect-pointer / distant displays:** Resolve all geometry directly from $1\text{ u}(D)$ (or native density-independent units when within the `< 3–5%` Weber length JND of the canonical projection).
- **Direct-touch platforms with a physical scale:** Enforce the **Dual Scaling Theorem** on every interactive control hit-box: $S_{\text{target}} = \max(s_u \cdot 1\text{ u}(D),\; 9.6\text{ mm})$. Visual chrome MAY remain compact where appropriate, provided the interactive hit area and adjacent center-to-center pitch satisfy $9.6\text{ mm}$.

If physical scale cannot be measured, a binding MUST identify its platform proxy, test the hit area and pitch in logical coordinates and disclose the absence of a physical guarantee. A native minimum alone does not imply 9.6 mm.

| Platform Target | Canonical Projection Mapping | Direct-Touch Floor Enforcement |
| :--- | :--- | :--- |
| **Web / CSS** | `1 u := 1 CSS px` (`2.3%` deviation at `711.2 mm`, below Weber JND) | Coarse-pointer media query expands hit-box to `>= 44 px` (Web proxy) |
| **iOS / iPadOS (SwiftUI / UIKit)** | `1 u := 1 pt` (`~0.16 mm` at `163 ppi` phone, dynamic scaling across devices) | At least `44 pt`; increase to the physical floor wherever measurable |
| **macOS / Windows / Linux Desktop** | `1 u := 1 logical pt / dp` | Precision pointer (`>= 24 u`); touch-screen laptops switch to `>= 9.6 mm` |
| **Android (Jetpack Compose)** | `1 u := 1 dp` (`1/160 in ≈ 0.159 mm`) | At least `48 dp`; increase to the physical floor wherever measurable |
| **Native GPU / Rust (`egui`, Skia, Vello, WGSL)** | Exact floating-point `1 u(D)` in physical pixels scaled by `dpi_scale` | Explicit hit-rect inflation from `L_hand = 9.6 mm` |
| **Spatial / XR (visionOS, OpenXR)** | Angular projection at live panel distance $D$ (`1 u = 1.25'` angular) | Gaze + pinch targets $\ge 72\text{ u}$ (`1.50°` angular floor; wider `~3.3°` comfort hits recommended for primary actions) |

---

## 2. Cubic Superellipse and Concentric Geometry Engine

A binding MUST provide:

1. **Native or parametric $n = 3$ superellipse paths:** Render corners via native superellipse primitives where available (such as CSS `corner-shape: superellipse(1.585)`, Metal/WGSL SDF $|x|^3 + |y|^3 = R^3$, or piecewise Bézier/polyline sampling $x(\theta) = R\cos^{2/3}\theta,\; y(\theta) = R\sin^{2/3}\theta$). Where only circular arcs exist, apply the exact reciprocal fallback $R_{\text{fallback}} = R / \gamma \approx 0.70435\, R$.
2. **Layout-space measurement:** Measure $S_0 = \min(\text{width}, \text{height})$ in untransformed layout coordinates so entrance scales and translations never corrupt $R(S_0)$.
3. **Border-aware concentric context propagation:** Track accumulated outer borders ($\sum b_i$) and paddings ($\sum P_i$) across **Concentric Shell Padding** contexts; enforce standalone context reset across **Card–Panel Padding** surfaces and elevated overlay/portal boundaries.
4. **Corner clearance clamping:** Inset internal scrollbar tracks and aligned code-block bodies by $\ge \lceil R(1 - 2^{-1/3}) \rceil$.

---

## 3. Container-Local Fluid Scale and Density Context

- Every layout ownership container (`Region`, `Section`, `BentoGrid`, `SplitLayout`) MUST compute $t(W)$ from its own live inline width $W$ over $[6M, 24M]$ using cube-root progression $W^{1/3}$.
- Density profiles (`editorial` and `dense`) MUST propagate lexically down the UI tree and recompute all typography, spacing, and corner caps locally at nested density boundaries.
- Interactive control typography MUST lock to $t = 0$ inside its active density profile.

---

## 4. Perceptual OKLCH and APCA Color Engine

- Surface ladders, state shifts ($\pm \Delta L_0$, $\mp \Delta L_0/\sqrt{\gamma}$), and brand ramps MUST evaluate in **OKLCH** (or linear-light Oklab) with gamut clamping to the active display gamut (sRGB baseline, Display-P3 or Rec. 2020 when supported without altering $L$ or $H$).
- Custom accent resolution MUST run **APCA-W3** (`|Lc|`) at build time or runtime. Measure `on-accent` against the emitted accent fill, not the canvas. Select the first qualifying `accent-focus` stop against `Surface 3` (dark 48, light 58); verify the resulting ink on all three surface tiers. Report an unsatisfied constraint rather than silently substituting a failing pair.

---

## 5. Overhead Area-Light and Optical Material Pipeline

- Render four elevation tiers ($z \in \{5, 10, 20, 40\}\text{ u}$) using dual-pass key + contact shadow projection with the specified hyperbolic opacity dilution and dark-polarity `1 u` top-edge specular highlight.
- Render **Clear Optical Glass** and **Frosted Readability Glass** with a flat reading center ($\rho \le \rho_0 \approx 0.413$), cubic meniscus rim refraction ($n_{\text{glass}} = 1.50$), and Schlick Fresnel specular rims ($F_0 = 0.04$). On GPU/shader platforms (Metal, Vulkan, WGSL, Skia RuntimeEffect), evaluate the analytical cubic meniscus SDF and Snell ray offset directly in fragment shaders; on platforms without arbitrary shader backdrops, pre-bake a static 2D displacement map or fall back to calibrated Gaussian backdrop blur + specular rim.
- Enforce the **Single-Active Frosted Glass Law** via a stack/context counter so nested overlays step down deterministically to opaque `Surface 3`.
- Suppress all refraction and backdrop blur unconditionally under user reduced-transparency preferences.

---

## 6. Dual-Engine Kinematics Runtime

- **Engine 1 (Spring):** Implement an analytical or fixed-timestep RK4 damped harmonic oscillator supporting bounded cube-root mass $m(A) = \operatorname{clamp}(0.5,\; (A/M^2)^{1/3},\; 4)$, $\omega_{\text{ref}} = M/2$, $\zeta \in \{1,\; 1/\sqrt{\gamma}\}$, and **$C^1$ velocity-preserving mid-flight interruption**.
- **Engine 2 (Curve):** Implement hyperbolic duration $T(d) = 100 + 300 \cdot \frac{d}{d + 4M}\text{ ms}$, Flash–Hogan $C^2$ minimum-jerk ($10\tau^3 - 15\tau^4 + 6\tau^5$), cubic deceleration ($1 - (1-\tau)^3$), and hyperbolic rubber-band overscroll ($D = 2M = 120\text{ u}$).
- Honor reduced-motion preferences by collapsing spatial motion immediately while preserving completion callbacks.

---

## 7. Accessibility Tree, Focus Geometry, and Sensory Channels

- Expose complete semantic roles, programmatic field-label-description-error links, live-region politeness, roving focus on composite widgets, modal focus trapping, background inertness, and deterministic focus return on `Escape`.
- Draw instant (`0 ms`, zero-ramp) outward superellipse focus rings ($R_{\text{focus}} = R_{\text{el}} + \gamma \cdot \text{offset}$) and unified inset superellipse contours without erasing elevation shadows or shifting layout.
- Where haptic or audio hardware exists, synchronize triggers within `≤ 30 ms` (boundary inclusive) of visual commit, throttle bursts to $\ge M = 60\text{ ms}$, and respect system mute and silence-by-default rules.

---

## 8. Mandatory Automated Conformance Suite

No binding is considered complete solely by visual inspection. Every conforming implementation MUST ship an automated verification suite enforcing five invariant gates:

1. **Mathematical Core Gate:** Verifies closed-form identities ($\gamma$, $2^{-n}$, monotonicity of all 10 spacing steps across $360\text{ u} \to 1440\text{ u}$ in Editorial and Dense, APCA floors across all surface tiers, 2% settling $< 400\text{ ms}$ for critically damped steps from rest, position and velocity continuity on retargeting).
2. **Static Zero-Literal Gate:** Rejects raw literal spacing, arbitrary corner radii, hardcoded pixel panel widths, and arbitrary z-index values in component source trees. Control type and leading MUST also use the profile tokens or resolvers. A nonzero inventory is a failure, not a passing budget.
3. **Rendered Geometry & Concentric Gate:** Measures every rendered surface at compact ($6M$), mid ($15M$), and wide ($24M$) widths to assert hyperbolic radii, $R_{\text{outer}} - b - \gamma P$ nesting, corner clearance, and zero horizontal overflow at $6M = 360\text{ u}$.
4. **Optical & Motion Compositor Gate:** Asserts frame-0 frosted readiness, $\le 1$ concurrent frosted glass pass across nested overlays, zero-shift scroll locking, non-flying initial sliding indicators, and reduced-motion / reduced-transparency fallbacks.
5. **Interaction & Accessibility Gate:** Verifies keyboard traversal, roving focus, `Escape` dismissal + focus restoration, ARIA field/invalidity wiring, and safe-triangle steering behavior.

---

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Web and React Binding](web-and-react.md)
- [Bibliography and Constant Ledger](bibliography.md)
