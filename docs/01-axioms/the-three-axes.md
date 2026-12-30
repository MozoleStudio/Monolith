# The Three Axes

Interface guidelines fail when they accumulate per-component preferences without shared rules, or when they force unrelated decisions through a single metaphor, such as treating typography as physics or page margins as geometric laws.

Monolith partitions every interface decision across **three axes**, granting each authority only where its laws hold.

## Axis Partitioning

### 1. Mathematics: Form, Continuity, and Proportion
Mathematics governs structural integrity inside the interface: how curves join straight edges without visual notches, how nested shapes stay optically parallel, how type scales across container widths while staying monotonic, and how spatial intervals divide without fractional rounding drift.

Mathematics does not determine finger size, reaction time, or intraocular light scatter. Deriving biological limits from pure algebra produces interfaces that clash with human anatomy and vision.

### 2. Physics: Materiality, Optics, and Kinematics
Physics governs what human perception expects to obey natural laws: how an overhead area light casts contact and penumbra shadows, how curved glass bends background detail at its rim and reflects grazing light, and how objects with mass respond to impulses, friction, momentum, and mid-flight interruption.

Physics has no authority where no conservation law applies. A margin between two paragraphs is not a conserved mechanical quantity; no physical law forbids a `13 u` gap. Layout rhythm belongs to mathematics and human perception.

### 3. Human: Biological, Cognitive, and Communicative Limits
Human psychophysics, vision science, biomechanics, and cognitive psychology supply the boundary conditions that anchor mathematics and physics:

