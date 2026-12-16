import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { enableEarthObservation, isEarthObservationTarget } from '../src/scene/earth-orbit-guide.js';
import { syncEarthOrbitGuide } from '../src/ui/earth-orbit-guide.js';

const earth = SOLAR_BODIES.find(body=>body.id==='earth');
const camera = new PerspectiveCamera(74,1.6,.22,28000);
const target = { id:'earth', systemId:'sol', isMoon:false, body:earth };
const context = { camera, state:{ seed:'ATLAS-7', selectedPlanet:'earth' } };
const stage = (raw=target,state={}) => AtlasScene.prototype.createOrbitStage.call(
  { ...context, state:{ ...context.state,...state } }, raw, 0, 0);
assert(isEarthObservationTarget(target));
assert(isEarthObservationTarget(earth));
assert(isEarthObservationTarget({ ...target, body:{...earth} }));
assert(!isEarthObservationTarget({...earth}));
assert(!isEarthObservationTarget({...target,body:{...earth,radius:42}}));

const normal = stage();
const legacy = stage({...target,procedural:true});
const { primary } = normal;
const { material } = primary;
const { earthObservation: io } = primary.userData;
const clouds = primary.getObjectByName('grand-orbit-clouds');
const atmo = primary.getObjectByName('grand-orbit-atmosphere');
const station = normal.group.getObjectByName('grand-orbit-earth-observatory');
const oldStation = legacy.group.getObjectByName('grand-orbit-earth-observatory');
assert(io && station && clouds && atmo && station.parent===normal.group);
assert.equal(normal.wonderSpec.id,'earth-observatory');
assert.match(normal.wonderSpec.sourceTag,/科幻轨道站/);
assert.deepEqual(normal.wonderSpec,legacy.wonderSpec);
assert(normal.getWonderBeaconWorldPos().equals(legacy.getWonderBeaconWorldPos()));
assert.equal(io.mode.value,0);
assert.equal(material.uniforms.uEarthObservation,io.mode);
assert.equal(enableEarthObservation(primary,target),primary);
assert.equal(primary.userData.earthObservation,io);
assert.match(material.fragmentShader,/atlasEarthCloud = cloudCover/);
assert.match(material.fragmentShader,/if \(uEarthObservation != 0\) lit = atlasEarthLayer/);
assert(primary.position.equals(legacy.primary.position));
assert(primary.quaternion.equals(legacy.primary.quaternion));
assert(material.uniforms.uLight.value.equals(legacy.primary.material.uniforms.uLight.value));
assert.deepEqual(primary.geometry.attributes.position.array,legacy.primary.geometry.attributes.position.array);
assert.deepEqual(primary.geometry.index.array,legacy.primary.geometry.index.array);
assert.equal(primary.children.length,legacy.primary.children.length,'no extra sphere');
assert.equal(normal.group.children.length,legacy.group.children.length,'do not add scene objects');
assert.equal(station.children.length,oldStation.children.length);
assert(station.position.equals(oldStation.position) && station.quaternion.equals(oldStation.quaternion));

const document = { createElement() { return {
  children:[],dataset:{},attributes:{},style:{setProperty(){}},ownerDocument:document,
  setAttribute(k,v){this.attributes[k]=v;},addEventListener(k,fn){this[k]=fn;},
  append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this;}},
  remove(){this.parent.children=this.parent.children.filter(n=>n!==this);},
};}};
const app=document.createElement();
let frames=0;
const sync=globe=>syncEarthOrbitGuide(app,globe,()=>frames++);
const pos=primary.position.clone(), pose=primary.quaternion.clone(), light=material.uniforms.uLight.value.clone();
const fixedCamera=camera.quaternion.clone(), fixedStation=station.quaternion.clone();
const version=material.version;
sync(primary);
const [panel]=app.children;
const [row,status]=panel.children;
assert.equal(panel.dataset.earthObservation,'earth');
assert.deepEqual(row.children.map(b=>b.textContent),['原景','海陆','云场','大气边缘']);
assert(clouds.visible && atmo.visible);
for (const index of [1,2,3,0,3]) {
  row.children[index].click();
  assert.equal(io.mode.value,index);
  assert.equal(row.children[index].attributes['aria-pressed'],'true');
  assert.match(status.textContent,/参考 MODIS.*画面为模型.*科幻轨道站/);
  assert.equal(clouds.visible,index===0);
  assert.equal(atmo.visible,index===0 || index===3);
  assert(station.visible);
  assert(fixedStation.equals(station.quaternion));
  assert(fixedCamera.equals(camera.quaternion));
  assert(pose.equals(primary.quaternion) && pos.equals(primary.position));
  assert(light.equals(material.uniforms.uLight.value));
  assert.equal(material.version,version);
}
assert.equal(frames,5);
sync(null);
assert.equal(io.mode.value,0);
assert(clouds.visible && atmo.visible);
assert.equal(app.children.length,0);
row.children[3].click();
assert.equal(io.mode.value,0);
assert.equal(frames,5);
clouds.visible=false;
io.select(1);
io.select(0);
assert(!clouds.visible,'restore original nondefault visibility, not unconditional true');
clouds.visible=true;
assert(!io.select(-1) && !io.select(4) && !io.select(null));
normal.update(6,.016,new Vector3(0,0,0));
assert(!station.quaternion.equals(fixedStation),'native station rotation remains active');

const moon=earth.moons[0];
for (const [raw,state] of [
  [{...target,procedural:true}], [{...target,systemId:'synthetic'}], [{...target,isStar:true}],
  [{...target,isMoon:true}], [{...target,body:{...earth,procedural:true}}],
  [target,{scaleId:7}], [target,{systemSpec:{id:'not-sol'}}],
  [{id:'moon',body:moon,parentId:'earth',isMoon:true,systemId:'sol'}],
]) {
  const other=stage(raw,state);
  assert(!other.primary.userData.earthObservation);
  assert(!other.primary.material?.uniforms?.uEarthObservation);
  other.group.traverse(node=>assert(!node.userData.earthObservation));
  sync(other.primary);
  assert.equal(app.children.length,0);
  other.dispose();
}
const approach = AtlasScene.prototype.createApproachGlobe.call(context,{ ...target,visualBody:earth });
assert(!approach.userData.earthObservation);
assert(!approach.material.uniforms.uEarthObservation);
approach.geometry.dispose();approach.material.dispose();
normal.dispose();legacy.dispose();
console.log('PASS: direct Earth mode scope, globe/pose/solar invariants, untouched fictional station and restore.');
