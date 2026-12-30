# Overlays and Depth

Overlays temporarily lift a focused choice, preview, or confirmation above the canvas without breaking spatial orientation. Every overlay follows five rules: lightest appropriate modality, single-active frosted pass, fresh geometric nesting root, deterministic focus handling, and zero-shift scroll locking.

## The Overlay Modality Spectrum

Pick the lightest overlay capable of completing the task without losing context ([Messaging and Interruption](../05-communication/messaging-and-interruption.md)):

| Pattern | Modality | Material & Shadow | Dismissal Contract | Structural Role |
| :--- | :--- | :--- | :--- | :--- |
| **Tooltip / HoverCard** | Non-modal, non-blocking | Frosted Glass, Level 2 (`10 u`) | Pointer exit, focus blur, or `Escape` | Brief label hint or lightweight preview; never holds primary actions |
| **Menu / Select / Combobox / Popover / DatePicker** | Transient light-dismiss | Frosted Glass, Level 2 (`10 u`) | Outside click/tap, item commit, or `Escape` | Anchored choice list, contextual menu, or compact inline editor |
| **Drawer / Sheet** | Contextual modal or non-modal sheet | Frosted Glass, Level 3 (`20 u`) + $C^2$ scrim (when modal) | Outside click, explicit close, `Escape`, or rubber-band drag | Secondary workspace, filters, inspector, or detail view keeping canvas context |
| **Dialog / CommandPalette** | Blocking modal | Frosted Glass, Level 4 (`40 u`) + $C^2$ scrim | Explicit close, outside scrim click, or `Escape` | Focused creation flow, command search, or self-contained subtask |
| **AlertDialog** | Strict blocking modal | Frosted Glass, Level 4 (`40 u`) + $C^2$ scrim | Explicit button choice or `Escape` (scrim click MUST NOT dismiss) | Rare irreversible high-consequence confirmation |
| **Toast** | Non-modal ephemeral | Frosted Glass, Level 3 (`20 u`) | Timed auto-dismiss (paused on hover/focus), explicit dismiss, `Escape`, or swipe | Brief confirmation or recoverable `Undo` notice |

*Full-canvas navigation sheets sit at `Drawer` stacking rank (`3`) but step up to a Level 4 (`40 u`) shadow matching their full-viewport footprint ([Navigation and Orientation](navigation-and-orientation.md)).*

## Single-Active Optical Pass Enforcement

Following the **Single-Active Frosted Glass Law** ([Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)):

1. **Top-level overlays** opening over solid `Surface 1` or `Surface 2` use **Frosted Readability Glass** (pre-softened backdrop, cubic meniscus rim refraction, and ground-matched frost veil).
2. **Nested overlays** (`Select`, `Combobox`, `DatePicker`, `DropdownMenu`, `Popover`, `Tooltip`, or `Toast` opening inside or above an already frosted `Dialog`, `Drawer`, or `CommandPalette`) MUST step down automatically to **opaque `Surface 3`** with backdrop refraction disabled while keeping their assigned elevation shadow (`Level 2` or `Level 3`).
3. **Blocking scrims** use the Mach-band-free **$C^2$ radial attenuation profile** and never stack a second backdrop blur behind a frosted modal.
4. **Frame-0 opacity and settle:** Frosted overlays MUST enter at full opacity (`opacity = 1`) with a short directional settle. Anchored popups translate away from their trigger edge (mirroring on flipped placements and in RTL); blocking modals (`Dialog`, `AlertDialog`, `CommandPalette`) translate vertically with `scale: none`. Timed `ease-n3` entrances use `dur-md` (`250 ms`) for anchored popups and `dur-lg` (`325 ms`) for blocking modals; spring-driven settles follow [Motion and Kinematics](../03-physics/motion-and-kinematics.md). Reduced motion suppresses translation immediately in both paths.

## Geometric Context Isolation

An overlay launched from inside a compact strip (such as a dropdown triggered by a button in a floating navigation bar) detaches onto its own elevated plane and **MUST reset its geometric nesting context**:

- Compute standalone hyperbolic radius $R(S_0)$ from the overlay's own live layout dimensions.
- Never leak ancestor strip borders or paddings across an elevated layer boundary into popup children.
- Tight list shells (`Menu`, `Select`, `CommandPalette`) start a fresh border-aware concentric shell ($b = 1\text{ u}$) so highlighted rows trace the overlay's inner wall.
- Spacious panels (`Dialog`, `Drawer`) use card–panel padding ($\lceil R / \gamma \rceil$) with standalone internal buttons and inputs, while corner-mounted dismiss buttons remain concentric with the upper panel corner.

## Focus Containment, Inert Background, and Return

Keyboard and screen-reader users experience the exact same boundary sighted users see:

1. **Initial focus:** Dialogs focus the first interactive field or safe default button (never a destructive action); command palettes focus their filter input; menus focus the first or selected option.
2. **Focus trap and background inertness:** While a modal is open, `Tab` cycles inside it and underlying page regions are marked inert so neither pointer nor assistive tech can reach dimmed controls.
3. **Focus return on dismissal:** One `Escape` press closes only the topmost layer.
   - If the layer never took focus (such as a hover-opened `Tooltip`), leave current focus untouched.
   - If the layer held focus, restore focus to its trigger (or the nearest surviving sibling or section heading if the trigger disappeared), honoring any deliberate focus transfer to another control while keeping targets inside any remaining active modal.
4. **`Toast` focus-return exception:** Because a `Toast` opens passively and often without a trigger control, closing it (`Escape`, dismiss button, or auto-dismiss) returns focus to the last element focused immediately before entering the toast whenever that element is still focusable, and leaves focus untouched if the user moved elsewhere. If that prior target is no longer focusable and a modal is open, move focus to the first interactive element inside the topmost modal instead of dropping to the document body; with no modal open, no fallback target is guaranteed.

## Zero-Shift Scroll Containment and Gesture Dismissal

- **Zero-shift scroll locking:** Before locking canvas scroll for a blocking modal, measure scrollbar width and compensate the underlying canvas's trailing padding until the exit finishes so centered page content never jumps sideways.
- **Rubber-band gesture dismissal:** Edge drawers and bottom sheets track drags 1:1 within bounds (`≤ 30 ms`), apply hyperbolic rubber-band resistance ($D = 2M = 120\text{ u}$) past a stop, and pass the [visible surface velocity](../03-physics/motion-and-kinematics.md) as $v_0$ into a critically damped spring ($\zeta = 1$) on settle or dismissal.
- **Viewport collision and width capping:** Anchored overlays (`Popover`, `Menu`, `Tooltip`, `DatePicker`) flip or shift to keep at least `tight` clearance from viewport edges. Resolve their `20 ch` to `72 ch` bounds first, then cap the whole panel to remaining viewport width (even below `20 ch`) and reflow inside it. Tall panels such as `CommandPalette` clamp height within viewport padding with internal scrolling on short or landscape viewports.

## Related

- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
- [Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)
- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
- [Navigation and Orientation](navigation-and-orientation.md)
