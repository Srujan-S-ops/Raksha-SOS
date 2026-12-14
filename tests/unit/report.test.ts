import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, REPORT_REASONS } from '../../lib/report.ts';

const ME = 'aliceAAAAAAAAAAAAAAAAAAAAAAA';
const THEM = 'carolCCCCCCCCCCCCCCCCCCCCCCC';
const STAMP = { '.sv': 'timestamp' };

test('builds the record the database rules accept', () => {
  assert.deepEqual(
    buildReport(ME, { uid: THEM, name: '  Carol  ', reason: 'harassment', details: '  keeps messaging  ', context: 'request' }, STAMP),
    { reportedUid: THEM, reportedName: 'Carol', reason: 'harassment', details: 'keeps messaging', context: 'request', timestamp: STAMP },
  );
});

test('leaves out empty details, clips long text and names', () => {
  const r = buildReport(ME, { uid: THEM, name: 'N'.repeat(80), reason: 'other', details: '   ', context: 'watched' }, STAMP)!;
  assert.equal('details' in r, false);
  assert.equal(r.reportedName.length, 60);
  assert.equal(buildReport(ME, { uid: THEM, name: 'C', reason: 'spam', details: 'x'.repeat(900), context: 'request' }, STAMP)!.details!.length, 500);
  assert.equal(buildReport(ME, { uid: THEM, name: '', reason: 'spam', context: 'request' }, STAMP)!.reportedName, 'Unknown');
});

test('refuses reports the rules would reject', () => {
  assert.equal(buildReport(ME, { uid: ME, name: 'Me', reason: 'spam', context: 'request' }, STAMP), null);
  assert.equal(buildReport(ME, { uid: 'not a safety id', name: 'X', reason: 'spam', context: 'request' }, STAMP), null);
  assert.equal(buildReport('', { uid: THEM, name: 'X', reason: 'spam', context: 'request' }, STAMP), null);
  assert.equal(buildReport(ME, { uid: THEM, name: 'X', reason: 'mean' as never, context: 'request' }, STAMP), null);
});

test('offers exactly the reasons the rules allow', () => {
  assert.deepEqual([...REPORT_REASONS].sort(), ['harassment', 'impersonation', 'inappropriate', 'other', 'spam']);
});
