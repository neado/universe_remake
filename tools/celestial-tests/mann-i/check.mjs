import assert from 'node:assert/strict';
import { AtlasScene } from '../../../src/scene.js';
import { SOLAR_BODIES } from '../../../src/world-data.js';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { glaciesDefaults,isGlaciesTideTarget,maxGlaciesEccentricity,sampleGlaciesTide } from '../../../src/celestial-observers/mann-i/model.js';
import { glaciesTideSources } from '../../../src/celestial-observers/mann-i/index.js';
const system=getStarSystemPreset('gargantua');
const routes=buildIntraSystemWarpTargets(system,SOLAR_BODIES);
const target=routes.find(x=>x.id==='mann-i');
assert(target?.parentId==='gargantua-mann' && target.body.name==='Glacies-M');
assert.equal(routes.filter(x=>x.id==='mann-i').length,1);
assert(!STAR_SYSTEMS.some(x=>x.wonders?.some(y=>y.id==='mann-i')));
const eligible=[
 ...routes.map(raw=>[raw,system,raw===target]),
 [{...target,systemId:'sol'},system,false],[{...target,parentId:'gargantua-halo'},system,false],
 [{...target,isMoon:false},system,false],[{...target,procedural:true},system,false],
 [{...target,body:{...target.body,name:'假同名'}},system,false],
 [target,{...system,procedural:true},false],[target,{...system,isCatalogPreset:false},false],
];
for(const [raw,s,wanted] of eligible) {
 const stage=AtlasScene.prototype.createOrbitStage.call({state:{seed:'ATLAS-7',systemSpec:s},camera:{aspect:1.5}},raw,0,0);
 assert.equal(isGlaciesTideTarget(stage.primary,s,raw),wanted,JSON.stringify({id:raw.id,system:s.id,parent:raw.parentId}));
 stage.dispose();
}
const eps=1e-11;
for(const e of [0,.05,.18,.29,.35]) {
 for(const t of [0,.06,.25,.5,.77,.99,1]) {
  const s=sampleGlaciesTide(e,t);
  assert(Math.abs(s.eccentricAnomaly-e*Math.sin(s.eccentricAnomaly)-s.meanAnomaly)<eps);
  assert(Math.abs(Math.hypot(s.x,s.y)-s.r)<eps);
  assert(Math.abs(s.gradient*(s.r**3)-1)<eps);
  assert(s.gradient>0&&s.gradient<4);
  if(e===0)assert.equal(s.gradient,1);
 }
 const near=sampleGlaciesTide(e,0),far=sampleGlaciesTide(e,.5);
 assert.equal(near.r,1-e);assert.equal(far.r,1+e);
 assert(Math.abs(near.gradient/far.gradient-near.periApoRatio)<eps);
}
const near=sampleGlaciesTide(glaciesDefaults.eccentricity,0),far=sampleGlaciesTide(glaciesDefaults.eccentricity,.5);
assert.equal(near.gradient.toFixed(2),'1.81');assert.equal(far.gradient.toFixed(2),'0.61');
assert(sampleGlaciesTide(.35,.25).eccentricAnomaly>Math.PI/2);
assert.equal(sampleGlaciesTide(900,3).e,maxGlaciesEccentricity);
assert.equal(sampleGlaciesTide(NaN,-8).t,0);
assert(glaciesTideSources.nasa.includes('enceladus-on-and-off')&&glaciesTideSources.paper.endsWith('nature12371'));
console.log(JSON.stringify({passed:true,id:'mann-i',route:'atlas-orbit:mann-i',routeScopes:eligible.length,
 defaultIllustrativeGradient:[near.gradient,far.gradient].map(x=>+x.toFixed(2)),defaultNearFarRatio:+near.periApoRatio.toFixed(2)}));
