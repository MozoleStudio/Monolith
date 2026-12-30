# Typography and Reading

Monolith derives every font size, line-height, and letter-spacing value from $M = 60$, $n = 3$, and $\gamma$ with zero fitted constants, bounded by four empirical limits of human reading: angular print size, saccadic return sweeps, column measure, and lateral letter crowding.

## Vision Science of Reading

Four peer-reviewed limits govern how Monolith sizes and sets text:

1. **Fluent Angular Range and Critical Print Size (Legge & Bigelow, 2011):** Adult reading holds peak speed across lowercase x-heights from **$0.2^\circ$ (`12'`) to $2.0^\circ$ (`120'`)**. Below the **Critical Print Size (CPS $\approx 0.2^\circ$)**, reading speed falls sharply.
2. **Electronic Display Acuity (ISO 9241-303):** Measured uppercase (cap) height SHOULD subtend at least **$16'$** ($0.267^\circ$), with **$20'$–$22'$** ($0.333^\circ$–$0.367^\circ$) preferred for comfortable reading. Formal ISO 9241-303 conformance requires measuring actual glyph heights in the deployed font at the real viewing distance; em size alone never establishes compliance:
   - **At the `711.2 mm` desktop reference (`1 u = 1.25'`, within `2.3%` of `1 CSS px` at `1.278'`):** Editorial body text (`15.00 u`–`16.88 u`) spans **$18.75'$–$21.1'$** em-height, producing `~13.5'–15.2'` cap-height and `~9.4'–11.6'` x-height in standard Latin faces (`cap/em ≈ 0.72`, `x-height/em ≈ 0.50–0.55`).
   - **At typical desk distance (`~500–550 mm`, where unscaled desktop `1 u` subtends `~1.65'–1.82'`):** Those same `15.00–16.88 u` sizes reach `~17.8'–22.1'` cap-height and `~12.4'–16.9'` x-height, clearing both ISO 9241-303 and the `12'` CPS.
