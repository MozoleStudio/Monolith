import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APCA_THRESHOLDS,
  STATUS_COLORS,
  SURFACE_COLORS,
  apcaContrast,
  compositeOver,
  oklchToHex,
} from '../src/index.ts';
import { generateMonolithCss } from '../src/generate-tokens.ts';

function extractDeclarations(blockBody: string): Map<string, string> {
  const map = new Map<string, string>();
  const re = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(blockBody)) !== null) {
    map.set(match[1]!.trim(), match[2]!.trim());
  }
  return map;
}

function extractTopLevelBlock(css: string, selector: string): string {
  // Strip @media and @layer blocks first so top-level :root / [data-theme="..."] matches cleanly.
  const stripped = stripAtRuleBlocks(css);
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`, 'm');
  const match = stripped.match(re);
  assert.ok(match, `Expected top-level CSS block for selector ${selector}`);
  return match[1]!;
}

function stripAtRuleBlocks(css: string): string {
  let out = '';
  let i = 0;
  while (i < css.length) {
    if (css[i] === '@') {
      const open = css.indexOf('{', i);
      const semi = css.indexOf(';', i);
      if (semi !== -1 && (open === -1 || semi < open)) {
        i = semi + 1;
        continue;
      }
      if (open === -1) break;
      let depth = 0;
      let j = open;
      while (j < css.length) {
        if (css[j] === '{') depth += 1;
        else if (css[j] === '}') {
          depth -= 1;
          if (depth === 0) {
            j += 1;
            break;
          }
        }
        j += 1;
      }
      i = j;
      continue;
    }
    out += css[i]!;
    i += 1;
  }
  return out;
}

function extractAtBlock(css: string, headerPrefix: string): string | null {
  const idx = css.indexOf(headerPrefix);
  if (idx === -1) return null;
  const open = css.indexOf('{', idx);
  if (open === -1) return null;
  let depth = 0;
  for (let j = open; j < css.length; j += 1) {
    if (css[j] === '{') depth += 1;
    else if (css[j] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, j);
    }
  }
  return null;
}

interface ParsedColor {
  hex: string;
  alpha: number;
}

function resolveCssColor(
  rawValue: string,
  vars: Map<string, string>,
  depth = 0,
): ParsedColor {
  assert.ok(depth < 12, `Circular CSS variable reference while resolving ${rawValue}`);
  const value = rawValue.trim();

  const varOnly = value.match(/^var\((--[a-z0-9-]+)\)$/i);
  if (varOnly) {
    const next = vars.get(varOnly[1]!);
    assert.ok(next, `Undefined CSS variable ${varOnly[1]}`);
    return resolveCssColor(next, vars, depth + 1);
  }

  if (/^#[0-9a-f]{6}$/i.test(value)) {
    return { hex: value.toLowerCase(), alpha: 1 };
  }

  const oklchLiteral = value.match(
    /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/i,
  );
  if (oklchLiteral) {
    const lNum = Number(oklchLiteral[1]);
    const l = oklchLiteral[2] === '%' ? lNum / 100 : lNum;
    const c = Number(oklchLiteral[3]);
    const h = Number(oklchLiteral[4]);
    const alpha =
      oklchLiteral[5] !== undefined
        ? oklchLiteral[6] === '%'
          ? Number(oklchLiteral[5]) / 100
          : Number(oklchLiteral[5])
        : 1;
    return { hex: oklchToHex({ l, c, h }), alpha };
  }

  const oklchFromAlpha = value.match(
    /^oklch\(\s*from\s+var\((--[a-z0-9-]+)\)\s+l\s+c\s+h\s*\/\s*([\d.]+)(%?)\s*\)$/i,
  );
  if (oklchFromAlpha) {
    const base = resolveCssColor(`var(${oklchFromAlpha[1]})`, vars, depth + 1);
    const alpha =
      oklchFromAlpha[3] === '%'
        ? Number(oklchFromAlpha[2]) / 100
        : Number(oklchFromAlpha[2]);
    return { hex: base.hex, alpha: base.alpha * alpha };
  }

  const mixTransparent = value.match(
    /^color-mix\(\s*in\s+oklab\s*,\s*([^,]+?)\s+([\d.]+)%\s*,\s*transparent\s*\)$/i,
  );
  if (mixTransparent) {
    const base = resolveCssColor(mixTransparent[1]!, vars, depth + 1);
    const pct = Number(mixTransparent[2]) / 100;
    return { hex: base.hex, alpha: base.alpha * pct };
  }

  assert.fail(
    `Expected APCA-resolved literal OKLCH, hex, or color-mix transparent token; got uncalibrated expression "${value}"`,
  );
}

test('monolith.css publishes first-class font tokens inside @layer theme without brand fonts', () => {
  const css = generateMonolithCss();
  const themeLayer = extractAtBlock(css, '@layer theme');
  assert.ok(themeLayer, 'generateMonolithCss() must declare a @layer theme block for consumer-overridable font tokens');

  const rootMatch = themeLayer.match(/:root\s*\{([\s\S]*?)\}/);
  assert.ok(rootMatch, '@layer theme must contain a :root rule defining font tokens');

  const decls = extractDeclarations(rootMatch[1]!);
  const sans = decls.get('--font-sans');
  const display = decls.get('--font-display');
  const serif = decls.get('--font-serif');
  const mono = decls.get('--font-mono');

  assert.ok(sans && sans.includes('sans-serif'), `--font-sans must define a system sans stack, got "${sans}"`);
  assert.equal(display, 'var(--font-sans)', '--font-display must default to var(--font-sans)');
  assert.ok(serif && serif.includes('serif'), `--font-serif must define a system serif stack, got "${serif}"`);
  assert.ok(mono && mono.includes('monospace'), `--font-mono must define a system monospace stack, got "${mono}"`);

  // No brand typeface names may be embedded into the design system package.
  for (const forbidden of ['Bricolage', 'Newsreader', 'Geist']) {
    assert.ok(
      !css.includes(forbidden),
      `monolith.css must not embed brand font "${forbidden}"`,
    );
  }
});

test('status inks (>= 60 Lc), status borders (>= 30 Lc), and --on-danger (>= 75 Lc) are APCA-calibrated in both polarities', () => {
  assert.deepEqual(STATUS_COLORS, {
    success: { l: 0.58, c: 0.145, h: 152 },
    warning: { l: 0.72, c: 0.135, h: 82 },
    danger: { l: 0.565, c: 0.195, h: 24 },
  });

  const css = generateMonolithCss();
  const rootVars = extractDeclarations(extractTopLevelBlock(css, ':root'));
  const darkVars = new Map([
    ...rootVars,
    ...extractDeclarations(extractTopLevelBlock(css, '[data-theme="dark"]')),
  ]);
  const lightVars = new Map([
    ...rootVars,
    ...extractDeclarations(extractTopLevelBlock(css, '[data-theme="light"]')),
  ]);

  const failures: string[] = [];

  for (const [theme, vars] of [
    ['dark', darkVars],
    ['light', lightVars],
  ] as const) {
    const surfaces = [
      SURFACE_COLORS[theme][1],
      SURFACE_COLORS[theme][2],
      SURFACE_COLORS[theme][3],
    ] as const;

    // 1. --on-danger must exist and achieve >= 75 Lc on --status-danger
    const onDangerRaw = vars.get('--on-danger');
    if (!onDangerRaw) {
      failures.push(`${theme}: missing --on-danger token`);
    } else {
      const onDanger = resolveCssColor(onDangerRaw, vars);
      const dangerFill = resolveCssColor(vars.get('--status-danger') ?? '', vars);
      const onDangerLc = Math.abs(apcaContrast(onDanger.hex, dangerFill.hex));
      if (onDanger.alpha < 1 || onDangerLc < APCA_THRESHOLDS.primary) {
        failures.push(
          `${theme}: --on-danger (${onDanger.hex}) on --status-danger (${dangerFill.hex}) = ${onDangerLc.toFixed(1)} < ${APCA_THRESHOLDS.primary}`,
        );
      }
    }

    // 2. Every semantic role's ink (>= 60 on S1/S2/S3 and on composited status-bg) and border (>= 30 on S1/S2/S3)
    const focusFloor = theme === 'dark' ? APCA_THRESHOLDS.focusDark : APCA_THRESHOLDS.focusLight;
    for (const role of ['success', 'warning', 'danger'] as const) {
      const inkRaw = vars.get(`--status-${role}-ink`);
      const bgRaw = vars.get(`--status-${role}-bg`);
      const borderRaw = vars.get(`--status-${role}-border`);

      assert.ok(inkRaw, `${theme}: missing --status-${role}-ink`);
      assert.ok(bgRaw, `${theme}: missing --status-${role}-bg`);
      assert.ok(borderRaw, `${theme}: missing --status-${role}-border`);

      const ink = resolveCssColor(inkRaw, vars);
      const bg = resolveCssColor(bgRaw, vars);
      const border = resolveCssColor(borderRaw, vars);

      surfaces.forEach((surfaceHex, idx) => {
        const tier = idx + 1;
        const inkOnSurface = Math.abs(apcaContrast(ink.hex, surfaceHex));
        if (inkOnSurface < APCA_THRESHOLDS.secondary) {
          failures.push(
            `${theme} --status-${role}-ink (${ink.hex}) on S${tier} (${surfaceHex}) = ${inkOnSurface.toFixed(1)} < ${APCA_THRESHOLDS.secondary}`,
          );
        }

        const compositedBg = compositeOver(bg.hex, bg.alpha, surfaceHex);
        const inkOnTint = Math.abs(apcaContrast(ink.hex, compositedBg));
        if (inkOnTint < APCA_THRESHOLDS.secondary) {
          failures.push(
            `${theme} --status-${role}-ink (${ink.hex}) on --status-${role}-bg@S${tier} (${compositedBg}) = ${inkOnTint.toFixed(1)} < ${APCA_THRESHOLDS.secondary}`,
          );
        }

        const compositedBorder =
          border.alpha < 1 ? compositeOver(border.hex, border.alpha, surfaceHex) : border.hex;
        const borderLc = Math.abs(apcaContrast(compositedBorder, surfaceHex));
        if (borderLc < APCA_THRESHOLDS.borderControl) {
          failures.push(
            `${theme} --status-${role}-border (${compositedBorder}) on S${tier} (${surfaceHex}) = ${borderLc.toFixed(1)} < ${APCA_THRESHOLDS.borderControl}`,
          );
        }
      });

      const focusLc = Math.abs(apcaContrast(ink.hex, SURFACE_COLORS[theme][3]));
      if (focusLc < focusFloor) {
        failures.push(
          `${theme} --status-${role}-ink (${ink.hex}) on S3 focus floor = ${focusLc.toFixed(1)} < ${focusFloor}`,
        );
      }
    }
  }

  assert.deepEqual(failures, [], `Status APCA calibration failures:\n${failures.join('\n')}`);
});
