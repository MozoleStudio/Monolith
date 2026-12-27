# The Three Axes

Interface guidelines often fail in one of two ways: accumulating arbitrary per-component preferences, or forcing unrelated decisions through a single metaphor (such as treating typography as physics or margins as geometric laws).

Monolith partitions every interface decision across **three distinct axes**, each granted authority only where its laws hold.

---

## Axis Partitioning

### 1. Mathematics — Form, Continuity, and Proportion
Mathematics governs everything internal to the interface's structural integrity: how curves join straight edges without visual notches, how nested shapes stay optically parallel, how type scales across container widths without breaking monotonicity, and how intervals divide without fractional accumulation errors.

Mathematics does **not** decide how big a human finger is, how fast the human eye registers a change, or how light scatters inside an aging lens. Deriving biological limits from pure algebra produces interfaces that conflict with human anatomy and perception.

### 2. Physics — Materiality, Optics, and Kinematics
Physics governs everything the human perceptual system expects to behave like the physical world: how a single overhead light casts contact and penumbra shadows, how transparent dielectrics refract background detail at their edges and reflect grazing light, and how objects with mass respond to impulses, friction, momentum, and mid-flight interruption.

Physics has **no authority** where no physical conservation law applies. A margin between two paragraphs is not a conserved mechanical quantity; no experiment in physics forbids a `13 u` gap. Inventing physical excuses for layout spacing creates decorative rationalizations rather than real laws.

### 3. Human — Biological, Cognitive, and Communicative Limits
Human psychophysics, vision science, biomechanics, and cognitive psychology supply the boundary conditions that give Mathematics and Physics their purpose:

- **Visual limits:** Foveolar angular resolution, critical print size, saccadic return-sweep clearance, lateral letter crowding, polarity-dependent contrast perception, and halation.
- **Motor limits:** Fingertip contact geometry, ballistic pointing accuracy (Fitts's Law), constrained trajectory steering (Accot–Zhai Steering Law), and tremor tolerance.
- **Cognitive limits:** Working memory chunk capacity, logarithmic decision time under choice entropy (Hick–Hyman Law), perceptual step discrimination (Weber–Fechner Law), and spatial memory stability.
- **Temporal limits:** Event-ordering resolution, perceptual cycle duration, cognitive flow ceilings, and the subjective present window.
- **Communicative ethics:** Honest affordances, proportional interruption, reversible actions, and universal accessibility across sensory and motor abilities.

---

## Domain Authority Matrix

Every foundation in Monolith explicitly declares which axes govern it and which are excluded.

| Interface Domain | Mathematics | Physics | Human | Why This Partition Holds |
| :--- | :---: | :---: | :---: | :--- |
| **Root Units & Scaling** | Primary | — | Primary | Highly composite divisibility (`60`) anchored to foveolar visual angle (`1.25°`) and hand anatomy (`9.6 mm`) |
| **Corner & Nesting Geometry** | Primary | — | Secondary | $G^2$ superellipse continuity and $\gamma$ nesting prevent curvature notches detected by retinal edge filters |
| **Typography & Reading** | Primary | — | Primary | Modular ladder and zero-constant leading/tracking bound by angular print size, saccades, and crowding |
| **Rhythm & Composition** | Primary | Excluded | Primary | Integer ratios and monotone containment levels bounded by working memory, Gestalt grouping, and reading measure |
| **Color & Polarity** | Secondary | Primary | Primary | Cube-root cone compression, OKLCH uniformity, APCA polarity contrast, and halation optics |
| **Light, Materials & Elevation** | Secondary | Primary | Secondary | Overhead area-light optics, opacity falloff, Snell refraction, Fresnel rims, and reduced-transparency fallbacks |
| **Motion & Kinematics** | Secondary | Primary | Primary | Harmonic oscillator inertia and minimum-jerk trajectories bounded by perceptual cycle and cognitive flow ceiling |
| **Pointing, Cognition & Time** | Secondary | — | Primary | Fitts, Steering, Hick–Hyman, Cowan, Pöppel, Card–Moran–Newell, and Doherty equations |
| **Iconography & Symbols** | Primary | — | Secondary | Harmonic `M = 60` frames, stroke-to-type parity, equal-area keylines, and centroid alignment |
| **States, Messaging & Sensory** | Secondary | Secondary | Primary | Perceptual $\Delta L$ state separation, interruption ethics, and kinematically aligned tactile/acoustic envelopes |
| **Trust, Privacy & Agency** | — | — | Primary | Contextual permissions, Amershi human-AI stages, reversibility, and anti-deception boundaries |
| **Internationalization & Continuity** | Secondary | — | Primary | Logical LTR/RTL mirroring, translation expansion, locale formats, and multi-window reflow |
| **Data Visualization** | Secondary | — | Primary | Cleveland–McGill encoding hierarchy, Tufte data-ink ratio, OKLCH iso-luminance, and CVD safety |

---

## The Five-Class Provenance Rule

To prevent arbitrary constants from entering the specification over time, every normative numerical constant in Parts I–VI MUST carry an explicit provenance classification recorded in the [Constant Provenance Ledger](../07-bindings/bibliography.md):

| Class | Name | Definition | Mutability |
| :---: | :--- | :--- | :--- |
| **I** | **Mathematical Axiom or Theorem** | Either one of the two root constants ($M = 60$, $n = 3$) or an exact closed-form consequence ($\gamma$, $2^{-n}$, $1 - 2^{-1/n}$, modular powers) | Normative across all implementations |
| **II** | **Physical or Optical Law** | A standard physical constant or governing differential/optical equation ($n_{\text{glass}} = 1.50$, $F_0 = 0.04$, damped harmonic oscillator, area-light geometry) | Normative across all implementations |
| **III** | **Measured Human Limit** | A peer-reviewed empirical boundary from vision science, biomechanics, cognitive psychology, or international ergonomics standards | Normative floor or ceiling; NEVER weakened |
| **IV** | **Bounded Aesthetic Seed** | A deliberate sensory identity parameter (such as base neutral hue angle or product brand accent hue) | Configurable within all binding constraints |
| **V** | **Normative Design Convention** | A deliberate profile choice (for example, the intensity multipliers), distinct from a theorem or a measurement | Required across bindings; cannot weaken Classes I–III |

### Rejection Criterion

Any candidate parameter that cannot be placed into Class I, II, III, IV, or V MUST NOT enter the specification. Specifically:

1. **No curve-fitted coefficients without derivation.** A formula that happens to look pleasant at two screen widths (such as hand-tuned linear regressions for line-height or spacing) MUST be replaced by a closed-form expression of Class I–III quantities.
2. **No platform-siloed magic tables.** Separate point sizes for phones, desktops, and headsets are forbidden; one distance-and-anatomy law MUST generate all of them.
3. **No unverified numerology.** Measured biological thresholds (such as thumb pad width or cognitive flow time) MUST be cited honestly as Class III human measurements rather than disguised as algebraic coincidences of `60` or `3`.

---

## Derivation Hierarchy

Authority flows downward. Higher layers never reach downward to borrow rules from components or platform renderers:

1. **Axioms (`01-axioms/`)** establish units, constants, and adaptation laws.
2. **Foundations (`02-mathematics/`, `03-physics/`, `04-human/`)** derive geometry, reading, rhythm, color, optics, motion, motor control, cognition, time, and accessibility.
3. **Communication (`05-communication/`)** binds foundations into state transitions, language, interruption policy, and cross-modal feedback.
4. **Patterns (`06-patterns/`)** compose foundations and communication rules into reusable patterns.
5. **Bindings (`07-bindings/`)** project the abstract specification onto concrete platforms without altering any upstream invariant.

---

## Related

- [Root Constants and Units](root-constants-and-units.md)
- [Adaptation and Density](adaptation-and-density.md)
- [Bibliography and Constant Ledger](../07-bindings/bibliography.md)
