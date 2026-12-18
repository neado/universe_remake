import * as T from 'three';
import {nucleus,emission} from './sources.mjs';
import {fragments,point} from './flow.mjs';
export const target=Object.freeze({id:'arr-comet',system:'arrakis-dune',route:'deep-approach:arr-comet'});
export const ages=Object.freeze([1,1.72]);
const live=new WeakMap(),fronts=[1.35,2.15];
const noise=`float H(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
float N(vec2 p){vec2 i=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(H(i),H(i+vec2(1,0)),b.x),mix(H(i+vec2(0,1)),H(i+vec2(1)),b.x),b.y);}`;
function ribbon(j){
 const pos=[],tex=[],idx=[];const nu=65,nv=16;
 for(const [lo,hi] of fragments){const start=pos.length/3;
  for(let u=0;u<=nu;u++){const t=u/nu,theta=lo+(hi-lo)*t;for(let v=0;v<=nv;v++){
    const s=v/nv;pos.push(...point(j,theta,2*s-1));tex.push(theta,s,t);
    if(u<nu&&v<nv){const a=start+u*(nv+1)+v,b=a+nv+1;idx.push(a,b,a+1,b,b+1,a+1);}
  }}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('dust',new T.Float32BufferAttribute(tex,3));g.setIndex(idx);
 const mat=new T.ShaderMaterial({uniforms:{column:{value:1},layer:{value:j}},transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:`attribute vec3 dust;varying vec3 p;void main(){p=dust;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 p;uniform float column,layer;`+noise+`
 void main(){float a=p.x,y=p.y;vec2 q=vec2(a*5.+19.*layer,y*1.8);
 float broad=N(q),grain=N(q*3.7+2.*broad),fine=N(q*11.+grain);
 float stripe=y-.60-.14*sin(a*4.+layer)-.085*(2.*grain-1.);
 float limb=exp(-24.*stripe*stripe)+.42*exp(-130.*(stripe+.32)*(stripe+.32));
 float wind=.18+.82*smoothstep(.15,.85,.49*broad+.35*grain+.16*fine);
 float ends=smoothstep(0.,.15,p.z)*smoothstep(0.,.16,1.-p.z);
 float edge=smoothstep(0.,.16,y)*smoothstep(0.,.2,1.-y);
 float strands=.40+.60*pow(.5+.5*cos(30.*y+7.*N(vec2(a*4.,layer+3.)) +3.*grain),2.);
 float od=column*1.8*limb*wind*strands*edge*ends;
 if(od<.007)discard;
 vec3 color=mix(mix(vec3(.32,.17,.08),vec3(.77,.56,.34),grain),mix(vec3(.17,.21,.23),vec3(.77,.75,.64),grain),layer);gl_FragColor=vec4(color,1.-exp(-od));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const m=new T.Mesh(g,mat);m.renderOrder=5+j;return m;
}
function particulate(){
 let seed=373259;const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const p=[],sizes=[],hues=[];
 for(let n=0;n<7200;n++){
  const j=rand()<.63?0:1,t=(rand()-.5)*2.83,s=(rand()+rand()+rand()-1.5)*.81,z=point(j,t,s);
  // Mixed-speed particles join the vent to its lifted, torn wavefront.
  const k=rand()<.63?.27+.73*rand()**.84:.92+.12*rand(),front=fronts[j];
  p.push(front*(z[0]*k+.048*(rand()-.5)),front*z[1]*k,front*(z[2]*k+.17*(rand()-.5)));sizes.push(.009+.036*rand()**2);hues.push(rand());
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('width',new T.Float32BufferAttribute(sizes,1));g.setAttribute('tint',new T.Float32BufferAttribute(hues,1));
 return new T.Points(g,new T.ShaderMaterial({transparent:true,depthTest:true,depthWrite:false,uniforms:{brightness:{value:1}},
 vertexShader:`attribute float width,tint;varying float v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(width*700.*length(modelViewMatrix[0].xyz)/max(.01,-p.z),1.,22.);v=tint;}`,
 fragmentShader:`varying float v;uniform float brightness;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>=1.)discard;gl_FragColor=vec4(mix(vec3(.55,.40,.31),vec3(.87,.79,.66),v),brightness*(.06+.15*v)*exp(-4.*d*d)*(1.-smoothstep(.6,1.,d)));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}));
}
export function createNativeEffect({body,id,systemId,route,radius}={}){
 if(id!==target.id||systemId!==target.system||route!==target.route||!body?.isObject3D||!(radius>0&&Number.isFinite(radius))||live.has(body))return null;
 const [core,coma,ion,dust]=body.children;
 if(core?.geometry?.type!=='IcosahedronGeometry'||coma?.geometry?.type!=='PlaneGeometry'||ion?.geometry?.type!=='CylinderGeometry'||dust?.geometry?.type!=='CylinderGeometry')return null;
 const old=coma.visible,scale=core.scale.clone();core.scale.multiplyScalar(1.67);
 const oldGeo=core.geometry,oldMat=core.material,oldTails=[ion.visible,dust.visible],stone=nucleus(core,radius);
 core.geometry=stone.g;core.material=stone.mat;ion.visible=dust.visible=false;const feed=emission(core,ion,dust,radius);
 const group=new T.Group(),shells=[ribbon(0),ribbon(1)],cloud=particulate();group.add(...shells,cloud,feed.obj);body.add(group);coma.visible=false;
 cloud.renderOrder=7;group.name='Arrakis: vent lobe and open fronts';let mode=0,closed=false;
 function getReadout(){if(closed)return null;return {mode,id,age:ages[mode],outerFront:shells[1].scale.x,innerFront:shells[0].scale.x,outerColumn:shells[1].material.uniforms.column.value,grains:cloud.geometry.attributes.position.count,openStrips:2*fragments.length,label:'沙海冰彗 · '+(mode?'B 晚期扩展':'A 初期喷发')+' · 外锋尺度 '+(shells[1].scale.x/radius).toFixed(2)+' R · 虚构模型'};}
 function setMode(i){if(closed||!Number.isInteger(i)||i<0||i>=ages.length)return null;mode=i;const t=ages[i];feed.uniforms.age.value=t;feed.sync();shells.forEach((m,j)=>{m.scale.setScalar(fronts[j]*radius*t);m.material.uniforms.column.value=[.93,1.21][j]/(t*t);});cloud.scale.setScalar(radius*t);cloud.material.uniforms.brightness.value=.95/(t*t);return getReadout();}
 function dispose(){if(closed)return;closed=true;group.removeFromParent();if(coma.parent===body)coma.visible=old;if(core.parent===body){core.scale.copy(scale);core.geometry=oldGeo;core.material=oldMat;}stone.g.dispose();stone.mat.dispose();ion.visible=oldTails[0];dust.visible=oldTails[1];
 for(const o of group.children){o.geometry.dispose();o.material.dispose();}live.delete(body);}
 const api={toggle:()=>setMode(1-mode),resetDefault:()=>setMode(0),setComparison:on=>setMode(on?1:0),setMode,getReadout,update:feed.sync,dispose};live.set(body,api);setMode(0);return api;
}
