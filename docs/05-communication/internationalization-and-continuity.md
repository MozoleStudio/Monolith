# Internationalization and Spatial Continuity

An interface that works only for short English phrases inside one fixed single-window screen is fragile. Human language varies dramatically in word length, reading direction, script density, and formatting conventions, while real work moves fluidly across split screens, external displays, multiple windows, and handoffs between devices.

---

## Linguistic Expansion and Reflow Resilience

Translating compact English UI labels into agglutinative or compound-noun languages (such as German, Turkish, Finnish, or Greek) systematically increases string length (**W3C Internationalization**):

| Source English String Length | Expected Translation Expansion | Structural Design Requirement |
| :--- | :---: | :--- |
| **Short UI labels (`1–10` chars)** | `+100%` to `+200%` *(2×–3×)* | Never lock buttons, tabs, or chips to rigid fixed widths; size intrinsically from content with graceful wrapping or overflow scroll |
| **Medium labels (`11–20` chars)** | `+50%` to `+80%` | Reserve generous horizontal breathing in toolbars and dialogs; allow multi-line wrapping in labels and descriptions |
| **Running prose (`> 20` chars)** | `+25%` to `+40%` *(German `>= 35%`, Arabic `15–30%`)* | Bind prose width in character units (`60–72 ch`) and let vertical container height flow naturally |

### Zero-Truncation Discipline for Actions
- **Never clip primary actions or navigation items with silent ellipsis** when a modest layout reflow (wrapping a cluster, stacking buttons vertically below $10M$, matching the `600 u` container-width threshold used for floating-navigation folding in [Navigation and Orientation](../06-patterns/navigation-and-orientation.md), or switching to an icon-plus-overflow menu) keeps the full meaning readable.
- **Avoid concatenated sentence fragments:** Never assemble localized sentences by stitching UI controls inside the middle of a grammatical phrase (`"Remind me [3] days before"` breaks word order in languages with different syntax). Keep labels and controls structurally independent (`"Lead time: [3 days]"`).
- **Accommodate diacritics and vertical script height:** Never clamp multi-line text boxes to tight fixed pixel heights; Monolith's optical inter-line clearance $M / 2^n = 7.5\text{ u}$ provides natural vertical headroom for tall diacritics (Vietnamese, Arabic, Devanagari, Thai) without baseline clipping.

---

## Bidirectional Layout (`LTR` and `RTL`) Mirroring

Languages written right-to-left (Arabic, Hebrew, Persian, Urdu) reverse the inline reading axis under the **Unicode Bidirectional Algorithm (UAX #9)** and **W3C i18n** standards. Monolith expresses every horizontal rule in **logical coordinates** (`start` / `end` rather than physical `left` / `right`) so reversing directionality mirrors the entire interface coherently:

| Element Category | Behavior in `RTL` | Rationale |
| :--- | :--- | :--- |
| **Layout flow, grids, sidebars, tabs, asymmetric $\gamma : 1$ split** | **Mirrors** (`start` moves to right edge) | Reading progression and visual scanning reverse |
| **Dialog action bar ordering** | **Mirrors** (primary action moves to trailing/left edge) | Preserves trailing-edge completion ergonomics |
| **Directional motion (push/pop page slides, drawer edges)** | **Mirrors** | Spatial "forward" and "back" stay bound to reading flow |
| **Directional icons (arrows, back/forward, undo, text-align)** | **Mirrors** | Follows timeline and reading progression |
| **Physical / neutral icons (search, gear, clock, play/pause, checkmark)** | **Does NOT mirror** | Anchored to physical-world or hardware conventions |
| **Numerals, timestamps, phone numbers, URLs, code blocks** | **Remain `LTR` isolated runs** | Digits and technical syntax read left-to-right even inside RTL prose |
| **Chronological data charts** | **Context-dependent** (default preserves left-to-right mathematical $x$-axis unless localized editorial convention reverses time) | Avoids misreading negative vs. positive slopes |

---

## Locale-Aware Formatting

- **Numbers, decimals, and currencies:** Format strictly through locale rules (`1 234,56 €` vs `$1,234.56`) paired with `tabular-nums` in aligned columns.
- **Dates, times, and calendars:** Adapt first day of week (Monday vs. Sunday vs. Saturday), 12-hour vs. 24-hour clocks, and numeric date ordering (`DD.MM.YYYY` vs. `YYYY-MM-DD` vs. `MM/DD/YYYY`). Prefer unambiguous month names (`12 May 2026`) in prose and ISO-8601 (`2026-05-12`) in technical tables.
- **Grammatical pluralization and collation:** Never append raw `"(s)"` suffixes; resolve language-specific plural forms (zero, one, two, few, many, other) and locale-correct alphabetical sorting.

---

## Multi-Window and Cross-Device Spatial Continuity

Work rarely stays frozen inside one static rectangle. Users drag windows onto narrow half-screens, open companion inspectors on secondary monitors, or continue a task from a desktop to a handheld device.

1. **Container-Local Reflow Without State Loss:** Resizing a window across split-screen widths (e.g., `1440 u -> 720 u -> 360 u`) MUST adapt $t(W)$, intrinsic column counts, and sidebar-to-drawer collapse **without resetting scroll position, discarding unsaved form drafts, or closing an active editing context**.
2. **Viewing-Distance Re-Projection Across Displays:** When a window moves between displays with different pixel densities or viewing distances (such as laptop screen $\to$ distant desktop monitor $\to$ spatial headset), the platform binding re-projects `1 u(D)` so angular legibility stays invariant ([Root Constants and Units](../01-axioms/root-constants-and-units.md)).
3. **Auxiliary Window Coherence:** Secondary popped-out panels (detached inspectors, floating tool palettes, picture-in-picture media) inherit the workspace's active polarity, density profile, and brand accent live, while establishing their own standalone container width $W$ and geometric nesting root.
4. **Resumable Cross-Device Handoff:** Long-running reading, composition, or review states SHOULD serialize clean restoration anchors (active view, selection, draft text, scroll landmark) so transitioning from desk to handheld preserves cognitive momentum within `< 1 s`.

---

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Adaptation and Density](../01-axioms/adaptation-and-density.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Iconography and Symbols](../02-mathematics/iconography-and-symbols.md)
- [Navigation and Orientation](../06-patterns/navigation-and-orientation.md)
