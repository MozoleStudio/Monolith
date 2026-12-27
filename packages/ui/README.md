# @mozole/monolith

Mathematical design system and 85 accessible React 19 component families (plus 5 layout primitives) across 7 waves built on cubic superellipse geometry ($n = 3$, $M = 60\text{px}$), perceptual OKLCH/APCA color polarity, and two-tier cubic meniscus glass.

## Requirements

- **React 19** (`react` and `react-dom` `^19.0.0`)
- **Node 22.15+** for build tooling
- No Tailwind CSS installation required in your project; precompiled stylesheets ship inside the package
- For framework-free math and CSS tokens without React, install [`@mozole/monolith-core`](https://github.com/MozoleStudio/Monolith/tree/main/packages/core) directly

## Installation

```bash
npm install @mozole/monolith
```

## Quick Start

Import the compiled stylesheet once at your application root and wrap your app in `MonolithProvider`.

```tsx
import '@mozole/monolith/styles.css';
import { Button, Card, MonolithProvider } from '@mozole/monolith';

export function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <Card padding="md">
        <Button variant="primary">Continue</Button>
      </Card>
    </MonolithProvider>
  );
}
```

### Stylesheet Entry Points

| Import | When to use |
| :--- | :--- |
| `@mozole/monolith/styles.css` | Standalone applications (includes Monolith tokens, component styles, and base CSS reset) |
| `@mozole/monolith/styles-no-preflight.css` | Existing apps that manage their own global CSS reset |
| `@mozole/monolith/tokens.css` | Design tokens, optical glass classes, and typography variables only |

> **Tailwind utility scope:** `@mozole/monolith/styles.css` only ships the Tailwind utility classes used by `@mozole/monolith` itself; it is not a general-purpose Tailwind bundle. Apps that do not run Tailwind should write custom layout styles in a separate stylesheet referencing Monolith CSS tokens (for example `var(--space-sibling)`, `var(--surface-2)`, `var(--ink-primary)`).

### Wave Subpath Exports

In addition to the root `@mozole/monolith` entry point, components can be imported per wave:

- `@mozole/monolith/surfaces-actions`
- `@mozole/monolith/core-forms`
- `@mozole/monolith/advanced-forms`
- `@mozole/monolith/navigation`
- `@mozole/monolith/overlays`
- `@mozole/monolith/data-feedback`
- `@mozole/monolith/data-visualization`

### Dependencies and Strict `pnpm` Isolation

`@mozole/monolith` declares `lucide-react` (`^0.511.0`) as a direct dependency. Under strict `pnpm` isolation, consuming applications that import icons directly from `lucide-react` must declare it in their own `package.json` and may resolve a separate copy/version from Monolith's internal icon dependency.

### Styling Contracts

`className` overrides merge predictably: the helper behind every component is `twMerge(clsx(...))`, so the last utility for a property wins and your `className="pt-3"` beats the component default `pt-4`. Semantic Monolith classes (`monolith-shape`, `glass-meniscus`) are left untouched.

> **Do not use raw `.monolith-shape` without `--r`:** Applying `.monolith-shape` directly without setting a measured `--r` CSS variable silently falls back to `16px` regardless of element size. Prefer `Surface`, `Card`, or `MeasuredShape` so corner radii derive dynamically from layout dimensions.

Each rendered part also carries `data-slot`, which is the stable styling and testing hook:

```css
/* target a component part without hashing class names */
[data-slot='card-header'] { border-block-end: 1px solid var(--border-subtle); }
```

Parts that render no host element (Base UI `Root` wrappers and context providers, such as `Dialog` or `Select`) carry no slot; their children do (`dialog-content`, `select-trigger`).

### Component Composition Patterns

1. **Self-contained `*Content` overlays:** `DialogContent`, `AlertDialogContent`, `DrawerContent`, `PopoverContent`, `HoverCardContent`, `DropdownMenuContent`, `ContextMenuContent`, `TooltipContent`, `SelectContent`, and `MenubarContent` already mount `Portal`, `Backdrop` / `Positioner`, `MonolithPortalScope`, `ConcentricReset`, and single-active frosted glass step-down internally. Mount them directly inside the root component instead of double-wrapping them with `*Portal` or `*Backdrop` (those exports exist only as low-level escape hatches). `CommandPalette` and `ToastViewport` are likewise self-contained.
2. **Base UI `render` prop on triggers:** Pass custom controls to overlay triggers with the `render` prop rather than nesting `<button>` inside `<button>`:

```tsx
<Dialog>
  <DialogTrigger render={<Button variant="secondary">Edit</Button>} />
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Settings</DialogTitle>
    </DialogHeader>
    {/* ... */}
  </DialogContent>
</Dialog>
```

3. **Strict component type vocabulary:** Monolith encodes ergonomic and semantic rules directly into TypeScript unions:

| Component | Strict Props | Notes |
| :--- | :--- | :--- |
| `Badge` | `size?: 'xs' \| 'chip'` | Passive harmonic heights (`20 u`, `30 u / 24 u`); no `'sm' \| 'md' \| 'lg'` |
| `Heading` | `step?: 1..6`, `as?: 'h1'..'h6'` | Headings only; inferred automatically from `step` |
| `Text` | `variant?: 'body' \| 'muted' \| 'label'`, `as?: 'p' \| 'span' \| 'div' \| 'label' \| 'small' \| 'strong' \| 'em'` | Non-heading prose; add `mono` or `family="mono"` for monospace |
| `Region`, `Section`, `Stack`, `Cluster` | `level?: 1..4` (`Cluster`: `1 \| 2`), `intensity?: 'compact' \| 'regular' \| 'roomy'` | Derive spacing from the 10-step token ladder without raw pixel values |
| `IconButton` | `children`, `'aria-label'` | Pass the icon element as `children` (no `icon` prop) |
| `InputGroup` | `leading`, `trailing`, `leadingAddon`, `trailingAddon` | Inline icons/controls use `leading`/`trailing`; attached segments use `leadingAddon`/`trailingAddon` |
| `Banner` | `children` | Message content passes through `children` |
| `EmptyState` | `heading` | Primary title uses `heading` (plus optional `description`, `icon`, `action`) |
| `MediaFrame` | `aspectRatio="16/9"` | Ratio strings omit spaces (`'16/9' \| '4/3' \| '1/1' \| '3/2' \| 'auto'`) |
| `Scrim` | `direction: 'top' \| 'bottom' \| 'left' \| 'right'` | Edge gradient orientation (defaults to `'bottom'`) |

### Framework-Free Mathematical Core and `cn`

`@mozole/monolith` depends on `@mozole/monolith-core` and re-exports it at `@mozole/monolith/core`, alongside `@mozole/monolith/cn` for `cn()`, both without a `'use client'` boundary (safe in Node, Edge runtimes, and React Server Components). You can also install `@mozole/monolith-core` standalone without React:

```ts
import {
  M,
  N,
  GAMMA,
  cornerRadius,
  innerCornerRadius,
  resolveAccentTokens,
} from '@mozole/monolith-core';
```

## Documentation

Full Human Interface Guidelines live in the [Monolith repository](https://github.com/MozoleStudio/Monolith/tree/main/docs).

## License

Licensed under the **MIT License** ([LICENSE](./LICENSE)).
