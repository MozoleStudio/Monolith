# @mozole/monolith-core

Framework-free mathematical core and CSS token engine for the Monolith design system (`M = 60 u`, `n = 3`). Zero runtime dependencies; safe in Node, Edge runtimes, browsers, and React Server Components.

## Requirements

- **Node 22.15+** or any modern ES2022 browser / Edge runtime

## Installation

```bash
npm install @mozole/monolith-core
```

## Usage

### Mathematical Formulas (TypeScript / JavaScript)

```ts
import {
  M,
  N,
  GAMMA,
  cornerRadius,
  innerCornerRadius,
  resolveAccentTokens,
  apcaContrast,
  springStep,
} from '@mozole/monolith-core';
```

### CSS Design Tokens & Optical Glass

Import the generated stylesheet directly in any framework or plain HTML/CSS project:

```css
@import '@mozole/monolith-core/tokens.css';
```

## Documentation

Full Human Interface Guidelines live in the [Monolith repository](https://github.com/MozoleStudio/Monolith/tree/main/docs).

## License

Licensed under the **MIT License** ([LICENSE](./LICENSE)).
