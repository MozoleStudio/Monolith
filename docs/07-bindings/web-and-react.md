# Web and React Binding

This chapter documents the Web, CSS, React 19, Base UI, and Tailwind CSS v4 realization of Monolith shipped under `@mozole/monolith-core`, `@mozole/monolith`, and `@mozole/monolith-icons`. All Web-specific mechanisms (CSS custom properties, container queries, SVG displacement filters, browser compositor rules, and Tailwind cascade layers) live here so Parts I through VI stay platform-independent.

## Unit Binding on the Web

At the W3C reference desktop viewing distance ($D = 711.2\text{ mm} = 28\text{ in}$), one Monolith unit projects to $1\text{ u} = 0.2586\text{ mm}$ ($1.25'$ visual angle), while one W3C CSS reference pixel equals $0.2646\text{ mm}$ ($1.278'$). The `2.3%` gap lies below the human Weber length discrimination threshold (`~3–5%`).

The Web binding therefore maps **`1 u := 1 CSS px`** for indirect-pointer surfaces and uses `@media (pointer: coarse)` (`--touch-min: 44px` minimum hit size on both axes and minimum row pitch) as its logical proxy for direct touch.

Typographic and spacing tokens scale via `--type-unit: calc(1rem / 16)` so `1 u === 1 CSS px` at the default `16 px` browser root while scaling proportionally whenever a user raises root font size. Nominal control heights (`--ctrl-*`) remain anchored in CSS px as minimums (`min-height`): at `200%` text magnification, any control whose text outgrows its nominal height expands vertically without clipping.

## Package Architecture and Entry Points

Monolith ships as three coordinated npm packages under `@mozole`:

| Import Path | Role | Runtime Boundary |
| :--- | :--- | :--- |
| `@mozole/monolith-core` | Pure TypeScript formulas (geometry, fluid scale, foveolar projection, OKLCH/APCA color, chart palettes, motion, elevation, static meniscus BMP generator) | Framework-free (Node / RSC / Edge / Browser safe) |
| `@mozole/monolith-core/tokens.css` | Standalone CSS custom properties, typography tokens, and optical glass classes | Headless / framework-agnostic styling |
| `@mozole/monolith` | All 85 component families and 5 layout primitives across 7 waves, `MonolithProvider`, `ConcentricProvider`, `MeasuredShape` (depends on `@mozole/monolith-core`) | Client (`'use client'`) |
| `@mozole/monolith/surfaces-actions` | Wave 1 subpath: Surfaces, Layout & Actions (17 families + 5 layout primitives) | Client (`'use client'`) |
| `@mozole/monolith/core-forms` | Wave 2 subpath: Core Forms (13 families) | Client (`'use client'`) |
| `@mozole/monolith/advanced-forms` | Wave 3 subpath: Advanced Forms (8 families) | Client (`'use client'`) |
| `@mozole/monolith/navigation` | Wave 4 subpath: Navigation (10 families) | Client (`'use client'`) |
| `@mozole/monolith/overlays` | Wave 5 subpath: Overlays (9 families) | Client (`'use client'`) |
| `@mozole/monolith/data-feedback` | Wave 6 subpath: Data & Feedback (24 families) | Client (`'use client'`) |
| `@mozole/monolith/data-visualization` | Wave 7 subpath: Data Visualization (4 families) | Client (`'use client'`) |
| `@mozole/monolith/core` | Convenience re-export of `@mozole/monolith-core` for React consumers | Framework-free (Node / RSC / Edge / Browser safe) |
| `@mozole/monolith/cn` | Standalone `cn()` class-name merger (`twMerge(clsx(...))`) without client component imports | Framework-free (Node / RSC / Edge / Browser safe) |
| `@mozole/monolith/styles.css` | Complete precompiled stylesheet: tokens, optical glass, component styles, and base CSS reset | Application root import |
| `@mozole/monolith/styles-no-preflight.css` | Component styles and tokens without a global CSS reset (for apps managing their own reset) | Application root import |
| `@mozole/monolith/tokens.css` | CSS custom properties, typography tokens, and optical glass classes only | Headless / custom styling |
| `@mozole/monolith-icons/svg/*.svg` | `1,072` icons (`648` outline + `424` `-filled`) across `6,432` standalone SVG files: default `24 u` (`svg/<Name>.svg`) plus five harmonic optical cuts (`svg/{12,15,20,24,30}/<Name>.svg`, stroke `w = S / 12`) | Static SVG assets (framework-free, zero runtime deps) |
| `@mozole/monolith-icons/sprites/*.svg` | Six SVG symbol sprites (`sprite.svg` aliasing `sprite-24.svg`, plus `sprite-{12,15,20,24,30}.svg`) keyed by `mozole-*` symbol IDs | Static SVG assets (framework-free, zero runtime deps) |

