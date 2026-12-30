# Platform Binding Contract

Parts I through VI define Monolith independently of any rendering engine, UI toolkit, or operating system. This contract specifies the **eight conformance modules** that any platform binding (Web, iOS/macOS, Android, native desktop such as Rust/C++/Skia/egui, custom GPU renderers, or spatial XR) MUST implement to qualify as Monolith-compliant.

## 1. Unit Projection and Dual Scaling Binding

Map the dimensionless Monolith unit (`1 u`) to native logical coordinates using canonical viewing distance $D$ and display density ([Root Constants and Units](../01-axioms/root-constants-and-units.md)):

$$1\text{ u}(D) = 2 D \tan\!\left(\frac{1.25^\circ}{120}\right)$$

- **Indirect-pointer and distant displays:** Resolve geometry from $1\text{ u}(D)$, or from native density-independent units whenever they fall within the `< 3–5%` Weber length JND of the canonical projection.
- **Direct-touch platforms with physical scale:** Enforce the **Dual Scaling Theorem** on every interactive hit box: $S_{\text{target}} = \max(s_u \cdot 1\text{ u}(D),\; 9.6\text{ mm})$. Visual chrome may remain compact when hit area and center-to-center pitch both meet `9.6 mm`.
- **Platforms without measurable physical scale:** Declare the logical proxy explicitly, verify hit area and pitch in logical coordinates, and disclose the absence of a physical millimeter guarantee. A native logical minimum alone never implies `9.6 mm`.

Logical-unit mappings in the table below are **documented density-independent proxies**. At the root phone distance (`D = 350 mm`), `1 u` projects to `0.127 mm`, whereas `1 pt` at `163 ppi` measures `~0.156 mm` (`+22.4%`, `~1.53′` per unit) and `1 dp` measures `~0.159 mm` (`+24.7%`, `~1.56′` per unit). Bindings on platforms exposing physical PPI and viewing distance MUST re-project `1 u(D)` for physical guarantees; otherwise they MUST disclose the angular offset and touch-floor shortfall in their binding document.

| Platform Target | Canonical Projection Mapping | Direct-Touch Floor Enforcement |
| :--- | :--- | :--- |
| **Web / CSS** | `1 u := 1 CSS px` (`2.3%` deviation at `711.2 mm`, below Weber JND) | Coarse-pointer media query expands hit box to `>= 44 px` (Web proxy) |
| **iOS / iPadOS (SwiftUI / UIKit)** | Logical proxy `1 u := 1 pt` (`~0.156 mm` at `163 ppi`, `+22.4%` vs. `0.127 mm` root phone; re-project to `1 u(D)` when distance and PPI are measurable) | At least `44 pt` (`~6.86 mm` at `163 ppi`); expand to `9.6 mm` where physically measurable |
| **macOS / Windows / Linux Desktop** | Logical proxy `1 u := 1 logical pt / dp` (physical pitch varies with monitor PPI and OS display scale; re-project to `1 u(D)` when PPI and distance are measurable) | Precision pointer `>= 24 u`; touch-capable displays expand to `>= 9.6 mm` where physical pitch is measurable (otherwise platform touch proxy) |
| **Android (Jetpack Compose)** | Logical proxy `1 u := 1 dp` (`1/160 in ≈ 0.159 mm`, `+24.7%` vs. `0.127 mm` root phone; re-project to `1 u(D)` when distance and PPI are measurable) | At least `48 dp` (`~7.62 mm`); expand to `9.6 mm` where physically measurable |
| **Native GPU / Rust (`egui`, Skia, Vello, WGSL)** | Floating-point `1 u(D)` in physical pixels scaled by `dpi_scale` | Explicit hit-rect inflation from `L_hand = 9.6 mm` |
| **Spatial / XR (visionOS, OpenXR)** | Angular projection at live panel distance $D$ (`1 u = 1.25'` angular) | Gaze + pinch targets $\ge 72\text{ u}$ (`1.50°` angular floor; wider `~3.3°` comfort hits recommended for primary actions) |

## 2. Cubic Superellipse and Concentric Geometry Engine

