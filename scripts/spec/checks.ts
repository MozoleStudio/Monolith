import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { chapters, close, docPath, files, number, row, type Chapter } from './catalog.ts';

// Policy locks are deliberately separate from calculated cells. Neither imports the implementation.
const policy: Record<Chapter, RegExp[]> = {
  MAP: [/five provenance classes/, /Strict inequalities exclude equality/],
  AXIS: [/every normative numerical constant in Parts I–VI MUST carry/, /Bounded Aesthetic Seed.*Configurable within all binding constraints/, /Normative Design Convention.*Required across bindings/],
  ROOT: [/1\.25\^\\circ/, /9\.6\\text\{ mm\}/],
  DENSITY: [/MUST NOT establish container-width scaling contexts on themselves/],
  GEO: [/R_\{\\text\{inner\}\} = .*? - b - \\gamma \\cdot P,\\; R\\left\(S_\{\\text\{inner\}\}\\right\)\\right\)/, /before rounding.*Equality stays concentric/],
  TYPE: [/Editorial controls:.*`15\.00 u` primary label/, /Dense controls:.*`12\.59 u`/],
  SPACE: [/`section`.*B \\cdot r\^6.*5 L.*L \\cdot r\^3.*3 L/],
  GRID: [/Region \(Page or Workspace Band\).*`132 ch`/, /`Region`.*maximum span \(`132 ch`\)/],
  ICON: [/MUST mirror in RTL:.*navigation back\/forward/, /MUST NOT mirror in RTL:.*brand marks/],
  COLOR: [/Focus contours.*>= 48` \(dark\).*>= 58` \(light\).*Surface 3/, /300 -> 200 -> 100.*ge 48.*600 -> 700 -> 800 -> 900.*ge 58.*first qualifying stop/],
  LIGHT: [/At most \*\*one\*\* live frosted-glass refraction pass/],
  MOTION: [/total cumulative batch stagger MUST NOT.*Doherty.*400\\text/, /MUST preserve that velocity/],
  POINTER: [/Safe-Triangle.*grace timeout.*\\le \\tau_p = 100\\text/, /Anatomical Floor.*hand\}\} = 9\.6\\text.*ge 9\.6/],
  MIND: [/at most one\*\* control MAY carry/, /85–95%.*MUST remain/],
  TIME: [/Onset Delay.*= 400\\text.*≥ `400 ms`.*≥ `1 s`/, /Minimum Visible Hold.*ge 400\\text.*first visible frame.*`400 ms`/],
  TRUST: [/`> 1 s`.*MUST stream.*Stop \/ Cancel.*`< 100 ms`/, /Hidden Costs.*>= 75.*prior to final commitment/],
  A11Y: [/Primary text & headings.*ge 75/, /keyboard focus contours.*ge 48.*dark.*ge 58.*light/, /interactive `DataTable` grids.*exactly one tab stop/, /semantic table.*body adds exactly one stop/],
  STATE: [/Active \/ Pressed.*Instant \(`≤ 30 ms`/, /Open \/ Expanded.*`0 ms` instant latch/],
  TOAST: [/Auto-dismiss timing.*`3–5 s`.*Undo.*`6–8 s`.*NOT auto-dismiss before `6 s`.*hover or keyboard focus/, /3 concurrent visible toasts/],
  SOUND: [/Temporal Binding.*≤ 30 ms.*\\le 30\\text/, /Two pulses separated by `M = 60 ms`/, /MUST remain \*\*audibly silent/],
  INTL: [/Directional icons.*\| \*\*Mirrors\*\*/, /Format strictly through locale rules/],
  NAV: [/`48 u = 4M\/5`/, /Tabs \(`Tabs`\).*`dur-md` \(`250 ms`\)/],
  OVERLAY: [/Drawer \/ Sheet.*Level 3 \(`20 u`\)/],
  FORM: [/control\*\* border.*>= 30.*Hover increases neutral border contrast/, /Editorial \(`sm = 40 u`, `md = 45 u`, `lg = 48 u`\).*Dense \(`sm = 24 u`, `md = 30 u`, `lg = 36 u`\)/, /On Recovery.*`< 100 ms`/],
  DATA: [/Loading.*Local pending at `400 ms`.*structural at `1 s`/, /Corner-Safe Clipping.*gradient scrim.*ge 75/],
  DRAG: [/Dead-Zone Threshold.*M \/ 15 = 4\\text.*Exactly `4 u` is inert.*full displacement/, /Lift.*Displacement \$> 4\\text/],
  CHART: [/MUST scale circle \*\*area\*\*.*\\sqrt\{v\}/, /MUST start their quantitative axis at `0`/, /MUST be keyboard-focusable.*accessible .*`DataTable`/],
  BIND: [/`on-accent` against the emitted accent fill.*`Surface 3` \(dark 48, light 58\)/, /Rejects raw literal spacing.*nonzero inventory is a failure/, /compact \(\$6M\$\), mid \(\$15M\$\), and wide \(\$24M\$\)/, /≤ 30 ms.*inclusive/],
  WEB: [/--touch-min: 44px.*both axes/, /`96×96` 24-bit BMP/, /Meniscus displacement map.*`96 x 96 px`, 24-bit BMP/],
  BIB: [/lineHeight\}\(s\) = 1 \+ \\dfrac\{M \/ 2\^n\}\{s\}/, /Focus ring separation.*`48` \/ `58`.*48 on the darker polarity, 58 on the lighter polarity/, /Unified Corner.*P_i,\\; R\\left\(S_\{\\text\{inner\}\}/, /Intensity multipliers.*0\.75.*1\.00.*1\.25.*\*\*V\*\*/],
};

