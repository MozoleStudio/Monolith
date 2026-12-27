# Data, Media, and Content

Information-rich views (tables, hierarchical trees, property inspectors, code listings, telemetry cards, and media frames) stress alignment, legibility, and corner geometry simultaneously. Poor alignment, jittering digits, clipped corners, and missing lifecycle states degrade comprehension quickly at high density.

---

## High-Density Data Tables (`DataTable`)

Apply the [semantic table or interactive grid keyboard contract](../04-human/universal-accessibility.md) according to the exposed role. Tables exist for rapid cross-row comparison and exact scanning:

1. **Alignment by Data Type:** Start-align text and categorical labels (right in RTL); **right-align all numeric quantities, currencies, durations, and percentages** paired unconditionally with **tabular lining numerals (`tabular-nums`)** so decimal points and magnitude columns stack vertically down the entire column.
2. **Sticky Opaque Headers:** Column headers anchor at spatial rank `Sticky` (`1`) on opaque `Surface 2` so scrolled rows never bleed visually through column titles. Sortable headers expose explicit programmatic sort direction (`ascending`, `descending`, `none`) and crisp non-chromatic directional glyphs.
3. **Full-Row Selection and Focus:** Selecting or keyboard-focusing a row illuminates the **entire row** using the unified inset superellipse contour (subtle $2^{-n} = 12.5\%$ accent tint on selection; crisp `2 u` `accent-focus` inset contour on keyboard focus), never an isolated single-cell edge tick that gets lost across wide horizontal rows.
4. **Bounded Horizontal Scroll:** Wide tables MUST reside inside an internally scrollable container bounded to `100%` of its parent width so narrow $W_{\min} = 360\text{ u}$ viewports NEVER suffer outer document horizontal overflow. Keep the primary identifying column visible or scrollable with clear edge affordance.

---

## Hierarchical Views (`TreeView`, `PropertyInspector`, `Accordion`)

Structured hierarchies share one unified geometric and kinematic contract:

- **Concentric Row Containment:** Every expandable row uses border-aware concentric nesting and directional inset focus contours so hovered, selected, and focused rows stay optically parallel inside their outer panel.
- **Unified Expansion Kinematics:** `Accordion` disclosures, `PropertyInspector` sections, and `TreeView` subtrees share identical expansion timing (`dur-md = 250 ms`, `ease-n3` or critically damped spring) so hierarchies breathe with one consistent mechanical cadence. Hover lightness shifts remain crisp at `dur-micro` (`100 ms`).
- **Collapsed Inertness:** Hidden rows inside collapsed ancestors MUST be marked non-focusable and excluded from the accessibility tree so keyboard traversal skips collapsed subtrees.
- **Keyboard Navigation:** Trees expose single-tab-stop roving focus (`Up/Down` move across visible rows, `Right` expands a closed branch or moves to its first child, `Left` collapses an open branch or moves to its parent, `Home/End` jump to bounds).

---

## Code Surfaces and Corner-Safe Scrollbars

Monospace listings and scrollable rounded panels face a recurring geometric collision: scrollbars and preformatted code text frequently stretch straight into curved superellipse corners and clip.

