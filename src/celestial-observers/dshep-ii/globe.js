import * as THREE from 'three';
import { ID, PARENT, HELIOS_M2_PRESETS } from './model.js';
import { HELIOS_M2_TERRAIN } from './terrain.js';
import { ARTISAN_DETAIL_GLSL } from '../../scene/celestial-primitives.js';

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
${ARTISAN_DETAIL_GLSL}
void main(){
  vec3 p=normalize(hmLocal), L=normalize(hmLight), V=normalize(hmEye);
  vec3 baseCol=hmShade(p,L,V,uM2Mode);
  // 叠加无锯齿 3D 连续域扭曲微法线、冰岩矿脉层次与双色散射（保留全部 hmShade 观测模式）
  vec3 t1=normalize(cross(abs(p.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.),p)), t2=cross(p,t1);
  vec3 mGrad=artMicroGrad(p,t1,t2);
  vec3 nDet=normalize(p-mGrad*.72);
  float fold=artStone(p*6.8+artWarp(p)*1.8);
  float grit=artN3(p*78.)-.5, micro=artN3(p*192.)-.5;
  float mu=dot(p,L), day=smoothstep(-.10,.16,mu);
  float reliefShade=mix(1.,.55+1.05*max(0.,dot(nDet,L))/max(.18,max(0.,mu)+.18),.48*day);
  vec3 tint=mix(vec3(.78,.88,.98),vec3(1.06,.92,.82),smoothstep(.35,.78,fold));
  vec3 c=baseCol*tint*reliefShade*(.90+.20*grit+.10*micro);
  vec3 H=normalize(L+V);
  float glint=pow(max(0.,dot(nDet,H)),32.)*smoothstep(.25,.82,fold)*day*.38;
  float viewZ=clamp(dot(p,V),0.,1.);
  float rim=pow(1.-viewZ,3.1);
  c+=vec3(.76,.90,1.0)*glint;
  c+=vec3(.36,.68,.96)*rim*(.04+.38*smoothstep(-.22,.46,mu));
  c+=vec3(.92,.64,.34)*rim*(.02+.22*day);
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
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
