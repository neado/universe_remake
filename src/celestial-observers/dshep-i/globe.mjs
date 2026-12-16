import { ID, PARENT, rimDistance, surfaceRadius } from './model.mjs';

const vertex = /* glsl */`
attribute float hRim;
varying vec3 nWorld,pWorld,geo;
varying float rim;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  pWorld=p.xyz;
  geo=normalize(position);
  nWorld=normalize(mat3(modelMatrix)*normal);
  rim=hRim;
  gl_Position=projectionMatrix*viewMatrix*p;
}
`;
const fragment = /* glsl */`
varying vec3 nWorld,pWorld,geo;
varying float rim;
uniform vec3 uLight;
uniform int uHeliosMode;
float h(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p){
  vec3 b=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(h(b),h(b+vec3(1,0,0)),f.x),mix(h(b+vec3(0,1,0)),h(b+vec3(1,1,0)),f.x),f.y),
    mix(mix(h(b+vec3(0,0,1)),h(b+vec3(1,0,1)),f.x),mix(h(b+vec3(0,1,1)),h(b+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){
  vec3 p=geo;
  float broad=noise3(p*5.3);
  float detail=noise3(p*23.)*.5+noise3(p*59.)*.31+noise3(p*151.)*.19;
  float flake=noise3(p*240.);
  float flecks=noise3(p*342.+vec3(13.,9.,2.));
  float sediment=(1.-smoothstep(.018,.118,rim + (detail-.5)*.063))*smoothstep(.20,.79,p.z)
    * smoothstep(.31,.56,noise3(p*13.+5.));
  float oxide=smoothstep(.39,.73,broad*.68+noise3(p*10.3+6.)*.32)*(1.-sediment*.82);
  vec3 stone=mix(vec3(.135,.099,.075),vec3(.29,.188,.128),oxide);
  stone*=.70+detail*.44+flake*.17 + .13*smoothstep(.68,.92,flecks)*sediment;
  vec3 crest=vec3(.32,.252,.194)*(.60+.48*detail+.19*flake) * (.89+.12*sin(175.*rim+11.*broad));
  vec3 rock=mix(stone,crest,sediment*.89);
  vec3 n=normalize(nWorld), L=normalize(uLight), V=normalize(cameraPosition-pWorld);
  float facing=max(.0,dot(n,L)), view=max(.03,dot(n,V));
  // Matte lunar-style single scattering; no atmospheric limb, bloom, or metallic sheen.
  float rough=facing/(.46*view+facing+.08);
  float k=.062 + (facing*.48 + rough*.55) * (.85+detail*.27);
  vec3 col=rock*k;
  if(uHeliosMode==1)col=vec3(dot(rock,vec3(.246,.620,.134)))*k;
  gl_FragColor=vec4(col,1.);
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