1. **Native or parametric $n = 3$ superellipse paths:**
   - Render corners with native superellipse primitives where supported (CSS `corner-shape: superellipse(1.585)`, Metal/WGSL SDF $|x|^3 + |y|^3 = R^3$, or piecewise Bézier/polyline sampling $x(\theta) = R\cos^{2/3}\theta,\; y(\theta) = R\sin^{2/3}\theta$).
   - On circular-arc renderers, scale radius by $R_{\text{fallback}} = R / \gamma \approx 0.70435\, R$.
2. **Layout-space and settled-height measurement:**
   - Measure $S_0 = \min(\text{width}, \text{height})$ in untransformed layout coordinates so entrance scales and translations never corrupt $R(S_0)$.
   - Resolve shells whose height animates against their settled block size instead of re-deriving $R(S_0)$ every frame ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)).
3. **Border-aware concentric nesting and cramping guard:**
   - Accumulate outer borders ($\sum b_i$) and paddings ($\sum P_i$) across **Concentric Shell Padding** shells.
   - Reset nesting cleanly across **Card–Panel Padding** surfaces and elevated overlay boundaries.
   - Evaluate the **Dense Multi-Control Cramping Guard** (`P_* < R_child / γ`) before rounding.
   - Clip **flush** (`padding = 0`) content on an inner wrapper so outward focus rings and elevation shadows stay intact.
4. **Corner clearance and Scrollbar Safe Zone** ([Data, Media, and Content](../06-patterns/data-media-and-content.md)):
   - **Rule 1 (Edge offset):** Offset scrollbar tracks by `>= max(M/15, ceil(C(R)))` from container walls.
   - **Rule 2 (End inset):** Clamp recessed host clearance between `ceil(C(R))` and `ceil(R)` inside the corner zone (`0` once `d >= R`), and independently maintain `>= ceil(C(R))` on standalone rounded scroll areas.
   - **Rule 3 (Overflow gutter):** Reserve `trackWidth + 2 × edgeOffset` on wrapped `ScrollArea` viewports; shared transient overlay scrollbars apply Rules 1–2 without reserving layout gutter.
   - **Code surfaces:** Match inline padding across header and code body at `P_lg = R`, use `ceil(C(R))` vertical inset on the single-line header, and use `P_md = ceil(R / γ)` vertical inset on the scrolling code body.

## 3. Container-Local Fluid Scale and Density Context

- **Container-local cube-root progress $t(W)$:**
  - Every layout ownership host (`Region`, non-measure `Section`, `BentoGrid`, and each pane of `SplitLayout`, `SplitMain` and `SplitSide`) MUST compute $t(W)$ from its own live inline width $W$ over $[6M, 24M]$ using $W^{1/3}$ (measure-enabled `Section` follows the inheritance rule below).
  - `TileStrip` evaluates its `7M` and `10M` column-stepping thresholds locally.
  - **Reading-measure inheritance** ([Composition and Grids](../02-mathematics/composition-and-grids.md)): Measure-enabled `Section` and `Prose` inherit their enclosing container's resolved type scale unless callers opt into local containment explicitly. Always cap reading targets and field or popup minimums at remaining available inline space.
- **Lexical density propagation (`editorial` and `dense`):**
  - Density propagates lexically down the tree and recomputes typography, spacing, and corner caps locally at nested density boundaries.
  - **Legacy-engine fallback:** Bindings on engines without boundary-scoped style primitives MAY document a narrower nested fallback (such as supporting `dense` inside `editorial` without the reverse) provided they disclose the unsupported nesting direction and do not claim full nested-boundary conformance on those engines.
- **Control typography lock:** Interactive control text locks to $t = 0$ inside its active density profile.

## 4. Perceptual OKLCH, APCA, and WCAG 2.2 AA Color Engine

- **OKLCH evaluation and gamut clamping:** Evaluate all color tokens in **OKLCH** (or linear-light Oklab) with chroma clamped to the active gamut (sRGB baseline; Display-P3 or Rec. 2020 where supported without altering $L$ or $H$):
  - **Surface ladders:** Stay within `0.004` OKLCH lightness of nominal targets.
  - **Interactive state shifts:** Apply $\pm \Delta L_0$ and $\mp \Delta L_0/\sqrt{\gamma}$ from rest. On solid accent and semantic controls, reverse or step further to keep emitted fills distinct, in gamut, and at `|Lc| >= 75` against their foreground ([Color and Perception](../03-physics/color-and-perception.md)).
  - **Neutral inks, status seeds, and brand ramps:** Compute resting neutral inks (`100% / 84% / 68%` dark; `100% / 74% / 59%` light), semantic status seeds, and 9-stop brand ramps (`L: 0.90..0.19`).
