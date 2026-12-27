import test from 'node:test';
import assert from 'node:assert/strict';
import { chapters, gaps } from '../../../scripts/spec/catalog.ts';
import { registry, summarize, type Evidence } from '../../../scripts/spec/report.ts';

const observed: Evidence[] = Object.keys(registry).map(id => ({ id, file: 'fixture', name: id, status: 'PASS' }));

test('registration is chapter-scoped; successful samples never certify an open chapter', () => {
  assert.deepEqual(Object.keys(gaps).sort(), [...chapters].sort());
  for (const id of Object.keys(registry)) assert.ok(chapters.some(k => id.startsWith(`${k}-`)), id);
  const report = summarize(observed);
  assert.equal(report.ok, true);
  assert.ok(report.documents.every(d => d.obligation && d.status !== 'PASS'));
  assert.equal(report.documents.find(d => d.key === 'TYPE')!.status, 'PARTIAL');
});

test('omissions, duplicate evidence, unknown tags and skipped checks fail closed', () => {
  const target = observed.find(e => e.id === 'TYPE-03')!;
  const others = observed.filter(e => e !== target);
  for (const events of [others, [...observed, target], [...others, { ...target, status: 'BLOCKED' as const }]]) {
    const report = summarize(events);
    assert.equal(report.ok, false);
    assert.equal(report.documents.find(d => d.key === 'TYPE')!.status, 'BLOCKED');
  }
  assert.equal(summarize([...observed, { ...target, id: 'UNKNOWN-03' }]).ok, false);
});

test('a green core cannot hide a consumer failure, document conflict or independent regression', () => {
  for (const [id, expected] of [['TYPE-03', 'FAIL'], ['TYPE-00', 'CONFLICT']]) {
    const report = summarize(observed.map(e => e.id === id ? { ...e, status: 'FAIL' } : e));
    assert.equal(report.documents.find(d => d.key === 'TYPE')!.status, expected);
    assert.equal(report.ok, false);
  }
  assert.equal(summarize([...observed, { name: 'other', file: 'fixture', status: 'FAIL' }]).ok, false);
});
