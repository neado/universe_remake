// Ochre Quarry: physical meshes in the native flight scene. Comparing removes
// a modeled surface wedge to expose a fictional breccia section, not real ore data.
import * as T from 'three';

export const ID='arr-belt', SYSTEM='arrakis-dune', ROUTE='deep-approach:arr-belt';
const owners=new WeakSet();
// Station coordinates are inertial offsets from the belt centre in game units.
// Sites remain fixed during camera motion and do not follow the player.
export const OUTCROPS=[
  [1620,55,361,32,17], [1448,17,552,27,34],
  [1378,32,810,34,51], [1237,37,1073,31,68],
  [1549,-6,374,16,13], [1550,36,437,14,28], [1436,42,650,19,45],
  [1402,-26,877,15,59], [1280,-19,984,19,74], [1160,10,1117,16,91],
];
function rand(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
const vs=`varying vec3 local,normalModel;void main(){local=position;normalModel=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fs=`varying vec3 local,normalModel;
uniform float seed,cut;
float hash(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7))+seed)*43758.5453);}
float noise2(vec2 q){vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){vec2 p=local.xy+.23*local.z*vec2(.65,.31);float grain=noise2(p*100.);
float mottled=noise2(p*3.)+.38*noise2(p*11.)+.12*noise2(p*31.);
vec3 c;
if(cut<.5){
  float lam=abs(fract(p.y*4.1+p.x*.58+.52*noise2(p*2.)+.18*noise2(p*9.))-.5);
  float seam=(1.-smoothstep(.003,.045,lam))*.60;
  vec3 rust=mix(vec3(.125,.047,.022),vec3(.64,.297,.122),clamp((mottled-.2)*1.45,0.,1.));
  c=mix(rust,vec3(.10,.040,.019),seam)*(.76+.35*grain);
}else{
  // Mineral clasts on a closed cut cap. A jittered Voronoi mosaic with a
  // dark matrix, 3-D mesh perimeter, and sporadic pale veinlets.
  vec2 q=p*vec2(5.7,6.2)+.19*vec2(noise2(p*13.),noise2(p.yx*12.)), b=floor(q), f=fract(q);
  float d1=9.,d2=9.,sel=0.;vec2 dc=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=vec2(float(x),float(y)),n=b+k;
    vec2 a=k+.15+.7*vec2(hash(n),hash(n+vec2(79,19)))-f;
    float d=abs(a.x)*.42+abs(a.y)*.36+length(a)*.52;
    if(d<d1){d2=d1;d1=d;sel=hash(n+vec2(18,52));dc=a;}
    else if(d<d2)d2=d;
  }
  vec3 dark=vec3(.12,.117,.107);
  vec3 lith=mix(vec3(.23,.27,.245),vec3(.68,.71,.615),sel);
  if(sel>.72)lith=mix(vec3(.51,.30,.17),vec3(.88,.67,.37),sel);
  c=mix(dark,lith,smoothstep(.035,.19,d2-d1))*(.79+.28*grain+.12*dc.y);
  float vein=abs(p.y+.34*p.x+.16*sin(7.*p.x+seed)+.11*noise2(p*8.)-.02);
  c=mix(c,vec3(.96,.80,.57),.87*(1.-smoothstep(.009,.021,vein)));
}
float lit=.52+.48*max(dot(normalize(normalModel),normalize(vec3(-.6,.63,.8))),0.);
gl_FragColor=vec4(c*lit,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
// Make two touching surface pieces and exactly the same closed cap boundary.
export function shell(seed){
 const rings=12,sides=20,k=8;
 function pt(j,i){i=(i+sides)%sides;const t=(j/rings-.5)*Math.PI,a=i/sides*2*Math.PI;
  const dir=[Math.cos(t)*Math.cos(a),Math.cos(t)*Math.sin(a),Math.sin(t)];
  const [x,y,z]=dir,n=1+.11*Math.sin(4*x+2*y+seed)*Math.cos(3*z-2*x)+.07*Math.sin(5*y+3*z-seed);
  return [x*n*(1.06+.09*y),y*n*.79,z*.83+(j===0||j===rings?0:.037*Math.cos(a*3+seed)*Math.cos(t))];
 }
 const back=[],lid=[],cap=[];
 function tri(arr,a,b,c){arr.push(...a,...b,...c);}
 for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
   const a=pt(j,i),b=pt(j,i+1),c=pt(j+1,i),d=pt(j+1,i+1), dst=j<k?back:lid;
   if(j!==0)tri(dst,a,b,c);if(j!==rings-1)tri(dst,b,d,c);
 }
 const c=[0,0,pt(k,0)[2]-.01];
 for(let i=0;i<sides;i++)tri(cap,c,pt(k,i),pt(k,i+1));
 return [back,lid,cap].map(arr=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals();return g;});
}
class Unspun extends T.Group{updateMatrix(){if(this.parent)this.quaternion.copy(this.parent.quaternion).invert(); super.updateMatrix();}}
function surface(seed,cut){return new T.ShaderMaterial({name:cut?'Ochre · breccia face':'Ochre · weathered rind',uniforms:{seed:{value:seed},cut:{value:cut}},vertexShader:vs,fragmentShader:fs});}
export function createNativeEffect({body,id,systemId,route,radius}={}){
 if(id!==ID||systemId!==SYSTEM||route!==ROUTE||radius!==1700||owners.has(body)||!body?.isObject3D)return null;
 const stock=body.userData?.rockInst;if(!stock?.isInstancedMesh||stock.parent!==body||stock.count!==460)return null;
 const layer=new Unspun();layer.name='arr-belt:quarry-transect';body.add(layer);owners.add(body);
 let mode=0,dead=false,draws=0;const sections=[],caps=[],lids=[],models=[];
 for(const [x,y,z,r,seed] of OUTCROPS){
  const block=new T.Group(),g=shell(seed),rind=surface(seed,0),cut=surface(seed,1);
  const [back,lid,cap]=g.map((geo,j)=>new T.Mesh(geo,j===2?cut:rind));cap.visible=false;
  block.position.set(x,y,z);block.scale.setScalar(r);block.rotation.order='YXZ';
  block.rotation.set(-.11*Math.sin(seed),Math.atan2(x,z)+.17*Math.sin(seed),.43*Math.sin(seed*.2),'YXZ');
  block.add(back,lid,cap);layer.add(block);caps.push(cap);lids.push(lid);models.push(block);
  const record={site:seed,projected:null};
  const report=(_rend,_scene,camera)=>{draws++;const c=new T.Vector3(0,0,.425).applyMatrix4(block.matrixWorld).project(camera); record.projected=[c.x,c.y,c.z].map(v=>+v.toFixed(6));};
  lid.onAfterRender=report;cap.onAfterRender=report;sections.push(record);
 }
 // Fine spalls surrounding the major bodies use one draw call, and cannot
 // enter the ship's flight lane. No geometry, camera, or lighting is changed
 // on the original stock mesh.
 const random=rand(93061),shells=new T.IcosahedronGeometry(1,0),mat=new T.MeshStandardMaterial({color:0x9b7557,roughness:.91});
 const spalls=new T.InstancedMesh(shells,mat,125);const d=new T.Object3D();
 for(let j=0;j<125;j++){let [x,y,z,r]=OUTCROPS[j%OUTCROPS.length];const a=random()*Math.PI*2,dist=r*(1.2+random()*1.6);
  d.position.set(x-dist*.32,y+Math.sin(a)*dist*.69,z+Math.cos(a)*dist);d.rotation.set(random()*5,random()*5,random()*5);
  const size=1+random()**3*5;d.scale.set(size*1.25,size*.66,size);d.updateMatrix();spalls.setMatrixAt(j,d.matrix);}
 spalls.instanceMatrix.needsUpdate=true;layer.add(spalls);
 function getReadout(){return dead?null:{id,mode,draws,exposedFaces:caps.filter(m=>m.visible).length,sections:sections.map(s=>({...s})),label:mode?'虚构采矿带 · 数字剖面：10 处角砾与浅色细脉（模型）':'虚构采矿带 · 表面：赭色风化壳 / 10 处岩样'};}
 function setMode(value){if(dead||(value!==0&&value!==1))return null;mode=value;lids.forEach(m=>m.visible=!mode);caps.forEach(m=>m.visible=!!mode);return getReadout();}
 function dispose(){if(dead)return;dead=true;owners.delete(body);layer.removeFromParent();const resources=new Set();layer.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material);if(o.isInstancedMesh)resources.add(o);});resources.forEach(r=>r.dispose());layer.clear();}
 return {getReadout,setMode,toggle:()=>setMode(1-mode),update(){},dispose};
}
