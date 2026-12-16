import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { enableMimasOrbitGuide, mimasHerschel, mimasObservationBoundary } from '../src/scene/mimas-orbit-guide.js';
import { syncIceObservation } from '../src/ui/ice-observation.js';

const targets=buildIntraSystemWarpTargets(null,SOLAR_BODIES);
const target=targets.find(item=>item.id==='mimas');
const camera=new PerspectiveCamera(74,1.6,.22,28000);
const context={camera,state:{seed:'ATLAS-7'}};
const open=(entry=target,state={})=>AtlasScene.prototype.createOrbitStage.call(
  {...context,state:{...context.state,...state}},entry,0,0);
const actual=open();
const legacy=open(target,{procedural:true});
const {primary}=actual;
const {material,geometry}=primary;
const light=material.uniforms.uLight.value.clone();
const mode=material.uniforms.uIceMode;
const pose=primary.quaternion.clone();
const camPose=camera.quaternion.clone();
const version=material.version;
const original=legacy.primary.material.fragmentShader;
assert(primary.userData.mimasOrbitGuide);
assert.equal(enableMimasOrbitGuide(primary),primary,'idempotent resource ownership');
assert.equal(primary.material.uniforms.uIceMode,mode);
assert.equal(mode.value,0);
assert.equal(primary.rotation.x,-1.10);
assert.equal(primary.rotation.y,-.55);
assert.equal(primary.rotation.z,-.14);
assert.equal(primary.children.length,0,'no second shell');
assert(actual.group.getObjectByName('grand-orbit-parent:saturn'));
assert.equal(actual.group.children.length,legacy.group.children.length);
assert(primary.position.equals(legacy.primary.position));
assert(light.equals(legacy.primary.material.uniforms.uLight.value));
assert.deepEqual(geometry.attributes.position.array,legacy.primary.geometry.attributes.position.array);
assert.deepEqual(geometry.attributes.normal.array,legacy.primary.geometry.attributes.normal.array);
assert.deepEqual(geometry.index.array,legacy.primary.geometry.index.array);
assert.notEqual(material.fragmentShader,original);
assert.match(original,/height = base \* 0\.65 - bowl \* 0\.48/);
assert.match(material.fragmentShader,/peak = \.010\*toe \+ \.021\*pow/);
assert.match(material.fragmentShader,/atlasMimasImpacts\(p,px\)/);
assert.match(material.fragmentShader,/if \(uIceMode != 0\) color = iceObservation/);
assert.equal(mimasHerschel.meanRadiusKm,198.2);
assert(mimasHerschel.diameterKm>=130 && mimasHerschel.diameterKm<=139);
assert.match(mimasObservationBoundary,/卡西尼影像.*程序示意/);

const document={ createElement(){return {
  children:[],dataset:{},style:{setProperty(){}},attrs:{},ownerDocument:document,
  append(...nodes){for(const node of nodes){this.children.push(node);node.parent=this;}},
  addEventListener(ev,fn){this[ev]=fn;},setAttribute(k,v){this.attrs[k]=v;},
  remove(){this.parent.children=this.parent.children.filter(c=>c!==this);},
};}};
const app=document.createElement();
let redraws=0;
const sync=globe=>syncIceObservation(app,globe,()=>redraws++);
sync(primary);
const [panel]=app.children;
const [controls,note]=panel.children;
assert.equal(panel.dataset.iceObservation,'mimas');
assert.equal(note.textContent.includes('中央峰'),true);
assert.deepEqual(controls.children.map(n=>n.textContent),['日照','左照','右照','反照率']);
for(const step of [1,2,3,0,3]){
  controls.children[step].click();
  assert.equal(mode.value,step);
  assert.equal(controls.children[step].attrs['aria-pressed'],'true');
  assert.match(note.textContent,/卡西尼影像.*程序示意/);
  assert(camera.quaternion.equals(camPose));
  assert(primary.quaternion.equals(pose));
  assert(light.equals(material.uniforms.uLight.value));
  assert.equal(material.version,version,'mode change does not recompile');
}
sync(null);
assert.equal(mode.value,0);
assert.equal(app.children.length,0);
controls.children[3].click();
assert.equal(mode.value,0);
assert.equal(redraws,5);
const fallback=[legacy.primary];
const companionStage=open(targets.find(t=>t.id==='saturn'));
const companion=companionStage.group.getObjectByName('grand-orbit-companion-moon:mimas');
assert(companion);
fallback.push(companion);
const approach=AtlasScene.prototype.createApproachGlobe.call(context,{...target,visualBody:target.body});
fallback.push(approach);
for(const globe of fallback) {
  assert(!globe.userData.mimasOrbitGuide);
  assert.equal(globe.material.uniforms.uIceMode,undefined);
  assert.equal(globe.material.fragmentShader,original);
}
for(const [entry,state] of [
  [{...target,procedural:true}], [{...target,parentId:'jupiter'}], [{...target,systemId:'not-sol'}],
  [{...target,body:{...target.body,radius:.09}}], [target,{scaleId:7}],
  ...['rhea','dione','tethys','enceladus','titan'].map(id=>[targets.find(t=>t.id===id)]),
]) {
  const result=open(entry,state);
  assert(!result.primary.userData.mimasOrbitGuide);
  assert(!result.primary.material.fragmentShader.includes('mimasHerschelSurface'));
  result.dispose();
}
actual.dispose();
legacy.dispose();
companionStage.dispose();
approach.geometry.dispose();
approach.material.dispose();
console.log('PASS Mimas: distinctive direct orbital relief, camera/mesh/lighting defaults, legacy controls and mode reset.');
