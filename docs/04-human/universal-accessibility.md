# Universal Accessibility

Monolith builds accessibility into its geometry, contrast, and input contracts. When geometry respects visual angle and hand anatomy, color enforces APCA polarity contrast automatically, and interaction contracts treat keyboard, pointer, touch, and assistive technologies as equals, accessibility holds throughout the interface.

---

## Perceptual Contrast and Legibility Guarantees

Every interface built on Monolith MUST uphold five non-negotiable visual floors ([Color and Perception](../03-physics/color-and-perception.md), [Typography and Reading](../02-mathematics/typography-and-reading.md)):

1. **Primary text & headings:** APCA $|L_c| \ge 75$ (preferred $\ge 90$) across `Surface 1`, `Surface 2`, and `Surface 3`.
2. **Secondary copy & inactive labels:** APCA $|L_c| \ge 60$ across all three surface tiers.
3. **Muted metadata & placeholders:** APCA $|L_c| \ge 45$, paired with the invariant legibility size floor $s \ge M / 5 = 12.00\text{ u}$.
4. **Interactive borders, icons, and focus contours:** Non-text control boundaries and passive icons $|L_c| \ge 30$, interactive icons $|L_c| \ge 45$ (preferred $\ge 60$, [Iconography](../02-mathematics/iconography-and-symbols.md)); keyboard focus contours $|L_c| \ge 48$ (dark polarity) and $|L_c| \ge 58$ (light polarity) evaluated against `Surface 3`.
5. **Non-chromatic redundancy:** No state, error, selection, or status indicator MAY rely on hue alone.

---

## Geometric Focus Architecture

Standard rectangular focus outlines clash against cubic superellipse corners, and overwriting elevation shadows to draw focus strips away spatial depth. Monolith specifies **two purpose-built, curvature-preserving focus patterns**, both rendered **instantaneously (`0 ms`, zero color ramp)** whenever keyboard focus lands on a control:

### 1. Outward Superellipse Focus Ring (Standalone Controls)

Used for buttons, switches, checkboxes, sliders, pill tabs, text inputs, and standalone interactive cards. On keyboard focus, a `2 u` high-contrast (`accent-focus`) cubic superellipse contour renders at a `2 u` outward offset outside the element's boundary without disturbing its elevation shadow.

To remain optically parallel to the control's outer curve along every $45^\circ$ diagonal, the focus ring applies the **exact inverse of the concentric nesting law** ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)):

$$R_{\text{focus}} = R_{\text{el}} + \gamma \cdot \text{offset}$$

For native replaced text-entry surfaces that cannot host a custom outward superellipse ring, the platform binding falls back to a native `2 u` outline at `2 u` offset in `accent-focus`.

### 2. Unified Inset Superellipse Contour (Directional Lists and Rows)

Used for menu items, select options, combobox rows, command palette entries, sidebar items, tree nodes, property-inspector rows, and data-table rows. Straight vertical side-bars fight curved corners and wrap awkwardly around superellipses. Instead, Monolith traces the row's exact superellipse perimeter *inward*:

- **Highlighted / Active Pointer Row:** Subtle accent-tinted surface blend ($2^{-n} = 12.5\%$ accent into `Surface 3`) paired with a `1 u` inset superellipse contour at $50\%$ (`1/2`) `accent-focus`.
- **Keyboard Focus:** Full APCA-verified `2 u` `accent-focus` inset superellipse contour drawn inside the row's existing footprint so layout dimensions never shift by even a single unit.
- **Destructive Row:** Switches automatically to semantic danger fill and border when highlighted, upgrading to a full `2 u` high-contrast danger ink contour on keyboard focus.

---

## Keyboard Topology and Focus Management

Every interactive capability reachable by pointer or touch MUST be equally operable by keyboard alone, following three structural laws:

