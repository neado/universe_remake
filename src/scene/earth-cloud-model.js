import * as THREE from 'three';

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
  cloudPixels ??= makeCells();
  const texture = new THREE.Data3DTexture(cloudPixels, size, size, size);
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const earthCloudGLSL = /* glsl */ `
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

// A view ray intersects the spherical layer even if its elevation is zero.
// Rationalise the smaller root so metre-scale heights survive at Earth radius.
vec2 cloudInterval(float B,float bottom,float top,float limit) {
  float outer=(top-h)*(2.*R+top+h);
  float inner=(bottom-h)*(2.*R+bottom+h);
  if(B*B+outer<=0. || (outer<0. && B>=0.)) return vec2(0.);
  float a=sqrt(max(0.,B*B+outer));
  float b=sqrt(max(0.,B*B+inner));
  float t0=0.;
  float t1=B>0. ? outer/max(.001,B+a) : a-B;
  if(h>top) t0=-outer/max(.001,a-B);
  if(h<bottom) t0=B>0. ? inner/max(.001,B+b) : b-B;
  else if(B<0. && B*B+inner>=0.) t1=-inner/max(.001,b-B);
  return vec2(t0,min(t1,limit));
}
vec3 cloudPoint(vec3 v,float t) {
  return vec3(v.x*t,R+h+v.y*t,v.z*t);
}
// Ray steps and early exits differ across pixels. Pick the relief mip from
// the projected footprint rather than derivatives inside a divergent march.
float cloudNoise(vec2 uv,float footprint,float period) {
  float texels=footprint*float(textureSize(rock,0).x)/period;
  return textureLod(rock,uv,log2(max(1.,texels))).r;
}
// X controls humidity across fronts, Y transitions from stable sheets
// through broken stratocumulus to isolated convection.
vec2 cloudWeather(vec2 p) {
  vec2 q=rot*p/4320000.;
  vec2 shear=vec2(textureLod(rock,q+.34,0.).r,textureLod(rock,rot*q-.41,0.).r)-.5;
  vec2 front=rot*(p+shear*386000.);
  float broad=textureLod(rock,front/2460000.+.23,0.).r;
  float band=textureLod(rock,front/vec2(970000.,368000.)+.47,0.).r;
  float instability=textureLod(rock,p/162000.+.24,0.).r;
  return vec2(.56*broad+.44*band,smoothstep(.42,.66,instability));
}

// A humid convergence zone can support several generations of updrafts.
// Distort the flow across the entire field before resolving individual
// towers: boundaries may merge, taper and split across any texture tile.
float lowCloudDensity(vec2 p,float z,vec2 weather,float rayDistance) {
  if(z<=1550. || z>=3250.) return 0.;
  float level=(z-1550.)/1700.;
  vec2 q=rot*p;
  float moisture=cloudNoise(q/vec2(87900.,56800.)+.58,pixel*rayDistance,56800.);
  vec2 family=cloudCells(vec3(q/vec2(53600.,34800.)+.13,.347)).rg;
  // Dry corridors travel with the bank and are shared by its shadow.
  float bank=cloudCells(vec3(q/vec2(156000.,98000.)+.17,.41)).r;
  float dry=1.-smoothstep(.32,.61,.72*bank+.28*moisture);
  float humidity=-.068-.203*dry+.61*(weather.x-.51)+.36*(moisture-.50)
                +.48*(family.r-.47)+.11*(family.g-.48);
  vec2 flow=q+vec2(2450.,1250.)*(moisture-.5)
             +vec2(700.,1200.)*(family.gr-vec2(.48,.47))
             +vec2(-365.,112.)*level;
  // A shared lifting condensation level, shallow rolls in stable air.
  float base=.114+.145*(family.r-.47)+.11*(moisture-.5)+.16*(.47-bank);
  float bottom=smoothstep(base,base+.108,level);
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
  vec4 plume=cloudCells(vec3(flow,z-2040.)/vec3(14200.,12400.,19800.)+.27);
  vec2 curl=rot*flow+(plume.gr-.48)*vec2(353.,275.);
  float footprint=pixel*rayDistance;
  vec4 buds=cloudCells(vec3(curl,z-1700.)/vec3(4450.,3780.,4850.)+.137,cellLod(footprint,3780.));
  float ridge=dot(plume.rg,vec2(.70,.30))-.476;
  float bud=dot(buds.rgb,vec3(.54,.30,.16))-.478;
  float core=ridge+.84*humidity-.064+.30*bud-.062*smoothstep(.32,.96,level);
  float satellite=.70*bud+.35*ridge+.86*humidity-.118;
  float cap=.51+1.30*humidity+1.02*ridge+.54*bud+.28*(bank-.47);
  float edge=min(max(core,satellite),(cap-level)*.59)+.033*(buds.a-.48);
  // Turbulent entrainment erodes only the interface. Skip the extra
  // samples in both clear air and the optically dense interior.
  float detailResolution=1.-smoothstep(18000.,68000.,rayDistance);
  if(abs(edge)<.14 && detailResolution>0.) {
    vec3 fringe=vec3(rot*curl,z-1710.);
    vec4 lobes=cloudCells(fringe/vec3(1370.,1570.,1180.)+.31,cellLod(footprint,1180.));
    float fold=dot(lobes.rgb,vec3(.57,.27,.16))-.48;
    float wisps=cloudCells(fringe/vec3(440.,530.,410.)+.12*lobes.gbr,cellLod(footprint,410.)).g-.48;
    // Fade sub-cell erosion with the ray footprint so distant decks retain
    // broad volumetric structure without resolving into a moire mesh.
    edge+=(fold*.115+wisps*.043)*detailResolution*(1.-smoothstep(.05,.14,abs(edge)));
  }
  float convection=smoothstep(-.037,.060,edge)*(.51+.49*weather.y);
  return bottom*max(stable,convection*(1.-smoothstep(.915,1.,level)));
}

vec2 lowWind() { return vec2(8.5,-2.1)*cloudElapsed; }
float cloudShadow(vec2 groundPos) {
  vec2 slope=vec2(sun.x,-sun.z)/max(.14,sun.y);
  vec2 p=groundPos+lowWind();
  vec2 weather=cloudWeather(p+2150.*slope);
  float depth=0.;
  for(int j=0;j<lightSamples;j++){
    float z=1850.+540.*float(j);
    depth+=lowCloudDensity(p+z*slope,z,weather,0.);
  }
  return (1.-exp(-1.45*depth))*smoothstep(.035,.20,sun.y);
}
// Diffuse skylight remains in deep shadow and fades at night.
vec3 cloudLight(float elevation,float toward,float depth,float level) {
  float day=smoothstep(-.105,.075,elevation);
  float noon=smoothstep(.012,.36,elevation);
  // Diffuse light from neighbouring lobes reaches the shaded slopes.
  vec3 sky=mix(vec3(.615,.715,.845),vec3(.815,.873,.942),level);
  sky=mix(vec3(.415,.335,.49),sky,noon);
  vec3 beam=mix(vec3(1.,.43,.155),vec3(1.,.993,.967),noon);
  float scatter=exp(-(1.23-.18*noon)*depth);
  float forward=pow(sat(toward),12.);
  vec3 c=sky*(.94+.035*level)+beam*(.437+.10*forward-.119*level)*scatter;
  // Preserve white, sunlit water droplets without clipping the whole top.
  vec3 shoulder=max(c-.85,vec3(0.));
  c=min(c,vec3(.85))+.153*(1.-exp(-shoulder*7.8));
  return mix(vec3(.031,.047,.094)*(.72+level*.36),c,day);
}
// Adjacent rays share radial boundaries. Clip both end cells, so that
// crossing a boundary only removes a cell whose optical depth tends to zero.
// Stretch only the far fifth for grazing chords. Moving the far end of a
// ray must not drag the foreground samples across a nearby bank.
vec4 radialGrid(vec2 segment,float focus,float spacing,float maxSamples) {
  vec2 bounds=log(1.+segment/focus);
  float span=bounds.y-bounds.x;
  float count=maxSamples-1.;
  float extra=max(0.,span-spacing*count);
  return vec4((floor(bounds.x/spacing)+1.)*spacing,spacing,extra,5./count);
}
float radialBoundary(vec4 grid,float focus,int i) {
  float tail=max(0.,float(i)*grid.w-4.);
  return focus*(exp(grid.x+float(i)*grid.y+grid.z*tail*tail)-1.);
}
float deckVisibility(float t,float altitude) {
  return exp(-t*.000025*exp(-altitude/9100.));
}
vec4 lowCloudVolume(vec3 v,float B,float finish,vec3 air,float towerT,out vec4 front) {
  front=vec4(0.);
  vec2 segment=cloudInterval(B,1550.,3250.,finish);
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
  float spacing=mix(.019,.008,smoothstep(2500.,5600.,h));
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
    float a=(1.-cloud.a)*(1.-exp(-density*ds*.00218*edgeResolution));
    // Short probe for self-shadow on individual lobes, long probe for
    // occlusion by neighbouring towers. Warm rim limited to exposed edges.
    float sunUp=dot(sun,point/(R+z));
    #ifdef EARTH_FIRST
    float local=density*(1.-smoothstep(1850.,2700.,z));
    float shade=local*.48;
    #else
    // One copy of the erosion field in the native shader for both probes.
    float local=0.,shade=0.;
    for(int j=0;j<lightSamples;j++){
      float reach=j==0?188.:715.;
      float sampleD=lowCloudDensity(p+lightDir*reach,z+sunUp*reach,weather,t);
      if(j==0)local=sampleD;else shade=sampleD;
    }
    #endif
    float depth=local*.96+shade*1.63+density*.18;
    float top=smoothstep(1550.,2920.,z);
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

// Curved streamlines across a continuous upper-air moisture field. Ice
// trails stretch into combs, widen in the shear and thin at their ends.
float cirrusFilaments(vec2 p,float level,float footprint) {
  vec2 q=rot*p;
  float veil=cloudNoise(q/998000.+.21,footprint,998000.);
  float bend=cloudNoise(q/266000.+.49,footprint,266000.)-.5;
  float turn=cloudNoise(rot*q/123000.+.34,footprint,123000.)-.5;
  q.x+=bend*13500.+level*1760.;
  q.y+=bend*25500.+turn*6200.+(veil-.5)*38700.+level*640.;
  float band=cloudNoise(q/vec2(142000.,76000.)+.27,footprint,76000.);
  float moisture=smoothstep(.56,.76,.36*veil+.64*band);
  if(moisture<.002) return 0.;
  float comb=cloudNoise(q/vec2(43000.,15500.)+.52,footprint,15500.);
  vec2 flow=q+vec2(955.,1260.)*(comb-.47);
  float thread=cloudNoise(flow/vec2(24100.,4200.)+.38,footprint,4200.);
  float hairs=cloudNoise((flow+vec2(370.,210.)*thread)/vec2(9600.,1520.)+.76,footprint,1520.);
  float fibers=smoothstep(.425,.681,.42*comb+.39*thread+.19*hairs);
  return moisture*(.08+.92*fibers);
}
vec4 cirrus(vec3 v,float B,float finish,vec3 air,float towerT,out vec4 front) {
  front=vec4(0.);
  vec2 segment=cloudInterval(B,9280.,10020.,finish);
  if(segment.y<=segment.x) return vec4(0.);
  float span=segment.y-segment.x;
  vec4 ice=vec4(0.);
  vec2 wind=vec2(23.,-4.5)*cloudElapsed;
  // Integrate wisps across the slab instead of projecting a single sheet.
  const int iceSteps=8;
  float ds=span/float(iceSteps);
  float opticalStep=min(span,7300.)/float(iceSteps);
  for(int i=0;i<iceSteps;i++){
    float t=segment.x+(float(i)+.5)*ds;
    vec3 pt=cloudPoint(v,t);
    vec3 n=normalize(pt);
    float level=(length(pt)-R-9650.)/740.;
    // A grazing step spans many kilometres of ice. Filter along the ray
    // as well as across the pixel, and thin both edges of the ice layer.
    float footprint=max(pixel*t,.23*ds);
    float d=cirrusFilaments(mapPoint(n)+wind,level,footprint);
    d*=1.-smoothstep(.28,.50,abs(level));
    float a=(1.-ice.a)*(1.-exp(-d*opticalStep*.000128));
    vec4 layer=vec4(mix(air,cloudLight(dot(n,sun),dot(v,sun),.21,.89),deckVisibility(t,h)),1.)*a;
    ice+=layer;
    front+=layer*sat(.5+(towerT-t)/ds);
  }
  return ice;
}
`;
