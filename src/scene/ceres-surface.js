import * as THREE from 'three';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';

// Geographic centres from IAU/USGS (east-positive); nominal radii and dome
// height from NASA Dawn. Facula outlines are interpretations, NOT an image.
export const OCCATOR = Object.freeze({lat:19.82, east:239.33, diameterKm:92});
export const CEREALIA = Object.freeze({lat:19.70, east:239.60, diameterKm:15});
export const THOLUS = Object.freeze({lat:19.61, east:239.65, diameterKm:3, heightKm:.34});
export const VINALIA = Object.freeze({lat:20.20, east:242.00});

// Choose an initial map aspect, not a new camera. Local +Z points to Occator,
// +X and +Y run east and north there. The entire sphere spins with the stage.
const axis = new THREE.Vector3(-.354217433, .570097832, .741295131).normalize();
const east = new THREE.Vector3(0,1,0).cross(axis).normalize();
const north = axis.clone().cross(east);
const rad = Math.PI/180;
const sin0 = Math.sin(OCCATOR.lat*rad), cos0 = Math.cos(OCCATOR.lat*rad);
export function ceresDirection(feature) {
  const lat=feature.lat*rad, d=(feature.east-OCCATOR.east)*rad;
  const up=Math.sin(lat), fwd=Math.cos(lat)*Math.cos(d);
  return axis.clone().multiplyScalar(up*sin0+fwd*cos0)
    .addScaledVector(east, Math.cos(lat)*Math.sin(d))
    .addScaledVector(north, up*cos0-fwd*sin0);
}
const glVec = v => 'vec3(' + v.toArray().map(n=>n.toFixed(9)).join(',') + ')';
const glPlace = f => 'vec2(' + [f.east,f.lat].map(n=>n.toFixed(5)).join(',') + ')';
const coordinates = /* glsl */ `
  const vec3 pole = ${glVec(axis)};
  const vec3 e = ${glVec(east)};
  const vec3 n = ${glVec(north)};
  const vec3 spinAxis = ${glVec(north.clone().multiplyScalar(cos0).addScaledVector(axis,sin0))};
  vec2 ceresDegrees(vec3 p) {
    float z=dot(p,pole)*${cos0.toFixed(10)}-dot(p,n)*${sin0.toFixed(10)};
    return vec2(${OCCATOR.east}+degrees(atan(dot(p,e),max(z,.001))),
                degrees(asin(clamp(dot(p,spinAxis),-1.,1.))));
  }
  vec2 tileUv(vec2 ll) {
    // Centre of texel 0 = (231.5+3.5/256 E, 27.5-3.5/256 N).
    return (vec2(ll.x-231.5,27.5-ll.y)+.5/256.)/16.;
  }
  float feather(vec2 st) {
    vec2 d=abs(st-.5);
    return 1.-smoothstep(.406,.499,max(d.x,d.y));
  }
  float heightKm(vec4 cell) {
    return dot(cell.ba,vec2(256.,1.))*.51-4.096;
  }
`;