- **Dual APCA-W3 and WCAG 2.2 AA neutral contrast floors:** Verify encoded neutral tokens across `Surface 1–3` in both polarities, strengthening ink on shifted backgrounds when needed and adding `+1` `|Lc|` buffer to border and status solvers (`+0.05` WCAG ratio on control borders):
  - **Neutral text tiers:** Clear APCA-W3 (`75 / 60 / 45`) and WCAG 2.2 SC 1.4.3 (`>= 4.5:1`).
  - **Subtle dividers:** Clear APCA `>= 15`.
  - **Neutral control borders:** Clear APCA `>= 30` and WCAG 2.2 SC 1.4.11 (`>= 3:1`).
  - **Hover borders:** Clear APCA `>= 45` (dark) and `>= 60` (light).
- **Custom accent APCA resolution:**
  - Run **APCA-W3** (`|Lc|`) at build time or runtime, applying the `0.005` OKLCH `L` in-band darkening lock when needed while preserving out-of-band seeds that directly reach `|Lc| >= 75` against a documented `on-accent` candidate.
  - Measure `on-accent` against the emitted accent fill (not the canvas), pick the first qualifying `accent-focus` stop against `Surface 3` (dark 48, light 58), and verify resulting inks across all three surface tiers.
  - Report any unsatisfied constraint explicitly instead of silently emitting a failing pair.
- **Contrast and system-palette preferences:**
  - **Increased Contrast:** Lift primary text toward `|Lc| >= 90`, subtle borders to `>= 45`, and focus contours to high contrast.
  - **Forced Colors / System Palette:** Defer colors to system semantic tokens while preserving `2 u` focus geometry.

## 5. Overhead Area-Light and Optical Material Pipeline

- Render four elevation tiers ($z \in \{5, 10, 20, 40\}\text{ u}$) with dual-pass key + contact shadow projection, hyperbolic opacity dilution, and the dark-polarity `1 u` top-edge specular highlight.
- Render **Clear Optical Glass** and **Frosted Readability Glass** with a flat reading center ($\rho \le \rho_0 \approx 0.413$), cubic meniscus rim refraction ($n_{\text{glass}} = 1.50$), and Schlick Fresnel rims ($F_0 = 0.04$, `85°` top / `60°` bottom bevels). GPU shader platforms (Metal, Vulkan, WGSL, Skia RuntimeEffect) evaluate the meniscus SDF and Snell offset directly; platforms without arbitrary backdrop shaders use a pre-baked 2D displacement map or calibrated Gaussian blur plus specular rim.
- Enforce the **Single-Active Frosted Glass Law** via a stack counter so nested overlays step down to opaque `Surface 3`. Modal scrims use the Mach-band-free `$C^2$` attenuation profile with no stacked backdrop blur behind frosted panels.
- Collapse live glass unconditionally to opaque `Surface 2` (preserving `Surface 3` when nested) under reduced transparency. Platforms lacking a native reduced-transparency query MUST also expose an explicit application-level toggle triggering the same opaque collapse.

## 6. Kinematics and Scroll-Coupled Motion Runtime

