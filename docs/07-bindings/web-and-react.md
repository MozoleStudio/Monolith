# Web and React Binding

This document specifies the concrete Web, CSS, React 19, Base UI, and Tailwind CSS v4 realization of Monolith shipped under `@mozole/monolith-core` and `@mozole/monolith`. Web-specific mechanisms (CSS custom properties, container queries, SVG displacement filters, Chromium compositor rules, and Tailwind cascade layers) live here so Parts I through VI remain platform-independent.

---

## Unit Binding on the Web

At the W3C reference desktop viewing distance ($D = 711.2\text{ mm} = 28\text{ in}$), one Monolith unit projects to $1\text{ u} = 0.2586\text{ mm}$ ($1.25'$ visual angle), whereas the W3C CSS reference pixel equals $0.2646\text{ mm}$ ($1.278'$ visual angle). The `2.3%` difference lies below the human Weber length discrimination threshold (`~3–5%`).

Therefore, the Web binding maps **`1 u := 1 CSS px`** for indirect-pointer surfaces, while using a logical proxy for the anatomical floor via `@media (pointer: coarse)` (`--touch-min: 44px` minimum hit size on both axes and minimum pitch on touch devices).

Typographic tokens scale through `--type-unit: calc(1rem / 16)` so `1 u === 1 CSS px` at the standard `16 px` browser root while scaling proportionally whenever a reader adjusts their browser or operating-system root font size.

---

## Package Architecture and Entry Points

Monolith ships as two coordinated npm packages under `@mozole`, separating framework-free mathematics and CSS tokens from React 19 components:

| Import Path | Role | Runtime Boundary |
| :--- | :--- | :--- |
| `@mozole/monolith-core` | Pure TypeScript formulas (geometry, fluid scale, OKLCH/APCA color, motion, elevation, static meniscus BMP generator) | Framework-free (Node / RSC / Edge / Browser safe) |
| `@mozole/monolith-core/tokens.css` | Standalone CSS custom properties, typography tokens, and optical glass classes | Headless / framework-agnostic styling |
| `@mozole/monolith` | 85 component families and 5 layout primitives across 7 waves, `MonolithProvider`, `ConcentricProvider`, `MeasuredShape` (depends on `@mozole/monolith-core`) | Client (`'use client'`) |
| `@mozole/monolith/core` | Convenience re-export of `@mozole/monolith-core` for React package consumers | Framework-free (Node / RSC / Edge / Browser safe) |
| `@mozole/monolith/cn` | Standalone `cn()` class-name merger (`twMerge(clsx(...))`) without client component imports | Framework-free (Node / RSC / Edge / Browser safe) |
| `@mozole/monolith/styles.css` | Complete precompiled stylesheet: tokens, optical glass, component styles, and base CSS reset | Application root import |
| `@mozole/monolith/styles-no-preflight.css` | Component styles and tokens without a global CSS reset (for apps managing their own reset) | Application root import |
| `@mozole/monolith/tokens.css` | CSS custom properties, typography tokens, and optical glass classes only | Headless / custom styling |

### Runtime Provider Contract (`MonolithProvider`)

Mounting one `<MonolithProvider theme="dark" density="editorial">` at the application root manages five Web runtime contracts automatically:

1. Synchronizes `data-theme` (`dark` | `light`) and `data-density` (`editorial` | `dense`) on the root `<html>` element so CSS custom properties resolve identically inside portals mounted directly under `document.body`.
2. Mounts a single hidden SVG `<MeniscusGlassFilter />` (`#monolith-meniscus-refract`) per document, preventing duplicate SVG filter ID collisions across multiple glass surfaces.
3. Propagates density and polarity via React Context (`useMonolith`, `useConcentricRadius`, `useMeasuredRadius`) without prop drilling.
4. Accepts an optional custom `accent` hex color and computes an APCA-verified `100..900` OKLCH ramp, `--on-accent`, and `--accent-focus` at runtime via `resolveAccentTokens`.
5. **Scrollbar contract (`scrollbars`):** With `scrollbars="monolith"` (the default) the provider stamps `data-scrollbars` on the root `<html>` element, and no native scrollbar is painted anywhere on the page: `scrollbar-width: none` applies to the page and to every element, inside a cascade layer so a consumer rule outside it overrides. Native scrolling is not replaced: wheel, touch, keyboard, anchors and `window` scroll APIs behave as before. A single host mounted by the root provider draws the Monolith track for whichever page or element is scrolling, on the same Scrollbar Safe Zone geometry as `ScrollArea`: the track appears while that scroller moves and when the pointer approaches its end edge, fades out after a short linger, and the thumb is draggable with pointer capture. `ScrollArea` viewports draw their own track and are skipped by the host; an element marked `data-native-scrollbar` opts out. `scrollbars="native"` leaves the browser's scrollbars untouched and mounts no host. Because the page no longer reserves a native scrollbar gutter, locking page scroll no longer shifts the canvas.

