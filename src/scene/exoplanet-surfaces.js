// Illustrative climates, not measurements. Keep the same geography when a
// visitor crosses between the atlas catalogue and the fictional flight chart.
import * as THREE from 'three';
import { planetLiquidGLSL } from './planet-liquid.js';

const aliases = new Map([
  ['tr1-b', 'trappist-1b'], ['tr1-d', 'trappist-1d'], ['tr1-e', 'trappist-1e'],
  ['tr1-f', 'trappist-1f'], ['tr1-g', 'trappist-1g'], ['tr1-h', 'trappist-1h'],
  ['car-lava', 'carina-b'],
]);
const climate = new Map([
  ['trappist-1b', 'lava'], ['carina-b', 'lava'], ['trappist-1f', 'eyeball'],
  ['proxima-b', 'eyeball'], ['trappist-1e', 'ocean'],
  ['trappist-1g', 'ocean'], ['trappist-1h', 'frost'], ['trappist-1d', 'desert'],
  ['carina-c', 'desert'], ['sirius-2', 'desert'],
  ['gargantua-miller', 'ocean'], ['gargantua-mann', 'frost'], ['gargantua-edmunds', 'desert'],
  ['cygnus-b', 'lava'], ['cygnus-c', 'ocean'],
  ['dyson-relay-inner', 'lava'], ['dyson-garden', 'ocean'],
  ['crab-anvil', 'lava'], ['sanctum-mirror', 'ocean'], ['sanctum-ember', 'desert'],
]);
const worldTypes = new Map([['lava', 2], ['ocean', 9], ['eyeball', 10], ['desert', 3], ['frost', 1]]);

export function worldSeed(key) {
  let seed = 2166136261;
  for (const c of key) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  return (seed >>> 0) / 4294967296 * 31;
}

export function resolveWorldSurface(body) {
  const key = aliases.get(body.id) ?? body.id;
  const type = climate.get(key) ?? body.planetType;
  // The ringed desert keeps its own projected shadow in the flight scene.
  if (!worldTypes.has(type) || body.ring || body.hasRing) return null;
  let variant = 0;
  if (type === 'lava') variant = key === 'carina-b' ? 1 : body.planetVariant ?? 0;
  if (type === 'eyeball') variant = key === 'proxima-b' ? .37 : .64;
  if (type === 'ocean') variant = key === 'trappist-1e' ? .55 : key === 'kep-22b' ? .71 : .76;
  // Adjacent catalogue suffixes can have nearly identical low frequency
  // fields. Move the outer ocean into another noise domain.
  const seed = worldSeed(key === 'trappist-1g' ? 'outer-ocean:' + key : key);
  return { type, seed, variant };
}