1. **Landmark Architecture:** Every screen exposes clear semantic landmarks (primary navigation, main workspace, complementary inspector, search, footer) so assistive technology users can jump directly across regions without linear tabbing.
2. **Roving Focus for Composite Widgets:** Multi-item composite widgets (`Calendar` grids, `TreeView` hierarchies, interactive `DataTable` grids including header controls, `Tabs`, `RadioGroup`, `Toolbar`, `Menubar`, and `ToggleGroup`) expose **exactly one tab stop** in the page's outer `Tab` sequence. Once inside the widget, directional arrow keys, `Home`/`End`, and `PageUp`/`PageDown` move focus across items (crossing month boundaries in calendars and parent-child levels in trees) without forcing users to press `Tab` dozens of times across dense screens.
   - A semantic table is not a grid. Read-only cells add no tab stops. Independent header controls retain natural Tab order; if rows form a roving group, the body adds exactly one stop. In an editable grid, entering edit mode transfers focus to the editor and leaving it restores cell navigation.
3. **Deterministic Overlay Lifecycle:**
   - Opening a modal dialog, drawer, or command palette moves focus into the overlay and **traps keyboard focus** inside it while marking background content inert.
   - Pressing `Escape` (or activating an explicit dismiss control) closes the topmost overlay layer and **returns focus to the exact control that opened it**. If that control was removed, use the nearest surviving logical sibling or section heading. The non-modal ephemeral `Toast` is exempt from this return rule ([Overlays and Depth](../06-patterns/overlays-and-depth.md)): it restores the previous working focus, falling back into the topmost modal only when that target is no longer focusable and a modal is open; no focus fallback is guaranteed when no modal is open.
   - Visually collapsed or off-screen controls (such as folded navigation slots or collapsed accordion/tree subtrees) MUST be marked non-focusable and hidden from the accessibility tree so keyboard focus never vanishes into invisible space.

---

## Semantic Contracts and Screen-Reader Clarity

- **Automatic Field Association:** Every input control MUST bind programmatically to its visible label, optional helper description, and live validation error announcement. Activating a field label focuses its control reliably; invalid states expose explicit machine-readable invalidity and bind directly to the corrective error text.
- **Live Announcements Without Interruption:** Non-critical status updates (toast confirmations, background saves, filter result counts) announce politely once the user's current utterance finishes; critical errors and security alerts announce assertively.
- **Readable Names Matching Visible Labels:** For voice-control users, every button or link's programmatic accessible name MUST begin with or contain its exact visible label text.
- **Clean Structural Data:** Tables expose explicit column/row header scopes and sort direction (`ascending`, `descending`, `none`); calendar grid cells announce complete human-readable dates rather than bare numerals (`"15"`).

---

## User-Preference Adaptation Invariants

An accessible interface yields immediately to the person's declared sensory and motor needs:

| User Preference | Mandatory Monolith Response |
| :--- | :--- |
| **Reduced Motion** | Suppress all spatial translation, scale zoom, spring bounce, and rubber-band deflection; resolve to immediate state change (completion callbacks preserved per binding, see [Web and React Binding](../07-bindings/web-and-react.md)) or gentle zero-displacement opacity fades |
| **Reduced Transparency** | Replace all Clear and Frosted optical glass with opaque `Surface 2` (or `Surface 3` when nested), disabling backdrop blur/refraction while preserving elevation shadows and crisp borders |
| **Increased Contrast** | Raise primary text toward $\|L_c\| \ge 90$, strengthen subtle structural borders to $\|L_c\| \ge 45$, and replace translucent state tints with crisp high-contrast contours |
| **Forced Colors / System Palette** | Defer surface, ink, and focus colors to system semantic palette tokens while preserving `2 u` focus contour geometry so focus never disappears |
| **Text / Angular Magnification (up to `200%`)** | All layouts MUST reflow without horizontal overflow or overlapping baselines, because reading measures (`ch`), line boxes, and container-local $t(W)$ adapt directly to enlarged type |

---

## Related

- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
- [Color and Perception](../03-physics/color-and-perception.md)
- [Pointing and Motor Control](pointing-and-motor-control.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Overlays and Depth](../06-patterns/overlays-and-depth.md)
