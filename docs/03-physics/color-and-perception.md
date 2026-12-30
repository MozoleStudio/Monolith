# Color and Perception

Color is a light signal processed by a nonlinear human visual system. Arithmetic steps in display RGB produce uneven perceived brightness, hue shifts during dimming, and illegible dark-mode text. Monolith builds its palette in perceptually uniform **OKLCH**, derives lightness steps from the cube root ($1/n = 1/3$), and verifies foreground legibility with **APCA-W3** alongside WCAG 2.2 AA floors on neutral tokens.

## Psychophysical Foundations of Light and Polarity

Four findings from vision science govern the color model:

1. **Stevens's Power Law of Brightness (Stevens, 1957):** Under classic dark-adapted test conditions, perceived brightness $\psi$ compresses physical luminance $Y$ as a cube-root power law:
   $$\psi(Y) = k \cdot Y^{\beta}, \qquad \beta \approx 0.33 \approx \frac{1}{3} = \frac{1}{n}$$
   Although surround luminance shifts the effective exponent on lit displays, uniform perceptual color spaces retain cube-root compression, aligning with Monolith's root exponent $n = 3$.
2. **Perceptually Uniform Cone Compression (Oklab/OKLCH, Ottosson, 2020):** Oklab converts linear tristimulus light to approximate cone responses $(l, m, s)$, applies cube-root compression $(l^{1/3}, m^{1/3}, s^{1/3})$, and expresses color in cylindrical coordinates $(L, C, H)$: lightness $L \in [0, 1]$, chroma $C \ge 0$, and hue angle $H \in [0^\circ, 360^\circ)$. Stepping along $L$ at fixed $C$ and $H$ preserves perceived hue across tints and shades without blue-to-purple drift.
3. **Positive Polarity Advantage and Halation (Piepenbrock et al., 2013, 2014):** Dark text on a light ground yields higher visual acuity and faster proofreading than light text on a dark ground for both younger and older readers. Higher screen luminance constricts the pupil (increasing depth of field), while bright strokes on pure black (`L = 0`) trigger **halation**, where intraocular light scatter blurs fine letterforms.
4. **Polarity-Asymmetric Contrast: APCA-W3 (Somers):** Symmetric contrast ratios fail in dark mode and saturated midtones. APCA-W3 models polarity directly using simple-power luminance $Y = 0.2126729\,R^{2.4} + 0.7151522\,G^{2.4} + 0.0721750\,B^{2.4}$, a dark-end soft clamp ($Y' = Y$ for $Y > 0.022$, else $Y' = Y + (0.022 - Y)^{1.414}$), and separate polarity exponents:
   $$S_{\text{light-bg}} = 1.14\left(Y'_{\text{bg}}{}^{0.56} - Y'_{\text{txt}}{}^{0.57}\right) \quad (Y_{\text{bg}} > Y_{\text{txt}})$$
   $$S_{\text{dark-bg}} = 1.14\left(Y'_{\text{bg}}{}^{0.65} - Y'_{\text{txt}}{}^{0.62}\right) \quad (Y_{\text{bg}} < Y_{\text{txt}})$$
   Signed Lightness Contrast $L_c = 100(S - 0.027)$ for $S \ge 0.1$, $L_c = 100(S + 0.027)$ for $S \le -0.1$, and $L_c = 0$ inside the dead band gives $L_c \in [-108, +106]$ calibrated to font size and stroke weight. Because APCA-W3 is a W3C draft specification, Monolith pairs it with WCAG 2.2 AA floors (`>= 4.5:1` for neutral text per SC 1.4.3 and `>= 3:1` for UI control boundaries per SC 1.4.11) on shipped neutral tokens across all three surface tiers in both polarities.

## Surface Ladders and Halation Compensation

