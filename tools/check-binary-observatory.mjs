import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { binaryIdentity, binarySample, siriusHAlpha, binaryLabelX, binaryOrbitLabel } from '../src/atlas-binary-observatory.js';
import { STAR_SYSTEMS_CATALOG } from '../src/data/star-systems-catalog.js';
import { COSMIC_WONDERS_CATALOG } from '../src/data/cosmic-wonders-catalog.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';

const systems = new Map(STAR_SYSTEMS_CATALOG.map(s => [s.id, s]));
const testIDs = [['alpha-centauri','alpha-centauri-star'],['sirius','sirius-star'],['sirius','sirius-b-dwarf']];
for(const [system,id] of testIDs) {
  assert.ok(binaryIdentity(system,id));
  const target = buildIntraSystemWarpTargets(systems.get(system)).find(x=>x.id===id);
  assert.ok(target, id);
  if(id==='sirius-b-dwarf') {
    assert.equal(target.body.landable,false);
    assert.equal(target.isStar,false); // Legacy render path must not become the system's sun.
  } else assert.equal(target.isStar,true);
}
assert.equal(binaryIdentity('alpha-centauri','alpha-cen-ab'),null);
assert.equal(binaryIdentity('sirius','sirius-1'),null);
assert.equal(binaryIdentity('sirius','alpha-centauri-star'),null);
assert.match(systems.get('alpha-centauri').planets.find(x=>x.id==='alpha-cen-ab').name,/虚构/);
assert.ok(systems.get('sirius').planets.filter(x=>x.id!=='sirius-b-dwarf').every(x=>x.name.includes('虚构')));
const cards = COSMIC_WONDERS_CATALOG.filter(x=>x.targetId==='sirius-b-dwarf');
assert.equal(cards.length,2);
assert.ok(cards.every(x=>x.sourceTag.includes('真实')&&x.sourceTag.includes('示意')));
for (const [system,mode,a,e,period] of [
  ['alpha-centauri','inner',23.3,.51947,79.76],
  ['alpha-centauri','wide',8700,.5,547000],
  ['sirius','inner',19.78,.59142,50.13],
]) {
  const near=binarySample(system,mode,0), far=binarySample(system,mode,.5);
  assert.ok(Math.abs(near.separation-a*(1-e))<1e-9);
  assert.ok(Math.abs(far.separation-a*(1+e))<1e-9);
  assert.equal(far.years,period/2);
  assert.ok(Math.abs(binarySample(system,mode,.22).separation-binarySample(system,mode,.78).separation)<1e-9);
}
assert.ok(Math.abs(siriusHAlpha(0)-656.46078)<1e-9);
assert.ok(Math.abs((siriusHAlpha(1)-siriusHAlpha(0))-.1766)<.0001);
assert.ok(siriusHAlpha(.5)>siriusHAlpha(0)&&siriusHAlpha(.5)<siriusHAlpha(1));
assert.deepEqual([36,270,514].map(binaryLabelX),[88,270,452]);
assert.deepEqual(binaryOrbitLabel(42,258,true),{x:150,y:241});
assert.deepEqual(binaryOrbitLabel(500,19,false),{x:452,y:46});
assert.match(readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),/syncBinaryObservation\(app, observationPrimary/);
console.log('Binary observatory: 3 physical IDs, fiction boundary, orbit models, Hα and main hook OK');