3. **Saccades, Fixations, and Comfortable Measure (Rayner, 1998; Tinker, 1963; Dyson, 2004; Bringhurst, 2012):** Skilled readers advance in ballistic **saccades** (`20–35 ms`, `7–9` characters) separated by **fixations** (`200–250 ms`). In left-to-right alphabetic scripts, the **perceptual span** extends `3–4` characters left of fixation and `14–15` characters right (word identification up to `7–8` characters right, coarse word-length cues beyond). Print and screen-reading studies place comfortable single-column prose at **`60–72 ch`**: shorter lines trigger excessive return sweeps, while wider lines make it harder to land accurately on the start of the next line.
4. **Lateral Crowding (Bouma, 1970; Pelli & Tillman, 2008):** Letter recognition degrades once neighboring glyphs enter critical lateral spacing (**Bouma's Law**). Crowding intensifies near the legibility floor, requiring positive letter-spacing on small labels, whereas large display headings need subtle negative tracking to keep word shapes cohesive.

## Modular Fluid Typographic Ladder

Choose text roles by **step** (`-1` for metadata through `+5` for hero titles). Each step scales smoothly from its container's progress $t = t(W) \in [0, 1]$ using the active profile's body size $B(t)$ and step ratio $r(t)$ ([Adaptation and Density](../01-axioms/adaptation-and-density.md)):

$$s(k, t) = \begin{cases} B(t) \cdot r(t)^k & \text{if } k \ge 0 \\[6pt] \max\!\left(\dfrac{M}{5},\; \dfrac{B(t)}{r_{\text{neg}}^{-k}}\right) & \text{if } k < 0 \end{cases}$$

- **Invariant legibility floor ($s_{\min} = M / 5 = 12.00\text{ u}$):** No readable prose, caption, metadata, or label MAY drop below $12\text{ u}$ (`15.0'` em-height at $1.25'/\text{u}$).
- **Glyph-metric verification note:** The `12.00 u` floor is a logical size minimum, not a glyph measurement. Deployments claiming formal ISO 9241-303 or CPS compliance at a fixed distance MUST measure actual cap-height and x-height for the deployed typeface. At `711.2 mm` (`1 u = 1.25'`), Editorial body prose promoted to `step +1` (`>= 17.87 u`) clears `16'` cap-height for `cap/em ≈ 0.72` faces; faces with `x-height/em ≈ 0.50` need `step +2` (`>= 21.30 u`), a larger root scale, or a taller x-height face to clear the `12'` CPS across all container widths.
- **Negative-step stability:** Dividing negative steps ($k < 0$) by the growing fluid ratio $r(t)$ (`1.192` to `1.420` in Editorial) would shrink captions on wider containers (`12.59 u` down to `11.89 u`). Fixing the divisor at the narrow base ratio $r_{\text{neg}} = r(0)$ ($\sqrt{\gamma}$ in Editorial, $\gamma^{1/4}$ in Dense) keeps negative steps non-decreasing as containers widen, holding constant only when the `12.00 u` floor or a width clamp binds.

### Complete Computed Typographic Scale

Under the Modular Shift Law ($B_{\text{dense}} = B_{\text{ed}} / \sqrt{\gamma}$, $r_{\text{dense}} = \sqrt{r_{\text{ed}}}$), Dense steps align with Editorial at both range endpoints: at `360 u`, Dense `+2` matches Editorial `0` (`15.00 u`) and Dense `+4` matches Editorial `+1` (`17.87 u`); at `1440 u`, Dense `+1` matches Editorial `0` (`16.88 u`), Dense `+3` matches Editorial `+1` (`23.96 u`), and Dense `+5` matches Editorial `+2` (`34.01 u`).

| Step $k$ | Editorial `360 u` | Editorial `900 u` | Editorial `1440 u` | Dense `360 u` | Dense `900 u` | Dense `1440 u` | Semantic Role |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`-1`** | `12.59 u` | `13.55 u` | `14.16 u` | `12.00 u`* | `12.41 u` | `12.97 u` | Captions, metadata, helper text, table headers |
| **`0`** | `15.00 u` | `16.14 u` | `16.88 u` | `12.59 u` | `13.55 u` | `14.16 u` | Body prose, primary reading copy |
| **`+1`** | `17.87 u` | `21.39 u` | `23.96 u` | `13.74 u` | `15.60 u` | `16.88 u` | Lead copy, subsection titles |
| **`+2`** | `21.30 u` | `28.36 u` | `34.01 u` | `15.00 u` | `17.96 u` | `20.11 u` | Card titles, dialog headings |
| **`+3`** | `25.38 u` | `37.59 u` | `48.29 u` | `16.37 u` | `20.67 u` | `23.96 u` | Section headings |
| **`+4`** | `30.24 u` | `49.83 u` | `68.56 u` | `17.87 u` | `23.80 u` | `28.55 u` | Page titles |
| **`+5`** | `36.03 u` | `66.05 u` | `97.34 u` | `19.51 u` | `27.40 u` | `34.01 u` | Hero display headlines |

*\*Clamped by the invariant legibility floor $M / 5 = 12.00\text{ u}$.*

## Zero-Constant Inverse Continuity (Line-Height and Tracking)

Small text needs looser leading and slightly open letter-spacing; large display type needs tighter leading and gentle negative tracking. Monolith computes both automatically from font size $s$ using only $M = 60$ and $n = 3$.

### Optical Line-Height Law

Every flowing line receives its own body height (`1.0 · s`) plus a fixed optical inter-line channel of $M / 2^n = 60 / 8 = 7.5\text{ u}$ (matching Editorial's `tight` spacing step $0.5 B_0$) so return sweeps land cleanly on the next baseline (Rayner, 1998):

$$\operatorname{lineHeight}(s) = 1 + \frac{M / 2^n}{s} = 1 + \frac{7.5}{s}$$

$$\operatorname{lineBox}(s) = s \cdot \operatorname{lineHeight}(s) = s + \frac{M}{2^n}$$

At `15 u` body text, line-height lands on **`1.500` exact** (`lineBox = 22.50 u`). At `12 u` it opens to `1.625`; at `72–96 u` it tightens to `1.104–1.078`. Treat the computed line box as an optical floor: verify descenders, stacked diacritics, and fallback faces on deployed fonts, and increase the line box if glyphs collide or clip. Display headings MUST NOT tighten leading below this floor.

### Bouma-Balanced Letter-Spacing (Tracking) Law

Tracking centers at zero on the canonical body reference $B_0 = M / 4 = 15\text{ u}$ and scales by the inverse cubic quantum $\Delta_0 = \frac{1}{n \cdot 2^n} = \frac{1}{24}$:

$$\operatorname{tracking}(s) = \frac{1}{n \cdot 2^n}\left(\frac{M / 4}{s} - 1\right) = \frac{1}{24}\left(\frac{15}{s} - 1\right)\;\text{em}$$

Below `15 u`, tracking opens to counter Bouma crowding. Above `15 u`, tracking tightens asymptotically toward $-1/24 \approx -0.0417\text{ em}$ so display headlines stay visually cohesive.

| Font Size $s$ | Line-Height $\operatorname{lineHeight}(s)$ | Line Box $\operatorname{lineBox}(s)$ | Letter-Spacing $\operatorname{tracking}(s)$ |
| :---: | :---: | :---: | :---: |
| `12.00 u` | `1.625` | `19.50 u` | `+0.0104 em` |
| `12.59 u` | `1.596` | `20.09 u` | `+0.0080 em` |
| `14.16 u` | `1.530` | `21.66 u` | `+0.0025 em` |
| `15.00 u` | `1.500` | `22.50 u` | `0.0000 em` |
| `16.88 u` | `1.444` | `24.38 u` | `-0.0046 em` |
| `24.00 u` | `1.312` | `31.50 u` | `-0.0156 em` |
| `36.00 u` | `1.208` | `43.50 u` | `-0.0243 em` |
| `48.00 u` | `1.156` | `55.50 u` | `-0.0286 em` |
| `72.00 u` | `1.104` | `79.50 u` | `-0.0330 em` |
| `96.00 u` | `1.078` | `103.50 u` | `-0.0352 em` |

## Control Typography Stability ($t = 0$ Lock and Single-Line Rhythm)

Headings and prose scale with container width, whereas buttons, inputs, selects, menus, tabs, and tree rows hold fixed ergonomic heights ([Rhythm and Spacing](rhythm-and-spacing.md)). Letting control labels expand on wide screens would crowd or clip compact fields.

All interactive control typography therefore follows two rules:

1. **Resolve size at $t = 0$:** Primary control labels and field values lock to $B(0)$, and secondary helper captions lock to $s(-1, 0)$ regardless of container width:
   - **Editorial controls:** `15.00 u` primary label / input value, `12.59 u` helper or caption.
   - **Dense controls:** `12.59 u` primary label / input value, `12.00 u` helper or caption.
2. **Use `lineHeight = 1.0` on single-line chrome:** The optical return-sweep law $\operatorname{lineHeight}(s) = 1 + (M/2^n)/s$ applies to **multi-line flowing text** (prose, headings, descriptions, textareas). Single-line chrome (passive `xs = 20 u` badges, chips, buttons, and `Dense sm = 24 u` inputs) has no second baseline and MUST resolve at `lineHeight = 1.0`, centered vertically so glyphs never clip against `1 u` borders.

## Reading Measure, Numerals, and Multi-Script Integrity

### Reading Measure (`60–72 ch`)
For long-form prose, choose a target measure $T \in [60\text{ ch},\; 72\text{ ch}]$. Given available inline space $A$ after gutters and padding, the column MUST use:

$$T \in [60\text{ ch},\; 72\text{ ch}], \qquad \text{measure} = \min(A, T)$$

Below `60 ch`, including under text magnification, prose wraps within $A$ without shrinking font size or triggering horizontal scroll. Data tables, code listings, media galleries, and canvas editors use their allocated region width; any embedded prose follows the same measure rule.

### Numeric and Tabular Discipline
- Apply **tabular lining numerals (`tabular-nums`)** to all live readouts, counters, timestamps, currency columns, and data tables so updating digits never jitter horizontally.
- Reserve **proportional numerals** for running editorial prose.

### Multi-Script and Bidirectional Adaptation
Three safeguards adapt the typographic rules across writing systems:

- **Logographic scripts (CJK):** Higher stroke density per em square and absent Latin descenders narrow perceptual span to `2–4` characters (Rayner, 1998). Scale optimal prose measure to roughly `30–40` full-width characters (`~60–80` half-width advances) and disable negative display tracking (`tracking >= 0`).
- **Connected and diacritic-rich scripts (Arabic, Devanagari, Thai):** Keep letter-spacing at `0` on cursively connected scripts so ligatures never break, and verify line-box clearance for stacked diacritics.
- **Bidirectional flow (RTL):** Mirror horizontal alignment, logical margins, asymmetric splits, and directional motion along the inline axis while preserving identical mathematical proportions.

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Adaptation and Density](../01-axioms/adaptation-and-density.md)
- [Rhythm and Spacing](rhythm-and-spacing.md)
- [Color and Perception](../03-physics/color-and-perception.md)
- [Data, Media, and Content](../06-patterns/data-media-and-content.md)
