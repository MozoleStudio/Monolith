# Pointing and Motor Control

Every interactive control asks a human neuromuscular system to execute a physical movement (shifting a finger, aiming a cursor, steering through a menu, pressing keys, or directing gaze). Designing targets without motor-control equations creates interfaces that punish speed with misclicks, fatigue wrists, and trap users inside fragile corridors.

Monolith embeds three empirically verified motor laws directly into its layout and interaction rules.

---

## Fitts's Law (Shannon Formulation)

Paul Fitts (1954) established that aimed human movement time $MT$ scales logarithmically with the ratio of movement distance $D$ to target width $W$ along the axis of approach. Monolith adopts **MacKenzie's (1992) Shannon formulation**, which guarantees a strictly non-negative **Index of Difficulty ($ID$)** measured in bits:

$$MT = a + b \cdot \operatorname{ID}, \qquad \operatorname{ID} = \log_2\!\left(\frac{D}{W} + 1\right)$$

where $a$ (baseline reaction/initiation intercept) and $b$ (inverse throughput in $\text{ms/bit}$) depend on the active input transducer (mouse, trackpad, direct touch, stylus, or eye-gaze).

| Approach Distance $D$ | Target Width $W$ | Index of Difficulty $\operatorname{ID}$ | Ergonomic Implication |
| :---: | :---: | :---: | :--- |
| `60 u` ($M$) | `45 u` (Editorial `md`) | `1.22 bits` | Fast local action (contextual toolbar) |
| `120 u` ($2M$) | `45 u` | `1.87 bits` | Fast sibling action inside the same panel |
| `240 u` ($4M$) | `45 u` | `2.66 bits` | Standard cross-panel navigation |
| `480 u` ($8M$) | `45 u` | `3.54 bits` | Cross-canvas travel to primary CTA |
| `480 u` ($8M$) | `24 u` (Dense `sm`) | `4.39 bits` | Noticeably slower acquisition; reserve for high-precision pointers |
| `480 u` ($8M$) | `12 u` *(prohibited)* | `5.36 bits` | High error rate; forbidden for interactive controls |

### Normative Design Consequences of Fitts's Law

1. **Infinite-Edge Targets:** Display boundaries physically arrest pointer travel, granting edge-pinned chrome (floating edge strips, corner anchors, full-width top/bottom bars) effectively infinite depth along the boundary axis ($W_{\text{eff}} \to \infty$). Do not leave dead `1–2 u` non-clickable slivers between a screen-edge bar and the physical display border.
2. **Spatial Proximity for Coupled Actions:** Place sequential controls (such as a field input and its submit button, or a list selection and its bulk action) near each other to keep $\operatorname{ID}$ low. Destructive actions MUST increase $\operatorname{ID}$ relative to the safe default action in the same control group, or separate behind a confirmation dialog or undoable pattern, so rapid ballistic clicks cannot trigger irreversible loss. Operationally, place destructive controls opposite the safe primary action separated by at least a containment/block gap (never adjacent to the default CTA and never taking initial dialog focus), or gate them behind a confirmation dialog (`AlertDialog`) or an `Undo` window (`6–8 s`).
3. **Full-Row Target Area:** Every selectable list row, menu item, accordion header, checkbox label, and toggle MUST make its entire bounded row interactive rather than only a small icon or glyph on one edge.

---

## Accot–Zhai Steering Law (Trajectory-Constrained Motion)

Pointing ends at a destination; **steering** requires guiding a pointer continuously inside a bounded corridor (sliders, scrollbars, drag handles, hierarchical submenus). Johnny Accot and Shumin Zhai (1997) proved that trajectory movement time increases **linearly** with path length $A$ and **inversely** with corridor width $W(s)$:

$$T = a + b \int_{0}^{A} \frac{ds}{W(s)} \quad \xrightarrow{\text{constant } W} \quad T = a + b \left(\frac{A}{W}\right)$$

At fixed path length, halving the corridor width doubles the width-dependent part of traversal time, $T-a$. The model does not predict an error rate.

### Normative Steering Safeguards

