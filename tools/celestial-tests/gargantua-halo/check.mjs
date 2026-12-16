import assert from 'node:assert/strict';
import { AtlasScene } from '../../../src/scene.js';
import { SOLAR_BODIES } from '../../../src/world-data.js';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { haloDefaults, haloScatter, isHaloRingTarget } from '../../../src/celestial-observers/gargantua-halo/model.js';
import { haloSources } from '../../../src/celestial-observers/gargantua-halo/index.js';
const system=getStarSystemPreset('gargantua'),routes=buildIntraSystemWarpTargets(system,SOLAR_BODIES);
const target=routes.find(t=>t.id==='gargantua-halo');
assert(target?.body.hasRing && target.body.name==='吸积尘环巨星');
assert.equal(routes.filter(t=>t.id===target.id).length,1);
assert(!STAR_SYSTEMS.some(s=>s.wonders?.some(w=>w.id===target.id)));
const tests=[
 ...routes.map(raw=>[raw,system,raw===target]),
 [target,{...system,procedural:true},false],[target,{...system,isCatalogPreset:false},false],
 [{...target,systemId:'vega'},system,false],[{...target,isMoon:true},system,false],
 [{...target,procedural:true},system,false],[{...target,body:{...target.body,hasRing:false}},system,false],
];
for(const [raw,s,wanted] of tests){
 const stage=AtlasScene.prototype.createOrbitStage.call({state:{seed:'ATLAS-7',systemSpec:s},camera:{aspect:1.4}},raw,0,0);
 assert.equal(isHaloRingTarget(stage.primary,s,raw),wanted);
 assert(stage.primary.isMesh||!wanted);
 stage.dispose();
}
for(const a of [0,20,90,169,180,NaN,700]) assert.equal(haloScatter(a,0).enhancement,1);
const facing=haloScatter(30,.72),side=haloScatter(90,.72),back=haloScatter(169,.72);
assert(facing.enhancement<side.enhancement&&side.enhancement<back.enhancement);
assert.equal(back.deflection,11);
assert(haloScatter(170,0).enhancement<haloScatter(170,.42).enhancement);
assert(haloScatter(170,.42).enhancement<haloScatter(170,.72).enhancement);
assert.equal(haloScatter(220,1.2).g,.78);
for(const bias of [0,.42,.72,.78]){
 let integral=0;
 for(let i=0;i<4000;i++){
  const cosine=-1+2*(i+.5)/4000;
  const alpha=180-Math.acos(cosine)*180/Math.PI;
  integral+=haloScatter(alpha,bias).enhancement/4000;
 }
 assert(Math.abs(integral-1)<.0001,'HG phase function uses consistent normalization');
}
assert.equal(haloDefaults.phase,90);
assert(haloSources.cassini.endsWith('/a-dark-bend/')&&haloSources.method.includes('1941ApJ'));
console.log(JSON.stringify({pass:true,id:'gargantua-halo',route:'atlas-orbit:gargantua-halo',scopedCases:tests.length,
 illustrativeForwardReadouts:[facing,side,back].map(x=>[x.phase,+x.enhancement.toFixed(2)])}));
