import { mkdirSync, writeFileSync } from 'node:fs';
import { relative, join } from 'node:path';
import { Readable } from 'node:stream';
import { spec } from 'node:test/reporters';
import { root } from './catalog.ts';
import { markdown, reviewQueue, summarize } from './report.ts';

const RULE_TAG_PREFIX = /^\[([A-Z][A-Z0-9]*-\d+)\] (.+)$/;
const RULE_TAG_ANY = /\[([A-Z][A-Z0-9]*-\d+)\]/;

export default async function* reporter(source) {
  const events = [];
  async function* collect() {
    for await (const event of source) {
      const { type, data } = event;
      const isSuite = data.details?.type === 'suite';
      const error = data.details?.error;
      const cause = error?.cause ?? error;
      const isSuiteWithOwnError =
        isSuite &&
        type === 'test:fail' &&
        Boolean(error) &&
        error.failureType !== 'subtestsFailed' &&
        cause?.failureType !== 'subtestsFailed';
      if ((type === 'test:pass' || type === 'test:fail') && (!isSuite || isSuiteWithOwnError)) {
        const prefixMatch = data.name.match(RULE_TAG_PREFIX);
        const anywhereMatch = prefixMatch ? null : data.name.match(RULE_TAG_ANY);
        const file = data.file && relative(root, data.file);
        if (anywhereMatch) {
          events.push({
            id: undefined,
            name: data.name,
            file,
            status: 'BLOCKED',
            detail: `Misplaced rule tag [${anywhereMatch[1]}]: tag must appear at the start of the test title`,
          });
        } else {
          const [, id, title] = prefixMatch ?? [];
          const failed = type === 'test:fail';
          const blocked = data.skip || data.todo || (failed && cause?.code !== 'ERR_ASSERTION');
          events.push({
            id,
            name: title ?? data.name,
            file,
            status: blocked ? 'BLOCKED' : failed ? 'FAIL' : 'PASS',
            detail: cause?.message ?? data.skip ?? data.todo,
          });
        }
      }
      yield event;
    }
  }
  yield* Readable.from(collect()).pipe(new spec());
  const report = summarize(events);
  const { status, ledger } = markdown(report);
  const out = join(root, 'test-results');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'spec.json'), JSON.stringify({ ...report, review: reviewQueue() }, null, 2) + '\n');
  writeFileSync(join(out, 'spec.md'), `${status}\n${ledger}`);
  yield `\n${status.split('\n').slice(4, 7).join('\n')}\n`;
  for (const message of report.errors) yield `${message}\n`;
  if (!report.ok) process.exitCode = 1;
}
