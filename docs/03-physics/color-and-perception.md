# Color and Perception

Color in an interface is a physical light signal decoded by a nonlinear biological visual system. Treating color as arithmetic coordinates in display-encoded RGB guarantees uneven perceived brightness, accidental hue shifts during dimming, and unreadable text on dark surfaces. Monolith builds its entire chromatic system in perceptually uniform **OKLCH**, governs lightness transitions through the **cubic root** ($1/n = 1/3$), and locks foreground-background legibility with **APCA-W3**.

---

## Psychophysical Foundations of Light and Polarity

Four established findings in vision science govern Monolith's color architecture:

1. **Stevens's Power Law of Brightness (Stevens, 1957):** Under classic dark-adapted psychophysical test conditions, perceived brightness $\psi$ grows compressively as a power function of physical stimulus luminance $Y$:
   $$\psi(Y) = k \cdot Y^{\beta}, \qquad \beta \approx 0.33 \approx \frac{1}{3} = \frac{1}{n}$$
   Although surround adaptation shifts the effective exponent on lit displays, modern uniform color spaces retain the cube-root compression as a practical perceptual model aligned with Monolith's root exponent $n = 3$.
2. **Perceptually Uniform Cone Compression (Oklab/OKLCH, Ottosson, 2020):** Oklab transforms linear tristimulus light into approximate retinal cone responses $(l, m, s)$, applies the exact **cube-root nonlinearity** $(l^{1/3}, m^{1/3}, s^{1/3})$, and projects into cylindrical coordinates $(L, C, H)$: perceptual lightness $L \in [0, 1]$, chroma $C \ge 0$, and hue angle $H \in [0^\circ, 360^\circ)$. Moving along $L$ while holding $C$ and $H$ constant preserves perceived hue across tints and shades without the blue-to-purple drift of older models.
3. **Positive Polarity Advantage and Halation (Piepenbrock et al., 2013, 2014):** Dark text on a light background (positive polarity) consistently yields higher visual acuity and faster proofreading than light text on a dark background (negative polarity), across both younger and older readers. Two optical mechanisms drive this asymmetry:
   - Higher ambient screen luminance constricts the human pupil, increasing ocular depth of field and sharpening the retinal image.
   - Bright glyphs on pure black (`L = 0`) trigger **halation** (intraocular light scatter that bleeds bright strokes outward into dark surrounds), blurring fine letterforms, especially for astigmatic and aging eyes.
4. **Polarity-Asymmetric Contrast — APCA-W3 (Somers):** Legacy contrast ratios (such as WCAG 2.x relative luminance ratio) assume symmetric perception across polarities and fail severely in dark mode and saturated midtones. APCA-W3 models polarity directly using separate nonlinear exponents on linearized luminance $Y$:
   $$S_{\text{light-bg}} = Y_{\text{bg}}^{0.56} - Y_{\text{txt}}^{0.57} \quad (Y_{\text{bg}} > Y_{\text{txt}})$$
   $$S_{\text{dark-bg}} = Y_{\text{bg}}^{0.65} - Y_{\text{txt}}^{0.62} \quad (Y_{\text{bg}} < Y_{\text{txt}})$$
   producing a signed Lightness Contrast score $L_c \in [-108, +106]$ calibrated to spatial frequency (font size and stroke weight). APCA-W3 remains a W3C draft specification rather than a finalized recommendation; Monolith mandates APCA-W3 exclusively for contrast conformance.

---

## Surface Ladders and Halation Compensation

Pure `#000000` maximizes halation in dark mode, while pure `#ffffff` maximizes glare in light mode. Both polarities therefore anchor to **low-chroma, glare-softened neutral grounds** (Class IV Aesthetic Seed: warm paper/charcoal hue $H_{\text{base}} \approx 75^\circ$, bracketed by the quantized sRGB seeds `#0d0a07` at `69.9°` and `#f4f1ea` at `87.5°`; ultra-low chroma $C \le 0.010$ so color judgment on canvases remains accurate).

Surface elevation steps shift along OKLCH lightness $L$ in multiples of the inverse cubic lightness quantum $\Delta L_0 = \dfrac{1}{n \cdot 2^n} = \dfrac{1}{24} \approx 0.0417$:

- **Light polarity surface step:** $\Delta L_{\text{light}} = -\dfrac{\Delta L_0}{\sqrt{\gamma}} \approx -0.0350$ per tier. Because constricted pupils resolve small tonal separations on bright canvases, a modest downward step separates elevated cards and recessed controls without muddying the ground.
- **Dark polarity surface step:** $\Delta L_{\text{dark}} = +\Delta L_0 \cdot \gamma \approx +0.0592$ per tier. Because dilated pupils and ambient screen flare compress dark-tone discrimination, dark surfaces require a $\gamma^{3/2} \approx 1.69\times$ wider lightness step to remain optically separable without relying on harsh borders.

| Surface Tier | Light Polarity Target $L$ (nominal, $\Delta L = -0.035$) | Dark Polarity Target $L$ (nominal, $\Delta L = +0.059$) | Structural Role |
| :--- | :---: | :---: | :--- |
| **Surface 1 (Ground)** | `L ≈ 0.955` | `L ≈ 0.145` | Root canvas and primary reading ground |
| **Surface 2 (Container)** | `L ≈ 0.920` | `L ≈ 0.204` | Cards, panels, solid inputs, data tables |
| **Surface 3 (Interactive / Nested)** | `L ≈ 0.885` | `L ≈ 0.263` | Active pills, hovered surfaces, nested overlays, recessed tracks |

The maximum permitted absolute difference from a nominal surface is `0.004` in OKLCH lightness. Targets are approximate: the roots are quantized sRGB seeds, so their measured OKLCH lightness drifts from these figures, and every derived tier inherits that offset. The worst measured deviation is `0.0038` (light `Surface 3`, `0.8888` against a nominal `0.885`); the light ground measures `0.9585` against `0.955`, and on the dark side the worst is `0.0033` (`0.2663` against `0.263`).

### Surface Stepping Discipline
- Place static containers (`Surface 2`) on the ground (`Surface 1`), and nested controls or active fills (`Surface 3`) inside containers.
- Avoid skipping directly from `Surface 1` to `Surface 3` except to separate a standalone interactive pill or badge.
- Interactive pointer states shift lightness by the same perceptual quantum ([States and Affordances](../05-communication/states-and-affordances.md)): **Hover** shifts by $\pm \Delta L_0$ (`±0.042`), **Pressed** shifts opposite by $\mp \Delta L_0 / \sqrt{\gamma}$ (`∓0.035`), and **Disabled** attenuates opacity to $\gamma^{-n} \approx 0.35$. On solid filled semantic or brand accent controls (`accent`, `danger`), if the standard shift direction would drop the paired foreground ink (`on-accent`, `on-danger`) below $|L_c| \ge 75$, the state fill reverses or steps along the contrast-preserving direction until $|L_c| \ge 75$ holds.

---

## Ink Hierarchy and APCA Contrast Locks

Every surface ink tier MUST satisfy its APCA $|L_c|$ minimum against **all three surface tiers** (`Surface 1`, `Surface 2`, and `Surface 3`), not solely against the root canvas. Text that passes on a dark ground often falls below legibility when placed on a raised `Surface 3` chip or highlighted menu row.

| Ink Role | Minimum APCA $\|L_c\|$ | Preferred Target | Typographic Context |
| :--- | :---: | :---: | :--- |
| **Primary body and headings** | `>= 75` | `>= 90` | Fluent body copy ($B(t)$), headings, active labels |
| **Secondary prose and descriptions** | `>= 60` | `>= 70` | Supporting descriptions, subtitles, inactive tab labels |
| **Muted metadata and placeholders** | `>= 45` | `>= 50` | Timestamps, helper captions ($\ge 12\text{ u}$), table headers |
| **Focus contours and active edges** | `>= 48` (dark) / `>= 58` (light) | `>= 60` | Keyboard focus rings (including invalid and destructive controls) and active selection outlines evaluated on `Surface 3` |
| **Non-text structural boundaries** | `>= 15` (subtle) / `>= 30` (control) | `>= 30` | Dividers (`>= 15`); interactive input borders and passive icons conveying structural cues (`>= 30`; purely decorative icons exempt); interactive icons `>= 45` (preferred `>= 60`) per [Iconography and Symbols](../02-mathematics/iconography-and-symbols.md) |

---

## Algorithmic Brand Accent Synthesis

Products supply arbitrary brand colors (luminous yellow, deep midnight navy, neon cyan, muted terracotta). Naive fixed lightness offsets collapse bright inputs into white and dark inputs into black, destroying state differentiation and failing contrast.

