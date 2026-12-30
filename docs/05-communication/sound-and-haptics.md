# Sound and Haptics

When hardware includes haptic actuators (linear resonant actuators, force-feedback trackpads, spatial controllers) or audio output, non-visual cues reinforce mechanical interactions: crisp detents on switches and pickers, damped stops on sheets, and alert pulses on hard boundaries. Monolith aligns sound and haptics to the same cubic kinematics, temporal precision, and restraint that govern light and motion.

## Cross-Modal Kinematic Alignment

For a tactile pulse or sound cue to register as part of an on-screen control, two physical rules MUST hold:

1. **Temporal Binding (`≤ 30 ms` Pöppel Window):** Haptic or acoustic onset MUST fire within **$\le 30\text{ ms}$** (ideally $\le 15\text{ ms}$) of the visual commit or mechanical contact point (Pöppel, 1997). Delays past `30–50 ms` split the visual and tactile signal into two disconnected events.
2. **Envelope Coherence ($n = 3$ Decay & $C^2$ Swells):**
   - **Discrete impulses (detents, switches, snap locks):** Amplitude decay follows cubic deceleration $(1 - \tau)^3$ (matching `ease-n3`), starting sharply with zero fade-in and damping cleanly with no metallic ringing.
   - **Continuous sweeps (threshold crossings, focus arrivals, gentle confirmations):** Continuous envelopes follow Perlin's $C^2$ quintic `smootherstep` profile $6\tau^5 - 15\tau^4 + 10\tau^3$ (Perlin, 2002), whose zero first and second derivatives prevent clicks at onset and offset. (This uses the quintic curve for signal smoothness, distinct from Flash–Hogan's limb trajectory model in [Motion and Kinematics](../03-physics/motion-and-kinematics.md).)

## Three Weber-Scaled Tactile and Acoustic Classes

Perceived loudness and vibrotactile strength scale multiplicatively under **Weber–Fechner** and **Stevens's Power Law**. Monolith limits feedback to **three clearly separated intensity classes**:

| Class | Physical Metaphor | Relative Intensity (Weber Step) | Duration Envelope | Appropriate Triggers |
| :--- | :--- | :--- | :---: | :--- |
| **Class 1: Micro Detent** | Crisp watch-crown notch | Subtle baseline (`1×`) | `5 – 15 ms` | Discrete picker ticks, slider notch snaps, switch toggles, segmented control detents |
| **Class 2: Structural Settle** | Mass coming to rest against a stop | Moderate (`~2×` perceptual step) | `20 – 45 ms` | Drawer or sheet snapping to a detent, drag-and-drop lock into a target slot, commit confirmation |
| **Class 3: Critical Boundary / Alert** | Double damped impulse | Prominent (`~4×` perceptual step) | Two pulses separated by `M = 60 ms` | Validation rejection (invalid passcode or input), hard boundary collision, critical irreversible warning |

### Rubber-Band Tension Mapping
During hyperbolic rubber-band overscroll ([Motion and Kinematics](../03-physics/motion-and-kinematics.md)), never vibrate continuously (continuous buzzing fatigues mechanoreceptors and wastes battery). Emit one **Class 1 Micro Detent** at the exact point a gesture crosses its functional trigger threshold (pull-to-refresh latch or drawer dismiss commit) so users know eyes-free that releasing will commit the action.

## Silence-by-Default and Restraint Laws

Audio carries stronger involuntary disruption than pixels because sound travels across rooms and interrupts people looking away from the display. Four rules keep sensory feedback respectful:

1. **Visual Completeness First:** Sound and haptics are strictly reinforcing channels. Every signal MUST remain fully perceivable through visual and assistive-technology cues alone.
2. **Silence by Default for Routine Chrome:** Routine button clicks, page navigations, typing, and hover transitions MUST remain **audibly silent** unless the user opts in or uses a spatial/eyes-free device where audio substitutes for physical key travel. Prefer subtle tactile detents over audible clicks on handhelds and trackpads.
3. **Honor System Mute and Accessibility Preferences:** Hardware mute switches, Do Not Disturb schedules, OS haptic disable flags, and reduced-motion preferences (for cues tied to spatial motion; non-spatial detents follow the remaining rules) MUST be respected unconditionally.
4. **Rate-Limiting Against Buzz:** Rapid bursts (scrubbing quickly across 100 rows or receiving multiple background notifications) MUST throttle pulses to a minimum spacing of **`>= M = 60 ms`**, or coalesce into one completion impulse so actuators never buzz into a continuous drone.

## Related

- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [States and Affordances](states-and-affordances.md)
- [Messaging and Interruption](messaging-and-interruption.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
