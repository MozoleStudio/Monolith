# Monolith Human Interface Guidelines

Monolith is a technology-independent human interface specification grounded in mathematics, classical physics, and human psychophysics. It derives geometry, optics, kinematics, cognition, and interaction rules from a small set of explicit first principles, keeping every number traceable to its source.

Specify what a value means before selecting it. A mathematical identity, a physical model, a human constraint, and a design convention require different kinds of evidence; a convenient fraction is never proof of a biological limit.

## The Three Axes

The specification distributes authority across three disciplines, each governing only what it can explain.

| Axis | Domain of Authority | Governs |
| :--- | :--- | :--- |
| **Mathematics** | Form, continuity, and proportion | Cubic superellipse geometry, concentric nesting, modular typographic ladders, rhythmic spacing, and intrinsic composition |
| **Physics** | Materiality, optics, and kinematics | Perceptual light and color, single-source area-light shadows, dielectric refraction, Fresnel specular rims, interruptible spring dynamics, and minimum-jerk motion |
| **Human** | Biological, cognitive, and communicative limits | Visual acuity and visual angle, reading physiology, pointing and steering motor control, working memory and decision entropy, temporal latency bands, accessibility, and sensory feedback |

Two root parameters anchor these three axes:

- **$M = 60\text{ u}$ (Base Measure):** A highly composite number divisible without remainder by `1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30, 60`, anchored optically to the $1.25^\circ$ angular diameter of the human rod-free foveola (Curcio et al., 1990). One dimensionless Monolith unit (`1 u`) subtends $1.25$ arcminutes of visual angle and projects directly to physical dimensions at any viewing distance.
- **$n = 3$ (Cubic Exponent and Cube-Root Duality):** The smallest integer exponent that achieves $G^2$ curvature continuity between straight edges and corners, the exponent governing perceived brightness in human vision (Stevens, 1957; Ottosson, 2020), the third-derivative jerk minimized by human limb trajectories (Flash & Hogan, 1985), and the cube-root model for interface mass.

## Constant Provenance Discipline

Every normative constant in Parts I–VI belongs to one or more of five provenance classes and is recorded in the [Constant Provenance Ledger](07-bindings/bibliography.md):

1. **Class I — Mathematical Axioms and Theorems:** Derived algebraically or geometrically from $M = 60$ and $n = 3$, such as $\gamma \approx 1.41975$, binary depth $2^{-n} = 1/8$, and corner clearance $1 - 2^{-1/n}$.
2. **Class II — Physical and Optical Laws:** Grounded in classical mechanics and optics, including optical glass refractive index $n_{\text{glass}} = 1.50$, Fresnel normal reflectance $F_0 = 0.04$, overhead geometric shadow projection $y_{\text{key}} = z \tan\theta_L$, and damped harmonic oscillator kinematics.
3. **Class III — Measured Human Limits:** Peer-reviewed biological, psychophysical, and ergonomic thresholds, including the $1.25^\circ$ foveola, $0.2^\circ$ critical print size, $9.6\text{ mm}$ direct-touch floor, $100\text{ ms}$ perceptual cycle, $400\text{ ms}$ cognitive flow ceiling, $4 \pm 1$ working memory chunks, and perceptual contrast floors.
4. **Class IV — Bounded Aesthetic Seeds:** Configurable hue, voice, typeface, or motif choices operating within all binding constraints.
5. **Class V — Normative Design Conventions:** Explicit profile decisions that define Monolith, such as intensity multipliers and stacking order. A binding MUST implement them even where another choice would be mathematically valid.

The ledger covers normative constants from Parts I–VI. Platform-specific adapter parameters for the Web binding (such as the CSS `1.585` superellipse exponent approximating $k = \log_2(3)$, the `96×96` meniscus displacement map, backdrop blur radii, frosted fill alphas, overlay settle distances, and the `44 px` coarse-pointer touch proxy) are listed in full in [Web and React Binding](07-bindings/web-and-react.md).

## Architecture and Reading Map

The specification forms a seven-part dependency chain. Parts I through VI remain independent of any rendering engine, UI toolkit, markup language, or operating system. Pattern names used in those chapters (such as `ScrollStage`, `Dialog`, or `DataTable`) name conceptual roles; concrete APIs and platform realizations live in Part VII.

