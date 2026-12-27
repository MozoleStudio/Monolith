# Navigation and Orientation

Navigation exists to answer three questions at every instant: *Where am I? Where have I been? Where can I go next?* Good navigation stays quiet enough never to compete with primary work, yet stable enough that spatial memory works without re-reading.

---

## Wayfinding and Cognitive Breadth Limits

Navigation architecture derives directly from **Hick–Hyman choice entropy**, **Cowan's $4 \pm 1$ working memory bound**, and the **Accot–Zhai Steering Law** ([Cognition and Attention](../04-human/cognition-and-attention.md), [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)):

- **Primary Navigation Breadth (`<= 5–7` top-level destinations):** Persistent primary bars SHOULD hold `3–5` destinations (ceiling `7`, $\le 3.00\text{ bits}$ of choice entropy). When an application exposes more than `7` primary destinations, partition them into labeled sidebar sections of `3–5` items or expose a global **Command Palette** (`> 12` destinations).
- **Hierarchy Depth Ceiling (`<= 3` structural levels):** Deep nesting forces users to maintain mental breadcrumb stacks exceeding working memory. Whenever hierarchy exceeds two visible levels, render an explicit **Breadcrumb** trail anchored above the active canvas header so users can jump directly to any ancestor without traversing backward step by step.
- **Spatial Memory Consistency:** Active destination indicators MUST be unmistakable at a glance (accent tint + inset superellipse contour or sliding Level 1 pill), and primary navigation items MUST NOT reorder dynamically based on usage frequency (which destroys egocentric spatial memory).

---

## Persistent and Morphing Floating Navigation

Floating navigation strips embody Monolith's **Concentric Shell Padding** geometry ([Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)): every inner control shares exact border-aware concentric curvature ($R_{\text{inner}} = R_{\text{outer}} - b - \gamma P$) inside a Clear Optical Glass bar ([Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)).

### Two Canonical Chrome Topologies

1. **Split Morphing Islands (Editorial & Reading Surfaces):** Divides chrome into two independent glass islands separated by open visual air:
   - **Leading island:** Brand mark paired with an optional collapsible mode or locale switcher. Scrolling past a modest travel threshold (`48 u = 4M/5`) collapses the secondary switcher (`dur-sm = 160 ms`, `ease-n3`), preserving the brand anchor while maximizing content space; scrolling back up restores it.
   - **Trailing island:** Primary navigation links anchored next to the primary call-to-action. On downward scroll past the same `48 u` threshold or at narrow container widths ($W < 10M$), navigation links fold into a single concentric menu trigger while keeping the primary CTA anchored on the trailing edge.
   - **Full-Canvas Frosted Navigation Sheet:** Activating the folded menu trigger opens a Frosted Readability Glass sheet inset evenly from all four viewport edges (`gutter` / `loose` breathing frame), descending at full opacity with large `lg` touch-friendly links, inset superellipse focus contours, and the secondary switcher/actions docked in its footer.
2. **Unified Application Bar (Dense Workspaces & Toolbars):** A single continuous bar spanning the workspace width with brand/context on the leading edge, scrollable or grouped navigation in the center, and workspace actions on the trailing edge. Use `unified` whenever persistent visibility of all primary tools outweighs reading canvas immersion.

### Fit-Driven Folding of the Trailing Island
The $W < 10M$ fold is a floor, not the only trigger. When the expanded leading and trailing islands plus the air between them need more inline size than the container offers, the trailing island folds its links into the menu trigger. The two islands never wrap onto separate rows, and neither stretches to the container width. The split frame keeps the page gutter on both sides, so the outer islands never touch the viewport edge. The fold decision uses the width the islands need when expanded, remembered while folded, with no hysteresis loop between the two states.

### Collapsible Sidebar Rail
A sidebar rail changes width between an expanded and a collapsed form. Collapsing moves only the clipping edge of the rail:

