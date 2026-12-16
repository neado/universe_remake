import * as THREE from 'three';
import { ID, PARENT, HELIOS_M2_PRESETS } from './model.js';
import { HELIOS_M2_TERRAIN } from './terrain.js';

const geo=HELIOS_M2_TERRAIN.split('vec3 hmShade(')[0];
const vectors=`
uniform vec3 uLight;
varying vec3 hmLocal,hmLight,hmEye;
`;
const vs=`${vectors}${geo}
void main(){
  hmLocal=normalize(position);
  mat3 M=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
  vec4 w=modelMatrix*vec4(position*(1.+hmRelief(hmLocal)*.74),1.);
  vec3 eye=cameraPosition-w.xyz;
  hmEye=vec3(dot(eye,M[0]),dot(eye,M[1]),dot(eye,M[2]));
  hmLight=vec3(dot(uLight,M[0]),dot(uLight,M[1]),dot(uLight,M[2]));
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const fs=`${vectors}
uniform int uM2Mode;
${HELIOS_M2_TERRAIN}
void main(){
  vec3 c=hmShade(normalize(hmLocal),normalize(hmLight),normalize(hmEye),uM2Mode);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function createHeliosM2Globe(radius) {
  if (!Number.isFinite(radius)||radius<=0) throw new RangeError('Helios M2 radius');
  const geometry=new THREE.SphereGeometry(radius,152,100);
  geometry.computeBoundingSphere(); geometry.boundingSphere.radius=radius*1.052;
  const material=new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,
    uniforms:{uLight:{value:new THREE.Vector3(-.68,.48,.55).normalize()},uM2Mode:{value:0}},
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.userData.heliosM2=ID;
  return mesh;
}
export function setHeliosM2Preset(stage,key='home') {
  const state=stage?.heliosM2, preset=HELIOS_M2_PRESETS[key];
  if (!state||!preset||stage.primary?.userData.heliosM2!==ID) return false;
  const body=stage.primary, u=body.material.uniforms;
  state.key=key; state.framing=preset.framing;
  body.rotation.copy(state.pose);body.rotation.y+=preset.longitude;
  u.uM2Mode.value=preset.band;
  // Reversing light does not rotate the surface or alter the viewport.
  if(preset.band===1||preset.band===3) u.uLight.value.set(-.91,.24,.30).normalize();
  else if(preset.band===2) u.uLight.value.set(.86,.24,.36).normalize();
  else u.uLight.value.copy(state.light);
  return true;
}
export function frameHeliosM2(stage,{originX=0,originZ=0,aspect=1.6}={}) {
  if (stage?.primary?.userData?.heliosM2!==ID) return false;
  const p=stage.primary,r=stage.scale.radius;
  const parent=stage.group.getObjectByName('grand-orbit-parent:'+PARENT);
  if (!parent||!(r>0)) return false;
  p.position.set(originX+.12*r,-.03*r,originZ-2.55*r);
  p.rotation.set(.02,-.32,-.11);
  stage.heliosM2={pose:p.rotation.clone(),light:p.material.uniforms.uLight.value.clone(),key:'home',framing:'wide'};
  const range=parent.position.distanceTo(new THREE.Vector3(originX,0,originZ));
  parent.scale.multiplyScalar(.48);
  stage.frameParent=ratio=>{
    const w=THREE.MathUtils.smoothstep(ratio,.58,1.66);
    const bearing=.25+.38*w, elevation=.11+.08*w;
    const depth=range*Math.cos(elevation);
    parent.position.set(originX-Math.sin(bearing)*depth,range*Math.sin(elevation),originZ-Math.cos(bearing)*depth);
  };
  stage.frameParent(aspect);
  const update=stage.update;
  stage.update=(time,dt,ship,reduce)=> {
    const fixed=p.rotation.y;
    update(time,dt,ship,reduce);
    p.rotation.y=fixed;
  };
  return true;
}
export function heliosM2Fov(stage,first,aspect) {
  const camera=stage?.heliosM2;
  if(!camera) return null;
  if(camera.framing==='close') return aspect<.70?68:(first?43:36);
  return aspect<.70?83:(first?66:55);
}
