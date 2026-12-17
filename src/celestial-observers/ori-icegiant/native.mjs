import * as T from 'three';
import {stormShader as fragmentShader,cirrusShader} from './storm.mjs';
export const id='ori-icegiant',systemId='ancient-gate',route='deep-approach:'+id;
export const latitudes=Object.freeze([35,-15]), rates=Object.freeze([1.25,-.85]);
export function jetPhases(hours){
  if(!Number.isFinite(hours))throw TypeError('finite epoch required');
  return rates.map(v=>v*hours*Math.PI/180);
}
const vertexShader=`
varying vec3 localP,worldN,worldP;
void main(){
  localP=normalize(position);worldN=normalize(mat3(modelMatrix)*normal);
  vec4 p=modelMatrix*vec4(position,1.);worldP=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
// Target-local staging; shared mesh geometry, UVs, ring position, pole frame and shadow survive.
function atmosphere(body,mesh){
 const undo=[];
 body.traverse(o=>{
   if(o===mesh || !o.isMesh)return;
   if(o.name==='PlanetaryDynamicCloudShell'){
     const old=o.visible;o.visible=false;undo.push(()=>{o.visible=old});return;
   }
   const src=o.material;
   const ring=o.geometry?.type==='RingGeometry' && src?.uniforms?.uPlanetR && src.uniforms.uRingTint;
   const aurora=o.name==='PlanetaryPolarAuroraShell';
   if(ring && src.fragmentShader.includes('#include <tonemapping_fragment>')){
     const m=src.clone();m.uniforms=src.uniforms;
     m.fragmentShader=m.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.rgb *= vec3(.56,.64,.69); gl_FragColor.a *= .41;\n#include <tonemapping_fragment>');
     o.material=m;undo.push(()=>{if(o.material===m)o.material=src;m.dispose()});
   }else if(aurora && src?.uniforms?.uPrimaryColor && src.uniforms.uSecondaryColor){
     const m=src.clone();m.uniforms={...src.uniforms};
     for(const key of ['uPrimaryColor','uSecondaryColor'])m.uniforms[key]={value:src.uniforms[key].value.clone().multiplyScalar(.18)};
     o.material=m;undo.push(()=>{if(o.material===m)o.material=src;m.dispose()});
   }
 });
 return ()=>{for(const restore of undo)restore()};
}
const owners=new WeakSet();
// The host's automatic near-volume adds a white stock vortex, floating turquoise curtains
// and sparkling ring blocks. Suppress only while this registered effect owns this exact planet.
export function replacesAutomaticSky(scene){
 const d=scene?.wonderDive;
 return !!(d?.active && !scene.skyPass && scene.warpState==='idle' &&
   scene.currentSystemId===systemId && d.systemId===systemId && d.bodyId===id &&
   scene.wonderMeshes?.some(w=>w.spec?.id===id && owners.has(w.mesh)));
}
export function createNativeEffect(ctx={}){
 const {body,radius}=ctx;
 if(ctx.id!==id||ctx.systemId!==systemId||ctx.route!==route||!Number.isFinite(radius)||radius<=0||!body?.isObject3D||owners.has(body))return null;
 const mesh=body.userData.planetBody,source=body.userData.sunDir;
 if(!mesh?.isMesh||!mesh.material||!source?.isVector3||source.lengthSq()<1e-10)return null;
 const uniforms={shifts:{value:new T.Vector2(...jetPhases(0))},jetLatitude:{value:new T.Vector2(...latitudes.map(v=>v*Math.PI/180))},
 star:{value:new T.Vector3()},localStar:{value:new T.Vector3()}};
 const orig=mesh.material,q=new T.Quaternion(),restoreLayers=atmosphere(body,mesh);
 const mat=new T.ShaderMaterial({name:'OrionGate: tracked cloud trains',vertexShader,fragmentShader,uniforms});
 const highMat=new T.ShaderMaterial({name:'OrionGate: broken high cirrus',vertexShader,fragmentShader:cirrusShader,uniforms,transparent:true,depthWrite:false});
 const cirrus=new T.Mesh(mesh.geometry,highMat);cirrus.name='OrionGateUpperCirrus';cirrus.scale.setScalar(1.017);mesh.add(cirrus);
 let mode=0,closed=false;
 function update(){if(closed)return;uniforms.star.value.copy(source).normalize();mesh.getWorldQuaternion(q);
   uniforms.localStar.value.copy(uniforms.star.value).applyQuaternion(q.invert());}
 function getReadout(){if(closed)return null;
   const [n,s]=uniforms.shifts.value.toArray().map(v=>+(v*180/Math.PI).toFixed(3)),shear=+(n-s).toFixed(3);
   return {mode,hours:mode*16,northEastDeg:n,southEastDeg:s,shearDeg:shear,
     gpuCloudMaterial:mesh.material.name, cirrusRadiusRatio:cirrus.parent===mesh?cirrus.scale.x:null,
     highCloudShiftRadians:highMat.uniforms.shifts.value.toArray(), label:'虚构云迹 · '+(mode?'+16 h':'基准 0 h')+'　北纬35° '+(n>0?'+':'')+n+'° / 南纬15° '+s+'°　相对漂移 '+shear+'°'};}
 function setMode(m){if(closed||(m!==0&&m!==1))return null;mode=m;uniforms.shifts.value.set(...jetPhases(m*16));return getReadout();}
 function dispose(){if(closed)return;closed=true;if(mesh.material===mat)mesh.material=orig;cirrus.removeFromParent();highMat.dispose();restoreLayers();mat.dispose();owners.delete(body);}
 mesh.material=mat;owners.add(body);update();return {update,dispose,setMode,resetDefault:()=>setMode(0),toggle:()=>setMode(1-mode),getReadout};
}
