# Universal Accessibility

Accessibility in Monolith is built directly into the unit system, contrast locks, focus geometry, and keyboard contracts.

## Perceptual Contrast and Legibility Guarantees

Every Monolith interface MUST uphold five visual floors ([Color and Perception](../03-physics/color-and-perception.md), [Typography and Reading](../02-mathematics/typography-and-reading.md)):

1. **Primary text & headings:** APCA $|L_c| \ge 75$ (preferred $\ge 90$) and WCAG 2.2 SC 1.4.3 `>= 4.5:1` across `Surface 1`, `Surface 2`, and `Surface 3`.
2. **Secondary copy & inactive labels:** APCA $|L_c| \ge 60$ and WCAG 2.2 SC 1.4.3 `>= 4.5:1` across all three surface tiers.
3. **Muted metadata & placeholders:** APCA $|L_c| \ge 45$ and WCAG 2.2 SC 1.4.3 `>= 4.5:1` on shipped neutral surfaces, paired with the size floor $s \ge M / 5 = 12.00\text{ u}$.
4. **Interactive borders, icons, and focus contours:** Non-text control boundaries and passive icons $|L_c| \ge 30$ (shipped control borders also clear WCAG 2.2 SC 1.4.11 `>= 3:1`), interactive icons $|L_c| \ge 45$ (preferred $\ge 60$, [Iconography](../02-mathematics/iconography-and-symbols.md)), and keyboard focus contours $|L_c| \ge 48$ (dark) and $|L_c| \ge 58$ (light) evaluated on `Surface 3`.
5. **Non-chromatic redundancy:** No state, error, selection, or status indicator MAY rely on hue alone.

**Disabled Control Exemption:** Matching WCAG 2.2 SC 1.4.3 and SC 1.4.11, non-interactive `Disabled` controls attenuated to $\gamma^{-n} \approx 0.35$ opacity ([States and Affordances](../05-communication/states-and-affordances.md)) are exempt from active text and border contrast floors (`|Lc| ≈ 18–43` across polarities). Avoid disabling primary actions without proximate explanation, and never place essential pricing, legal, or recovery text inside disabled controls.

## Geometric Focus Architecture

Standard rectangular outlines clash with superellipse corners, and reusing elevation shadows for focus erases depth. Monolith defines **two curvature-preserving focus patterns**, both rendered **instantaneously (`0 ms`, zero ramp)** on keyboard focus:

### 1. Outward Superellipse Focus Ring (Standalone Controls)

Use for buttons, switches, checkboxes, sliders, pill tabs, text inputs, and standalone interactive cards. Keyboard focus draws a `2 u` high-contrast (`accent-focus`) cubic superellipse ring at a `2 u` outward offset outside the element's boundary without touching its elevation shadow.

To stay optically parallel along every $45^\circ$ diagonal, the focus ring applies the **exact inverse of concentric nesting** ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)):

$$R_{\text{focus}} = R_{\text{el}} + \gamma \cdot \text{offset}$$

Native replaced text-entry controls that cannot host an outward superellipse ring fall back to a `2 u` native outline at `2 u` offset in `accent-focus`.

### 2. Unified Inset Superellipse Contour (Directional Lists and Rows)

Use for menu items, select options, combobox rows, command palette entries, sidebar items, tree nodes, property-inspector rows, and data-table rows. Monolith traces the row's superellipse outline inward so selection and focus follow curved corners cleanly:

- **Highlighted / Active Pointer Row:** Subtle accent tint ($2^{-n} = 12.5\%$ accent into `Surface 3`) paired with a `1 u` inset superellipse contour at `50%` (`1/2`) `accent-focus`. This `50%` contour reinforces pointer hover only; it is not a focus contour and never replaces the state tint or non-chromatic selection mark.
- **Keyboard Focus:** Full APCA-verified `2 u` `accent-focus` inset superellipse contour drawn inside the row's existing footprint with zero layout shift.
- **Destructive Row:** Switches to semantic danger fill and border on highlight, stepping up to a full `2 u` high-contrast danger contour on keyboard focus.

## Keyboard Topology and Focus Management

