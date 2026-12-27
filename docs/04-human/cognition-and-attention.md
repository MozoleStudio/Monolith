# Cognition and Attention

An interface can obey every geometric and optical law and still exhaust the person using it. Human attention, working memory, and decision throughput are finite biological resources. Monolith treats **cognitive load as a first-class engineering budget**, bounded by four established laws of cognitive psychology.

---

## Hick–Hyman Law (Choice Entropy)

William Hick (1952) and Ray Hyman (1953) demonstrated that human choice reaction time $RT$ increases logarithmically with the number of equally probable alternatives $N$, and more generally linearly with the **Shannon information entropy** $H$ of the choice set:

$$RT = a + b \cdot H, \qquad H = -\sum_{i=1}^{N} p_i \log_2(p_i)$$

For $N$ equally likely alternatives, $H = \log_2 N$. For layout decisions, Monolith uses the Hick index $\log_2(N + 1)$ below, counting one additional possibility: making no selection. The master equation sheet in [the bibliography](../07-bindings/bibliography.md) states the same law in that index form, $RT = a + b\log_2(N + 1)$; the entropy form above is the underlying information measure, not a second reaction-time formula.

| Visible Alternatives $N$ | Hick Index $\log_2(N + 1)$ | Cognitive Regime & Structural Rule |
| :---: | :---: | :--- |
| `1` | `1.00 bit` | Direct execution, zero decision friction |
| `2 – 4` | `1.58 – 2.32 bits` | Instantaneous visual scan; fits inside a single working-memory glance |
| `5 – 7` | `2.58 – 3.00 bits` | Upper bound for top-level navigation bars, primary tabs, and ungrouped toolbars |
| `8 – 12` | `3.17 – 3.70 bits` | SHOULD be partitioned into labeled semantic groups of `3–5` items |
| `> 12` | `> 3.70 bits` | Linear visual scan fails; MUST provide live filtering, search, or a Command Palette |

### Reducing Entropy Without Hiding Utility

1. **Probability weighting ($p_i$):** Because entropy drops sharply when high-probability actions stand out clearly, promoting the single most likely primary action reduces decision time even when secondary alternatives remain accessible.
2. **Ordered and semantic grouping:** Grouping `12` flat menu items into `3` labeled sections of `4` items changes a single `3.70-bit` scan into a `2.00-bit` category choice followed by a `2.32-bit` item choice. This reduces the largest choice set at any one step; it does not guarantee a shorter total decision time.
3. **Never confuse minimalism with hidden complexity:** Splitting a coherent 4-option toolbar into nested submenus trades lower visual count for higher steering cost ([Pointing and Motor Control](pointing-and-motor-control.md)) and memory burden. Collapse options only when visible count exceeds cognitive thresholds or when choices are rarely invoked.

---

## Working Memory Capacity (Cowan's $4 \pm 1$ Limit)

Revisiting Miller's (1956) classic estimate, Nelson Cowan (2001) proved that when active verbal rehearsal and external chunking aids are removed, the pure human **focus of attention holds approximately $4 \pm 1$ chunks**.

Monolith translates Cowan's limit into four concrete architectural invariants:

1. **Four Perceptual Grouping Levels:** Spatial hierarchy never exceeds four nested containment tiers ([Composition and Grids](../02-mathematics/composition-and-grids.md)).
2. **Form Field Chunking:** Complex forms SHOULD partition fields into titled sections of `3–5` closely related inputs separated by Level 3 (`block`) rhythm rather than presenting an unbroken vertical wall of 15 fields.
3. **Recognition Over Recall:** Humans recognize visible options faster and with fewer errors than they recall arbitrary syntax, codes, or prior-screen values. Whenever a user must compare or confirm information (such as editing a date range, deleting a named resource, or completing a multi-step checkout), the relevant context MUST remain visible on screen rather than hidden behind a closed previous view.
4. **Progressive Disclosure:** Reveal advanced parameters, destructive configurations, and edge-case controls only when the user signals intent (expanding a disclosure section, toggling an advanced mode, or opening a secondary inspector), keeping primary working memory uncluttered while keeping expert controls one action away.

---

## Weber–Fechner Perceptual Discrimination