### Runtime Provider Contract (`MonolithProvider`)

Mounting `<MonolithProvider theme="dark" density="editorial">` at the application root coordinates six runtime behaviors:

1. **Root attribute sync:** Writes `data-theme` (`dark` | `light`) and `data-density` (`editorial` | `dense`) onto `<html>` so CSS custom properties resolve identically inside portals mounted under `document.body`.
2. **Single meniscus SVG filter:** Mounts one hidden `<MeniscusGlassFilter />` (`#monolith-meniscus-refract`) per document to avoid duplicate filter IDs across glass surfaces.
3. **Context propagation:** Distributes theme, density, and geometry state via React Context (`useMonolith`, `useConcentricRadius`, `useMeasuredRadius`).
4. **Runtime brand accent solving:** Accepts an optional `accent` hex string and computes an APCA-verified `100..900` OKLCH ramp, `--on-accent`, and `--accent-focus` via `resolveAccentTokens`.
5. **Reduced-transparency opt-in (`reducedTransparency`):** Optional boolean prop (inherited by nested providers) stamping `data-reduced-transparency="true"` on `<html>` so browsers without `prefers-reduced-transparency` (such as Firefox) can still trigger the exact same opaque `--surface-2` collapse across all surfaces and portals.
6. **Scrollbar contract (`scrollbars`):**
   - `scrollbars="monolith"` (default) stamps `data-scrollbars` on `<html>` and hides native scrollbars inside a cascade layer (`scrollbar-width: none`, overridable by consumer rules outside the layer) without replacing native wheel, touch, keyboard, or `window` scroll mechanics.
   - One root overlay host paints transient Monolith tracks for whichever page or element is scrolling, enforcing Scrollbar Safe Zone Rules 1 and 2 (edge offset and corner-clearance end inset) without reserving a layout gutter. Tracks appear during scroll or near the scroller's end edge, linger `900 ms` before fading, and support pointer-captured thumb dragging.
   - Wrapped `ScrollArea` viewports render their own tracks with all three Safe Zone rules (including Rule 3 overflow gutter) and are skipped by the shared host; any element marked `data-native-scrollbar` opts back into native scrollbars, and `scrollbars="native"` disables the host entirely. Because the document reserves no native scrollbar gutter, locking page scroll introduces zero horizontal shift.

### Seven-Wave Component Inventory (85 Component Families + 5 Layout Primitives)

