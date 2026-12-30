# Navigation and Orientation

Navigation answers three questions at any moment: *Where am I? Where have I been? Where can I go next?* It should stay quiet enough not to compete with primary content, and stationary enough that users navigate by spatial memory without re-reading labels.

## Wayfinding and Cognitive Breadth Limits

Navigation structure follows **Hick–Hyman choice entropy**, **Cowan's $4 \pm 1$ working memory bound**, and the **Accot–Zhai Steering Law** ([Cognition and Attention](../04-human/cognition-and-attention.md), [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)):

- **Primary Navigation Breadth (`<= 5–7` destinations):** Top-level bars SHOULD hold `3–5` destinations (ceiling `7`, $\le 3.00\text{ bits}$ of choice entropy). Beyond `7` destinations, group items into labeled sidebar sections of `3–5` or add a global **Command Palette** (`> 12` destinations).
- **Hierarchy Depth Ceiling (`<= 3` levels):** Deep trees exceed working memory. Whenever navigation exceeds two visible levels, anchor a **Breadcrumb** trail above the active canvas header so users can jump directly to any ancestor.
- **Spatial Memory Stability:** Active destinations MUST stand out clearly (accent tint plus inset superellipse contour or Level 1 sliding pill). Primary navigation links MUST NOT reorder dynamically by usage frequency.

## Persistent and Morphing Floating Navigation

Floating navigation strips use **Concentric Shell Padding** ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)) inside **Clear Optical Glass** ([Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)), keeping inner controls concentric via $R_{\text{inner}} = R_{\text{outer}} - b - \gamma P$.

### Two Chrome Topologies

1. **Split Morphing Islands (Editorial & Reading Surfaces):** Splits top chrome into two glass islands separated by open canvas:
   - **Leading island:** Holds the brand mark and an optional collapsible mode or locale switcher. Scrolling past a modest travel threshold (`48 u = 4M/5`) collapses the secondary switcher (`dur-sm = 160 ms`, `ease-n3`) to reclaim vertical space; scrolling back up restores it.
   - **Trailing island:** Pairs primary navigation links with the primary call to action. Scrolling past `48 u` or narrowing the container below $W < 10M$ folds the links into a single concentric menu trigger while keeping the primary CTA anchored on the trailing edge.
   - **Full-Canvas Frosted Navigation Sheet:** Activating the folded menu trigger opens a Frosted Readability Glass sheet inset evenly from all viewport edges (`gutter` or `loose` frame), entering at full opacity with `lg` touch-friendly links, inset focus contours, and the secondary switcher or footer actions anchored below.
2. **Unified Application Bar (Dense Workspaces & Toolbars):** Spans the workspace width in one bar, with brand and context at the start, scrollable or grouped navigation in the center, and workspace actions at the end. Choose `unified` when constant visibility of tools matters more than reading immersion.

### Fit-Driven Folding of the Trailing Island
The $W < 10M$ threshold is a floor, not the only trigger. Whenever the expanded leading island, trailing island, and gap between them exceed the container's inline space, the trailing island folds its links into the menu trigger. The two islands never wrap onto separate rows and neither stretches to fill the frame; the split frame preserves the page gutter on both edges. Compute fold state from the islands' expanded width (remembered while folded) so the bar never oscillates between states.

### Collapsible Sidebar Rail
When a sidebar rail toggles between expanded and collapsed widths, only its clipping edge moves:

