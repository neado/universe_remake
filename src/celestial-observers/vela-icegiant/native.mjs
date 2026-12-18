import * as T from 'three';
import {id,systemId,route,basis,ray,ridges,cloudSample} from './geometry.mjs';
import {globeVertex,globeFragment,cloudVertex,cloudFragment} from './atmosphere.mjs';
const owners=new WeakSet();
export function active(s){const d=s?.wonderDive;return !!(d?.active&&d.bodyId===id&&d.systemId===systemId&&s.currentSystemId===systemId&&s.wonderMeshes?.some(w=>w.spec?.id===id&&owners.has(w.mesh)));}
export function hold(s){const h=s.nativeObservationHold,d=s.wonderDive;if(!h||!d?.active||d!==h.dive||!d.paused||d.bodyId!==id||d.systemId!==systemId||s.currentSystemId!==systemId||s.warpState!=='idle')return false;
if(h.velaCapPhase!==d.u){h.velaCapPhase=d.u;return false;}const t=s.clock.elapsedTime;s.clock.getDelta();s.clock.elapsedTime=t;return s.renderSnapshotFrame();}
function texture(){let q=121610910;const raw=new Uint8Array(256*256);for(let i=0;i<raw.length;i++){q^=q<<13;q^=q>>>17;q^=q<<5;raw[i]=(q>>>9)&255;}
const t=new T.DataTexture(raw,256,256,T.RedFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;}
function curtain(r){const pos=[],cap=[],dye=[],ix=[];let top=0;
for(const ridge of ridges){const base=cap.length;for(let i=0;i<=96;i++)for(let j=0;j<=12;j++){const t=i/48-1,v=j/6-1,[a,b,h,ripple]=cloudSample(ridge,t,v);
 pos.push(...ray(T,a,b).multiplyScalar(r).toArray());cap.push(h);top=Math.max(top,h);
 const l=(.47+.38*ripple+.20*v)*(.58+.42*(1-Math.abs(v)));dye.push(l,ripple,Math.pow(Math.max(0,1-t*t),.54)*Math.pow(Math.max(0,1-v*v),.90));
 if(i<96&&j<12){const x=base+i*13+j;ix.push(x,x+13,x+1,x+1,x+13,x+14);}}}
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('cap',new T.Float32BufferAttribute(cap,1));g.setAttribute('dye',new T.Float32BufferAttribute(dye,3));g.setIndex(ix);g.computeBoundingSphere();g.boundingSphere.radius*=1+top;return {g,top};}
export function createNativeEffect(ctx={}){const {body,radius}=ctx;if(ctx.id!==id||ctx.systemId!==systemId||ctx.route!==route||!(radius>0)||!Number.isFinite(radius)||!body?.isObject3D||owners.has(body))return null;
const mesh=body.userData.planetBody,sun=body.userData.sunDir;if(!mesh?.isMesh||!sun?.isVector3)return null;
const {X,Y,Z}=basis(T),grain=texture(),{g,top}=curtain(radius),U={center:{value:new T.Vector3()},sun:{value:new T.Vector3()},bx:{value:X},by:{value:Y},bz:{value:Z},grain:{value:grain},strength:{value:1}};
const mat=new T.ShaderMaterial({name:'Vela: anticyclone and turbulent wake',uniforms:U,vertexShader:globeVertex,fragmentShader:globeFragment});
const cm=new T.ShaderMaterial({name:'Vela: methane cloud topography',uniforms:U,vertexShader:cloudVertex,fragmentShader:cloudFragment,transparent:true,depthWrite:false,side:T.DoubleSide});
const cap=new T.Mesh(g,cm);cap.name='VelaCompanionCloudBanks';cap.renderOrder=6;const rb=body.userData.planetBody,old=rb.material,undo=[];
body.traverse(o=>{if(o===rb||!o.isMesh)return;if(o.name==='PlanetaryDynamicCloudShell'||o.name==='PlanetaryPolarAuroraShell'){const v=o.visible;o.visible=false;undo.push(()=>{o.visible=v});}
const src=o.material;if(o.geometry?.type==='RingGeometry'&&src?.uniforms?.uRingTint&&src.fragmentShader.includes('#include <tonemapping_fragment>')){
const m=src.clone();m.uniforms=src.uniforms;m.fragmentShader=m.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.a *= .36; gl_FragColor.rgb *= vec3(.51,.57,.62);\n#include <tonemapping_fragment>');o.material=m;undo.push(()=>{if(o.material===m)o.material=src;m.dispose();});}});
body.add(cap);rb.material=mat;owners.add(body);let mode=0,closed=false;const quat=new T.Quaternion();
function update(){if(closed)return;body.getWorldPosition(U.center.value);body.getWorldQuaternion(quat);cap.quaternion.copy(quat.invert());U.sun.value.copy(sun).normalize();}
function getReadout(){return closed?null:{mode,ridges:ridges.length,vertices:g.attributes.position.count,cloudReliefRatio:Number((top*U.strength.value).toFixed(5)),strength:U.strength.value,physicalLayer:cap.parent===body,label:mode?'低凝结态 · 伴云下沉，暗涡保留':'高凝结态 · 隆起的甲烷伴云，沿暗涡边缘巡飞'};}
function setMode(m){if(closed||(m!==0&&m!==1))return null;mode=m;U.strength.value=m?.15:1;return getReadout();}
function dispose(){if(closed)return;closed=true;if(rb.material===mat)rb.material=old;cap.removeFromParent();for(const fn of undo)fn();owners.delete(body);g.dispose();mat.dispose();cm.dispose();grain.dispose();}
update();return {update,getReadout,dispose,setMode,resetDefault:()=>setMode(0),toggle:()=>setMode(1-mode)};}
