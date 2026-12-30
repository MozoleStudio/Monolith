<div align="center">

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/monolith-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/monolith-logo-light.svg" />
  <img alt="Monolith" src=".github/assets/monolith-logo-light.svg" width="380" />
</picture>

<br />
<br />

A technology-independent human interface specification grounded in mathematics, classical physics, and human psychophysics, by [MozoleStudio](https://github.com/MozoleStudio).

`M = 60 u` &middot; `n = 3` &middot; platform-agnostic Parts I to VI &middot; five-class constant provenance &middot; Web and React reference binding

<br />

[![CI](https://github.com/MozoleStudio/Monolith/actions/workflows/ci.yml/badge.svg)](https://github.com/MozoleStudio/Monolith/actions/workflows/ci.yml)
[![Version](./.github/assets/badge-version.svg)](https://github.com/MozoleStudio/Monolith/releases/tag/v0.1.0-beta.1)
[![Spec License: CC BY-ND 4.0](./.github/assets/badge-spec-license.svg)](./LICENSE-docs)
[![Code License: MIT](./.github/assets/badge-code-license.svg)](./LICENSE)

<br />

[Specification](./docs/README.md) &middot; [First principles](#first-principles) &middot; [Platform bindings](#platform-bindings) &middot; [Web and React reference](#web-and-react-reference-implementation) &middot; [Verification](#verification) &middot; [License](#license)

</div>

## First principles

Monolith derives interface geometry, optics, color, motion, cognition, and interaction rules from first principles. Two root parameters anchor three disciplines:

- `M = 60 u` (base measure) matches the $1.25^\circ$ angular diameter of the human rod-free foveola. One dimensionless Monolith unit (`1 u`) subtends $1.25$ arcminutes of visual angle and projects to physical coordinates at any viewing distance $D$ via $1\text{ u}(D) = 2D\tan(1.25^\circ / 120)$.
- `n = 3` (cubic exponent) is the smallest integer exponent that gives $G^2$ curvature continuity at corners, Stevens cube-root perceived lightness, Flash-Hogan minimum-jerk limb motion, and cube-root interface mass scaling.

| Axis | Domain | Governing laws |
| :--- | :--- | :--- |
| Mathematics | Form, continuity, proportion | Cubic superellipse geometry ($G^2$), exact $45^\circ$ concentric nesting ($\gamma \approx 1.41975$), container-local cube-root fluid scale, modular typographic ladders, and 10 strictly monotone spacing steps |
| Physics | Optics, materiality, kinematics | Perceptual OKLCH surface ladders, APCA polarity contrast locks, overhead area-light octave elevation ($5, 10, 20, 40\text{ u}$), dielectric meniscus glass ($n_{\text{glass}} = 1.50$, Fresnel $F_0 = 0.04$), interruptible harmonic springs, and $C^2$ trajectories |
| Human | Biology, cognition, accessibility | Fitts and Accot-Zhai motor control, `9.6 mm` direct-touch floor, `100 to 400 ms` temporal bands, $4 \pm 1$ working memory bounds, curvature-preserving focus rings, roving-focus topology, and user-preference invariants |

Every normative constant in Parts I to VI is tracked in the [Constant Provenance Ledger](./docs/07-bindings/bibliography.md) across five classes: mathematical axioms, physical laws, peer-reviewed human limits, bounded aesthetic seeds, and normative design conventions. The specification in `docs/` is the sole authority.

## Specification

The Human Interface Guidelines live in [`docs/`](./docs/README.md) as a seven-part dependency chain. Parts I through VI are independent of any rendering engine, UI toolkit, markup language, or operating system. Occasional platform or accessibility-role mentions in those chapters are illustrative; normative platform bindings live in Part VII.

| Part | Scope | Chapters |
| :--- | :--- | :--- |
| I. Axioms | Units, provenance, regimes | [The Three Axes](./docs/01-axioms/the-three-axes.md) &middot; [Root Constants & Units](./docs/01-axioms/root-constants-and-units.md) &middot; [Adaptation & Density](./docs/01-axioms/adaptation-and-density.md) |
| II. Mathematics | Geometry, type, rhythm | [Geometry & Continuity](./docs/02-mathematics/geometry-and-continuity.md) &middot; [Typography & Reading](./docs/02-mathematics/typography-and-reading.md) &middot; [Rhythm & Spacing](./docs/02-mathematics/rhythm-and-spacing.md) &middot; [Composition & Grids](./docs/02-mathematics/composition-and-grids.md) &middot; [Iconography](./docs/02-mathematics/iconography-and-symbols.md) |
| III. Physics | Color, light, motion | [Color & Perception](./docs/03-physics/color-and-perception.md) &middot; [Light, Materials & Elevation](./docs/03-physics/light-materials-and-elevation.md) &middot; [Motion & Kinematics](./docs/03-physics/motion-and-kinematics.md) |
| IV. Human | Motor, mind, time, access | [Pointing & Motor Control](./docs/04-human/pointing-and-motor-control.md) &middot; [Cognition & Attention](./docs/04-human/cognition-and-attention.md) &middot; [Time & Feedback](./docs/04-human/time-and-feedback.md) &middot; [Universal Accessibility](./docs/04-human/universal-accessibility.md) &middot; [Trust, Privacy & Agency](./docs/04-human/trust-privacy-and-agency.md) |
| V. Communication | States, copy, haptics, i18n | [States & Affordances](./docs/05-communication/states-and-affordances.md) &middot; [Messaging & Interruption](./docs/05-communication/messaging-and-interruption.md) &middot; [Sound & Haptics](./docs/05-communication/sound-and-haptics.md) &middot; [Internationalization](./docs/05-communication/internationalization-and-continuity.md) |
| VI. Patterns | Composed UI structures | [Navigation](./docs/06-patterns/navigation-and-orientation.md) &middot; [Overlays & Depth](./docs/06-patterns/overlays-and-depth.md) &middot; [Input & Forms](./docs/06-patterns/input-and-forms.md) &middot; [Data, Media & Content](./docs/06-patterns/data-media-and-content.md) &middot; [Direct Manipulation](./docs/06-patterns/direct-manipulation-and-gestures.md) &middot; [Data Visualization](./docs/06-patterns/data-visualization.md) |
| VII. Bindings & Proof | Platform translation & record | [Binding Contract](./docs/07-bindings/binding-contract.md) &middot; [Web & React Binding](./docs/07-bindings/web-and-react.md) &middot; [Bibliography & Constant Ledger](./docs/07-bindings/bibliography.md) |

## Platform bindings

Any rendering stack can implement Monolith by meeting the eight conformance modules in the [Platform Binding Contract](./docs/07-bindings/binding-contract.md): unit projection and dual scaling, cubic superellipse and concentric geometry, container-local fluid scale, OKLCH/APCA color, area-light and optical material pipeline, dual-engine kinematics, accessibility and sensory channels, and automated conformance gates.

| Platform target | Canonical projection | Direct-touch / interaction floor | Status |
| :--- | :--- | :--- | :--- |
| Web / CSS / React | `1 u := 1 CSS px` (`2.3%` at `711.2 mm`, below Weber JND) | `>= 44 px` coarse proxy / `>= 24 px` precision | Reference binding in this repo |
| iOS / iPadOS (SwiftUI / UIKit) | `1 u := 1 pt` | `>= 44 pt` (physical `9.6 mm` where measurable) | Specified in [Binding Contract](./docs/07-bindings/binding-contract.md) |
| Android (Jetpack Compose) | `1 u := 1 dp` | `>= 48 dp` (physical `9.6 mm` where measurable) | Specified in [Binding Contract](./docs/07-bindings/binding-contract.md) |
| Desktop (macOS / Windows / Linux) | `1 u := 1 logical pt / dp` | `>= 24 u` precision / `>= 9.6 mm` touch | Specified in [Binding Contract](./docs/07-bindings/binding-contract.md) |
| Native GPU / Rust (`egui`, Skia, Vello, WGSL) | Floating-point `1 u(D)` scaled by `dpi_scale` | Explicit hit-rect inflation from `L_hand = 9.6 mm` | Specified in [Binding Contract](./docs/07-bindings/binding-contract.md) |
| Spatial / XR (visionOS, OpenXR) | Angular `1 u = 1.25'` at live panel distance $D$ | `>= 72 u` (`1.50°`) gaze + pinch floor | Specified in [Binding Contract](./docs/07-bindings/binding-contract.md) |

## Web and React reference implementation

This repository includes the Web and React binding defined in [Part VII: Web and React Binding](./docs/07-bindings/web-and-react.md) alongside the harmonic SVG icon set as three npm packages under `@mozole`:

```bash
# Framework-free math engine and standalone CSS tokens (zero runtime dependencies)
npm install @mozole/monolith-core

# React 19 UI binding (85 component families + 5 layout primitives + compiled CSS)
npm install @mozole/monolith

# Framework-free SVG icons (648 outline + 424 filled across 5 optical sizes + sprites)
npm install @mozole/monolith-icons
```

| Entry point | Role | Runtime boundary |
| :--- | :--- | :--- |
| `@mozole/monolith-core` | Pure TypeScript formulas (geometry, fluid scale, OKLCH/APCA, motion, elevation, meniscus BMP) | Node / Edge / Browser / RSC |
| `@mozole/monolith-core/tokens.css` | Standalone CSS custom properties, typography ladder, and optical glass classes | Framework-agnostic CSS |
| `@mozole/monolith` | React 19 component kit, `MonolithProvider`, `ConcentricProvider`, `MeasuredShape` | Client (`'use client'`) |
| `@mozole/monolith/core` | Re-export of `@mozole/monolith-core` | Node / Edge / Browser / RSC |
| `@mozole/monolith/cn` | Standalone `cn()` class-name merger (`twMerge(clsx(...))`) | Node / Edge / Browser / RSC |
| `@mozole/monolith/styles.css` | Precompiled tokens, component styles, and base reset (`styles-no-preflight.css` and `tokens.css` are also included) | Application root |
| `@mozole/monolith-icons/svg/*.svg` | Standalone SVG icons (`24 u` default at `svg/<Name>.svg` and optical cuts at `svg/{12,15,20,24,30}/<Name>.svg`) | Framework-agnostic static SVG |
| `@mozole/monolith-icons/sprites/*.svg` | SVG symbol sprites (`sprite.svg` and `sprite-{12,15,20,24,30}.svg` with `mozole-*` symbol IDs) | Framework-agnostic static SVG |

### Framework-free core

```ts
import {
  cornerRadius,
  innerCornerRadius,
  resolveAccentTokens,
  springStep,
} from '@mozole/monolith-core';

const outer = cornerRadius(240, 'editorial');
const inner = innerCornerRadius(outer, 16, 1);
const accent = resolveAccentTokens('#9046CF', 'dark');
const next = springStep({ value: 0, velocity: 0 }, 1, 16, { mass: 1, dampingRatio: 1 });
```

### React 19 binding

```tsx
import '@mozole/monolith/styles.css';
import { Button, Card, MonolithProvider, Stack, Text } from '@mozole/monolith';

export function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <Card padding="md">
        <Stack level={2}>
          <Text>Container-local geometry, OKLCH contrast, and optical glass.</Text>
          <Button variant="primary">Continue</Button>
        </Stack>
      </Card>
    </MonolithProvider>
  );
}
```

<details>
<summary>Web and React component inventory (85 families and 5 layout primitives across 7 waves)</summary>

<br />

| Wave | Subpath | Components |
| :--- | :--- | :--- |
| Wave 1 (17 + 5) | `@mozole/monolith/surfaces-actions` | `Surface`, `Card`, `BentoGrid`, `SplitLayout`, `TileStrip`, `GlassSurface`, `ScrollStage`, `ScrollTrack`, `Region`, `Section`, `Stack`, `Cluster`, `Prose`, `Heading`, `Text` (`Bdi`), `Badge` (`StatusDot`), `Divider`, `Button`, `IconButton`, `Toggle` (`ToggleGroup`), `Link`, `VisuallyHidden` |
| Wave 2 (13) | `@mozole/monolith/core-forms` | `Field`, `Input`, `PasswordInput`, `InputGroup`, `Textarea`, `NumberField`, `Select`, `Combobox`, `MultiSelect`, `Checkbox`, `RadioGroup`, `Switch`, `Slider` |
| Wave 3 (8) | `@mozole/monolith/advanced-forms` | `InputOTP`, `TagInput`, `ColorPicker`, `Calendar`, `DatePicker`, `DateRangePicker`, `TimePicker`, `FileDropzone` |
| Wave 4 (10) | `@mozole/monolith/navigation` | `AppShell`, `FloatingNav` (`FloatingNavGroup`), `Toolbar`, `SplitButton`, `Menubar`, `NavigationMenu`, `Sidebar`, `Tabs`, `Breadcrumb`, `Pagination` |
| Wave 5 (9) | `@mozole/monolith/overlays` | `Dialog`, `AlertDialog`, `Drawer`, `CommandPalette`, `Popover`, `HoverCard`, `DropdownMenu`, `ContextMenu`, `Tooltip` |
| Wave 6 (24) | `@mozole/monolith/data-feedback` | `DataTable`, `TreeView`, `PropertyInspector`, `Stat`, `Avatar` (`AvatarGroup`), `Timeline`, `CodeBlock`, `Kbd`, `Alert`, `Banner`, `Toast`, `Progress`, `Spinner`, `Skeleton`, `EmptyState`, `Accordion`, `Collapsible`, `Stepper`, `Carousel`, `Marquee`, `ScrollArea`, `ResizablePanel`, `MediaFrame`, `Scrim` |
| Wave 7 (4) | `@mozole/monolith/data-visualization` | `BarChart`, `LineChart`, `AreaChart`, `Sparkline` |

See [`packages/ui/README.md`](./packages/ui/README.md), [`packages/core/README.md`](./packages/core/README.md), and [`packages/icons/README.md`](./packages/icons/README.md) for package styling contracts (`data-slot`, `cn`), composition rules, prop vocabularies, and optical icon sizes.

</details>

## Verification

This workspace requires Node 22.15+ and pnpm 12 (`corepack enable`; pinned to `pnpm@12.29.0`) and runs automated checks against both the specification and the Web reference binding:

```bash
pnpm install
pnpm build
pnpm exec playwright install chromium
```

| Command | Scope |
| :--- | :--- |
| `pnpm test:docs` | Specification integrity and cross-chapter contracts (no build or browser required) |
| `pnpm test:icons` | Icon inventory, optical stroke/viewBox, safety, and sprite parity checks (`@mozole/monolith-icons`) |
| `pnpm lint` | ESLint flat config (`typescript-eslint`, `react-hooks`, `jsx-a11y`, `sonarjs`, `unicorn`) |
| `pnpm typecheck` | Builds packages and typechecks core, UI, and test suites |
| `pnpm test` | Builds both packages, runs the full conformance and unit suite, and writes `test-results/spec.{json,md}` |
| `pnpm test:e2e` | Chromium DOM interaction flows and compositor motion checks |
| `pnpm audit:all` | Geometry, concentric corners, APCA contrast, touch floors (`44 px` / `24 px`), DOM, and compositor audits |
| `pnpm audit:code` | Static code audits (`knip`, `jscpd`, `stylelint`, `size-limit`) |
| `pnpm test:mutations` | Isolated negative-control mutations against disposable workspaces |

## License

This repository uses two licenses split by file role:

| Scope | License | File |
| :--- | :--- | :--- |
| Specification (everything under `docs/`) | CC BY-ND 4.0 | [LICENSE-docs](./LICENSE-docs) |
| Reference code (`package.json`, `packages/`, `scripts/`) | MIT License | [LICENSE](./LICENSE) |

The specification is licensed under Attribution-NoDerivatives 4.0 International: you may copy and redistribute it in any medium or format, for any purpose including commercially, provided you give appropriate credit, link to the license, indicate if changes were made, and do not distribute modified material. All code and tests are licensed under the MIT License.

<div align="center">

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/fatih-alper-signature-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/fatih-alper-signature-light.svg" />
  <img alt="Fatih Alper Karaduman" src=".github/assets/fatih-alper-signature-light.svg" width="180" />
</picture>

</div>
