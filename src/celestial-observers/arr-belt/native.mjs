// Ochre Quarry: physical meshes in the native flight scene. Comparing removes
// a modeled surface wedge to expose a fictional breccia section, not real ore data.
import * as T from 'three';
import {fitClosePass,surveySpalls} from './close-pass.mjs';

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
void main(){
 vec2 p=local.xy+.26*local.z*vec2(.36,.72);
 float big=noise2(p*2.8)+.48*noise2(p*5.7+.45*local.z);
 float medium=noise2(p*16.),chip=noise2(p*35.+local.z),grain=noise2(p*115.);
 float pits=smoothstep(.68,.84,medium*.60+chip*.40);
 vec3 c;
 if(cut<.5){
   // Local irregular pockets, stepped fracture scars and uncorrelated grain; never a periodic band.
   float patches=smoothstep(.42,1.08,big+.17*medium);
   float scar=abs(noise2(p*4.8+local.z*.4)+.19*noise2(p*11.)-.58);
   float fissure=(1.-smoothstep(.004,.028,scar))*smoothstep(.46,.69,medium);
   c=mix(vec3(.042,.027,.019),vec3(.285,.145,.069),patches);
   c=mix(c,vec3(.045,.042,.038),pits*.68);
   c*=1.-.55*fissure;
   c+=vec3(.11,.09,.065)*smoothstep(.75,.90,chip)*smoothstep(.52,.82,noise2(p*7.));
 }else{
   // Compact carbon-dark fine matrix with sparse dust and discontinuous mineral veinlets;
   // large breccia clasts are modeled fragments above this actual cut face.
   c=mix(vec3(.019,.021,.022),vec3(.129,.098,.068),clamp(big*.74+medium*.18,0.,1.));
   float v=abs(noise2(p*4.7+.16*noise2(p*10.))-.51);
   float vein=(1.-smoothstep(.003,.022,v))*smoothstep(.55,.77,noise2(p*5.+3.4));
   c=mix(c,vec3(.48,.42,.32),vein*.73);
   c+=vec3(.13,.12,.11)*smoothstep(.70,.87,grain)*smoothstep(.58,.85,medium);
 }
 vec3 N=normalize(normalModel);
 float lit=.23+.78*max(dot(N,normalize(vec3(-.71,.72,.45))),0.);
 gl_FragColor=vec4(c*lit*(.80+.16*medium+.13*grain),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
// Make two touching surface pieces and exactly the same closed cap boundary.
export function shell(seed){
 const rings=12,sides=28,k=8;
 function pt(j,i){i=(i+sides)%sides;const t=(j/rings-.5)*Math.PI,a=i/sides*2*Math.PI;
  const dir=[Math.cos(t)*Math.cos(a),Math.cos(t)*Math.sin(a),Math.sin(t)];
  const [x,y,z]=dir,n=1+.11*Math.sin(4*x+2*y+seed)*Math.cos(3*z-2*x)+.07*Math.sin(5*y+3*z-seed);
  // Broad joint planes truncate the rounded stock sample into chipped faces.
  const f=Math.min(1.12, .91/Math.max(.01,x*.80+y*.35-z*.34),
   .83/Math.max(.01,-x*.68+y*.61+z*.25),.89/Math.max(.01,-y*.91+z*.21));
  return [x*n*f*(1.06+.09*y),y*n*f*.79,z*.83+(j===0||j===rings?0:.037*Math.cos(a*3+seed)*Math.cos(t))];
 }
 const back=[],lid=[],cap=[];
 function tri(arr,a,b,c){arr.push(...a,...b,...c);}
 for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
   const a=pt(j,i),b=pt(j,i+1),c=pt(j+1,i),d=pt(j+1,i+1), dst=j<k?back:lid;
   if(j!==0)tri(dst,a,b,c);if(j!==rings-1)tri(dst,b,d,c);
 }
 const c=[.08,-.10,pt(k,0)[2]-.06];
 for(let i=0;i<sides;i++)tri(cap,c,pt(k,i),pt(k,i+1));
 return [back,lid,cap].map(arr=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals();return g;});
}
// Non-tiling, partly buried polygonal clasts. Every shard has its own chipped
// perimeter, ragged bevel and crown; triangles generate real limb/overlap and facet normals.
export function breccia(seed){
 const rng=rand(137*seed+139),points=[],colors=[],rocks=[];
 function tri(a,b,c,tint,shade=1){points.push(...a,...b,...c);for(let i=0;i<3;i++)colors.push(...tint.map(ch=>ch*shade));}
 for(let n=0;n<190;n++){
   const x=(rng()*2-1)*.84,y=(rng()*2-1)*.61,rx=n<9?.16+.14*rng():n<36?.062+.095*rng():.019+.039*rng();
   const ry=rx*(.37+.63*rng()),angle=(rng()-.5)*3.0;
   if(Math.hypot(x/.82,y/.57)+rx*.78>1.06||rocks.some(([a,b,r])=>Math.hypot(x-a,y-b)<.74*(r+rx)))continue;
   rocks.push([x,y,rx]); const v=rng(), tint=v>.88?[.52,.49,.385]:v>.59?[.205,.140,.090]:v>.27?[.124,.142,.141]:[.229,.221,.187],
    count=4+Math.floor(4*rng()),low=[],high=[],ridge=[];let z=.395+.035*rng();
   for(let j=0;j<count;j++){let a=2*Math.PI*(j+.32*rng())/count,k=.65+.40*rng(),xx=k*rx*Math.cos(a),yy=k*ry*Math.sin(a),dx=xx*Math.cos(angle)-yy*Math.sin(angle),dy=xx*Math.sin(angle)+yy*Math.cos(angle),lip=.68+.21*rng();
    low.push([x+dx,y+dy,z-.032]);high.push([x+dx*lip,y+dy*lip,z+rx*(.11+.30*rng())]);}
   const apex=[x+.11*rx,y-.08*ry,z+rx*.50];
   for(let j=0;j<count;j++){let k=(j+1)%count;tri(low[j],low[k],high[j],tint,.60);tri(low[k],high[k],high[j],tint,.71);tri(high[j],high[k],apex,tint,.78+.22*rng());}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();geo.userData.clasts=rocks.length;return geo;
}
function shardMaterial(){return new T.ShaderMaterial({vertexShader:`varying vec3 ink,P,N;void main(){ink=color;P=position;N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,vertexColors:true,fragmentShader:`varying vec3 ink,P,N;void main(){
 float grain=fract(sin(dot(floor(P.xy*140.),vec2(13.41,78.23)))*4375.13),stray=smoothstep(.78,1.,grain)*.09;
 float lit=.23+.79*max(0.,dot(normalize(N),normalize(vec3(-.71,.72,.45))));
 gl_FragColor=vec4((ink*(.83+.21*grain)+vec3(stray)*.33)*lit,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});}
class Unspun extends T.Group{updateMatrix(){if(this.parent)this.quaternion.copy(this.parent.quaternion).invert(); super.updateMatrix();}}
function surface(seed,cut){return new T.ShaderMaterial({name:cut?'Ochre · breccia face':'Ochre · weathered rind',uniforms:{seed:{value:seed},cut:{value:cut}},vertexShader:vs,fragmentShader:fs});}
export function createNativeEffect({body,id,systemId,route,radius}={}){
 if(id!==ID||systemId!==SYSTEM||route!==ROUTE||radius!==1700||owners.has(body)||!body?.isObject3D)return null;
 const stock=body.userData?.rockInst;if(!stock?.isInstancedMesh||stock.parent!==body||stock.count!==460)return null;
 const layer=new Unspun();layer.name='arr-belt:quarry-transect';body.add(layer);owners.add(body);
 const closePass=fitClosePass(stock);
 let mode=0,dead=false,draws=0;const sections=[],caps=[],lids=[],models=[];
 for(const [x,y,z,r,seed] of OUTCROPS){
  const block=new T.Group(),g=shell(seed),rind=surface(seed,0),cut=surface(seed,1);
  const [back,lid,cap]=g.map((geo,j)=>new T.Mesh(geo,j===2?cut:rind));cap.visible=false;
  block.position.set(x,y,z);block.scale.setScalar(r);block.rotation.order='YXZ';
  block.rotation.set(-.11*Math.sin(seed),Math.atan2(x,z)+.17*Math.sin(seed),.43*Math.sin(seed*.2),'YXZ');
  if(seed===17)block.rotation.set(-.10,.45,-.19,'YXZ');
  const clasts=new T.Mesh(breccia(seed),shardMaterial());cap.add(clasts);
  block.add(back,lid,cap);layer.add(block);caps.push(cap);lids.push(lid);models.push(block);
  const record={site:seed,projected:null};
  const report=(_rend,_scene,camera)=>{draws++;const c=new T.Vector3(0,0,.425).applyMatrix4(block.matrixWorld).project(camera); record.projected=[c.x,c.y,c.z].map(v=>+v.toFixed(6));};
  lid.onAfterRender=report;cap.onAfterRender=report;sections.push(record);
 }
 // The thirteen chips near sample 17 retain their transforms but share its lighting.
 const random=rand(93061),shells=new T.IcosahedronGeometry(1,0),mat=new T.MeshStandardMaterial({color:0x9b7557,roughness:.91});
 const spalls=new T.InstancedMesh(shells,mat,112),near=surveySpalls(13);let ni=0,fi=0;const d=new T.Object3D();
 for(let j=0;j<125;j++){let [x,y,z,r]=OUTCROPS[j%OUTCROPS.length];const a=random()*Math.PI*2,dist=r*(1.2+random()*1.6);
  d.position.set(x-dist*.32,y+Math.sin(a)*dist*.69,z+Math.cos(a)*dist);d.rotation.set(random()*5,random()*5,random()*5);
  const size=1+random()**3*5;d.scale.set(size*1.25,size*.66,size);d.updateMatrix();if(j%OUTCROPS.length===0)near.setMatrixAt(ni++,d.matrix);else spalls.setMatrixAt(fi++,d.matrix);}
 spalls.instanceMatrix.needsUpdate=true;near.instanceMatrix.needsUpdate=true;layer.add(spalls,near);
 function getReadout(){return dead?null:{id,mode,draws,exposedFaces:caps.filter(m=>m.visible).length,sections:sections.map(s=>({...s})),label:mode?'虚构采矿带 · 数字剖面：10 处角砾与浅色细脉（模型）':'虚构采矿带 · 表面：赭色风化壳 / 10 处岩样'};}
 function setMode(value){if(dead||(value!==0&&value!==1))return null;mode=value;lids.forEach(m=>m.visible=!mode);caps.forEach(m=>m.visible=!!mode);return getReadout();}
 function dispose(){if(dead)return;dead=true;closePass?.dispose();owners.delete(body);layer.removeFromParent();const resources=new Set();layer.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material);if(o.isInstancedMesh)resources.add(o);});resources.forEach(r=>r.dispose());layer.clear();}
 return {getReadout,setMode,resetDefault:()=>setMode(0),toggle:()=>setMode(1-mode),update(){},dispose};
}
