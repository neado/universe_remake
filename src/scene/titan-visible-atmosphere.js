import * as THREE from 'three';
import { KIVU_INSTRUMENT_GLSL } from './titan-kivu-optics.js';

// Titan's real kilometres live only in the visible rendering model, not in
// the existing game's navigation and collision radius.
export const TITAN_RADIUS_KM = 2575;
export const TITAN_HAZE_TOP_KM = 605;
export const TITAN_REFERENCE_DETACHED_HAZE_KM = 500;
const atAltitude = km => (km/TITAN_RADIUS_KM).toFixed(9);

export function makeNaturalTitanGlobe(radius) {
  const sun = {value:new THREE.Vector3(1,0,0)};
  const infrared = {value:false};
  const shellRadius = radius * (1+TITAN_HAZE_TOP_KM/TITAN_RADIUS_KM);
  const disk = new THREE.Mesh(new THREE.SphereGeometry(radius,80,50),new THREE.ShaderMaterial({
    uniforms:{uLight:sun,uKivuInfrared:infrared},
    vertexShader:/* glsl */ `
      varying vec3 vN,vP,vEye;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vP=normalize(position);
        vN=normalize(mat3(modelMatrix)*normal);
        vEye=normalize(cameraPosition-w.xyz);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:/* glsl */ `
      uniform vec3 uLight;
      uniform bool uKivuInfrared;
      ${KIVU_INSTRUMENT_GLSL}
      varying vec3 vN,vP,vEye;
      void main(){
        vec3 N=normalize(vN),L=normalize(uLight);
        float mu=dot(N,L);
        if (uKivuInfrared) {
          gl_FragColor=vec4(kivuInstrument(vP,N,L,normalize(vEye)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }

        float sky=smoothstep(-.16,.64,mu);
        float shading=.0035+.77*pow(max(0.,mu+.026),.62)+.14*sky;
        float limb=.53+.47*pow(max(dot(N,normalize(vEye)),0.),.58);
        // The opaque photosphere has broad photochemical variation, not topography.
        // Dampen
        // latitude variation so a polar shadow isn't mistaken for land.
        vec3 p=normalize(vP);
        float swath=.52+.15*sin(6.3*p.y+1.25*p.x-.54*p.z)
                        +.08*sin(9.3*p.y-2.7*p.z+.7*p.x);
        swath-=.12*smoothstep(.59,.99,abs(p.y));
        vec3 warm=mix(vec3(.638,.352,.128),vec3(.83,.502,.218),swath);
        gl_FragColor=vec4(warm*shading*limb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  const haze = new THREE.Mesh(new THREE.SphereGeometry(shellRadius,96,56),new THREE.ShaderMaterial({
    uniforms:{uLight:sun,uKivuInfrared:infrared,uOuterRatio:{value:shellRadius/radius},
      uEyeOnTitan:{value:new THREE.Vector3()},uWorldTitanRadius:{value:radius},uExitProxy:{value:false}},
    vertexShader:/* glsl */ `
      varying vec3 vDir;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        vDir=world.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:/* glsl */ `
      uniform vec3 uLight;
      uniform bool uKivuInfrared;
      uniform float uOuterRatio;
      uniform mat4 projectionMatrix;
      uniform vec3 uEyeOnTitan;
      uniform float uWorldTitanRadius;
      uniform bool uExitProxy;
      varying vec3 vDir;

      float halfChord(float radius,float p2) { return sqrt(max(0.,radius*radius-p2)); }
      float sunAt(vec3 p,vec3 L){
        float x=dot(p,L);
        float clearance=sqrt(max(0.,dot(p,p)-x*x));
        return x>=0. ? 1. : smoothstep(.919,1.049,clearance);
      }
      // Smooth altitude profiles. No stack of hard shell boundaries: each
      // layer fades within the same proxy before the optical support ends.
      vec3 densityAt(float p2,float s) {
        float h=max(0.,sqrt(p2+s*s)-1.);
        float density=exp2(-16.*h);
        float warm=21.*density*density*density*(1.-smoothstep(.110,.179,h));
        float cool=.72*density*smoothstep(.057,.118,h)
                         *(1.-smoothstep(.165,.234,h));
        float shoulder=1.-smoothstep(.005,.030,abs(h-${atAltitude(TITAN_REFERENCE_DETACHED_HAZE_KM)}));
        return vec3(warm,cool,.028*shoulder*shoulder);
      }
      // Three-point Gauss-Legendre on each visible half. External rays
      // grazing the full shell reuse the exact same integrated column.
      vec3 columns(float p2,float lo,float hi){
        float len=hi-lo;
        if(len<=0.) return vec3(0.);
        return len*(.27777778*(densityAt(p2,lo+len*.112701665)+densityAt(p2,lo+len*.887298335))
                   +.44444444*densityAt(p2,lo+len*.5));
      }
      void titanDepth(float depth){
        #if __VERSION__ >= 300
          gl_FragDepth=depth;
        #elif defined(GL_EXT_frag_depth)
          gl_FragDepthEXT=depth;
        #endif
      }
      float sampleChord(float r,float p2){
        // A representative illumination sample is a finite region, not
        // the hard intersection with one mathematical surface.
        float q=r*r-p2;
        return sqrt(.5*(q+sqrt(q*q+.0025)));
      }
      vec3 hazeLight(vec3 cols,vec3 nPos,vec3 upperPos,vec3 L,float forward){
        vec3 n=normalize(nPos);
        float mu=dot(n,L);
        // A very low frequency, low contrast field across the dense
        // haze; this remains atmospheric even when the core is eclipsed.
        float u=dot(n,vec3(.43,.83,-.36)), v=dot(n,vec3(-.56,.42,.715));
        float arc=u*(1.61-3.15*u*u)+.51*v*(1.3-2.4*v*v);
        float varied=arc*.16*smoothstep(.10,.68,mu);
        vec3 warmColor=vec3(.736,.421,.171)*(1.+varied*vec3(.66,1.,1.55));
        float warmLight=(.038+.65*smoothstep(-.25,.72,mu)+.73*forward)
                        *mix(sunAt(nPos,L),sunAt(upperPos,L),.31);
        float upperLight=(.045+.92*forward)*sunAt(upperPos,L);
        return warmColor*cols.x*warmLight
             + vec3(.30,.44,.61)*cols.y*upperLight
             + vec3(.34,.47,.62)*cols.z*upperLight*forward;
      }
      vec4 traceAtEye(vec3 dir,vec3 L){
        float eyeOnRay=dot(uEyeOnTitan,dir);
        vec3 closest=uEyeOnTitan-eyeOnRay*dir;
        float p2=dot(closest,closest), p=sqrt(p2);
        float dw=clamp(fwidth(p)*.5,.0010,.017);
        float shell=halfChord(uOuterRatio,p2);
        // Never show the exit face through the opaque disk on an
        // invalid below-photosphere camera pose.
        if(dot(uEyeOnTitan,uEyeOnTitan)<=1. || p>=uOuterRatio || eyeOnRay>=shell) discard;
        float h=min(max(0.,-eyeOnRay),shell), f=max(0.,eyeOnRay);
        vec3 nearCols=columns(p2,halfChord(1.,p2),h);
        vec3 farCols=vec3(0.);
        if (eyeOnRay>=0. || p>=1.) {
          farCols=(h==shell && f==0.) ? nearCols : columns(p2,max(f,halfChord(1.,p2)),shell);
          if (eyeOnRay<0.) farCols*=smoothstep(1.,1.+2.*dw,p);
        }
        float nearTau=dot(nearCols,vec3(1.)), farTau=dot(farCols,vec3(1.));
        float nearT=exp(-nearTau), farT=exp(-farTau);
        float alpha=1.-nearT*farT;
        if(alpha<.00125) discard;
        float forward=pow(max(0.,dot(dir,L)),3.75);
        float lowerS=sampleChord(1.039,p2), upperS=sampleChord(1.154,p2);
        vec3 radiance=vec3(0.);
        if (nearTau>0.) radiance=hazeLight(nearCols,closest-dir*min(h,lowerS),
          closest-dir*min(h,upperS),L,forward)*(1.-nearT)/nearTau;
        if (farTau>0.) radiance+=hazeLight(farCols,closest+dir*max(f,lowerS),
          closest+dir*max(f,upperS),L,forward)*(1.-farT)*nearT/farTau;
        if (uExitProxy) {
          // Render from the entry plane even when the inside view is
          // covered by the proxy's far wall.
          float d=max(0.,-shell-eyeOnRay)*uWorldTitanRadius;
          float viewZ=(mat3(viewMatrix)*dir).z*d;
          vec4 clip=projectionMatrix*vec4(0.,0.,viewZ,1.);
          titanDepth(clamp(.5+.5*clip.z/max(clip.w,.00001),0.,1.));
        } else {
          titanDepth(gl_FragCoord.z);
        }
        return vec4(radiance/alpha,alpha);
      }
      void main(){
        gl_FragColor=traceAtEye(normalize(vDir),normalize(uLight));
        if(uKivuInfrared) {
          // Same view coverage. In the schematic narrow band the haze
          // still scatters, but with a different display palette/opacity.
          float trace=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
          gl_FragColor.rgb=trace*vec3(.143,.234,.369);
          gl_FragColor.a*=.63;
        }

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    extensions:{derivatives:true,fragDepth:true},
    transparent:true,depthWrite:false,side:THREE.FrontSide,
  }));
  disk.name='titan-opaque-visible-photosphere';
  disk.userData.hasLimbHaze=true;
  disk.userData.naturalTitanHaze=true;
  disk.userData.titanObservation={
    get channel(){ return infrared.value ? 1 : 0; },
    setChannel(channel){
      if(channel!==0 && channel!==1)return false;
      infrared.value=channel===1;
      return true;
    },
  };
  haze.name='titan-stratified-visible-haze';
  haze.onBeforeRender=(_renderer,_scene,camera)=>{
    const m=haze.matrixWorld.elements;
    const eye=haze.material.uniforms.uEyeOnTitan.value.setFromMatrixPosition(camera.matrixWorld);
    eye.x-=m[12];eye.y-=m[13];eye.z-=m[14];
    // The orbit stage magnifies uniformly. Use the rendered camera, after
    // follow smoothing, bank and warp composition. Include near-plane and
    // proxy tessellation margin, so the entry face never clips during a dive.
    const worldRadius=radius*Math.hypot(m[0],m[1],m[2]);
    const exit=eye.length()<=haze.material.uniforms.uOuterRatio.value*worldRadius+Math.max(2*camera.near,worldRadius*.003);
    haze.material.side=exit?THREE.BackSide:THREE.FrontSide;
    haze.material.uniforms.uExitProxy.value=exit;
    haze.material.uniforms.uWorldTitanRadius.value=worldRadius;
    eye.divideScalar(worldRadius);
    haze.material.uniformsNeedUpdate=true;
  };
  disk.add(haze);
  return disk;
}
