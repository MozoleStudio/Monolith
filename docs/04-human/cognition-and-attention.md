# Cognition and Attention

Human attention, working memory, and decision throughput are finite biological resources. Monolith treats cognitive load as an explicit design budget bounded by four established laws of cognitive psychology.

## Hick–Hyman Law (Choice Entropy)

William Hick (1952) and Ray Hyman (1953) showed that choice reaction time $RT$ increases logarithmically with equally probable alternatives $N$, and linearly with the **Shannon information entropy** $H$ of the choice set:

$$RT = a + b \cdot H, \qquad H = -\sum_{i=1}^{N} p_i \log_2(p_i)$$

For $N$ equally likely options, $H = \log_2 N$. For interface layout bounds, Monolith uses the Hick index $\log_2(N + 1)$, which includes the option of making no selection (matching $RT = a + b \log_2(N + 1)$ in the [Master Equation Sheet](../07-bindings/bibliography.md)):

| Visible Alternatives $N$ | Hick Index $\log_2(N + 1)$ | Cognitive Regime & Structural Rule |
| :---: | :---: | :--- |
| `1` | `1.00 bit` | Direct execution with zero decision friction |
| `2 – 4` | `1.58 – 2.32 bits` | Instant visual scan inside one working-memory glance |
| `5 – 7` | `2.58 – 3.00 bits` | Upper bound for primary navigation bars, tabs, and ungrouped toolbars |
| `8 – 12` | `3.17 – 3.70 bits` | SHOULD partition into labeled semantic groups of `3–5` items |
| `> 12` | `> 3.70 bits` | Linear scan breaks down; MUST provide live filtering, search, or a Command Palette |

### Reducing Entropy Without Hiding Utility

1. **Probability weighting ($p_i$):** Promoting the single most likely action lowers choice entropy and speeds decisions while keeping secondary options accessible.
2. **Semantic grouping:** Splitting `12` flat menu items into `3` labeled groups of `4` turns one `3.70-bit` linear scan into a `2.00-bit` group choice plus a `2.32-bit` item scan, capping choice size at each step (total time across steps depends on group clarity).
3. **Preserve flat access for small sets:** Hiding a 4-option toolbar inside nested submenus trades lower visual count for higher steering cost ([Pointing and Motor Control](pointing-and-motor-control.md)) and memory load. Collapse options only when visible counts cross cognitive limits or choices are rarely needed.

## Working Memory Capacity (Cowan's $4 \pm 1$ Limit)

Revisiting Miller's (1956) classic estimate, Nelson Cowan (2001) established that unrehearsed human **focus of attention holds approximately $4 \pm 1$ chunks**. Monolith applies this limit directly in four ways:

1. **Four Containment Levels:** Spatial hierarchy never exceeds four grouping tiers ([Composition and Grids](../02-mathematics/composition-and-grids.md)).
2. **Form Chunking:** Complex forms SHOULD split fields into titled groups of `3–5` related inputs separated by Level 3 (`block`) rhythm instead of one unbroken vertical list.
3. **Recognition Over Recall:** Users recognize visible options faster and more accurately than they recall values from prior screens. Keep comparison context visible whenever a person edits a date range, deletes a named item, or confirms a multi-step flow.
4. **Progressive Disclosure:** Reveal advanced settings, destructive controls, and rare options on demand (via disclosures, advanced toggles, or secondary inspectors) so primary views stay uncluttered while expert tools stay one action away.

## Weber–Fechner Perceptual Discrimination

Ernst Weber (1834) and Gustav Fechner (1860) proved that the **Just Noticeable Difference (JND)** between two stimuli is a constant proportion of baseline intensity ($\Delta I / I = k$), not a fixed additive step.

- **Multiplicative scales:** Typography ($\gamma$, $\sqrt{\gamma}$, $\gamma^{1/4}$), spacing tiers, and elevation octaves (`5, 10, 20, 40 u`) scale geometrically so every tier change registers clearly.
- **Clear hierarchy steps:** [Composition and Grids](../02-mathematics/composition-and-grids.md) requires at least `1.2×` separation between adjacent canonical spacing levels. Apply the same discipline to other hierarchy transitions, aiming for `~1.2×` in size or one $\Delta L_0$ (`0.042`) in lightness when introducing a distinct level. Adjacent fine steps within a continuous scale (such as light-mode surface steps, Dense type steps, or `block -> gutter`) naturally sit closer together.

## The Visual Attention and Accent Budget

High-chroma accent fills, strong contrast, and motion trigger pre-attentive pop-out before conscious reading begins. Giving everything equal emphasis removes visual hierarchy altogether.

1. **One Primary Focal Action Per Scope:** Within any dialog, card footer, form, or toolbar cluster, **at most one** control MAY carry the solid primary `accent` fill. Secondary actions use neutral fills or outlined variants; tertiary actions use quiet text triggers.
2. **Neutral Canvas as Stage:** Roughly `85–95%` of screen area MUST remain in the neutral surface and ink hierarchy (`Surface 1–3`, primary/secondary/muted ink). Reserve chromatic saturation for:
   - The active primary action or active navigation marker,
   - Keyboard focus contours (`accent-focus`),
   - Semantic status signals (`success`, `warning`, `danger`) and data-visualization series.
3. **Zero Ambient Perpetual Motion:** Continuous pulsing, bouncing, or decorative loops steal peripheral attention involuntarily through the magnocellular visual pathway. Ongoing motion is permitted ONLY for genuine live activity (loading progress, live audio meters, real-time telemetry, stopping immediately on completion) or inside an explicit editorial `Marquee` that pauses on hover and focus, provides an accessible Pause/Resume toggle (WCAG 2.2.2), and collapses to static scrollable flow under reduced motion ([Motion and Kinematics](../03-physics/motion-and-kinematics.md)).

## Spatial Memory and Landmark Stability

Repeat users click `"Save"` or `"Search"` from spatial muscle memory before re-reading the label.

- **Keep persistent controls stationary:** Primary navigation landmarks, dismiss controls, confirmation order, and command triggers MUST hold consistent positions across screens and sessions.
- **Stable Action Ordering:** In horizontal dialog and sheet footers (LTR), place the primary affirmative action consistently on the trailing (right) edge with Cancel to its left, mirroring automatically in RTL. Bindings targeting desktop platforms with leading-edge confirmation (such as Windows/Fluent) MUST apply that single platform convention uniformly across every dialog.
- **Prevent Layout Shift:** Reserve space for asynchronous images, banners, validation messages, and lazy lists so controls never jump beneath a descending cursor or finger.

## Related

- [Composition and Grids](../02-mathematics/composition-and-grids.md)
- [Color and Perception](../03-physics/color-and-perception.md)
- [Time and Feedback](time-and-feedback.md)
- [Messaging and Interruption](../05-communication/messaging-and-interruption.md)
- [Navigation and Orientation](../06-patterns/navigation-and-orientation.md)
