# Adaptation and Density

Monolith replaces fixed device breakpoints with continuous adaptation to three signals: the **inline width of the local container**, the **density profile of the task**, and the **active input, lighting, and accessibility environment**.

## Container-Local Cube-Root Progress

A surface scales from its own container width, not from the outer viewport. A `360 u` inspector docked inside a `1440 u` desktop canvas is narrow, so evaluating its typography and spacing from the full window width inflates headings and crowds its layout.

Monolith defines one normalized progress scalar $t(W) \in [0, 1]$ from the **enclosing layout container's live inline width** $W$ (falling back to the root canvas width only at top-level document boundaries), spanning $W_{\min} = 6M = 360\text{ u}$ to $W_{\max} = 24M = 1440\text{ u}$:

$$t(W) = \operatorname{clamp}\!\left(0,\; \frac{W^{1/n} - (6M)^{1/n}}{(24M)^{1/n} - (6M)^{1/n}},\; 1\right) = \operatorname{clamp}\!\left(0,\; \frac{W^{1/3} - 360^{1/3}}{1440^{1/3} - 360^{1/3}},\; 1\right)$$

### Why Cube-Root Compression ($W^{1/3}$)

Because $W^{1/3}$ is strictly concave, its slope $\frac{dt}{dW} \propto W^{-2/3}$ is steepest on narrow containers and tapers gently on wide monitors:

| Container Width $W$ | Ratio to $M$ | Progress $t(W)$ | Geometric Effect |
| :---: | :---: | :---: | :--- |
| `360 u` | $6M$ | `0.0000` | Compact floor; full legibility with zero overflow |
| `480 u` | $8M$ | `0.1713` | Rapid initial relief as narrow layouts open up |
| `600 u` | $10M$ | `0.3160` | Tablet portrait and split-pane rhythm |
| `720 u` | $12M$ | `0.4425` | Reaches `44%` of desktop scale at only `33%` of linear width |
| `900 u` | $15M$ | `0.6081` | Comfortable mid-width reading and multi-column space |
| `1080 u` | $18M$ | `0.7529` | Approaches desktop hierarchy calmly |
| `1200 u` | $20M$ | `0.8407` | Gentle asymptotic taper |
| `1440 u` | $24M$ | `1.0000` | Full Editorial ceiling; wider canvases gain columns and space, not oversized type |

### Container Scope Rules

- **Layout ownership containers** (`Region`, non-measure-constrained `Section`, `BentoGrid`, and each pane of `SplitLayout`) establish local $t(W)$ scaling contexts.
- **Prose-constrained containers** (`Prose` and measure-enabled `Section`) inherit their enclosing container's resolved type scale so a `72 ch` column does not shrink its own font size ([Composition and Grids](../02-mathematics/composition-and-grids.md)).
- **Controls and overlays:** Inline interactive controls and transient floating overlays MUST NOT establish container-width scaling contexts on themselves; they inherit their enclosing region's scaling state or lock control typography to $t = 0$ ([Typography and Reading](../02-mathematics/typography-and-reading.md)).

## Density Profiles: The Modular Shift Law

Choose between two density profiles based on the user's task:

- **Editorial (`editorial`):** Reading, narrative comprehension, onboarding, and presentation surfaces that benefit from open spacing, wider typographic contrast, and larger default touch targets.
- **Dense (`dense`):** Analytical workspaces, data grids, inspectors, timelines, and authoring tools where simultaneous comparison and rapid pointer or keyboard manipulation take priority.

Monolith derives **Dense directly from Editorial with zero new constants** through three transformations of $M$, $n$, and $\gamma$:

1. **Corner cap divided by $n$:** $M_{\text{dense}} = \dfrac{M}{n} = \dfrac{60}{3} = 20\text{ u}$.
2. **Body size shifted down one modular step:** $B_{\text{dense}}(t) = \dfrac{B_{\text{editorial}}(t)}{\sqrt{\gamma}}$, keeping the same $2^{-n} = 12.5\%$ fluid growth margin while staying above the $M / 5 = 12\text{ u}$ legibility floor.
3. **Scale ratio compressed by square root:** $r_{\text{dense}}(t) = \sqrt{r_{\text{editorial}}(t)}$. At $t = 0$, even Dense steps align with Editorial ($12.59\sqrt{\gamma} = 15.00$, so Dense `+2` equals Editorial `0`). At $t = 1$, $r_{\text{dense}}(1) = \sqrt{\gamma}$ shifts parity so odd Dense steps align with Editorial (Dense `+1` = Editorial `0`, `+3` = `+1`, `+5` = `+2`), while sizes between $0 < t < 1$ diverge continuously ([Typography and Reading](../02-mathematics/typography-and-reading.md)).

