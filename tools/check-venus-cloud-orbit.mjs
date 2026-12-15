import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { bindVenusObservation } from '../src/ui/venus-observation.js';

const venus = SOLAR_BODIES.find(p => p.id === 'venus');
const warp = buildIntraSystemWarpTargets(null, SOLAR_BODIES).find(p => p.id === 'venus');
const { id, material, color, kind } = venus;
const visualBody = { id, material, color, kind };
const surfaceTarget = { id, visualBody, isMoon: false, procedural: false };
const launch = { selectedPlanet: id, surfaceTarget, selectedSystemId: 'sol' };
const state = { seed: 'ATLAS-7' };
const camera = { aspect: 16 / 9 };
const proto = AtlasScene.prototype;
const build = (target, prefs) => proto.createOrbitStage.call(
  { state: { ...state, ...prefs }, camera }, target, 0, 0);
const has = stage => !!stage.primary.userData.venusCloudDeck;

const positive = [
  [venus], [warp], [warp, { selectedMoon:'europa' }], [visualBody, launch],
  [warp, { systemSpec:{ id:'sol', planets:SOLAR_BODIES } }],
];
for (const [target, prefs] of positive) {
  const stage = build(target, prefs);
  const { primary, scale, sunDir } = stage;
  assert(has(stage));
  assert.equal(primary.geometry.parameters.radius, scale.radius);
  assert.equal(primary.children.length, 0, 'no generic halo or second cloud skin');
  assert.equal(primary.material.transparent, false);
  assert(primary.material.uniforms.uLight.value.equals(sunDir));
  const theta = primary.rotation.y;
  stage.update(32,.04,null,true);
  assert.notEqual(primary.rotation.y, theta);
  const optics = primary.userData.venusObservation;
  assert.equal(optics.channel,0);
  for(const i of [1,2,0]) {
    assert.equal(optics.setChannel(i),true);
    assert.equal(primary.material.uniforms.uVenusChannel.value,i);
    assert.equal(optics.channel,i);
  }
  for(const i of [-1,3,NaN,'2',null])assert.equal(optics.setChannel(i),false);
  assert.equal(optics.channel,0);
  const flow = primary.material.uniforms.uFlow.value;
  assert.deepEqual(flow.toArray(),[0,0],'reduced effects freeze only the cloud flow');
  stage.update(70,.05,null,false);
  assert(Math.abs(flow.x - .00305) < 1e-10 && Math.abs(flow.y - .00135)<1e-10);
  const sample=flow.clone();
  stage.update(240,.08,null,true);
  assert(flow.equals(sample));
  stage.update(410,0,null,false);
  assert(flow.equals(sample),'wall clock jumps do not advance the shader');
  for(let i=0;i<2500;i++)stage.update(410+i,.1,null,false);
  assert(flow.x>0 && flow.x<2*Math.PI && flow.y>0 && flow.y<2*Math.PI);
  assert(!primary.material.uniforms.uTime && !primary.material.uniforms.uWeatherTime);
  stage.dispose();
}
// The limb follows the rendered eye in planet coordinates, not the ship.
// Check it under the rotating, magnified warp stage, including a fly-through.
{
  const stage = build(warp);
  const {primary, group, scale:{radius}} = stage;
  const eye = new PerspectiveCamera();
  const focus = primary.material.uniforms.uLimbFocus?.value;
  assert(focus, 'close flybys need a camera-relative cloud mesh');
  const direction = new Vector3(.31,.57,-.42).normalize();
  assert(primary.geometry.index.count / 3 <= 20224, 'keep the original triangle budget');
  for (const magnification of [1,.08,2.4]) {
    group.scale.setScalar(magnification);
    primary.rotateY(.37);
    for (const distance of [1.007,1.42,10,0,.5]) {
      eye.position.copy(primary.localToWorld(direction.clone().multiplyScalar(radius*distance)));
      eye.updateMatrixWorld();
      primary.onBeforeRender(null,null,eye);
      assert(focus.length() < .6, 'keep the remap finite even at the cloud tops');
      if (distance === 1.007) assert(focus.dot(direction) > .5, 'concentrate vertices at grazing altitude');
      if (distance === 1.42) assert(focus.dot(direction) > .3 && focus.length() < .45);
      if (distance === 10) assert(focus.length() < .06, 'relax the mesh on approach');
      if (distance === 0) assert(focus.length() < 1e-10, 'no singularity at globe center');
      assert(focus.clone().cross(direction).length() < 1e-10, 'follow the eye in local space');
    }
  }
  stage.dispose();
}
const negative = [
  [{...warp, systemId:'other'}], [{...warp,id:'other'}], [{...warp,parentId:'mars'}],
  [{...warp,procedural:true}], [{...warp,isStar:true}], [{...warp,isMoon:true}],
  [{...warp,body:{...venus}}], [{...warp,body:{...venus,systemId:'other'}}],
  [warp, {scaleId:7}], [warp,{selectedSystemId:'other'}],
  [warp,{systemSpec:{id:'sol',planets:[{...venus}]}}], [warp,{systemSpec:{id:'other'}}],
  [warp,{systemSpec:{id:'sol',procedural:true}}], [visualBody], [visualBody,{selectedPlanet:id}],
  [visualBody,{...launch,surfaceTarget:{...surfaceTarget,procedural:true}}],
  [visualBody,{...launch,surfaceTarget:{...surfaceTarget,id:'mars'}}],
  [visualBody,{...launch,surfaceTarget:{...surfaceTarget,systemId:'other'}}],
  [visualBody,{...launch,selectedPlanet:'earth'}],
  [SOLAR_BODIES.find(p => p.id === 'mars')], [SOLAR_BODIES.find(p => p.id === 'earth')],
];
for (const [target,prefs] of negative) {
  const stage = build(target, prefs);
  assert(!has(stage));
  assert(!stage.primary.userData.venusObservation && !stage.primary.material.uniforms?.uVenusChannel);
  assert(!stage.primary.userData.updateVenusClouds && !stage.primary.material.uniforms?.uFlow);
  stage.dispose();
}

