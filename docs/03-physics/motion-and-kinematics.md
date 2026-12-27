# Motion and Kinematics

Motion conveys **spatial continuity**. When a surface moves, opens, resizes, or responds to a gesture, kinematics shows where the object came from, how heavy it is, and where it belongs, without slowing down repeat work.

Because physical interaction and photometric state change obey different physics, Monolith defines a **Dual-Engine Kinematics Model**: an **Interruptible Spring Engine** for direct manipulation and spatial displacement, paired with a **Bounded Minimum-Jerk Engine** for non-physical photometric transitions and anchor-to-anchor slides.

---

## Engine 1: Interruptible Damped Harmonic Oscillator (Direct Spatial Motion)

Time-based easing curves break physical realism the moment a user interacts mid-motion. If a drawer is flung with initial velocity $v_0$, or caught halfway closed and pulled back open, a duration-based animation resets its timer and snaps velocity discontinuously, breaking trajectory continuity.

All gesture-driven, draggable, resizable, and interruptible spatial transitions MUST be governed by the **second-order damped harmonic oscillator**:

$$m \ddot{x}(t) + c \dot{x}(t) + k \bigl(x(t) - x_{\text{target}}\bigr) = 0$$

with natural angular frequency $\omega_0 = \sqrt{k / m}$ and damping ratio $\zeta = \dfrac{c}{2\sqrt{mk}}$.

### Velocity-Conserving Interruption ($C^1$ Momentum Continuity)

When an in-flight surface is retargeted at time $t_0$ to a new destination $x_{\text{target}}'$, the solver MUST preserve both current position $x(t_0)$ and instantaneous velocity $\dot{x}(t_0)$ as the initial state of the new trajectory. Direction reversals arc with zero velocity discontinuity; gesture releases inherit the exact pointer/finger release velocity $v_0$ directly into the settling trajectory.

### Bounded Cube-Root Inertial Mass Scaling

In physical reality, larger surfaces possess greater mass and settle with calmer authority than lightweight chips. Scaling mass linearly with 2D pixel area ($m \propto A$), however, makes full-screen sheets unbearably sluggish compared to buttons (`64×` heavier), while leaving cube-root mass completely unclamped would let full-canvas overlays (`> 100 M²`) drift past the `400 ms` Doherty flow ceiling. Monolith ties inertial mass to $n = 3$ via **bounded cube-root area scaling**:

$$m(A) = \operatorname{clamp}\!\left(\frac{1}{2},\; \left(\frac{A}{M^2}\right)^{1/n},\; 4\right) = \operatorname{clamp}\!\left(0.5,\; \left(\frac{A}{M^2}\right)^{1/3},\; 4\right)$$

Fixing reference angular frequency to $\omega_{\text{ref}} = M / 2 = 30\text{ rad/s}$ yields unit stiffness $k_{\text{ref}} = (M / 2)^2 = 900$ and unit-area critical damping $c_{\text{crit}}(M^2) = 2\sqrt{900 \cdot 1} = 60 = M$ exact. For a critically damped step from rest to a fixed target, the remaining fraction of the initial distance is $(1+q)e^{-q}$, where $q=\omega_0 t$. Solving $(1+q)e^{-q}=0.02$ gives 2% settling times of `137.51–388.93 ms` for $m \in [0.5, 4]$, below the `400 ms` Doherty ceiling (Doherty & Thadani, 1982).

### Two Canonical Damping Regimes

The overshoot figures and table below describe a step from rest. Times are rounded to the nearest millisecond.

1. **Structural Regime ($\zeta = 1.000$, Critically Damped):** Zero overshoot (`0.00%`). Used for drawers, sheets, dialogs, resizing panels, navigation islands, and layout reflows where bounce reads as instability.
2. **Tactile Regime ($\zeta = 1 / \sqrt{\gamma} \approx 0.8393$, Subtle Single Breath):** Peak overshoot of **`0.78%`**, subtle enough to read as light mechanical compliance rather than bounce. Used for direct switches, pressed controls, spring-loaded toggles, and drag-and-drop snap locks.

