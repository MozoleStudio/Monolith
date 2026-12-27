# Typography and Reading

Monolith grounds its typographic system in empirical reading science (angular print size, saccadic eye movement physiology, and lateral visual crowding) while deriving every size, line-height, and letter-spacing value from $M = 60$, $n = 3$, and $\gamma$ with zero fitted constants.

---

## Vision Science of Reading

Four peer-reviewed physiological limits establish the boundaries that all Monolith typography MUST obey:

1. **Fluent Angular Range and Critical Print Size (Legge & Bigelow, 2011):** Continuous adult reading maintains peak speed across a tenfold angular band of lowercase x-heights spanning **$0.2^\circ$ (`12'`) to $2.0^\circ$ (`120'`)**. Below the **Critical Print Size (CPS $\approx 0.2^\circ$)**, reading speed falls sharply.
2. **Electronic Display Acuity (ISO 9241-303):** Character height on electronic displays MUST subtend at least **$16'$** ($0.267^\circ$) for reliable legibility, with a preferred comfortable range of **$20'$ to $22'$** ($0.333^\circ$–$0.367^\circ$). Under Monolith's foveolar unit ($1\text{ u} = 1.25'$), Editorial body text (`15.00 u` to `16.88 u`) spans **$18.75'$ to $21.1'$** em-height. This range only partially overlaps the preferred band. Verify character height using the actual font metrics; the em size alone does not establish compliance.
3. **Saccades, Fixations, and Perceptual Span (Rayner, 1998):** Skilled readers execute ballistic **saccades** (`20–35 ms`, spanning `7–9` characters during which visual intake is suppressed) separated by **fixations** (`200–250 ms`). In left-to-right alphabetic scripts, the effective **perceptual span** is asymmetric (`3–4` characters left of fixation and `14–15` characters right; word identification up to `7–8` characters right, coarse word-length geometry beyond). Separately, classic typographic practice and screen-reading studies (Tinker, 1963; Dyson, 2004; Bringhurst, 2012) place comfortable prose columns at **`60–72 ch`**: shorter lines force frequent return sweeps, while longer lines make it harder for the return-sweep saccade to locate the start of the next line.
4. **Lateral Crowding (Bouma, 1970; Pelli & Tillman, 2008):** Letter recognition degrades sharply when adjacent glyphs encroach within critical lateral spacing (**Bouma's Law**). Crowding becomes severe at small angular sizes near the legibility floor, requiring positive inter-letter tracking, whereas large display headlines suffer excess relative inter-glyph air and require subtle negative tracking to preserve word-shape cohesion.

---

## Modular Fluid Typographic Ladder

Every typographic step $k$ computes its size $s(k, t)$ from the active profile's body size $B(t)$ and geometric step ratio $r(t)$ evaluated at container progress $t = t(W) \in [0, 1]$ ([Adaptation and Density](../01-axioms/adaptation-and-density.md)):

$$s(k, t) = \begin{cases} B(t) \cdot r(t)^k & \text{if } k \ge 0 \\[6pt] \max\!\left(\dfrac{M}{5},\; \dfrac{B(t)}{r_{\text{neg}}^{-k}}\right) & \text{if } k < 0 \end{cases}$$

where:
- **Legibility floor:** $s_{\min} = M / 5 = 12.00\text{ u}$ (`15.0'` em-height). No readable prose, caption, metadata, or label MAY drop below $12\text{ u}$. This logical floor does not override the separate character-height requirement. If a measured font/display combination fails, change the face or increase the effective reading scale; do not certify the combination from the nominal ladder.
- **Negative-step stability:** Dividing negative steps ($k < 0$) by the wide desktop ratio $r(1) = \gamma \approx 1.420$ would cause labels to shrink as containers widen ($16.88 / 1.420 = 11.89 < 12.59$). Fixing the divisor at the narrow base ratio $r_{\text{neg}} = r(0)$ ($\sqrt{\gamma}$ in Editorial, $\gamma^{1/4}$ in Dense) makes each negative step non-decreasing as the container widens. A step remains constant while the legibility floor or a width clamp is active.

### Complete Computed Typographic Scale

Because of the Modular Shift Law ($B_{\text{dense}} = B_{\text{ed}} / \sqrt{\gamma}$, $r_{\text{dense}} = \sqrt{r_{\text{ed}}}$), at $360\text{ u}$, Dense `+2` equals Editorial `0` (`15.00 u`) and Dense `+4` equals Editorial `+1` (`17.87 u`); at $1440\text{ u}$, Dense `+1` equals Editorial `0` (`16.88 u`), Dense `+3` equals Editorial `+1` (`23.96 u`), and Dense `+5` equals Editorial `+2` (`34.01 u`).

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

---

## Zero-Constant Inverse Continuity (Line-Height and Tracking)

Both line-height and letter-spacing vary inversely with font size $s$, derived from $M = 60$ and $n = 3$ with zero empirical curve-fit numbers:

### Optical Line-Height Law

To prevent return-sweep line confusion (Rayner, 1998), every line requires its own body height (`1.0 · s`) plus a constant minimum optical inter-line channel equal to one binary-depth division of the base measure, $M / 2^n = 60 / 8 = 7.5\text{ u}$ (identical to Editorial's `tight` spacing step $0.5 B_0$):

$$\operatorname{lineHeight}(s) = 1 + \frac{M / 2^n}{s} = 1 + \frac{7.5}{s}$$

$$\operatorname{lineBox}(s) = s \cdot \operatorname{lineHeight}(s) = s + \frac{M}{2^n}$$

At base body size $s = B_0 = 15\text{ u}$, line-height resolves to **`1.500` exact** (`lineBox = 22.50 u`). At small label sizes (`12 u`), leading opens generously (`1.625`) to prevent ascender-descender crowding; at large display headlines (`72–96 u`), leading tightens (`1.104–1.078`) so multi-line headlines stay cohesive without colliding. Because the absolute channel $M / 2^n = 7.5\text{ u}$ never drops to zero, diacritic-rich scripts (such as Turkish uppercase diacritics, Vietnamese, or stacked Arabic marks) retain vertical clearance above the em box; display headlines MUST NOT compress leading below this optical floor (such as `1.02`).

### Bouma-Balanced Letter-Spacing (Tracking) Law

Relative letter-spacing centers at zero at the canonical body reference $B_0 = M / 4 = 15\text{ u}$ and scales by the inverse cubic quantum $\Delta_0 = \frac{1}{n \cdot 2^n} = \frac{1}{24}$:

$$\operatorname{tracking}(s) = \frac{1}{n \cdot 2^n}\left(\frac{M / 4}{s} - 1\right) = \frac{1}{24}\left(\frac{15}{s} - 1\right)\;\text{em}$$

Below $15\text{ u}$, tracking becomes strictly positive to counter Bouma crowding; above $15\text{ u}$, tracking tightens toward an asymptotic floor of $-1/24 \approx -0.0417\text{ em}$, keeping display typography optically solid.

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

---

## Control Typography Stability ($t = 0$ Lock and Single-Line Rhythm)

Narrative headings and editorial prose expand across wide containers to anchor visual hierarchy. Interactive controls (buttons, text inputs, selects, menus, tabs, tree rows), however, bind to fixed ergonomic heights ([Rhythm and Spacing](rhythm-and-spacing.md)). Allowing control text to expand with container width would cause labels to overflow compact fields on wide displays.

Therefore, **all interactive control typography MUST obey two stability rules**:

1. **Resolve size at $t = 0$:** Primary control labels and field values lock to $B(0)$, and secondary helper captions lock to $s(-1, 0)$ independent of container width:
   - **Editorial controls:** `15.00 u` primary label / input value, `12.59 u` helper or caption.
   - **Dense controls:** `12.59 u` primary label / input value, `12.00 u` helper or caption.
2. **Single-line controls use `lineHeight = 1.0`:** The optical return-sweep formula $\operatorname{lineHeight}(s) = 1 + (M/2^n)/s$ governs **multi-line flowing text** (prose, headings, descriptions, multi-line textareas) where the eye must track across consecutive baselines. Single-line chrome (compact badges `xs = 20 u`, chips, buttons, and single-line inputs `Dense sm = 24 u`) has no second baseline to return-sweep to and MUST resolve with `lineHeight = 1.0`, vertically centered inside its bounded control height so line boxes never clip against `1 u` borders.

---

## Reading Measure, Numerals, and Multi-Script Integrity

### Reading Measure (`60–72 ch`)
Long-form prose MUST constrain its horizontal column width to:

$$\text{measure} \in [60\text{ ch},\; 72\text{ ch}]$$

stated in character advances (`ch`), never fixed units, so the optimal saccadic return sweep holds regardless of typeface or viewing distance. Data tables, code listings, media galleries, and canvas editors are content-bound and fill their allocated region; embedded prose paragraphs inside them retain the `[60 ch, 72 ch]` bound.

### Numeric and Tabular Discipline
- **Tabular lining numerals (`tabular-nums`)** MUST be applied to all dynamic readouts, counters, timestamps, currency columns, and data tables so updating digits never induce horizontal jitter.
- **Proportional numerals** are appropriate only inside running editorial prose.

### Multi-Script and Bidirectional Adaptation
The mathematical ladder and angular laws generalize across writing systems with three optical safeguards:
- **Logographic scripts (CJK):** Because Chinese, Japanese, and Korean glyphs carry higher stroke density per em square and lack Latin descenders, perceptual span narrows to roughly `2–4` characters (Rayner, 1998). Optimal prose measure scales by character density to approximately `30–40` full-width characters (`~60–72` half-width advances), and negative display tracking MUST be disabled (`tracking >= 0`) to preserve glyph separation.
- **Connected and diacritic-rich scripts (Arabic, Devanagari, Thai):** Inter-glyph letter-spacing MUST remain `0` for cursively connected scripts (such as Arabic) so ligatures never break; vertical clearance $M / 2^n$ accommodates stacked diacritics without vertical clipping.
- **Bidirectional flow (RTL):** Horizontal alignment, reading-order margins, asymmetric splits, and directional motion mirror along the inline axis while preserving identical mathematical proportions.

---

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Adaptation and Density](../01-axioms/adaptation-and-density.md)
- [Rhythm and Spacing](rhythm-and-spacing.md)
- [Color and Perception](../03-physics/color-and-perception.md)
- [Data, Media, and Content](../06-patterns/data-media-and-content.md)