1. **Submenu Safe-Triangle Tolerance:** When a pointer moves diagonally from a parent menu item toward an open cascading submenu, strict rectangular hover boundaries close the submenu the instant the cursor grazes an adjacent sibling row. Every hierarchical menu MUST implement a **geometric safe-triangle corridor** (connecting the cursor's entry point to the top and bottom corners of the submenu panel) paired with a brief grace timeout ($\le \tau_p = 100\text{ ms}$) so diagonal movement stays uninterrupted.
2. **Depth Cap on Cascading Tunnels:** Prefer flat, categorized single-panel popovers or command palettes over cascading submenus deeper than **two levels** (`root -> submenu`); deeper cascades multiply traversal distance and the number of fragile steering corridors.
3. **Forgiving Off-Axis Drag Capture:** Once a user initiates dragging on a slider thumb, scrollbar, or split-pane divider, pointer capture MUST lock to the control so drifting perpendicular to the track never aborts the drag.

---

## Finger and Thumb Biomechanics

Direct touch introduces two physical constraints absent from indirect cursors: **contact patch size** and **visual occlusion** (the finger hides the exact target beneath it).

- **Anatomical Pad Geometry (Dandekar, Raju & Srinivasan, 2003 — MIT Touch Lab):** The average adult index finger pad measures `16–20 mm` wide; the adult thumb contact patch reaches up to `25 mm`.
- **Empirical Minimum Touch Target (Parhi, Karlson & Bederson, 2006):** One-handed thumb studies establish **`9.2 mm`** as the minimum target size for discrete taps (buttons, checkboxes) and **`9.6 mm`** for serial tapping (keyboards, rapid toggles) before error rates and user frustration climb sharply.
- **Monolith Anatomical Floor ($L_{\text{hand}} = 9.6\text{ mm}$):** When physical scale is available, enforced through the [Dual Scaling Theorem](../01-axioms/root-constants-and-units.md). Adjacent touch targets MUST NOT overlap. Keep center-to-center pitch $\ge 9.6\text{ mm}$ to prevent fat-finger cross-triggers.
- **Occlusion-Aware Feedback:** Direct manipulation controls (sliders, color scrubbers, text selection loupes) MUST project live value readouts *above* the contact point (offset away from the approaching hand) so the finger never obscures the state being adjusted.
- **One-Handed Reach Zones:** On handheld portrait surfaces, high-frequency primary navigation and primary actions SHOULD sit in the lower-middle thumb arc rather than upper screen corners; destructive or rare controls belong in higher-effort zones.

---

## Cross-Modality Input Contracts

Minimum sizes apply to both axes of the effective hit area, not necessarily to visible chrome. A compact visual control needs an independently reachable area; overlapping a neighbour is not a valid enlargement. Where scale is unknown, the binding MUST specify and verify a proxy.

A technology-independent interface MUST operate coherently across every human input channel without treating mouse or touch as the sole citizen:

| Input Modality | Target Minimum | Primary Navigation Primitive | Focus & Hover Contract |
| :--- | :--- | :--- | :--- |
| **Precision Pointer (Mouse / Trackpad)** | $\ge 24\text{ u}$ (`2M/5`, WCAG 2.2 SC 2.5.8) | Direct click, hover preview, scroll wheel, safe-triangle menus | Subtle `Hover` $\Delta L_0$ feedback; avoid hover-only essential content |
| **Direct Touch (Finger / Thumb)** | $\ge \max(s_u \cdot 1\text{ u}(D),\; 9.6\text{ mm})$ | Tap, direct-coupled drag (`≤ 30 ms`), rubber-band overscroll | No hover dependency; immediate `Active` press feedback; occlusion-offset readouts |
| **Keyboard** | Logical sequence (independent of size) | `Tab` across landmarks/widgets; arrows inside composite widgets (roving focus); `Escape` dismiss | Instant (`0 ms`) high-contrast superellipse or inset contour focus ring ([Universal Accessibility](universal-accessibility.md)) |
| **Stylus / Pen** | $\ge 24\text{ u}$ (`2M/5`) | High-precision hovering, pressure/tilt continuous input, palm rejection | Support hover-cursor preview without accidental palm triggers |
| **Eye-Gaze + Pinch (Spatial / XR)** | $\ge 72\text{ u}$ (`6M/5`, `1.50°` angular subtense) | Gaze dwell/highlight + indirect pinch confirmation | Minimum angular floor above `~0.5°–1.0°` eye-tracker error (comfort layouts such as visionOS target wider `~3.3°` hits at `1 m`); subtle hover glow without distracting motion |
| **Voice & Switch Scanning** | N/A (semantic labeling) | Named visible labels matching accessible names; deterministic linear scan order | Every interactive control exposes a concise, unambiguous spoken label |

---

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Rhythm and Spacing](../02-mathematics/rhythm-and-spacing.md)
- [Motion and Kinematics](../03-physics/motion-and-kinematics.md)
- [Universal Accessibility](universal-accessibility.md)
- [Input and Forms](../06-patterns/input-and-forms.md)
