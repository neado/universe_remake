import {tips,centreLon,wakeMaps} from './wake.mjs';
import * as T from 'three';
import {epochs,flow,displacement} from './model.mjs';
import {vertexShader,fragmentShader} from './shaders.mjs';
import {packedDeck} from './coefficients.mjs';
const active=new WeakSet(),shells=new Set(['PlanetaryDynamicCloudShell','PlanetaryPolarAuroraShell']);
let map=null,loaded=false;
function coefficients(){
 if(!map){
  if(typeof document!=='undefined'){
   map=new T.TextureLoader().load(packedDeck,()=>{loaded=true;});map.wrapS=T.RepeatWrapping;map.generateMipmaps=true;
   map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.colorSpace=T.NoColorSpace;
  }else map=new T.DataTexture(new Uint8Array([100,124,0,255]),1,1);
 }
 return map;
}
export function replacesStockFlyby(s){const d=s?.wonderDive;return d?.active&&d.bodyId==='ori-gas'&&d.systemId==='ancient-gate'&&s.currentSystemId===d.systemId&&!s.skyPass&&s.warpState==='idle'&&s.wonderMeshes.some(i=>i.spec.id===d.bodyId&&active.has(i.mesh));}
export function createNativeEffect({body,id,radius,systemId,route}={}){
 if(id!=='ori-gas'||systemId!=='ancient-gate'||route!=='deep-approach:ori-gas'||!body?.isObject3D||active.has(body)||!(radius>0&&Number.isFinite(radius)))return null;
 const sphere=body.userData.planetBody,light=body.userData.sunDir;
 if(!sphere?.isMesh||!sphere.parent||!light?.isVector3||!light.lengthSq())return null;
 const previous=sphere.material,prevRender=sphere.onBeforeRender,hidden=sphere.parent.children.filter(x=>shells.has(x.name)).map(x=>[x,x.visible]),rings=[];
 // Reduce only the reflected radiance of this body's rings. Host updates, occlusion and actual ring positions never depend on epoch.
 body.traverse(o=>{const src=o.material;if(o.geometry?.type==='RingGeometry'&&src?.uniforms?.uRingTint&&src.uniforms.uPlanetR&&src.fragmentShader.includes('#include <tonemapping_fragment>')){
  const m=src.clone();m.uniforms=src.uniforms;m.fragmentShader=src.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.rgb *= vec3(.36,.41,.46);\n#include <tonemapping_fragment>');rings.push([o,src,m]);o.material=m;
 }});
 const [wake0,wake1]=wakeMaps(T);
 const uniforms={wake0:{value:wake0},wake1:{value:wake1},wakeLon:{value:new T.Vector2(centreLon(tips[0],0),centreLon(tips[1],0))},epoch:{value:0},flow:{value:new T.Vector3(...flow)},star:{value:new T.Vector3()},eyeLocal:{value:new T.Vector3()},deck:{value:coefficients()},origin:{value:0},ready:{value:+loaded}};
 const mat=new T.ShaderMaterial({name:'Stargate | split eyewall and high filaments',uniforms,vertexShader,fragmentShader});
 const inv=new T.Matrix3();let mode=0,closed=false;
 function setMode(n){if(closed||!Number.isInteger(n)||n<0||n>=epochs.length)return false;mode=n;const h=epochs[n];uniforms.epoch.value=h;uniforms.wakeLon.value.set(centreLon(tips[0],h),centreLon(tips[1],h));return true;}
 function update(){if(closed)return;sphere.updateWorldMatrix(true,false);uniforms.star.value.copy(light).applyMatrix3(inv.setFromMatrix4(sphere.matrixWorld).invert()).normalize();uniforms.ready.value=+loaded;}
 function getReadout(){if(closed)return null;const h=uniforms.epoch.value,n=+displacement(18,h).toFixed(2),s=+displacement(-28,h).toFixed(2),fmt=x=>(x>0?'+':'')+x.toFixed(1)+'°';
  return {mode,elapsedModelHours:h,northDegrees:n,southDegrees:s,material:mat.name,cloudDeckReady:loaded,ringShadowEpochIndependent:true,label:'云带测风 · T+'+h+' h ｜ 北纬18° '+fmt(n)+' / 南纬28° '+fmt(s)+' · 模型'};}
 active.add(body);sphere.material=mat;hidden.forEach(([x])=>{x.visible=false;});update();
 uniforms.origin.value=Math.atan2(uniforms.star.value.z,uniforms.star.value.x)-.32;
 sphere.onBeforeRender=function(r,s,c,...rest){prevRender.call(this,r,s,c,...rest);this.worldToLocal(uniforms.eyeLocal.value.setFromMatrixPosition(c.matrixWorld));uniforms.ready.value=+loaded;};
 return {getReadout,update,setMode,resetDefault:()=>setMode(0),toggle:()=>setMode((mode+1)%epochs.length),dispose(){if(closed)return;closed=true;
  if(sphere.material===mat)sphere.material=previous;sphere.onBeforeRender=prevRender;for(const [obj,v] of hidden)obj.visible=v;for(const [obj,src,m] of rings){if(obj.material===m)obj.material=src;m.dispose()}mat.dispose();active.delete(body);}};
}