### Closed-Form Body and Ratio Laws

Both fluid parameters follow closed forms in $t$ with no fitted constants:

$$B(t) = B(0)\left(1 + 2^{-n} t\right), \qquad r(t) = r(0)\cdot\left[\frac{r(1)}{r(0)}\right]^{t}$$

Editorial starts at $B(0) = M/4 = 15.00\text{ u}$ with $r(0) = \sqrt{\gamma} \to r(1) = \gamma$; Dense starts at $B(0) = 12.59\text{ u}$ with $r(0) = \gamma^{1/4} \to r(1) = \sqrt{\gamma}$. Evaluated at $W = 900\text{ u}$ ($t = 0.6081$), these two equations generate every mid-width figure in the verified spacing tables of [Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md).

### Complete Profile Comparison

| Parameter | Editorial (`editorial`) | Dense (`dense`) | Derivation Relationship |
| :--- | :---: | :---: | :--- |
| **Corner radius cap $M_p$** | $M = 60\text{ u}$ | $M / n = 20\text{ u}$ | Divided by $n = 3$ |
| **Base body size $B(0)$** | $M / 4 = 15.00\text{ u}$ | $B_{\text{ed}}(0) / \sqrt{\gamma} = 12.59\text{ u}$ | Modular shift $-1$ step |
| **Wide body size $B(1)$** | $B(0)(1 + 2^{-n}) = 16.88\text{ u}$ | $B_{\text{ed}}(1) / \sqrt{\gamma} = 14.16\text{ u}$ | Identical $2^{-n} = 12.5\%$ growth |
| **Scale ratio $r(0) \to r(1)$** | $\sqrt{\gamma} \to \gamma$ (`1.192` $\to$ `1.420`) | $\gamma^{1/4} \to \sqrt{\gamma}$ (`1.092` $\to$ `1.192`) | Exact square-root compression |
| **Negative-step divisor $r_{\text{neg}}$** | $\sqrt{\gamma}$ (`1.192`) | $\gamma^{1/4}$ (`1.092`) | Fixed at $r(0)$ for monotonicity |
| **Legibility floor** | $M / 5 = 12.00\text{ u}$ | $M / 5 = 12.00\text{ u}$ | Invariant human acuity floor |
| **Section vertical cap** | $(M / 12) \cdot L = 5 L$ | $n \cdot L = 3 L$ *(effective `1.692 L` at regular intensity)* | Bounded rhythm multiples |
| **Minimum card width (`cardMin`)** | $26\text{ ch}$ | $22\text{ ch}$ | Sub-measure character width |

### Scope Discipline

- **Commit each region to one density profile.** Mixing Editorial cards and Dense controls inside one concentric shell produces conflicting corner curvature and misaligned baselines.
- **Recompute locally at nested density boundaries.** When a Dense inspector sits inside an Editorial canvas, the Dense subtree MUST re-evaluate typography, rhythm, spacing, and corner formulas locally so parent Editorial values never leak inward.
- **Never cache resolved geometry across density switches.** Corner radii, concentric insets, and spacing values MUST update dynamically from the active profile and live container dimensions.

## Multi-Dimensional Environmental Adaptation

Conforming implementations respond coherently to five additional environmental signals alongside container width and density:

| Environmental Signal | System Response | Governing Foundation |
| :--- | :--- | :--- |
| **Viewing Distance $D$** | Scales physical size of `1 u` via foveolar angle $\theta_u = 1.25'$ | [Root Constants and Units](root-constants-and-units.md) |
| **Input Precision (Touch, Pointer, Keyboard, Gaze)** | Enforces $L_{\text{hand}} = 9.6\text{ mm}$ on direct touch when physical scale is available; draws instant focus contours on keyboard; preserves steering corridors on pointer | [Pointing and Motor Control](../04-human/pointing-and-motor-control.md) |
| **Ambient Polarity & Light** | Switches surface ladder polarity, halation-compensated $\Delta L$, and overhead specular rim visibility while holding APCA contrast floors | [Color and Perception](../03-physics/color-and-perception.md) |
| **Motion Sensitivity** | Replaces translation and spring oscillation with zero-displacement cross-fades or immediate state changes while keeping completion callbacks active (platform callback mechanics live in Part VII) | [Motion and Kinematics](../03-physics/motion-and-kinematics.md) |
| **Transparency & Contrast Preferences** | Collapses refracting and frosted optical glass to opaque elevated surfaces and raises APCA floors to maximum contrast bands | [Universal Accessibility](../04-human/universal-accessibility.md) |

## Related

- [Root Constants and Units](root-constants-and-units.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md)
- [Composition and Grids](../02-mathematics/composition-and-grids.md)
