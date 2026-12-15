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
    uniforms:{uLight:sun,uOuterRatio:{value:shellRadius/radius}},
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
      varying vec3 vRadial,vDir;

      float halfChord(float radius,float p2) { return sqrt(max(0.,radius*radius-p2)); }
      float slab(float bottom,float top,float p2) {
        return halfChord(top,p2)-halfChord(bottom,p2);
      }
      // Thin layers are much stronger on tangents than normal rays. The
      // approximate coefficients are game photometry, not spectrometry.
      vec3 titanColumns(float p){
        float p2=p*p;
        float a=slab(1.000,${ratio(106)},p2)*7.4 +
                slab(${ratio(90)},${ratio(218)},p2)*2.0 +
                slab(${ratio(206)},${ratio(329)},p2)*.79;
        float blue=slab(${ratio(274)},${ratio(364)},p2)*.52 +
                   slab(${ratio(350)},${ratio(409)},p2)*.22 +
                   slab(${ratio(400)},uOuterRatio,p2)*.045;
        float detached=slab(${ratio(TITAN_REFERENCE_DETACHED_HAZE_KM-19)},
                            ${ratio(TITAN_REFERENCE_DETACHED_HAZE_KM+16)},p2)*.38 +
                       slab(${ratio(TITAN_REFERENCE_DETACHED_HAZE_KM-37)},
                            ${ratio(TITAN_REFERENCE_DETACHED_HAZE_KM+29)},p2)*.09;
        return vec3(a,blue,detached);
      }
      float sunAt(vec3 p,vec3 L){
        float x=dot(p,L);
        float tangent=sqrt(max(0.,dot(p,p)-x*x));
        // Block the far path in the solid moon's shadow, with a small
        // penumbra for the finite haze altitude and the playback exposure.
        return x>=0. ? 1. : smoothstep(.930,1.045,tangent);
      }
      void main(){
        vec3 dir=normalize(vDir), L=normalize(uLight);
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
    transparent:true,depthWrite:false,side:THREE.FrontSide,
  }));
  disk.name='titan-opaque-visible-photosphere';
  disk.userData.hasLimbHaze=true;
  disk.userData.naturalTitanHaze=true;
  haze.name='titan-stratified-visible-haze';
  disk.add(haze);
  return disk;
}
