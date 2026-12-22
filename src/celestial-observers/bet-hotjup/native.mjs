import * as T from 'three';
import {vertices,indices} from './packed-wind.mjs';
export const ID='bet-hotjup',SYS='betelgeuse-supergiant',ROUTE='deep-approach:'+ID;
export const EXTENT=Object.freeze([1.8,5.4]); // axial reach, centre to last visible filament in model radii
const TAU=2*Math.PI, z=new T.Vector3(0,0,1), owned=new WeakSet();
const clip=x=>Math.max(0,Math.min(1,x)), smooth=x=>clip(x)**2*(3-2*clip(x));
function rng(){let s=281329;return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);}
// Azimuth is around the anti-stellar axis. A filament has open edges and an
// independent interval in the wake; there is NO revolving skin at any radius.
export function streamPoint(t,turn,width,tip,seed,rad=1){
 const bend=smooth(t);const ang=turn+.55*t+.18*Math.sin(6*t+seed)*t+.24*Math.sin(3.4*t+seed*1.7)*t;
 const span=rad*(1.033-.86*smooth(t*.96))+.053*Math.sin(10*t+seed)*Math.sin(t*Math.PI);
 const sway=.38*tip*t*t+.11*tip*Math.sin(t*3.6)*t;
 const spread=t*t*Math.sqrt(t)*(.43+.19*tip),dx=spread*(.57*Math.sin(2.31*seed)+.16*Math.sin(7*t+1.32*seed)),dy=spread*(.62*Math.cos(1.8*seed)+.22*Math.sin(9*t+seed));
 return [(span+width)*Math.cos(ang)+sway+.085*Math.sin(t*8+seed)*bend+dx,
 (span+width)*Math.sin(ang)-.20*tip*t*t+.09*tip*t*Math.sin(5*t+seed*.2)+dy,tip*t];
}
const vs=`attribute vec3 longPosition;attribute vec4 dye;attribute vec2 fades;varying vec4 vDye;varying vec2 vEdge;uniform float extension;
void main(){vEdge=fades;vDye=dye;gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(position,longPosition,extension),1.);}`;
const fs=`varying vec4 vDye;varying vec2 vEdge;void main(){float feather=1.-smoothstep(.035,1.,abs(vEdge.x));float a=vDye.a*feather*vEdge.y;if(a<.003)discard;gl_FragColor=vec4(vDye.rgb,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function geometry(r){
 const p=[],lp=[],dye=[],fades=[],ix=[],rnd=rng();
 // Each ribbon has a centre ridge and two feathered edges. Stable buffers
 // include both complete shapes: switching only changes a scalar uniform.
 function strip(n,fn){let base=p.length/3;for(let i=0;i<=n;i++)for(let j=0;j<3;j++){
 const [a,b,c,alpha,mask]=fn(i/n,j-1);p.push(...a.map(x=>x*r));lp.push(...b.map(x=>x*r));dye.push(...c,alpha);fades.push(j-1,mask);
 if(i<n&&j<2){let k=base+i*3+j;ix.push(k,k+3,k+1,k+1,k+3,k+4);}
 }}
 // Localised terminator light, drawn only in broken longitudinal arcs.
 // Thin radial variation brings the light just above the unmodified cloud tops.
 for(let k=0;k<12;k++){
 const seg=i=>i*TAU/12+.13*Math.sin(i*TAU/6)+.042*Math.sin(i*TAU/3),ang=seg(k),len=(seg(k+1)-ang)*(.65+.32*rnd()),h=.009+rnd()*.009;
 strip(18,(t,e)=>{const a=ang+len*t,rad=1.023+.004*Math.sin(t*10+k)+h*e;
 const pos=[rad*Math.cos(a),rad*Math.sin(a),.012*Math.sin(9*t+k)+.022*e];
 return [pos,pos,[1,.55,.25],.66,Math.sin(Math.PI*t)**.61*(.65+.35*Math.cos(3*a-.4)**2)];});
 }
 // Individual detached strata immediately downwind. Varying interval and
 // azimuth leave large windows through to the star field / underlying globe.
 for(let k=0;k<24;k++){
 const ang=rnd()*TAU,span=.15+rnd()*.5,start=.023+.27*rnd(),w=.025+.062*rnd(),a0=.12+.17*rnd();
 strip(18,(t,e)=>{const a=ang+span*t,rad=1.038+.10*Math.sin(t*Math.PI)+start*.24+w*e;
 const pos=[rad*Math.cos(a),rad*Math.sin(a),start+.15*t+.035*Math.sin(t*5+k)];
 return [pos,pos,[.75,.31,.18],a0,Math.sin(Math.PI*t)**.75];});
 }
 // Three open stream families originate on different sides of the limb,
 // shear downwind and lose definition. Broad wisps contain fine neighbouring
 // strands; alternating empty spaces prevent a closed or tubular silhouette.
 // Diffuse downwind knots: short, soft feathers, not full sheets around the body.
 for(let k=0;k<47;k++){
 const fam=k%3,ang=[.27,2.5,4.7][fam]+(rnd()-.5)*1.5,seed=rnd()*5,start=.015+.68*rnd(),end=Math.min(.99,start+.11+.27*rnd()),base=.69+.36*rnd(),w=.09+.19*rnd(),slant=(rnd()-.5)*3.3;
 const c=fam===0?[.82,.32,.15]:fam===1?[.65,.28,.24]:[.43,.22,.35];
 strip(16,(u,e)=>{const t=start+(end-start)*u,env=Math.sin(Math.PI*u),w2=w*(.57+.60*t)*(.36+.64*env),ang2=ang+.18*Math.sin(8*t+seed);
 const pos=tip=>streamPoint(t,ang2+e*w2*slant,e*w2,tip,seed,base);
 return [pos(EXTENT[0]),pos(EXTENT[1]),c,.235*(1-.68*t)*Math.exp(-1.8*t*t),env**1.3*(.44+.56*Math.sin(9*u+seed)**2)];});
 }
 for(let k=0;k<102;k++){
 const family=k%3,band=k%11===0,seed=rnd()*5,ang=[.23,2.55,4.55][family]+(rnd()-.5)*1.62;
 const start=k<9?0:rnd()**1.5*.60,end=k===0?1:Math.min(.994,start+.12+.65*rnd()),rad=.8+.26*rnd();
 const w=band?.075+.045*rnd():.011+.041*rnd(),strength=band?.12+.095*rnd():.12+.21*rnd();
 const c=family===0?[.93,.43,.20]:family===1?[.68,.30,.27]:[.51,.31,.49];
 // Give the feathers appreciable projected thickness at arbitrary camera angles
 // by moving their edges in both radius and azimuth.
 const slant=(rnd()-.5)*3.4;
 strip(band?30:24,(u,e)=>{const t=start+(end-start)*u,mask=Math.sin(Math.PI*u)**.62, w2=w*(.45+1.2*t)*(.45+.55*mask);
 const pos=tip=>streamPoint(t,ang+e*w2*slant,w2*e,tip,seed,rad);
 const broad=.65+.35*Math.sin(17*t+seed+Math.sin(17*t+seed))**2, eddy=.5+.5*Math.sin(11.5*t+2.0*seed+2.4*Math.sin(5*t+seed)),fade=(.23+.77*smooth((eddy-.13)/.66))*(1-.64*t)*Math.exp(-2.25*t*t)*mask*broad;
 return [pos(EXTENT[0]),pos(EXTENT[1]),c,strength,fade];});
 }
 const g=new T.BufferGeometry();
 for(const [name,array,size] of [['position',p,3],['longPosition',lp,3],['dye',dye,4],['fades',fades,2]])g.setAttribute(name,new T.Float32BufferAttribute(array,size));
 g.setIndex(ix);g.boundingSphere=new T.Sphere(new T.Vector3(0,0,2.5*r),4.7*r);return g;
}

// The authoring stream curves above are evaluated OFFLINE. On first target
// entry use one prepacked interleaved array and one index buffer, not thousands
// of trig calls and short-lived JS arrays. No GPU resource lives past exit.
let packed,ixPacked;
let lookup;
function decode(s){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
 if(!lookup){lookup=new Uint8Array(128);const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';for(let i=0;i<64;i++)lookup[alphabet.charCodeAt(i)]=i;}
 const n=(s.length>>>2)*3-(s.endsWith('==')?2:s.endsWith('=')?1:0),out=new Uint8Array(n);
 for(let i=0,j=0;i<s.length;i+=4){const v=lookup[s.charCodeAt(i)]<<18|lookup[s.charCodeAt(i+1)]<<12|lookup[s.charCodeAt(i+2)]<<6|lookup[s.charCodeAt(i+3)];
 out[j++]=v>>>16;if(j<n)out[j++]=v>>>8;if(j<n)out[j++]=v;}
 return out;
}
export function preparedGeometry(){
 const v=packed??=new Int16Array(decode(vertices).buffer),ix=ixPacked??=new Uint16Array(decode(indices).buffer);
 const b=new T.InterleavedBuffer(v,12),g=new T.BufferGeometry();
 for(const [name,size,offset] of [['position',3,0],['longPosition',3,3],['dye',4,6],['fades',2,10]])g.setAttribute(name,new T.InterleavedBufferAttribute(b,size,offset,true));
 g.setIndex(new T.BufferAttribute(ix,1));g.boundingSphere=new T.Sphere(new T.Vector3(0,0,2.5/6),4.7/6);return g;
}
export function createNativeEffect({body,id,radius,systemId,route}={}){
 const light=body?.userData?.sunDir;
 if(id!==ID||systemId!==SYS||route!==ROUTE||!body?.userData?.planetBody?.isMesh||!light?.isVector3||light.lengthSq()<1e-9||!Number.isFinite(radius)||radius<=0||owned.has(body))return null;
 const g=preparedGeometry(),u={extension:{value:0}},m=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:u,side:T.DoubleSide,transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending});m.forceSinglePass=true;
 const plume=new T.Mesh(g,m),axis=new T.Vector3(),q=new T.Quaternion();plume.scale.setScalar(radius*6);plume.renderOrder=3;plume.name='Terminator and open helium-wind streams';body.add(plume);owned.add(body);
 let mode=0,dead=false;body.userData.escapeWakeDrawRevision=1;
 function update(){if(!dead){body.getWorldQuaternion(q);axis.copy(light).normalize().negate().applyQuaternion(q.invert());plume.quaternion.setFromUnitVectors(z,axis);}}
 const getReadout=()=>dead?null:{mode,tipRp:EXTENT[mode],axis:axis.toArray(),label:'虚构 · 晨昏边缘 / 下风逸流 · '+(mode?'延展':'紧致')+' '+EXTENT[mode].toFixed(1)+' Rₚ（模型）'};
 function setMode(k){if(dead||!(k===0||k===1))return null;if(mode!==k){u.extension.value=mode=k;body.userData.escapeWakeDrawRevision++;}return getReadout();}
 function dispose(){if(dead)return;dead=true;delete body.userData.escapeWakeDrawRevision;plume.removeFromParent();g.dispose();m.dispose();owned.delete(body);}
 update();return {update,getReadout,setMode,toggle:()=>setMode(1-mode),resetDefault:()=>setMode(0),dispose};
}