// One shared shader for the five climates. Direction-space sampling keeps
// rifts and coastlines continuous at the date line and poles.
export const sphereNoiseGLSL = /* glsl */ `
  float worldHash(vec3 p) {
    p = fract(p * vec3(.1031, .11369, .13787));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }
  float field3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    vec3 x = vec3(1,0,0), y=x.zxy, z=x.yzx;
    return mix(mix(mix(worldHash(i),worldHash(i+x),f.x),mix(worldHash(i+y),worldHash(i+x+y),f.x),f.y),
      mix(mix(worldHash(i+z),worldHash(i+x+z),f.x),mix(worldHash(i+y+z),worldHash(i+1.),f.x),f.y),f.z);
  }
`;
const worldGLSL = /* glsl */ `
  ${sphereNoiseGLSL}
  ${planetLiquidGLSL}
  // An explicit output keeps ANGLE's HLSL backend from treating the early
  // returns for different climates as an uninitialized function result.
  void worldSurface(out vec3 color, vec3 p, vec3 n, vec3 l, vec3 eye, int kind, float seed, float variant, float time) {
    color = vec3(0.);
    float mu = dot(n,l);
    float edge = 1.-clamp(dot(n,eye),0.,1.);
    float day = smoothstep(-.08,.24,mu);
    float light = max(0.,mu) * day;
    if (kind == 10) {
      // Orient the ice boundary and underlying plates towards the star.
      vec3 east = normalize(cross(abs(l.y) < .99 ? vec3(0,1,0) : vec3(1,0,0), l));
      p = vec3(dot(n,east),dot(n,cross(l,east)),mu);
    }
    float pixel = length(fwidth(p));
    float fine = 1.-smoothstep(.003,.021,pixel);
    vec3 q = p + vec3(.147,.21,-.126) * seed;
    float province = field3(q*2.96);
    float bend = field3(q.zyx*6.8 + province*1.06);
    float ridge = field3(q*15.2 + vec3(bend,province,bend)*1.56);
    float grit = field3(q*43. + ridge*2.14);
    float grain = (field3(q*123. + grit*1.7)-.5)*fine;
    // Fade each octave before it can flicker during a flyby. The broad
    // landforms stay anchored to the same direction at catalogue distance.
    float nearMix = 1.-smoothstep(.0019,.0065,pixel);
    float strata = 0., fleck = 0.;
    if (nearMix > 0.) {
      strata = (field3(q*348. + vec3(grain,grit,ridge)*2.3)-.5)*nearMix;
      fleck = (field3(q*983. + strata*1.6)-.5)*(1.-smoothstep(.00062,.002,pixel));
    }
    float reliefDetail = strata+.51*fleck;
    float mass = .48*province + .26*bend + .16*ridge + .10*grit + .036*grain + .023*reliefDetail;
    if (kind == 3 || kind == 1) {
      // Rift width, dune flow and cliff light use the same height field.
      float rift = p.y + .24*p.x + .16*sin(p.z*4.3+seed) + .18*(bend-.5) + .045*(ridge-.5);
      float wall = min(abs(rift),abs(rift-.076*sin(p.x*8.+seed))+.009);
      float valley = (1.-smoothstep(.006,.046+pixel,wall))*smoothstep(.21,.65,province);
      float wash = sin(p.x*42. + p.z*17. + bend*14. + ridge*4.);
      float dune = .5+.5*sin(p.y*207.+wash*2.+mass*19.);
      float relief = .29*bend + .083*ridge + .029*grit + .009*grain + .004*reliefDetail - .16*valley;
      vec3 dx = dFdx(n), dy = dFdy(n);
      vec3 a = cross(dy,n), b = cross(n,dx);
      float det = dot(dx,a);
      vec3 grad = (a*dFdx(relief)+b*dFdy(relief))*sign(det)/max(abs(det),1.e-10);
      float diffuse = max(dot(l,normalize(n-.026*grad)),0.)*day;
      if (kind == 1) {
        vec3 ice = mix(vec3(.114,.216,.32),vec3(.82,.88,.91),smoothstep(.32,.68,mass));
        float seam = (1.-smoothstep(.001,.008+pixel,wall))*(.4+.6*ridge);
        ice = mix(ice,vec3(.057,.148,.22),seam);
        float fissure = (1.-smoothstep(.003,.027,abs(grit-.47+.064*grain+.017*strata)))*nearMix;
        color = ice*(.032+.94*diffuse)*(.94+.12*grit+.11*grain+.21*reliefDetail-.15*fissure) + vec3(.10,.22,.30)*edge*edge*day;
        return;
      }
      vec3 basalt = mix(vec3(.107,.039,.031),vec3(.41,.136,.054),.5+.5*sin(seed));
      vec3 sand = mix(basalt,vec3(.86,.49,.214),smoothstep(.25,.72,mass));
      sand *= .92+.07*wash+.14*fine*(dune-.5)+.12*grain+.21*reliefDetail;
      sand = mix(sand, vec3(.096,.031,.016),valley*.79);
      sand = mix(sand,vec3(.84,.77,.67),smoothstep(.91,.99,abs(p.y)+.093*(grit-.5)));
      color = sand*(.024+diffuse) + vec3(.34,.12,.041)*edge*edge*day;
      return;
    }
    if (kind == 2) {
      // A few long branching fissures feed calderas. Most of the crust is
      // cold basalt; ash-rich worlds have fewer open pools.
      float vein = dot(p,vec3(.26,.71,.47)) + .49*(bend-.5) + .13*(ridge-.5) + .038*(grit-.5);
      float fault = abs(vein+.23*sin(4.7*p.x+seed));
      float branch = abs(ridge-.54 + .26*(province-.5)+.13*(grit-.5)+.077*grain);
      float ash = smoothstep(.31,.69,.62*province+.38*grit);
      float feeder = 1.-smoothstep(.001,.010+pixel*.5,fault);
      float rivers = (1.-smoothstep(.003,.053,branch))*smoothstep(.41,.65,mass)*smoothstep(.29,.75,grit+.22*grain);
      float vents = smoothstep(.615+.041*variant,.81+.04*variant,mass+.129*(grit-.5)+.15*grain);
      float pulse = .95+.05*sin(1.4*time+ridge*9.);
      float heat = clamp((feeder*(.27+.73*ash)+rivers*.86+vents)*pulse,0.,1.);
      vec3 crust = mix(vec3(.013,.012,.016),vec3(.18,.096,.065),mass*mass+grit*.17);
      float scarp = 1.-abs(2.*ridge-1.);
      crust *= .52+.38*scarp+.39*grit+.26*grain+.37*reliefDetail;
      vec3 melt = mix(vec3(.41,.021,.002),vec3(1.68,.283,.014),smoothstep(.24,.74,heat));
      melt = mix(melt,vec3(2.6,1.18,.23),smoothstep(.73,1.,heat));
      float hot = .36*exp(-fault*19.)*ash+.10*exp(-branch*9.)*ash*grit;
      color = crust*(.062+light) + melt*heat + vec3(.69,.068,.006)*(hot+.38*edge*edge*day);
      return;
    }
    float water, ice, shelf;
    if (kind == 10) {
      float thaw = mu - variant + .33*(mass-.5) + .063*(grit-.5) + .023*grain+.018*reliefDetail;
      water = smoothstep(-.006,.009,thaw);
      shelf = 1.-smoothstep(.0,.14,abs(thaw));
      ice = 1.-water;
    } else {
      float land = mass - variant + .04*(grit-.5);
      shelf = smoothstep(-.071,.016,land);
      ice = smoothstep(.84,.97,abs(p.y)+.22*(mass-.5));
      water = (1.-smoothstep(.014,.027,land))*(1.-ice);
    }
    vec3 sea = mix(vec3(.003,.016,.061),vec3(.008,.097,.21),smoothstep(.26,.66,mass));
    sea = mix(sea,vec3(.01,.39,.41),shelf*(.53+.41*ridge));
    if(water>.001) {
      vec2 flow=liquidFlow(p.xz+vec2(.31,.57)*p.y,time,vec2(.00032,-.00019),.041);
      float wave=liquidWave(flow,time*.14,.016);
      float foam=liquidShoreFoam(1.-shelf,wave,.37);
      sea=liquidTint(sea,vec3(.47,.76,.84),wave,foam*.24,.085);
    }
    vec3 rock = mix(vec3(.024,.065,.036),vec3(.33,.196,.093),smoothstep(.55,.73,mass+.09*(ridge-.5)));
    float crags = abs(grit-.52+.22*grain+.075*strata);
    rock *= .71+.55*smoothstep(.026,.23,crags)+.45*grain+.58*reliefDetail;
    vec3 glacier = mix(vec3(.24,.43,.55),vec3(.88,.95,.97),.22+.57*ridge+.20*grit);
    glacier *= .94+.15*grain+.22*reliefDetail-.24*shelf;
    vec3 base = mix(mix(rock,glacier,ice),sea,water);
    // A rotating storm around an off-centre low, with broken high cirrus.
    vec3 centre = normalize(vec3(.65*sin(seed),.45*cos(seed),.82));
    float d = length(p-centre);
    float swirl = (1.8+.93*sin(seed))*exp(-d*5.2)+.012*time;
    vec3 air = p*cos(swirl) + cross(centre,p)*sin(swirl) + centre*dot(centre,p)*(1.-cos(swirl));
    float stream = field3(air*vec3(5.,9.,5.) + seed + bend*.61);
    float veil = field3(air*vec3(17.,38.,17.) + stream*2.7 + seed);
    float billow = field3(air*vec3(56.,119.,66.) + veil*2.6 + seed)-.5;
    float wisp = nearMix > 0. ? (field3(air*388. + billow*2.1 + seed)-.5)*nearMix : 0.;
    float plume = smoothstep(.534,.78,stream*.55+veil*.32+.065+.21*billow+.14*wisp);
    float spiral = (1.-smoothstep(.17,.49,d))*smoothstep(.025,.062,d);
    float cloud = clamp(plume*.73+spiral*(.035+.48*veil+.32*billow+.23*wisp),0.,.9);
    if (kind == 10) cloud *= .43+.33*water;
    base = mix(base,vec3(.81,.866,.936),cloud);
    vec3 halfDir = l+eye;
    float shine = clamp(dot(n,halfDir)/max(.00001,length(halfDir)),0.,1.);
    float glint = (.28*pow(shine,145.)+.048*pow(shine,17.))*water*(1.-cloud)*light;
    vec3 night = vec3(.004,.012,.024) * (.45+.55*ice);
    vec3 rim = vec3(.086,.34,.73)*pow(edge,3.)*(.04+.63*day);
    color = base*(night+.98*light) + vec3(1.,.92,.81)*glint + rim
      + vec3(.073,.107,.127)*exp(-abs(mu)*12.)*(.27+.73*edge);
  }
`;

export function createWorldMaterial(surface) {
  const kind = worldTypes.get(surface.type);
  return new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(0,1,0) },
      uWeatherTime: { value: 0 },
      uType: { value: kind },
      uWorldSeed: { value: surface.seed },
      uClimate: { value: surface.variant },
    },
    vertexShader: `
      varying vec3 localP, worldN, toEye;
      void main() {
        localP = normal;
        worldN = mat3(modelMatrix)*normal;
        vec4 world = modelMatrix*vec4(position,1.);
        toEye = cameraPosition-world.xyz;
        gl_Position = projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      varying vec3 localP, worldN, toEye;
      uniform vec3 uLight;
      uniform float uWeatherTime, uWorldSeed, uClimate;
      uniform int uType;
      ${worldGLSL}
      void main() {
        vec3 color;
        worldSurface(color,normalize(localP),normalize(worldN),normalize(uLight),
          normalize(toEye),uType,uWorldSeed,uClimate,uWeatherTime);
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
