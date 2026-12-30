# Direct Manipulation and Gestures

Direct manipulation lets users act directly on visible objects with continuous feedback and reversible steps (Shneiderman, 1983). Monolith binds gestures directly to **Dual-Engine Kinematics**, **area-light elevation**, and **cross-modal haptics**.

## Core Physical Coupling Invariants

Every gesture and continuous manipulation obeys three rules:

1. **Simultaneity Window (`≤ 30 ms`):** Once engaged, track pointers 1:1 in bounds and apply rubber-band resistance only past stops, both updating with zero artificial transition lag (`≤ 30 ms`, Pöppel, 1997). Suspend settling springs during contact and preserve the visible surface's velocity on release ([Motion and Kinematics](../03-physics/motion-and-kinematics.md)).
2. **Intent Hysteresis (Dead-Zone Threshold $M / 15 = 4\text{ u}$):** Pointer drags and swipes activate only once displacement exceeds **$4\text{ u}$** (`M / 15`). Exactly `4 u` is inert. On activation, apply full displacement from the grab origin through the active tracking law. Scrollable touch lists may arm a drag with press-and-hold, but holding alone never lifts an item, inserts a placeholder, or fires a lift detent; release, cancellation, or native scrolling before activation disarms it.
3. **Universal Non-Gesture Parity:** Every drag, pinch, swipe, or marquee operation MUST expose a complete keyboard and single-click alternative for motor-impaired, switch, voice, and keyboard users ([Universal Accessibility](../04-human/universal-accessibility.md)).

## Drag and Drop Lifecycle

List reordering, cross-column moves, and file drops follow a five-phase physical choreography:

| Phase | Trigger | Optical & Spatial Response | Physics & Sensory Feedback |
| :--- | :--- | :--- | :--- |
| **1. Lift** | Displacement $> 4\text{ u}$ after any required arming | Raise dragged item to **Level 3 (`z = 20 u`)**; leave a quiet recessed placeholder (`Surface 1` dashed slot) at its origin | Immediate 1:1 tracking; emit **Class 1 Micro Detent** haptic pulse |
| **2. Carry** | Continuous pointer or finger motion | Keep dragged item anchored under the grab offset (never snapping to cursor top-left); near scroll edges, apply gentle speed-proportional auto-scroll | Suspend springs (`≤ 30 ms` coupling); constrain off-axis drift on 1D lists |
| **3. Target Preview** | Dragged centroid enters a valid drop slot | Siblings part to open the landing slot; valid drop containers illuminate a `2 u` `accent-focus` border and $2^{-n} = 12.5\%$ accent surface tint | Siblings part via **`ease-c2` minimum-jerk** (`dur-sm` / `dur-md`); emit soft Class 1 detent on slot change |
| **4. Commit (Drop)** | Release over a valid target | Item settles into exact slot bounds and steps down to resting elevation (`Level 1` or `Level 0`) | Pass release velocity $v_0$ into **Critically Damped Spring ($\zeta = 1$)** with cube-root mass; emit **Class 2 Structural Settle** haptic |
| **5. Cancel** | Release over invalid zone or press `Escape` | Surface returns to origin placeholder and closes preview gaps with zero data mutation | Critically damped spring return; zero side effects |

### Keyboard Reordering Parity
Reorderable lists and boards MUST support full keyboard control: focus the item, press `Space` (or `Enter` on an explicit drag handle) to lift (announcing `"Picked up item 2 of 6"`), move with `Arrow` keys (announcing each updated position), and press `Space` to commit or `Escape` to cancel.

## Continuous Gestures

### Pinch-to-Zoom and Canvas Panning
- **Focal-Point Invariance:** During pinch or wheel zoom, pin the exact canvas point beneath the gesture midpoint (or cursor) so zooming never shifts the workspace around `(0, 0)`.
- **Boundary Rubber-Band and Momentum:** Panning or zooming past limits meets **hyperbolic rubber-band resistance** ($D = 2M = 120\text{ u}$) and settles via critically damped spring on release. Fast pans decelerate smoothly and stop instantaneously on renewed touch with continuous position.
- **Accessible Controls:** Pair canvas zoom with explicit `+`, `−`, and `Reset to 100%` buttons plus standard keyboard shortcuts.

### Marquee (Box) Multi-Selection
Dragging across empty canvas, grid, or table background draws a selection box:

- Paint a translucent $2^{-n} = 12.5\%$ accent fill with a `1 u` `accent-focus` border.
- Update item selection live on intersection (`≤ 30 ms`) with standard inset selection contours and a compact action bar showing `tabular-nums` selection count plus `Clear selection` (`Escape`).
- Provide keyboard parity via `Shift + Arrow` range extension or per-row checkboxes.

### Directional Swipe Actions (Touch Lists and Notifications)
- Require clear horizontal intent (horizontal travel $> 2\times$ vertical travel and $> 4\text{ u}$) so vertical scrolling never triggers accidental row swipes.
- Reveal action fills progressively behind the sliding row and fire one **Class 1 Micro Detent** at the commit threshold for eyes-free confirmation.
- **Reversibility Mandate:** Full-swipe dismissal or deletion MUST execute immediately paired with an **`Undo` Toast** ([Messaging and Interruption](../05-communication/messaging-and-interruption.md)), never destroying irrecoverable records silently.

## Related

- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)
- [Sound and Haptics](../05-communication/sound-and-haptics.md)
- [Trust, Privacy, and Human Agency](../04-human/trust-privacy-and-agency.md)
- [Overlays and Depth](overlays-and-depth.md)