Pure `#000000` maximizes dark-mode halation and pure `#ffffff` maximizes light-mode glare. Both polarities anchor on **glare-softened, low-chroma neutral grounds** (`C <= 0.010`, warm neutral hue $H_{\text{base}} \approx 75^\circ$, bracketed by quantized sRGB seeds `#0d0a07` at `69.9°` and `#f4f1ea` at `87.5°`) so neutral canvases never bias color judgment.

Surface elevation steps shift OKLCH lightness $L$ in multiples of the inverse cubic lightness quantum $\Delta L_0 = \dfrac{1}{n \cdot 2^n} = \dfrac{1}{24} \approx 0.0417$:

- **Light polarity step:** $\Delta L_{\text{light}} = -\dfrac{\Delta L_0}{\sqrt{\gamma}} \approx -0.0350$ per tier. Constricted pupils resolve subtle tonal steps on bright screens without muddying the canvas.
- **Dark polarity step:** $\Delta L_{\text{dark}} = +\Delta L_0 \cdot \gamma \approx +0.0592$ per tier. Dilated pupils and screen flare compress dark discrimination, so dark surfaces take a $\gamma^{3/2} \approx 1.69\times$ wider step to separate layers cleanly without heavy borders.

| Surface Tier | Light Polarity Target $L$ (nominal, $\Delta L = -0.035$) | Dark Polarity Target $L$ (nominal, $\Delta L = +0.059$) | Structural Role |
| :--- | :---: | :---: | :--- |
| **Surface 1 (Ground)** | `L ≈ 0.955` | `L ≈ 0.145` | Root canvas and primary reading ground |
| **Surface 2 (Container)** | `L ≈ 0.920` | `L ≈ 0.204` | Cards, panels, solid inputs, data tables |
| **Surface 3 (Interactive / Nested)** | `L ≈ 0.885` | `L ≈ 0.263` | Active pills, hovered surfaces, nested overlays, recessed tracks |

Nominal targets allow up to `0.004` absolute OKLCH lightness deviation from sRGB quantization of the ground seeds. Across the shipped ladder, the largest measured deviation is `0.0038` on light `Surface 3` (`0.8888` vs. `0.885`; light ground measures `0.9585`) and `0.0033` on dark `Surface 3` (`0.2663` vs. `0.263`).

### Surface Stepping Discipline
- Place static containers (`Surface 2`) on the ground (`Surface 1`), and nested controls or active fills (`Surface 3`) inside containers.
- Skip directly from `Surface 1` to `Surface 3` only when isolating a standalone pill or badge.
- Interactive pointer states shift from rest ([States and Affordances](../05-communication/states-and-affordances.md)): **Hover** shifts by $\pm \Delta L_0$ (`±0.042`), **Pressed** by $\mp \Delta L_0 / \sqrt{\gamma}$ (`∓0.035`), and **Disabled** dims opacity to $\gamma^{-n} \approx 0.35$.
- On solid semantic and brand fills, attempt the standard state shift first. If a shift pushes $L$ outside $[0, 1]$, drops the paired foreground below $|L_c| = 75$, or collapses two states after encoding, reverse direction or step further along a valid direction while clamping chroma to gamut. `Rest`, `Hover`, and `Pressed` MUST remain distinct and meet `|Lc| >= 75` on the emitted colors; report an error if no valid candidate exists.

## Ink Hierarchy and APCA Contrast Locks

Every ink tier MUST meet its APCA $|L_c|$ minimum against **all three surface tiers** (`Surface 1`, `Surface 2`, and `Surface 3`), so labels stay legible on raised chips and highlighted rows as well as on the root ground.

| Ink Role | Minimum APCA $\|L_c\|$ | Preferred Target | Typographic Context |
| :--- | :---: | :---: | :--- |
| **Primary body and headings** | `>= 75` | `>= 90` | Fluent body copy ($B(t)$), headings, active labels |
| **Secondary prose and descriptions** | `>= 60` | `>= 70` | Supporting descriptions, subtitles, inactive tab labels |
| **Muted metadata and placeholders** | `>= 45` | `>= 50` | Timestamps, helper captions ($\ge 12\text{ u}$), table headers |
| **Focus contours and active edges** | `>= 48` (dark) / `>= 58` (light) | `>= 60` | Keyboard focus rings (including invalid and destructive controls) and full-opacity selection outlines on `Surface 3` |
| **Non-text structural boundaries** | `>= 15` (subtle) / `>= 30` (control) | `>= 30` | Dividers (`>= 15`); interactive control borders and passive structural icons (`>= 30`) |

