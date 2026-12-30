# Pointing and Motor Control

Every interactive control asks the human neuromuscular system to execute a physical movement: tapping with a finger, aiming a cursor, steering through a menu corridor, pressing keys, or directing gaze. Monolith embeds three empirical motor-control laws directly into its target sizing and interaction rules.

## Fitts's Law (Shannon Formulation)

Paul Fitts (1954) established that aimed movement time $MT$ grows logarithmically with the ratio of movement distance $D$ to target width $W$ along the axis of approach. Monolith uses **MacKenzie's (1992) Shannon formulation**, guaranteeing a strictly non-negative **Index of Difficulty ($ID$)** in bits:

$$MT = a + b \cdot \operatorname{ID}, \qquad \operatorname{ID} = \log_2\!\left(\frac{D}{W} + 1\right)$$

The intercept $a$ and slope $b$ (in $\text{ms/bit}$) depend on the active input device (mouse, trackpad, touch, stylus, or eye-gaze).

| Approach Distance $D$ | Target Width $W$ | Index of Difficulty $\operatorname{ID}$ | Ergonomic Implication |
| :---: | :---: | :---: | :--- |
| `60 u` ($M$) | `45 u` (Editorial `md`) | `1.22 bits` | Fast local action (contextual toolbar) |
| `120 u` ($2M$) | `45 u` | `1.87 bits` | Fast sibling action inside one panel |
| `240 u` ($4M$) | `45 u` | `2.66 bits` | Standard cross-panel navigation |
| `480 u` ($8M$) | `45 u` | `3.54 bits` | Cross-canvas travel to primary CTA |
| `480 u` ($8M$) | `24 u` (Dense `sm`) | `4.39 bits` | Slower acquisition; reserve for precision pointers |
| `480 u` ($8M$) | `12 u` *(prohibited)* | `5.36 bits` | High miss rate; forbidden for interactive controls |

### Design Consequences of Fitts's Law

1. **Infinite-Edge Targets:** Screen boundaries physically stop pointer travel, giving edge-pinned bars and corner controls effectively infinite depth ($W_{\text{eff}} \to \infty$). Never leave dead `1–2 u` non-clickable slivers between edge chrome and the display border.
2. **Proximity for Coupled Actions, Friction for Destructive Ones:** Place sequential controls (input and submit, list selection and bulk action) close together to keep $\operatorname{ID}$ low. Separate destructive actions from safe defaults so fast ballistic clicks cannot cause irreversible loss: place destructive controls opposite the primary action across at least a containment or block gap (never adjacent to the default CTA and never holding initial dialog focus), or protect them with an `AlertDialog` confirmation or a `6–8 s` `Undo` window.
3. **Full-Row Target Area:** Selectable list rows, menu items, accordion headers, checkbox labels, and toggles MUST make their entire bounded row interactive instead of restricting hits to a small edge icon.

## Accot–Zhai Steering Law (Trajectory-Constrained Motion)

Steering requires guiding a pointer continuously inside a narrow tunnel (sliders, scrollbars, drag handles, cascading submenus). Johnny Accot and Shumin Zhai (1997) proved that steering time grows **linearly** with path length $A$ and **inversely** with corridor width $W(s)$:

$$T = a + b \int_{0}^{A} \frac{ds}{W(s)} \quad \xrightarrow{\text{constant } W} \quad T = a + b \left(\frac{A}{W}\right)$$

At fixed path length, halving corridor width doubles the width-dependent traversal time $T - a$. (The steering equation models traversal time, not error rate.)

### Steering Safeguards

1. **Submenu Safe-Triangle Tolerance:** When a pointer moves diagonally from a parent menu item toward an open cascading submenu, strict rectangular hover bounds dismiss the submenu if the cursor grazes a sibling row. Hierarchical menus MUST implement a **safe-triangle corridor** (connecting cursor entry to the top and bottom corners of the submenu) with a brief grace timeout ($\le \tau_p = 100\text{ ms}$) so diagonal travel stays uninterrupted.
2. **Depth Cap on Cascading Tunnels:** Prefer flat, categorized single-panel popovers or command palettes over cascading submenus deeper than **two levels** (`root -> submenu`), since each extra level compounds traversal length and steering fragility.
3. **Off-Axis Drag Capture:** Once a user starts dragging a slider thumb, scrollbar, or split-pane divider, lock pointer capture to that control so drifting perpendicular to the track never aborts the drag.