### Seven-Wave Component Inventory (85 Component Families + 5 Layout Primitives)

1. **Wave 1 — Surfaces, Layout & Actions (17 families + 5 layout primitives):** `Surface`, `Card`, `BentoGrid`, `SplitLayout`, `TileStrip`, `GlassSurface`, `ScrollStage`, `ScrollTrack`, `Region` / `Section` / `Stack` / `Cluster` / `Prose`, `Heading`, `Text` (`Bdi`), `Badge` (`StatusDot`), `Divider`, `Button`, `IconButton`, `Toggle` / `ToggleGroup`, `Link`, `VisuallyHidden`.
2. **Wave 2 — Core Forms (13):** `Field`, `Input`, `PasswordInput`, `InputGroup`, `Textarea`, `NumberField`, `Select`, `Combobox`, `MultiSelect`, `Checkbox`, `RadioGroup`, `Switch`, `Slider`.
3. **Wave 3 — Advanced Forms (8):** `InputOTP`, `TagInput`, `ColorPicker`, `Calendar`, `DatePicker`, `DateRangePicker`, `TimePicker`, `FileDropzone`.
4. **Wave 4 — Navigation (10):** `AppShell`, `FloatingNav` (`FloatingNavGroup`), `Toolbar`, `SplitButton`, `Menubar`, `NavigationMenu`, `Sidebar`, `Tabs`, `Breadcrumb`, `Pagination`.
5. **Wave 5 — Overlays (9):** `Dialog`, `AlertDialog`, `Drawer`, `CommandPalette`, `Popover`, `HoverCard`, `DropdownMenu`, `ContextMenu`, `Tooltip`.
6. **Wave 6 — Data & Feedback (24):** `DataTable`, `TreeView`, `PropertyInspector`, `Stat`, `Avatar` (`AvatarGroup`), `Timeline`, `CodeBlock`, `Kbd`, `Alert`, `Banner`, `Toast`, `Progress`, `Spinner`, `Skeleton`, `EmptyState`, `Accordion`, `Collapsible`, `Stepper`, `Carousel`, `Marquee`, `ScrollArea`, `ResizablePanel`, `MediaFrame`, `Scrim`.
7. **Wave 7 — Data Visualization (4):** `BarChart`, `LineChart`, `AreaChart`, `Sparkline`.

---

## CSS Realization of Mathematical Laws

### Cubic Superellipse and Circular Fallback
- **Supporting engines (`@supports (corner-shape: superellipse(1.585))`):** Applies `corner-shape: superellipse(1.585)` ($k = \log_2(3) \approx 1.58496$) with `--corner-scale: 1`.
- **Fallback engines:** Sets `--corner-scale: 0.70435` ($1 / \gamma$) so standard circular `border-radius` preserves the identical $45^\circ$ diagonal clearance and concentric alignment.

### Container-Local Cube-Root Progress (`100cqw`)
In CSS tokens, `:root` computes unitless viewport progress via `tan(atan2(100vw, 1px))` and `pow(..., calc(1 / var(--n)))`. Inside layout ownership containers marked `.monolith-container` (`Region`, `Section`, `BentoGrid`, `SplitMain`, `SplitSide`), `container-type: inline-size` establishes the query host and a direct child wrapper carries `.monolith-container-inner` (for `Region`, `Section`, `SplitMain`, `SplitSide`) or `.monolith-container-tracks` (for `BentoGrid`) to rebind `--fluid-w` to `tan(atan2(100cqw, 1px))` and recompute `--type-base`, `--rhythm`, and `--space-*` locally; `.monolith-tile-strip-host` isolates container-local `7M` / `10M` column stepping for `TileStrip`. When `Section` enables `measure` (`max-w-[var(--measure-max)]`), `contained` defaults to `false` (matching `Prose`) so the `72 ch` column resolves against its enclosing type scale without shrinking itself via a nested `100cqw` query; callers may still pass `contained={true}` explicitly. Inline controls and portaled overlays MUST NOT declare `container-type: inline-size` because inline-size containment suppresses shrink-to-content sizing. Browsers supporting `@scope` resolve arbitrarily nested `editorial` / `dense` transitions; fallback selectors for browsers without `@scope` (Firefox ESR, Safari `< 17.4`) handle `dense` nested inside `editorial` but not reversing back to `editorial` inside `dense`.

