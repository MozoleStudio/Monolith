# Motion and Kinematics

Motion clarifies **spatial continuity**: where an object came from, how heavy it is, and where it belongs, without slowing down repeat work.

Because physical gestures and photometric state changes obey different mechanics, Monolith uses a **Dual-Engine Kinematics Model**:

- **Engine 1 (Interruptible Springs):** Use for direct manipulation, draggable or resizable surfaces, gesture releases, and any spatial motion a user can interrupt mid-flight.
- **Engine 2 (Bounded Timed Curves):** Use for non-physical photometric shifts (color, opacity, scrims) and known-endpoint state transitions without release velocity (tab pills, disclosures, drag-preview sibling parting, toggled sidebar widths).

## Engine 1: Interruptible Damped Harmonic Oscillator (Direct Spatial Motion)

Duration-based animations break physical continuity whenever a user catches or flings a moving surface, because resetting a timer snaps velocity discontinuously. Every gesture-driven, draggable, resizable, and interruptible spatial transition MUST run on the **second-order damped harmonic oscillator**:

$$m \ddot{x}(t) + c \dot{x}(t) + k \bigl(x(t) - x_{\text{target}}\bigr) = 0$$

with natural angular frequency $\omega_0 = \sqrt{k / m}$ and damping ratio $\zeta = \dfrac{c}{2\sqrt{mk}}$.

### Velocity-Conserving Interruption ($C^1$ Momentum Continuity)

When an in-flight surface retargets at time $t_0$ to a new destination $x_{\text{target}}'$, the solver MUST preserve both current position $x(t_0)$ and instantaneous velocity $\dot{x}(t_0)$. On gesture release, $v_0$ is the visible surface's velocity: equal to pointer velocity during 1:1 tracking, or scaled by the rubber-band derivative below when released from overscroll.

### Bounded Cube-Root Inertial Mass Scaling

Larger surfaces should feel calmer and heavier than compact chips without dragging sluggishly past the `400 ms` Doherty ceiling. Scaling mass linearly with area ($m \propto A$) makes a `64 M²` sheet `64×` heavier and `8×` slower to settle (`~1.55 s` vs. `194 ms`), while unclamped cube-root mass lets full-canvas overlays (`> 100 M²`) drift past `400 ms`. Monolith therefore bounds cube-root mass to $[0.5, 4]$:

$$m(A) = \operatorname{clamp}\!\left(\frac{1}{2},\; \left(\frac{A}{M^2}\right)^{1/n},\; 4\right) = \operatorname{clamp}\!\left(0.5,\; \left(\frac{A}{M^2}\right)^{1/3},\; 4\right)$$

Setting reference angular frequency to $\omega_{\text{ref}} = (M / 2)\text{ rad/s} = 30\text{ rad/s}$ yields unit-mass stiffness $k_{\text{ref}} = 900\text{ s}^{-2}$ and unit-area critical damping $c_{\text{crit}}(M^2) = 2\sqrt{900 \cdot 1} = 60\text{ s}^{-1}$ (matching $M$ numerically). For a critically damped step from rest, remaining distance is $(1 + q)e^{-q}$ with $q = \omega_0 t$; solving $(1 + q)e^{-q} = 0.02$ places 2% settle times across `137.51–388.93 ms` for $m \in [0.5, 4]$, keeping every surface class inside the `400 ms` Doherty ceiling (Doherty & Thadani, 1982).

### Two Canonical Damping Regimes

Overshoot figures and settle times below apply to a step starting from rest, rounded to the nearest millisecond:

1. **Structural Regime ($\zeta = 1.000$, Critically Damped):** Zero overshoot (`0.00%`). Use for gesture-driven, velocity-inheriting, or interruptible structural motions (drawers, sheets, drag commits, interactive panel drags) where bounce reads as instability. State-driven layout transitions with known endpoints and no release velocity (drag-preview sibling parting, disclosures, toggled sidebar rail widths) use **Engine 2** (`ease-c2` or named duration tiers).
2. **Tactile Regime ($\zeta = 1 / \sqrt{\gamma} \approx 0.8393$, Subtle Single Breath):** Peak overshoot of **`0.78%`**, reading as light mechanical compliance with no visible bounce. Use for direct switches, pressed controls, and spring-loaded toggles. Drag-and-drop commits use the Structural Regime ($\zeta = 1$, [Direct Manipulation and Gestures](../06-patterns/direct-manipulation-and-gestures.md)).

