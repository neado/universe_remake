import assert from 'node:assert/strict';
import { SITES, sighting, MOON_RADIUS, MOON_SHIFT } from '../src/light-chase.js';
import { getWonderById } from '../src/data/cosmic-wonders-catalog.js';
import { getStarSystemPreset } from '../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { ExpeditionLedger } from '../src/expedition-ledger.js';
import { createWonderPostcardAlbum } from '../src/wonder-postcards.js';
import { createWonderExpedition } from '../src/wonder-expedition.js';

const data = new Map();
const storage = { getItem: key => data.get(key) ?? null, setItem: (k,v) => data.set(k,v), removeItem: key => data.delete(key) };
const ledger = new ExpeditionLedger({ storage });
const album = createWonderPostcardAlbum({ storage, ledger });
const expedition = createWonderExpedition({ ledger });
assert.equal(new Set(SITES.map(s => s.id)).size, SITES.length);

for (const [index, site] of SITES.entries()) {
  const wonder = getWonderById(site.wonder);
  const spec = wonder.systemId === 'sol' ? null : getStarSystemPreset(wonder.systemId);
  const targets = buildIntraSystemWarpTargets(spec, SOLAR_BODIES);
  assert.ok(targets.some(t => t.systemId === wonder.systemId && t.id === wonder.targetId), site.wonder);
  const origin = sighting(index, site.origin, 0);
  assert.ok(!origin.ready && origin.direction);
  let previous = 0;
  for (let i = 0; i <= 100; i++) {
    const current = site.origin.map((v, k) => v + (site.target[k] - v) * (i / 100));
    const result = sighting(index, current, 0);
    assert.ok(result.progress >= previous && result.progress <= 1);
    previous = result.progress;
  }
  assert.ok(sighting(index, site.target, 0).ready);
  const id = 'light-' + site.id;
  for (const suffix of ['-free', '', '']) {
    assert.ok(album.savePostcard({ wonderId: id + suffix, title: site.title }).saved);
  }
  assert.ok(ledger.discover({ id, kind: '追光摄影', name: site.moment, context: { wonderId: site.wonder } }));
  assert.equal(ledger.discover({ id, kind: '追光摄影', name: site.moment }), false);
  assert.equal(expedition.isDiscovered(site.wonder), false, 'A photo must not award a scanner discovery');
}
assert.equal(createWonderPostcardAlbum({ storage }).count(), SITES.length * 2);
assert.equal(new ExpeditionLedger({ storage }).snapshot().discoveries.length, SITES.length);
const eclipse = SITES.findIndex(s => s.id === 'eclipse');
const limb = (MOON_RADIUS - 1) / MOON_SHIFT;
assert.ok(sighting(eclipse, [.96 * limb,0,.2], 0).ready);
assert.ok(!sighting(eclipse, [.8 * limb,.8 * limb,.2], 0).ready);
const beacon = SITES.findIndex(s => s.id === 'beacon');
const pose = SITES[beacon].target;
assert.ok(sighting(beacon, pose, Math.PI / .86).waiting);
assert.ok(sighting(beacon, pose, 2 * Math.PI / .86).ready);
assert.ok(!sighting(beacon, [0, -.2, .57], 0).ready);
console.log('PASS | light chase: routes, framing, pulse phase, separate scanner credit, postcard persistence');
