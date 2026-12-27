# Adaptation and Density

An adaptive interface avoids hardcoded device breakpoints. Instead, it responds continuously to three environmental signals: the **available space of the local container**, the **cognitive density of the user's task**, and the **active input and lighting regime**.

---

## Container-Local Cube-Root Progress

Viewport width is the wrong geometric input for an interface surface. A `360 u` inspector panel docked inside a `1440 u` desktop canvas is narrow; evaluating its typography and spacing against the outer display width inflates headings and breaks rhythm.

Monolith defines a single normalized spatial scalar $t(W) \in [0, 1]$ evaluated against the **enclosing layout container's live inline width** $W$ (falling back to the root canvas width only at top-level document boundaries), spanning from $W_{\min} = 6M = 360\text{ u}$ to $W_{\max} = 24M = 1440\text{ u}$:

$$t(W) = \operatorname{clamp}\!\left(0,\; \frac{W^{1/n} - (6M)^{1/n}}{(24M)^{1/n} - (6M)^{1/n}},\; 1\right) = \operatorname{clamp}\!\left(0,\; \frac{W^{1/3} - 360^{1/3}}{1440^{1/3} - 360^{1/3}},\; 1\right)$$

### Why Cube-Root Compression ($W^{1/3}$)

Because $W^{1/3}$ is strictly concave, its derivative $\frac{dt}{dW} \propto W^{-2/3}$ is largest at narrow widths and tapers on wide monitors:

| Container Width $W$ | Ratio to $M$ | Progress $t(W)$ | Geometric Effect |
| :---: | :---: | :---: | :--- |
| `360 u` | $6M$ | `0.0000` | Compact floor; full legibility with zero overflow |
| `480 u` | $8M$ | `0.1713` | Rapid initial relief as cramped layouts open up |
| `600 u` | $10M$ | `0.3160` | Tablet portrait / split pane rhythm |
| `720 u` | $12M$ | `0.4425` | About 44% of the way to desktop scale despite being only `33%` across linear range |
| `900 u` | $15M$ | `0.6081` | Comfortable mid-width reading and multi-column space |
| `1080 u` | $18M$ | `0.7529` | Approaches desktop hierarchy calmly |
| `1200 u` | $20M$ | `0.8407` | Gentle asymptotic taper |
| `1440 u` | $24M$ | `1.0000` | Full Editorial ceiling; wider canvases gain space through layout, not oversized type |

Inline interactive controls and transient floating overlays MUST NOT establish container-width scaling contexts on themselves; they inherit the scaling state of their enclosing layout region or lock control typography to $t = 0$ ([Typography and Reading](../02-mathematics/typography-and-reading.md)).

---

## Density Profiles: The Modular Shift Law

Interfaces serve two cognitive modes:

- **Editorial (`editorial`):** Reading, narrative comprehension, exploration, onboarding, and showcase surfaces where spatial breath, strong typographic contrast, and large generous touch targets guide attention.
- **Dense (`dense`):** Analytical workspaces, data grids, inspectors, timelines, and authoring tools where high information density, simultaneous comparison, and rapid pointer/keyboard manipulation dominate.

Conventional systems invent an entirely separate table of font sizes and spacing values for compact modes. Monolith derives **Dense directly from Editorial using zero new constants** via three exact transformations of $M$, $n$, and $\gamma$:

1. **Corner cap divided by $n$:** $M_{\text{dense}} = \dfrac{M}{n} = \dfrac{60}{3} = 20\text{ u}$.
2. **Body size shifted down by one modular step:** $B_{\text{dense}}(t) = \dfrac{B_{\text{editorial}}(t)}{\sqrt{\gamma}}$, preserving the exact $2^{-n} = 12.5\%$ fluid growth margin while remaining above the $M / 5 = 12\text{ u}$ legibility floor.
3. **Scale ratio compressed by square root:** $r_{\text{dense}}(t) = \sqrt{r_{\text{editorial}}(t)}$. This is a ratio law, not constant equality across widths. At $t = 0$, even Dense steps align with Editorial ($12.59\sqrt{\gamma} = 15.00$, Dense `+2` = Editorial `0`). At $t = 1$, $r_{\text{dense}}(1) = \sqrt{\gamma}$ shifts parity so odd Dense steps align with Editorial (Dense `+1` = Editorial `0`, Dense `+3` = Editorial `+1`, Dense `+5` = Editorial `+2`), while absolute sizes diverge at intermediate widths ($0 < t < 1$) as documented in [Typography and Reading](../02-mathematics/typography-and-reading.md).

### Closed-Form Body and Ratio Laws

Both fluid parameters are governed by closed forms in $t$ that introduce no fitted constant:

$$B(t) = B(0)\left(1 + 2^{-n} t\right), \qquad r(t) = r(0)\cdot\left[\frac{r(1)}{r(0)}\right]^{t}$$

With $B(0) = M/4 = 15.00\text{ u}$ and $r(0) = \sqrt{\gamma} \to r(1) = \gamma$ in Editorial, and $B(0) = 12.59\text{ u}$ and $r(0) = \gamma^{1/4} \to r(1) = \sqrt{\gamma}$ in Dense, these two laws produce the body-size and scale-ratio rows of the profile comparison table below, and at $W = 900\text{ u}$ ($t = 0.6081$) they generate every figure of the verified spacing tables in [Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md).

### Complete Profile Comparison

| Parameter | Editorial (`editorial`) | Dense (`dense`) | Derivation Relationship |
| :--- | :---: | :---: | :--- |
| **Corner radius cap $M_p$** | $M = 60\text{ u}$ | $M / n = 20\text{ u}$ | Divided by $n = 3$ |
| **Base body size $B(0)$** | $M / 4 = 15.00\text{ u}$ | $B_{\text{ed}}(0) / \sqrt{\gamma} = 12.59\text{ u}$ | Modular shift $-1$ step |
| **Wide body size $B(1)$** | $B(0)(1 + 2^{-n}) = 16.88\text{ u}$ | $B_{\text{ed}}(1) / \sqrt{\gamma} = 14.16\text{ u}$ | Identical $2^{-n} = 12.5\%$ growth |
| **Scale ratio $r(0) \to r(1)$** | $\sqrt{\gamma} \to \gamma$ (`1.192` $\to$ `1.420`) | $\gamma^{1/4} \to \sqrt{\gamma}$ (`1.092` $\to$ `1.192`) | Exact square-root compression |
| **Negative-step divisor $r_{\text{neg}}$** | $\sqrt{\gamma}$ (`1.192`) | $\gamma^{1/4}$ (`1.092`) | Fixed at $r(0)$ for monotonicity |
| **Legibility floor** | $M / 5 = 12.00\text{ u}$ | $M / 5 = 12.00\text{ u}$ | Invariant human acuity floor |
| **Section vertical cap** | $(M / 12) \cdot L = 5 L$ | $n \cdot L = 3 L$ | Bounded rhythm multiples |
| **Minimum card width (`cardMin`)** | $26\text{ ch}$ | $22\text{ ch}$ | Sub-measure character width |

### Scope Discipline

- **Commit each layout region to one density profile.** Mixing Editorial cards and Dense controls inside a shared concentric shell produces conflicting corner curvature and baseline misalignment.
- **Recompute locally on nested density boundaries.** When a Dense inspector panel sits inside an Editorial canvas, the Dense region MUST re-evaluate all typography, rhythm, spacing, and corner formulas locally so parent Editorial values never leak inward.
- **Never cache resolved geometry across density switches.** All corner radii, concentric insets, and spacing values MUST derive dynamically from the active profile and live container dimensions.

---

## Multi-Dimensional Environmental Adaptation

Density and container width are only two dimensions of environmental adaptation. Conforming implementations MUST respond coherently to five additional axes:

| Environmental Signal | System Response | Governing Foundation |
| :--- | :--- | :--- |
| **Viewing Distance $D$** | Scales physical size of `1 u` via foveolar angle $\theta_u = 1.25'$ | [Root Constants and Units](root-constants-and-units.md) |
| **Input Precision (Touch vs. Pointer vs. Keyboard vs. Gaze)** | When physical scale is known, enforces $L_{\text{hand}} = 9.6\text{ mm}$ floor on direct touch; reveals focus contours on keyboard; preserves steering corridors on pointer | [Pointing and Motor Control](../04-human/pointing-and-motor-control.md) |
| **Ambient Polarity & Light** | Switches surface ladder polarity, halation-compensated $\Delta L$, and overhead specular rim visibility while locking APCA contrast | [Color and Perception](../03-physics/color-and-perception.md) |
| **Motion Sensitivity** | Replaces positional translation and spring oscillation with zero-displacement cross-fades or platform-independent immediate state change (no interpolated duration; completion callbacks still fire) | [Motion and Kinematics](../03-physics/motion-and-kinematics.md) |
| **Transparency & Contrast Preferences** | Collapses refracting/frosted optical glass to opaque elevated surfaces and raises APCA floors to maximum contrast bands | [Universal Accessibility](../04-human/universal-accessibility.md) |

---

## Related

- [Root Constants and Units](root-constants-and-units.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md)
- [Composition and Grids](../02-mathematics/composition-and-grids.md)
