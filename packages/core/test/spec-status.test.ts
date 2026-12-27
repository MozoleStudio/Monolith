import test from 'node:test';
import { chapters, docPath, readSpec } from '../../../scripts/spec/catalog.ts';
import { check } from '../../../scripts/spec/checks.ts';

const spec = readSpec();
for (const chapter of chapters) {
  test(`[${chapter}-00] ${docPath(chapter)}: document contracts`, () => check(chapter, spec));
}