Ernst Weber (1834) and Gustav Fechner (1860) showed that the **Just Noticeable Difference (JND)** between two stimuli is a constant *proportion* of the baseline intensity ($\Delta I / I = k$), not a fixed additive difference.

This law underpins every scale in Monolith:
- **Multiplicative hierarchies:** Typography steps ($\gamma$, $\sqrt{\gamma}$, $\gamma^{1/4}$), spacing levels, and elevation octaves (`5, 10, 20, 40 u`) scale geometrically so every step carries an unmistakably distinct perceptual jump.
- **No decorative micro-variants between hierarchy levels:** Two adjacent hierarchy levels separated by less than `~1.2×` (`20%`) in size or spacing, or by less than one $\Delta L_0$ (`0.042`) in surface lightness, produce visual noise rather than legible hierarchy. If a difference is too small for the eye to classify immediately as intentional, collapse the two levels into one. This rule governs jumps **between** levels only. Fine steps that sample one continuous scale sit outside it: the light-polarity surface step ($-\Delta L_0 / \sqrt{\gamma} \approx -0.035$), the Dense type ratio ($\gamma^{1/4} \approx 1.092$), and sub-`1.2×` consecutive spacing-ladder steps (`1.09×–1.13×` at `360 u`, such as Dense `snug → sibling → loose` and `block → gutter` at `1.092×` and Editorial `block → gutter` at `1.128×`).

---

## The Visual Attention and Accent Budget

High-chroma accent color, heavy typographic contrast, and continuous motion act as **pre-attentive visual pop-out channels**: the retina routes them to attention before conscious reading begins. Overusing them removes visual priority by giving every element equal emphasis.

### Strict Attention Budget Rules

1. **One Primary Focal Action Per Viewport Scope:** Within any single dialog, card footer, form, or toolbar cluster, **at most one** control MAY carry the high-chroma solid primary `accent` fill. Secondary actions MUST step down to neutral surface fills or subtle outlined variants; tertiary actions use quiet text/ghost triggers.
2. **Surface Neutrality as Stage:** Approximately `85–95%` of any screen area MUST remain in the calm neutral surface and ink hierarchy (`Surface 1–3`, primary/secondary/muted ink), reserving chromatic saturation for:
   - The active primary action or active navigation indicator,
   - Keyboard focus contours (`accent-focus`),
   - Genuine semantic status signals (`success`, `warning`, `danger`) and data-visualization encodings.
3. **Zero Ambient Perpetual Motion:** Continuous pulsing, bouncing, or looping decorative animations steal peripheral attention involuntarily (the human magnocellular visual pathway is hardwired to detect peripheral motion as potential threat). Ongoing motion is permitted ONLY to indicate genuine live system activity (active loading progress, live audio waveform, real-time data stream) and MUST cease immediately once work finishes.

---

## Spatial Memory and Landmark Stability

Humans build unconscious **egocentric spatial maps** of interfaces they use repeatedly, clicking "Save" or "Search" by muscle memory of its spatial quadrant before reading the label.

- **Persistent controls MUST NOT migrate arbitrarily.** Primary navigation landmarks, dismiss buttons, confirmation ordering, and command triggers MUST hold consistent relative positions across views and sessions.
- **Stable Action Ordering:** In horizontal dialog/sheet action bars (left-to-right locales), place the primary affirmative action consistently on the trailing (right) edge and cancel/secondary actions to its left (mirroring automatically in RTL locales). Never swap primary and cancel positions between dialogs. Desktop platform conventions differ (trailing/right on Apple and Web guidelines versus leading/left on Windows/Fluent); bindings targeting a platform with leading-edge confirmation MUST apply that single convention consistently across all dialogs.
- **Avoid Layout Shift:** Asynchronous content (images, banners, validation errors, lazy-loaded lists) MUST reserve stable dimensions or expand from an explicit anchor so active controls never jump beneath a user's descending finger or cursor.

---

## Related

- [Composition and Grids](../02-mathematics/composition-and-grids.md)
- [Color and Perception](../03-physics/color-and-perception.md)
- [Time and Feedback](time-and-feedback.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
- [Navigation and Orientation](../06-patterns/navigation-and-orientation.md)
