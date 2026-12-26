import {
 DEFAULT_NEBULA_I, NEBULA_I_VIEWS, RADIUS_RANGE, illumination, normalizeNebulaISettings, evaluateTerrain,
} from './model.js';
import { createSeededNoiseTexture } from '../../scene/celestial-primitives.js';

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
uniform vec3 uLight;
uniform vec3 moonLight;
varying vec3 vUnit;
varying vec3 vShape;
varying vec3 vLocalEye;
varying vec3 vLocalSun;
void main(){
 vUnit=normalize(position);
 vShape=normalize(normal);
 vec3 ax=normalize(modelMatrix[0].xyz);
 vec3 ay=normalize(modelMatrix[1].xyz);
 vec3 az=normalize(modelMatrix[2].xyz);
 vec4 wp=modelMatrix*vec4(position,1.0);
 vec3 toEye=cameraPosition-wp.xyz;
 vLocalEye=vec3(dot(toEye,ax),dot(toEye,ay),dot(toEye,az));
 float useWorld=step(0.01,length(uLight));
 vec3 sunW=length(uLight)>0.01?normalize(uLight):normalize(moonLight);
 vec3 sunL=normalize(vec3(dot(sunW,ax),dot(sunW,ay),dot(sunW,az)));
 vLocalSun=normalize(mix(normalize(moonLight),sunL,useWorld));
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const F=`
uniform sampler2D terrainAtlas;
uniform sampler2D uNoiseTex;
uniform float flatView;
varying vec3 vUnit;
varying vec3 vShape;
varying vec3 vLocalEye;
varying vec3 vLocalSun;
const float PI=3.141592653589793;
float sat(float x){ return clamp(x,0.,1.); }
float spow(float x,float e){ return pow(max(x,1e-5),e); }
vec4 tex(vec3 n){
 return texture2D(terrainAtlas,vec2(atan(n.x,n.z)/(2.*PI)+.5,asin(clamp(n.y,-1.,1.))/PI+.5));
}
float n3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec2 uv=i.xy+i.z*vec2(37.,17.)+f.xy;
 vec2 rg=texture2D(uNoiseTex,(uv+.5)/256.).rg;
 return mix(rg.r,rg.g,f.z);
}
float stone(vec3 p){
 return .51*n3(p)+.265*n3(2.04*p.zxy+17.)+.135*n3(4.23*p.yzx+9.)+.07*n3(8.37*p+13.);
}
vec3 n3Vec(vec3 p){
 return vec3(n3(p),n3(p+vec3(23.1,11.7,37.3)),n3(p+vec3(41.9,29.3,7.1)))-.5;
}
float sampleDetailH(vec3 p){
 vec3 pw=p+n3Vec(p*3.4)*.16+n3Vec(p*9.2)*.052;
 float fold=stone(pw*8.5+2.3);
 float ridge=1.-abs(2.*stone(pw*21.0+fold*2.2)-1.);
 float scarp=1.-abs(2.*stone(pw*42.0+ridge*2.4)-1.);
 float rift=exp(-pow(abs(dot(pw,normalize(vec3(.38,.82,-.42)))+.14*(fold-.5))*48.,2.));
 return (fold-.5)*.024+(ridge-.5)*.012+(scarp-.5)*.006-.011*rift;
}
void main(){
 vec3 unit=normalize(vUnit), shapeN=normalize(vShape), s=normalize(vLocalSun), eye=normalize(vLocalEye);
 vec4 sampleData=tex(unit);
 // 高精 3D 连续切线微法线融合真实赤道脊几何法线（彻底消除 512x256 糊泥感）
 vec3 upRef=abs(unit.y)<.91?vec3(0.,1.,0.):vec3(1.,0.,0.);
 vec3 t1=normalize(cross(upRef,unit)), t2=cross(unit,t1);
 float eps=.0040, hC=sampleDetailH(unit);
 float h1=sampleDetailH(normalize(unit+t1*eps)), h2=sampleDetailH(normalize(unit+t2*eps));
 vec3 grad=(t1*(h1-hC)+t2*(h2-hC))/eps;
 float gl=length(grad);
 vec3 cGrad=gl>1e-6?grad*min(gl,1.45)/gl:vec3(0.);
 vec3 N=normalize(shapeN-cGrad*.62);

 float grit=n3(unit*74.)-.5, micro=n3(unit*186.)-.5;
 float tone=sampleData.a, mantleM=sampleData.b;
 // 黑曜赤铜铁镍三色风化矿脉（呼应蟹状星云重元素残骸）
 vec3 obsidian=vec3(.042,.036,.048);
 vec3 copper=vec3(.34,.175,.118);
 vec3 ironAlloy=vec3(.145,.195,.235);
 vec3 frostRim=vec3(.64,.52,.42);
 vec3 mineral=mix(obsidian,copper,smoothstep(.24,.82,tone+.28*mantleM+hC*8.));
 mineral=mix(mineral,ironAlloy,smoothstep(.44,.88,1.-mantleM+.32*grit)*.48);
 mineral=mix(mineral,frostRim,smoothstep(.58,.92,tone+hC*12.)*.42);
 mineral*=.84+.24*grit+.12*micro;

 float mu=dot(shapeN,s);
 float lambert=mix(max(0.,mu),max(0.,dot(N,s)),.76)*smoothstep(-.14,.18,mu);
 vec3 H=normalize(s+eye);
 float metalSpec=spow(sat(dot(N,H)),28.)*smoothstep(.22,.78,tone+.25*grit)*lambert*.38;
 float viewZ=sat(dot(shapeN,eye));
 float rim=spow(1.-viewZ,3.1);

 vec3 keyCol=mix(vec3(1.16,.78,.54),vec3(.92,1.08,1.06),sat(mu+.18));
 vec3 fill=vec3(.036,.064,.082)*(.34+.66*sat(dot(N,-s)));
 vec3 diffuse=mineral*(fill+keyCol*spow(lambert,.84)*1.24)+vec3(.58,.92,.88)*metalSpec;
 diffuse+=vec3(.24,.78,.72)*rim*(.05+.46*smoothstep(-.22,.48,mu));
 diffuse+=vec3(.88,.44,.22)*rim*(.03+.28*lambert);
 vec3 color=flatView>.5?mineral*.96:diffuse;
 gl_FragColor=vec4(max(color,vec3(0.)),1.);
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
 const noiseTex=createSeededNoiseTexture(THREE,0x4e454231);
 const material=new THREE.ShaderMaterial({vertexShader:V,fragmentShader:F,uniforms:{
  terrainAtlas:{value:t},
  uNoiseTex:{value:noiseTex},
  uLight:{value:new THREE.Vector3(0,0,0)},
  moonLight:{value:new THREE.Vector3(...illumination(DEFAULT_NEBULA_I.sun))},
  flatView:{value:0},
 }});
 material.addEventListener('dispose',()=>{t.dispose();noiseTex.dispose();});
 const mesh=new THREE.Mesh(g,material);
 mesh.userData.nebulaIRidge=true;
 mesh.userData.nativeTrueFormGlobe=true;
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