export const gamma = (2 - Math.SQRT2) / (2 - 2 ** (2 / 3));
export const progress = (w: number) => Math.min(1, Math.max(0, (Math.cbrt(w) - Math.cbrt(360)) / (Math.cbrt(1440) - Math.cbrt(360))));
export function spacing(w: number, dense: boolean) {
  const t = progress(w);
  const base = 15 * (1 + t / 8) / (dense ? Math.sqrt(gamma) : 1);
  const neg = gamma ** (dense ? 0.25 : 0.5);
  const ratio = neg ** (1 + t);
  const line = base + 7.5;
  return { hairline: base / 8, inline: base / 4, micro: 3 * base / 8, tight: base / 2,
    snug: base / neg ** 2, sibling: base / neg, loose: base, block: line,
    gutter: dense ? line * ratio : base * ratio ** 3,
    section: dense ? Math.min(line * ratio ** 3, 3 * line) : Math.min(base * ratio ** 6, 5 * line) };
}

export function check(key: Chapter, spec: Record<Chapter, string>) {
  const text = spec[key];
  const links = [...text.matchAll(/\]\(([^)\s]+\.md)(?:#[^)]*)?\)/g)]
    .filter(m => !m[1].includes('://')).map(m => posix.join(posix.dirname(docPath(key)), m[1]));
  for (const link of links) assert.ok(chapters.some(c => docPath(c) === link), `Broken reference: ${link}`);
  let columns = 0;
  for (const line of text.split('\n')) {
    if (!line.startsWith('|')) { columns = 0; continue; }
    const size = line.split(/(?<!\\)\|/).length;
    columns ||= size;
    assert.equal(size, columns, `Broken table: ${line}`);
  }
  for (const rule of policy[key]) assert.ok(rule.test(text), `${key}: missing or changed policy ${rule}`);
  switch (key) {
    case 'MAP': {
      assert.deepEqual(files(), chapters.map(docPath).sort());
      assert.deepEqual([...new Set(links)].sort(), files().filter(f => f !== docPath('MAP')));
      assert.equal(number(text, /M = (\d+)\\text/), number(spec.ROOT, /Base measure.*?`(\d+) u/));
      assert.equal(number(text, /n = (\d+)\$/), number(spec.ROOT, /Cubic exponent.*?`(\d+)`/));
      break;
    }
    case 'AXIS':
      assert.deepEqual([...text.matchAll(/^\| \*\*([IV]+)\*\* \|/gm)].map(m => m[1]), [...spec.MAP.matchAll(/\*\*Class ([IV]+) —/g)].map(m => m[1]));
      break;
    case 'ROOT': {
      const sizes = row(text, 'Harmonic control sizing:');
      assert.deepEqual([...sizes.matchAll(/`(\d*)M\/(\d+)`/g)].map(m => Number(m[1] || 1) * 60 / Number(m[2])), [20,24,30,36,40,45,48]);
      const projections = text.split('\n').filter(line => line.startsWith('| **') && line.includes(' mm`'));
      assert.equal(projections.length, 7);
      for (const line of projections) {
        const [distance, ...values] = [...line.matchAll(/`([\d.]+) (?:mm|u)`/g)].map(m => Number(m[1]));
        const unit = 2 * distance * Math.tan(Math.PI / 17280);
        const target = line.includes('Anatomical touch') ? Math.max(9.6, 45 * unit) : line.includes('Gaze/pinch') ? 72 * unit : 45 * unit;
        assert.equal(values.length, 6);
        [unit, 60 * unit, 15 * unit, 45 * unit, target, target / unit].forEach((v, i) =>
          close(values[i], v, i === 0 ? 0.0005 : i === 5 ? 0.05 : 0.005, `projection ${distance} col ${i}`));
      }
      break;
    }
    case 'DENSITY': {
      const samples = [...text.matchAll(/`(\d+) u` \| \$(\d+)M\$ \| `([\d.]+)`/g)];
      assert.equal(samples.length, 8);
      for (const [, w, multiple, t] of samples) {
        assert.equal(Number(w), Number(multiple) * 60);
        close(Number(t), progress(Number(w)), 0.00005, `t(${w})`);
      }
      close(number(text, /W = 900.*?t = ([\d.]+)/), progress(900), 0.00005, 't(900) prose');
      break;
    }
    case 'GEO': {
      const radii = text.split('\n').filter(line => /^\| `\d+ u` \| `[\d.]+ u`/.test(line));
      assert.equal(radii.length, 10);
      for (const line of radii) {
        const [side, ...values] = [...line.matchAll(/`([\d.]+) u`/g)].map(m => Number(m[1]));
        assert.equal(values.length, 6);
        for (const cap of [60,20]) {
          const r = side * cap / (side + 2 * cap);
          for (const v of [r, r * (1 - 2 ** (-1/3)), r / gamma]) close(values.shift()!, v, 0.005, `R(${side}), cap ${cap}`);
        }
      }
      break;
    }
    case 'TYPE': {
      const ladder = [...text.matchAll(/^\| \*\*`([+-]?\d+)`\*\*(.+)$/gm)];
      assert.deepEqual(ladder.map(m => Number(m[1])), [-1,0,1,2,3,4,5]);
      for (const [, step, line] of ladder) {
        const values = [...line.matchAll(/`([\d.]+) u`/g)].map(m => Number(m[1]));
        assert.equal(values.length, 6);
        for (const dense of [false,true]) for (const w of [360,900,1440]) {
          const { loose, sibling } = spacing(w, dense);
          const ratio = gamma ** ((1 + progress(w)) / (dense ? 4 : 2));
          const expected = Number(step) < 0 ? Math.max(12, sibling) : loose * ratio ** Number(step);
          close(values.shift()!, expected, 0.005 + 1e-12, `${w} step ${step}`);
        }
      }
      const metrics = [...text.matchAll(/^\| `([\d.]+) u` \| `([\d.]+)` \| `([\d.]+) u` \| `([+-]?[\d.]+) em`/gm)];
      assert.equal(metrics.length, 10);
      for (const [, size, leading, box, tracking] of metrics) {
        close(Number(leading), 1 + 7.5 / Number(size), 0.0005 + 1e-12, `leading ${size}`);
        close(Number(box), Number(size) + 7.5, 0.005, `box ${size}`);
        close(Number(tracking), (15 / Number(size) - 1) / 24, 0.00005 + 1e-12, `tracking ${size}`);
      }
      break;
    }
    case 'SPACE': {
      const samples = [...text.matchAll(/^\| \*\*(Editorial|Dense) `(\d+) u`\*\*(.*)$/gm)];
      assert.equal(samples.length, 6);
      for (const [, profile, w, cells] of samples) {
        const values = [...cells.matchAll(/`([\d.]+)`/g)].map(m => Number(m[1]));
        assert.equal(values.length, 10);
        Object.entries(spacing(Number(w), profile === 'Dense')).forEach(([step, expected], i) => close(values[i], expected, 0.005 + 1e-12, `${profile} ${w} ${step}`));
      }
      break;
    }
    case 'ICON': {
      const frames = [...text.matchAll(/\*\*`\w+`\*\* \| `(\d+) u`.*?`([\d.]+) u` \| `([\d.]+) u`/g)];
      assert.deepEqual(frames.map(m => Number(m[1])), [12,15,20,24,30]);
      for (const [, size, thin, thick] of frames) {
        close(Number(thin), Number(size) / 12, 0.005 + 1e-12, 'stroke');
        close(Number(thick), Number(size) / 8, 0.005 + 1e-12, 'trim margin');
      }
      break;
    }
    case 'LIGHT':
      for (const angle of [0,45,60,75,85,90]) {
        const percent = number(row(text, `| \`${angle}°\``), /`([\d.]+)%/);
        close(percent, 4 + 96 * (1 - Math.cos(angle * Math.PI / 180)) ** 5, 0.005, `Schlick ${angle}°`);
      }
      for (const z of [5,10,20,40]) {
        const alpha = [...row(text, `| \`${z} u\` |`).matchAll(/alpha = ([\d.]+)/g)].map(m => Number(m[1]));
        close(alpha[0], 0.25 / (1 + z / 30), 0.0005 + 1e-12, 'key');
        close(alpha[1], 0.125 / (1 + z / 15), 0.0005 + 1e-12, 'contact');
      }
      break;
    case 'MOTION':
      for (const [tier, d] of Object.entries({ micro: 0, sm: 60, md: 240, lg: 720 })) {
        const line = row(text, `| **\`dur-${tier}\`**`);
        const ms = 100 + 300 * d / (d + 240);
        assert.deepEqual([...line.matchAll(/`(\d+) ms`/g)].map(m => Number(m[1])), [ms, Math.min(60, ms / 5)]);
      }
      break;
    case 'NAV': {
      const ranks = [...text.matchAll(/^\| \*\*(\w+).*?\*\* \| `(\d)`/gm)];
      assert.deepEqual(ranks.map(m => Number(m[2])), [0,1,2,3,4,5]);
      assert.ok(row(spec.BIB, 'Overlay stack order').includes(`(${ranks.map(m => m[1].toLowerCase()).join(', ')})`));
      break;
    }
    case 'OVERLAY':
      for (const [, level, height] of text.matchAll(/Level (\d) \(`(\d+) u`\)/g)) assert.equal(Number(height), 5 * 2 ** (Number(level) - 1));
      break;
    case 'TOAST':
      for (const [, value] of row(spec.BIB, 'Notification dwell').matchAll(/`([\d–]+ s)`/g)) assert.ok(row(text, 'Auto-dismiss timing').includes(`\`${value}\``));
      break;
    case 'WEB':
      assert.equal(number(text, /--touch-min: (\d+)px/), number(spec.BIND, /Web \/ CSS.*?>= (\d+) px/));
      break;
  }
}