Given any Class IV brand seed color $(L_{\text{in}}, C_{\text{in}}, H_{\text{in}})$ in OKLCH, Monolith synthesizes a complete nine-step ramp (`100` through `900`) bounded inside the two polarity ground planes: from $L_{100} = 0.90$ (just inside the light ground `0.955`) down to $L_{900} = 0.19$ (just above the dark ground `0.145`) so ramp extremes never wash into ground white or sink into ground black. At each stop $L$, chroma follows a trigonometric bell envelope clamped to the display gamut boundary $C_{\max,\text{gamut}}(L, H)$ (sRGB baseline, optionally expanding into Display-P3 on wide-gamut renderers without altering lightness or hue):

$$C(L) = \min\!\Bigl(C_{\text{ref}} \cdot \sin(\pi L),\; C_{\max,\text{gamut}}(L, H)\Bigr)$$

where $C_{\text{ref}} = C_{\text{in}} / \sin(\pi \cdot \operatorname{clamp}(L_{\text{in}}, 0.05, 0.95))$ reconstructs the peak chroma amplitude so the bell envelope passes through $(L_{\text{in}}, C_{\text{in}})$ while avoiding division by zero near the luminance poles.

When the supplied seed already lies inside the canonical mid-band ($L_{\text{in}} \in [0.49, 0.59]$), stop `500` preserves the exact input color unmodified, with one approved exception: if the resulting `on-accent` foreground reaches only $|L_c| < 75$ against the emitted `500` stop, `500` MUST darken along the seed's own hue and chroma envelope until $|L_c| \ge 75$, and MUST stay inside the `[0.49, 0.59]` band while doing so.

When a supplied brand seed falls outside the canonical mid-band ($L_{\text{in}} < 0.49$ or $L_{\text{in}} > 0.59$, such as luminous yellow or monochrome black/white), `--accent` preserves the exact input brand color whenever at least one documented `on-accent` candidate reaches $|L_c| \ge 75$ directly against the seed (pairing dark polarity ink with luminous fills and light polarity ink with deep fills); in the resolved ramp, stop `500` synthesizes a monotonic intermediate step whenever the preserved seed falls outside stops `400` and `600` so focus-stop traversal remains strictly ordered. If no candidate reaches $|L_c| \ge 75$ against the out-of-band seed, `--accent` and stop `500` synthesize from the canonical target profile and apply the mid-band fill lock above.

### Automatic Accessible Pair Solving

From the synthesized ramp, two critical tokens MUST be solved mathematically rather than chosen by eye:

1. **Foreground on Accent (`on-accent`):** Evaluates the light polarity ground, pure white, and the dark polarity ground against the accent fill. If a neutral polarity ground reaches $|L_c| \ge 75$, prefer it over pure white; otherwise choose the maximum-contrast candidate and apply the `500` correction above if needed. The emitted pair MUST reach 75; if no compliant in-band solution exists, report failure.
2. **Focus Accent (`accent-focus`):** Walks the ramp outward (`300 -> 200 -> 100` in dark polarity until $|L_c| \ge 48$ against `Surface 3`; `600 -> 700 -> 800 -> 900` in light polarity until $|L_c| \ge 58$ against `Surface 3`). Select the first qualifying stop. If no stop qualifies, report the unsatisfied constraint rather than returning an unverified color. Semantic states must solve their own compliant focus ink.

---

## Semantic Status Equity and Color-Vision Independence

Semantic hues (`success`, `warning`, `danger`) MUST be calibrated in OKLCH so they carry balanced perceptual weight rather than letting high-luminance yellow overpower red or green. Because human yellow sensitivity peaks at higher OKLCH lightness (`L ≈ 0.72`) than red (`L ≈ 0.56`) or green (`L ≈ 0.58`), each semantic role pairs a distinct background tint, border contour, and APCA-verified foreground ink rather than reusing one raw fill for all three jobs. Solid filled semantic controls obey the primary foreground floor (`|Lc| >= 75`) across interactive states, and destructive focus contours meet the `Surface 3` focus floor (`>= 48` dark / `>= 58` light) per [States and Affordances](../05-communication/states-and-affordances.md).

### Non-Chromatic Redundancy Invariant

Roughly `8%` of biological males and `0.5%` of females exhibit red-green or blue-yellow color-vision deficiency (CVD). **Color MUST NEVER be the sole carrier of meaning, state, or validation error.** Every semantic signal MUST combine hue with at least one non-chromatic differentiator: a distinct icon glyph, explicit label text, structural border pattern, or spatial indicator.

---

## Related

- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Light, Materials, and Elevation](light-materials-and-elevation.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [States and Affordances](../05-communication/states-and-affordances.md)
- [Cognition and Attention](../04-human/cognition-and-attention.md)
