import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { ioDirection, IO_PELE, IO_PILLAN } from '../src/scene/io-natural-surface.js';
import { syncIceObservation } from '../src/ui/ice-observation.js';

const jupiter = SOLAR_BODIES.find(p => p.id === 'jupiter');
const camera = new PerspectiveCamera(74, 1.5, .22, 28000);
camera.rotation.x = -.06;
camera.updateMatrixWorld(true);
const context = { camera, state: { seed: 'ATLAS-7', selectedPlanet: 'jupiter' } };
const open = (raw, state = {}) => AtlasScene.prototype.createOrbitStage.call(
  { ...context, state: { ...context.state, ...state } }, raw, 0, 0);
const createTarget = id => ({ id, body: jupiter.moons.find(m => m.id === id), parentId: 'jupiter', isMoon: true, systemId: 'sol' });
const document = {
  createElement() {
    return {
      children: [], dataset: {}, style: { setProperty() {} }, ownerDocument: document,
      setAttribute(k,v) { this[k]=v; }, addEventListener(ev,fn) { this[ev]=fn; },
      append(...items) { for (const item of items) { this.children.push(item); item.parent=this; } },
      remove() { this.parent.children=this.parent.children.filter(item=>item!==this); },
    };
  },
};
const app = document.createElement();
const io = open(createTarget('io')), europa = open(createTarget('europa'));
for (const [id,stage,channelCount] of [['io',io,5],['europa',europa,4]]) {
  const globe = stage.primary;
  const material = globe.material;
  const { uLight, uIceMode } = material.uniforms;
  assert.equal(globe.userData.innerGalileanGuide,id);
  assert.equal(uIceMode.value,0);
  assert.match(material.fragmentShader,/else if \(uIceMode != 0\) color = iceObservation|if \(uIceMode != 0\) color = iceObservation/);
  const pose=globe.quaternion.clone(), sun=uLight.value.clone(), initialVersion=material.version;
  syncIceObservation(app,globe);
  const [panel]=app.children;
  const [row,note]=panel.children;
  assert.equal(panel.dataset.iceObservation,id);
  assert.equal(row.children.length,channelCount);
  row.children[1].click();
  assert(quaternionStill());
  row.children[3].click();
  assert.equal(uIceMode.value,3);
  assert(quaternionStill());
  if (id==='io') {
    const plume=globe.getObjectByName('io-pele-ballistic-canopy');
    assert(plume && plume.visible,'existing day plume must remain');
    assert.equal(plume.material.uniforms.uLight,uLight);
    row.children[4].click();
    assert.equal(uIceMode.value,4);
    assert(!quaternionStill());
    assert(!plume.visible);
    assert.match(note.textContent,/热源示意.*Pele.*Pillan.*不是实测/);
    stage.group.updateMatrixWorld(true);
    for (const landmark of [IO_PELE,IO_PILLAN]) {
      const local = new Vector3(...ioDirection(landmark));
      const world = globe.localToWorld(local.clone().multiplyScalar(stage.scale.radius));
      const facing = local.applyQuaternion(globe.quaternion).dot(world.clone().negate().normalize());
      assert(facing>.40,'guided vent must not be behind the horizon');
      assert(world.project(camera).toArray().every(v=>Math.abs(v)<1),'guided vent must be in frame');
    }
    row.children[0].click();
    assert(quaternionStill() && plume.visible);
    row.children[4].click();
    syncIceObservation(app,europa.primary);
    assert(quaternionStill() && plume.visible,'restore even when exiting directly to another object');
    assert.equal(uIceMode.value,0);
    row.children[4].click();
    assert(quaternionStill(),'stale button must not reorient a departed globe');
  } else {
    assert.match(material.fragmentShader,/europaSurface\(p, iceColor, h0\)/);
    assert(!material.fragmentShader.includes('ioThermalGuide'));
  }
  assert(uLight.value.equals(sun),'analysis cannot steer the sun');
  assert.equal(material.version,initialVersion,'never relink on view changes');
  syncIceObservation(app,null);
  assert.equal(uIceMode.value,0);
  assert.equal(app.children.length,0);
  function quaternionStill(){ return globe.quaternion.equals(pose); }
}
for (const id of ['io','europa']) {
  const raw=createTarget(id);
  for (const [target,state] of [
    [{...raw,procedural:true}], [{...raw,systemId:'alien'}], [{...raw,parentId:'saturn'}],
    [{...raw,isMoon:false}], [raw,{scaleId:7}],
  ]) {
    const other=open(target,state);
    assert.equal(other.primary.userData.innerGalileanGuide,undefined);
    other.dispose();
  }
  const approach=AtlasScene.prototype.createApproachGlobe.call(context,{...raw,visualBody:raw.body});
  assert.equal(approach.userData.innerGalileanGuide,undefined);
  approach.geometry.dispose();
  approach.material.dispose();
}
const parent=open({ id:'jupiter',body:jupiter,systemId:'sol' });
parent.group.traverse(object=>assert.equal(object.userData.innerGalileanGuide,undefined));
parent.dispose();
io.dispose();europa.dispose();
console.log('PASS: inner Galilean controls, marker visibility, non-Sol scope, and pose/light/input restoration.');
