# Input and Forms

Forms are the highest-friction transaction surfaces in software: every field demands attention, memory, motor precision, and error resilience. Monolith designs form controls to feel predictable across densities, forgiving during entry, and unbreakable down to the compact $W_{\min} = 6M = 360\text{ u}$ floor.

---

## Ergonomic Sizing and Viewport-Independent Control Typography

Interactive fields MUST remain stable regardless of container width so muscle memory and visual density never drift when a window resizes:

- **Heights bind to harmonic fractions of $M = 60\text{ u}$:** Editorial (`sm = 40 u`, `md = 45 u`, `lg = 48 u`) and Dense (`sm = 24 u`, `md = 30 u`, `lg = 36 u`), with a separate effective hit area enforcing the $L_{\text{hand}} = 9.6\text{ mm}$ anatomical touch floor when measurable, otherwise the binding proxy ([Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md), [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)).
- **Typography locks at $t = 0$:** Every input value, placeholder, label, prefix, suffix, and inline caption evaluates at $t = 0$ (`15.00 u` / `12.59 u` Editorial; `12.59 u` / `12.00 u` Dense), preventing field text from expanding into tight control ceilings on wide monitors ([Typography and Reading](../02-mathematics/typography-and-reading.md)).
- **Horizontal slot widths bind to character advances (`ch`), never raw pixels:** Draft slots inside tag inputs reserve `>= 6 ch`; single-date pickers reserve `>= 22 ch`; date-range pickers reserve `>= 28 ch`; anchored picker and select overlays size within `[20 ch, 72 ch]`.

---

## Semantic Field Wiring and Validation Timing

Every input control MUST live inside a structured **Field** unit pairing four roles:

1. **Visible Label (Mandatory):** Always visible *outside* the input boundary (never replaced solely by a vanishing placeholder, which destroys Cowan working memory the instant the user starts typing). Clicking or tapping the label focuses the bound control.
2. **Input Control:** Carries the unified focus/border state contract (`Rest` subtle border $\to$ `Hover` strong border over `dur-micro` $\to$ `Focus/Open` instant `0 ms` `accent-focus` border and ring $\to$ `Invalid` instant `danger` border and ring). A subtle **control** border must still reach `|Lc| >= 30` after compositing; the `15` divider floor is insufficient. Hover increases neutral border contrast without borrowing the accent reserved for focus/open. The role, not a particular CSS variable name, is normative.
3. **Optional Description / Format Hint:** Positioned at `-1` step with secondary ink (`|Lc| >= 60`), linked programmatically to the input.
4. **Inline Validation Error:** Linked programmatically with explicit invalid semantics, following the three-clause [Error Anatomy](../05-communication/messaging-and-interruption.md) (cause + concrete recovery + effort preservation).

### Validation Timing Law

Premature validation ("Invalid email" while the user is still typing `"a@"`) triggers false alarms and breaks flow. Monolith mandates asymmetric validation timing:

- **On Entry (First Pass):** Validate **on blur** (when the user leaves the field) or **on submit**. Never mark a pristine field invalid mid-keystroke.
- **On Recovery (Already Invalid):** While an invalid field is being corrected, validate **live on every keystroke** so the error state clears immediately (`< 100 ms`) once the input becomes valid.
- **Hard Format Constraints (Numeric / OTP / Bounded Length):** For structured inputs like `NumberField` or `InputOTP`, provide forgiving paste support (stripping spaces/dashes automatically), stepper controls, and clear character/range counters rather than silently rejecting keystrokes without explanation.

---

## Composite Controls and Dense Shell Protection

### Joined Input Shells (`InputGroup`)
When icons, currency prefixes, clear triggers, or unit suffixes attach directly to an input, wrap the entire assembly in one bordered **Concentric Shell Padding** frame (border thickness $b = 1\text{ u}$) with internal input borders stripped to prevent doubled seams. All internal elements share a single `t = 0` baseline, and focus on any internal part elevates the outer shell border ([States and Affordances](../05-communication/states-and-affordances.md)).

