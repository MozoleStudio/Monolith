# Internationalization and Spatial Continuity

Interfaces designed around short English labels inside one fixed window break under translation, right-to-left scripts, and multi-window workflows. Monolith builds linguistic expansion, logical mirroring, locale formatting, and cross-window reflow into its core layout contracts.

## Linguistic Expansion and Reflow Resilience

Translating terse English labels into agglutinative or compound-noun languages (German, Turkish, Finnish, Greek) expands string length predictably (**W3C Internationalization**):

| Source English String Length | Expected Translation Expansion | Structural Design Requirement |
| :--- | :---: | :--- |
| **Short UI labels (`1–10` chars)** | `+100%` to `+200%` *(2×–3×)* | Never lock buttons, tabs, or chips to fixed widths; size intrinsically with clean wrapping or overflow scroll |
| **Medium labels (`11–20` chars)** | `+50%` to `+80%` | Leave horizontal room in toolbars and dialogs; allow multi-line wrapping on labels and descriptions |
| **Running prose (`> 20` chars)** | `+25%` to `+40%` *(German `>= 35%`, Arabic `15–30%`)* | Target `60–72 ch` where space permits, wrap cleanly in narrower columns, and let height grow naturally |

### Zero-Truncation Discipline for Actions
- **Keep primary actions readable:** Never silently clip action buttons or navigation labels with an ellipsis when reflow can preserve full text, such as wrapping a cluster, stacking buttons below $10M$ (`600 u`, matching the floating-navigation fold threshold in [Navigation and Orientation](../06-patterns/navigation-and-orientation.md)), or folding overflow items into a menu.
- **Avoid concatenated sentence fragments:** Never embed interactive controls inside the middle of a translated sentence (`"Remind me [3] days before"` breaks word order in other grammars). Keep labels and controls structurally separate (`"Lead time: [3 days]"`).
- **Accommodate diacritics and vertical script height:** Let multi-line containers grow naturally, and raise line-height above the [optical floor](../02-mathematics/typography-and-reading.md) whenever a deployed script's stacked marks or descenders need additional clearance.

## Bidirectional Layout (`LTR` and `RTL`) Mirroring

Right-to-left scripts (Arabic, Hebrew, Persian, Urdu) reverse the inline axis under the **Unicode Bidirectional Algorithm (UAX #9)** and **W3C i18n** rules. Express every horizontal layout rule in **logical coordinates** (`start` and `end`, never physical `left` and `right`) so flipping direction mirrors the entire UI cleanly:

| Element Category | Behavior in `RTL` | Rationale |
| :--- | :--- | :--- |
| **Layout flow, grids, sidebars, tabs, asymmetric $\gamma : 1$ split** | **Mirrors** (`start` moves to right edge) | Reading progression and visual scanning reverse |
| **Dialog action bar ordering** | **Mirrors** (primary action moves to trailing/left edge) | Preserves trailing-edge completion ergonomics |
| **Directional motion (push/pop page slides, drawer edges)** | **Mirrors** | Spatial forward and back stay aligned with reading flow |
| **Directional icons (arrows, back/forward, undo, text-align)** | **Mirrors** | Follows timeline and reading direction |
| **Physical / neutral icons (search, gear, clock, play/pause, checkmark)** | **Does NOT mirror** | Anchored to physical or hardware conventions |
| **Numerals, timestamps, phone numbers, URLs, code blocks** | **Remain `LTR` isolated runs** | Digits and technical syntax read left-to-right inside RTL prose |
| **Chronological data charts** | **Context-dependent** (preserves left-to-right $x$-axis by default unless localized editorial style reverses time) | Prevents misreading positive vs. negative slopes |

## Locale-Aware Formatting

- **Numbers, decimals, and currencies:** Format strictly through locale rules (`1 234,56 €` vs. `$1,234.56`) paired with `tabular-nums` in aligned columns.
- **Dates, times, and calendars:** Adapt first day of week (Monday, Sunday, or Saturday), 12-hour vs. 24-hour clocks, and numeric date order (`DD.MM.YYYY`, `YYYY-MM-DD`, or `MM/DD/YYYY`). Use unambiguous month names (`12 May 2026`) in prose and ISO-8601 (`2026-05-12`) in technical tables.
- **Pluralization and collation:** Never append `"(s)"` suffixes; resolve locale plural forms (zero, one, two, few, many, other) and locale-correct alphabetical collation.

## Multi-Window and Cross-Device Spatial Continuity

1. **Container-Local Reflow Without State Loss:** Resizing a window across split-screen widths (`1440 u -> 720 u -> 360 u`) MUST update $t(W)$, intrinsic columns, and sidebar-to-drawer collapse **without resetting scroll position, dropping unsaved form drafts, or closing an active editing context**.
2. **Viewing-Distance Re-Projection Across Displays:** Moving a window across screens with different densities or viewing distances (laptop $\to$ desktop monitor $\to$ spatial headset) re-projects `1 u(D)` to preserve angular legibility ([Root Constants and Units](../01-axioms/root-constants-and-units.md)).
3. **Auxiliary Window Coherence:** Detached inspectors, floating tool palettes, and picture-in-picture frames inherit active polarity, density, and brand accent live while establishing their own container width $W$ and geometric nesting root.
4. **Resumable Cross-Device Handoff:** Long reading, editing, or review sessions SHOULD serialize clean restoration anchors (view, selection, draft text, scroll position) so continuing on another device restores context within `< 1 s`.

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Adaptation and Density](../01-axioms/adaptation-and-density.md)
- [Typography and Reading](../02-mathematics/typography-and-reading.md)
- [Iconography and Symbols](../02-mathematics/iconography-and-symbols.md)
- [Navigation and Orientation](../06-patterns/navigation-and-orientation.md)
