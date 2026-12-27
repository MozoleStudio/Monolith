# States and Affordances

Every interactive surface conducts a silent, real-time dialogue with the human observing it: *Can I act on this? Am I pointing at it? Did it register my input? Is it working? Did something go wrong?* When states vary inconsistently across controls, users must re-learn the interface on every screen.

Monolith defines **one universal interactive state machine** shared by every button, field, toggle, row, tab, and composite shell.

---

## The Canonical State Matrix

All interactive controls transition across nine orthogonal or mutually exclusive states. Visual shifts derive from the inverse cubic lightness quantum $\Delta L_0 = \frac{1}{n \cdot 2^n} \approx 0.0417$, APCA contrast locks, and the temporal latency bands ([Color and Perception](../03-physics/color-and-perception.md), [Time and Feedback](../04-human/time-and-feedback.md)):

| State | Surface / Lightness Response | Border & Contour Contract | Timing & Physics | Elevation Change |
| :--- | :--- | :--- | :--- | :--- |
| **Rest** | Assigned neutral (`Surface 2 / 3`) or `accent` fill | Subtle structural border (`\|Lc\| >= 30` for inputs) | Static | Assigned resting level |
| **Hover** *(pointer only)* | Shift lightness by $+\Delta L_0$ (`+0.042` dark) / $-\Delta L_0$ (`-0.042` light) | Raise subtle border to strong border | `dur-micro` (`100 ms`), `ease-n3` | Optional subtle lift where affordance warrants |
| **Active / Pressed** | Shift opposite to hover by $-\Delta L_0 / \sqrt{\gamma}$ (`-0.035` dark) / $+0.035$ (light) | Hold strong or active border | Instant (`≤ 30 ms`, Pöppel coupling; no artificial press transition); tactile spring release ($\zeta = 1/\sqrt{\gamma}$) | Compress elevation one step toward ground |
| **Focus (Keyboard)** | Preserve underlying surface fill | Instant `2 u` `accent-focus` outward superellipse ring or inset contour | **`0 ms` (Zero-Ramp Focus Law)** | Preserved intact (never erased by focus) |
| **Open / Expanded** | Preserve or subtly highlight trigger | Border switches immediately to `accent-focus` while owned popup stays open | **`0 ms` instant latch** | Owned popup enters at Level 2–4 |
| **Selected / Checked** | Semantic active fill (`accent` or $2^{-n} = 12.5\%$ accent blend into `Surface 3`) + explicit non-chromatic mark | `1 u` inset contour (`50%` `accent-focus`) or active pill track | `dur-md` (`250 ms`), `ease-c2` for sliding indicators; `dur-micro` for toggles | Active pill sits at Level 1 inside recessed track |
| **Pending / Busy** | Retain footprint; suppress duplicate triggers | Preserve boundary; never collapse dimensions | Engage local indicator at `400 ms` Doherty hysteresis if unresolved | Unchanged |
| **Disabled** | Attenuate control opacity to $\gamma^{-n} \approx 0.35$ | Remove hover/active transitions; preserve readable outline | None (non-interactive) | Remove elevation shadow (settles flat to ground) |
| **Invalid / Error** | Optional soft danger surface tint on active fields | Border, focus ring, and open state ALL resolve to `danger` ink/border | Instant on validation state commit | Unchanged |

---

## Three Core Behavioral Laws

### 1. The Zero-Ramp Focus Law
Hover feedback communicates exploration and eases gently over `dur-micro` (`100 ms`). **Keyboard focus and open-state latching MUST NEVER animate their color ramp (`0 ms`, instantaneous state commit).**

When a keyboard user steps rapidly through six controls via `Tab` (often at `120–180 ms` per keystroke), fading a focus border in over `100–200 ms` causes the visual ring to trail behind the active focus position. Instant border and contour activation locks visual confirmation within Pöppel's `≤ 30 ms` simultaneity window.

### 2. Composite Shell Focus Propagation
Compound fields (such as a prefix + text input + suffix unit `InputGroup`, numeric stepper `NumberField`, combobox with clear trigger, or tag input) MUST behave visually as **one unified superellipse shell**. When any internal sub-control receives keyboard focus, the **outer shell border and focus ring** activate as a single coherent frame rather than illuminating a cramped nested box inside an unhighlighted container.

### 3. Destructive State Escalation
Actions that permanently delete data, revoke access, or alter irreversible external state MUST carry explicit `destructive` semantics:
- In rest state inside calm menus or secondary bars, destructive items stay restrained so they do not hijack the attention budget ([Cognition and Attention](../04-human/cognition-and-attention.md)), while carrying clear warning wording and iconography.
- On `Hover` or `Highlight`, destructive controls use a danger tint and thin danger border. Keyboard `Focus` adds the full high-contrast `2 u` danger contour.

### Combined states

- Disabled suppresses activation, hover, and press.
- Pending blocks duplicate activation without losing focus or selected state.
- Press overrides hover; selection persists independently of pointer state.
- Focus and Open latch immediately (`0 ms`).
- Invalid overrides accent for border, focus, and open indicators; its semantic ink MUST meet the same polarity-specific contrast floor as ordinary focus.
- Solid filled semantic and accent controls enforce the primary foreground APCA floor (`|Lc| >= 75`) across `Hover` and `Active` states (reversing or stepping the lightness shift whenever the raw polarity direction would drop contrast below `75`).
- Destructive focus contours resolve to the APCA-verified danger ink/border meeting the `Surface 3` focus floor (`48` dark / `58` light).

---

## Honest Affordances and Signifier Ethics

Donald Norman's distinction between **affordance** (what an object allows) and **signifier** (what communicates that possibility) enforces strict visual honesty across Monolith:

1. **Interactive elements MUST look interactive.** Avoid hiding clickable actions inside plain unstyled prose without underline, icon, surface contrast, or clear spatial grouping.
2. **Non-interactive elements MUST NOT mimic controls.** Passive status badges (`xs = 20 u`), decorative tags, and section labels MUST NOT adopt hover lightness shifts, pointer cursor cues, or solid primary `accent` button silhouettes.
3. **Never disable without explanation when avoidable.** A silently disabled primary action (such as a dimmed "Continue" button with no clue why it is locked) forces users to hunt blindly across a form. Prefer either keeping the button enabled to reveal clear inline validation on click, or pairing any genuinely disabled control with concise proximate text stating the prerequisite condition.
4. **State persistence under pointer exit.** Toggling an item (`Selected`, `Checked`, `Expanded`) MUST produce a persistent structural difference visible even after the cursor moves away; hover styling alone can never stand in for selection state.

---

## Related

- [Color and Perception](../03-physics/color-and-perception.md)
- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Input and Forms](../06-patterns/input-and-forms.md)