### Segmented Choices (`ToggleGroup`)
- **Single-select segmented controls:** Render an elevated Level 1 active pill sliding across a recessed track via `ease-c2` minimum-jerk over `dur-md` (`250 ms`), resolving initial anchor geometry before enabling motion so the pill never flies in on mount.
- **Bare concentric embedding:** When placed inside an outer tight strip (such as a floating navigation bar), the segmented group adopts bare mode, dropping its redundant outer border and inheriting the parent strip's exact concentric radius directly.
- **Multi-select groups:** Switch automatically from a single sliding pill to independent selected fills so users never confuse multi-choice toggles with exclusive radio switches.

### Multi-Row Interactive Pickers (`Calendar`, `ColorPicker`)
Complex pickers contain dense internal grids of fixed-size swatches or date cells:
- **Editorial:** Outer radius (`~40–48 u`) accommodates generous interior breathing room naturally.
- **Dense:** Because outer radius caps near `17 u`, strict concentric back-solving around fixed inner controls can crush outer shell padding below internal row gaps. Multi-row panels MUST trigger the **Dense Cramping Guard** ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)), promoting to **Card–Panel Padding** ($\lceil R / \gamma \rceil$) with a concentric context reset.
- **Inline vs. Floating Material:** Inline calendars and pickers placed inside a page card rest on opaque `Surface 2`. When opened inside a floating `DatePicker` or `DateRangePicker` popup over solid page ground, they adopt **Frosted Readability Glass**, stepping down automatically to opaque `Surface 3` if opened inside an already frosted modal or drawer.
- **Narrow Direct-Touch Containers (`Calendar`):** When a direct-touch container is narrower than seven minimum touch columns ($7 \times S_{\text{touch-min}}$; for example, `308 px` under the Web binding's `44 px` proxy), `Calendar` preserves the full touch target without shrinking cells below the active platform floor, enabling bounded internal horizontal scrolling with directional edge-fade cues and unclipped keyboard focus rings ([Web and React Binding](../07-bindings/web-and-react.md)).

---

### Time Dial (`TimePicker`)
A time is chosen on a dial of side-by-side wheels (hours, minutes and, in a 12-hour clock, period), not on a flat list:

- **Three rows, one value:** Each wheel shows exactly three rows. The row resting on a single center band, which spans all wheels, is the value; one row remains visible above and one below it.
- **Cylinder reading:** Rows beside the band tilt away and dim, and rows further out are invisible, so the wheel reads as a turning cylinder. The tilt is a scroll-linked presentation effect: it is driven by the scroll position, collapses to a flat list under reduced motion, and never intercepts the wheel or touch scroll.
- **Native scroll, row snapping:** Scrolling is native and snaps one row at a time; the value is taken from the row a scroll settles on, never from intermediate rows. Turning the dial updates the value and leaves the picker open; pressing a row selects it at once, and pressing a minute in a 24-hour clock or a period in a 12-hour clock also closes the picker.
- **Keyboard:** A focused wheel moves one row with the arrow keys, three rows with Page Up and Page Down, and to its ends with Home and End.
- **Scrollbar placement:** The hours wheel keeps its scrollbar on the start side and the minutes wheel on the end side, hidden until hover or scroll; the period wheel has none. An outer track sits centered in the popup's interior padding, beside the band and never on it, whenever that padding can hold a track plus its safe edge on both sides; in a denser dial whose padding cannot, the track stays inside its column. The track follows the [Scrollbar Safe Zone](data-media-and-content.md#code-surfaces-and-corner-safe-scrollbars) rule.

## Form Composition and Cognitive Pacing

- **Chunking by Cowan's limit:** Group related fields into clear titled sections of `3–5` inputs separated by Level 3 (`block`) rhythm, with Level 2 (`sibling`) gaps between fields inside a group.
- **Single-column default:** Prefer single-column vertical forms constrained within reading measure (`<= 72 ch`). Place fields side-by-side ONLY when they form one indivisible semantic unit (such as First + Last Name, City + Postal Code, or Start + End Date) and collapse to one column at $W_{\min} = 360\text{ u}$.
- **Explicit Optionality:** When most fields are required, mark only the rare optional fields explicitly (`"(optional)"`); when most fields are optional, mark only the required fields. Field labels MUST expose localizable optional and required marker text so products never rely on hardcoded untranslatable strings or a bare unlabeled asterisk.

---

## Related

- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