| Surface Class | Footprint Area $A$ | Cube-Root Mass $m(A)$ | Natural Freq $\omega_0$ | Critical Damping $c$ | $2\%$ Settle Time ($\zeta = 1$) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Compact Chip / Badge** | $0.25\, M^2$ | `0.63` | `37.80 rad/s` | `47.6` | `154 ms` |
| **Standard Button** | $1\, M^2$ | `1.00` | `30.00 rad/s` | `60.0` (`= M`) | `194 ms` |
| **Menu / Popover** | $8\, M^2$ | `2.00` | `21.21 rad/s` | `84.9` | `275 ms` |
| **Card / Inspector Panel** | $27\, M^2$ | `3.00` | `17.32 rad/s` | `103.9` | `337 ms` |
| **Large Sheet / Drawer** | $64\, M^2$ | `4.00` | `15.00 rad/s` | `120.0` | `389 ms` |

For a release or retarget with initial displacement $y_0=x_0-x_{\text{target}}$ and velocity $v_0$, the critically damped displacement is $y(t)=[y_0+(v_0+\omega_0 y_0)t]e^{-\omega_0 t}$. Inherited velocity can cause a target crossing or a longer settling time. Bindings MUST preserve that velocity rather than resetting it to meet the reference times. The `400 ms` Doherty ceiling therefore scopes to reference transitions that start from rest ($v_0 = 0$); a spring that inherits velocity from a gesture or a retarget keeps $C^1$ continuity and settles in its own time.

---

## Engine 2: Bounded Minimum-Jerk and Cubic Curves (Photometric & Anchor Motion)

Properties that carry no physical inertia (color lightness shifts, opacity scrims, focus contour switches, and deterministic anchor-to-anchor indicator slides) use closed-form curves bounded inside human temporal perception thresholds.

### Hyperbolic Distance-Based Duration Inside $[\tau_p,\; T_{\text{Doherty}}]$

Duration scales hyperbolically with travel distance $d$ (in `u`), anchored between two measured human temporal boundaries:

- **Floor $\tau_p = 100\text{ ms}$:** One human perceptual processor cycle (Card, Moran & Newell, 1983; Nielsen, 1993 instantaneous bond).
- **Asymptotic Ceiling $T_{\text{Doherty}} = 400\text{ ms}$:** The cognitive flow threshold (Doherty & Thadani, 1982). No standard UI transition MAY exceed `400 ms`.

$$T(d) = \tau_p + (T_{\text{Doherty}} - \tau_p) \cdot \frac{d}{d + 4M} = 100 + 300 \cdot \frac{d}{d + 240}\;\text{ms}$$

| Semantic Tier | Reference Distance $d$ | Resolved Duration $T(d)$ | Max Stagger ($\min(M, 0.2 T)$) | Typical Role |
| :--- | :---: | :---: | :---: | :--- |
| **`dur-micro`** | `0 u` | `100 ms` | `20 ms` | Color shifts, hover surface lift, icon rotation |
| **`dur-sm`** | $M = 60\text{ u}$ | `160 ms` | `32 ms` | Island collapse, compact height/padding transitions |
| **`dur-md`** | $4M = 240\text{ u}$ | `250 ms` | `50 ms` | Popovers, dropdowns, tooltips, sliding tab/toggle pills, accordions, toasts, drawers |
| **`dur-lg`** | $12M = 720\text{ u}$ | `325 ms` | `60 ms` *(cap = $M$)* | Full-canvas modals, command palettes, $C^2$ scrim fades |

### Two Canonical Easing Profiles

1. **Point-to-Point Minimum-Jerk Curve (`ease-c2`, Flash & Hogan, 1985):** Human arm movements between two visible targets minimize the integrated squared **jerk** (third derivative $\int_0^{t_f} (\dddot{x})^2 dt$), whose exact calculus-of-variations solution with zero endpoint velocity and zero endpoint acceleration ($C^2$ continuity) is the quintic polynomial:
   $$x(\tau) = 10\tau^3 - 15\tau^4 + 6\tau^5 \qquad (\tau \in [0, 1])$$
   Use `ease-c2` whenever a visible element travels from one on-screen anchor to another (active tab indicators, segmented pill tracks, morphing navigation surfaces). For non-spatial attenuations such as $C^2$ scrim fades, the identical quintic polynomial acts as Perlin's `smootherstep` interpolant (Perlin, 2002), suppressing second-derivative endpoint discontinuities rather than modeling limb motion.