Additional contrast scope notes:

- **Highlight contour vs. focus contour:** The supplementary `1 u` `50%` pointer-highlight contour on directional rows is pointer-exploration reinforcement, not a focus contour, and never replaces the non-chromatic selection mark.
- **Icons and control borders:** Interactive icons require APCA $|L_c| \ge 45$ (preferred $\ge 60$, [Iconography and Symbols](../02-mathematics/iconography-and-symbols.md)); purely decorative icons are exempt. Shipped neutral control borders also clear WCAG 2.2 SC 1.4.11 (`>= 3:1`).
- **Neutral text calibration:** Shipped neutral text inks (`primary`, `secondary`, `muted`) blend the opposite polarity ground with the active ground in Oklab (`100% / 84% / 68%` opposite ground in dark polarity; `100% / 74% / 59%` opposite ground in light polarity) at rest. Recheck text against shifted state backgrounds (such as `muted` on hovered `Surface 3`) after encoding, strengthening the ink or stepping to a stronger tier whenever needed to retain both the role's APCA floor and WCAG `>= 4.5:1`. Where light `Surface 3` physically caps maximum black contrast below `90` (`#0d0a07` reaches `~84.2 |Lc|` vs. `~84.4` for pure black), preferred and increased-contrast targets saturate at `100%` opposite polarity ink.
- **Neutral border calibration and quantization buffer:** Neutral borders overlay the opposite polarity ground as semi-transparent alpha colors composited over `Surface 1–3`, solved via bisection so `subtle < control < hover` stays strictly ordered (`APCA >= 15` subtle; `APCA >= 30` and `WCAG >= 3:1` control; `APCA >= 45` dark / `>= 60` light hover). Border and status solvers add a `+1` $|L_c|$ APCA buffer (plus `+0.05` WCAG ratio on control borders) to absorb 8-bit sRGB and browser Oklab quantization.
- **Disabled exemption:** Non-interactive `Disabled` controls attenuated to $\gamma^{-n} \approx 0.35$ opacity are exempt from active contrast floors ([Universal Accessibility](../04-human/universal-accessibility.md)).

## Algorithmic Brand Accent Synthesis

Supply any product brand color $(L_{\text{in}}, C_{\text{in}}, H_{\text{in}})$ in OKLCH (Class IV seed). Monolith synthesizes a complete nine-stop ramp (`100` through `900`) inside the two polarity ground planes and automatically solves accessible text and focus colors.

| Stop | `100` | `200` | `300` | `400` | `500` | `600` | `700` | `800` | `900` |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Target OKLCH $L$** | `0.90` | `0.81` | `0.72` | `0.63` | `0.54` | `0.45` | `0.36` | `0.27` | `0.19` |

Spanning $L_{100} = 0.90$ (inside light ground `0.955`) to $L_{900} = 0.19$ (above dark ground `0.145`) keeps ramp endpoints separated from page grounds. At each stop $L$, chroma follows a trigonometric bell curve clamped to the display gamut boundary $C_{\max,\text{gamut}}(L, H)$ (sRGB baseline, expanding into Display-P3 on wide-gamut displays without changing $L$ or $H$):

$$C(L) = \min\!\Bigl(C_{\text{ref}} \cdot \sin(\pi L),\; C_{\max,\text{gamut}}(L, H)\Bigr)$$

Here $C_{\text{ref}} = C_{\text{in}} / \sin(\pi \cdot \operatorname{clamp}(L_{\text{in}}, 0.05, 0.95))$ sets the peak amplitude so the envelope passes through $(L_{\text{in}}, C_{\text{in}})$ for all in-range seeds $L_{\text{in}} \in [0.05, 0.95]$ while smoothly attenuating seeds near pure black or pure white without dividing by zero.