| Surface Class | Footprint Area $A$ | Cube-Root Mass $m(A)$ | Natural Freq $\omega_0$ | Critical Damping $c$ | $2\%$ Settle Time ($\zeta = 1$) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Compact Chip / Badge** | $0.25\, M^2$ | `0.63` | `37.80 rad/s` | `47.6` | `154 ms` |
| **Standard Button** | $1\, M^2$ | `1.00` | `30.00 rad/s` | `60.0` (`= M`) | `194 ms` |
| **Menu / Popover** | $8\, M^2$ | `2.00` | `21.21 rad/s` | `84.9` | `275 ms` |
| **Card / Inspector Panel** | $27\, M^2$ | `3.00` | `17.32 rad/s` | `103.9` | `337 ms` |
| **Large Sheet / Drawer** | $64\, M^2$ | `4.00` | `15.00 rad/s` | `120.0` | `389 ms` |

When a release or retarget starts with displacement $y_0 = x_0 - x_{\text{target}}$ and velocity $v_0$, critically damped motion follows $y(t) = [y_0 + (v_0 + \omega_0 y_0)t]e^{-\omega_0 t}$. Inherited velocity can cross the target or lengthen settling. Bindings MUST preserve that velocity and never zero it out to force a shorter settle time; the `400 ms` Doherty ceiling scopes to transitions starting from rest ($v_0 = 0$).

## Engine 2: Bounded Minimum-Jerk and Cubic Curves (Photometric & Anchor Motion)

Color lightness shifts, opacity scrims, pointer-highlight fades, and deterministic anchor-to-anchor slides carry no physical inertia and use closed-form curves bounded within human temporal thresholds. Keyboard focus contours stay instantaneous (`0 ms`, zero-ramp).

### Hyperbolic Distance-Based Duration Inside $[\tau_p,\; T_{\text{Doherty}}]$

Transition duration scales hyperbolically with travel distance $d$ (in `u`), bounded between two human temporal thresholds:

- **Floor $\tau_p = 100\text{ ms}$:** One perceptual processor cycle (Card, Moran & Newell, 1983; Nielsen, 1993).
- **Asymptotic Ceiling $T_{\text{Doherty}} = 400\text{ ms}$:** Cognitive flow ceiling (Doherty & Thadani, 1982). No standard UI transition MAY exceed `400 ms`.

$$T(d) = \tau_p + (T_{\text{Doherty}} - \tau_p) \cdot \frac{d}{d + 4M} = 100 + 300 \cdot \frac{d}{d + 240}\;\text{ms}$$

| Semantic Tier | Reference Distance $d$ | Resolved Duration $T(d)$ | Max Stagger ($\min(M, 0.2 T)$) | Typical Role |
| :--- | :---: | :---: | :---: | :--- |
| **`dur-micro`** | `0 u` | `100 ms` | `20 ms` | Color shifts, hover surface lift, icon rotation |
| **`dur-sm`** | $M = 60\text{ u}$ | `160 ms` | `32 ms` | Island collapse, compact height/padding transitions |
| **`dur-md`** | $4M = 240\text{ u}$ | `250 ms` | `50 ms` | Popovers, dropdowns, tooltips, sliding tab/toggle pills, accordions, toasts, drawers |
| **`dur-lg`** | $12M = 720\text{ u}$ | `325 ms` | `60 ms` *(cap = $M$)* | Blocking modals (`Dialog`, `AlertDialog`, `CommandPalette`), full-canvas modals, $C^2$ scrim fades |

Named tiers govern timed curves. A binding MAY evaluate $T(d)$ directly for a measured slide unless a pattern assigns a fixed tier (such as `dur-md` for anchored popups and `dur-lg` for blocking modals). Springs settle under Engine 1 with no fixed-duration cutoff.

### Two Canonical Easing Profiles

1. **Point-to-Point Minimum-Jerk Curve (`ease-c2`, Flash & Hogan, 1985):** Human arm motion between visible targets minimizes squared **jerk** ($\int_0^{t_f} (\dddot{x})^2 dt$), giving the $C^2$ quintic polynomial with zero endpoint velocity and zero endpoint acceleration:
   $$x(\tau) = 10\tau^3 - 15\tau^4 + 6\tau^5 \qquad (\tau \in [0, 1])$$
   Use `ease-c2` whenever a visible indicator travels from one on-screen anchor to another (tab indicators, segmented pill tracks, morphing navigation bars, drag-preview parting). For non-spatial fades such as $C^2$ scrims, the identical polynomial acts as Perlin's `smootherstep` interpolant (Perlin, 2002) to eliminate endpoint discontinuities.