### Part I: Axioms
First principles that establish the coordinate system, units, and adaptive regimes of the specification.

- [The Three Axes](01-axioms/the-three-axes.md): Boundaries between Mathematics, Physics, and Human limits; the Five-Class Provenance Rule.
- [Root Constants and Units](01-axioms/root-constants-and-units.md): $M = 60$, $n = 3$, derived constants, foveolar angular projection, and the Dual Scaling Theorem across viewing distances.
- [Adaptation and Density](01-axioms/adaptation-and-density.md): Container-local cube-root progress $t(W)$, Editorial and Dense profiles as a zero-constant modular shift, and environmental adaptation.

### Part II: Mathematics
Structural geometry, reading optics, rhythmic intervals, and spatial ownership.

- [Geometry and Continuity](02-mathematics/geometry-and-continuity.md): Cubic superellipse $G^2$ proof, hyperbolic corner radius, exact $45^\circ$ concentric nesting ($\gamma$), corner clearance, two-layer corner-derived padding, and the Dense multi-control cramping guard.
- [Typography and Reading](02-mathematics/typography-and-reading.md): Fluent angular reading range, saccade and crowding physiology, zero-constant inverse line-height and tracking, modular ladder, and negative-step stability.
- [Rhythm and Spacing](02-mathematics/rhythm-and-spacing.md): The four anchors, binary cube-depth micro intervals, ten strictly monotone spacing steps, ergonomic control heights, and section caps.
- [Composition and Grids](02-mathematics/composition-and-grids.md): Gestalt common-region grouping, four perceptual containment levels, container ownership, intrinsic columns, weight-driven grids, and $\gamma : 1$ asymmetric splits.
- [Iconography and Symbols](02-mathematics/iconography-and-symbols.md): Harmonic $M = 60$ icon grids, stroke-to-type optical parity, equal-area keylines, centroid alignment, cubic curvature harmony, and RTL mirroring rules.

### Part III: Physics
Light, perceptual color, physical materials, elevation, and dual-engine kinematics.

- [Color and Perception](03-physics/color-and-perception.md): Stevens cube-root lightness, OKLCH surface ladders, positive polarity and halation optics, APCA contrast locks, gamut-bounded brand synthesis, and chromatic equity.
- [Light, Materials, and Elevation](03-physics/light-materials-and-elevation.md): Overhead area-light geometry, octave elevation series with hyperbolic shadow opacity, Snell refraction, Schlick Fresnel specular rims, cubic meniscus glass, and single-pass optical discipline.
- [Motion and Kinematics](03-physics/motion-and-kinematics.md): Interruptible damped harmonic springs with bounded cube-root mass scaling, Flash–Hogan $C^2$ minimum-jerk trajectories, hyperbolic durations bounded by $[\tau_p, T_{\text{Doherty}}]$, rubber-band resistance, and scroll-linked spatial coupling (`ScrollStage`, `ScrollTrack`, `Marquee`).

### Part IV: Human
Motor biomechanics, cognitive limits, temporal perception, and universal accessibility.

- [Pointing and Motor Control](04-human/pointing-and-motor-control.md): Fitts's Law (Shannon formulation), Accot–Zhai Steering Law, finger and thumb biomechanics, and cross-modality input contracts.
- [Cognition and Attention](04-human/cognition-and-attention.md): Hick–Hyman choice entropy, Cowan working memory limits, Weber–Fechner perceptual steps, visual attention budgets, and spatial memory.
- [Time and Feedback](04-human/time-and-feedback.md): Unified human temporal windows from $30\text{ ms}$ to $> 10\text{ s}$ and the latency-to-affordance feedback matrix.
- [Universal Accessibility](04-human/universal-accessibility.md): Perceptual contrast guarantees, superellipse focus geometries, roving focus topology, semantic structure, and user-preference fallbacks.
- [Trust, Privacy, and Human Agency](04-human/trust-privacy-and-agency.md): Contextual permissions, Amershi human-AI interaction stages, proportional autonomy, inspectable provenance, and anti-deception ethics.