- **Visual limits:** Foveolar angular resolution, critical print size, saccadic return-sweep clearance, lateral letter crowding, polarity-dependent contrast perception, and halation.
- **Motor limits:** Fingertip contact geometry, ballistic pointing accuracy (Fitts's Law), constrained trajectory steering (Accot–Zhai Steering Law), and tremor tolerance.
- **Cognitive limits:** Working memory chunk capacity, logarithmic decision time under choice entropy (Hick–Hyman Law), proportional step discrimination (Weber–Fechner Law), and spatial memory stability.
- **Temporal limits:** Event-ordering resolution, perceptual cycle duration, cognitive flow ceilings, and the subjective present window.
- **Communicative ethics:** Honest affordances, proportional interruption, reversible actions, and universal accessibility across sensory and motor abilities.

## Domain Authority Matrix

Each foundation declares which axes govern it and which are excluded.

| Interface Domain | Mathematics | Physics | Human | Why This Partition Holds |
| :--- | :---: | :---: | :---: | :--- |
| **Root Units & Scaling** | Primary | None | Primary | Highly composite divisibility (`60`) anchored to foveolar visual angle (`1.25°`) and hand anatomy (`9.6 mm`) |
| **Corner & Nesting Geometry** | Primary | None | Secondary | $G^2$ superellipse continuity and $\gamma$ nesting remove curvature notches detected by retinal edge filters |
| **Typography & Reading** | Primary | None | Primary | Modular ladder and zero-constant leading/tracking bound by angular print size, saccades, and crowding |
| **Rhythm & Composition** | Primary | Excluded | Primary | Integer ratios and monotone containment levels bounded by working memory, Gestalt grouping, and reading measure |
| **Color & Polarity** | Secondary | Primary | Primary | Cube-root cone compression, OKLCH uniformity, APCA polarity contrast, and halation optics |
| **Light, Materials & Elevation** | Secondary | Primary | Secondary | Overhead area-light optics, opacity falloff, Snell refraction, Fresnel rims, and reduced-transparency fallbacks |
| **Motion & Kinematics** | Secondary | Primary | Primary | Harmonic oscillator inertia and minimum-jerk trajectories bounded by perceptual cycle and cognitive flow ceiling |
| **Pointing, Cognition & Time** | Secondary | None | Primary | Fitts, Steering, Hick–Hyman, Cowan, Pöppel, Card–Moran–Newell, and Doherty equations |
| **Iconography & Symbols** | Primary | None | Secondary | Harmonic `M = 60` frames, stroke-to-type parity, equal-area keylines, and centroid alignment |
| **States, Messaging & Sensory** | Secondary | Secondary | Primary | Perceptual $\Delta L$ state separation, interruption ethics, and kinematically aligned tactile/acoustic envelopes |
| **Trust, Privacy & Agency** | None | None | Primary | Contextual permissions, Amershi human-AI stages, reversibility, and anti-deception boundaries |
| **Internationalization & Continuity** | Secondary | None | Primary | Logical LTR/RTL mirroring, translation expansion, locale formats, and multi-window reflow |
| **Data Visualization** | Secondary | None | Primary | Cleveland–McGill encoding hierarchy, Tufte data-ink ratio, OKLCH iso-luminance, and CVD safety |

## The Five-Class Provenance Rule

To keep arbitrary constants out of the specification, every normative numerical constant in Parts I–VI MUST carry an explicit provenance classification recorded in the [Constant Provenance Ledger](../07-bindings/bibliography.md):

| Class | Name | Definition | Mutability |
| :---: | :--- | :--- | :--- |
| **I** | **Mathematical Axiom or Theorem** | Either one of the two root constants ($M = 60$, $n = 3$) or an exact closed-form consequence ($\gamma$, $2^{-n}$, $1 - 2^{-1/n}$, modular powers) | Normative across all implementations |
| **II** | **Physical or Optical Law** | A standard physical constant or governing differential/optical equation ($n_{\text{glass}} = 1.50$, $F_0 = 0.04$, damped harmonic oscillator, area-light geometry) | Normative across all implementations |
| **III** | **Measured Human Limit** | A peer-reviewed empirical boundary, ergonomics study, or international standard from vision science, biomechanics, or cognitive psychology | Normative floor or ceiling; never weakened where physical scale is measurable (platforms without physical scale declare a documented proxy in the [Binding Contract](../07-bindings/binding-contract.md)) |
| **IV** | **Bounded Aesthetic Seed** | A deliberate sensory identity parameter, such as base neutral hue angle or product brand accent hue | Configurable within all binding constraints |
| **V** | **Normative Design Convention** | A deliberate profile choice, such as intensity multipliers, distinct from a theorem or empirical measurement | Required across bindings; cannot weaken Classes I–III |

### Rejection Criterion

Any candidate parameter that does not fit Class I, II, III, IV, or V MUST NOT enter the specification:

1. **No curve-fitted coefficients without derivation.** Formulas tuned to look pleasant at two screen widths, such as ad-hoc linear regressions for line-height or spacing, MUST be replaced by a closed-form expression of Class I–III quantities.
2. **No undocumented platform-siloed magic tables.** Separate point tables for phones, desktops, and headsets are forbidden; one distance-and-anatomy law generates all of them. A Part VII binding MAY map `1 u` to a platform logical unit only as a documented proxy declaring its angular deviation, touch-floor shortfall, and physical re-projection path ([Binding Contract](../07-bindings/binding-contract.md)).
3. **No unverified numerology.** Measured biological thresholds, such as thumb pad width or cognitive flow time, MUST be cited as Class III human measurements and never disguised as algebraic coincidences of `60` or `3`.

## Derivation Hierarchy

Authority flows downward. Higher layers never reach downward to borrow rules from components or platform renderers:

1. **Axioms (`01-axioms/`)** establish units, constants, and adaptation laws.
2. **Foundations (`02-mathematics/`, `03-physics/`, `04-human/`)** derive geometry, reading, rhythm, color, optics, motion, motor control, cognition, time, and accessibility.
3. **Communication (`05-communication/`)** binds foundations into state transitions, language, interruption policy, and cross-modal feedback.
4. **Patterns (`06-patterns/`)** compose foundations and communication rules into reusable structures.
5. **Bindings (`07-bindings/`)** project the abstract specification onto concrete platforms while preserving every upstream invariant.

## Related

- [Root Constants and Units](root-constants-and-units.md)
- [Adaptation and Density](adaptation-and-density.md)
- [Bibliography and Constant Ledger](../07-bindings/bibliography.md)