const wrapper = { ...warp };
const rt = { state, camera, view:'solar', envTargetCache:new Map([['orbit',{texture:null}]]),
  renderer:{extensions:{has:()=>true},getRenderTarget:()=>null,setRenderTarget(){},compile(){return []}},
  discardOrbitPreview(){this.orbitPreview?.stage.dispose();this.orbitPreview=null;},
  createOrbitStage:proto.createOrbitStage };
for (const systemId of ['sol','other']) {
  wrapper.systemId = systemId;
  proto.prepareOrbitPreview.call(rt,wrapper);
  const first = rt.orbitPreview.stage;
  assert.equal(has(first),systemId==='sol');
  wrapper.systemId = systemId==='sol'?'other':'sol';
  const taken = proto.takeOrbitStage.call(rt,wrapper,0,0);
  assert.notEqual(first,taken);
  assert.equal(has(taken),systemId!=='sol');
  taken.dispose();
}
wrapper.systemId = 'sol';
proto.prepareOrbitPreview.call(rt,wrapper);
const prepared = rt.orbitPreview.stage;
wrapper.procedural = true;
proto.prepareOrbitPreview.call(rt,wrapper);
assert.notEqual(rt.orbitPreview.stage,prepared);
assert(!has(rt.orbitPreview.stage));
rt.discardOrbitPreview();
let count=0;
const transitions={camera,sceneRevision:0,renderer:{renderLists:{dispose(){}}},
  deferSystemEntry:()=>false,takeSystemPreview:()=>null,applyQualityUniforms(){},
  buildOrbit(){count++;this.testStage?.dispose();this.testStage=proto.createOrbitStage.call(this,this.state.orbitBody,0,0);}};
for (const [procedural,expected] of [[false,1],[false,1],[true,2],[false,3]]) {
  wrapper.procedural=procedural;
  proto.setState.call(transitions,{...state,view:'orbit',scaleId:9,orbitBody:wrapper});
  assert.equal(has(transitions.testStage),!procedural);
  assert.equal(count,expected);
}
transitions.testStage.dispose();
// The same real warp target used by the main catalog builds the normal
// scene. Exercise the production controls against it through a DOM boundary.
class Element {
  constructor(tag){this.tag=tag;this.ownerDocument=doc;this.children=[];this.style={};this.dataset={};this.handlers={};}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(name,value){(this.attributes??={})[name]=value;}
  addEventListener(name,fn){this.handlers[name]=fn;}
  select(value){this.value=value;this.handlers.change();}
}
const doc={createElement:tag=>new Element(tag)};
const parent=new Element('root');
let redraw=0;
const panel=bindVenusObservation(parent,{floating:true,redraw:()=>redraw++});
const actual=build(warp);
const chart={view:'solar',data:{}};
panel.sync(chart);
assert.equal(parent.children.length,0,'no controls in chart mode');
chart.view='orbit';chart.data.grandOrbit=actual;
panel.sync(chart);
const [block]=parent.children, [[select],status]=block.children.map(n=>n.children.length?n.children:n);
assert.equal(select.value,'0');
assert(status.hidden);
select.select('1');
assert.match(status.textContent,/模拟.*日侧紫外/);
select.select('2');
assert.match(status.textContent,/模拟.*夜侧近红外/);
assert.equal(actual.primary.userData.venusObservation.channel,2);
select.select('0');
assert(status.hidden);
select.select('2');
const earth=build(SOLAR_BODIES.find(b=>b.id==='earth'));
chart.data.grandOrbit=earth;
panel.sync(chart);
assert(block.hidden);
assert.equal(actual.primary.userData.venusObservation.channel,0,'departure clears instrument');
assert.equal(redraw,4);
actual.dispose();earth.dispose();

console.log(JSON.stringify({status:'PASS',solarPositives:positive.length,negativeScopes:negative.length,
  mutableWarmCache:true,mutableTakeCache:true,mutableHotCache:true,opaquePasses:1,limbFocus:true,dualCloudrates:true,reduceEffectsFreeze:true,cappedPhase:true,scopeModeReset:true}));