// No global fetch and no image-derived height. DLR FC2 LAMO 32 ppd crop,
// local plane removed. Reconstruct slopes in physical metres once, not per
// frame or per consumer. Shared CPU source, disposable Three texture views.
const SIDE=512;
let tile;
export function loadOccator() {
  if (!tile) tile = import('./ceres-occator-data.js').then(async ({OCCATOR_GZIP})=>{
    const binary=atob(OCCATOR_GZIP);
    const data=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++) data[i]=binary.charCodeAt(i);
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    const unpacked=new DataView(await new Response(stream).arrayBuffer());
    if(unpacked.byteLength!==SIDE*SIDE*2) throw new Error('Bad Occator tile size');
    const h=new Int16Array(SIDE*SIDE);
    for(let i=0;i<h.length;i++) {
      h[i]=(i%SIDE===0?0:h[i-1])+unpacked.getInt16(i*2,true);
      if(Math.abs(h[i])>2048) throw new Error('Occator height outside encoding');
    }
    const rgba=new Uint8ClampedArray(h.length*4);
    const dy=470000*rad/32;
    for(let y=0;y<SIDE;y++) {
      const dx=dy*Math.cos((27.5-(y*8+3.5)/256)*rad);
      for(let x=0;x<SIDE;x++) {
        const i=y*SIDE+x, v=h[i]+2048;
        // dn=2 m; centred difference over 2 samples. +V in the tile is south.
        rgba[i*4]=128+127*(h[i+(x<SIDE-1?1:0)]-h[i-(x?1:0)])/dx;
        rgba[i*4+1]=128+127*(h[i-(y?SIDE:0)]-h[i+(y<SIDE-1?SIDE:0)])/dy;
        rgba[i*4+2]=v>>8;
        rgba[i*4+3]=v&255;
      }
    }
    return new Uint8Array(rgba.buffer);
  });
  return tile;
}

function attachTerrain(globe) {
  const uniforms=globe.material.uniforms;
  let live=true;
  function release() {
    if (!live) return;
    live=false;
    uniforms.uOccator.value?.dispose();
    uniforms.uOccator.value=null;
    uniforms.uMapped.value=0;
  }
  globe.geometry.addEventListener('dispose',release);
  globe.material.addEventListener('dispose',release);
  if (typeof DecompressionStream !== 'function') return;
  loadOccator().then(bytes=>{
    if (!live) return;
    const image=new THREE.DataTexture(bytes,SIDE,SIDE,THREE.RGBAFormat);
    image.minFilter=THREE.LinearMipmapLinearFilter;
    image.magFilter=THREE.LinearFilter;
    image.generateMipmaps=true;
    image.needsUpdate=true;
    uniforms.uOccator.value=image;
    uniforms.uMapped.value=1;
  }).catch(()=>{ /* still a complete analytic view offline or on old engines */ });
}

// Concentrate vertices on the measured patch, including Cerealia Tholus.
// The pole and seam are exact duplicates. No overlapping shell or extra pass.
function detailGeometry(radius) {
  const width=160, rows=132, localRows=68;
  const geo=new THREE.SphereGeometry(radius,width,rows);
  const {position,normal}=geo.attributes;
  const vector=new THREE.Vector3();
  for(let i=0;i<=rows;i++){
    const arc=i<=localRows ? .174*(i/localRows)**1.38 : .174+(Math.PI-.174)*(i-localRows)/(rows-localRows);
    const s=Math.sin(arc), c=Math.cos(arc);
    for(let j=0;j<=width;j++){
      const a=(j%width)*2*Math.PI/width;
      vector.copy(axis).multiplyScalar(c).addScaledVector(east,-s*Math.cos(a)).addScaledVector(north,-s*Math.sin(a));
      const k=i*(width+1)+j;
      normal.setXYZ(k,vector.x,vector.y,vector.z);
      position.setXYZ(k,vector.x*radius,vector.y*radius,vector.z*radius);
    }
  }
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),radius*1.012);
  return geo;
}