1. **Wave 1: Surfaces, Layout & Actions (17 families + 5 layout primitives):** `Surface`, `Card`, `BentoGrid`, `SplitLayout`, `TileStrip`, `GlassSurface`, `ScrollStage`, `ScrollTrack`, `Region` / `Section` / `Stack` / `Cluster` / `Prose`, `Heading`, `Text` (`Bdi`), `Badge` (`StatusDot`), `Divider`, `Button`, `IconButton`, `Toggle` / `ToggleGroup`, `Link`, `VisuallyHidden`.
2. **Wave 2: Core Forms (13):** `Field`, `Input`, `PasswordInput`, `InputGroup`, `Textarea`, `NumberField`, `Select`, `Combobox`, `MultiSelect`, `Checkbox`, `RadioGroup`, `Switch`, `Slider`.
3. **Wave 3: Advanced Forms (8):** `InputOTP`, `TagInput`, `ColorPicker`, `Calendar`, `DatePicker`, `DateRangePicker`, `TimePicker`, `FileDropzone`.
4. **Wave 4: Navigation (10):** `AppShell`, `FloatingNav` (`FloatingNavGroup`), `Toolbar`, `SplitButton`, `Menubar`, `NavigationMenu`, `Sidebar`, `Tabs`, `Breadcrumb`, `Pagination`.
5. **Wave 5: Overlays (9):** `Dialog`, `AlertDialog`, `Drawer`, `CommandPalette`, `Popover`, `HoverCard`, `DropdownMenu`, `ContextMenu`, `Tooltip`.
6. **Wave 6: Data & Feedback (24):** `DataTable`, `TreeView`, `PropertyInspector`, `Stat`, `Avatar` (`AvatarGroup`), `Timeline`, `CodeBlock`, `Kbd`, `Alert`, `Banner`, `Toast`, `Progress`, `Spinner`, `Skeleton`, `EmptyState`, `Accordion`, `Collapsible`, `Stepper`, `Carousel`, `Marquee`, `ScrollArea`, `ResizablePanel`, `MediaFrame`, `Scrim`.
7. **Wave 7: Data Visualization (4):** `BarChart`, `LineChart`, `AreaChart`, `Sparkline`.

## CSS Realization of Mathematical Laws

### Cubic Superellipse and Circular Fallback
- **Supporting browsers (`@supports (corner-shape: superellipse(1.585))`):** Sets `corner-shape: superellipse(1.585)` ($k = \log_2(3) \approx 1.58496$) with `--corner-scale: 1`.
- **Fallback browsers:** Sets `--corner-scale: 0.70435` ($1 / \gamma$) so circular `border-radius` preserves identical $45^\circ$ diagonal clearance and concentric alignment.

### Container-Local Cube-Root Progress (`100cqw`)
- **Viewport and container progress:** `:root` computes unitless viewport progress via `tan(atan2(100vw, 1px))` and `pow(..., calc(1 / var(--n)))`. Inside `.monolith-container` hosts (`Region`, `Section`, `BentoGrid`, `SplitMain`, `SplitSide`), `container-type: inline-size` establishes the query host and a direct child wrapper (`.monolith-container-inner` or `.monolith-container-tracks`) rebinds `--fluid-w` to `tan(atan2(100cqw, 1px))` to recompute `--type-base`, `--rhythm`, and `--space-*` locally. `.monolith-tile-strip-host` isolates `7M` / `10M` column stepping for `TileStrip`.
- **Reading-measure inheritance and shrink-to-content safety:** When `Section` enables `measure` (`max-w-[var(--measure-max)]`), `contained` defaults to `false` (matching `Prose`) so a `72 ch` column inherits its parent type scale without shrinking itself via a nested `100cqw` query; callers may opt in via `contained={true}`. Inline controls and portaled overlays MUST NOT declare `container-type: inline-size` because inline containment disables shrink-to-content sizing.
- **Nested density `@scope` support:** Browsers supporting `@scope` resolve arbitrarily nested `editorial` / `dense` subtrees. Fallback selectors on browsers without `@scope` (Firefox ESR, Safari `< 17.4`) support `dense` nested inside `editorial` but not reversing back to `editorial` inside `dense`, as disclosed under the [Binding Contract](binding-contract.md) legacy fallback rule.

