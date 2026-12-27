import * as THREE from 'three';
import { flightMapBytes } from './flight-map-bytes.js';

// Periodic nearest-feature distances, one octave per channel. Splat each
// feature only over its radius of influence instead of testing 27 neighbours
// at every voxel. Only the immutable bytes are shared across material lifetimes.
const size = 64;
let cloudPixels;
function makeCells() {
  const pixels = new Uint8Array(size ** 3 * 4);
  let seed = 173;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const [channel, frequency] of [5, 9, 15, 23].entries()) {
    const radius = size / frequency;
    const mask = size - 1;
    const scale = 1 / (radius * radius);
    for (let i = 0; i < frequency ** 3; i++) {
      const cx = (i % frequency + random()) * radius;
      const cy = (Math.floor(i / frequency) % frequency + random()) * radius;
      const cz = (Math.floor(i / (frequency * frequency)) + random()) * radius;
      for (let z = Math.ceil(cz - radius); z <= cz + radius; z++) {
        const dz2 = (z - cz) ** 2;
        for (let y = Math.ceil(cy - radius); y <= cy + radius; y++) {
          const dyz2 = (y - cy) ** 2 + dz2;
          if (dyz2 * scale >= 1) continue;
          const row = ((z & mask) * size + (y & mask)) * size;
          for (let x = Math.ceil(cx - radius); x <= cx + radius; x++) {
            const distance2 = ((x - cx) ** 2 + dyz2) * scale;
            if (distance2 >= 1) continue;
            const offset = 4 * (row + (x & mask)) + channel;
            pixels[offset] = Math.max(pixels[offset], Math.round(255 * (1 - Math.sqrt(distance2))));
          }
        }
      }
    }
  }
  return pixels;
}

