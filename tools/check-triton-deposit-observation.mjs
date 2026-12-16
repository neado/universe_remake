import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { makeNaturalTritonGlobe } from '../src/scene/triton-natural-stage.js';
import { enableTritonDepositObservation } from '../src/scene/triton-deposit-observation.js';
import { syncTritonDepositObservation,tritonDepositSource } from '../src/ui/triton-deposit-observation.js';

const targets = buildIntraSystemWarpTargets(null,SOLAR_BODIES);
const triton = targets.find(t=>t.id==='triton');
assert(triton);
const open = (body,state={}) => AtlasScene.prototype.createOrbitStage.call(
  {state:{seed:'ATLAS-7',...state},camera:{aspect:1.65}},body,0,0);
const stage = open(triton), primary = stage.primary;
assert(primary.userData.naturalTritonTerrain);
const mode = primary.material.uniforms.uTritonDepositMode;
assert(mode,'the actual route enables the control');
assert.equal(mode.value,0);
assert(!primary.material.uniforms.uTime);
assert(primary.material.depthWrite && !primary.material.transparent);
assert.equal(primary.children.length,0,'no jet, marker, halo or draw calls are added');
assert.match(primary.material.fragmentShader,/if \(uTritonDepositMode == 1\)/);
assert.match(primary.material.fragmentShader,/smoothstep\(\.023,\.52,stains\)/);
assert.match(primary.material.fragmentShader,/\.072\+\.928\*smoothstep\(-\.041,\.35,solar\)/);
enableTritonDepositObservation(primary);
assert.equal(primary.material.uniforms.uTritonDepositMode,mode,'attach once');

// V2's real mask must be computed first. A similarly named surface without
// the authored deposits must not acquire controls or a shader referencing them.
const shader=primary.material.fragmentShader;
assert.match(shader,/stains\*=smoothstep\(0\.,\.24,capDetail\)[^;]+;[\s\S]*if \(uTritonDepositMode == 1\)/);
const unmarked=makeNaturalTritonGlobe(stage.scale.radius);
unmarked.name=primary.name;
unmarked.material.fragmentShader=unmarked.material.fragmentShader.replaceAll('stains=max(stains,deposition(', 'stains=max(stains,other(');
enableTritonDepositObservation(unmarked);
assert(!unmarked.material.uniforms.uTritonDepositMode);
assert(!unmarked.userData.tritonDepositView);
unmarked.geometry.dispose();
unmarked.material.dispose();

class Node {
  constructor(){this.children=[];this.attr={};this.listeners={};this.style={setProperty(){}};this.dataset={};}
  append(...kids){for(const kid of kids){this.children.push(kid);kid.parent=this;}}
  remove(){this.parent.children=this.parent.children.filter(k=>k!==this);}
  setAttribute(k,v){this.attr[k]=v;}
  addEventListener(event,fn){this.listeners[event]=fn;}
  click(){this.listeners.click?.();}
}
const app = new Node();
app.ownerDocument = { createElement:()=>new Node() };
let redraws=0;
const sync=mesh=>syncTritonDepositObservation(app,mesh,()=>redraws++);
sync(primary);
const panel=app.children[0],[row,note,source]=panel.children,[day,deposit,south]=row.children;
assert.equal(panel.dataset.tritonDepositObservation,'triton');
assert.equal(source.href,tritonDepositSource);
assert.equal(day.attr['aria-pressed'],'true');
assert.match(note.textContent,/位置和颜色均为模型示意/);
deposit.click();
assert.equal(mode.value,1);
assert.equal(deposit.attr['aria-pressed'],'true');
assert.match(note.textContent,/不是实测位置、风向图或实时喷发/);
sync(primary);
assert.equal(app.children[0],panel);
sync(null);
assert.equal(app.children.length,0);
assert.equal(mode.value,0);
assert.equal(redraws,1);
deposit.click();
assert.equal(mode.value,0);

sync(primary);
const [viewRow,viewNote]=app.children[0].children;
const [normal,stains,polar]=viewRow.children;
const ordinary=primary.rotation.clone(), camera = new PerspectiveCamera(74,1000/720,.22,28000);
camera.lookAt(0,-.06,-1); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
const eye=camera.matrixWorld.clone();
stage.group.updateMatrixWorld(true);
const landmark=new Vector3(-.58,-.55,.60).normalize().multiplyScalar(stage.scale.radius);
const before=primary.localToWorld(landmark.clone()).project(camera);
polar.click();
assert.equal(mode.value,1);
assert.equal(polar.attr['aria-pressed'],'true');
assert.match(viewNote.textContent,/临时转动模型，不改航线/);
primary.onBeforeRender(null,null,camera);
const after=primary.localToWorld(landmark.clone()).project(camera);
assert(Math.abs(after.x)<=.17 && after.y>=-.74 && after.y<=.35,after);
assert(before.distanceTo(after)>.5);
assert(camera.matrixWorld.equals(eye),'model-only positioning does not move or animate the camera');
normal.click();
assert.equal(mode.value,0);
assert(primary.userData.tritonDepositView.active);
stains.click();
assert.equal(mode.value,1);
polar.click();
assert.equal(mode.value,0);
assert(primary.rotation.equals(ordinary));
polar.click();
sync(null);
assert(!primary.userData.tritonDepositView.active);
assert(primary.rotation.equals(ordinary));
assert.equal(mode.value,0);

for(const [b,s] of [[{...triton,procedural:true},{}],[{...triton,parentId:'saturn'},{}],
    [triton,{systemSpec:{id:'custom',procedural:true}}],[triton,{scaleId:7}],
    ...['neptune','nereid','proteus'].map(id=>[targets.find(t=>t.id===id),{}])]){
  const other=open(b,s);
  assert(!other.primary.material.uniforms?.uTritonDepositMode);
  const companion=other.group.getObjectByName('grand-orbit-companion-moon:triton');
  if(companion)assert(!companion.material.uniforms?.uTritonDepositMode);
  sync(other.primary);
  assert.equal(app.children.length,0);
  other.dispose();
}
stage.dispose();
console.log('PASS Triton: native scope, static mask independent from terrain, primary NASA source, model boundary, reset, and siblings unchanged');
