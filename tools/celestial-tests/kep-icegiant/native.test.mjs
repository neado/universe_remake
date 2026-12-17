import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {createNativeEffect,study} from '../../../src/celestial-observers/kep-icegiant/native.mjs';
import {drawHeldArcFrame} from '../../../src/celestial-observers/kep-icegiant/hold.mjs';
function make(){
  const body=new T.Group(), globe=new T.Mesh(new T.SphereGeometry(28),new T.MeshBasicMaterial()), ring=new T.Mesh(new T.RingGeometry(1.32*28,2.42*28),new T.MeshBasicMaterial());
  body.add(globe,ring);ring.rotation.x=.72;body.userData.planetBody=globe;body.userData.sunDir=new T.Vector3(.9,.1,-.24).normalize();
  return {body,id:'kep-icegiant',route:study.route,systemId:study.system,radius:28,ring,globe};
}
test('physical meshes follow the stock ring and depth-test against the real planet, without replacing stock materials',()=>{
  const s=make(), base=s.ring.material, planet=s.globe.material, e=createNativeEffect(s);assert(e);
  assert.equal(s.ring.children.length,2);const [inner,outer]=s.ring.children;
  assert(inner.geometry.parameters.outerRadius<s.ring.geometry.parameters.innerRadius);
  assert(outer.geometry.parameters.innerRadius>s.ring.geometry.parameters.outerRadius);
  const mat=inner.material;assert(mat===outer.material&&mat.depthTest&&!mat.depthWrite&&mat.transparent);
  assert.equal(s.ring.material,base);assert.equal(s.globe.material,planet);
  const start=e.getReadout(), end=e.toggle();assert(end.normalTransmissionReference<start.normalTransmissionReference);
  assert.equal(mat.uniforms.tau.value,end.normalOpticalDepth);assert.deepEqual(start.ringWorld,end.ringWorld);
  assert.equal(e.setMode(2),null);assert.equal(e.setMode(.5),null);
  assert.equal(createNativeEffect(s),null);e.dispose();e.dispose();assert.equal(s.ring.children.length,0);
  assert.equal(e.getReadout(),null);assert.equal(e.setMode(0),null);
  const reopened=createNativeEffect(s);assert.deepEqual(reopened.getReadout(),start);reopened.dispose();
});
test('reject other identities, routes, broken or absent ring/planet',()=>{
  const s=make();for(const diff of [{id:'kep-gas'},{systemId:'cygnus-binary'},{route:'atlas-orbit:kep-icegiant'},{radius:NaN}])assert.equal(createNativeEffect({...s,...diff}),null);
  s.ring.removeFromParent();assert.equal(createNativeEffect(s),null);
});
test('same-route hold alone redraws unchanged live scene; changed phase, neighbor and released dive get normal engine frames',()=>{
  const dive={u:.32,active:true,paused:true,bodyId:'kep-icegiant',systemId:study.system};
  const s={nativeObservationHold:{dive},wonderDive:dive,currentSystemId:study.system,warpState:'idle',
    clock:{elapsedTime:4,getDelta(){this.elapsedTime+=.4;return .4;}},renders:0,renderSnapshotFrame(){this.renders++;return true;}};
  assert.equal(drawHeldArcFrame(s),false);assert.equal(drawHeldArcFrame(s),true);assert.equal(s.clock.elapsedTime,4);
  dive.u=.59;assert.equal(drawHeldArcFrame(s),false);assert.equal(drawHeldArcFrame(s),true);assert.equal(s.renders,2);
  dive.bodyId='kep-gas';assert.equal(drawHeldArcFrame(s),false);dive.bodyId='kep-icegiant';dive.active=false;assert.equal(drawHeldArcFrame(s),false);
});
