import { ID, PARENT, rimDistance, surfaceRadius } from './model.mjs';
import { ARTISAN_DETAIL_GLSL } from '../../scene/celestial-primitives.js';

const vertex = /* glsl */`
attribute float hRim;
varying vec3 nWorld,pWorld,geo,tWorld,bWorld;
varying float rim;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  pWorld=p.xyz;
  geo=normalize(position);
  mat3 nm=mat3(modelMatrix);
  nWorld=normalize(nm*normal);
  vec3 tL=normalize(cross(abs(geo.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.),geo));
  tWorld=normalize(nm*tL);
  bWorld=normalize(cross(nWorld,tWorld));
  rim=hRim;
  gl_Position=projectionMatrix*viewMatrix*p;
}
`;
const fragment = /* glsl */`
${ARTISAN_DETAIL_GLSL}
varying vec3 nWorld,pWorld,geo,tWorld,bWorld;
varying float rim;
uniform vec3 uLight;
uniform int uHeliosMode;
void main(){
  vec3 p=normalize(geo);
  vec3 tL=normalize(cross(abs(p.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.),p)), bL=cross(p,tL);
  vec3 gL=artMicroGrad(p,tL,bL);
  vec3 baseN=normalize(nWorld);
  vec3 n=normalize(baseN - (dot(gL,tL)*normalize(tWorld) + dot(gL,bL)*normalize(bWorld))*.62);

  float broad=artStone(p*5.4+artWarp(p)*1.8);
  float grit=artN3(p*72.)-.5, micro=artN3(p*185.)-.5;
  float sediment=(1.-smoothstep(.018,.118,rim + grit*.063))*smoothstep(.16,.79,p.z)
    * smoothstep(.28,.58,artN3(p*12.+5.));
  float oxide=smoothstep(.32,.76,broad+.20*grit)*(1.-sediment*.78);
  // 戴森星域冷铁黑曜基岩 + 暖铜赤铁矿脊 + 亮金砂沉积脊冠
  vec3 stone=mix(vec3(.078,.062,.064),vec3(.40,.24,.155),oxide);
  stone=mix(stone,vec3(.20,.25,.31),smoothstep(.60,.92,1.-broad)*.44);
  vec3 crest=vec3(.66,.54,.40)*(.82+.28*grit)*(.90+.12*sin(155.*rim+9.*broad));
  vec3 rock=mix(stone,crest,sediment*.88);
  rock*=.88+.22*grit+.10*micro;

  vec3 L=normalize(uLight), V=normalize(cameraPosition-pWorld);
  float mu=dot(baseN,L);
  float facing=mix(max(0.,mu),max(0.,dot(n,L)),.78)*smoothstep(-.12,.16,mu);
  float view=max(.03,dot(baseN,V));
  vec3 H=normalize(L+V);
  float spec=pow(max(0.,dot(n,H)),26.)*smoothstep(.28,.82,broad)*facing*.36;
  float edgeRim=pow(1.-view,3.1);
  vec3 keyCol=mix(vec3(1.16,.84,.58),vec3(1.06,1.05,1.08),clamp(mu+.18,0.,1.));
  vec3 fill=vec3(.042,.072,.12)*(.34+.66*clamp(dot(n,-L),0.,1.));
  vec3 col=rock*(fill+keyCol*pow(facing,.84)*1.30)+vec3(.96,.84,.68)*spec;
  col+=vec3(.92,.64,.30)*edgeRim*(.04+.34*facing);
  col+=vec3(.32,.62,.92)*edgeRim*(.04+.28*smoothstep(-.22,.45,mu));
  if(uHeliosMode==1){
    float luma=dot(rock,vec3(.246,.620,.134));
    col=vec3(luma)*(.05+1.35*pow(facing,.84));
  }
  gl_FragColor=vec4(max(col,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const sourceDir = [-.83,.38,.43];
export const ORIENTATIONS = Object.freeze({
  ridge:[-.15,.05,-.20], scar:[-.38,.77,-.13], far:[.17,3.18,.18],
});
const buffers = new WeakMap();
function terrainGeometry(THREE,radius){
  let unit=buffers.get(THREE.SphereGeometry);
  if(!unit){
    const g=new THREE.SphereGeometry(1,216,144);
    const positions=g.getAttribute('position'), normals=g.getAttribute('normal');
    const rims=new Float32Array(positions.count);
    const p=new THREE.Vector3(), t1=new THREE.Vector3(), t2=new THREE.Vector3();
    const u=new THREE.Vector3(), v=new THREE.Vector3(), point=(d)=>surfaceRadius(d.x,d.y,d.z);
    const eps=.0011;
    for(let i=0;i<positions.count;i++){
      p.fromBufferAttribute(positions,i).normalize();
      rims[i]=Math.abs(rimDistance(p.x,p.y,p.z));
      t1.set(p.z,0,-p.x);
      if(t1.lengthSq()<.001)t1.set(0,p.z,-p.y);
      t1.normalize(); t2.crossVectors(p,t1).normalize();
      u.copy(p).addScaledVector(t1,eps).normalize(); const du=point(u);
      u.copy(p).addScaledVector(t1,-eps).normalize(); const dl=point(u);
      v.copy(p).addScaledVector(t2,eps).normalize(); const dv=point(v);
      v.copy(p).addScaledVector(t2,-eps).normalize(); const db=point(v);
      const r=point(p);
      positions.setXYZ(i,p.x*r,p.y*r,p.z*r);
      p.addScaledVector(t1,-(du-dl)/(2*eps*r)).addScaledVector(t2,-(dv-db)/(2*eps*r)).normalize();
      normals.setXYZ(i,p.x,p.y,p.z);
    }
    g.setAttribute('hRim',new THREE.BufferAttribute(rims,1));
    unit=g; buffers.set(THREE.SphereGeometry,unit);
  }
  const result=unit.clone(); result.scale(radius,radius,radius); result.computeBoundingSphere(); return result;
}
export function createHeliosGlobe(THREE,radius){
  const mat=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{
    uLight:{value:new THREE.Vector3(...sourceDir).normalize()},uHeliosMode:{value:0},
  }});
  const globe=new THREE.Mesh(terrainGeometry(THREE,radius),mat);
  globe.userData.heliosI=true;
  return globe;
}
export function frameHeliosOrbit(stage,{originX,originZ,aspect}){
  const p=stage.primary;
  if(!p?.userData.heliosI)return;
  const r=stage.scale.radius;
  p.position.set(originX-.105*r,-.055*r,originZ-2.38*r);
  p.rotation.set(...ORIENTATIONS.ridge);
  p.userData.heliosArrivalLight=p.material.uniforms.uLight.value.clone();
  const update=stage.update;
  stage.update=(...args)=>{
    const y=p.rotation.y;
    update(...args);
    p.rotation.y=y;
  };
  const parent=stage.group.getObjectByName('grand-orbit-parent:'+PARENT);
  if(parent){
    const distance=Math.hypot(parent.position.x-originX,parent.position.y,parent.position.z-originZ);
    parent.scale.multiplyScalar(.51);
    stage.frameParent=ratio=>{
      const wide=Math.max(0,Math.min(1,(ratio-.56)/.97));
      const bearing=.21+.29*wide, elevation=.11+.045*wide;
      const depth=distance*Math.cos(elevation);
      parent.position.set(originX+Math.sin(bearing)*depth,Math.sin(elevation)*distance,originZ-Math.cos(bearing)*depth);
    };
    stage.frameParent(aspect);
  }
}
export function setHeliosView(globe,pose,light){
  if(!globe?.userData?.heliosI || !Object.hasOwn(ORIENTATIONS,pose) || !['natural','rake'].includes(light))return false;
  globe.rotation.set(...ORIENTATIONS[pose]);
  const u=globe.material.uniforms;
  u.uHeliosMode.value=light==='rake'?1:0;
  if(light==='rake')u.uLight.value.set(-.91,.32,.135).normalize();
  else u.uLight.value.copy(globe.userData.heliosArrivalLight);
  return true;
}