### Part V: Communication
Interactive state machines, interface writing, interruption policy, cross-modal sensory channels, and spatial continuity.

- [States and Affordances](05-communication/states-and-affordances.md): Canonical interactive state machine, perceptual lightness shifts, zero-ramp focus transitions, and honest signifiers.
- [Messaging and Interruption](05-communication/messaging-and-interruption.md): Interruption severity spectrum, error anatomy, reversibility over confirmation, and concise interface writing.
- [Sound and Haptics](05-communication/sound-and-haptics.md): Cross-modal acoustic and tactile alignment with cubic kinematics, Weber-scaled intensity classes, and silence-by-default restraint.
- [Internationalization and Continuity](05-communication/internationalization-and-continuity.md): Translation expansion resilience, logical LTR/RTL mirroring, locale formatting, and multi-window spatial continuity.

### Part VI: Patterns
Recurring interface structures derived by composing Parts I through V.

- [Navigation and Orientation](06-patterns/navigation-and-orientation.md): Wayfinding landmarks, persistent and morphing navigation chrome, hierarchical breadth and depth limits, and spatial stacking separation.
- [Overlays and Depth](06-patterns/overlays-and-depth.md): Modality spectrum, geometric context isolation across elevated layers, focus containment and return, and zero-shift scroll locking.
- [Input and Forms](06-patterns/input-and-forms.md): Field semantics, validation timing, composite inputs, multi-row pickers across densities, and viewport-independent control typography.
- [Data, Media, and Content](06-patterns/data-media-and-content.md): Tabular alignment, high-density tables and hierarchies, corner-safe scrollbars and code surfaces, media framing, and five-state content lifecycles.
- [Direct Manipulation and Gestures](06-patterns/direct-manipulation-and-gestures.md): Physical drag-and-drop lifecycle, focal-point pinch-to-zoom, marquee selection, directional swipe thresholds, and full keyboard/pointer parity.
- [Data Visualization](06-patterns/data-visualization.md): Cleveland–McGill perceptual encoding hierarchy, Tufte data-ink discipline and small multiples, Shneiderman exploration flow, OKLCH iso-luminant palettes, and accessible chart parity.

### Part VII: Bindings and Proof
Platform translation protocols, concrete engineering adapters, and the primary scientific record.

- [Binding Contract](07-bindings/binding-contract.md): Conformance protocol for implementing Monolith across Web, mobile, desktop, GPU, and spatial engines.
- [Web and React Binding](07-bindings/web-and-react.md): Realization of Monolith on Web standards, CSS, React, and Tailwind CSS v4, including compositor rules and automated geometry verification.
- [Bibliography and Constant Ledger](07-bindings/bibliography.md): References, master equation sheet, and five-class constant provenance ledger.

## Normative Conventions

Requirement keywords follow standard engineering semantics:

- **MUST / MUST NOT:** Required for conformance, including explicit design conventions.
- **SHOULD / SHOULD NOT:** Strong default derived from first principles; override only for documented structural necessity.
- **MAY:** Optional choice that remains subject to all applicable constraints once selected.
- **Dimensionless Unit `u`:** Spatial dimensions in Parts I–VI use Monolith units (`u`), character advances (`ch`), or physical millimeters (`mm`) when governed directly by human anatomy. Binding `u` to device coordinates happens exclusively in Part VII.

### Authority and Precision

The defining chapter owns each rule. Tables, summaries, the bibliography, and platform bindings MUST agree with it; any disagreement blocks certification. A binding may substitute a documented proxy only for a physical input it cannot measure, and a proxy never establishes proof of the physical result. Numerical laws, bounds, and state tables are normative unless marked approximate, illustrative, or optional.

Evaluate formulas and branch conditions at full precision. Apply a ceiling, floor, or rounding operation only where specified, once at the indicated stage. A rounded table value represents an interval of half a unit in its last printed decimal place unless the chapter states another tolerance; never feed a rounded table cell into a downstream calculation. Strict inequalities exclude equality. Timing thresholds measure elapsed time since the named event with no rounding across boundaries. Display or sampling uncertainty must be reported separately, not folded into the permissible limit.
