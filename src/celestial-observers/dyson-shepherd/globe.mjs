import { INNER,OUTER,OBLATE,TAU_MAX,VIEWS,DEFAULT_SETTINGS,solarVector,normalizeSettings,opticalDepth,clamp,smooth } from './model.mjs';
import { ARTISAN_DETAIL_GLSL } from '../../scene/celestial-primitives.js';

const TAU_SIZE=1024,CW=1024,CH=512;
const TAU_DATA=new Uint8Array(TAU_SIZE*4);
for(let i=0;i<TAU_SIZE;i++){
 const r=INNER+(OUTER-INNER)*i/(TAU_SIZE-1);
 const h=Math.round(65535*opticalDepth(r)/TAU_MAX);
 TAU_DATA.set([h>>>8,h&255,0,255],i*4);
}
function hash(x,y,z){
 let t=Math.imul(x,19984799)^Math.imul(y,73003117)^Math.imul(z,90827807);
 t=Math.imul(t^(t>>>16),0x7feb352d);t=Math.imul(t^(t>>>15),0x846ca68b);
 return ((t^(t>>>16))>>>0)/0xffffffff;
}
const mix=(a,b,f)=>a+(b-a)*f;
function lattice(x,y,z){
 const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);
 const sx=smooth(0,1,x-X),sy=smooth(0,1,y-Y),sz=smooth(0,1,z-Z);
 const p=k=>mix(mix(hash(X,Y,k),hash(X+1,Y,k),sx),mix(hash(X,Y+1,k),hash(X+1,Y+1,k),sx),sy);
 return mix(p(Z),p(Z+1),sz);
}
const vortex=(lon,lat,a,b,wide,tall)=>{
 const x=Math.atan2(Math.sin(lon-a),Math.cos(lon-a))/wide,y=(lat-b)/tall;
 const r=Math.hypot(x,y);
 if(r>2.35)return 0;
 const th=Math.atan2(y,x)+1.82*Math.exp(-r*r*.61);
 return Math.exp(-r*r*.86)*(.15*Math.cos(11*r-3*th)+.26*Math.exp(-Math.pow((r-.69)/.23,2))-.15*Math.exp(-r*r*12));
};
let clouds;
function cloudRaster(){
 if(clouds)return clouds;
 const d=new Uint8Array(CW*CH*4);
 for(let j=0;j<CH;j++){
  const lat=((j+.5)/CH-.5)*Math.PI,y=Math.sin(lat),p=Math.cos(lat);
  for(let i=0;i<CW;i++){
   const lon=((i+.5)/CW-.5)*2*Math.PI,x=Math.sin(lon)*p,z=Math.cos(lon)*p;
   const coarse=lattice(x*5,y*19+14,z*5);
   const jet=lattice(x*15,y*72-2,z*15),veil=lattice(x*54-3,y*154,z*54+11);
   const adv=lat+.019*Math.sin(lon*3+.35+lat*11.)+.021*(coarse-.5)+.013*Math.sin(6*lon-lat*11)*Math.cos(5*lat);
   const wave=.13*Math.cos(adv*23+.72*Math.sin(lat*8))+.055*Math.sin(adv*53+.22)+.035*Math.cos(adv*109+.2);
   const turb=vortex(lon,lat,-.47,.26,.29,.12)+vortex(lon,lat,1.17,-.34,.24,.095)+.55*vortex(lon,lat,2.57,.46,.27,.11);
   const ivory=clamp(.62+wave+.22*(jet-.5)+.066*(veil-.5)+turb);
   const satin=clamp(.30+.19*Math.cos(adv*17-1.3)+.16*(coarse-.5)+.34*smooth(.71,1.42,Math.abs(lat)));
   const tint=clamp(.48+wave*1.5-.45*satin);
   const c=[mix(mix(.202,.737,ivory),mix(.231,.739,ivory),satin),
    mix(mix(.084,.509,ivory),mix(.137,.621,ivory),satin),
    mix(mix(.046,.315,ivory),mix(.094,.542,ivory),satin)*(1-.12*tint)];
   const k=(j*CW+i)*4;
   d[k]=Math.round(255*clamp(c[0]));d[k+1]=Math.round(255*clamp(c[1]));d[k+2]=Math.round(255*clamp(c[2]));d[k+3]=255;
  }
 }
 clouds=d;return d;
}

