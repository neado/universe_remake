import * as T from 'three';
import { ID, SYSTEM, ROUTE, ANCHOR, YAW, matches, makeFamily, sampleTrack } from './model.mjs';

const vector = a => new T.Vector3(...a);
const shapeKeys = [
  [0, .77], [.74, .66], [1.04, .16], [.89, -.57],
  [.19, -.87], [-.62, -.75], [-.99, -.20], [-.81, .43],
];
// Facet colours are surface reflectances, not bloom sprites. End faces are
// relatively fresh rock; the long exterior faces carry two old mineral strata.
const tones = [0x56545b,0x696772,0x797581,0x68646c,0x62646b,0x807780];
const fresh = [0xc6ac8d,0xdfc7ac,0xa18e7d,0xd9baa2];
function shard(variant=0) {
  const positions=[], colours=[];
  const ends=[-1,-.66,.23,.85], radii=[.71,.92,1,.83], rings=[];
  for(let k=0;k<4;k++) {
    const ring=[];
    for(let j=0;j<8;j++) {
      const [y,z]=shapeKeys[j], n=Math.sin((j+1)*5.171+variant*1.32+k*.35);
      const r=radii[k]*(1+.09*n);
      ring.push([ends[k]+.13*y+.06*n, r*y+.065*Math.sin(k*2.4+variant), r*z+.09*(k-1.5)]);
    }
    rings.push(ring);
  }
  const tri=(a,b,c,hex)=>{const color=new T.Color(hex);
    positions.push(...a,...b,...c); for(let i=0;i<3;i++) colours.push(color.r,color.g,color.b);};
  // Wind outward. The polygon is clockwise when seen along the x axis.
  for(let k=0;k<3;k++) for(let j=0;j<8;j++){
    const next=(j+1)%8, a=rings[k][j], b=rings[k][next], c=rings[k+1][j], d=rings[k+1][next];
    const tint=k===1 && (j===2||j===3) ? 0xa99a8a : tones[(j+k+variant)%tones.length];
    tri(a,c,b,tint);tri(b,c,d,tint);
  }
  for(let j=0;j<8;j++){const n=(j+1)%8;
    tri([-1.10,.06,-.05],rings[0][j],rings[0][n],tones[(j+variant)%tones.length]);
    tri([1.02,.03,.09],rings[3][n],rings[3][j],fresh[(j+variant)%fresh.length]);}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function instanceField(items, geometry, material, name) {
  const mesh = new T.InstancedMesh(geometry,material,items.length), dummy=new T.Object3D(), color=new T.Color();
  mesh.name=name;
  for(let i=0;i<items.length;i++){
    const {p,s,a,mineral}=items[i];dummy.position.fromArray(p);dummy.scale.fromArray(s);
    dummy.rotation.set(...a);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    const chroma=mineral<.3?0xc6d6de:mineral<.7?0xf0e6cb:0xb5a087;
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
  const shipWorld=camWorld.clone().addScaledVector(fwdWorld,11).addScaledVector(camUpWorld,-2.6);
  return {shipWorld,camWorld,lookWorld,fwdWorld,camUpWorld,
    fov:track.fov,bank:0,thrustBoost:.4,kepCollisionFamily:true};
}

const owners = new WeakMap();
// Scene lifetime, not panel lifetime. Free-flight takeover must not erase the landmark.
export function attachFamily(systemId,spec,body) {
  if(!matches(systemId,spec?.id)||!spec.isAsteroidBelt||!body?.isObject3D||!body.userData.rockInst?.isInstancedMesh||owners.has(body))return null;
  const root=new T.Group(), family=makeFamily();
  root.name='kep-belt:collision-family';root.position.fromArray(ANCHOR);root.rotation.y=YAW;
  const geometries=[shard(0),shard(1),shard(2)];
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:.12,flatShading:true});
  const fragment=(label,geo,p,s,a)=>{const m=new T.Mesh(geo,mat);m.name=label;m.position.fromArray(p);
    m.scale.fromArray(s);m.rotation.set(...a);root.add(m);return m;};
  // The split nose and offset companion leave a real lens-shaped void with a lit broken rim.
  fragment('kep:parent-keel',geometries[0],[-26,4,0],[14.8,7.1,7.4],[.13,-.25,.14]);
  fragment('kep:spalled-cap',geometries[1],[-16,-6,-1.8],[7.7,3.75,5.8],[-.21,.28,-.32]);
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
      for(const g of geometries)g.dispose();mat.dispose();}};
  owners.set(body,owner);return owner;
}

export function createNativeEffect({body,id,systemId,route}={}) {
  if(!matches(systemId,id,route)||route!==ROUTE)return null;
  const field=owners.get(body);if(!field)return null;
  field.resetDefault();
  return {toggle:field.toggle,setMode:field.setMode,resetDefault:field.resetDefault,
    update:field.update,getReadout:field.getReadout,dispose:field.resetDefault};
}
