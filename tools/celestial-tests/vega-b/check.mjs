import assert from 'node:assert/strict';
import { AtlasScene } from '../../../src/scene.js';
import { SOLAR_BODIES } from '../../../src/world-data.js';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { isVegaBCloudTarget, sampleVegaBChord, vegaBCloudRange } from '../../../src/celestial-observers/vega-b/model.js';
import { vegaBCloudSources } from '../../../src/celestial-observers/vega-b/index.js';
const system=getStarSystemPreset('vega');
const vegaTargets=buildIntraSystemWarpTargets(system,SOLAR_BODIES);
const target=vegaTargets.find(entry=>entry.id==='vega-b');
assert(target && target.body.name.includes('虚构'));
assert.equal(vegaTargets.filter(t=>t.id==='vega-b').length,1);
assert(!STAR_SYSTEMS.some(other=>other.wonders?.some(w=>w.id==='vega-b')));
const tests=[
 [target,system,true],[target,{...system,planets:[...system.planets]},true],
 ...vegaTargets.filter(t=>t.id!==target.id).map(t=>[t,system,false]),
 [{...target,procedural:true},system,false],[{...target,systemId:'sol'},system,false],
 [{...target,body:{...target.body,name:'伪同名'}},system,false],
 [target,{id:'vega',isCatalogPreset:false},false],[target,{...system,procedural:true},false],
];
for(const [raw,sys,expect] of tests){
 const stage=AtlasScene.prototype.createOrbitStage.call({state:{seed:'ATLAS-7',systemSpec:sys},camera:{aspect:1.4}},raw,0,0);
 assert.equal(isVegaBCloudTarget(stage.primary,sys,raw),expect,raw.id);
 assert.deepEqual(Object.keys(stage.primary.userData).filter(x=>x.includes('VegaB')),[],'observation does not modify native materials');
 stage.dispose();
}
const {minUm,maxUm,featureUm}=vegaBCloudRange;
assert.equal(featureUm,8.6);
const clear=sampleVegaBChord(8.6,0),weak=sampleVegaBChord(8.6,.4),strong=sampleVegaBChord(8.6,1);
assert.equal(clear.blocked,clear.backgroundBlocked);
assert(clear.blocked<weak.blocked&&weak.blocked<strong.blocked);
assert(Math.abs(strong.transmitted+strong.blocked-1)<1e-12);
assert(strong.blocked-sampleVegaBChord(7.5,1).blocked>.4);
assert(strong.blocked-sampleVegaBChord(9.9,1).blocked>.4);
assert(sampleVegaBChord(8.6,1).feature>sampleVegaBChord(8.2,1).feature);
assert.equal(sampleVegaBChord(-10,-2).wavelength,minUm);
assert.equal(sampleVegaBChord(999,4).wavelength,maxUm);
assert.equal(sampleVegaBChord(NaN,Infinity).quartz,0);
assert(vegaBCloudSources.vega.includes('smooth-disk')&&vegaBCloudSources.wasp.includes('wasp-17-b'));
console.log(JSON.stringify({pass:true,id:'vega-b',alias:'atlas-orbit:vega-b',routeScopes:tests.length,featureUm,
  blockedIllustrativePct:[clear,weak,strong].map(x=>+(100*x.blocked).toFixed(1))}));
