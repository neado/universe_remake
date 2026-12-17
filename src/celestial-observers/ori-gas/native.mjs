import * as T from 'three';
import {epochs,flow,displacement} from './model.mjs';
import {vertexShader,fragmentShader} from './shaders.mjs';
const active=new WeakSet(), shells=new Set(['PlanetaryDynamicCloudShell','PlanetaryPolarAuroraShell']);
function lattice(){
 const data=new Uint8Array(128*128*4);let n=0xfa16d5;
 for(let i=0;i<data.length;i++){n^=n<<13;n^=n>>>17;n^=n<<5;data[i]=n&255;}
 const tex=new T.DataTexture(data,128,128,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}
// Replace the existing sphere's actual flight material; ring geometry, camera and HUD stay native.
export function createNativeEffect({body,id,radius,systemId,route}={}){
 if(id!=='ori-gas'||systemId!=='ancient-gate'||route!=='deep-approach:ori-gas'||!body?.isObject3D||active.has(body)||!(radius>0&&Number.isFinite(radius)))return null;
 const sphere=body.userData.planetBody,light=body.userData.sunDir;
 if(!sphere?.isMesh||!sphere.parent||!light?.isVector3||!light.lengthSq())return null;
 const previous=sphere.material, hidden=sphere.parent.children.filter(x=>shells.has(x.name)).map(x=>[x,x.visible]);
 const uniforms={epoch:{value:0},flow:{value:new T.Vector3(...flow)},star:{value:new T.Vector3()},noiseMap:{value:lattice()}};
 const mat=new T.ShaderMaterial({name:'Stargate | zonal drift cloud deck',uniforms,vertexShader,fragmentShader});
 const inv=new T.Matrix3();let mode=0,closed=false;
 function setMode(n){if(closed||!Number.isInteger(n)||n<0||n>=epochs.length)return false;mode=n;uniforms.epoch.value=epochs[n];return true;}
 function update(){if(closed)return;sphere.updateWorldMatrix(true,false);uniforms.star.value.copy(light).applyMatrix3(inv.setFromMatrix4(sphere.matrixWorld).invert()).normalize();}
 function getReadout(){if(closed)return null;const h=uniforms.epoch.value, n=+displacement(18,h).toFixed(2),s=+displacement(-28,h).toFixed(2);
  const fmt=x=>(x>0?'+':'')+x.toFixed(1)+'°';
  return {mode,elapsedModelHours:h,northDegrees:n,southDegrees:s,material:mat.name,label:'云带测风 · T+'+h+' h ｜ 北纬18° '+fmt(n)+' / 南纬28° '+fmt(s)+' · 模型'};}
 active.add(body);sphere.material=mat;hidden.forEach(([x])=>{x.visible=false;});update();
 return {getReadout,update,setMode,toggle:()=>setMode((mode+1)%epochs.length),dispose(){if(closed)return;closed=true;
  if(sphere.material===mat)sphere.material=previous;for(const [s,v] of hidden)s.visible=v;uniforms.noiseMap.value.dispose();mat.dispose();active.delete(body);}};
}