const V=`
uniform float unitRadius;
varying vec3 vP,vN,vEye;
void main(){
 vP=position/unitRadius;
 vN=normal;
 vec3 eye=cameraPosition-modelMatrix[3].xyz;
 vEye=vec3(dot(eye,normalize(modelMatrix[0].xyz)),dot(eye,normalize(modelMatrix[1].xyz)),dot(eye,normalize(modelMatrix[2].xyz)))/unitRadius;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const TAU=`
uniform sampler2D ringField;
uniform vec3 localSun;
varying vec3 vP,vN,vEye;
const float INNER=${INNER}, OUTER=${OUTER}, F=${OBLATE};
float tau(float r){
 if(r<INNER||r>OUTER)return 0.;
 vec2 code=texture2D(ringField,vec2((r-INNER)/(OUTER-INNER),.5)).rg;
 return ${TAU_MAX}*(code.r*(65280./65535.)+code.g*(255./65535.));
}`;
const SURFACE=`
${TAU}
${ARTISAN_DETAIL_GLSL}
uniform sampler2D bandMap;
void main(){
 vec3 n=normalize(vN),L=normalize(localSun),V=normalize(vEye-vP);
 vec3 q=normalize(vec3(vP.x,vP.y/F,vP.z));
 vec2 uv=vec2(atan(q.x,q.z)/(2.*3.14159265359)+.5,asin(clamp(q.y,-1.,1.))/3.14159265359+.5);
 vec3 baseClouds=texture2D(bandMap,uv).rgb;
 // 叠加多频 3D 涡旋丝绸氨云细节，彻底消除低分贴图模糊
 vec3 sw=q+artWarp(q*vec3(1.0,2.4,1.0))*.09;
 float meso=artStone(sw*vec3(6.5,18.0,6.5)+2.2)-.5;
 float curl=artN3(sw*vec3(18.0,46.0,18.0)+meso*2.4)-.5;
 float silk=artN3(sw*vec3(42.0,112.0,42.0)+curl*2.0)-.5;
 float bandWave=sin(q.y*34.+meso*3.8)*.5+.5;
 vec3 cream=vec3(.92,.83,.68), amber=vec3(.56,.31,.15), indigoPole=vec3(.12,.18,.28);
 vec3 clouds=mix(baseClouds,mix(amber,cream,smoothstep(.16,.84,bandWave+curl*.45+silk*.28)),.42);
 clouds=mix(clouds,indigoPole,smoothstep(.74,.96,abs(q.y)+meso*.08)*.55);
 clouds*=.88+.24*smoothstep(-.22,.26,silk+curl*.55);

 float ndl=dot(n,L);
 float mu=max(0.,ndl),v=max(0.,dot(n,V)), shade=1.;
 if(vP.y*L.y<0.){
  vec2 crossXZ=vP.xz-vP.y*L.xz/L.y;
  float depth=tau(length(crossXZ));
  shade=exp(-depth/max(.18,abs(L.y)));
 }
 float scattering=.032+.068*smoothstep(-.20,.18,ndl);
 float light=scattering+1.30*pow(mu,.74)*mix(.06,1.,shade);
 float limb=pow(1.-v,3.4);
 vec3 color=clouds*light*mix(.68,1.,pow(v,.28));
 color+=vec3(.68,.78,.94)*limb*(.08+.68*mu)*(.36+.64*shade)*.65;
 color+=vec3(.96,.68,.36)*limb*(.04+.32*mu)*(.36+.64*shade)*.45;
 color+=vec3(.028,.020,.016)*pow(1.-v,2.2)*(1.-mu);
 gl_FragColor=vec4(max(color,vec3(0.)),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const RING=`
${TAU}
uniform float densityOnly;
void main(){
 float r=length(vP.xz), t=tau(r);
 if(t<.003)discard;
 vec3 L=normalize(localSun), V=normalize(vEye-vP);
 float path=max(.11,abs(V.y)), intercept=1.-exp(-t/path);
 vec3 q=vec3(vP.x,0.,vP.z), e=vec3(L.x,L.y/F,L.z);
 float travel=-dot(q,e)/dot(e,e);
 float nearPass=length(q+max(0.,travel)*e);
 float illum=smoothstep(.976,1.016,nearPass);
 float phase=.82+.32*pow(max(0.,dot(-L,V)),2.0);
 vec3 band=mix(vec3(.86,.66,.42),vec3(.74,.80,.88),smoothstep(1.56,2.34,r));
 band=mix(band,vec3(.94,.80,.58),.30+.20*cos(68.*r)+.14*cos(178.*r));
 float reflect=phase*(.64+.58*sqrt(min(1.,t)));
 float litFace=(L.y*V.y>0.)?1.:.46;
 vec3 appearance=band*reflect*litFace*(.048+1.06*illum)+vec3(.016,.022,.034)*(1.-illum);
 float alpha=.95*intercept;
 if(densityOnly>.5){
  float qd=smoothstep(0.,1.23,t);
  appearance=mix(vec3(.095,.42,.58),vec3(.98,.62,.245),qd);
  alpha=clamp(.28+.65*intercept,.0,.96)*smoothstep(.004,.025,t);
 }
 gl_FragColor=vec4(appearance,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function texture(T,data,w,h,wrap=false){
 const t=new T.DataTexture(data,w,h,T.RGBAFormat,T.UnsignedByteType);
 t.minFilter=T.LinearFilter;t.magFilter=T.LinearFilter;
 if(wrap)t.wrapS=T.RepeatWrapping;
 t.needsUpdate=true;return t;
}
export function makeShepherdGlobe(T,radius){
 const table=texture(T,TAU_DATA,TAU_SIZE,1), clouds=texture(T,cloudRaster(),CW,CH,true);
 const light=new T.Vector3(...solarVector(DEFAULT_SETTINGS.az));
 const shared={unitRadius:{value:radius},ringField:{value:table},localSun:{value:light}};
 const geometry=new T.SphereGeometry(radius,150,100);
 geometry.scale(1,OBLATE,1);
 const sphere=new T.ShaderMaterial({vertexShader:V,fragmentShader:SURFACE,uniforms:{...shared,bandMap:{value:clouds}}});
 sphere.addEventListener('dispose',()=>{clouds.dispose();table.dispose();});
 const mesh=new T.Mesh(geometry,sphere);
 const g=new T.PlaneGeometry(radius*OUTER*2.01,radius*OUTER*2.01);
 g.rotateX(-Math.PI/2);
 const mat=new T.ShaderMaterial({vertexShader:V,fragmentShader:RING,uniforms:{...shared,densityOnly:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
 const ring=new T.Mesh(g,mat);
 ring.name='shepherd-physical-division';mesh.add(ring);mesh.userData.shepherdGlobe=true;
 return mesh;
}
export function frameShepherdOrbit(T,stage,{originX,originZ,aspect}){
 const giant=stage?.primary,ring=giant?.getObjectByName('shepherd-physical-division');
 if(!giant?.userData.shepherdGlobe||!ring)return false;
 const R=stage.scale.radius,o={...DEFAULT_SETTINGS}, orientation=new T.Quaternion();
 let ratio=aspect;
 const orient=()=>{
  const view=VIEWS[o.view], narrow=1-T.MathUtils.smoothstep(ratio,.61,1.23);
  giant.rotation.set(view.tilt,view.yaw,view.roll,'YXZ');
  giant.position.set(originX-.055*(1-narrow)*R,.065*R,originZ-R*(view.range+narrow*.80));
 };
 stage.frameParent=next=>{ratio=next;orient();};
 const set=partial=>{
  Object.assign(o,normalizeSettings({...o,...partial}));
  giant.material.uniforms.localSun.value.set(...solarVector(o.az));
  ring.material.uniforms.densityOnly.value=Number(o.density);
  orient();return {...o};
 };
 const original=stage.update;
 stage.update=(...args)=>{
  orientation.copy(giant.quaternion);
  try{return original?.apply(stage,args);}finally{giant.quaternion.copy(orientation);}
 };
 stage.shepherdDivision={settings:()=>({...o}),set,reset:()=>set(DEFAULT_SETTINGS)};
 set(DEFAULT_SETTINGS);return true;
}
export function shepherdFov(stage,first,aspect){
 const view=stage?.shepherdDivision?.settings().view;
 if(!view)return null;
 const f=VIEWS[view].fov, narrow=1-clamp((aspect-.46)/.75);
 return f+35*narrow+(first?0:1.4);
}