### Layout-Space Measurement and Portal Isolation
- `MeasuredShape` and `useMeasuredRadius` read untransformed dimensions from `ResizeObserver` (`entry.borderBoxSize`, falling back to `offsetWidth` / `offsetHeight`), ignoring CSS `transform` animations that distort `getBoundingClientRect()`.
- `ConcentricProvider` tracks accumulated outer borders (`borderWidth={1}` on bordered shells) and paddings. Every portal root (`DropdownMenu`, `Select`, `Combobox`, `CommandPalette`, `Dialog`, `Drawer`, `Popover`) isolates its radius and concentric context so trigger-strip padding never leaks across React Context into `document.body`; both a `standalone` provider at the portal root and a `ConcentricReset` inside wide modal panels reset accumulation cleanly to zero.
- Collapsible horizontal navigation slots (`CollapsibleSlot` inside `FloatingNav`) measure inner layout width via `ResizeObserver` and transition pixel `width` (restoring `overflow-visible` when settled open) instead of CSS Grid `0fr/1fr`, which clips focus rings inside shrink-to-fit `inline-flex` islands.

### Focus Ring Selectors and Specificity Discipline
- **Outward focus ring (`.monolith-focusable`):** Renders via `::after` inheriting `corner-shape: superellipse(1.585)` with outer border-box `border-radius: calc((var(--r, 16px) + var(--gamma) * var(--focus-ring-offset)) * var(--corner-scale) + var(--focus-ring-width))`. Keeping `--focus-ring-width` outside `--corner-scale` holds the inner ring edge concentric at `R_el + γ · offset` on superellipses and `R_el / γ + offset` on circular fallback with zero drift. Void elements (`<input>`, `<textarea>`, `<select>`) fall back to native `outline`.
- **Inset focus ring (`.monolith-focusable-inset`):** Traces inward at `inset: var(--focus-ring-offset, 2px)` with radius `max(0px, calc((var(--r, 16px) - var(--gamma) * var(--focus-ring-offset, 2px)) * var(--corner-scale) - var(--focus-inset-border, 0px)))` so bordered hosts subtract full border thickness `b` in both superellipse and circular fallback modes.
- **Inset contour (`.monolith-focus-directional`):** Draws `1px` inset border plus `1px` inset `box-shadow` via `::after`. The highlighted selector uses `.monolith-focus-directional:where(:not([data-focus-side])):where([data-highlighted], [data-active])::after` at specificity `(0, 1, 1)` so `:focus-visible::after` at `(0, 2, 1)` and `[data-destructive]:focus-visible::after` at `(0, 3, 1)` override cleanly without `!important`.

## Optical Glass and Chromium Compositor Discipline

`@mozole/monolith-core` generates a build-time static `96×96` 24-bit BMP displacement map (`STATIC_MENISCUS_MAP_96`) consumed by `#monolith-meniscus-refract` (`feGaussianBlur` + `feDisplacementMap`).

- **Clear optical glass (`.glass-meniscus`):** Chromium 139+ applies `backdrop-filter: url(#monolith-meniscus-refract) blur(2px)`; Safari and Firefox fall back to `backdrop-filter: blur(8px)` on a transparent fill.
- **Frosted readability glass (`.glass-meniscus-frosted`):** Chromium 139+ applies `backdrop-filter: blur(6px) url(#monolith-meniscus-refract) blur(2px)` over a neutral frost tint; Safari and Firefox fall back to `backdrop-filter: blur(12px)` over `--glass-frost-bg`.

### Three Browser Compositor Rules
1. **Enter frosted surfaces at `opacity: 1`:** Under CSS Filter Effects Level 2, `opacity < 1` creates a Chromium `Backdrop Root` that hides underlying content until `opacity` reaches `1`, causing glass to pop in at animation end. Enter frosted overlays at `opacity: 1` from frame 0 using pure `translate` settle motion (relying on `backdrop-filter` directly without unconditional `will-change: backdrop-filter`).
2. **Never stack `backdrop-blur` scrims behind frosted panels:** Modal scrims paint `--scrim-c2` (a 9-stop $C^2$ radial gradient) with zero `backdrop-blur`, and nested portals step down to opaque `--surface-3` (`backdrop-filter: none`).
3. **Protect specular rims in Tailwind cascade:** Never apply `shadow-[var(--shadow-4)]` directly onto `.glass-meniscus*` elements (`@layer utilities` overrides `@layer components` and erases specular rims). Pass `[--glass-elevation:var(--shadow-4)]` instead.

