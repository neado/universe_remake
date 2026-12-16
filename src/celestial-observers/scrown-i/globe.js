import * as THREE from 'three';
import {ID,HOST,VIEWS} from './model.js';
import {SANCTUM_TERRAIN,SANCTUM_LIGHTING} from './terrain.js';

const declarations=`
uniform float uAfter;
uniform vec3 uLight;
varying vec3 sLocal,sEye,sSun;
`;
const vertexShader=`${declarations}${SANCTUM_TERRAIN}
void main() {
  sLocal=normalize(position);
  mat3 basis=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
  vec4 w=modelMatrix*vec4(position*(1.+.77*scRelief(sLocal,uAfter)),1.);
  vec3 eye=cameraPosition-w.xyz;
  sEye=vec3(dot(eye,basis[0]),dot(eye,basis[1]),dot(eye,basis[2]));
  sSun=vec3(dot(uLight,basis[0]),dot(uLight,basis[1]),dot(uLight,basis[2]));
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const fragmentShader=`${declarations}${SANCTUM_TERRAIN}${SANCTUM_LIGHTING}
uniform float uRays;
void main() {
  vec3 r=scShade(normalize(sLocal),normalize(sSun),normalize(sEye),uAfter,uRays);
  gl_FragColor=vec4(r,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function createSanctumIGlobe(radius){
  if(!(radius>0)||!Number.isFinite(radius))throw new RangeError('Sanctum I radius');
  const geometry=new THREE.SphereGeometry(radius,172,108);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius=radius*1.085;
  const uniforms={uLight:{value:new THREE.Vector3(-.68,.48,.55).normalize()},uAfter:{value:1},uRays:{value:1}};
  const globe=new THREE.Mesh(geometry,new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms}));
  globe.userData.sanctumI=ID;
  return globe;
}
export function frameSanctumI(stage,{originX=0,originZ=0,aspect=1.6}={}){
  const globe=stage?.primary,R=stage?.scale?.radius;
  if(globe?.userData.sanctumI!==ID||!(R>0))return false;
  const parent=stage.group.getObjectByName('grand-orbit-parent:'+HOST);
  if(!parent)return false;
  stage.sanctumI={key:'home',lens:'wide',pose:new THREE.Euler(.065,.12,.16),light:globe.material.uniforms.uLight.value.clone()};
  globe.position.set(originX-.16*R,-.07*R,originZ-2.48*R);
  globe.rotation.copy(stage.sanctumI.pose);
  // Only the focus moon is de-rotated for registration between layer controls.
  const update=stage.update;
  stage.update=(time,dt,ship,reduce)=>{
    const longitude=globe.rotation.y;
    update(time,dt,ship,reduce);
    globe.rotation.y=longitude;
  };
  const range=parent.position.distanceTo(new THREE.Vector3(originX,0,originZ));
  parent.scale.multiplyScalar(.48);
  stage.frameParent=ratio=>{
    const w=THREE.MathUtils.smoothstep(ratio,.53,1.63);
    const az=.22+.41*w, altitude=.21+.06*w;
    const ground=range*Math.cos(altitude);
    parent.position.set(originX+Math.sin(az)*ground,Math.sin(altitude)*range,originZ-Math.cos(az)*ground);
  };
  stage.frameParent(aspect);
  return true;
}
export function setSanctumIView(stage,id='home') {
  const s=stage?.sanctumI,v=VIEWS[id],globe=stage?.primary;
  if(!s||!v||globe?.userData.sanctumI!==ID)return false;
  s.key=id;s.lens=v.lens;
  globe.rotation.copy(s.pose);globe.rotation.y+=v.yaw;globe.rotation.x+=v.pitch;
  const u=globe.material.uniforms;
  u.uAfter.value=v.event;
  u.uRays.value=v.rays;
  if(v.lamp===1)u.uLight.value.set(-.86,.235,.26).normalize();
  else if(v.lamp===2)u.uLight.value.set(.48,.72,-.39).normalize();
  else u.uLight.value.copy(s.light);
  return true;
}
export function sanctumIFov(stage,first,aspect) {
  if(!stage?.sanctumI)return null;
  if(stage.sanctumI.lens==='detail')return aspect<.72?68:(first?43:37);
  return aspect<.72?84:(first?67:55);
}
