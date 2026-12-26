import { POLE, surface, limit } from './model.mjs';
import { createArtisanWorldMaterial } from '../../scene/celestial-primitives.js';

export function createRelayMoon(THREE, radius) {
  // 真实水星/Remnant I 级千坑自阴影低饱和冷铁灰极地岩月（保留真实径向高程轮廓，零假液海污斑）
  const material = createArtisanWorldMaterial(THREE, {
    style: 'real-cratered-moon',
    seed: 0x44494345,
    darkColor: '#1e2126',
    midColor: '#686e76',
    highColor: '#bdc2c8',
    veinColor: '#5d6874',
    rimWarmColor: '#c0c4ca',
    rimCoolColor: '#6c7c8e',
    reliefWeight: 0.84,
    craterScale: 1.08,
    atmoOpacity: 0.0,
  });
  const geometry = new THREE.SphereGeometry(radius, 144, 96);
  const coords = geometry.attributes.position;
  for (let i = 0; i < coords.count; i += 1) {
    const x = coords.getX(i);
    const y = coords.getY(i);
    const z = coords.getZ(i);
    // A bounded visible relief displacement, not a change to the collision sphere.
    const height = limit(surface(x / radius, y / radius, z / radius).height, -0.022, 0.027);
    coords.setXYZ(i, x * (1 + height), y * (1 + height), z * (1 + height));
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'dice-i-relay-moon';
  mesh.userData.relayPolar = true;
  mesh.userData.nativeTrueFormGlobe = true;
  return mesh;
}
export function composeRelayMoon(THREE,stage,originX,originZ,aspect){
 const {primary,group}=stage, d=primary.position.distanceTo(new THREE.Vector3(originX,0,originZ));
 const shift=new THREE.Vector3(.10,-.09,-1).setLength(d);
 primary.position.set(originX+shift.x,shift.y,originZ+shift.z);
 primary.quaternion.setFromUnitVectors(new THREE.Vector3(...POLE),new THREE.Vector3(-.22,.18,.955).normalize());
 const companion=group.getObjectByName('grand-orbit-parent:dyson-ice-outpost'),frame=stage.frameParent;
 if(companion&&frame){
  companion.scale.setScalar(.37);
  const origin=new THREE.Vector3(originX,0,originZ);
  stage.frameParent=ratio=>{
   frame(ratio);
   const wide=THREE.MathUtils.smoothstep(ratio,.60,1.40),d=companion.position.distanceTo(origin);
   companion.position.x-=d*(.34+.33*wide);companion.position.y+=d*(.17+.06*wide);
  };
  stage.frameParent(aspect);
 }
}