## Tailwind CSS v4 Cascade and Slot Discipline

1. **`@layer utilities` overrides `@layer components`:** Never place `bg-[var(--surface-2)]`, `shadow-*`, or `data-[highlighted]:bg-[var(--surface-3)]` directly on `.glass-meniscus*` or `.monolith-focus-directional` hosts.
2. **`cn()` utility merging:** Combines `twMerge(clsx(...))` so consumer utilities override component defaults while semantic Monolith classes pass through intact.
3. **`data-slot` contract:** Every exported component stamps `data-slot="<kebab-name>"` for deterministic styling and testing.
4. **User-preference media queries:**
   - **Reduced motion (`@media (prefers-reduced-motion: reduce)`):** Collapses duration tokens to `0.01ms` (preserving `transitionend` events required by Base UI portals per [Motion and Kinematics](../03-physics/motion-and-kinematics.md)) and clears `translate: none`, `scale: none`, `transform: none`, and `transition-delay: 0ms` on `.monolith-popup-motion`, `.monolith-modal-motion`, `.monolith-drawer-motion`, and `.monolith-toast-motion` so frame 0 renders settled.
   - **Reduced transparency (`@media (prefers-reduced-transparency: reduce)` and `[data-reduced-transparency="true"]`):** Collapses live glass classes to opaque `--surface-2` with `backdrop-filter: none` while leaving nested `--surface-3` surfaces untouched. Where a browser does not yet support `prefers-reduced-transparency` (such as Firefox), apps wire an explicit toggle to `<MonolithProvider reducedTransparency>` (`data-reduced-transparency="true"`); native OS detection takes effect automatically once supported.
   - **Increased contrast (`@media (prefers-contrast: more)`):** Keeps surfaces and the accent ramp intact while raising `--ink-secondary` toward `|Lc| >= 90` (saturating at `100%` opposite polarity ink where light `Surface 3` caps black contrast near `~84.2 |Lc|`), `--ink-muted` toward `>= 75`, `--border-subtle` to `>= 45`, `--border-strong` and `--border-hover` to full polarity ink, and `--accent-focus` to the extreme accent stop or full polarity ink (`MonolithProvider` mirrors this live via `matchMedia` for custom accents), reinforcing hover and highlight tints with high-contrast contours.
   - **Forced colors (`@media (forced-colors: active)`):** Maps glass and surface borders to `CanvasText` and focus or highlight contours to `Highlight` while retaining `2 u` focus geometry.
   - **200% text magnification and `320 CSS px` reflow:** Typographic and spacing tokens scale through `--type-unit: calc(1rem / 16)` while `100cqw` keeps `t(W)` container-width driven. Cap `ch` minimums at available width and let text-bearing controls grow above nominal `--ctrl-*` heights. Verify `320 CSS px` reflow (WCAG SC 1.4.10) and `200%` text resize (WCAG SC 1.4.4) as separate checks.
5. **Dual APCA + WCAG 2.2 AA neutral calibration:** Resting neutral text inks mix the opposite polarity ground with the active ground in Oklab (`100% / 84% / 68%` dark; `100% / 74% / 59%` light, where light `--ink-muted` reaches `4.695:1` WCAG and `60.92` APCA on `Surface 3`). Neutral borders mix the opposite polarity ground with `transparent` in Oklab (alpha-composited over `Surface 1–3`): dark `--border-strong` (`47.81%`), light `--border-strong` (`~45.92%`), and light `--border-hover` (`~60.34%`) clear their APCA and WCAG `>= 3:1` floors across all three tiers. Recheck text against shifted fills per [Color and Perception](../03-physics/color-and-perception.md).

### The Touch Floor on the Web

