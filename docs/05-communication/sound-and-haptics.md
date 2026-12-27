# Sound and Haptics

Vision dominates modern graphical interfaces, yet physical reality is inherently multimodal: pressing a mechanical detent produces a crisp fingertip impulse and a faint acoustic click; sliding a dial through discrete notches yields rhythmic tactile feedback; colliding with a hard stop registers as damped mechanical resistance.

When a platform provides haptic actuators (linear resonant actuators, force-feedback trackpads, spatial hand controllers) or system audio, Monolith aligns non-visual channels with the same cubic kinematics, temporal precision, and restraint that govern light and motion.

---

## Cross-Modal Kinematic Alignment

For a tactile pulse or sound cue to feel like a physical property of the on-screen object rather than an unrelated beep, two physical laws MUST hold:

1. **Temporal Binding (`≤ 30 ms` Pöppel Window):** The onset of a haptic tap or acoustic transient MUST occur within **$\le 30\text{ ms}$** (ideally $\le 15\text{ ms}$) of the corresponding visual state commit or mechanical contact point (Pöppel, 1997). Latency exceeding `30–50 ms` splits the multisensory event into two disconnected perceptions, feeling sluggish and synthetic.
2. **Envelope Coherence ($n = 3$ Decay & $C^2$ Swells):**
   - **Discrete impulses (detents, switches, snap locks):** Acoustic and haptic amplitude decay MUST follow the rapid cubic deceleration envelope $(1 - \tau)^3$ (matching `ease-n3`), starting sharply with zero fade-in and damping without metallic ringing.
   - **Continuous sweeps (threshold crossings, focus arrivals, subtle confirmations):** Continuous amplitude envelopes MUST follow the $C^2$ quintic `smootherstep` profile $6\tau^5 - 15\tau^4 + 10\tau^3$ (Perlin, 2002), whose zero first and second endpoint derivatives prevent clicks or discontinuities at onset and offset (distinct from Flash–Hogan's limb-trajectory interpretation of the same polynomial in [Motion and Kinematics](../03-physics/motion-and-kinematics.md)).

---

## Three Weber-Scaled Tactile and Acoustic Classes

Perceived haptic and acoustic intensity obeys **Weber–Fechner** and **Stevens's Power Law** scaling (loudness and vibrotactile sensation grow multiplicatively, not linearly). Monolith restricts feedback to **three clearly separated intensity classes** instead of a cluttered library of subtle indistinguishable ticks:

| Class | Physical Metaphor | Relative Intensity (Weber Step) | Duration Envelope | Appropriate Triggers |
| :--- | :--- | :--- | :---: | :--- |
| **Class 1 — Micro Detent** | Crisp watch-crown notch | Subtle baseline (`1×`) | `5 – 15 ms` | Stepping across discrete picker ticks, slider notch snaps, switch toggles, segmented control detents |
| **Class 2 — Structural Settle** | Mass coming to rest against a stop | Moderate (`~2×` perceptual step) | `20 – 45 ms` | Drawer or sheet snapping to a detent, drag-and-drop lock into target slot, successful commit confirmation |
| **Class 3 — Critical Boundary / Alert** | Double damped impulse | Prominent (`~4×` perceptual step) | Two pulses separated by `M = 60 ms` | Validation rejection (invalid passcode/input), hard boundary wall collision, critical irreversible warning |

### Rubber-Band Tension Mapping
During hyperbolic rubber-band overscroll ([Motion and Kinematics](../03-physics/motion-and-kinematics.md)), haptic feedback MUST NOT vibrate continuously (which fatigues skin mechanoreceptors and drains battery). Instead, emit a single crisp **Class 1 Micro Detent** precisely at the moment an overscroll gesture crosses a functional trigger threshold (such as pull-to-refresh latch or drawer dismiss commit), giving eyes-free confirmation that releasing the gesture will execute the action.

---

## Silence-by-Default and Restraint Laws

Sound and vibration carry higher involuntary interruption power than passive pixels because sound crosses room boundaries and reaches users who are not looking at the screen. Monolith enforces four ethical limits:

1. **Visual Completeness First (Never Sole Carrier):** Sound and haptics are **reinforcing sensory channels**. Every cue communicated through audio or vibration MUST remain 100% perceivable through visual and assistive-technology channels alone (respecting deaf, hard-of-hearing, muted, and desk-resting-device users).
2. **Silence by Default for Routine Chrome:** Standard button clicks, page navigations, typing, and hover transitions MUST remain **audibly silent** unless the user explicitly enables acoustic feedback or operates a spatial/eyes-free medium where audio replaces missing physical key travel. Subtle tactile detents are preferred over audible clicks on handheld and trackpad devices.
3. **Respect System Mute and Accessibility Preferences:** Hardware mute switches, Do Not Disturb schedules, reduced-motion preferences, and OS haptic disable flags MUST be honored unconditionally without custom bypasses.
4. **Zero Spam Rate-Limiting:** Rapidly firing streams (such as scrubbing quickly across 100 list rows or receiving a burst of background notifications) MUST throttle haptic and acoustic pulses to a minimum inter-pulse spacing of **`>= M = 60 ms`** (or coalesce into a single completion impulse) so actuators never buzz into an unpleasant drone.

---

## Related

- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [States and Affordances](states-and-affordances.md)
- [Messaging and Interruption](messaging-and-interruption.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
