import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  target,
  matches,
  measure,
  preset,
  stations,
} from '../../../src/celestial-observers/vela-comet/survey.mjs';
import {
  dot,
  surface,
  exhaust,
  stream,
  wind,
  transverse,
  frame,
  rocks,
  sun,
} from '../../../src/celestial-observers/vela-comet/nucleus.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const sha = (body) => createHash('sha256').update(body).digest('hex');
const near = (a, b) => assert(Math.abs(a - b) < 1e-7, a + ' vs. ' + b);

test('only the registered deep approach is admitted', () => {
  assert(
    matches({ systemId: 'vela-pulsar', targetId: 'vela-comet', route: 'deep-approach:vela-comet' }),
  );
  for (const k of ['systemId', 'targetId', 'route']) assert(!matches({ ...target, [k]: 'vela-ns' }));
  assert(!matches(null));
  assert(!matches({}));
});
test('vent anchors and wrap around the longitude seam are reproducible', () => {
  assert.equal(exhaust.length, 5);
  for (const vent of exhaust) {
    assert.deepEqual(surface(vent.x, vent.t), vent.point);
    surface(vent.x, vent.t + 2 * Math.PI).forEach((a, i) => near(a, vent.point[i]));
    near(dot(vent.dir, vent.dir), 1);
    assert(dot(vent.dir, vent.point) > 0);
  }
  const { attr, index } = rocks();
  assert.equal(attr.length % 7, 0);
  assert(attr.every(Number.isFinite));
  assert(index.every((v) => v < attr.length / 7));
  assert.equal(index.length % 3, 0);
  assert(index.length / 3 > 250000);
});
test('same axial sample: ion nearly anti-source, dust bends away with distance', () => {
  near(dot(wind, sun), -1);
  let drift = 0;
  for (const d of [2, 4, 8, 12]) {
    const ion = stream(d, false),
      dust = stream(d, true);
    near(dot(ion, wind), d);
    near(dot(dust, wind), d);
    assert(Math.abs(dot(ion, transverse)) < 0.1);
    const ratio = dot(dust, transverse) / d;
    assert(ratio > drift);
    drift = ratio;
  }
});
test('camera orthonormality and aspect-independent projected angle', () => {
  const seen = new Set();
  for (let i = 0; i < stations.length; i++) {
    const { yaw, pitch, roll } = preset(i),
      [x, y, z] = frame(yaw, pitch, roll);
    near(dot(x, y), 0);
    near(dot(y, z), 0);
    near(dot(x, z), 0);
    near(dot(x, x), 1);
    near(dot(y, y), 1);
    near(dot(z, z), 1);
    const check = (w, h, r) =>
      measure((p) => [0.5 + (dot(p, x) * h) / w, 0.5 + dot(p, y)], w, h, r).angle;
    near(check(1600, 900, 8), check(390, 844, 8));
    if (i === 1) {
      assert.equal(check(1600, 900, 8).toFixed(1), '31.6');
      assert(check(1600, 900, 12) > check(1600, 900, 3));
    }
    seen.add(stations[i][0]);
  }
  assert.equal(seen.size, 8);
  assert.equal(measure(() => [0, 0], 100, 100, 8).angle, null);
});
if (process.argv.includes('--evidence'))
  test('SHA-256 freeze, original JPEG dimensions and complete index', async () => {
    const dir = path.join(root, 'docs/celestial/vela-comet/evidence');
    const proof = JSON.parse(await readFile(path.join(dir, 'index.json'), 'utf8'));
    const sources = proof.build.sourceHashes;
    assert.equal(Object.keys(sources).length, 5);
    for (const [name, hash] of Object.entries(sources)) {
      assert(name.startsWith('src/celestial-observers/vela-comet/'));
      assert(!name.includes('..'));
      assert.equal(sha(await readFile(path.join(root, name))), hash);
    }
    const names = await readdir(dir);
    assert.deepEqual(names.sort(), ['index.json', ...proof.screenshots.map((row) => row.file)].sort());
    const distinct = new Set();
    for (const item of proof.screenshots) {
      const jpeg = await readFile(path.join(dir, item.file));
      assert.equal(item.bytes, jpeg.length);
      assert.equal(item.sha256, sha(jpeg));
      assert.equal(jpeg.readUInt16BE(0), 0xffd8);
      assert.equal(jpeg.readUInt16BE(jpeg.length - 2), 0xffd9);
      const start = jpeg.indexOf(Buffer.from([255, 192]));
      assert(start > 0);
      assert.equal(jpeg.readUInt16BE(start + 5), item.viewport.height);
      assert.equal(jpeg.readUInt16BE(start + 7), item.viewport.width);
      distinct.add(item.sha256);
    }
    assert.equal(distinct.size, 9);
    assert.deepEqual(proof.errors, []);
  });