Because `1 u := 1 CSS px` is a logical coordinate binding and CSS does not expose physical pixels-per-inch, a stylesheet cannot measure `9.6 mm` directly. Under `@media (pointer: coarse)`, the Web binding enforces WCAG 2.2 SC 2.5.5 (`44 CSS px`, roughly `6.9–7.3 mm` on handheld displays at `153–163` logical ppi, `6.86 mm` at `163 ppi`). Native bindings with access to hardware PPI enforce the full `9.6 mm` floor. Precision pointers enforce at least `24 CSS px` on both axes, even when visual chrome is smaller.

## Web Adapter Constants

These parameters belong to the Web adapter, keeping Parts I–VI platform-independent:

| Constant | Value | Why the adapter owns it |
| :--- | :--- | :--- |
| Superellipse CSS exponent | `1.585` ($k = \log_2(3)$) | Rounded parameterization passed to CSS `corner-shape: superellipse(...)` |
| Coarse-pointer touch floor | `44 px` (`--touch-min`) | Logical Web proxy from WCAG 2.2 SC 2.5.5 where physical PPI is unavailable |
| Precision-pointer target floor | `24 px` | Minimum hit area on both axes matching WCAG 2.2 SC 2.5.8 |
| Meniscus displacement map | `96 x 96 px`, 24-bit BMP | Texture sampled by the browser SVG filter; no universal law fixes bitmap dimensions |
| Pre-blur, clear / frosted | `0 px` / `6 px` | Compositor filter geometry (only frosted glass pre-blurs before meniscus refraction) |
| Post-blur, clear / frosted | `2 px` / `2 px` | Compositor filter geometry applied after `url(#monolith-meniscus-refract)` on both glass tiers |
| Blur fallback ladder | `8 px` / `12 px` | Used when SVG `url(#...)` refraction inside `backdrop-filter` is unsupported (Safari/Firefox fallback) |
| SVG filter pre-blur (`stdDeviation`) | `1.6 px` | `feGaussianBlur` inside `#monolith-meniscus-refract` before displacement (separate from CSS `backdrop-filter` blur) |
| Frosted fill alpha, dark / light | `44 %` / `54 %` | Ground-dependent fill of the frosted surface |
| Fallback focus ring | `(R + gamma x offset) / gamma + width` | Under `--corner-scale`, the inner focus edge divides by $\gamma$ while `--focus-ring-width` (and inset `--focus-inset-border`) stays unscaled, preserving exact circular concentricity ($\gamma(2) = 1$) |
| Specular inner highlight | `1 px` at the top edge | Maps the universal `1 u` dark-polarity highlight onto one CSS pixel |
| Overlay settle offsets | `4 px` (`--popup-settle`), `2 px` (`--popup-settle-compact`), `8 px` (`--modal-settle`) | `M/15`, `M/30`, and `2M/15` directional settle distances for popups, tooltips, and modals/toasts |
| Reduced-motion token floor | `0.01 ms` | Non-zero CSS transition duration preserving `transitionend` completion callbacks required by Base UI portals |
| Modal scrim radial stops | `9` stops (`8` equal intervals) | Discrete CSS `radial-gradient` sampling of the continuous $C^2$ smootherstep scrim (`--scrim-c2`) |
| Root rem divisor | `16` (`calc(1rem / 16)`) | Anchors typographic and spacing `u` values to `1 CSS px` at the `16 px` browser default while scaling with root font magnification |
| Scrollbar overlay linger | `900 ms` | Idle fade-out delay for the shared page/element scrollbar overlay host after scroll or pointer activity |
| Stacking CSS `z-index` tokens | `10 / 20 / 30 / 40 / 50` (`sticky / header / drawer / modal / toast`) | Concrete decimal CSS z-index mapping preserving the ordinal `0..5` stacking hierarchy |

