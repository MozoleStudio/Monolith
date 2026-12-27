# Data Visualization

Charts encode quantitative values for rapid perceptual comparison. Poorly encoded charts distort proportions, force eyes to jump between bars and legends, and collapse for color-vision-deficient readers. Monolith grounds visual data encoding in **Cleveland & McGill (1984)**, **Tufte (1983)**, **Shneiderman (1996)**, and **OKLCH perceptual uniformity**.

---

## Cleveland–McGill Perceptual Accuracy Hierarchy

William Cleveland and Robert McGill (1984) proved experimentally that human accuracy in decoding numerical magnitude varies sharply across visual channels. Always encode the **most important quantitative variable** using the highest-ranking channel available:

| Accuracy Rank | Elementary Perceptual Task | Recommended Chart Forms | Precision Guidance |
| :---: | :--- | :--- | :--- |
| **1 (Highest)** | **Position along a common aligned scale** | Dot plots, aligned bar charts, line charts, scatter plots | Default choice for primary quantitative comparison |
| **2** | **Position along non-aligned identical scales** | Small multiples (Tufte, 1983), stacked panels | Ideal for comparing trends across many categories without line tangling |
| **3** | **Length, direction, and angle / slope** | Horizontal bars, sparklines, slope graphs | Strong for part-to-whole bars and rate-of-change; avoid pie charts for $> 3$ slices or close comparisons |
| **4** | **Area** | Bubble plots, treemaps | MUST scale circle **area** (radius $\propto \sqrt{v}$), NEVER radius linearly with value (which squares visual error) |
| **5** | **Volume and curvature** | 3D charts | **Prohibited** for 2D analytical data; perspective foreshortening corrupts human estimation |
| **6 (Lowest)** | **Shading and color saturation** | Heatmaps, choropleth maps | Reserve for spatial density matrices where position is already occupied by geography or grid axes |

### Honesty of Scales and Baselines
- **Bar and area charts MUST start their quantitative axis at `0`.** Truncating a bar chart's baseline exaggerates minor differences visually into dramatic cliffs.
- **Line charts and scatter plots** focusing on subtle variance around a high mean (such as body temperature or stock spreads) MAY use a non-zero baseline ONLY when the axis clearly shows the actual numeric range and omits filled area beneath the line (preventing false area comparison).

---

## Tufte's Data-Ink Ratio and Small Multiples

Edward Tufte (1983) defined the **Data-Ink Ratio** as the fraction of a graphic's ink devoted to non-redundant data representation:

$$\text{Data-Ink Ratio} = \frac{\text{Data-Ink}}{\text{Total Graphic Ink}}$$

Monolith maximizes data-ink clarity through four visual laws:

1. **Subdued Structural Chrome:** Gridlines, axis ticks, and reference baselines SHOULD stay quiet (subtle structural border contrast, `|Lc| ~15–25`) so data marks (`|Lc| >= 45–75`) hold clear foreground emphasis. Omit heavy outer chart boxes, drop shadows behind bars, and decorative background fills.
2. **Direct Labeling Over Distant Legends:** Searching back and forth between a color key at the bottom and five lines inside the plot wastes working memory and forces repetitive saccades. Label series **directly beside line endpoints or bar ends** wherever space allows; reserve legends for dense multi-series scatter plots, maps, or narrow hosts (`<= 480 u`) and crowded endpoints where direct labels cannot fit without colliding, falling back to a wrapped legend row below the axis pairing series color with its non-chromatic line pattern (`LineChart`, `AreaChart`), and staggering adjacent bar value labels vertically when needed (`BarChart`).
3. **Small Multiples Over Spaghetti Plots:** Once a single line chart exceeds **4–5 overlapping series** (crossing Cowan's $4 \pm 1$ visual tracking ceiling), split the data into a synchronized `BentoGrid` of **Small Multiples** sharing identical axes and scales so the eye compares shape and trend instantly without tangled crossings.
4. **Visual Information-Seeking Flow (Shneiderman, 1996):** Complex analytical views SHOULD follow *"Overview first, zoom and filter, then details-on-demand"*: present the macro distribution immediately, enable fluid brush/filter narrowing, and surface exact `tabular-nums` values via `≤ 30 ms` interactive crosshairs or contextual popovers on inspection.

---

## OKLCH Perceptual Chart Palettes and CVD Safety

Standard RGB chart palettes suffer severe perceptual imbalance: bright yellow appears nearly invisible on light canvases while deep blue looks heavy and dominant, biasing viewers toward visually louder series regardless of actual data magnitude.

Monolith derives three strict OKLCH palette families:

1. **Categorical Palettes (Distinct Unordered Series, Max `6` Active Hues):**
   - Lock all categorical series to **harmonized perceptual lightness** (`L ≈ 0.715` on dark surfaces, `L ≈ 0.54` on light surfaces) and balanced chroma so every series carries equal visual weight and satisfies APCA $|L_c| \ge 45$ across all `360°` of hue against `Surface 2`.
   - Space hue angles deliberately away from red-green deuteranopia/protanopia confusion lines, and **pair every color-coded series with a secondary non-chromatic channel** (line dash pattern, distinct point marker geometry, or direct end label) so meaning survives monochrome printing and full color-vision deficiency.
2. **Sequential Ramps (Ordered Low $\to$ High Magnitude):**
   - Vary strictly monotonically along OKLCH lightness $L$ (optionally drifting across adjacent analogous hues). **Rainbow / Jet multi-hue colormaps are forbidden**, as luminance reversals inside rainbow bands create illusory visual Mach edges where no data threshold exists.
3. **Diverging Ramps (Deviation Around a Meaningful Zero or Target):**
   - Anchor the neutral midpoint to `Surface 2 / 3` and branch symmetrically in OKLCH lightness toward two clearly separated hues (positive vs. negative).

---

## Precision Interaction and Universal Accessibility

- **Live inspection:** Hovering, clicking, or tapping with touch/pen on a chart selects the nearest data point and moves a `1 u` vertical crosshair tracking pointer position within `≤ 30 ms`, displaying aligned `tabular-nums` values in a compact floating readout that flips away from viewport edges and finger contact patches (occlusion-safe).
- **Live telemetry discipline:** Real-time streaming charts update without triggering distracting whole-axis scale jitter on every tick; dampen axis rescaling gently and provide a visible **Pause / Resume** control for any continuously animating stream (WCAG 2.2.2).
- **Keyboard and Screen-Reader Parity:** Every interactive chart MUST be keyboard-focusable (`Left/Right` arrows step across data points, `Up/Down` switch series, announcing exact label and value live), provide a concise plain-language summary of the primary trend, and offer a one-action switch to an accessible **`DataTable`** representation of the underlying dataset.

---

## Related

- [Color and Perception](../03-physics/color-and-perception.md)
- [Cognition and Attention](../04-human/cognition-and-attention.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Data, Media, and Content](data-media-and-content.md)
- [Direct Manipulation and Gestures](direct-manipulation-and-gestures.md)
