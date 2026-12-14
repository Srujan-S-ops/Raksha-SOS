import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fixExportSegments } from '../../scripts/fix-export-segments.mjs';

// The client router asks for /signup/__next.signup.__PAGE__.txt. A Windows build of Next 16.5.1
// writes that file as /signup/__next.signup/__PAGE__.txt instead (a backslash in the segment path),
// so every screen-to-screen navigation in the app gets a 404.
function exportDir() {
  const out = mkdtempSync(join(tmpdir(), 'raksha-export-'));
  mkdirSync(join(out, 'signup', '__next.signup'), { recursive: true });
  writeFileSync(join(out, 'signup', '__next._tree.txt'), 'tree');
  writeFileSync(join(out, 'signup', '__next.signup', '__PAGE__.txt'), 'signup page');
  mkdirSync(join(out, 'a', '__next.a', 'b'), { recursive: true });
  writeFileSync(join(out, 'a', '__next.a', 'b', '__PAGE__.txt'), 'nested page');
  writeFileSync(join(out, 'signup.html'), '<html></html>');
  return out;
}

test('moves each misplaced segment file to the name the router requests', () => {
  const out = exportDir();
  try {
    assert.equal(fixExportSegments(out), 2);
    assert.equal(readFileSync(join(out, 'signup', '__next.signup.__PAGE__.txt'), 'utf8'), 'signup page');
    assert.equal(readFileSync(join(out, 'a', '__next.a.b.__PAGE__.txt'), 'utf8'), 'nested page');
    assert.equal(existsSync(join(out, 'signup', '__next.signup')), false);
    assert.equal(existsSync(join(out, 'a', '__next.a')), false);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('leaves correctly named files and other pages alone, and is safe to run twice', () => {
  const out = exportDir();
  try {
    fixExportSegments(out);
    assert.equal(fixExportSegments(out), 0);
    assert.equal(readFileSync(join(out, 'signup', '__next._tree.txt'), 'utf8'), 'tree');
    assert.equal(readFileSync(join(out, 'signup.html'), 'utf8'), '<html></html>');
  } finally { rmSync(out, { recursive: true, force: true }); }
});