## Finger and Thumb Biomechanics

Direct touch adds two constraints absent from indirect cursors: **contact pad size** and **finger occlusion**.

- **Anatomical Pad Geometry (Dandekar, Raju & Srinivasan, 2003, MIT Touch Lab):** The average adult index fingertip measures `16–20 mm` wide; the adult thumb contact patch reaches `25 mm`.
- **Empirical Minimum Touch Target (Parhi, Karlson & Bederson, 2006):** One-handed thumb studies establish **`9.2 mm`** as the floor for discrete taps and **`9.6 mm`** for serial tapping before error rates climb sharply.
- **Monolith Anatomical Floor ($L_{\text{hand}} = 9.6\text{ mm}$):** Enforced through the [Dual Scaling Theorem](../01-axioms/root-constants-and-units.md) whenever physical scale is measurable. Adjacent touch targets MUST NOT overlap, keeping center-to-center pitch $\ge 9.6\text{ mm}$ to prevent adjacent mis-taps.
- **Occlusion-Aware Feedback:** Direct manipulation controls (sliders, color scrubbers, selection loupes) MUST offset live value readouts away from the approaching finger so the hand never covers the value being tuned.
- **One-Handed Reach Zones:** On handheld portrait screens, place frequent navigation and primary actions in the lower-middle thumb arc; move destructive or rare controls to higher-effort zones.

## Cross-Modality Input Contracts

Target minimums apply to **both axes of the effective hit area**, independent of visible chrome. A compact visual control needs an independently reachable hit box without overlapping its neighbors; platforms without physical scale declare and verify a documented logical proxy in Part VII.

| Input Modality | Target Minimum | Primary Navigation Primitive | Focus & Hover Contract |
| :--- | :--- | :--- | :--- |
| **Precision Pointer (Mouse / Trackpad)** | $\ge 24\text{ u}$ (`2M/5`, WCAG 2.2 SC 2.5.8) | Direct click, hover preview, scroll wheel, safe-triangle menus | Subtle `Hover` $\Delta L_0$ feedback; avoid hover-only essential content |
| **Direct Touch (Finger / Thumb)** | $\ge \max(s_u \cdot 1\text{ u}(D),\; 9.6\text{ mm})$ | Tap, direct-coupled drag (`≤ 30 ms`), rubber-band overscroll | No hover dependency; immediate `Active` press feedback; occlusion-offset readouts |
| **Keyboard** | Logical sequence (size-independent) | `Tab` across landmarks and widgets; arrows inside composite widgets (roving focus); `Escape` dismiss | Instant (`0 ms`) high-contrast superellipse or inset contour focus ring ([Universal Accessibility](universal-accessibility.md)) |
| **Stylus / Pen** | $\ge 24\text{ u}$ (`2M/5`) | Hover preview, pressure/tilt continuous input, palm rejection | Support hover preview without accidental palm triggers |
| **Eye-Gaze + Pinch (Spatial / XR)** | $\ge 72\text{ u}$ (`6M/5`, `1.50°` angular subtense) | Gaze dwell/highlight + indirect pinch commit | Minimum floor clearing `~0.5°–1.0°` eye-tracker error; comfort layouts such as visionOS use wider `~3.3°` hits at `1 m`; calm hover glow without distracting motion |
| **Voice & Switch Scanning** | Semantic labeling | Visible labels matching accessible names; deterministic linear scan order | Every interactive control exposes a concise spoken label |

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md)
- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Universal Accessibility](universal-accessibility.md)
- [Input and Forms](../06-patterns/input-and-forms.md)
