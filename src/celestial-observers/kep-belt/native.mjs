import * as T from 'three';
import { ID, SYSTEM, ROUTE, ANCHOR, YAW, matches, makeFamily, sampleTrack } from './model.mjs';

import {fractureMesh,silicateMaterial} from './fracture.mjs';

const vector = a => new T.Vector3(...a);
function instanceField(items, geometry, material, name) {
  const mesh = new T.InstancedMesh(geometry,material,items.length), dummy=new T.Object3D(), color=new T.Color();
  mesh.name=name;
  for(let i=0;i<items.length;i++){
    const {p,s,a,mineral}=items[i];dummy.position.fromArray(p);dummy.scale.fromArray(s);
    dummy.rotation.set(...a);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    const chroma=mineral<.25?0xbcc9d5:mineral<.58?0xffefcf:mineral<.80?0xb7aaa4:0xedddcd;
    mesh.setColorAt(i,color.setHex(chroma));
  }
  mesh.instanceMatrix.needsUpdate=true; if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  mesh.computeBoundingBox();mesh.computeBoundingSphere(); return mesh;
}

// A passive view may run before the HUD controller mounts: the rail depends
// only on target identity and its existing rotating group, never on HUD state.
export function flightPose(spec,u,ctx) {
  if(!matches(ctx?.systemId,spec?.id)||!spec.isAsteroidBelt||!ctx.THREE)return null;
  const body=ctx.wonders?.find(w=>w.id===ID)?.mesh;
  if(!body?.userData?.rockInst?.isInstancedMesh)return null;
  const track=sampleTrack(u,ctx.aspect), q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),YAW);
  body.updateWorldMatrix(true,false);
  const world=a=>body.localToWorld(vector(a).applyQuaternion(q).add(vector(ANCHOR)));
  const camWorld=world(track.eye), lookWorld=world(track.look), fwdWorld=lookWorld.clone().sub(camWorld).normalize();
  const camUpWorld=new T.Vector3(0,1,0).transformDirection(body.matrixWorld);
  // Ship is lower than the optical axis, and safely in front of the camera.
  const right=fwdWorld.clone().cross(camUpWorld).normalize();
  const shipWorld=camWorld.clone().addScaledVector(fwdWorld,19).addScaledVector(camUpWorld,-5.3).addScaledVector(right,1.15);
  return {shipWorld,camWorld,lookWorld,fwdWorld,camUpWorld,
    fov:track.fov,bank:0,thrustBoost:.4,kepCollisionFamily:true};
}

const owners = new WeakMap();
// Scene lifetime, not panel lifetime. Free-flight takeover must not erase the landmark.
export function attachFamily(systemId,spec,body) {
  if(!matches(systemId,spec?.id)||!spec.isAsteroidBelt||!body?.isObject3D||!body.userData.rockInst?.isInstancedMesh||owners.has(body))return null;
  const root=new T.Group(), family=makeFamily();
  root.name='kep-belt:collision-family';root.position.fromArray(ANCHOR);root.rotation.y=YAW;
  const geometries=[fractureMesh(0),fractureMesh(1),fractureMesh(2)];
  const {material:mat,texture}=silicateMaterial();
  const fragment=(label,geo,p,s,a)=>{const m=new T.Mesh(geo,mat);m.name=label;m.position.fromArray(p);
    m.scale.fromArray(s);m.rotation.set(...a);root.add(m);return m;};
  // The split nose and offset companion leave a real lens-shaped void with a lit broken rim.
  fragment('kep:parent-keel',geometries[0],[-22,6,0],[17.4,11.2,8.6],[-.08,.035,-.16]);
  fragment('kep:spalled-cap',geometries[1],[-18,-7.3,-1.5],[7.8,3.4,4.3],[-.37,.48,.31]);
  const tracer=instanceField(family.tracers,geometries[2],mat,'kep:permanent-wake');
  const coarse=instanceField(family.coarse,geometries[1],mat,'kep:resolved-blocks');
  const fine=instanceField(family.fine,geometries[2],mat,'kep:resolved-fines');
  root.add(tracer,coarse,fine);body.add(root);
  let mode=0, disposed=false;
  const set=n=>{if(disposed)return;mode=n===1?1:0;coarse.visible=mode===0;fine.visible=mode===1;};
  set(0);
  const owner={toggle(){set(1-mode);},setMode:set,resetDefault(){set(0);},update(){},
    getReadout(){const layer=mode?fine:coarse;
      return {mode,label:'破裂扇 · '+(mode?'细屑粒级':'粗块粒级')+' · 可见样本 '+layer.count+
        '（虚构分布）', selectedFragments:layer.visible?layer.count:0,
        tracers:tracer.count,primaryFragments:2, canonicalRocks:body.userData.rockInst.count};},
    dispose(){if(disposed)return;disposed=true;owners.delete(body);root.removeFromParent();for(const m of [tracer,coarse,fine])m.dispose();
      for(const g of geometries)g.dispose();mat.dispose();texture.dispose();}};
  owners.set(body,owner);return owner;
}

export function createNativeEffect({body,id,systemId,route}={}) {
  if(!matches(systemId,id,route)||route!==ROUTE)return null;
  const field=owners.get(body);if(!field)return null;
  field.resetDefault();
  return {toggle:field.toggle,setMode:field.setMode,resetDefault:field.resetDefault,
    update:field.update,getReadout:field.getReadout,dispose:field.resetDefault};
}
