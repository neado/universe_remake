import {
 DEFAULT_NEBULA_I, NEBULA_I_VIEWS, RADIUS_RANGE, illumination, normalizeNebulaISettings, evaluateTerrain,
} from './model.js';
const W=512,H=256;
let atlas; // CPU-only immutable array; each Three texture and uniform stays stage-owned.
function getAtlas(){
 if(atlas)return atlas;
 const data=new Uint8Array(W*H*4), sample={};
 for(let j=0;j<H;j++){
  const lat=((j+.5)/H-.5)*Math.PI, cos=Math.cos(lat), y=Math.sin(lat);
  for(let i=0;i<W;i++){
   const lon=((i+.5)/W-.5)*2*Math.PI;
   evaluateTerrain(Math.sin(lon)*cos,y,Math.cos(lon)*cos,sample);
   const k=(j*W+i)*4, h=Math.round(65535*(sample.radius-RADIUS_RANGE[0])/(RADIUS_RANGE[1]-RADIUS_RANGE[0]));
   data[k]=Math.max(0,Math.min(255,h>>8));data[k+1]=h&255;
   data[k+2]=Math.round(255*sample.mantle);data[k+3]=Math.round(255*sample.tone);
  }
 }
 atlas=data;return atlas;
}
const V=`
varying vec3 vUnit;
varying vec3 vShape;
void main(){
 vUnit=normalize(position);
 vShape=normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const F=`
uniform sampler2D terrainAtlas;
uniform vec3 moonLight;
uniform float flatView;
varying vec3 vUnit;
varying vec3 vShape;
const float PI=3.141592653589793;
vec4 tex(vec3 n){
 return texture2D(terrainAtlas,vec2(atan(n.x,n.z)/(2.*PI)+.5,asin(clamp(n.y,-1.,1.))/PI+.5));
}
float h(vec4 sampleData){ return .62+.76*(sampleData.r*(65280./65535.)+sampleData.g*(255./65535.)); }
vec3 normalAt(vec3 n,vec3 T,vec3 B){
 float a=.0043;
 vec3 x=normalize(n+a*T),y=normalize(n-a*T),z=normalize(n+a*B),w=normalize(n-a*B);
 return normalize(cross(x*h(tex(x))-y*h(tex(y)),z*h(tex(z))-w*h(tex(w))));
}
float selfShade(vec3 n,float height,vec3 s){
 float obstruction=-.09;
 vec3 base=n*(height+.0045);
 float t=.006;
 for(int j=0;j<9;j++){
  vec3 ray=base+s*t;
  float dist=length(ray);
  obstruction=max(obstruction,(h(tex(ray/dist))-dist-.002)/t);
  t*=1.50;
 }
 return 1.-smoothstep(-.012,.042,obstruction);
}
void main(){
 vec3 unit=normalize(vUnit), s=normalize(moonLight);
 vec4 sampleData=tex(unit);
 vec3 T=normalize(cross(abs(unit.y)>.99?vec3(1.,0.,0.):vec3(0.,1.,0.),unit)),B=cross(unit,T);
 vec3 N=normalize(mix(normalize(vShape),normalAt(unit,T,B),.72));
 float tone=sampleData.a;
 vec3 core=mix(vec3(.099,.066,.078),vec3(.386,.250,.219),smoothstep(.31,.81,tone));
 vec3 mantle=mix(vec3(.169,.094,.080),vec3(.486,.273,.155),smoothstep(.26,.78,tone));
 vec3 mineral=mix(core,mantle,smoothstep(.20,.84,sampleData.b));
 // The gradient/height terms follow the same authored radial field as the limb.
 float incidence=max(0.,dot(N,s));
 float shade=incidence>.015?selfShade(unit,h(sampleData),s):0.;
 float slope=clamp(dot(N,unit),0.,1.);
 float fill=(.14+.09*slope)*(.76+.24*tone);
 vec3 diffuse=mineral*(fill+1.18*pow(incidence,.86)*shade);
 diffuse+=vec3(.022,.032,.043)*(.18+.62*max(0.,1.-incidence))*(.40+.60*slope);
 vec3 color=flatView>.5?mineral*.98:diffuse;
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export function makeNebulaIGlobe(THREE,radius){
 const g=new THREE.SphereGeometry(radius,192,120);
 const p=g.attributes.position,sample={};
 for (let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const l=Math.hypot(x,y,z);
  const f=evaluateTerrain(x/l,y/l,z/l,sample).radius;
  p.setXYZ(i,x*f,y*f,z*f);
 }
 g.computeVertexNormals();g.computeBoundingSphere();
 const t=new THREE.DataTexture(getAtlas(),W,H,THREE.RGBAFormat,THREE.UnsignedByteType);
 t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.ClampToEdgeWrapping;
 t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearFilter;t.needsUpdate=true;
 const material=new THREE.ShaderMaterial({vertexShader:V,fragmentShader:F,uniforms:{
  terrainAtlas:{value:t},moonLight:{value:new THREE.Vector3(...illumination(DEFAULT_NEBULA_I.sun))},
  flatView:{value:0},
 }});
 material.addEventListener('dispose',()=>t.dispose());
 const mesh=new THREE.Mesh(g,material);
 mesh.userData.nebulaIRidge=true;
 return mesh;
}
export function frameNebulaIOrbit(THREE,stage,{originX,originZ,aspect}){
 const moon=stage?.primary;
 if(!moon?.userData.nebulaIRidge)return false;
 const R=stage.scale.radius,parent=stage.group.getObjectByName('grand-orbit-parent:crab-titan');
 const next={...DEFAULT_NEBULA_I};
 const set=(partial)=>{
  const o=normalizeNebulaISettings({...next,...partial});Object.assign(next,o);
  const v=NEBULA_I_VIEWS[o.view];
  const p=moon.material.uniforms;
  moon.rotation.set(v.pitch,v.yaw,v.roll,'YXZ');
  p.moonLight.value.set(...illumination(o.sun));p.flatView.value=Number(o.albedo);
  return {...next};
 };
 const range=R*17;
 if(parent)parent.scale.setScalar(.34);
 stage.frameParent=ratio=>{
  const a=THREE.MathUtils.smoothstep(ratio,.59,1.42);
  // The actual near-orbit stage still contains the parent/rings; these are composition distances, not an ephemeris.
  if(parent){
   const angle=.32+.245*a, elevation=.21+.037*a;
   parent.position.set(originX+Math.sin(angle)*Math.cos(elevation)*range,
    Math.sin(elevation)*range,originZ-Math.cos(angle)*Math.cos(elevation)*range);
  }
 };
 stage.frameParent(aspect);
 moon.position.set(originX-.11*R,-.10*R,originZ-2.72*R);
 const originalUpdate=stage.update,orientation=new THREE.Quaternion();
 stage.update=(...args)=>{
  // Cancel only the generic idle rotation of this decorative authored moon.
  orientation.copy(moon.quaternion);
  try { return originalUpdate?.apply(stage,args); } finally { moon.quaternion.copy(orientation); }
 };
 stage.nebulaIRidge={settings:()=>({...next}),set,reset:()=>set(DEFAULT_NEBULA_I)};
 set(DEFAULT_NEBULA_I);
 return true;
}
export function nebulaIRidgeFov(stage,first,aspect){
 const o=stage?.nebulaIRidge?.settings();
 if(!o)return null;
 const v=NEBULA_I_VIEWS[o.view];
 if(aspect<.71)return v.narrow;
 return v.fov==null?(first?70:66):(v.fov+(first?0:3));
}