### Layout-Space Measurement and Portal Isolation
- `MeasuredShape` and `useMeasuredRadius` observe layout geometry via `ResizeObserver` (`entry.borderBoxSize`, falling back to `offsetWidth` / `offsetHeight`), ignoring CSS `transform` animations that distort `getBoundingClientRect()`.
- `ConcentricProvider` tracks accumulated outer borders and paddings down concentric shells (`borderWidth={1}` on bordered shells). Every portal container (`DropdownMenu`, `Select`, `Combobox`, `CommandPalette`, `Dialog`, `Drawer`, `Popover`) MUST isolate both its radius calculation and the inherited concentric context so trigger-strip padding never leaks across React Context into `document.body` portals. `standalone` and `ConcentricReset` are both valid isolation mechanisms: a literal `standalone` provider at the portal root, or a `ConcentricReset` inside a wide modal panel that must drop an inherited shell, both accumulate against a zero baseline.
- Collapsible horizontal navigation slots (`CollapsibleSlot` inside `FloatingNav`) measure explicit inner width via `ResizeObserver` and transition pixel `width` (restoring `overflow-visible` once open) rather than using CSS Grid `0fr/1fr` transitions, which clip focus rings inside shrink-to-fit `inline-flex` islands.

### Focus Ring Selectors and Specificity Discipline
- **Outward focus ring (`.monolith-focusable`):** Draws via `::after` inheriting `corner-shape: superellipse(1.585)` and outer border-box `border-radius: calc(((var(--r) + var(--gamma) * var(--focus-ring-offset)) + var(--focus-ring-width)) * var(--corner-scale))` (adding `--focus-ring-width` so the inner ring edge sits at `R_el + γ · offset`), falling back to native `outline` on void elements (`<input>`, `<textarea>`, `<select>`).
- **Inset focus ring (`.monolith-focusable-inset`):** Traces the element's curve inward at `inset: var(--focus-ring-offset, 2px)` with radius `R - var(--focus-inset-border, 0px) - gamma * var(--focus-ring-offset, 2px)` so bordered hosts subtract border thickness `b`.
- **Inset contour (`.monolith-focus-directional`):** Draws `1px` inset border + `1px` inset `box-shadow` via `::after`. Base highlighted selector uses `:where(:not([data-focus-side])):where([data-highlighted], [data-active])::after` at specificity `(0, 1, 1)` so `:focus-visible::after` at `(0, 2, 1)` and `[data-destructive]:focus-visible::after` at `(0, 3, 1)` override without `!important`.

---

## Optical Glass and Chromium Compositor Discipline

On the Web, `@mozole/monolith-core` generates a build-time static `96×96` 24-bit BMP displacement map (`STATIC_MENISCUS_MAP_96`) consumed by the single hidden SVG filter `#monolith-meniscus-refract` (`feGaussianBlur` + `feDisplacementMap`).

- **Clear optical glass (`.glass-meniscus`):** Chromium 139+ runs `backdrop-filter: url(#monolith-meniscus-refract) blur(2px)`; Safari/Firefox fall back to `backdrop-filter: blur(8px)` on transparent fill.
- **Frosted readability glass (`.glass-meniscus-frosted`):** Chromium 139+ runs `backdrop-filter: blur(6px) url(#monolith-meniscus-refract) blur(2px)` over a neutral polarity frost tint; Safari/Firefox fall back to `backdrop-filter: blur(12px)` over `--glass-frost-bg`.

