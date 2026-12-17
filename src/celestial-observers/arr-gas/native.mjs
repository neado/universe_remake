import * as THREE from 'three';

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
uniform vec3 sun, pole;
uniform float lead;
uniform sampler2D seeds;
varying vec3 local,worldNorm;
const float PI=3.14159265358979;
float bandNoise(vec2 p){
 return texture2D(seeds,p).r*.52+texture2D(seeds,p*2.).g*.29+
        texture2D(seeds,p*4.).b*.14+texture2D(seeds,p*8.).r*.05;
}
// Pull back tracer coordinates through a smooth local twist on a tangent
// chart. All longitude distances wrap; each ellipse has its own aspect.
void twist(inout vec2 p, vec2 c, vec2 axes,float strength){
 float dx=atan(sin(p.x-c.x),cos(p.x-c.x));
 vec2 q=vec2(dx,p.y-c.y)/axes;
 float d=dot(q,q);
 float a=strength*exp(-d*0.76);
 float co=cos(a),si=sin(a);
 vec2 v=vec2(co*q.x-si*q.y,si*q.x+co*q.y);
 p+= (v-q)*axes;
}
void main(){
 vec3 n=normalize(local),wn=normalize(worldNorm);
 float lat=asin(clamp(n.y,-1.,1.)),lon=atan(n.z,n.x);
 float offset=radians(lead*(1.05*cos(6.*lat)+.22*cos(2.*lat))*cos(lat));
 vec2 p=vec2(lon-offset,lat);
 // Four long-lived idealised vortices. Their different latitudes shear
 // apart with forecast lead instead of rigidly rotating the full planet.
 twist(p,vec2(.2,-.32),vec2(.56,.19),4.4);
 twist(p,vec2(2.52,.43),vec2(.40,.18),-4.6);
 twist(p,vec2(-2.,-.24),vec2(.43,.15),4.1);
 twist(p,vec2(-.92,.63),vec2(.32,.11),-3.8);
 float x=p.x,y=p.y;
 float tracer=bandNoise(vec2(x/(2.*PI),y*.43));
 float eddy=.10*sin(3.*x+3.*y+.7*sin(5.*x-4.*y))+.045*sin(7.*x-1.9*y);
 float j=y+eddy*cos(1.1*y)+.075*(tracer-.5);
 float belts=.5+.5*sin(15.*j+.7*sin(7.*j)+.3*cos(2.*x-11.*j));
 float ribbons=.5+.5*cos(72.*j+2.8*sin(5.*x+3.*y)+5.*tracer);
 float cream=smoothstep(.20,.88,.76*belts+.24*ribbons);
 vec3 color=mix(vec3(.20,.057,.018),vec3(.86,.58,.31),cream);
 float white=smoothstep(.59,.96,.48*ribbons+.52*belts);
 color=mix(color,vec3(.96,.82,.64),.70*white);
 color*=.88+.24*tracer;
 // Ring shadow follows the genuine fixed, tilted equator of this planet.
 float nd=dot(sun,pole),t=abs(nd)>.0001?-dot(wn,pole)/nd:-1.;
 float rr=length(wn+t*sun);
 float shadow=t>0.?smoothstep(1.31,1.36,rr)*(1.-smoothstep(2.34,2.43,rr)):0.;
 float lit=max(0.,dot(wn,sun));
 color*=.13+1.05*pow(lit,.72)*(1.-.23*shadow);
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
function lattice(){
 const data=new Uint8Array(64*64*4);let s=268017;
 for(let i=0;i<data.length;i++){s^=s<<13;s^=s>>>17;s^=s<<5;data[i]=s>>>24;}
 const tex=new THREE.DataTexture(data,64,64,THREE.RGBAFormat);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
export function createNativeEffect({id,route:given,systemId,body,radius}={}){
 if(id!==target || systemId!==system || given!==route || !body?.isObject3D ||
    !Number.isFinite(radius)||radius<=0||claimed.has(body))return null;
 const globe=body.userData.planetBody, light=body.userData.sunDir;
 if(!globe?.isMesh || globe.parent?.parent!==body || !light?.isVector3 || light.lengthSq()<1e-8)return null;
 const original=globe.material,eq=globe.parent;
 const clouds=eq.children.filter(o=>o.name==='PlanetaryDynamicCloudShell').map(o=>[o,o.visible]);
 const tex=lattice();const uniforms={sun:{value:new THREE.Vector3()},pole:{value:new THREE.Vector3()},lead:{value:0},seeds:{value:tex}};
 const material=new THREE.ShaderMaterial({name:'Arrakis • cloud-tracer advection',uniforms,vertexShader:vertex,fragmentShader:fragment});
 let closed=false;
 function update(){
   if(closed)return;
   eq.updateWorldMatrix(true,false);
   uniforms.pole.value.set(0,1,0).transformDirection(eq.matrixWorld);
   uniforms.sun.value.copy(light).normalize();
 }
 function getReadout(){
   if(closed)return null;
   const h=uniforms.lead.value;
   return {mode:h===0?0:1,forecastHours:h,equatorialDriftDeg:driftDegrees(0,h),latitude30DriftDeg:driftDegrees(30,h),
     label:'沙暴巨星 · 云迹平流推演  T+'+h+' h ｜ 赤道 '+driftDegrees(0,h).toFixed(1)+'° · 北纬30° '+driftDegrees(30,h).toFixed(1)+'°'};
 }
 function dispose(){if(closed)return;closed=true;globe.material=original;for(const [o,visible] of clouds)o.visible=visible;tex.dispose();material.dispose();claimed.delete(body);}
 claimed.add(body);for(const [o] of clouds)o.visible=false;globe.material=material;update();
 return {update,getReadout,toggle(){if(closed)return null;uniforms.lead.value=uniforms.lead.value?0:forecastHours;return getReadout();},dispose};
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
