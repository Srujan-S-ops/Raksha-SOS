// Runs after `next build` (npm "postbuild").
//
// Next 16.5.1's static export names each screen's navigation file from a segment path such as
// "/signup/__PAGE__", turning "/" into "." → "__next.signup.__PAGE__.txt", which is what the client
// router requests. On Windows the segment path comes out as "signup\__PAGE__", the "\" is not
// replaced, and the file lands in a folder instead: "__next.signup/__PAGE__.txt". Every in-app move
// between screens then gets a 404, and in the Android app the screen can stay blank.
// This moves those files to the requested name. It does nothing on a build that is already right.
import { readdirSync, renameSync, rmdirSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Moves every file inside a "__next.*" folder to its dotted name; returns how many it moved. */
export function fixExportSegments(outDir) {
  let moved = 0;
  const walk = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const full = join(dir, entry.name);
      if (entry.name.startsWith('__next.')) moved += flatten(dir, full);
      else walk(full);
    }
  };
  const flatten = (parent, segDir) => {
    let count = 0;
    for (const entry of readdirSync(segDir, { withFileTypes: true })) {
      const full = join(segDir, entry.name);
      if (entry.isDirectory()) { count += flatten(parent, full); continue; }
      const target = join(parent, relative(parent, full).split(sep).join('.'));
      renameSync(full, target);
      count++;
    }
    rmdirSync(segDir);
    return count;
  };
  if (existsSync(outDir)) walk(outDir);
  return moved;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const n = fixExportSegments(process.argv[2] || 'out');
  console.log(`fix-export-segments: ${n} navigation file(s) renamed`);
}
