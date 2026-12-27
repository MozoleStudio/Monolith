# @mozole/monolith-icons

Framework-free SVG icon set for the Monolith design system (`M = 60 u`, `n = 3`). Ships **1,072 SVG variants** (**648 outline** and **424 filled**) in five harmonic optical sizes (`12`, `15`, `20`, `24`, `30 u`) as both standalone SVG files and SVG symbol sprites. Zero runtime dependencies.

## Installation

```bash
npm install @mozole/monolith-icons
```

## Harmonic Optical Sizes

Every optical cut derives its frame from rational fractions of `M = 60 u` and maintains stroke-to-type parity at `w = S / 12` (see [Iconography and Symbols](https://github.com/MozoleStudio/Monolith/blob/main/docs/02-mathematics/iconography-and-symbols.md)):

| Tier | Frame (`viewBox`) | Stroke Width | Standalone Path | Sprite File |
| :---: | :---: | :---: | :--- | :--- |
| `xs` | `0 0 12 12` | `1` | `svg/12/<Name>.svg` | `sprites/sprite-12.svg` |
| `sm` | `0 0 15 15` | `1.25` | `svg/15/<Name>.svg` | `sprites/sprite-15.svg` |
| `md` | `0 0 20 20` | `1.67` | `svg/20/<Name>.svg` | `sprites/sprite-20.svg` |
| `lg` (default) | `0 0 24 24` | `2` | `svg/<Name>.svg` or `svg/24/<Name>.svg` | `sprites/sprite.svg` or `sprites/sprite-24.svg` |
| `xl` | `0 0 30 30` | `2.5` | `svg/30/<Name>.svg` | `sprites/sprite-30.svg` |

Complex dense glyphs include simplified optical cuts at `12 u` and `15 u` to keep interior counters open at small sizes.

## Usage

### Standalone SVGs

Import individual SVGs directly through your bundler or asset pipeline (outline files use PascalCase; filled variants carry the `-filled` suffix):

```ts
import alertIcon from '@mozole/monolith-icons/svg/AlertCircle.svg';
import alertFilledIcon from '@mozole/monolith-icons/svg/AlertCircle-filled.svg';
import alertCompactIcon from '@mozole/monolith-icons/svg/12/AlertCircle.svg';
```

All icons use `currentColor`, omit fixed `width`/`height` attributes, and set `aria-hidden="true"` so sizing and accessible labeling stay controlled by the host component.

### SVG Sprites

Inline the sprite for your target optical size once per document, then reference symbols by kebab-case ID with the `mozole-` prefix:

```html
<!-- Outline icon (24 u default sprite) -->
<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
  <use href="#mozole-alert-circle" />
</svg>

<!-- Filled variant -->
<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
  <use href="#mozole-alert-circle-filled" />
</svg>
```

## Package Exports

| Entry Point | Contents |
| :--- | :--- |
| `@mozole/monolith-icons/svg/*.svg` | Default `24 u` SVGs (`svg/<Name>.svg`) and optical cuts (`svg/{12,15,20,24,30}/<Name>.svg`) |
| `@mozole/monolith-icons/sprites/*.svg` | Full symbol sprites (`sprite.svg`, `sprite-12.svg`, `sprite-15.svg`, `sprite-20.svg`, `sprite-24.svg`, `sprite-30.svg`) |
| `@mozole/monolith-icons/package.json` | Package metadata |

## Specification

Normative icon grid, optical mass compensation, centroid alignment, and RTL mirroring rules live in [docs/02-mathematics/iconography-and-symbols.md](https://github.com/MozoleStudio/Monolith/blob/main/docs/02-mathematics/iconography-and-symbols.md).

## License

Licensed under the **MIT License** ([LICENSE](./LICENSE)).
