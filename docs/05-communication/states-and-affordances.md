# States and Affordances

Interactive controls should respond consistently across every screen so users never have to re-learn how hover, press, focus, selection, loading, or errors behave. Monolith defines **one universal interactive state machine** shared by every button, field, toggle, row, tab, and composite shell.

## The Canonical State Matrix

All interactive controls transition across nine orthogonal or mutually exclusive states. Visual shifts derive from the inverse cubic lightness quantum $\Delta L_0 = \frac{1}{n \cdot 2^n} \approx 0.0417$, APCA contrast locks, and human temporal latency bands ([Color and Perception](../03-physics/color-and-perception.md), [Time and Feedback](../04-human/time-and-feedback.md)):

| State | Surface / Lightness Response | Border & Contour Contract | Timing & Physics | Elevation Change |
| :--- | :--- | :--- | :--- | :--- |
| **Rest** | Assigned neutral (`Surface 2 / 3`) or `accent` fill | Control border (`\|Lc\| >= 30` and WCAG `>= 3:1` for interactive controls; `>= 15` for passive dividers) | Static | Assigned resting level |
| **Hover** *(pointer only)* | Shift lightness by $+\Delta L_0$ (`+0.042` dark) / $-\Delta L_0$ (`-0.042` light) | Raise control border to hover border (`\|Lc\| >= 45` dark / `>= 60` light) | `dur-micro` (`100 ms`), `ease-n3` | Optional subtle lift where affordance warrants |
| **Active / Pressed** | Shift opposite to hover by $-\Delta L_0 / \sqrt{\gamma}$ (`-0.035` dark) / $+0.035$ (light) | Hold hover or active border | Instant (`≤ 30 ms`, Pöppel coupling; no artificial press transition); tactile spring release ($\zeta = 1/\sqrt{\gamma}$) | Compress elevation one step toward ground |
| **Focus (Keyboard)** | Preserve underlying surface fill | Instant `2 u` `accent-focus` outward superellipse ring or inset contour | **`0 ms` (Zero-Ramp Focus Law)** | Preserved intact (never erased by focus) |
| **Open / Expanded** | Preserve or subtly highlight trigger | Border switches immediately to `accent-focus` while owned popup stays open | **`0 ms` instant latch** | Owned popup enters at Level 2–4 |
| **Selected / Checked** | Semantic active fill (`accent` or $2^{-n} = 12.5\%$ accent blend into `Surface 3`) + explicit non-chromatic mark | `1 u` inset contour (`50%` `accent-focus`) or active pill track | `dur-md` (`250 ms`), `ease-c2` for sliding indicators; `dur-micro` for toggles | Active pill sits at Level 1 inside recessed track |
| **Pending / Busy** | Retain footprint; suppress duplicate triggers | Preserve boundary; never collapse dimensions | Engage local indicator at `400 ms` Doherty hysteresis if unresolved | Unchanged |
| **Disabled** | Attenuate control opacity to $\gamma^{-n} \approx 0.35$ *(exempt from active contrast floors per [Universal Accessibility](../04-human/universal-accessibility.md))* | Remove hover/active transitions; retain structural border geometry | None (non-interactive) | Remove elevation shadow (settles flat to ground) |
| **Invalid / Error** | Optional soft danger surface tint on active fields | Border, focus ring, and open state ALL resolve to `danger` ink/border | Instant on validation state commit | Unchanged |

## Three Behavioral Laws

### 1. The Zero-Ramp Focus Law
Hover eases smoothly over `dur-micro` (`100 ms`) because pointer exploration is continuous. **Keyboard focus and open-state latching MUST NEVER fade in (`0 ms`, instant state commit).**

When someone tabs quickly through six controls (`120–180 ms` per keystroke), fading a focus ring over `100–200 ms` leaves the highlight trailing behind active focus. Instant activation locks confirmation inside Pöppel's `≤ 30 ms` simultaneity window.

### 2. Composite Shell Focus Propagation
Compound fields (`InputGroup`, `NumberField`, comboboxes with clear triggers, tag inputs) act visually as **one unified superellipse shell**. Focusing any internal sub-control illuminates the outer shell border and focus ring as a single frame instead of lighting up a cramped inner box.

### 3. Destructive State Escalation
Controls that permanently delete data, revoke access, or alter irreversible external state carry explicit `destructive` semantics:

- At rest inside menus or secondary bars, destructive items stay visually calm so they respect the attention budget ([Cognition and Attention](../04-human/cognition-and-attention.md)), pairing clear wording with warning iconography.
- On `Hover` or `Highlight`, destructive items apply a danger tint and thin danger border. Keyboard `Focus` upgrades to a full `2 u` high-contrast danger contour.

## Combining Orthogonal States

When multiple states apply simultaneously, precedence follows clear resolution rules:

- **Disabled** suppresses activation, hover, and press.
- **Pending** blocks duplicate submission without clearing focus or selection.
- **Press** overrides hover; **Selected** persists regardless of pointer state.
- **Focus** and **Open** latch immediately (`0 ms`).
- **Invalid** overrides accent color on borders, focus rings, and open indicators while meeting the same polarity-specific contrast floor (`48` dark / `58` light on `Surface 3`). Destructive focus contours follow the same verified danger ink floor.
- **Contrast recheck on shifted fills:** The state matrix gives initial lightness shifts. Follow [Color and Perception](../03-physics/color-and-perception.md) to keep solid semantic and brand fills in gamut, distinct across `Rest` / `Hover` / `Pressed`, and at `|Lc| >= 75` against their foreground; strengthen neutral inks whenever a shifted surface background would cross a contrast floor.

## Honest Affordances and Signifier Ethics

Following Donald Norman's distinction between **affordance** (what an element permits) and **signifier** (what visibly signals that action):

1. **Interactive controls MUST look interactive.** Avoid disguising clickable actions as plain unstyled prose without underline, icon, contrast, or clear grouping.
2. **Passive elements MUST NOT imitate controls.** Status badges (`xs = 20 u`), decorative tags, and labels MUST NOT adopt hover shifts, pointer cursors, or primary `accent` button fills.
3. **Avoid unexplained disabled states.** A silently dimmed primary button leaves users hunting through a form for what is missing. Prefer keeping the submit action enabled to surface inline validation, or place a concise prerequisite note right beside any disabled control.
4. **State persists after pointer exit.** Toggling an item (`Selected`, `Checked`, `Expanded`) MUST remain visibly distinct after the pointer moves away; hover styling alone never communicates selection.

## Related

- [Color and Perception](../03-physics/color-and-perception.md)
- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Input and Forms](../06-patterns/input-and-forms.md)