- **Stationary icon column:** Header, section items, and footer share one inline padding so every icon stays at the exact same horizontal position in both widths, centered inside the collapsed rail.
- **Fade labels in place:** Item labels, badges, section titles, and the header title stay mounted and fade with the rail's transition while clipped, avoiding mid-animation layout jumps.
- **Constant vertical rhythm:** Section titles retain their height in both states so no row shifts vertically.
- **Accessible names stay intact:** Collapsed items expose their label as both their accessible name and a pointer hint.
- **Motion:** Rail width follows **Engine 2** (`dur-md`, known-endpoint state transition) and updates immediately under reduced motion.
- **Rounded shell corners:** As an independent workspace surface, a wide rail rounds all four corners (`R(S_0)`) and animates corner radius alongside width. Inside an `AppShell`, framed panes (header, sidebar, main canvas, complementary pane, footer) separate by Level 2 (`sibling`) gaps to prevent corner-triangle seams between adjacent rounded shells ([Composition and Grids](../02-mathematics/composition-and-grids.md)).

### Collapsible Slot Geometry and Accessibility
- Measure live inner layout width when collapsing horizontal navigation slots so shrinking never clips trailing controls or outward focus rings, restoring full overflow clearance once settled open.
- Remove collapsed slots from tab order and the accessibility tree while hidden so keyboard focus never enters off-screen controls.
- Reserve the `header` stacking rank strictly for persistent (sticky or fixed) chrome; inline demonstration bars remain in base document flow.

## Six-Tier Spatial Stacking Hierarchy

Overlap order (**z-depth**) uses six tiers (an implicit base flow at `0` and five named tiers above it) to eliminate arbitrary stacking wars:

| Spatial Tier | Relative Rank | Surfaces Assigned |
| :--- | :---: | :--- |
| **Base Flow** | `0` | Normal document flow, static cards, inline toolbars |
| **Sticky** | `1` | Sticky table headers, in-flow pinned section headers |
| **Header** | `2` | Persistent top or bottom navigation chrome |
| **Drawer** | `3` | Floating drawers, edge sheets, full-canvas navigation menus |
| **Modal** | `4` | Blocking dialogs, alert dialogs, command palettes, transient menus, selects, popovers |
| **Toast / Hint** | `5` | Floating notifications (`Toast`) and directional tooltips (`Tooltip`) |

These ranks define strict ordinal order; bindings map them to concrete platform z-index tokens in Part VII.

### Decoupling Z-Depth from Physical Elevation Shadows
Spatial stacking rank is independent of physical elevation height $z_k \in \{5, 10, 20, 40\}\text{ u}$ ([Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)):

- `Toast` and `Tooltip` occupy the highest rank (`5`) so alerts and hints never vanish behind open modals, yet cast compact Level 3 (`20 u`) and Level 2 (`10 u`) shadows matching their small footprints.
- A **full-canvas** navigation sheet stays at `Drawer` rank (`3`) so any blocking alert triggered from navigation renders above it, yet casts a broad Level 4 (`40 u`) shadow matching its full-viewport footprint ([Overlays and Depth](overlays-and-depth.md)).

## Local Navigation Patterns

- **Tabs (`Tabs`):** Use for `2–6` mutually exclusive peer views inside one semantic container. Active indicators glide via `ease-c2` over `dur-md` (`250 ms`), resolving initial anchor geometry on first paint so pills never fly in from `(0, 0)`. Expose roving arrow-key navigation under one outer tab stop.
- **Sidebars (`Sidebar`) & Trees (`TreeView`):** Group persistent workspace navigation into sections of `3–5` items with inset superellipse contours. Inside an application shell, the shell observes its own live inline width and passes it to the sidebar so collapse follows the container, not the window. On narrow containers ($W \le 12M$, or below a configured collapse threshold), convert the sidebar into an edge-sliding `Drawer` with rubber-band drag dismissal, stack the shell vertically with a full-width drawer trigger, and close the drawer on navigation activation unless prevented.
- **Pagination (`Pagination`):** Bound visible page slots and keep Previous/Next controls at fixed outer anchors so rapid stepping never chases moving buttons.

## Related

- [Composition and Grids](../02-mathematics/composition-and-grids.md)
- [Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)
- [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)
- [Cognition and Attention](../04-human/cognition-and-attention.md)
- [Overlays and Depth](overlays-and-depth.md)
