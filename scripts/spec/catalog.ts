import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const docs = join(root, 'docs');
export const paths = {
  MAP: 'README',
  AXIS: '01-axioms/the-three-axes', ROOT: '01-axioms/root-constants-and-units', DENSITY: '01-axioms/adaptation-and-density',
  GEO: '02-mathematics/geometry-and-continuity', TYPE: '02-mathematics/typography-and-reading',
  SPACE: '02-mathematics/rhythm-and-spacing', GRID: '02-mathematics/composition-and-grids', ICON: '02-mathematics/iconography-and-symbols',
  COLOR: '03-physics/color-and-perception', LIGHT: '03-physics/light-materials-and-elevation', MOTION: '03-physics/motion-and-kinematics',
  POINTER: '04-human/pointing-and-motor-control', MIND: '04-human/cognition-and-attention', TIME: '04-human/time-and-feedback',
  TRUST: '04-human/trust-privacy-and-agency', A11Y: '04-human/universal-accessibility',
  STATE: '05-communication/states-and-affordances', TOAST: '05-communication/messaging-and-interruption',
  SOUND: '05-communication/sound-and-haptics', INTL: '05-communication/internationalization-and-continuity',
  NAV: '06-patterns/navigation-and-orientation', OVERLAY: '06-patterns/overlays-and-depth', FORM: '06-patterns/input-and-forms',
  DATA: '06-patterns/data-media-and-content', DRAG: '06-patterns/direct-manipulation-and-gestures', CHART: '06-patterns/data-visualization',
  BIND: '07-bindings/binding-contract', WEB: '07-bindings/web-and-react', BIB: '07-bindings/bibliography',
} as const;
export type Chapter = keyof typeof paths;
export const chapters = Object.keys(paths) as Chapter[];
export const docPath = (key: Chapter) => `${paths[key]}.md`;
export function readSpec(): Record<Chapter, string> {
  return Object.fromEntries(chapters.map(k => [k, readFileSync(join(docs, docPath(k)), 'utf8')])) as Record<Chapter, string>;
}
export const files = () => readdirSync(docs, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.md')).map(f => f.replaceAll('\\', '/')).sort();
export function cell(text: string, pattern: RegExp): RegExpMatchArray {
  const match = text.match(pattern);
  assert.ok(match, `Missing specification cell: ${pattern}`);
  return match;
}
export function number(text: string, pattern: RegExp): number {
  const value = Number(cell(text, pattern)[1]);
  assert.ok(Number.isFinite(value), `Non-numeric cell: ${pattern}`);
  return value;
}
export function row(text: string, phrase: string): string {
  const matches = text.split('\n').filter(line => line.includes(phrase));
  assert.equal(matches.length, 1, `Expected one row for ${phrase}, found ${matches.length}`);
  return matches[0]!;
}
export function close(actual: number, expected: number, tolerance: number, label: string) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ${expected} ± ${tolerance}, actual ${actual}`);
}

// Each ID has exactly one named test. A chapter's -00 check covers document consistency only.
// Declare missing evidence explicitly; absence of a test result must never create a pass.
export const required = {
  'ROOT-01': 'core', 'ROOT-02': 'core', 'ROOT-03': 'core', 'ROOT-04': 'core',
  'DENSITY-01': 'core', 'DENSITY-02': 'token', 'DENSITY-03': 'browser', 'DENSITY-04': 'core', 'DENSITY-05': 'browser',
  'GEO-01': 'core', 'GEO-02': 'render', 'GEO-03': 'core', 'GEO-04': 'core', 'GEO-05': 'core', 'GEO-06': 'browser',
  'TYPE-01': 'core', 'TYPE-02': 'render', 'TYPE-03': 'browser', 'TYPE-04': 'browser', 'TYPE-05': 'core', 'TYPE-06': 'browser',
  'SPACE-01': 'core', 'SPACE-02': 'core', 'SPACE-03': 'browser', 'SPACE-04': 'render', 'SPACE-05': 'core', 'SPACE-06': 'browser',
  'GRID-01': 'core', 'GRID-02': 'token', 'GRID-03': 'browser', 'GRID-04': 'browser', 'GRID-05': 'browser',
  'ICON-01': 'browser', 'ICON-02': 'browser',
  'COLOR-01': 'core', 'COLOR-02': 'core', 'COLOR-03': 'browser', 'COLOR-04': 'core', 'COLOR-05': 'core', 'COLOR-06': 'browser', 'COLOR-07': 'browser',
  'LIGHT-01': 'core', 'LIGHT-02': 'token', 'LIGHT-03': 'token', 'LIGHT-04': 'core',
  'MOTION-01': 'core', 'MOTION-02': 'core', 'MOTION-03': 'render', 'MOTION-04': 'core', 'MOTION-05': 'browser',
  'POINTER-01': 'core', 'POINTER-02': 'browser', 'POINTER-03': 'browser', 'POINTER-04': 'browser', 'POINTER-05': 'browser', 'POINTER-06': 'browser',
  'TIME-01': 'core', 'TIME-02': 'browser', 'TIME-03': 'browser', 'TIME-04': 'browser',
  'A11Y-01': 'browser', 'A11Y-02': 'browser', 'A11Y-03': 'browser', 'A11Y-04': 'browser', 'A11Y-05': 'browser', 'A11Y-06': 'browser', 'A11Y-07': 'browser', 'A11Y-08': 'browser', 'A11Y-09': 'browser',
  'STATE-01': 'browser', 'STATE-02': 'browser', 'STATE-03': 'browser', 'STATE-04': 'browser', 'STATE-05': 'browser', 'STATE-06': 'browser',
  'STATE-07': 'browser', 'STATE-08': 'browser', 'STATE-09': 'browser', 'STATE-10': 'browser',
  'TOAST-01': 'core', 'TOAST-02': 'core', 'TOAST-03': 'browser', 'TOAST-04': 'browser',
  'INTL-01': 'browser', 'INTL-02': 'core', 'INTL-03': 'browser', 'INTL-04': 'browser',
  'NAV-01': 'browser', 'NAV-02': 'browser', 'NAV-03': 'browser',
  'OVERLAY-01': 'source', 'OVERLAY-02': 'browser', 'OVERLAY-03': 'browser', 'OVERLAY-04': 'browser', 'OVERLAY-05': 'browser', 'OVERLAY-06': 'browser', 'OVERLAY-07': 'browser',
  'FORM-01': 'core', 'FORM-02': 'browser', 'FORM-03': 'browser', 'FORM-04': 'browser', 'FORM-05': 'browser',
  'DATA-01': 'render', 'DATA-02': 'browser', 'DATA-03': 'browser',
  'DRAG-01': 'browser', 'DRAG-02': 'browser', 'DRAG-03': 'browser',
  'CHART-01': 'browser', 'CHART-02': 'browser', 'CHART-03': 'browser',
  'BIND-01': 'source', 'BIND-02': 'source', 'BIND-03': 'source',
  'WEB-01': 'token', 'WEB-02': 'token', 'WEB-03': 'browser',
} as const;

// Open obligations, not test assertions. A manual/platform review needs external evidence.
export const gaps: Record<Chapter, [string, string]> = {
  MAP: ['MANUAL', 'Review provenance claims against original sources'], AXIS: ['MANUAL', 'Review classification of each convention'],
  ROOT: ['PLATFORM', 'Physical distance and calibrated device density'], DENSITY: ['UNTESTED', 'Live DOM node reparenting across density subtrees and dynamic width transitions'],
  GEO: ['UNTESTED', 'Rendered corner parity across all 85 components at 360/900/1440u'], TYPE: ['MANUAL', 'Check glyph height and x-height for each shipped face'],
  SPACE: ['UNTESTED', 'Rendered container padding and vertical rhythm across shipped page layouts'], GRID: ['UNTESTED', 'Every transient panel width and overflow boundary'],
  ICON: ['UNTESTED', 'Stroke parity and centroid of asymmetric glyphs'], COLOR: ['UNTESTED', 'Composited semi-transparent borders and badges across all custom brand seeds'],
  LIGHT: ['UNTESTED', 'Optical displacement across sampled rim coordinates'], MOTION: ['UNTESTED', 'Batch arrival deadline across configurable stack sizes'],
  POINTER: ['UNTESTED', 'High-velocity pointer trajectories and multi-level submenu grace timing'], MIND: ['MANUAL', 'Primary action and neutral area per scope'],
  TIME: ['UNTESTED', 'Unknown-duration structural loading at the one-second boundary'], TRUST: ['MANUAL', 'Real consent, cancellation and irreversible operations'],
  A11Y: ['UNTESTED', 'Screen-reader live announcements and forced-colors high-contrast parity'], STATE: ['UNTESTED', 'Destructive hover/active contrast and keyboard state transitions across all 85 components'],
  TOAST: ['MANUAL', 'Error anatomy and preservation of user effort'], INTL: ['UNTESTED', 'Plural, collation, currency and expansion'],
  SOUND: ['PLATFORM', 'Hardware onset, mute and pulse separation'], NAV: ['UNTESTED', 'Pagination anchors and navigation breadth'],
  OVERLAY: ['UNTESTED', 'Multi-layer stacked modal focus restoration and scroll-lock across dynamic resize'], FORM: ['UNTESTED', 'Complex multi-step form recovery across dynamic schema changes'],
  DATA: ['UNTESTED', 'All lifecycle states and scrim over actual media'], DRAG: ['UNTESTED', 'Keyboard reorder, marquee, canvas zoom and swipe'],
  CHART: ['UNTESTED', 'Area bubble sqrt-scaling and live streaming axis damping'], BIND: ['UNTESTED', 'Cross-binding certification of all five gates'],
  WEB: ['UNTESTED', 'Non-Chromium compositor fallbacks'], BIB: ['MANUAL', 'Trace each empirical claim and citation'],
};