### Three Mandatory Browser Compositor Rules
1. **Enter frosted surfaces at `opacity: 1`:** Per CSS Filter Effects Level 2, any element or ancestor with `opacity < 1` creates a Chromium `Backdrop Root` that hides the underlying page until `opacity` hits `1`, causing frosted glass to pop in abruptly at animation end. Enter frosted surfaces at `opacity: 1` from frame 0 using pure `translate` settle motion (compositor promotion relies on `backdrop-filter` directly without unconditional `will-change: backdrop-filter`, avoiding extra idle GPU layers).
2. **Never stack `backdrop-blur` scrims behind frosted panels:** Modal scrims use `--scrim-c2` (a 9-stop $C^2$ radial gradient) with zero `backdrop-blur`, and nested portals step down to solid `--surface-3` (`backdrop-filter: none`).
3. **Preserve specular rims against Tailwind cascade:** Never apply Tailwind's `shadow-[var(--shadow-4)]` utility directly onto a `.glass-meniscus*` element (`@layer utilities` overwrites `@layer components` and erases specular rims). Pass `[--glass-elevation:var(--shadow-4)]` instead.

---

## Tailwind CSS v4 Cascade and Slot Discipline

1. **`@layer utilities` overrides `@layer components`:** Never place `bg-[var(--surface-2)]`, `shadow-*`, or `data-[highlighted]:bg-[var(--surface-3)]` directly on `.glass-meniscus*` or `.monolith-focus-directional` hosts.
2. **`cn()` merges utilities:** Uses `twMerge(clsx(...))` so consumer classes override component defaults while semantic Monolith classes pass through untouched.
3. **`data-slot` contract:** Every exported component host stamps `data-slot="<kebab-name>"` for deterministic styling and automated testing without brittle hashed class names.
4. **Reduced-preference media queries:** `@media (prefers-reduced-motion: reduce)` collapses duration tokens to `0.01ms` (preserving `transitionend` events required by Base UI portals) and explicitly clears `translate: none`, `scale: none`, `transform: none`, and `transition-delay: 0ms` on unified overlay motion classes (`.monolith-popup-motion`, `.monolith-modal-motion`, `.monolith-drawer-motion`, `.monolith-toast-motion`) so frame 0 renders settled with zero offset snap; `@media (prefers-reduced-transparency: reduce)` collapses all glass classes to opaque `--surface-2` with `backdrop-filter: none`. A browser that does not implement `prefers-reduced-transparency` (Firefox at the time of writing) never matches that query, so the opaque fallback is never entered and glass surfaces keep their default translucent rendering; when such a browser begins supporting the query, the block starts applying on its own, with no code change on our side. Surfaces that are already `--surface-3` because they sit nested inside another surface stay there; only surfaces that are still live glass drop to `--surface-2`.

### The Touch Floor the Web Can Actually Enforce

`1 u := 1 CSS px` is a coordinate binding, not a physical one: CSS fixes `1 px` against a nominal
reference and never exposes the display's pixels-per-inch, so a stylesheet cannot know how many
millimetres its own pixel is. The anatomical floor of `9.6 mm` therefore cannot be computed on the
Web. Monolith chooses the enhanced target size from WCAG 2.2 SC 2.5.5 (`44 CSS
px`, which measures `~6.9–7.3 mm` on handheld glass at 153–163 logical ppi, `6.86 mm` at `163 ppi`) under
`@media (pointer: coarse)`. Native bindings that can query hardware PPI apply the full
`9.6 mm`. The universal floor is never weakened where the hardware can be queried; on the Web it is
replaced by that logical proxy. Precision pointers require at least 24 CSS px on both axes, even for a smaller visual control.

## Web Adapter Constants

These numbers belong to this binding, not to the universal specification. They are listed here so
that Parts I–VI stay platform-independent.

| Constant | Value | Why the adapter owns it |
| :--- | :--- | :--- |
| Superellipse CSS exponent | `1.585` ($k = \log_2(3)$) | Rounded parameterization passed to CSS `corner-shape: superellipse(...)` |
| Coarse-pointer touch floor | `44 px` (`--touch-min`) | Logical Web proxy from WCAG 2.2 SC 2.5.5 where physical PPI is unavailable |
| Precision-pointer target floor | `24 px` | Minimum hit area on both axes matching WCAG 2.2 SC 2.5.8 |
| Meniscus displacement map | `96 x 96 px`, 24-bit BMP | A texture the browser can sample; no universal law states a bitmap size |
| Pre-blur, clear / frosted | `2 px` / `6 px` | Compositor filter geometry |
| Post-blur, frosted | `2 px` | Compositor filter geometry |
| Blur fallback ladder | `8 px` / `12 px` | Used when SVG `url(#...)` refraction inside `backdrop-filter` is unsupported (Safari/Firefox fallback) |
| SVG filter pre-blur (`stdDeviation`) | `1.6 px` | `feGaussianBlur` applied inside `#monolith-meniscus-refract` before displacement (distinct from CSS `backdrop-filter` blur) |
| Frosted fill alpha, dark / light | `44 %` / `54 %` | Ground-dependent fill of the frosted surface |
| Fallback focus ring | `(R + gamma x offset) / gamma` | Under `--corner-scale` the circular fallback divides the whole ring by gamma; on a circle gamma(2) = 1, so the ring stays concentric |
| Specular inner highlight | `1 px` at the top edge | `1 u := 1 px` puts the universal `1 u` on a device pixel |
| Overlay settle offsets | `4 px` (`--popup-settle`), `2 px` (`--popup-settle-compact`), `8 px` (`--modal-settle`) | `M/15`, `M/30`, and `2M/15` Web-adapter directional settle distances for anchored popups, tooltips, and modals/toasts |