2. **One-Way Cubic Deceleration (`ease-n3`):** Matches the cubic root exponent $n = 3$:
   $$x(\tau) = 1 - (1 - \tau)^3$$
   Elements enter immediately with full initial responsiveness and decelerate to rest with zero bounce. Use `ease-n3` for arriving/departing overlays, expanding disclosures, and hover transitions. A programmatic overlay open may take either path (`ease-n3` on a named duration, or the critical spring); a direct gesture release and any mid-flight retarget MUST use the critical spring, so the surface never restarts from zero velocity.

### Stagger Cap Law
Sequential entrance choreography across sibling items (such as stacked notifications or list reveals) MUST cap per-item delay at:

$$\Delta t_{\text{stagger}} = \min\!\bigl(M\text{ ms},\; 0.2 \cdot T_{\text{parent}}\bigr) \le 60\text{ ms}$$

and total cumulative batch stagger MUST NOT push final element arrival past $T_{\text{Doherty}} = 400\text{ ms}$.

---

## Hyperbolic Rubber-Band Overscroll Physics

When a user drags a bounded surface (drawer, carousel, scrollable sheet) beyond its resting limit by raw gesture displacement $x$, resistance increases via a hyperbolic asymptote with characteristic reach $D = 2M = 120\text{ u}$:

$$\operatorname{offset}(x) = \operatorname{sign}(x) \cdot \frac{D \cdot |x|}{|x| + D} = \operatorname{sign}(x) \cdot \frac{120\, |x|}{|x| + 120}$$

- Near the boundary ($|x| \ll D$), $\operatorname{offset}(x) \approx x$: direct 1:1 physical coupling (`≤ 30 ms` tracking latency, Pöppel, 1997).
- Under extended pull ($|x| \gg D$), displacement asymptotes gently toward $2M = 120\text{ u}$, communicating boundary tension physically without exposing void gaps.
- During active dragging, settling springs/transitions MUST suspend completely so the surface tracks the pointer with zero lag; on release, the release velocity feeds directly into Engine 1 (Spring) to settle or dismiss.

---

## Engine 3: Direct Scroll-Linked Spatial Coupling

Editorial stories and horizontal step sequences MAY couple scroll position directly to pinned spatial progression (`ScrollStage`, `ScrollTrack`) under four invariants:

1. **Native scroll ownership (no wheel hijacking):** Scroll-linked components MUST NEVER suppress native wheel or touch scroll events. Progress $p \in [0, 1]$ is observed passively from native scroll geometry inside a pinned sticky runway and coupled within `≤ 30 ms`.
2. **Geometry-derived runway sizing:** Horizontal scroll tracks (`ScrollTrack`) derive runway height directly from measured horizontal overflow (track width minus viewport width plus viewport height) rather than guessed fixed pixel heights.
3. **Keyboard focus-to-scroll parity:** Focusing any interactive card or step inside a `ScrollTrack` MUST scroll the runway so the focused item sits visibly inside the viewport; keyboard navigation is never trapped off-screen.
4. **Reduced-motion collapse and WCAG 2.2.2 motion controls:** Under the user's reduced-motion preference, `ScrollStage` collapses its pinned runway into normal vertical flow and `ScrollTrack` collapses into a standard horizontally scrollable strip with spatial transforms disabled. Continuous streams (`Marquee`) MUST pause on hover/focus, expose an accessible Pause/Resume toggle (WCAG 2.2.2), and collapse duplicated tracks into static scrollable flow under reduced motion.

---

## Motion Hygiene and Accessibility Invariants

1. **First-paint discipline:** Sliding indicators (tabs, segmented controls) MUST resolve their initial active anchor geometry before enabling motion so pills never fly across the screen from the origin `(0, 0)` on mount.
2. **Zero-ramp focus:** Keyboard focus indicators MUST appear instantaneously (`0 ms`) rather than fading in, ensuring rapid Tab navigation never leaves focus trailing behind the user ([States and Affordances](../05-communication/states-and-affordances.md)).
3. **Reduced-motion compliance:** When reduced motion is active, all positional translations, zoom scales, spring oscillations, and rubber-band deflections MUST be suppressed immediately from frame 0 (no active translation or scale transform), never snapping after a collapsed delay or offset; state changes settle via instantaneous state change (no interpolated duration on any platform) or gentle zero-displacement opacity fades. Completion callbacks MUST still fire, but the duration token that preserves them is a binding concern: the Web realization is specified in [Web and React Binding](../07-bindings/web-and-react.md).

---

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Light, Materials, and Elevation](light-materials-and-elevation.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [Sound and Haptics](../05-communication/sound-and-haptics.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