Every pointer or touch capability MUST be fully operable by keyboard alone under three structural rules:

1. **Landmark Architecture:** Expose semantic landmarks (primary navigation, main workspace, complementary inspector, search, footer) so assistive technology users can jump directly across regions.
2. **Roving Focus for Composite Widgets:** Multi-item composite widgets (`Calendar` grids, `TreeView` hierarchies, interactive `DataTable` grids exposed as `role="grid"` including header controls, `Tabs`, `RadioGroup`, `Toolbar`, `Menubar`, and `ToggleGroup`) expose **exactly one tab stop** in the page's outer `Tab` sequence. Inside the widget, arrow keys, `Home`/`End`, and `PageUp`/`PageDown` move focus across items (including across calendar months and tree levels).
   - A semantic table (`role="table"`) is not an interactive grid. Read-only cells add no tab stops; independent header controls stay in natural Tab order, and if rows form a roving group, the body adds exactly one stop. In an editable grid, entering edit mode moves focus into the editor and leaving restores cell navigation.
3. **Deterministic Overlay Lifecycle:**
   - Opening a modal dialog, drawer, or command palette moves focus inside, **traps keyboard focus**, and marks background content inert.
   - `Escape` dismisses only the topmost layer. Follow [Overlays and Depth](../06-patterns/overlays-and-depth.md) for focus handling: leave focus untouched when the layer never took focus, return to the trigger when it did, honor deliberate transfers, and apply the separate `Toast` rule.
   - Collapsed controls (folded navigation slots, collapsed accordion or tree subtrees) MUST be non-focusable and hidden from the accessibility tree. Scrollable content stays focusable and MUST scroll into view on focus.

## Semantic Contracts and Screen-Reader Clarity

- **Automatic Field Association:** Bind every input programmatically to its visible label, optional description, and live validation error. Activating a label focuses its input reliably, and invalid states expose machine-readable invalidity linked to corrective text.
- **Polite vs. Assertive Live Regions:** Announce routine status updates (toast confirmations, saves, filter counts) politely once the current speech finishes; announce critical errors and security alerts assertively.
- **Label-Name Alignment:** For voice control, every button or link's programmatic accessible name MUST begin with or contain its exact visible label.
- **Structured Data Semantics:** Tables expose column/row header scopes and sort state (`ascending`, `descending`, `none`); calendar cells announce full human-readable dates instead of bare day numbers (`"15"`).

## User-Preference Adaptation Invariants

| User Preference | Mandatory Monolith Response |
| :--- | :--- |
| **Reduced Motion** | Suppress all spatial translation, scale zoom, spring bounce, and rubber-band deflection; resolve with no visible interpolated motion or via gentle zero-displacement opacity fades while keeping completion callbacks active (bindings document any sub-frame callback-preservation duration in Part VII, [Binding Contract](../07-bindings/binding-contract.md) and [Web and React Binding](../07-bindings/web-and-react.md)) |
| **Reduced Transparency** | Collapse Clear and Frosted optical glass to opaque `Surface 2` (or `Surface 3` when nested) with blur and refraction disabled while keeping shadows and borders; platforms lacking a native query MUST provide an explicit application toggle producing the same opaque collapse |
| **Increased Contrast** | Raise primary text toward $\|L_c\| \ge 90$, raise subtle borders to $\|L_c\| \ge 45$, and reinforce translucent state tints with crisp high-contrast contours |
| **Forced Colors / System Palette** | Defer surface, ink, and focus colors to system semantic tokens while preserving `2 u` focus contour geometry |
| **Text / Angular Magnification (up to `200%`)** | Reflow layouts without horizontal document overflow or colliding baselines: cap reading measures at available width, scale line boxes, re-evaluate intrinsic grids, and let text-bearing controls grow vertically (`min-height`). Confine any unavoidable 2D scroll inside the affected widget while keeping $t(W)$ container-width driven. |

## Related

- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
- [Color and Perception](../03-physics/color-and-perception.md)
- [Pointing and Motor Control](pointing-and-motor-control.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Overlays and Depth](../06-patterns/overlays-and-depth.md)
