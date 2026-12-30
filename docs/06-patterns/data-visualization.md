# Data Visualization

Charts encode numbers for rapid visual comparison. Monolith grounds data visualization in **Cleveland & McGill (1984)**, **Tufte (1983)**, **Shneiderman (1996)**, and perceptually balanced **OKLCH** color palettes.

## Cleveland–McGill Perceptual Accuracy Hierarchy

Human accuracy in reading quantitative values drops sharply from position down to color shading (Cleveland & McGill, 1984). Encode the primary quantitative metric on the highest-ranking visual channel available:

| Accuracy Rank | Elementary Perceptual Task | Recommended Chart Forms | Precision Guidance |
| :---: | :--- | :--- | :--- |
| **1 (Highest)** | **Position along a common aligned scale** | Dot plots, aligned bar charts, line charts, scatter plots | Default for primary quantitative comparison |
| **2** | **Position along non-aligned identical scales** | Small multiples (Tufte, 1983), stacked panels | Best for comparing trends across many categories without overlapping lines |
| **3** | **Length, direction, and angle / slope** | Horizontal bars, sparklines, slope graphs | Strong for part-to-whole bars and rate of change; avoid pie charts past `3` slices or close comparisons |
| **4** | **Area** | Bubble plots, treemaps | MUST scale circle **area** (radius $\propto \sqrt{v}$), NEVER radius linearly with value (which squares visual error) |
| **5** | **Volume and curvature** | 3D charts | **Prohibited** for 2D analytical data; perspective foreshortening distorts estimation |
| **6 (Lowest)** | **Shading and color saturation** | Heatmaps, choropleth maps | Reserve for density matrices where geography or grid axes already occupy position |

### Honesty of Scales and Baselines
- **Bar and area charts MUST start their quantitative axis at `0`.** Truncated baselines exaggerate small differences into misleading cliffs.
- **Line charts and scatter plots** examining tight variance around a high mean (such as body temperature or yield spreads) MAY use a non-zero baseline only when axis bounds are labeled clearly and no filled area sits beneath the line.

## Tufte's Data-Ink Ratio and Small Multiples

Maximize the **Data-Ink Ratio** (Tufte, 1983), the share of graphic ink devoted to non-redundant data:

$$\text{Data-Ink Ratio} = \frac{\text{Data-Ink}}{\text{Total Graphic Ink}}$$

1. **Subdued Structural Chrome:** Keep gridlines, axis ticks, and reference baselines quiet (`|Lc| ~15–25`) so series strokes, categorical bars, and high-magnitude ramp endpoints (`|Lc| >= 45–75`) hold foreground priority. (Low-magnitude cells on sequential heatmaps and choropleths intentionally sit near the canvas ground along the lightness ramp.) Omit outer chart boxes, bar drop shadows, and decorative fills.
2. **Direct Labeling Over Distant Legends:** Place series labels directly beside line endpoints or bar ends whenever space allows, avoiding repeated eye jumps to a separate legend. Fall back to a wrapped legend row below the axis pairing color with non-chromatic line pattern (`LineChart`, `AreaChart`) on dense scatter plots, maps, narrow hosts (`<= 480 u`), or colliding endpoints; stagger adjacent `BarChart` value labels vertically when needed.
3. **Small Multiples Over Spaghetti Plots:** Split overlapping line charts into a synchronized `BentoGrid` of **Small Multiples** sharing identical axes once series count exceeds **4–5** (Cowan's $4 \pm 1$ visual tracking ceiling).
4. **Information-Seeking Flow (Shneiderman, 1996):** Follow *"Overview first, zoom and filter, then details-on-demand"*: show the macro distribution first, support fluid filtering, and reveal exact `tabular-nums` values on demand via `≤ 30 ms` crosshairs or contextual readouts.

## OKLCH Perceptual Chart Palettes and CVD Safety

Standard RGB palettes skew visual attention toward naturally luminous hues (bright yellow vanishes on light grounds while deep blue dominates). Monolith builds three OKLCH palette families with balanced perceptual weight and color-vision-deficiency (CVD) safety:

### 1. Categorical Palettes (Max `6` Active Hues)
- **Design rule:** Lock all categorical hues to harmonized lightness (`L ≈ 0.715` dark, `L ≈ 0.54` light) meeting APCA $|L_c| \ge 45$ on `Surface 2`. Overlapping line plots still split into Small Multiples past `4–5` series; the `6`-hue limit covers discrete bars and synchronized small multiples without repeating colors. Space hues clear of red-green confusion zones (`[12°, 35°]` vs. `[125°, 165°]`) and pair every series with a non-chromatic channel (dash pattern, marker shape, or direct label).
- **Reference parameters:** Across `360°`, the minimum sRGB gamut chroma limits round to `0.092` (light) and `0.122` (dark); compute exact gamut limits at each hue and verify contrast on the emitted color. Canonical CVD-safe anchors (`252°, 76°, 192°, 334°, 42°, 294°`) target chroma `0.132` (dark) and `0.138` (light), clamped to `0.94 × C_max,sRGB` ([Constant Provenance Ledger](../07-bindings/bibliography.md)).

### 2. Sequential Ramps (Ordered Low $\to$ High Magnitude)
- **Design rule:** Step strictly monotonically in OKLCH lightness $L$ from `0.30 -> 0.86` (dark) and `0.86 -> 0.30` (light). **Rainbow / Jet colormaps are forbidden**, since luminance reversals create false visual boundaries.
- **Reference parameters:** Bound analogous hue drift to `<= 90°` total span (default `-28°` from `252°`), targeting chroma `0.135` scaled by the sequential floor envelope `0.58 + 0.42·sin(πL)` and clamped to `0.94 × C_max,sRGB` so endpoint stops keep hue identity.

### 3. Diverging Ramps (Deviation Around Zero or Target)
- **Design rule:** Anchor the neutral midpoint at `Surface 3` (`C <= 0.010`, matching [Color and Perception](../03-physics/color-and-perception.md)) and branch symmetrically in lightness toward `L = 0.74` (dark) or `L = 0.44` (light) along two separated CVD-safe hues.
- **Reference parameters:** Default endpoints pair `42°` (negative) and `248°` (positive) at target chroma `0.14`, clamped to `0.94 × C_max,sRGB`.

## Precision Interaction and Universal Accessibility

- **Live inspection:** Hovering, clicking, or tapping selects the nearest data point and tracks a `1 u` vertical crosshair within `≤ 30 ms`, displaying aligned `tabular-nums` values in a floating readout that flips clear of viewport edges and touch contact points.
- **Live telemetry discipline:** Dampen automatic axis rescaling on streaming charts so ticks do not jitter continuously, and include a visible **Pause / Resume** control for live animated streams (WCAG 2.2.2).
- **Keyboard and Screen-Reader Parity:** Every interactive chart MUST be keyboard-focusable (`Left/Right` arrows step across points, `Up/Down` switch series, announcing label and value live), include a concise plain-language trend summary, and provide a one-action switch to an accessible **`DataTable`** view of the underlying data.

## Related

- [Color and Perception](../03-physics/color-and-perception.md)
- [Cognition and Attention](../04-human/cognition-and-attention.md)
- [Universal Accessibility](../04-human/universal-accessibility.md)
- [Data, Media, and Content](data-media-and-content.md)
- [Direct Manipulation and Gestures](direct-manipulation-and-gestures.md)
