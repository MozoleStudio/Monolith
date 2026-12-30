# Data, Media, and Content

Information-dense views (tables, trees, inspectors, code listings, media frames) test alignment, legibility, and corner geometry at once. Monolith keeps high-density data scannable down to $360\text{ u}$ with clean tabular alignment, corner-safe scrollbars, and complete asynchronous lifecycles.

## High-Density Data Tables (`DataTable`)

Follow the [semantic table or interactive grid keyboard contract](../04-human/universal-accessibility.md) matching the table's exposed role:

1. **Alignment by Data Type:** Start-align text and categories (right in RTL). **Right-align all numbers, currencies, durations, and percentages** with **tabular lining numerals (`tabular-nums`)** so decimal points and magnitudes align cleanly down every column.
2. **Sticky Opaque Headers:** Anchor headers at rank `Sticky` (`1`) on opaque `Surface 2` so scrolled rows never bleed behind titles. Sortable headers expose programmatic sort state (`ascending`, `descending`, `none`) paired with non-chromatic directional glyphs.
3. **Full-Row Selection and Focus:** Selecting or focusing a row highlights the **entire row** with the unified inset superellipse contour ($2^{-n} = 12.5\%$ accent tint on selection; `2 u` `accent-focus` inset contour on keyboard focus), keeping state clear across wide rows.
4. **Bounded Horizontal Scroll:** Wide tables live inside an internally scrollable container capped at `100%` of parent width so $W_{\min} = 360\text{ u}$ viewports never suffer document-level horizontal overflow.

## Hierarchical Views (`TreeView`, `PropertyInspector`, `Accordion`)

- **Concentric Row Containment:** Expandable rows use border-aware concentric nesting and directional inset contours so hovered, selected, and focused states stay parallel to their outer panel.
- **Unified Expansion Kinematics:** `Accordion`, `PropertyInspector`, and `TreeView` share one Engine 2 expansion cadence (`dur-md = 250 ms`, `ease-n3`), with crisp hover transitions at `dur-micro` (`100 ms`).
- **Collapsed Inertness:** Hidden rows inside collapsed ancestors MUST be marked non-focusable and excluded from the accessibility tree so keyboard navigation skips closed branches.
- **Keyboard Navigation:** Trees expose single-tab-stop roving focus (`Up/Down` move across visible rows; `Right` expands or enters first child; `Left` collapses or returns to parent; `Home/End` jump to bounds).

## Code Surfaces and Corner-Safe Scrollbars

Scrollbar tracks and preformatted code blocks must clear superellipse corners cleanly without clipping or sitting on top of content.

### Corner-Safe Inset Rules
- **Standalone rounded `ScrollArea`:** Any `ScrollArea` owning its own rounded outline of radius $R$ MUST inset both track endpoints by at least $\lceil C(R) \rceil = \lceil R(1 - 2^{-1/3}) \rceil$ ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)), and inset its own content by $\lceil C(R) \rceil$ on all sides so bordered child rows are not clipped by the corner mask. A borderless (`flush`) scroll area owns no outline and adds no inset.
- **Code surfaces (`CodeBlock`):** Match inline horizontal padding across both the title/copy header and the scrolling code body at $P_{\text{lg}} = R$ so the horizontal scrollbar aligns cleanly with the code column. On the vertical axis, the single-line header uses $\lceil C(R) \rceil$ while the rectangular code body uses $P_{\text{md}} = \lceil R / \gamma \rceil$. Keep code unwrapped inside horizontal scroll bounds by default (with an optional wrap toggle) and provide a one-action `Copy` button confirming within `< 100 ms`.

### Scrollbar Safe Zone (`ScrollArea`)
Every Monolith scrollbar track (nominal width $M / 10 = 6\text{ u}$) follows three rules:

1. **Edge offset:** Never flush with the container wall. Offset at least $M / 15$ (`4 u`) inside a flat host, and at least $\max(M / 15,\; \lceil C(R) \rceil)$ inside a rounded host of radius $R$.
2. **End inset (recessed child vs. standalone host):**
   - For a recessed child scroller inside an outer rounded host (radius $R$, border $b$), let $d$ be the track's outer-edge distance from the host wall, $d_i = \max(0, d - b)$, and $R_i = R - b$. Inside the corner zone ($d < R$), the host corner-clearance inset is $\min(\lceil R \rceil,\; \max(\lceil C(R) \rceil,\; b + \lceil R_i - \sqrt[3]{R_i^3 - (R_i - d_i)^3} \rceil + M/15))$. Once the track sits on the host's straight wall ($d \ge R$), this host inset is `0` (piecewise; the curve term applies only for $d < R$).
   - Independently, any standalone rounded `ScrollArea` owning its own radius $R$ always maintains track end insets of at least $\lceil C(R) \rceil$.
3. **Overflow gutter (wrapped `ScrollArea`):** While content overflows a wrapped `ScrollArea`, reserve a layout gutter of `trackWidth + 2 × edgeOffset` along the scrolling axis so the track never covers content. When content does not overflow, reserve no idle gutter so static panels keep full width; entering overflow adjusts inline width once by that gutter.

### Platform Scrollbar Replacement
Interfaces adopting the Monolith scrollbar contract hide native platform scrollbars across the page. Wrapped `ScrollArea` components render their own tracks obeying all three Safe Zone rules above. All other scrollers (including the document and textareas) are tracked by one shared transient overlay scrollbar host that applies Rules 1 and 2 without reserving a layout gutter, appearing during active scroll or pointer proximity unless an interface or element opts back into native scrollbars ([Web and React Binding](../07-bindings/web-and-react.md)).

## Media Framing and Aspect Integrity (`MediaFrame`, `Avatar`, `Carousel`)

- **Corner-Safe Clipping:** Media containers resolve their hyperbolic radius $R(S_0)$ from layout bounds. Overlaid captions, duration badges, and playback buttons MUST inset by at least $\lceil C(R) \rceil$ (or follow exact concentric nesting) over a localized $C^2$ gradient scrim guaranteeing APCA $|L_c| \ge 75$ over any image brightness.
- **Aspect-Ratio Reservation:** Images, videos, and embeds MUST reserve their aspect ratio before decoding so surrounding text and controls never jump ([Cognition and Attention](../04-human/cognition-and-attention.md)).
- **Carousel Overscroll:** Track pointer and touch drags 1:1 within bounds, apply hyperbolic rubber-band edge resistance ($D = 2M = 120\text{ u}$) past the first or last slide, and pass visible velocity into the critical spring on release. Always provide explicit Previous/Next buttons alongside swipe gestures.
- **Carousel Control Placement:** Previous/Next buttons never cover slide text. By default they sit in a control row below the viewport alongside pagination dots so slides keep full width at `360 u` and touch floors hold cleanly. Floating controls over the slide is an explicit opt-in reserved strictly for full-bleed media with no text to obscure.

## Complete Five-State Content Lifecycle

Design all **five lifecycle states** for every asynchronous view:

| Lifecycle State | Temporal / Trigger Rule | Mandatory Behavior |
| :--- | :--- | :--- |
| **1. Loading** | Local pending at `400 ms` Doherty hysteresis; structural at `1 s` (known loads over `1 s` may start structural feedback immediately) | Render structural `Skeleton` shapes matching exact destination geometry, row pitch, and corner radii to prevent layout jump |
| **2. Populated** | Normal steady state | Full view honoring active density, alignment, and the `60–72 ch` prose target capped at available width |
| **3. Empty (`EmptyState`)** | Zero matching rows or first run | Replace blank voids with a calm centered message explaining why it is empty plus one primary action (`Create first item` or `Reset filters`) |
| **4. Partial / Degraded** | Offline cache, truncated stream, or partial fault | Display all valid arrived data alongside a calm inline or Region `Alert` naming the missing subset with one-step `Retry` |
| **5. Error** | Complete fetch failure | Apply full three-clause [Error Anatomy](../05-communication/messaging-and-interruption.md): plain cause, concrete recovery action, and preserved user query or filter state |

## Related

- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Time and Feedback](../04-human/time-and-feedback.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