- **Zero-shift scroll locking:** Measure removed scrollbar width before locking body overflow, add that width to existing padding at the scrollbar edge, and restore original padding on final unlock.
- **Optical cap-height trim (`capTrim`):** Interactive labels and compact controls MAY opt into CSS `text-box-trim: trim-both; text-box-edge: cap alphabetic` via `.monolith-cap-trim` / `Text capTrim`; browsers without `text-box-trim` ignore it cleanly.
- **Scroll-linked and continuous streams:** `ScrollStage` and `ScrollTrack` publish normalized `--scroll-progress` (`0..1`) passively via `requestAnimationFrame` and `ResizeObserver` without intercepting `wheel` events. `Marquee` duplicates its track inside an `aria-hidden="true"` sibling that hides under `prefers-reduced-motion: reduce`.

## Automated Verification Suite

The workspace uses **pnpm 12** (`pnpm@12.29.0`) and verifies conformance through these scripts:

| Command | Verification Scope |
| :--- | :--- |
| `pnpm tokens:build` | Regenerates `monolith.css` tokens and the static meniscus BMP map |
| `pnpm build:packages` | Generates CSS tokens and meniscus BMP, then compiles `@mozole/monolith-core` and `@mozole/monolith` |
| `pnpm build` | Alias for `pnpm build:packages` |
| `pnpm lint` | ESLint flat config (`typescript-eslint`, `react-hooks`, `jsx-a11y`) |
| `pnpm typecheck` | Builds workspace packages, then runs strict TypeScript across core, UI, and test suites (`pnpm run typecheck:built` skips rebuilding) |
| `pnpm test` | Builds workspace packages and runs the full built test suite (`pnpm run test:built` runs against existing dist outputs) |
| `pnpm test:e2e` | Complete browser E2E suite (DOM interaction flows + Chromium compositor checks) |
| `pnpm test:compositor` | Verifies frame-0 frosted readiness, `--scrim-c2`, scroll-lock `paddingRight`, `Escape` focus return, non-flying pill indicators, `rubberBand` drag, single-active frosted pass, `100cqw` monotonicity, and reduced-preference fallbacks |
| `pnpm audit:geometry` | Measures rendered `.monolith-shape` surfaces across routes and profiles, Range-measured corner clearance, `R_outer - b - γ·P` nesting, live portals, disclosure toggle states, and `360px` mobile / `768px` tablet / `667×375` short-landscape zero-overflow sweeps |
| `pnpm test:concentric` | Verifies four-corner nested `.monolith-shape` pairs against multi-depth border/padding accumulation, free-standing fallbacks, and ARIA trigger overlay sweeps |
| `pnpm audit:touch` | Coarse-pointer reach (`44 CSS px`) and precision reach (`24 CSS px`) |
| `pnpm audit:contrast` | Rendered text contrast |
| `pnpm audit:deadcode` | Reports unused exports, files, and types (`knip`) |
| `pnpm audit:duplication` | Checks code duplication across packages |
| `pnpm audit:css` | Runs Stylelint CSS/compositor rules against generated and package stylesheets |
| `pnpm audit:size` | Checks package bundle sizes against budgets |
| `pnpm audit:code` | Runs static code audit suite (`audit:deadcode`, `audit:duplication`, `audit:css`, `audit:size`) |
| `pnpm audit:all` | Runs all six browser audits (`audit:geometry`, `audit:contrast`, `audit:touch`, `test:concentric`, `test-dom-interactions`, `test-compositor-motion`) |
| `pnpm test:docs` | Document integrity and cross-chapter contracts |
| `pnpm test:icons` | Validates `@mozole/monolith-icons` package exports, outline/filled inventory parity across all five harmonic optical sizes (`12, 15, 20, 24, 30 u`), stroke-width (`S / 12`) and SVG safety contracts, and exact markup parity across all six SVG sprites |
| `pnpm test:mutations` | Isolated negative controls against a baseline |

## Module Responsibility Map

Each normative law in Parts I through VI maps to a concrete `@mozole/monolith-core` module:

- **`constants.ts` & `scale.ts`:** Define root constants (`M = 60`, `n = 3`, $\gamma$, $2^{-n}$, $\Delta_0 = 1/24$), derive container-local cube-root progress $t(W)$ and Dense body size $B_{\text{ed}}(t)/\sqrt{\gamma}$ (`12.59 u -> 14.16 u`), align harmonic control heights to exact `M = 60` fractions (`20, 24, 30, 36, 40, 45, 48 u`), and implement the 10-step monotone spacing ladder plus inverse line-height `1 + (M/8)/s` and tracking `(1/24)(B_0/s - 1)`.
- **`projection.ts`:** Implements foveolar projection $1\text{ u}(D) = 2D\tan(1.25^\circ / 120)$ and the Dual Scaling Theorem across direct touch (`9.6 mm`), spatial gaze (`72 u` / `1.50°`), and indirect pointers.
- **`geometry.ts`:** Implements hyperbolic corner radius $R(S_0)$, border-aware concentric inner radius ($R_{\text{outer}} - b - \gamma P$), reciprocal circular fallback ($R / \gamma$), two-layer padding presets (`bentoShellPadding`, `concentricShellPadding`, `stripShellPadding`, `cardPadding`), the Dense cramping guard (`panelShellPadding`), axial corner clearance $C(R)$, outward focus ring radius ($R_{\text{el}} + \gamma \cdot \text{offset}$), and parametric $n = 3$ superellipse sampling.
- **`elevation.ts` & `glass.ts`:** Implement octave elevation heights `z = 5, 10, 20, 40 u` with hyperbolic shadow opacity dilution and dark-polarity `1 u` top-edge specular highlight (`2 F_0 = 0.08`), disabled attenuation $\gamma^{-3} \approx 0.35$, dielectric glass constants ($n_{\text{glass}} = 1.50$, $F_0 = 0.04$), Schlick Fresnel reflectance (`85° / 60°`), meniscus flat core $\rho_0 = 2(1 - 2^{-1/3}) \approx 0.413$ with clamped $C^2$ ramp, and the synchronous `96×96` 24-bit BMP displacement-map generator.
- **`motion.ts`:** Implements hyperbolic durations on $[\tau_p, T_{\text{Doherty}}] = [100, 400]\text{ ms}$, stagger cap, Flash–Hogan $C^2$ minimum-jerk and cubic deceleration curves, hyperbolic rubber-band overscroll (`D = 2M = 120 u`), stacking `z-index` tokens, and the interruptible damped harmonic spring solver with bounded cube-root mass $m(A) = \operatorname{clamp}(0.5,\; (A/M^2)^{1/3},\; 4)$.
- **`color.ts`:** Derives polarity-asymmetric surface lightness steps and interactive state shifts from $\Delta L_0 = 1/24 \approx 0.0417$, solves APCA-W3 and WCAG 2.2 neutral borders and semantic status roles, synthesizes gamut-bounded 9-stop brand ramps (`resolveAccentTokens`), and generates $C^2$ scrim stops.
- **`charts.ts`:** Implements six-hue CVD-safe OKLCH iso-luminant categorical palettes (`--chart-1`..`--chart-6`) for dark (`L ≈ 0.715`) and light (`L ≈ 0.54`) surfaces, paired monochrome-safe dash and marker channels, and gamut-bounded sequential and diverging OKLCH scales.
- **`generate-tokens.ts` (and `index.ts`):** Generates `packages/core/tokens/monolith.css` (custom properties, container-query fluid scale, `@scope` / fallback density rules, solved borders and status tokens, optical glass classes, focus rings, and preference fallbacks) and `packages/core/tokens/glass-map.ts` (`STATIC_MENISCUS_MAP_96`); `index.ts` re-exports all runtime modules alongside `PRISM_REFRACTION`.

## Related

- [Binding Contract](binding-contract.md)
- [Bibliography and Constant Ledger](bibliography.md)
- [Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)
- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