export function makeCeresGlobe(radius, {chart=false}={}) {
  const geometry=chart ? new THREE.SphereGeometry(radius,80,48) : detailGeometry(radius);
  const material=new THREE.ShaderMaterial({
    extensions:{derivatives:true},
    uniforms:{
      uLight:{value:new THREE.Vector3(0,1,0)}, uDetailLevel:{value:1},
      uMapped:{value:0}, uOccator:{value:null},
    },
    vertexShader:/* glsl */`
      ${coordinates}
      uniform sampler2D uOccator;
      uniform float uMapped;
      uniform vec3 uLight;
      varying vec3 vDir, vLight, vEye;
      void main(){
        vDir=normal;
        vec3 pos=position;
        #if __VERSION__ >= 300
        if (uMapped>.5 && dot(normal,pole)>.976) {
          vec2 uv0=tileUv(ceresDegrees(normal));
          float h=heightKm(texture2D(uOccator,uv0));
          pos*=1.+h*feather(uv0)/470.;
        }
        #endif
        vec4 wp=modelMatrix*vec4(pos,1.);
        vLight=normalize(uLight)*mat3(modelMatrix);
        vEye=(cameraPosition-wp.xyz)*mat3(modelMatrix);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:/* glsl */`
      ${sphereNoiseGLSL}
      ${coordinates}
      uniform sampler2D uOccator;
      uniform float uMapped,uDetailLevel;
      varying vec3 vDir,vLight,vEye;
      float bell(float v) { return exp(-v*v); }
      // Sparse overlapping crater populations in body-fixed 3D space.
      // Their excavated bowls and aprons go to zero before a cell boundary.
      vec2 bowls(vec3 p,float scale,float roughness) {
        vec3 q=p*scale,cell=floor(q);
        float age=worldHash(cell+vec3(11.,4.,7.));
        vec3 offset=vec3(worldHash(cell),worldHash(cell+18.),worldHash(cell+51.))-.5;
        float r=.11+.225*age*age;
        float d=length(fract(q)-.5-offset*.16)/r+.045*roughness;
        float rim=bell((d-1.)*(6.+5.*age));
        float cavity=1.-smoothstep(.38,.98,d);
        float mound=(1.-smoothstep(0.,.30,d))*smoothstep(.7,.95,age);
        return vec2((.22*rim-.57*cavity+.19*mound)*r/scale,
                    .28*rim-.14*cavity);
      }
      void main(){
        vec3 p=normalize(vDir), L=normalize(vLight), V=normalize(vEye);
        float mu=dot(p,L), pix=length(fwidth(p));
        float detail=(1.-smoothstep(.0016,.006,pix))*mix(.28,1.,clamp(uDetailLevel,0.,1.));
        float province=field3(p*5.4+1.21);
        float folds=field3(p*18.3+province*1.4);
        float grit=field3(p*64.+folds*1.56);
        float chips=field3(p*196.+grit*.82);
        float sand=field3(p*498.+chips*.54);
        float wear=folds+.6*grit+.5*chips-1.05;
        vec3 bent=p+.010*vec3(folds-.5,province-.5,grit-.5);
        vec2 field=bowls(bent+4.21,4.4,wear)+bowls(bent.zxy+1.38,9.7,wear)
                  +bowls(bent.yzx+2.27,22.7,wear)+bowls(bent+3.76,52.4,wear);
        field+=detail*bowls(bent.yxz+1.14,108.4,wear);
        float rough=(grit-.5)*.00175+(chips-.5)*.00057+detail*(sand-.5)*.00022;
        float scalar=(province-.5)*.012+(folds-.5)*.005+field.x*.51+rough;
        float r=length(p-pole)*470.;
        float w=1.-smoothstep(58.,65.,r);
        // The distant atlas and a missing tile use a hand-built relief
        // instead. Never derive elevation or slopes from the white deposits.
        float d=(r+wear*2.9)/46.;
        vec2 ll=ceresDegrees(p);
        vec2 km=vec2(7.73,8.203);
        float pit=length((ll-${glPlace(CEREALIA)})*km);
        float dome=length((ll-${glPlace(THOLUS)})*km);
        float terraces=1.28*bell((d-1.)*15.)-2.80*(1.-smoothstep(.73,.99,d))
                      +.26*bell((d-.89)*36.)-.54*(1.-smoothstep(2.,6.,pit))
                      +.34*(1.-smoothstep(.04,1.50,dome));
        float local=terraces/470.+rough*(.23+.78*smoothstep(.68,.93,d));
        scalar=mix(scalar,local,w);
        vec3 ax=dFdx(p),ay=dFdy(p),a=cross(ay,p),b=cross(p,ax);
        float det=dot(ax,a);
        vec3 slope=(dFdx(scalar)*a+dFdy(scalar)*b)*sign(det)/max(1.e-13,abs(det));
        float shade=1.;
        #if __VERSION__ >= 300
        vec2 st=tileUv(ll);
        // Explicit gradients avoid undefined mip selection under a varying branch.
        vec2 du=dFdx(st),dv=dFdy(st);
        float coverage=feather(st)*uMapped*step(.976,dot(p,pole));
        if(coverage>0.){
          vec4 tile=textureGrad(uOccator,st,du,dv);
          vec2 gradient=(tile.rg*255.-128.)/127.;
          vec3 E=normalize(cross(spinAxis,p));
          vec3 N=cross(p,E);
          slope=mix(slope,gradient.x*E+gradient.y*N,coverage);
          // A few sunward horizon taps at low incidence. Height stays
          // independent of albedo, and both the umbra and facets track L.
          if(mu>.002 && mu<.72) {
            vec2 horizontal=vec2(dot(L,E),dot(L,N));
            float rise=mu/max(.01,length(horizontal));
            vec2 stepUv=normalize(horizontal)/vec2(16.*8.203*length(cross(spinAxis,p)),-16.*8.203);
            float h=heightKm(tile),occ=0.;
            for(int i=0;i<4;i++) {
              float reach=.58*exp2(float(i)*1.25);
              vec2 test=st+stepUv*reach;
              float wall=heightKm(textureGrad(uOccator,test,du,dv));
              occ=max(occ,feather(test)*smoothstep(-.035,.165,wall-h-reach*(rise+reach/940.)));
            }
            shade-=.77*coverage*occ*(1.-smoothstep(.51,.72,mu));
          }
        }
        #endif
        // Unresolved grain is procedural microtexture, not another DEM.
        float grain=(1.-smoothstep(.00035,.0015,pix))*detail;
        vec2 frost=vec2(field3(p*1092.+.24*chips),field3(p*1463.+.27*grit))-.5;
        slope+=.078*grain*w*(frost.x*e+frost.y*n);
        vec3 normalLocal=normalize(p-slope*mix(.85,1.47,detail));
        float lit=max(0.,dot(normalLocal,L));
        float visible=max(.09,dot(normalLocal,V));
        float direct=(.56*lit+.88*lit/(visible+lit))*smoothstep(-.008,.018,mu)*shade;
        float breakup=.19*grain*frost.x+grit-.55+.65*(chips-.5)+.44*detail*(sand-.5);
        float rock=.089+.033*(province-.5)+.024*wear+.016*breakup;
        rock*=1.+field.y*(1.-w)+.12*smoothstep(.2,.62,length(slope));
        float centre=(1.-smoothstep(4.2,7.4,pit+2.95*breakup))
                     *mix(.48,1.,smoothstep(-.33,.33,breakup+.16));
        centre=max(centre,.97*(1.-smoothstep(1.,2.,dome)));
        // Discontinuous, fainter Vinalia deposits east of the central pit.
        vec2 f=(ll-${glPlace(VINALIA)})*km;
        float speckle=field3(p*339.+.42*chips)+.47*detail*(sand-.5);
        float eastward=(1.-smoothstep(.47,1.,length((f+vec2(1.8*breakup,1.35*sin(f.x*.51)))/vec2(8.8,3.55))))
                      *smoothstep(.34,.76,speckle+.44*breakup);
        float salt=w*max(centre,.69*eastward);
        vec3 albedo=mix(vec3(.995,.973,.939)*rock,vec3(.70,.702,.695),salt);
        // No emissive floor: the deposits on the nightside are black.
        gl_FragColor=vec4(albedo*direct,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const globe=new THREE.Mesh(geometry,material);
  globe.userData.ceresDawn=true;
  if(!chart) attachTerrain(globe);
  return globe;
}