- **One icon column:** Every row (header, section items, footer) shares one inline padding, and each icon sits at the same horizontal position in both widths, centered in the collapsed rail. Icons never travel during the transition.
- **Labels fade, they are not removed:** Item labels, badges, section titles and the header heading stay mounted and fade with the rail's motion duration while the rail clips them. Unmounting them mid-transition would change the layout while the width is still animating.
- **Vertical rhythm is constant:** Section titles keep their height in both forms, so no row moves vertically when the rail toggles.
- **Names stay available:** A collapsed item exposes its label as its accessible name and as a pointer hint.
- **Motion:** Width follows `dur-md`; under reduced motion it changes at once.
- **Rounded shell corners:** As an independent surface inside an application shell, a wide rail rounds all four corners (`R(S_0)`) and animates corner radius alongside width. The application shell separates header, sidebar, main, complementary pane, and footer regions by Level 2 (`sibling`) gaps so adjacent rounded regions never leave corner-triangle seams.

### Collapsible Slot Geometry and Accessibility Rules
- Collapsing navigation slots MUST measure live inner layout width so shrinking never clips trailing controls or outward focus rings, restoring full overflow clearance once settled open.
- Collapsed slots MUST be removed from the keyboard focus sequence and accessibility tree while hidden so keyboard focus never lands on off-screen items.
- Only genuinely persistent (sticky/pinned) navigation bars occupy the `header` z-depth layer; inline demonstration bars remain in normal flow so they pass naturally beneath persistent primary chrome during scrolling.

---

## Six-Tier Spatial Stacking Hierarchy

Overlap order (**z-depth**) is standardized into six tiers (an implicit base flow at `0` and five named tiers above it) so surfaces never engage in arbitrary stacking escalations:

| Spatial Tier | Relative Rank | Surfaces Assigned |
| :--- | :---: | :--- |
| **Base Flow** | `0` | Normal document flow, static cards, inline toolbars |
| **Sticky** | `1` | Sticky table headers, in-flow pinned section headers |
| **Header** | `2` | Persistent top or bottom navigation chrome |
| **Drawer** | `3` | Floating drawers, edge sheets, full-canvas navigation menus |
| **Modal** | `4` | Blocking dialogs, alert dialogs, command palettes, transient menus, selects, popovers |
| **Toast / Hint** | `5` | Floating notifications (`Toast`) and directional tooltips (`Tooltip`) |

These are ordinal ranks, not literal platform z-index values. The binding MUST preserve their strict ordering.

### Decoupling Z-Depth from Physical Elevation Shadows
Spatial stacking rank is independent of physical elevation height $z_k \in \{5, 10, 20, 40\}\text{ u}$ ([Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)):
- `Toast` and `Tooltip` occupy the highest stacking rank (`5`) so system feedback and hints are never occluded behind open modals, yet cast compact Level 3 (`20 u`) and Level 2 (`10 u`) shadows proportional to their small footprints.
- Conversely, a **full-canvas** navigation sheet sits at `Drawer` rank (`3`) so a blocking alert triggered from navigation renders above it, yet casts a broad Level 4 (`40 u`) shadow matching its full-viewport footprint rather than the standard edge `Drawer` Level 3 (`20 u`) shadow ([Overlays and Depth](overlays-and-depth.md)).

---

## Local Navigation Patterns

- **Tabs (`Tabs`):** Use for mutually exclusive peer views within the same semantic container (`2–6` tabs). Active tab indicators glide point-to-point using `ease-c2` minimum-jerk over `dur-md` (`250 ms`), resolving initial anchor geometry on first paint so the indicator never flies in from `(0, 0)`. Expose roving arrow-key navigation under a single outer tab stop.
- **Sidebars (`Sidebar`) & Trees (`TreeView`):** Anchor persistent workspaces with grouped sections (`3–5` items per group) and inset superellipse directional contours. Inside an application shell, the shell observes its own live inline width and shares it with the sidebar so drawer collapse tracks the container rather than the window. On narrow containers ($W \le 12M$, or below a configured collapse threshold), transform persistent sidebars into edge-sliding `Drawer` sheets with rubber-band drag dismissal, stack the shell vertically with a full-width drawer trigger, and close an open drawer when a navigation item is activated unless dismissal is prevented.
- **Pagination (`Pagination`):** Preserve spatial stability by bounding visible page slots and keeping Previous/Next controls at fixed outer anchors so rapid clicks never chase shifting button positions.

---

## Related

- [Composition and Grids](../02-mathematics/composition-and-grids.md)
- [Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)
- [Pointing and Motor Control](../04-human/pointing-and-motor-control.md)
- [Cognition and Attention](../04-human/cognition-and-attention.md)
- [Overlays and Depth](overlays-and-depth.md)
