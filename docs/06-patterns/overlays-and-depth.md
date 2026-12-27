# Overlays and Depth

Elevated surfaces temporarily lift a focused task, choice set, or confirmation out of the base canvas without destroying the user's spatial orientation. Because overlays borrow visual depth from physical layers, every overlay MUST obey strict rules for **modality, material pass discipline, geometric isolation, focus containment, and scroll stability**.

---

## The Overlay Modality Spectrum

Choose the lightest modality capable of completing the task without losing context ([Messaging and Interruption](../05-communication/messaging-and-interruption.md)):

| Pattern | Modality | Material & Shadow | Dismissal Contract | Structural Role |
| :--- | :--- | :--- | :--- | :--- |
| **Tooltip / HoverCard** | Non-modal, non-blocking | Frosted Glass, Level 2 (`10 u`) | Pointer exit, focus blur, or `Escape` | Brief label clarification or lightweight rich preview; never houses essential primary actions |
| **Menu / Select / Combobox / Popover / DatePicker** | Transient light-dismiss | Frosted Glass, Level 2 (`10 u`) | Outside click/tap, item commit, or `Escape` | Anchored choice list, contextual actions, or compact inline editor |
| **Drawer / Sheet** | Contextual modal or non-modal sheet | Frosted Glass, Level 3 (`20 u`) + $C^2$ scrim (when modal) | Outside click, explicit close, `Escape`, or hyperbolic rubber-band drag | Secondary workspace, filters, inspector, or detail view preserving awareness of the underlying canvas |
| **Dialog / CommandPalette** | Blocking modal | Frosted Glass, Level 4 (`40 u`) + $C^2$ scrim | Explicit close, outside scrim click, or `Escape` | Focused creation flow, global keyboard command search, or self-contained subtask |
| **AlertDialog** | Strict blocking modal | Frosted Glass, Level 4 (`40 u`) + $C^2$ scrim | Explicit button choice or `Escape` (scrim click MUST NOT dismiss silently) | Rare irreversible high-consequence confirmation |
| **Toast** | Non-modal ephemeral | Frosted Glass, Level 3 (`20 u`) | Timed auto-dismiss (paused on hover/focus), explicit dismiss, or swipe | Brief confirmation or recoverable `Undo` notification |

---

## Single-Active Optical Pass Enforcement

By the **Single-Active Frosted Glass Law** ([Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)):

1. Any top-level overlay opening over solid `Surface 1` or `Surface 2` renders with **Frosted Readability Glass** (pre-softened backdrop + cubic meniscus perimeter refraction + neutral polarity frost veil).
2. Any **nested overlay** (such as a `Select` listbox, `Combobox`, `DatePicker`, `DropdownMenu`, `Popover`, `Tooltip`, or `Toast` opening *inside or above* an already active Frosted Glass `Dialog`, `Drawer`, or `CommandPalette`) MUST step down automatically to **opaque `Surface 3`** with backdrop refraction disabled, preserving its assigned elevation shadow (`Level 2` or `Level 3`).
3. Background dimming scrims behind modal overlays MUST use the Mach-band-free **$C^2$ radial attenuation profile** without adding a second blur pass behind a frosted panel.
4. Frosted overlays MUST enter at full visual opacity (`opacity = 1`) with crisp short-distance directional settle (`ease-n3` or critically damped spring), never fading opacity from `0 -> 1` in a way that causes abrupt refraction pop-in on frame completion. Anchored popups (`DropdownMenu`, `ContextMenu`, `Menubar`, `NavigationMenu`, `Popover`, `HoverCard`, `Tooltip`, `SplitButton`, `Select`, `Combobox`, `MultiSelect`, `DatePicker`, `DateRangePicker`, `TimePicker`) enter over `dur-md` (`250 ms`) with short directional `translate` away from the trigger edge (mirroring on flipped placements and in RTL), whereas blocking modals (`Dialog`, `AlertDialog`, `CommandPalette`) enter over `dur-lg` (`325 ms`) using pure vertical `translate` with zero scale distortion (`scale: none`).

---

## Geometric Context Isolation

