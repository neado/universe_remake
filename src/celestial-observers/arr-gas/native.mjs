import * as THREE from 'three';
import {axes} from './trajectory.mjs';
import {width,height,fields} from './weather-map.mjs';

// Deliberately dimensionless, fictional forecast: alternate zonal angular
// velocities. A zero-hour and 36-hour map share the same cloud tracer field.
export const target='arr-gas', system='arrakis-dune', route='deep-approach:'+target;
export const forecastHours=36;
export function driftDegrees(latDeg,hours){
  const lat=latDeg*Math.PI/180;
  return hours*(1.05*Math.cos(6*lat)+0.22*Math.cos(2*lat))*Math.cos(lat);
}
const claimed=new WeakSet();
const vertex=`
varying vec3 local;
varying vec3 worldNorm;
void main(){
 local=normalize(position);
 worldNorm=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment=`
uniform vec3 sun, pole, front, east;
uniform float lead, highShell;
uniform sampler2D weather;
varying vec3 local,worldNorm;
const float PI=3.14159265358979;
void main(){
 vec3 n=normalize(worldNorm);
 float lat=asin(clamp(dot(n,pole),-1.,1.)),lon=atan(dot(n,east),dot(n,front));
 float offset=radians(lead*(1.05*cos(6.*lat)+.22*cos(2.*lat))*cos(lat));
 vec2 uv=vec2((lon-offset)/(2.*PI)+.5,lat/PI+.5);
 // Upper veil is sheared relative to the lower deck, instead of being
 // an identically transported copy. The receiving shadow follows that same field.
 float upperOffset=offset*.81+radians(lead*.17)*cos(lat);
 vec2 highUV=vec2((lon-upperOffset)/(2.*PI)+.5,uv.y);
 vec2 f=vec2(texture2D(weather,uv).r,texture2D(weather,highUV).g);
 float mu=max(0.,dot(n,sun)),nd=dot(sun,pole),t=abs(nd)>.0001?-dot(n,pole)/nd:-1.;
 float rr=length(n+t*sun);
 float ring=t>0.?smoothstep(1.31,1.36,rr)*(1.-smoothstep(2.34,2.43,rr)):0.;
 float light=(.095+.96*pow(mu,.71))*(1.-.25*ring);
 vec3 deep=vec3(.032,.052,.067),ochre=vec3(.154,.085,.058),sand=vec3(.376,.232,.124),ivory=vec3(.65,.535,.387);
 vec3 c=mix(deep,ochre,smoothstep(.19,.47,f.x));c=mix(c,sand,smoothstep(.40,.66,f.x));
 c=mix(c,ivory,smoothstep(.59,.88,f.x));
 // Lateral offset approximates shadow cast by a detached high layer on the receiving lower deck.
 float veilShade=texture2D(weather,highUV+vec2(.0028*dot(sun,east),.007*dot(sun,pole))/max(.32,mu)).g;
 c*=1.-.36*veilShade;
 float alpha=1.;
 if(highShell>.5){alpha=smoothstep(.08,.88,f.y)*.73;if(alpha<.016)discard;
   c=mix(vec3(.44,.365,.267),vec3(.77,.7,.56),.55*f.x+.45*f.y);}
 gl_FragColor=vec4(c*light,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function texture(){
 const bytes=new Uint8Array(width*height*2),raw=atob(fields);for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
 const t=new THREE.DataTexture(bytes,width,height,THREE.RGFormat);
 t.wrapS=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function replacesAutomaticSky(scene){
 const d=scene?.wonderDive;return !!(d?.active&&d.bodyId===target&&d.systemId===system&&scene.currentSystemId===system&&scene.warpState==='idle'&&!scene.skyPass&&scene.wonderMeshes?.some(w=>w.spec?.id===target&&claimed.has(w.mesh)));
}
export function createNativeEffect({id,route:given,systemId,body,radius}={}){
 if(id!==target || systemId!==system || given!==route || !body?.isObject3D ||
    !Number.isFinite(radius)||radius<=0||claimed.has(body))return null;
 const globe=body.userData.planetBody, light=body.userData.sunDir;
 if(!globe?.isMesh || globe.parent?.parent!==body || !light?.isVector3 || light.lengthSq()<1e-8)return null;
 const original=globe.material,eq=globe.parent;
 const clouds=eq.children.filter(o=>o.name==='PlanetaryDynamicCloudShell').map(o=>[o,o.visible]);
 const basis=axes(body),tex=texture();const uniforms={sun:{value:new THREE.Vector3()},pole:{value:basis.pole},front:{value:basis.front},east:{value:basis.east},lead:{value:0},highShell:{value:0},weather:{value:tex}};
 const material=new THREE.ShaderMaterial({name:'Arrakis • folded jet deck',uniforms,vertexShader:vertex,fragmentShader:fragment});
 const thin=new THREE.ShaderMaterial({name:'Arrakis • detached cirrus streamers',uniforms:{...uniforms,highShell:{value:1}},vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false});
 const cirrus=new THREE.Mesh(globe.geometry,thin);cirrus.name='ArrakisUpperVeil';cirrus.scale.setScalar(1.012);globe.add(cirrus);
 const undo=[];body.traverse(o=>{const m=o.material;if(o.geometry?.type!=='RingGeometry'||!m?.uniforms?.uRingTint||!m.fragmentShader.includes('#include <tonemapping_fragment>'))return;
   const n=m.clone();n.uniforms=m.uniforms;n.fragmentShader=n.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.a *= .54; gl_FragColor.rgb *= .65;\n#include <tonemapping_fragment>');
   o.material=n;undo.push(()=>{if(o.material===n)o.material=m;n.dispose();});});
 let closed=false;
 function update(){
   if(closed)return;
   eq.updateWorldMatrix(true,false);
   
   uniforms.sun.value.copy(light).normalize();
 }
 function getReadout(){
   if(closed)return null;
   const h=uniforms.lead.value;
   return {upperLayerRadius:cirrus.scale.x,upperEquatorDriftDeg:.81*driftDegrees(0,h)+h*.17,deck:material.name,mode:h===0?0:1,forecastHours:h,equatorialDriftDeg:driftDegrees(0,h),latitude30DriftDeg:driftDegrees(30,h),
     label:'沙暴巨星 · 云迹平流推演  T+'+h+' h ｜ 赤道 '+driftDegrees(0,h).toFixed(1)+'° · 北纬30° '+driftDegrees(30,h).toFixed(1)+'°'};
 }
 function dispose(){if(closed)return;closed=true;globe.material=original;for(const [o,visible] of clouds)o.visible=visible;cirrus.removeFromParent();thin.dispose();for(const f of undo)f();tex.dispose();material.dispose();claimed.delete(body);}
 claimed.add(body);for(const [o] of clouds)o.visible=false;globe.material=material;update();
 return {update,getReadout,resetDefault(){uniforms.lead.value=0;return getReadout();},toggle(){if(closed)return null;uniforms.lead.value=uniforms.lead.value?0:forecastHours;return getReadout();},dispose};
}
// For a native exposure, re-render the live scene, not a cached frame. One
// simulation step at a changed phase establishes the new camera first.
export function drawHeldArrGas(scene){
 const hold=scene.nativeObservationHold,d=scene.wonderDive;
 if(!hold||!d?.active||hold.dive!==d||!d.paused||d.bodyId!==target||d.systemId!==system||scene.currentSystemId!==system||scene.warpState!=='idle')return false;
 if(hold.arrGasPhase!==d.u){hold.arrGasPhase=d.u;return false;}
 const elapsed=scene.clock.elapsedTime;scene.clock.getDelta();scene.clock.elapsedTime=elapsed;
 return scene.renderSnapshotFrame();
}