export function makeEarthCloudNoise() {
  cloudPixels ??= flightMapBytes(768*768*4+512*512*4,size**3*4) ?? makeCells();
  const texture = new THREE.Data3DTexture(cloudPixels, size, size, size);
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const cellSamplerGLSL = /* glsl */ `
#if __VERSION__ >= 300
uniform highp sampler3D cloudCells3D;
#endif
vec4 cloudCells(vec3 q,float lod) {
  #if __VERSION__ >= 300
    return textureLod(cloudCells3D,q,lod);
  #else
    // Older WebGL contexts have no volume sampler.
    return vec4(texture2D(rock,q.xy+q.z*.45).r,texture2D(rock,q.yz+q.x).r,
      texture2D(rock,q.zx-q.y*.62).r,texture2D(rock,rot*q.xy-q.z).r);
  #endif
}
vec4 cloudCells(vec3 q) { return cloudCells(q,0.); }
float cellLod(float footprint,float period) {
  return log2(max(1.,footprint*${size}.0/period));
}
`;

export const lowCloudGLSL = /* glsl */ `
// A humid convergence zone can support several generations of updrafts.
// Distort the flow across the entire field before resolving individual
// towers: boundaries may merge, taper and split across any texture tile.
float lowCloudDensity(vec2 p,float z,vec2 weather,float rayDistance) {
  if(z<=640. || z>=2260.) return 0.;
  float level=(z-640.)/1620.;
  vec2 q=rot*p;
  float moisture=cloudNoise(q/vec2(87900.,56800.)+.58,pixel*rayDistance,56800.);
  vec2 family=cloudCells(vec3(q/vec2(53600.,34800.)+.13,.347)).rg;
  // Dry corridors travel with the bank and are shared by its shadow.
  float bank=cloudCells(vec3(q/vec2(156000.,98000.)+.17,.41)).r;
  float dry=1.-smoothstep(.32,.61,.72*bank+.28*moisture);
  float street=cloudStreets(p,pixel*rayDistance);
  float humidity=-.088+.21*(street-.5)-.217*dry+.61*(weather.x-.51)+.36*(moisture-.50)
                +.48*(family.r-.47)+.11*(family.g-.48);
  vec2 flow=q+vec2(2450.,1250.)*(moisture-.5)
             +vec2(700.,1200.)*(family.gr-vec2(.48,.47))
             +vec2(-365.,112.)*level;
  // A shared lifting condensation level, shallow rolls in stable air.
  float base=.114+.145*(family.r-.47)+.11*(moisture-.5)+.16*(.47-bank);
  float bottom=smoothstep(base,base+.058,level);
  if(bottom<=0.) return 0.;
  float stable=0.;
  if(level<.51 && humidity>-.11) {
    float rolls=cloudCells(vec3(flow/vec2(22100.,7000.),z/13000.)+.34).g;
    // Bias the default flight corridor toward broken fair-weather decks.
    // A smaller stable-sheet share leaves clear blue windows between cells.
    stable=(1.-smoothstep(.24+.16*rolls,.34+.17*rolls,level))
           *smoothstep(-.035,.085,humidity+.13*(rolls-.48))*(1.-weather.y*.91)*.48;
  }
  // Large, vertically coherent plumes, with smaller bubbles offset by the
  // coarse flow. A satellite can detach or share the parent silhouette.
  float footprint=pixel*rayDistance;
  vec4 plume=cloudCells(vec3(flow,z-1130.)/vec3(15400.,11800.,17900.)+.27,cellLod(footprint,11800.));
  vec2 curl=rot*flow+(plume.gr-.48)*vec2(353.,275.);
  vec4 buds=cloudCells(vec3(curl,z-790.)/vec3(4640.,3580.,4280.)+.137,cellLod(footprint,3780.));
  float ridge=dot(plume.rg,vec2(.70,.30))-.476;
  float bud=dot(buds.rgb,vec3(.54,.30,.16))-.478;
  float core=ridge+.80*humidity-.065+.43*bud-.062*smoothstep(.32,.96,level);
  float satellite=.73*bud+.36*ridge+.85*humidity-.119;
  float cap=.48+1.62*humidity+1.18*ridge+.70*bud+.28*(bank-.47);
  float edge=min(max(core,satellite),(cap-level)*.59)+.033*(buds.a-.48);
  // Turbulent entrainment erodes only the interface. Skip the extra
  // samples in both clear air and the optically dense interior.
  float detailResolution=1.-smoothstep(18000.,68000.,rayDistance);
  if(abs(edge)<.14 && detailResolution>0.) {
    vec3 fringe=vec3(rot*curl,z-800.);
    vec4 lobes=cloudCells(fringe/vec3(1370.,1570.,1180.)+.31,cellLod(footprint,1180.));
    float fold=dot(lobes.rgb,vec3(.57,.27,.16))-.48;
    float wisps=cloudCells(fringe/vec3(440.,530.,410.)+.12*lobes.gbr,cellLod(footprint,410.)).g-.48;
    // Fade sub-cell erosion with the ray footprint so distant decks retain
    // broad volumetric structure without resolving into a moire mesh.
    edge+=(fold*.175+wisps*.079)*detailResolution*(1.-smoothstep(.05,.14,abs(edge)));
  }
  float feather=.076*smoothstep(18.,210.,footprint);
  float convection=smoothstep(-.018-feather,.037+feather,edge)*(.54+.46*weather.y);
  return bottom*max(stable,convection*(1.-smoothstep(.915,1.,level)));
}


float cloudShadow(vec2 groundPos) {
  vec2 slope=vec2(sun.x,-sun.z)/max(.14,sun.y);
  vec2 p=groundPos+lowWind();
  vec2 weather=cloudWeather(p+1360.*slope);
  float depth=0.;
  for(int j=0;j<lightSamples;j++){
    float z=1020.+485.*float(j);
    depth+=lowCloudDensity(p+z*slope,z,weather,0.);
  }
  return (1.-exp(-1.45*depth))*smoothstep(.035,.20,sun.y);
}
vec4 lowCloudVolume(vec3 v,float B,float finish,vec3 air,float towerT,out vec4 front) {
  front=vec4(0.);
  vec2 segment=cloudInterval(B,640.,2260.,finish);
  if(segment.y<=segment.x) return vec4(0.);
  float nearT=segment.x;
  float toward=dot(v,sun);
  // March the complete spherical shell chord. Capping this at a short near
  // distance made cloud decks end in a conspicuous straight band at the
  // horizon, especially when seen from above a lower cloud layer.
  float span=segment.y-nearT;
  vec2 p0=mapPoint(normalize(cloudPoint(v,nearT)))+lowWind();
  vec2 p1=mapPoint(normalize(cloudPoint(v,nearT+span)))+lowWind();
  vec2 lightDir=vec2(sun.x,-sun.z);
  vec4 cloud=vec4(0.);
  float focus=1870.;
  float resolved=1.-smoothstep(48000.,210000.,nearT);
  // Distance LOD keeps remote chords to their broad contour while nearby
  // cloud banks retain enough cells for readable lobes.
  float spacing=mix(.021,.009,smoothstep(1800.,5600.,h));
  vec4 grid=radialGrid(segment,focus,spacing,mix(52.,128.,resolved));
  float lo=nearT;
  for(int i=0;i<128;i++) {
    if(lo>=segment.y) break;
    float hi=min(segment.y,radialBoundary(grid,focus,i));
    float ds=hi-lo;
    if(ds<=0.) continue;
    float t=.5*(lo+hi);
    // Beyond the zero of the extinction ramp every later cell also
    // contributes exactly zero. Keep the radial grid and its phase intact.
    float visibility=deckVisibility(t,h);
    if(visibility<=.055) break;
    float f=(t-nearT)/span;
    lo=hi;
    vec3 point=cloudPoint(v,t);
    float z=(h*(2.*R+h)+t*(2.*B+t))/(length(point)+R);
    vec2 p=mix(p0,p1,f);
    vec2 weather=cloudWeather(p);
    float density=lowCloudDensity(p,z,weather,t);
    if(density<.003) continue;

    // Only the unresolved end of a grazing ray dissolves into the same
    // air as the clear sky. Nearby opaque cores retain full extinction.
    float edgeResolution=smoothstep(.055,.36,visibility);
    // A coarse step spanning a cloud top would otherwise paint a solid
    // rectangular fleck. Integrate a bounded path through the lobe.
    float path=ds*inversesqrt(1.+sq(ds/1150.));
    float a=(1.-cloud.a)*(1.-exp(-density*path*.0029*edgeResolution*cloudMix.x));
    // Short probe for self-shadow on individual lobes, long probe for
    // occlusion by neighbouring towers. Warm rim limited to exposed edges.
    float sunUp=dot(sun,point/(R+z));
    // One copy of the erosion field in the native shader for both probes.
    float local=0.,shade=0.;
    for(int j=0;j<lightSamples;j++){
      float reach=j==0?130.:535.;
      float sampleD=lowCloudDensity(p+lightDir*reach,z+sunUp*reach,weather,t);
      if(j==0)local=sampleD;else shade=sampleD;
    }
    float depth=local*1.35+shade*2.07+density*.24;
    float top=smoothstep(640.,2160.,z);
    float day=smoothstep(-.10,.04,sunUp);
    float rim=sat((density-local)*1.30)*(1.-shade*.79);
    vec3 light=cloudLight(sunUp,toward,depth,top);
    light+=day*vec3(1.,.90,.78)*(.050*rim+.009*exp(-depth));
    light=min(light,vec3(1.,.994,.989));
    vec4 layer=vec4(mix(air,light,visibility),1.)*a;
    cloud+=layer;
    front+=layer*sat(.5+(towerT-t)/ds);
    if(cloud.a>.988) break;
  }
  return cloud;
}

`;