An overlay triggered from a button inside a tight concentric shell (for example, a dropdown opened from a compact button inside a floating navigation strip) detaches visually into its own elevated plane. Even though the overlay may logically belong to the trigger's parent hierarchy, **it MUST isolate its geometric nesting context**:

- The overlay computes its own standalone hyperbolic corner radius $R(S_0)$ from its own live layout dimensions.
- Ancestor strip border widths and interior paddings MUST NEVER propagate across an elevated layer boundary into the popup's children.
- Inside the overlay, tight list shells (menus, select lists, command palettes) start a **fresh** border-aware concentric nesting context (border thickness $b = 1\text{ u}$) so highlighted rows hug the overlay's own curved wall.
- Spacious modal panels (dialogs, drawers) adopt card–panel padding ($\lceil R / \gamma \rceil$) and reset nesting so internal buttons and inputs remain self-standing, while their corner-mounted dismiss button stays optically concentric with the panel's upper corner.

---

## Focus Containment, Inert Background, and Return

Keyboard and assistive-technology users MUST experience the exact same spatial boundary that sighted users see:

1. **Initial focus placement:** Opening a dialog places focus on the first interactive field or safe default action (never on a destructive button); opening a command palette places focus immediately in its filter input; opening a menu moves focus to the first or currently selected option.
2. **Focus trapping and background inertness:** While a modal overlay is active, Tab navigation cycles inside the overlay, and every underlying page region is marked inert so screen readers and pointer/keyboard sweeps cannot interact with dimmed background controls.
3. **Unconditional focus return:** Closing any overlay via `Escape`, dismiss button, item selection, or outside click MUST return keyboard focus deterministically to the exact control that opened it (or, if the trigger was deleted by the action, to the nearest logical surviving sibling or section heading). When transient overlays stack above an active modal (such as a hover-opened `Tooltip` over a `Dialog`), a single `Escape` dismisses only the topmost layer and leaves the underlying modal and its focus intact. The non-modal ephemeral `Toast` is exempt from this return rule (rule 4).
4. **`Toast` focus-return exception:** `Toast` opens without interruption and frequently without an opener control (including programmatically), so it MUST NOT pull focus back to a trigger that may not exist. On dismissal (`Escape`, dismiss control, or auto-dismiss), it MUST return focus to the previous working focus (the last element that held focus immediately before focus entered the toast) when that element is still focusable. It MUST leave focus untouched when the user has already moved focus elsewhere. If the previous target is no longer focusable (removed, disabled, hidden, or inert) and a modal is open, it MUST fall back to the first interactive element of the topmost modal rather than dropping focus to the document body; when no modal is open, no fallback focus target is guaranteed.

---

## Zero-Shift Scroll Containment and Gesture Dismissal

- **Zero-shift scroll locking:** When a blocking modal or fullscreen overlay suspends background canvas scrolling, hiding the scroll track narrows or widens the canvas on desktop platforms, causing centered content behind the scrim to jump horizontally. Implementations MUST measure scrollbar width prior to locking and compensate the underlying canvas's trailing padding by that exact width until the exit motion completes.
- **Rubber-band gesture dismissal:** Edge-anchored drawers and bottom sheets MUST track direct touch/pointer dragging 1:1 (`≤ 30 ms`), apply hyperbolic rubber-band resistance ($D = 2M = 120\text{ u}$) when pulled past their resting stop toward the closed edge, and hand release velocity $v_0$ directly into the critically damped Spring Engine ($\zeta = 1$) to either settle back or commit dismissal.
- **Viewport collision and flip safety:** Anchored overlays (`Popover`, `Menu`, `Tooltip`, `DatePicker`) MUST detect proximity to viewport boundaries (maintaining at least `tight` outer breathing clearance) and automatically flip to the opposite side or shift along the cross-axis while clamping width to typographic panel bounds (`20 ch` to `72 ch`). Full-height modal panels such as `CommandPalette` clamp height inside viewport padding with internal scroll overflow on short or landscape viewports so neither header nor result list overflows vertically.

---

## Related

- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
- [Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)
- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
- [Navigation and Orientation](navigation-and-orientation.md)