### Seed Preservation Rules
- **In-band seeds (canonical mid-band $L_{\text{in}} \in [0.49, 0.59]$):** Stop `500` preserves the exact input brand color unchanged. If the paired `on-accent` foreground falls below $|L_c| = 75$ against the emitted `500` stop (typically above $L_{\text{in}} > 0.56$), stop `500` darkens iteratively in `0.005` OKLCH `L` steps along the seed's hue and chroma envelope until $|L_c| \ge 75$, staying inside `[0.49, 0.59]`.
- **Out-of-band seeds ($L_{\text{in}} < 0.49$ or $L_{\text{in}} > 0.59$, such as bright yellow or deep navy):** The active accent fill preserves the exact brand color whenever a documented `on-accent` candidate directly reaches $|L_c| \ge 75$ against it (dark ink on bright fills, light ink on dark fills). In the 9-stop ramp, stop `500` still synthesizes a monotonic intermediate value whenever the raw seed sits outside stops `400` and `600`, keeping focus-stop traversal strictly ordered. If no candidate reaches $|L_c| \ge 75$ against the out-of-band seed, both the active fill and stop `500` synthesize from the target lightness profile with the mid-band fill lock applied.

### Automatic Accessible Pair Solving

Solve both tokens against the final encoded colors; if encoding quantization drops below threshold, continue stepping:

1. **Foreground on Accent (`on-accent`):** Evaluates the light polarity ground, pure white, and the dark polarity ground against the accent fill. Prefer a neutral polarity ground over pure white whenever it reaches $|L_c| \ge 75$; otherwise pick the highest-contrast candidate and apply the `500` darkening step if needed. Emitted pairs MUST reach `75`; report failure if no compliant in-band color exists.
2. **Focus Accent (`accent-focus`):** Walks the ramp outward (`300 -> 200 -> 100` in dark polarity until $|L_c| \ge 48$ against `Surface 3`; `600 -> 700 -> 800 -> 900` in light polarity until $|L_c| \ge 58$ against `Surface 3`) and selects the first qualifying stop. Report an unsatisfied constraint if no stop qualifies. Semantic states solve their own compliant focus inks.

## Semantic Status Equity and Color-Vision Independence

Raw sRGB primaries carry uneven perceptual brightness: pure yellow sits at `L ≈ 0.968`, green at `0.866`, and red at `0.628`. Monolith calibrates semantic status hues in OKLCH so `warning`, `success`, and `danger` carry balanced weight across surfaces:

- **Canonical status seeds:** `warning` (`L = 0.72, C = 0.135, H = 82°`), `success` (`L = 0.58, C = 0.145, H = 152°`), and `danger` (`L = 0.565, C = 0.195, H = 24°`).
- **Role-specific tokens:** Each status derives a translucent tint (`16%` alpha in dark polarity; `14%` warning and `12%` success/danger in light polarity), an APCA-calibrated border (`>= 30` with `+1` buffer), and a verified foreground ink (`>= 60` across neutral surfaces and tinted backgrounds).
- **Solid semantic controls:** Filled semantic buttons meet `|Lc| >= 75` across interactive states, and destructive focus contours meet the `Surface 3` focus floor (`>= 48` dark / `>= 58` light, [States and Affordances](../05-communication/states-and-affordances.md)).

### Non-Chromatic Redundancy Invariant

Roughly `8%` of biological males and `0.5%` of females have red-green or blue-yellow color-vision deficiency (CVD). **Color MUST NEVER be the sole carrier of meaning, state, or validation error.** Pair every semantic hue with at least one non-chromatic cue: an icon glyph, label text, border pattern, or spatial indicator.

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Light, Materials, and Elevation](light-materials-and-elevation.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Cognition and Attention](../04-human/cognition-and-attention.md)
