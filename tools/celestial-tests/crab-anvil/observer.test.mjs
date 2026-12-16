import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ANVIL,SITES,WEBB,anvilField,anvilSweep,anvilSpectrum,isAnvilOrbit} from '../../../src/celestial-observers/crab-anvil/index.js';
assert(isAnvilOrbit('crab-nebula','crab-anvil'));
for(const k of ['crab-nebula-star','crab-frost','crab-crystal','m1','crab-psr','crab-cinder'])
  assert(!isAnvilOrbit(ANVIL.system,k));
assert(!isAnvilOrbit('cygnus-binary','crab-anvil'));
assert.deepEqual([ANVIL.K,ANVIL.Th],[1.46,2.61]);
const r=anvilSweep('ridge'), b=anvilSweep('rift'), z=anvilSweep('basin');
assert(r.K>r.Th && b.Th>b.K && z.K<r.K && z.Th<b.Th);
for(const [id,focus,other] of [['ridge','K','Th'],['rift','Th','K']]){
  const near=anvilSweep(id,8),wide=anvilSweep(id,36);
  assert(wide[focus]<near[focus] && wide[other]>near[other]);
  assert(wide[focus]-wide[other]<near[focus]-near[other]);
}
assert(r.K>anvilField(0,0).K);
assert.equal(anvilSweep('unknown',NaN).site.id,SITES[0].id);
assert.equal(anvilSweep('basin',100).half,40);
assert(anvilSpectrum(1.46,r)>anvilSpectrum(2,r));
assert(anvilSpectrum(2.61,b)>anvilSpectrum(2,b));
assert.deepEqual(WEBB.map(v=>v.Fe),[[61.3,1.5],[14.6,1.1],[33,4],[214,5]]);
assert.deepEqual(WEBB.map(v=>v.Ni),[[39.4,.9],[7.3,.6],[20.4,1.3],[104,2]]);
const mod=fs.readFileSync(new URL('../../../src/celestial-observers/crab-anvil/index.js',import.meta.url),'utf8');
assert.match(mod,/游戏虚构的岩星/);assert.match(mod,/不测金、铂或矿脉/);
assert.match(mod,/不是 Ni\/Fe 丰度比/);assert.match(mod,/10\.3847\/2041-8213\/ad50d1/);
assert.match(fs.readFileSync(new URL('../../../src/main.js',import.meta.url),'utf8'),/syncCrabAnvilObservation\(app, observationPrimary/);
assert.doesNotMatch(fs.readFileSync(new URL('../../../src/explore/explore-app.js',import.meta.url),'utf8'),/syncCrabAnvilObservation/);
console.log('PASS Crab Anvil canonical orbit only; synthetic footprint contrast; verified K/Th energies and four observed Webb entries; honest model boundary');