2. **One-Way Cubic Deceleration (`ease-n3`):** Matches root exponent $n = 3$:
   $$x(\tau) = 1 - (1 - \tau)^3$$
   Elements start immediately at peak velocity and decelerate cleanly with zero bounce. Use `ease-n3` for arriving or departing overlays, expanding disclosures, and hover transitions. Programmatic overlay opens may use either `ease-n3` on a named tier or the critical spring; direct gesture releases and mid-flight retargets MUST use the critical spring.

### Stagger Cap Law
Sequential reveals across sibling items (stacked toasts or list entrances) MUST cap per-item delay at:

$$\Delta t_{\text{stagger}} = \min\!\bigl(M\text{ ms},\; 0.2 \cdot T_{\text{parent}}\bigr) \le 60\text{ ms}$$

In addition, total cumulative batch stagger MUST NOT push the final element's arrival past $T_{\text{Doherty}} = 400\text{ ms}$.

## Hyperbolic Rubber-Band Overscroll Physics

Dragging a bounded surface (drawer, carousel, scrollable sheet) beyond its stop by raw displacement $x$ meets smooth asymptotic resistance with reach $D = 2M = 120\text{ u}$:

$$\operatorname{offset}(x) = \operatorname{sign}(x) \cdot \frac{D \cdot |x|}{|x| + D} = \operatorname{sign}(x) \cdot \frac{120\, |x|}{|x| + 120}$$

- Near the stop ($|x| \ll D$), $\operatorname{offset}(x) \approx x$ for direct 1:1 coupling (`≤ 30 ms` tracking latency, Pöppel, 1997).
- Under deeper pull ($|x| \gg D$), displacement approaches $2M = 120\text{ u}$ asymptotically without exposing blank voids.
- Suspend settling springs during active contact. On release, hand the current offset and visible surface velocity to Engine 1: for raw overscroll $x$ and velocity $\dot{x}$, $v_0 = \left(D / (D + |x|)\right)^2 \dot{x}$ (`1×` at the boundary, `1/4×` at $|x| = D$). Velocities sampled directly from the displayed offset already include this scaling.

## Engine 3: Direct Scroll-Linked Spatial Coupling

Editorial stories and horizontal step tracks MAY bind scroll position directly to pinned spatial progression (`ScrollStage`, `ScrollTrack`) under four rules:

1. **Native scroll ownership:** Never intercept or suppress native wheel or touch scroll events. Observe progress $p \in [0, 1]$ passively from native scroll geometry inside a sticky runway within `≤ 30 ms`.
2. **Geometry-derived runway sizing:** `ScrollTrack` derives its vertical runway height from measured horizontal overflow (track width minus viewport width plus viewport height) instead of fixed pixel guesses.
3. **Keyboard focus-to-scroll parity:** Focusing any interactive card inside a `ScrollTrack` MUST scroll the runway so the focused item is visible; keyboard focus is never stranded off-screen.
4. **Reduced-motion collapse and WCAG 2.2.2 controls:** Under reduced motion, `ScrollStage` collapses to normal vertical flow and `ScrollTrack` collapses to a standard horizontal scroll strip with spatial transforms disabled. Continuous streams (`Marquee`, permitted only for live data streams or explicit editorial showcases per [Cognition and Attention](../04-human/cognition-and-attention.md)) MUST pause on hover and focus, expose an accessible Pause/Resume toggle (WCAG 2.2.2), and collapse duplicated tracks into static scrollable flow under reduced motion.

## Motion Hygiene and Accessibility Invariants

1. **First-paint discipline:** Sliding indicators (tabs, segmented controls) MUST measure their initial active anchor before enabling motion so pills never fly across the screen from `(0, 0)` on mount.
2. **Zero-ramp focus:** Keyboard focus contours MUST commit instantaneously (`0 ms`) so rapid `Tab` navigation never leaves the visual ring trailing behind the active element ([States and Affordances](../05-communication/states-and-affordances.md)).
3. **Reduced-motion compliance:** When reduced motion is active, suppress all positional translation, scale zoom, spring oscillation, and rubber-band deflection from frame 0 with no delayed snap. State changes resolve with no visible interpolated motion or via gentle zero-displacement opacity fades while keeping completion callbacks active. Bindings that require a sub-frame callback-preservation duration document that adapter parameter in Part VII ([Binding Contract](../07-bindings/binding-contract.md), [Web and React Binding](../07-bindings/web-and-react.md)).

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Light, Materials, and Elevation](light-materials-and-elevation.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [Sound and Haptics](../05-communication/sound-and-haptics.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
