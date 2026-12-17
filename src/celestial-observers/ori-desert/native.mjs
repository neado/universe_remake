import * as T from 'three';
import {terrain,epochs} from './windfield.mjs';
const mounted=new WeakSet();
const vert=`attribute vec4 strata;varying vec4 st;varying vec3 ray;varying vec3 nrm;
void main(){ st=strata; ray=normalize(position); nrm=normalize((modelMatrix*vec4(normal,0.)).xyz);
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const frag=`uniform vec3 sun; uniform float epoch;
varying vec3 ray;varying vec3 nrm; varying vec4 st;
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec3 e=vec3(1,0,0);
return mix(mix(mix(hash3(i),hash3(i+e.xyy),f.x),mix(hash3(i+e.yxy),hash3(i+e.xxy),f.x),f.y),
mix(mix(hash3(i+e.yyx),hash3(i+e.xyx),f.x),mix(hash3(i+e.yxx),hash3(i+vec3(1.)),f.x),f.y),f.z);}
void main(){vec3 p=normalize(ray);float grain=noise3(p*160.)*.64+noise3(p*350.)*.25+noise3(p*720.)*.11;
float beds=.5+.5*sin(135.*st.x+8.*p.y+5.*noise3(10.*p)+2.*noise3(28.*p));
float ledge=smoothstep(.41,.7,beds);vec3 rock=mix(vec3(.105,.049,.043),vec3(.54,.235,.115),ledge);
rock=mix(rock,vec3(.81,.54,.31),smoothstep(.84,.97,beds)*(.4+.6*st.y));
float wav=.5+.5*sin(360.*dot(p,vec3(.51,.84,.19))+15.*noise3(7.*p));
vec3 sand=mix(vec3(.46,.178,.056),vec3(.94,.619,.273),.25+.48*st.z+.27*wav);
float cover=clamp(st.w*(1.-.94*epoch)+.2-1.1*st.y,0.,1.);
vec3 albedo=mix(rock,sand,smoothstep(.045,.82,cover))*(.70+.60*grain);
float light=dot(normalize(nrm),normalize(sun));float direct=max(0.,light);
vec3 twilight=vec3(.11,.099,.145);
gl_FragColor=vec4(albedo*(twilight+vec3(1.12,.99,.85)*direct)+vec3(.007,.004,.006),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
function geometry(radius,epoch) {
 const g=new T.SphereGeometry(1,224,144),p=g.attributes.position,fields=[],dirs=new T.Vector3();
 let wsum=0,sum=0,minimum=Infinity,maximum=-Infinity;
 for(let i=0;i<p.count;++i){
   dirs.fromBufferAttribute(p,i).normalize();const {x,y,z}=dirs,{bed,loose,spindle,dune}=terrain(x,y,z);
   const mantle=loose*epochs[epoch].fraction,h=bed+mantle;
   // Latitude-weighted readout, omitting the duplicate wrap vertex of each latitude.
   const w=(i%225===224?0:Math.sqrt(Math.max(0,1-y*y)));
   wsum+=w;sum+=w*mantle; minimum=Math.min(minimum,h);maximum=Math.max(maximum,h);
   p.setXYZ(i,x*radius*(1+h),y*radius*(1+h),z*radius*(1+h));
   fields.push(bed,spindle,dune,loose/.037);
 }
 g.setAttribute('strata',new T.Float32BufferAttribute(fields,4));g.computeVertexNormals();g.computeBoundingSphere();
 g.userData.stats={meanMantlePctR:+(100*sum/wsum).toFixed(5),
   minReliefPctR:+(100*minimum).toFixed(4),maxReliefPctR:+(100*maximum).toFixed(4),vertices:p.count};
 return g;
}
/** Mount on the live globe only. No new canvas, HUD, camera, or overlay. */
export function createNativeEffect({body,id,radius,systemId,route}={}){
 const mesh=body?.userData?.planetBody;
 if(id!=='ori-desert'||systemId!=='ancient-gate'||route!=='deep-approach:ori-desert'||
  !body?.isObject3D||!mesh?.isMesh||!body.getObjectById(mesh.id)||!body.userData.sunDir?.isVector3||
  !body.userData.sunDir.lengthSq()||!(Number.isFinite(radius)&&radius>0)||mounted.has(body))return null;
 const oldGeometry=mesh.geometry,oldMaterial=mesh.material;
 const geometries=epochs.map((_,i)=>geometry(radius,i));
 const uniforms={sun:{value:body.userData.sunDir.clone().normalize()},epoch:{value:0}};
 const material=new T.ShaderMaterial({name:'Ori desert · stratigraphic wind cuts',uniforms,vertexShader:vert,fragmentShader:frag});
 let mode=0,closed=false;mounted.add(body);
 function setMode(i){if(closed||!Number.isInteger(i)||!epochs[i])return null;
   mode=i;mesh.geometry=geometries[i];mesh.material=material;uniforms.epoch.value=i;return getReadout();}
 function getReadout(){if(closed)return null;const stats=mesh.geometry.userData.stats;
   return {mode,...stats,label:'古沙遗迹 · 雅丹风蚀地貌对照 / '+epochs[mode].name+' · 模型平均覆沙厚度 '+stats.meanMantlePctR.toFixed(2)+'% R（虚构，垂向夸张）'};}
 function update(){if(!closed)uniforms.sun.value.copy(body.userData.sunDir).normalize();}
 function dispose(){if(closed)return;closed=true;if(geometries.includes(mesh.geometry))mesh.geometry=oldGeometry;
   if(mesh.material===material)mesh.material=oldMaterial;geometries.forEach(g=>g.dispose());material.dispose();mounted.delete(body);}
 setMode(0);return {getReadout,setMode,toggle:()=>setMode(1-mode),update,dispose};
}