- **Scrollbar Corner Clearance (`ScrollArea`):** Every vertical and horizontal scrollbar track inside a rounded surface of radius $R$ MUST inset both track endpoints inward by at least $\lceil C(R) \rceil = \lceil R(1 - 2^{-1/3}) \rceil$ ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)).
- **Header-Aligned Code Scrollbars (`CodeBlock`):** Apply identical safe horizontal and vertical padding ($\ge \lceil C(R) \rceil$) to both the code block's title/copy header and the container wrapping its horizontally scrolling body so the horizontal scrollbar aligns with the code column rather than bleeding outward into the bottom curved corners.
- **Scrollbar Safe Zone (`ScrollArea`):** A track is never flush with the host edge: it sits at least $M/15$ (`4 u`) inside it, and at least $\lceil C(R) \rceil$ inside a rounded host of radius $R$. While content overflows, the viewport reserves a gutter of one track width plus both edge offsets on the scrolling axis so a track never lies on top of content; with no overflow no gutter is reserved and layout does not shift. Every consumer (listboxes, pickers, tables, code surfaces) uses this rule. When a track lies within a rounded host's corner zone ($d < R$), where $d$ is the track's outer-edge distance from the host boundary and $d_i = \max(0, d - b)$ is its distance inward from the inner border boundary ($R_i = R - b$), its two ends inset past that boundary by $b + \lceil R_i - \sqrt[3]{R_i^3 - (R_i - d_i)^3} \rceil + M/15$ (with $M/15 = 4\text{ u}$, capped at $\lceil R \rceil$, returning `0` once $d \ge R$ on the straight wall) and never less than $\lceil C(R) \rceil$, keeping margin inside both native superellipse and circular fallback corners.
- **No Native Scrollbars:** An interface that adopts the Monolith scrollbar contract paints no browser scrollbar anywhere. Scrollers that wrap their content (`ScrollArea`) draw their own track; every other scroller, including the page and text areas, is hidden natively and tracked by a single shared scrollbar overlay host on the same safe-zone geometry, shown while scrolling and when the pointer nears the scroller's end edge, unless the interface or an individual scroller opts back into native scrollbars (see [Web and React Binding](../07-bindings/web-and-react.md)).
- **Standalone Rounded Scroll Hosts:** A `ScrollArea` that owns its own rounded outline insets its content by $\lceil C(R) \rceil$ on every side, so nested bordered rows are not cut by the host's corner mask. A borderless (`flush`) scroll area owns no outline and adds no inset.
- **Single-Line Header Inset (`CodeBlock`):** The vertical inset of a one-line header is the corner clearance $\lceil C(R) \rceil$; the $P_{\text{md}} = \lceil R / \gamma \rceil$ block inset applies to the code body, which holds rectangular content.
- **Never wrap code lines destructively by default:** Preserve code formatting inside horizontal scroll bounds (with optional explicit wrap toggle) and always supply a one-action `Copy` control that confirms visually within `< 100 ms`.

---

## Media Framing and Aspect Integrity (`MediaFrame`, `Avatar`, `Carousel`)

- **Corner-Safe Clipping:** Media containers apply the exact hyperbolic superellipse radius $R(S_0)$ from their layout box. Any overlaid caption, duration badge, or playback control inside a media frame MUST inset from the edges by at least $\lceil C(R) \rceil$ (or follow exact concentric nesting inside the frame's inner padding) and sit over a localized $C^2$ gradient scrim guaranteeing APCA $|L_c| \ge 75$ legibility regardless of image brightness.
- **Aspect-Ratio Reservation (Zero Layout Shift):** All images, videos, and embedded media MUST reserve their aspect ratio prior to asset decoding so surrounding prose and controls never jump when media arrives ([Cognition and Attention](../04-human/cognition-and-attention.md)).
- **Carousel Overscroll:** Horizontal media carousels use direct 1:1 pointer/touch tracking with hyperbolic rubber-band edge resistance ($D = 2M = 120\text{ u}$) and critically damped spring snaps to slide boundaries, always exposing explicit keyboard/button next-previous controls alongside gesture swiping.
- **Carousel Control Placement:** Previous/next controls never cover slide content. By default they sit in a control row beneath the viewport, together with the pagination dots, so text and interactive slide content keep the full slide width at $360\text{ u}$ and the coarse-pointer floor is met without negotiating with the slide. A binding MAY float them over the slide only for full-bleed media, where there is no text to cover; that placement is an explicit opt-in.

---

## Complete Five-State Content Lifecycle

Every asynchronous data view MUST explicitly design all **five lifecycle states** rather than only the populated ideal state:

| Lifecycle State | Temporal / Trigger Rule | Mandatory Behavior |
| :--- | :--- | :--- |
| **1. Loading** | Local pending at `400 ms` Doherty hysteresis; structural at `1 s` (immediate structural feedback allowed for known loads over `1 s`) | Render structural `Skeleton` silhouettes matching the exact destination geometry, row pitch, and superellipse radii, preventing layout jump on arrival |
| **2. Populated** | Normal steady state | Full interactive view honoring density profile, alignment, and `60–72 ch` prose measure |
| **3. Empty (`EmptyState`)** | Zero matching records or first-run canvas | Never leave a blank void; present a calm centered explanation stating *why* it is empty and one clear primary action (`Create first item` or `Reset filters`) |
| **4. Partial / Degraded** | Offline cache, truncated stream, or partial failure | Render all valid data that arrived; attach a calm inline or Region `Alert` noting the missing subset with one-step `Retry` |
| **5. Error** | Complete fetch failure | Apply full three-clause [Error Anatomy](../05-communication/messaging-and-interruption.md): clear cause, direct recovery action, and preserved user filters/query state |

---

## Related

- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
