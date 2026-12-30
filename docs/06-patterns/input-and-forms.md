# Input and Forms

Forms carry the highest interaction friction in an application. Monolith keeps form controls stable across densities, forgiving during entry, and free of overflow down to $W_{\min} = 6M = 360\text{ u}$.

## Ergonomic Sizing and Viewport-Independent Control Typography

Form controls stay decoupled from container width so target heights and label sizing never shift when a window resizes:

- **Harmonic control heights ($M = 60\text{ u}$):** Editorial (`sm = 40 u`, `md = 45 u`, `lg = 48 u`) and Dense (`sm = 24 u`, `md = 30 u`, `lg = 36 u`). Effective hit areas independently enforce the $L_{\text{hand}} = 9.6\text{ mm}$ touch floor when measurable, or the documented platform proxy ([Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md), [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)).
- **Typography locked at $t = 0$:** Input values, placeholders, labels, prefixes, suffixes, and captions resolve at $t = 0$ (`15.00 u` / `12.59 u` Editorial; `12.59 u` / `12.00 u` Dense) so labels never outgrow compact control heights on wide displays ([Typography and Reading](../02-mathematics/typography-and-reading.md)).
- **Character-based slot minimums (`ch`):** Where space permits, tag inputs reserve `>= 6 ch`; single-date pickers reserve `>= 22 ch`; date-range pickers reserve `>= 28 ch`; anchored picker and select overlays size within `[20 ch, 72 ch]`. Available inline width always takes precedence over these minimums, including at `200%` text magnification: reflow internal content (stacking range endpoints when needed) without clipping values or shrinking text and hit areas. Popup bounds independently follow the [viewport clearance rule](overlays-and-depth.md).

## Semantic Field Wiring and Validation Timing

Wrap every input in a **Field** unit pairing four roles:

1. **Visible Label (Mandatory):** Always visible outside the field boundary, never replaced solely by a disappearing placeholder that burdens working memory once typing begins. Activating the label focuses its control.
2. **Input Control:** Follows the unified state machine (`Rest` control border $\to$ `Hover` border over `dur-micro` $\to$ `Focus/Open` instant `0 ms` `accent-focus` border and ring $\to$ `Invalid` instant `danger` border and ring). Every rest **control** border MUST reach both APCA `|Lc| >= 30` and WCAG `>= 3:1` after compositing (`15` subtle divider contrast is insufficient). Hover increases neutral border contrast (`|Lc| >= 45` dark / `>= 60` light) without borrowing the accent hue reserved for focus and open states. These contrast floors govern the border's semantic role regardless of token naming.
3. **Optional Description / Format Hint:** Set at step `-1` in secondary ink (`|Lc| >= 60`), bound programmatically to the input.
4. **Inline Validation Error:** Bound programmatically with explicit invalid semantics and structured by the three-part [Error Anatomy](../05-communication/messaging-and-interruption.md) (plain cause, concrete recovery, preserved user input).

### Validation Timing Law

Validating mid-keystroke on a fresh field creates false errors (`"Invalid email"` after typing `"a@"`). Monolith uses asymmetric validation timing:

- **On Entry (First Pass):** Validate **on blur** or **on submit**; never mark a pristine field invalid while the user is still typing.
- **On Recovery (Already Invalid):** Validate **live on every keystroke** so the error clears immediately (`< 100 ms`) once the input becomes valid.
- **Structured Inputs (`NumberField`, `InputOTP`):** Accept pasted text cleanly (stripping spaces and dashes automatically), include steppers where appropriate, and show clear length or range counters instead of silently dropping keystrokes.

## Composite Controls and Dense Shell Protection

### Joined Input Shells (`InputGroup`)
When icons, prefixes, clear buttons, or unit suffixes attach to an input, wrap the assembly in one bordered **Concentric Shell Padding** frame ($b = 1\text{ u}$) with inner input borders removed to avoid double seams. Every internal part shares a `t = 0` baseline, and focusing any internal control activates the outer shell border ([States and Affordances](../05-communication/states-and-affordances.md)).

### Segmented Choices (`ToggleGroup`)
- **Single-select groups:** Slide an elevated Level 1 active pill across a recessed track using `ease-c2` over `dur-md` (`250 ms`), measuring the initial anchor before enabling motion so the pill never flies in on mount.
- **Bare concentric embedding:** Inside an outer tight strip (such as a floating nav bar), drop the redundant outer border and inherit the parent strip's concentric radius directly.
- **Multi-select groups:** Use independent selected fills instead of a single sliding pill so multi-choice controls stay visually distinct from exclusive radio groups.

### Multi-Row Interactive Pickers (`Calendar`, `ColorPicker`)
- **Editorial:** Outer radii (`~40–48 u`) naturally provide generous breathing room around swatch and date grids.
- **Dense:** Evaluate the [Dense Cramping Guard](../02-mathematics/geometry-and-continuity.md) before rounding. Promote to **Card–Panel Padding** ($\lceil R / \gamma \rceil$) and reset nesting only when $P_* < R_{\text{child}} / \gamma$; otherwise keep the concentric solve, including at equality.
- **Inline vs. Floating Material:** Inline calendars and color pickers sit on opaque `Surface 2`. Floating `DatePicker` and `DateRangePicker` popups use **Frosted Readability Glass** over solid page ground, stepping down to opaque `Surface 3` inside an active frosted modal or drawer.
- **Narrow Direct-Touch Containers (`Calendar`):** Whenever a touch container is narrower than seven minimum touch columns ($7 \times S_{\text{touch-min}}$; see [Web and React Binding](../07-bindings/web-and-react.md) for the Web proxy), keep full touch cell size and enable bounded horizontal scroll with edge fades and unclipped focus rings.

### Time Dial (`TimePicker`)
Users pick time on side-by-side wheels (hours, minutes, and period for 12-hour clocks):

- **Three rows, one value:** Each wheel shows three rows with a single center band spanning all wheels; the row on the band is the selected value, framed by one row above and one below.
- **Cylinder presentation:** Rows flanking the band tilt and dim as a passive scroll-linked effect, collapsing to a flat list under reduced motion without intercepting native wheel or touch scroll.
- **Native scroll and commit:** Scrolling snaps natively one row at a time and updates the value only on settled rows. Turning a wheel keeps the picker open; clicking or tapping a row selects it immediately (selecting a minute in 24-hour mode or period in 12-hour mode also closes the picker).
- **Keyboard navigation:** Focused wheels step one row on Arrow keys, three rows on Page Up/Down, and to either end on Home/End.
- **Scrollbar placement:** Hours places its scrollbar on the start edge and minutes on the end edge, hidden until hover or scroll; period has none. Center the outer track inside the popup's interior padding beside the band whenever padding fits the track plus safe edges on both sides; in tighter dials keep the track inside its column. Both placements obey the [Scrollbar Safe Zone](data-media-and-content.md#code-surfaces-and-corner-safe-scrollbars).

## Form Composition and Cognitive Pacing

- **Chunking by Cowan's limit:** Divide long forms into titled sections of `3–5` fields separated by Level 3 (`block`) gaps, with Level 2 (`sibling`) gaps between fields inside a section.
- **Single-column default:** Default to one vertical column inside the `<= 72 ch` reading measure. Place fields side-by-side ONLY for indivisible pairs (First + Last Name, City + Postal Code, Start + End Date) and stack them into one column at $W_{\min} = 360\text{ u}$.
- **Explicit Optionality:** Mark the minority set: label optional fields (`"(optional)"`) when most fields are required, or required fields when most are optional. Keep optional and required labels localizable instead of hardcoding English strings or bare unlabeled asterisks.

## Related

- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