**Zero-shift scroll locking:** Before locking body overflow, measure the removed scrollbar width and compensate at the scrollbar edge without discarding pre-existing padding. Restore the original padding on final unlock.

**Optical cap-height trim (`capTrim`):** Interactive labels and compact controls MAY opt into CSS `text-box-trim: trim-both; text-box-edge: cap alphabetic` via `.monolith-cap-trim` / `Text capTrim` for optical vertical centering; browsers without `text-box-trim` support ignore the declaration with zero layout breakage.

**Scroll-linked & continuous stream bindings:** `ScrollStage` and `ScrollTrack` publish normalized `--scroll-progress` (`0..1`) passively via `requestAnimationFrame` + `ResizeObserver` without intercepting `wheel` events; `Marquee` duplicates its track inside an `aria-hidden="true"` sibling hidden under `prefers-reduced-motion: reduce`.

---

## Automated Verification Suite

The workspace uses **pnpm 12** (`pnpm@12.29.0`) and enforces conformance through these verification scripts:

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
| `pnpm audit:touch` | Coarse-pointer reach (44 CSS px) and precision reach (24 CSS px) |
| `pnpm audit:contrast` | Rendered text contrast |
| `pnpm audit:deadcode` | Reports unused exports, files, and types (`knip`) |
| `pnpm audit:duplication` | Checks code duplication across packages |
| `pnpm audit:css` | Runs Stylelint CSS/compositor rules against generated and package stylesheets |
| `pnpm audit:size` | Checks package bundle sizes against budgets |
| `pnpm audit:code` | Runs static code audit suite (`audit:deadcode`, `audit:duplication`, `audit:css`, `audit:size`) |
| `pnpm audit:all` | Runs all six browser audits (`audit:geometry`, `audit:contrast`, `audit:touch`, `test:concentric`, `test-dom-interactions`, `test-compositor-motion`) |
| `pnpm test:docs` | Document integrity and cross-chapter contracts |
| `pnpm test:mutations` | Isolated negative controls against a baseline |

---

## Module Responsibility Map

The entries below map each normative law in Parts I through VI to the `@mozole/monolith-core` module that implements it:

- **`constants.ts` & `scale.ts`:** Derive Dense body size via modular shift $B_{\text{ed}}(t)/\sqrt{\gamma}$ (`12.59 u -> 14.16 u`), align Dense control heights to exact `M = 60` fractions (`20, 24, 30, 36 u`), and implement the inverse line-height and tracking laws `1 + (M/8)/s` and `(1/24)(B_0/s - 1)`.
- **`elevation.ts` & `glass.ts`:** Implement the octave elevation heights `z = 5, 10, 20, 40 u` with hyperbolic opacity dilution, disabled attenuation $\gamma^{-3} \approx 0.35$, and meniscus flat core $\rho_0 = 2(1 - 2^{-1/3}) \approx 0.413$.
- **`motion.ts`:** Implement hyperbolic durations on $[\tau_p, T_{\text{Doherty}}] = [100, 400]\text{ ms}$ and the interruptible damped harmonic spring solver with cube-root mass $m(A) = (A/M^2)^{1/3}$.
- **`color.ts`:** Derive surface lightness steps and interactive state shifts from $\Delta L_0 = 1/24 \approx 0.0417$.

---

## Related

- [Binding Contract](binding-contract.md)
- [Bibliography and Constant Ledger](bibliography.md)
- [Light, Materials, and Elevation](../03-physics/light-materials-and-elevation.md)
- [Geometry and Continuity](../02-mathematics/geometry-and-continuity.md)
