import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { AtlasScene } from '../src/scene.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { isSolarCoronagraphTarget } from '../src/scene/solar-coronagraph.js';
import { syncSolarCoronagraph, solarCoronagraphSource } from '../src/ui/solar-coronagraph.js';

const targets = buildIntraSystemWarpTargets(null,SOLAR_BODIES);
const sol = targets.find(t=>t.id==='sol-star');
const make = (raw=sol,state={})=>AtlasScene.prototype.createOrbitStage.call({
  state:{seed:'ATLAS-7',...state},camera:{aspect:1.6},
},raw,0,0);
assert(isSolarCoronagraphTarget(sol));
const stage=make(), core=stage.primary, model=core.userData.solarCoronagraph;
assert(model && model.mode===0);
assert(core.material.depthWrite && !core.material.transparent);
assert.equal(core.geometry.parameters.radius,stage.scale.radius);
assert(core.material.uniforms.uSolarOccult);
assert.match(core.material.fragmentShader,/uSolarOccult == 1\) \{ gl_FragColor = vec4\(0\.0,0\.0,0\.0,1\.0\)/);
const decor=core.getObjectByName('solar-corona-streamers');
assert(decor.visible);
for(const id of ['ProminenceLoops','ChromosphereRim','SolarWindFilaments']) {
  const material=core.getObjectByName(id).material;
  assert.equal(material.uniforms.uSolarOccult,core.material.uniforms.uSolarOccult);
  assert.match(material.fragmentShader,/solarDiscBlocksRay\(\)\) discard/);
}
const photoClock=core.material.uniforms.uTime.value;
stage.update(7.5,.016,new Vector3());
assert.notEqual(core.material.uniforms.uTime.value,photoClock);
assert.equal(model.setMode(1),true);
assert.equal(core.material.uniforms.uSolarOccult.value,1);
assert(!decor.visible);
const camera=new PerspectiveCamera(50,1.6,.2,56000);
camera.position.set(145,120,35);camera.lookAt(core.position);camera.updateMatrixWorld();
stage.group.updateMatrixWorld(true);
const loops=core.getObjectByName('ProminenceLoops');
loops.onBeforeRender(null,null,camera);
const s=loops.material.uniforms.uSolarOccultSphere.value;
const center=core.getWorldPosition(new Vector3()).applyMatrix4(camera.matrixWorldInverse);
assert(new Vector3(s.x,s.y,s.z).distanceTo(center)<1e-6);
assert.equal(s.w,stage.scale.radius);
stage.group.scale.setScalar(1.25);
stage.group.updateMatrixWorld(true);
loops.onBeforeRender(null,null,camera);
assert.equal(s.w,stage.scale.radius*1.25);
assert.equal(model.setMode(100),false);
assert.equal(model.setMode(0),true);
assert(decor.visible);

class Node {
  constructor(tag){this.tag=tag;this.children=[];this.attr={};this.handler={};this.dataset={};this.style={setProperty(){}};}
  append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this;}}
  remove(){this.parent.children=this.parent.children.filter(c=>c!==this);}
  setAttribute(k,v){this.attr[k]=v;}
  addEventListener(k,fn){this.handler[k]=fn;}
  click(){this.handler.click?.();}
}
const app=new Node('div');app.ownerDocument={createElement:tag=>new Node(tag)};
let redraws=0;
const sync=body=>syncSolarCoronagraph(app,body,()=>redraws++);
sync(core);
const [panel]=app.children,[row,note,source]=panel.children,[visible,mask]=row.children;
assert.equal(panel.dataset.solarCoronagraph,'sol-star');
assert.equal(source.href,solarCoronagraphSource);
assert.match(note.textContent,/模型示意/);
assert.equal(visible.attr['aria-pressed'],'true');
mask.click();
assert(!decor.visible);
assert.equal(mask.attr['aria-pressed'],'true');
assert.match(note.textContent,/不是 SOHO 实拍/);
sync(core);
assert.equal(app.children[0],panel);
sync(null);
assert(decor.visible);
assert.equal(model.mode,0);
mask.click();
assert.equal(model.mode,0);
assert.equal(redraws,1);
assert.equal(app.children.length,0);
for (const [raw,state] of [
  [{...sol,procedural:true},{}],[{...sol,systemId:'fiction'},{}],
  [{...sol,isStar:false},{}],[{...sol,body:{...sol.body,phenomenon:'black-hole'}},{}],
  [sol,{scaleId:7}],[sol,{systemSpec:{id:'unrelated'}}],
  [targets.find(t=>t.id==='earth'),{}],
]) {
  assert(!isSolarCoronagraphTarget(raw,state));
  const other=make(raw,state);
  assert(!other.primary.userData.solarCoronagraph);
  sync(other.primary);
  assert.equal(app.children.length,0);
  other.dispose();
}
stage.dispose();
console.log('PASS solar coronagraph: scoped Sun, projected mask, intact core depth and clock, mode UI, reset and controls');
