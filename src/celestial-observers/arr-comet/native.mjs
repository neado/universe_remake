// Arrakis' hypothetical dust release, shown twice at equal ejected mass.
// Standalone screen images are not used; all geometry is attached to the comet.
import * as T from 'three';

export const target = Object.freeze({id:'arr-comet', system:'arrakis-dune', route:'deep-approach:arr-comet'});
export const ages = Object.freeze([1, 1.72]);
const fronts = [1.35, 2.15]; // slower and faster ends of a toy ejecta distribution, catalogue radii
const live = new WeakMap();

const vertex = `
varying vec3 direction;
varying vec3 eye, nView;
void main(){
  direction=normalize(position);
  vec4 mv=modelViewMatrix*vec4(position,1.);
  eye=normalize(-mv.xyz); nView=normalize(normalMatrix*normal);
  gl_Position=projectionMatrix*mv;
}`;
const fragment = `
uniform float column, fastFront;
varying vec3 direction; varying vec3 eye, nView;
float hash(vec3 p) {
 p=fract(p*.1731+vec3(.16,.37,.61));p+=dot(p,p.yxz+18.31);
 return fract((p.x+p.z)*p.y);
}
float noise3(vec3 p) {
 vec3 i=floor(p),u=fract(p); u=u*u*(3.-2.*u);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),u.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),u.x),u.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),u.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),u.x),u.y),u.z);
}
void main(){
 vec3 dir=normalize(direction);
 float mu=clamp(abs(dot(normalize(eye),normalize(nView))),0.,1.);
 // Chord through a hollow layer (thickness 5.5% R); normalized to the maximum path.
 float mu0sq=1.-.945*.945;
 float chord=(mu-sqrt(max(0.,mu*mu-mu0sq)))/sqrt(mu0sq);
 float broad=noise3(dir*3.7+vec3(fastFront,1.,2.));
 float fine=noise3(dir*18.+broad*1.35);
 float dusty=mix(.48,1.,broad)*(.65+.45*fine);
 float jets=smoothstep(-.74,.82,dot(dir,normalize(vec3(.17,.78,.43)))+.65*(broad-.45));
 float stria=pow(.5+.5*cos(23.*dir.y+9.*dir.x+7.5*broad),4.);
 float opacity=(1.-exp(-column*chord*(.20+1.1*jets)*dusty))*(.86+.14*stria);
 vec3 pigment=mix(vec3(.43,.19,.105),vec3(1.06,.81,.40),.34+.55*fine+.11*stria);
 if(opacity<.003)discard;
 gl_FragColor=vec4(pigment,opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

function crustGeometry(fast) {
 const g=new T.SphereGeometry(1,112,64),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const ridge=.053*Math.sin(3.5*x+4.3*z)*Math.cos(3.7*y-2*z)+.017*Math.sin(11*x-3*y+2*fast);
   p.setXYZ(i,x*(1+ridge)*(fast?1.03:.94)+.07*y*y,y*(1+ridge)*.88,z*(1+ridge));
 }
 g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function grains(){
 let n=0xacab1597;
 const rng=()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);
 const p=[],size=[];
 for(let i=0;i<7200;i++){
   const a=2*Math.PI*rng(), y=2*rng()-1, h=Math.sqrt(1-y*y), shoulder=rng()<.71?0:1;
   const d=fronts[shoulder]*(.82+.18*rng()**.3);
   p.push(h*Math.cos(a)*d,y*d*.87,h*Math.sin(a)*d);
   size.push(.18+.82*rng()**4);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('grainSize',new T.Float32BufferAttribute(size,1));return g;
}
export function createNativeEffect({body,id,systemId,route,radius} = {}){
 if(id!==target.id || systemId!==target.system || route!==target.route || !body?.isObject3D || !(radius>0&&Number.isFinite(radius)) || live.has(body)) return null;
 const [core,coma,ion,dust]=body.children;
 if(core?.geometry?.type!=='IcosahedronGeometry'||coma?.geometry?.type!=='PlaneGeometry'||
    ion?.geometry?.type!=='CylinderGeometry'||dust?.geometry?.type!=='CylinderGeometry')return null;
 const old=coma.visible,group=new T.Group();group.name='Arrakis dust echo fronts';
 const shells=fronts.map((front,j)=>{
   const material=new T.ShaderMaterial({name:'Dust chord · '+j,side:T.FrontSide,transparent:true,depthWrite:false,depthTest:true,
     uniforms:{column:{value:1},fastFront:{value:j}},vertexShader:vertex,fragmentShader:fragment});
   const m=new T.Mesh(crustGeometry(j),material);m.scale.setScalar(front*radius);m.name='Arrakis '+(j?'fast':'slow')+' dust front';
   group.add(m);return m;
 });
 const material=new T.ShaderMaterial({name:'Fine ejecta scattered light',transparent:true,depthWrite:false,depthTest:true,
   uniforms:{brightness:{value:1}},vertexShader:`attribute float grainSize; varying float glow;
   void main(){glow=grainSize;vec4 p=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*p;gl_PointSize=clamp(.78+grainSize*32./max(5.,-p.z),.78,2.8);}`,
   fragmentShader:`uniform float brightness; varying float glow;
   void main(){float w=1.-smoothstep(.10,.50,length(gl_PointCoord-.5));gl_FragColor=vec4(.95,.69,.38,w*glow*brightness);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`});
 const cloud=new T.Points(grains(),material);group.add(cloud);body.add(group);coma.visible=false;
 let mode=0,closed=false;
 function getReadout(){if(closed)return null;return {mode,id,age:ages[mode],outerFront:shells[1].scale.x,innerFront:shells[0].scale.x,
   outerColumn:shells[1].material.uniforms.column.value,grains:cloud.geometry.attributes.position.count,
   label:'沙海冰彗 · 尘爆时相 '+(mode?'B / 扩展稀释':'A / 初始密壳')+' · 外锋 '+(shells[1].scale.x/radius).toFixed(2)+' R · 模型'};}
 function setMode(i){if(closed||!Number.isInteger(i)||i<0||i>=ages.length)return null;
   mode=i;const t=ages[i];shells.forEach((m,j)=>{m.scale.setScalar(fronts[j]*radius*t);
     m.material.uniforms.column.value=[.93,1.21][j]/(t*t);m.position.set(.07*j*radius*t,.10*j*radius*t,-.045*j*radius*t);});
   cloud.scale.setScalar(radius*t);material.uniforms.brightness.value=.86/(t*t);return getReadout();}
 function dispose(){if(closed)return;closed=true;group.removeFromParent();if(coma.parent===body)coma.visible=old;
   for(const o of group.children){o.geometry.dispose();o.material.dispose();}live.delete(body);}
 const api={toggle:()=>setMode(1-mode),setMode,getReadout,update(){},dispose};
 live.set(body,api);setMode(0);return api;
}
