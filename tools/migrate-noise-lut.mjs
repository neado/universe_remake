import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { getSharedNoiseBytes } from '../src/scene/celestial-primitives.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const OBS_ROOT = path.join(ROOT, 'src/celestial-observers');

function referenceBytes(seed) {
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const bytes = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < 65536; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (x + 256 * y)];
  }
  return bytes;
}

const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 12);

const migrated = [];
const skipped = [];

for (const id of fs.readdirSync(OBS_ROOT).sort()) {
  if (id.startsWith('_')) continue;
  const p = path.join(OBS_ROOT, id, 'orbit-globe.mjs');
  if (!fs.existsSync(p)) continue;
  let src = fs.readFileSync(p, 'utf8');
  if (src.includes('getSharedNoiseBytes')) {
    skipped.push({ id, reason: 'already migrated' });
    continue;
  }
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const rngMatch = src.match(/function\s+createRng\s*\(\s*seed\s*=\s*([0-9xXa-fA-F]+)\s*\)\s*\{[\s\S]*?\r?\n\}/);
  const fnMatch = src.match(/function\s+(getNoiseBytes|getNoiseLatticeBytes)\s*\(\s*\)\s*\{[\s\S]*?return\s+cached\w+;\s*\r?\n\}/);
  if (!rngMatch || !fnMatch) {
    skipped.push({ id, reason: 'non-standard block' });
    continue;
  }
  if (!/const\s+x\s*=\s*\(i\s*\+\s*37\)\s*&\s*255/.test(fnMatch[0]) || !/const\s+y\s*=\s*\(\(i\s*>>\s*8\)\s*\+\s*17\)\s*&\s*255/.test(fnMatch[0])) {
    skipped.push({ id, reason: 'different shift offset' });
    continue;
  }
  if (/createRng\s*\(/.test(src.replace(rngMatch[0], '').replace(fnMatch[0], ''))) {
    skipped.push({ id, reason: 'createRng reused elsewhere' });
    continue;
  }

  // Ensure the random call inside fnMatch uses the exact same seed literal (or default)
  const fnSeedMatch = fnMatch[0].match(/createRng\s*\(\s*([0-9xXa-fA-F]*)\s*\)/);
  const seedExpr = fnSeedMatch?.[1] || rngMatch[1];
  const seedNum = Number(seedExpr);
  if (!Number.isFinite(seedNum)) {
    skipped.push({ id, reason: `invalid seed: ${seedExpr}` });
    continue;
  }

  // Byte-exact SHA-256 verification before touching file
  const hRef = sha(referenceBytes(seedNum));
  const hShared = sha(getSharedNoiseBytes(seedNum));
  if (hRef !== hShared) {
    skipped.push({ id, reason: `hash mismatch ${hRef}!=${hShared}` });
    continue;
  }

  const fnName = fnMatch[1];
  // Remove rng block, cachedNoise line, doc comment directly above fn, and fn block
  let next = src
    .replace(rngMatch[0], '')
    .replace(fnMatch[0], `const ${fnName} = () => getSharedNoiseBytes(${seedExpr});`)
    .replace(/let\s+cached(?:NoiseBytes|NoiseData)\s*=\s*null;\s*\r?\n/g, '')
    .replace(/\/\*\*[^\n]*(?:噪声|LUT|查找表|切片)[^\n]*\*\/\s*\r?\n(?=const getNoise)/g, '');
  next = next.replace(/const\s+NOISE_SIZE\s*=\s*256\s*;\s*\r?\n/, '');
  next = next.replace(/\bNOISE_SIZE\b/g, '256');
  // Insert import right before first const SYSTEM_ID or after closing doc comment
  const importLine = `import { getSharedNoiseBytes } from '../../scene/celestial-primitives.js';${eol}${eol}`;
  if (/^const\s+/m.test(next)) {
    next = next.replace(/^(const\s+)/m, `${importLine}$1`);
  } else {
    next = importLine + next;
  }
  // Clean triple blank lines created by removal
  next = next.replace(/(?:\r?\n){3,}/g, `${eol}${eol}`);

  fs.writeFileSync(p, next, 'utf8');
  migrated.push({ id, seed: seedExpr, sha256: hShared });
}

console.log(JSON.stringify({ ok: true, migratedCount: migrated.length, skippedCount: skipped.length, migrated: migrated.map((x) => `${x.id}:${x.sha256}`), skipped }, null, 2));