- **Engine 1 (Spring & Direct Manipulation):** Implement an analytical or fixed-timestep RK4 damped harmonic oscillator supporting bounded cube-root mass $m(A) = \operatorname{clamp}(0.5,\; (A/M^2)^{1/3},\; 4)$, $\omega_{\text{ref}} = (M/2)\text{ rad/s}$, $\zeta \in \{1,\; 1/\sqrt{\gamma}\}$, hyperbolic rubber-band overscroll ($D = 2M = 120\text{ u}$), and **$C^1$ velocity-preserving mid-flight interruption**. On release, inherit visible surface velocity, including the derivative of rubber-band resistance.
- **Engine 2 (Curve):** Implement hyperbolic duration $T(d) = 100 + 300 \cdot \frac{d}{d + 4M}\text{ ms}$, the Stagger Cap Law ($\Delta t_{\text{stagger}} = \min(M\text{ ms},\; 0.2 \cdot T_{\text{parent}}) \le 60\text{ ms}$, cumulative arrival $\le 400\text{ ms}$), Flash–Hogan $C^2$ minimum-jerk ($10\tau^3 - 15\tau^4 + 6\tau^5$), and cubic deceleration ($1 - (1-\tau)^3$).
- **Engine 3 (Scroll-Linked Coupling & Continuous Streams):** Observe native scroll passively (`≤ 30 ms`, no wheel hijacking) for `ScrollStage` and `ScrollTrack`, keep focused items scrolled into view, and provide hover/focus pause, WCAG 2.2.2 Pause/Resume toggle, and reduced-motion static collapse for `Marquee` ([Motion and Kinematics](../03-physics/motion-and-kinematics.md)).
- Under reduced motion, collapse spatial displacement immediately while keeping semantic completion callbacks firing.

## 7. Accessibility Tree, Focus Geometry, and Sensory Channels

- Expose semantic roles, programmatic field-label-description-error links, live-region politeness, roving focus on composite widgets, modal focus trapping, background inertness, and deterministic `Escape` focus handling (including layers that never took focus and the `Toast` rule in [Overlays and Depth](../06-patterns/overlays-and-depth.md)).
- Render instant (`0 ms`, zero-ramp) outward superellipse focus rings ($R_{\text{focus}} = R_{\text{el}} + \gamma \cdot \text{offset}$) and unified inset superellipse contours without erasing shadows or shifting layout.
- Honor all five user-preference adaptation invariants from [Universal Accessibility](../04-human/universal-accessibility.md): **Reduced Motion**, **Reduced Transparency**, **Increased Contrast**, **Forced Colors**, and **200% text/angular magnification reflow** without horizontal overflow or overlapping baselines.
- Where haptic or audio hardware exists, synchronize triggers within `≤ 30 ms` (boundary inclusive) of visual commit, throttle bursts to $\ge M = 60\text{ ms}$, and respect system mute and silence-by-default rules.

## 8. Mandatory Automated Conformance Suite

Every conforming binding MUST ship an automated verification suite enforcing five gates:

1. **Mathematical Core Gate:** Verifies closed-form identities ($\gamma$, $2^{-n}$, monotonicity of all 10 regular spacing steps across $360\text{ u} \to 1440\text{ u}$ in Editorial and Dense, APCA and WCAG 2.2 AA neutral contrast floors across all surface tiers, 2% settling `< 400 ms` for critically damped steps from rest, and position and velocity continuity on retargeting).
2. **Static Zero-Literal Gate:** Rejects raw literal spacing, arbitrary corner radii, hardcoded pixel panel widths, and arbitrary z-index values in component source trees. Control type and leading MUST also use profile tokens or resolvers. A nonzero inventory is a failure.
3. **Rendered Geometry & Concentric Gate:** Measures rendered surfaces at compact ($6M$), mid ($15M$), and wide ($24M$) widths to assert hyperbolic radii, clamped $R_{\text{outer}} - b - \gamma P$ nesting, corner clearance, zero horizontal document overflow at $6M = 360\text{ u}$, and reflow resilience up to `200%` text magnification (SC 1.4.4). On the Web, verify `320 CSS px` reflow (WCAG 2.2 SC 1.4.10) separately.
4. **Optical & Motion Compositor Gate:** Asserts frame-0 frosted readiness, $\le 1$ concurrent frosted glass pass across nested overlays, zero-shift scroll locking, non-flying initial sliding indicators, and reduced-motion, reduced-transparency, increased-contrast, and forced-colors fallbacks.
5. **Interaction & Accessibility Gate:** Verifies keyboard traversal, roving focus, `Escape` dismissal with focus preservation or restoration (including the `Toast` exception), ARIA field/invalidity wiring, and safe-triangle steering behavior.

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Web and React Binding](web-and-react.md)
- [Bibliography and Constant Ledger](bibliography.md)
