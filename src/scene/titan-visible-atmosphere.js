import * as THREE from 'three';

// Titan's real kilometres live only in the visible rendering model, not in
// the existing game's navigation and collision radius.
export const TITAN_RADIUS_KM = 2575;
export const TITAN_HAZE_TOP_KM = 605;
export const TITAN_REFERENCE_DETACHED_HAZE_KM = 500;
const ratio = km => (1+km/TITAN_RADIUS_KM).toFixed(9);

export function makeNaturalTitanGlobe(radius) {
  const sun = {value:new THREE.Vector3(1,0,0)};
  const shellRadius = radius * Number(ratio(TITAN_HAZE_TOP_KM));
  const disk = new THREE.Mesh(new THREE.SphereGeometry(radius,80,50),new THREE.ShaderMaterial({
    uniforms:{uLight:sun},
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
      varying vec3 vN,vP,vEye;
      void main(){
        vec3 N=normalize(vN),L=normalize(uLight);
        float mu=dot(N,L);
        float sky=smoothstep(-.19,.58,mu);
        float shading=.012+.82*pow(max(0.,mu+.022),.63)+.11*sky;
        float limbdark=.67+.33*pow(max(dot(N,normalize(vEye)),0.),.57);
        // Broad subdued latitude contrast in the opaque photosphere. No
        // surface relief, lakes or permanent pinpoint polar feature.
        float belts=.5+.5*sin(vP.y*7.6-.44);
        vec3 warm=mix(vec3(.64,.297,.081),vec3(.86,.48,.157),
          .50+.16*belts-.24*smoothstep(.58,.95,abs(vP.y)));
        gl_FragColor=vec4(warm*shading*limbdark,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  const haze = new THREE.Mesh(new THREE.SphereGeometry(shellRadius,96,56),new THREE.ShaderMaterial({
    uniforms:{uLight:sun,uOuterRatio:{value:shellRadius/radius},
      uEyeOnTitan:{value:new THREE.Vector3()},uWorldTitanRadius:{value:radius},uExitProxy:{value:false}},
    vertexShader:/* glsl */ `
      uniform float uOuterRatio;
      varying vec3 vRadial,vDir;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        vRadial=normalize(mat3(modelMatrix)*position)*uOuterRatio;
        vDir=world.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:/* glsl */ `
      uniform vec3 uLight;
      uniform float uOuterRatio;
      uniform mat4 projectionMatrix;
      uniform vec3 uEyeOnTitan;
      uniform float uWorldTitanRadius;
      uniform bool uExitProxy;
      varying vec3 vRadial,vDir;

      float halfChord(float radius,float p2) { return sqrt(max(0.,radius*radius-p2)); }
      float sunAt(vec3 p,vec3 L){
        float x=dot(p,L);
        float tangent=sqrt(max(0.,dot(p,p)-x*x));
        // Block the far path in the solid moon's shadow, with a small
        // penumbra for the finite haze altitude and the playback exposure.
        return x>=0. ? 1. : smoothstep(.930,1.045,tangent);
      }
      // The exit face covers the view when entry geometry crosses the
      // near plane. Only the segment ahead of the eye is integrated.
      float limitedSlab(float bottom,float top,float p2,float start,float end){
        return max(0.,min(end,halfChord(top,p2))-max(start,halfChord(bottom,p2)));
      }
      vec3 partialColumns(float p,float start,float end){
        float p2=p*p;
        float a=limitedSlab(1.000,${ratio(106)},p2,start,end)*7.4 +
                limitedSlab(${ratio(90)},${ratio(218)},p2,start,end)*2.0 +
                limitedSlab(${ratio(206)},${ratio(329)},p2,start,end)*.79;
        float blue=limitedSlab(${ratio(274)},${ratio(364)},p2,start,end)*.52 +
                   limitedSlab(${ratio(350)},${ratio(409)},p2,start,end)*.22 +
                   limitedSlab(${ratio(400)},uOuterRatio,p2,start,end)*.045;
        float detached=limitedSlab(${ratio(TITAN_REFERENCE_DETACHED_HAZE_KM-19)},
                                  ${ratio(TITAN_REFERENCE_DETACHED_HAZE_KM+16)},p2,start,end)*.38 +
                       limitedSlab(${ratio(TITAN_REFERENCE_DETACHED_HAZE_KM-37)},
                                  ${ratio(TITAN_REFERENCE_DETACHED_HAZE_KM+29)},p2,start,end)*.09;
        return vec3(a,blue,detached);
      }
      vec3 titanColumns(float p){ return partialColumns(p,0.,uOuterRatio); }
      void titanDepth(float depth){
        #if __VERSION__ >= 300
          gl_FragDepth=depth;
        #elif defined(GL_EXT_frag_depth)
          gl_FragDepthEXT=depth;
        #endif
      }
      float orangeAt(vec3 pos,vec3 highSample,vec3 light,float forward){
        float direct=.69*sunAt(pos,light)+.31*sunAt(highSample,light);
        float mu=dot(pos/max(length(pos),.00001),light);
        return (.085+.64*smoothstep(-.23,.62,mu)+.80*forward)*direct;
      }
      vec4 traceAtEye(vec3 dir,vec3 L){
        float eyeOnRay=dot(uEyeOnTitan,dir);
        vec3 closest=uEyeOnTitan-eyeOnRay*dir;
        float p=length(closest), p2=p*p;
        float dw=clamp(fwidth(p)*.55,.0012,.023);
        float shell=halfChord(uOuterRatio,p2);
        // The flight controller allows even an invalid pose under the
        // photosphere. Never let the exit proxy show haze through it.
        if (dot(uEyeOnTitan,uEyeOnTitan)<=1. || p>=uOuterRatio || eyeOnRay>=shell) discard;
        float h=max(0.,-eyeOnRay), f=max(0.,eyeOnRay);
        vec3 nearCols=partialColumns(p,0.,h);
        vec3 farCols=vec3(0.);
        if (eyeOnRay>=0. || p>=1.) {
          farCols=partialColumns(p,f,uOuterRatio);
          // Keep the existing feather on the visible side of the solid limb.
          if (eyeOnRay<0.) farCols*=smoothstep(1.-dw,1.+dw,p);
        }
        vec3 cols=nearCols+farCols;
        float tau=cols.x+cols.y+cols.z;
        float alpha=1.-exp(-tau);
        if (alpha<.0015) discard;
        float forward=pow(max(0.,dot(dir,L)),3.2);
        float amberS=halfChord(1.064,p2), higherS=halfChord(1.110,p2);
        float nearA=orangeAt(closest-dir*min(h,amberS),closest-dir*min(h,higherS),L,forward);
        float farA=orangeAt(closest+dir*max(f,amberS),closest+dir*max(f,higherS),L,forward);
        float keepNear=smoothstep(0.,min(shell,.25),h);
        float amber=nearCols.x*nearA+farCols.x*mix(farA,nearA,keepNear);
        float highS=halfChord(1.159,p2);
        float nearB=sunAt(closest-dir*min(h,highS),L);
        float farB=sunAt(closest+dir*max(f,highS),L);
        float blue=.32+1.23*forward;
        vec3 color=(vec3(.76,.387,.126)*amber
                  +vec3(.26,.46,.67)*blue*(nearCols.y*nearB+farCols.y*farB)
                  +vec3(.33,.53,.74)*blue*(nearCols.z*nearB+farCols.z*farB))/max(tau,.00001);
        // Use entry depth, not the proxy's far wall behind the opaque body.
        // When that entry is behind the near plane, clamp its depth to zero.
        float d=max(0.,-shell-eyeOnRay)*uWorldTitanRadius;
        float viewZ=(mat3(viewMatrix)*dir).z*d;
        vec4 clip=projectionMatrix*vec4(0.,0.,viewZ,1.);
        titanDepth(clamp(.5+.5*clip.z/max(clip.w,.00001),0.,1.));
        return vec4(color,alpha);
      }
      void main(){
        vec3 dir=normalize(vDir), L=normalize(uLight);
        if (uExitProxy) {
          gl_FragColor=traceAtEye(dir,L);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }
        titanDepth(gl_FragCoord.z);
        vec3 entry=normalize(vRadial)*uOuterRatio;
        float t=-dot(entry,dir);
        vec3 closest=entry+t*dir;
        float p=length(closest);
        float dw=clamp(fwidth(p)*.55,.0012,.023);
        vec3 columns=.55*titanColumns(p)+.225*(titanColumns(max(0.,p-dw))+titanColumns(p+dw));
        // The globe masks the far half of the atmosphere, not the near
        // column over it. Feather the sub-pixel transition across its limb.
        float outside=smoothstep(1.-dw,1.+dw,p);
        // Sample each layer where the ray actually crosses it. Sampling
        // inside the solid sphere creates an artificial knife-edge terminator.
        vec3 lowerSample=closest-dir*halfChord(1.064,p*p);
        vec3 higherSample=closest-dir*halfChord(1.110,p*p);
        float lower=.69*sunAt(lowerSample,L)+.31*sunAt(higherSample,L);
        float nearHigh=sunAt(closest-dir*halfChord(1.159,p*p),L);
        float farHigh=sunAt(closest+dir*halfChord(1.159,p*p),L);
        float upper=nearHigh+farHigh*outside;
        float mu=dot(normalize(lowerSample),L);
        float forward=pow(max(0.,dot(dir,L)),3.2);
        float orangePower=(.085+.64*smoothstep(-.23,.62,mu)+.80*forward)*lower;
        float bluePower=(.32+1.23*forward)*upper;
        float tau=columns.x*(1.+outside)+(columns.y+columns.z)*(1.+outside);
        float alpha=1.-exp(-tau);
        if (alpha < .0015) discard;
        vec3 mixColor=(vec3(.76,.387,.126)*(columns.x*(1.+outside)*orangePower)
                     +vec3(.26,.46,.67)*(columns.y*bluePower)
                     +vec3(.33,.53,.74)*(columns.z*bluePower))/max(tau,.00001);
        gl_FragColor=vec4(mixColor,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    extensions:{derivatives:true,fragDepth:true},
    transparent:true,depthWrite:false,side:THREE.FrontSide,
  }));
  disk.name='titan-opaque-visible-photosphere';
  disk.userData.hasLimbHaze=true;
  disk.userData.naturalTitanHaze=true;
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
