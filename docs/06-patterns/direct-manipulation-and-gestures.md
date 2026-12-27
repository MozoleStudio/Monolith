# Direct Manipulation and Gestures

Direct manipulation collapses the psychological distance between human intent and system response. Ben Shneiderman (1983) defined four pillars of direct manipulation: **continuous representation of objects**, **physical actions instead of abstract syntax**, **rapid incremental reversible operations**, and **immediate visual feedback**. Monolith binds these four pillars directly to its **Dual-Engine Kinematics**, **area-light elevation**, and **cross-modal haptics**.

---

## Core Physical Coupling Invariants

Every gesture and continuous manipulation obeys three non-negotiable rules:

1. **Simultaneity Window (`≤ 30 ms`):** Once a gesture engages, the manipulated object MUST track the pointer or finger 1:1 with zero artificial transition lag (`≤ 30 ms`, Pöppel, 1997). Spring solvers suspend during active contact and resume on release with full **$C^1$ velocity conservation** ([Motion and Kinematics](../03-physics/motion-and-kinematics.md)).
2. **Intent Hysteresis (Dead-Zone Threshold $M / 15 = 4\text{ u}$):** Human fingers and mice drift slightly during ordinary clicks and taps. A drag or swipe gesture MUST NOT activate until displacement exceeds a minimum hysteresis dead-zone of **$4\text{ u}$** (`M / 15`), preventing micro-tremors from turning clicks into accidental drags. Exactly `4 u` is inert. On activation apply the full displacement from the grab origin; subsequent deltas follow the pointer 1:1.
3. **Universal Non-Gesture Parity:** Every operation triggered by dragging, pinching, swiping, or lassoing MUST expose an equally complete keyboard and single-click/button alternative for motor-impaired, switch, voice, and precision-keyboard users ([Universal Accessibility](../04-human/universal-accessibility.md)).

---

## Drag and Drop Lifecycle

Reordering lists, moving cards across columns, or dragging files into drop zones follows a five-phase physical choreography:

| Phase | Trigger | Optical & Spatial Response | Physics & Sensory Feedback |
| :--- | :--- | :--- | :--- |
| **1. Lift** | Displacement $> 4\text{ u}$ (or brief press-and-hold on scrollable touch lists) | Elevate dragged object to **Level 3 (`z = 20 u`)**; leave a quiet recessed placeholder (`Surface 1` dashed slot) at its origin so spatial context never vanishes | Immediate 1:1 tracking; emit **Class 1 Micro Detent** haptic pulse |
| **2. Carry** | Continuous pointer/finger travel | Keep dragged element visually centered beneath grab offset (never snapping to cursor top-left); near scrollable edges, trigger gentle speed-proportional edge auto-scroll | Suspend springs (`≤ 30 ms` coupling); constrain off-axis drift when reordering 1D lists |
| **3. Target Preview** | Dragged centroid enters a valid drop slot | Sibling items part to reveal the landing slot; valid drop containers illuminate a crisp `2 u` `accent-focus` border and $2^{-n} = 12.5\%$ accent surface tint | Siblings reflow via **`ease-c2` minimum-jerk** (`dur-sm` / `dur-md`); emit soft Class 1 detent on slot crossing |
| **4. Commit (Drop)** | Pointer/finger release over valid target | Dragged surface settles into exact slot coordinates, stepping elevation down to its resting tier (`Level 1` or `Level 0`) | Hand release velocity $v_0$ into **Critically Damped Spring ($\zeta = 1$)** with cube-root mass; emit **Class 2 Structural Settle** haptic |
| **5. Cancel** | Release over invalid zone or press `Escape` mid-drag | Surface returns to its origin placeholder, closing preview gaps with zero data mutation | Critically damped spring return; zero destructive side effect |

### Keyboard Reordering Parity
Any reorderable list or board MUST support keyboard lifting without a pointer: focus the item $\to$ press `Space` (or `Enter` on an explicit drag handle) to lift (announcing position live to screen readers: `"Picked up item 2 of 6"`) $\to$ move with `Arrow` keys (announcing updated slot live) $\to$ press `Space` to commit or `Escape` to cancel back to origin.

---

## Continuous Gestures

### Pinch-to-Zoom and Canvas Panning
- **Focal-Point Invariance:** During pinch-to-zoom or scroll-wheel zooming, the exact canvas coordinate positioned beneath the midpoint of the two fingers (or pointer cursor) MUST remain visually pinned beneath that exact point throughout the gesture. Shifting zoom around the viewport center `(0, 0)` disorients spatial memory immediately.
- **Boundary Rubber-Band and Momentum:** Panning past canvas limits or pinching past min/max zoom bounds applies **hyperbolic rubber-band resistance** ($D = 2M = 120\text{ u}$) and settles back via critically damped spring on release. Fast pans decelerate with physical friction and stop immediately when the user touches the surface again (`C¹` velocity arrest).
- **Accessible Controls:** Always pair canvas zoom with explicit `+`, `−`, and `Reset to 100%` buttons plus standard keyboard shortcuts.

### Marquee (Box) Multi-Selection
On spatial canvases, file grids, and dense tables, dragging from empty background space draws a crisp selection rectangle:
- Renders a translucent $2^{-n} = 12.5\%$ accent fill bounded by a `1 u` `accent-focus` contour.
- Updates selected items live as the box intersects them (`≤ 30 ms`) using the standard inset selection contour, paired with a compact contextual action bar displaying exact selection count (`tabular-nums`) and `Clear selection` (`Escape`).
- Keyboard users achieve identical multi-selection via `Shift + Arrow` range extension or per-row checkboxes.

### Directional Swipe Actions (Touch Lists and Notifications)
- Require clear horizontal intent (horizontal displacement $> 2\times$ vertical displacement and $> 4\text{ u}$) so vertical scrolling never triggers accidental row swipes.
- Reveal action fills progressively behind the sliding row; emit a single crisp **Class 1 Micro Detent** haptic pulse at the exact commit threshold so the user feels eyes-free whether releasing will trigger the action.
- **Reversibility Mandate:** Full-swipe dismissal or deletion MUST execute instantaneously paired with a calm **`Undo` Toast** ([Messaging and Interruption](../05-communication/messaging-and-interruption.md)), never silently destroying irrecoverable records on a single accidental swipe.

---

## Related

- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)
- [Sound and Haptics](../05-communication/sound-and-haptics.md)
- [Trust, Privacy, and Human Agency](../04-human/trust-privacy-and-agency.md)
- [Overlays and Depth](overlays-and-depth.md)
