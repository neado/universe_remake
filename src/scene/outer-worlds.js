// Illustrative worlds outside Sol. Keep catalogue IDs independent of flight
// scene coordinates, and share one program across distances and destinations.
import * as THREE from 'three';
import { STAR_SYSTEMS_CATALOG } from '../data/star-systems-catalog.js';
import { sphereNoiseGLSL, worldSeed } from './exoplanet-surfaces.js';
import { planetLiquidGLSL } from './planet-liquid.js';

const presets = new Map([
  ['proxima-d', 'rock'], ['proxima-c', 'iceGiant'], ['alpha-cen-ab', 'gas'],
  ['trappist-1c', 'toxic'], ['sirius-1', 'obsidian'], ['sirius-b-dwarf', 'dwarf'],
  ['sirius-3', 'gas'], ['sirius-4', 'iceGiant'], ['vega-b', 'gas'],
  ['vega-c', 'iceGiant'], ['vega-d', 'gas'], ['carina-d', 'gas'],
  ['carina-e', 'iceGiant'], ['carina-f', 'ice'],
  ['gargantua-halo', 'gas'], ['vela-b', 'obsidian'], ['vela-c', 'iceGiant'], ['vela-d', 'gas'],
  ['cygnus-d', 'gas'], ['dyson-ice-outpost', 'iceGiant'], ['dyson-shepherd', 'gas'],
  ['crab-frost', 'iceGiant'], ['crab-titan', 'gas'], ['sanctum-crown', 'gas'],
]);
for (const system of STAR_SYSTEMS_CATALOG) {
  if (system.isSol) continue;
  for (const planet of system.planets) {
    for (const moon of planet.moons ?? []) {
      presets.set(moon.id, (moon.color & 255) > (moon.color >>> 16) + 12 ? 'ice' : 'moon');
    }
  }
}
const kinds = { rock: 0, ice: 1, desert: 3, gas: 4, ecumenopolis: 5, toxic: 6, iceGiant: 7, moon: 8, obsidian: 11, dwarf: 12 };
const hues = new Map([
  ['car-gas', 0x977eb9], ['ori-gas', 0x87b4d6], ['bet-icegiant', 0xe8a968],
  ['car-toxic', 0xf5ab50], ['bh-toxic-far', 0xc99b49], ['bin-toxic', 0xe7cb67],
  ['arr-toxic', 0x6ac8a1], ['vela-toxic', 0x6cba84], ['arr-moon', 0xb67b5e],
  ['bin-moon', 0x917060], ['imp-icegiant', 0x50b9d4], ['kep-icegiant', 0x3982ba],
]);

export function resolveOuterSurface(body) {
  // The flight catalogue calls TRAPPIST-1h "ice", but its shared frost
  // geography takes priority in both views.
  if (body.id === 'tr1-h') return null;
  const type = presets.get(body.id) ?? body.planetType;
  if (!Object.hasOwn(kinds, type) || (type === 'desert' && !body.ring && !body.hasRing)) return null;
  const variant = body.id === 'vega-b' ? 1 : body.planetVariant ?? 0;
  // Hash the varying suffix before a fixed suffix to separate neighbours.
  const seed = worldSeed(body.id + ':outer');
  return { type, variant, seed, color: hues.get(body.id) ?? body.color ?? 0xb5bfd4 };
}

const outerGLSL = /* glsl */ `
  ${planetLiquidGLSL}
  uniform int uType;
  uniform vec3 uLight, uTint;
  uniform float uWeatherTime, uWorldSeed, uVariant, uRingDepth;
  uniform vec2 uRingSpan;
  varying vec3 localP, worldN, toEye, axis, radial;
  mat2 turn(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c,s,-s,c);
  }
  float bell(float x) { return exp(-x*x); }
  // The ring and the zonal winds share the planet's local equator.
  float transmission(vec3 p, vec3 l) {
    float slope = dot(l,axis);
    if (uRingSpan.y <= 0. || abs(slope)<.0001) return 1.;
    float t = -dot(p,axis)/slope;
    float r = (length(p+l*t)-uRingSpan.x)/uRingSpan.y;
    float zone = smoothstep(.02,.17,r)*(1.-smoothstep(.85,1.,r));
    zone *= .27+.73*smoothstep(.015,.052,abs(r-.58));
    return 1.-step(0.,t)*zone*uRingDepth*(.79+.11*sin(48.*r)+.07*sin(123.*r));
  }

  // Transport in 3D directions avoids a longitude seam. Bounded oscillation
  // keeps differential winds from stretching into fine lines after a long tour.
  vec3 atmosphere(vec3 p, float seed, float detail, inout vec3 glow) {
    bool ice = uType == 7;
    bool haze = uType == 6;
    float clock = uWeatherTime*.032;
    float lat = p.y;
    float phase = 6.283185*fract(seed);
    float flow = sin(lat*16.+phase)*.16*sin(clock*.8)+.11*cos(9.*lat+clock);
    p.xz = turn(clock*.21+flow)*p.xz;
    float jet = .23+.13*sin(seed*3.);
    vec3 centre = normalize(vec3(.49*sin(seed),jet*sign(cos(phase)+.001),1.));
    vec3 east = normalize(cross(vec3(0,1,0),centre));
    vec2 uv = vec2(dot(p,east),dot(p,cross(centre,east)));
    uv.y *= 1.48;
    float radius = length(uv)+max(0.,-dot(p,centre));
    float spiral = exp(-radius*radius*9.);
    uv = turn(spiral*3.7+clock*.32)*uv;
    float turbulence = field3(p*5.+seed)-.5;
    vec3 q = p + vec3(uv.x,uv.y,0.)*spiral*.74;
    q.y += turbulence*(haze?.29:.075);
    float curl = field3(q*vec3(9.,haze?10.:27.,10.)+seed+turbulence*2.2)-.5;
    float wisp = field3(q*vec3(24.,69.,24.)+curl*2.8+seed)-.5;
    float fibre = field3(q*vec3(72.,194.,72.)+wisp*2.4+seed)-.5;
    float lace = (field3(q*vec3(206.,516.,206.)+fibre*2.3+seed)-.5)*detail;
    float wave = curl*.52+wisp*.28+fibre*.15+lace*.09;
    float y = q.y+.116*wave;
    float zones = .5+.5*sin(y*(14.+7.*sin(phase))+phase+1.28*sin(y*8.+phase));
    float streak = sin(67.*y+3.2*curl+phase)*.062+sin(132.*y+phase)*.031;
    float fine = smoothstep(.066,.45,abs(wave)+.11*streak);
    float core = radius+.056*wave;
    float vortex = 1.-smoothstep(.09,.195,core);
    float collar = bell((core-.174)/.032);
    vec3 base;
    if (haze) {
      float plume = smoothstep(-.19,.23,wave+.49*turbulence+.074*sin(y*10.));
      base = mix(uTint*.19,mix(uTint,vec3(1.,.91,.73),.48),plume);
      base *= .89+.12*zones+.29*wave;
      base = mix(base, uTint*.32, .56*vortex);
    } else if (ice) {
      vec3 polar = mix(uTint,vec3(.86,.96,1.),.37);
      base = mix(uTint*.27,uTint, .26+.5*zones+streak+.52*wave);
      base = mix(base,polar,smoothstep(.54,.98,abs(lat))*.78);
      base *= 1.-.57*vortex;
      float highCloud = smoothstep(.18,.39,wave+.057*sin(y*82.)+.055*turbulence);
      base = mix(base,vec3(.81,.92,1.),.64*highCloud+.11*collar);
    } else {
      float belt = smoothstep(.1,.84,zones+.33*wave+streak);
      vec3 cream = mix(uTint,vec3(1.,.91,.78),.74);
      base = mix(uTint*.46,cream,belt*.82+.09);
      base *= .9+.55*wave+.6*streak+.2*fine;
      base = mix(base,mix(.24*uTint,vec3(.99,.62,.37),.26+.37*sin(phase)*sin(phase)),vortex*.86);
      base = mix(base,cream,.42*collar);
      if (uVariant > .5) {
        glow = vec3(.53,.078,.009)*(.25+.56*zones+.48*wave);
        base = mix(base,uTint,.28);
      }
    }
    return max(vec3(.001),base);
  }

  // Three scales of isolated impact basins. A crater vanishes before its
  // cell boundary so neither its rim nor its slope can jump at the seam.
  float impact(vec3 p) {
    vec3 cell = floor(p);
    float h = worldHash(cell);
    vec3 offset = vec3(h,worldHash(cell+9.),worldHash(cell-5.))-.5;
    float r = length(fract(p)-.5-.24*offset)/(.15+.19*h);
    return (bell((r-.82)*7.)*.35-bell(r*1.68))*(1.-smoothstep(.89,1.1,r));
  }
  vec3 solid(vec3 p, float seed, float detail, vec3 n, vec3 l, out float diffuse, inout vec3 glow) {
    vec3 q = p+vec3(.53,.18,.71)*seed;
    float basin = field3(q*3.);
    float ridge = field3(q*8.+basin*1.6);
    float sand = field3(q*22.+ridge*1.7);
    float rough = field3(q*68.+sand*1.9)-.5;
    float grain = field3(q*185.+rough*1.2)-.5;
    float dust = (field3(q*530.+grain*1.8)-.5)*detail;
    float height = .45*basin+.3*ridge+.18*sand+.075*rough+.034*grain+.017*dust;
    float relief = height;
    vec3 base;
    if (uType == 1) {
      float frost = smoothstep(.22,.76,height+.11*abs(p.y));
      float fissure = p.y+.37*sin(seed+3.*p.x)+.23*(ridge-.5)+.076*(sand-.5)+.014*rough;
      float cracks = bell(fissure/.012)+.52*bell((fissure-.039)/.006);
      float plates = bell((sand-.43+.06*rough)/.031);
      float water = uVariant>1.5 ? 1.-smoothstep(.34,.436,height+.13*abs(p.y)) : 0.;
      base = mix(.28*uTint,mix(uTint,vec3(1.),.78),frost);
      base = mix(base,vec3(.006,.054,.12),water);
      if (water > .001) {
        vec2 current=liquidFlow(p.xz*6.,uWeatherTime,vec2(.008,-.012),.22);
        float wave=liquidWave(current,uWeatherTime*.16,.23);
        float foam=liquidShoreFoam((.436-height)*water,wave,.12);
        base=liquidTint(base,vec3(.58,.78,.86),wave,foam*water*.34,.14);
      }
      base *= 1.-.44*cracks-.18*plates+.18*rough+.13*grain;
      relief = (height-.087*cracks-.022*plates)*(1.-.83*water);
    } else if (uType == 3) {
      float valley = p.y+.28*sin(p.z*4.1)+.38*(ridge-.5)+.1*(sand-.5)+.04*rough;
      float cut = 1.-smoothstep(.008,.067,abs(valley));
      float dunes = sin(216.*p.y+ridge*27.+sand*11.+rough*2.);
      base = mix(vec3(.189,.045,.02),vec3(.88,.46,.15),smoothstep(.12,.76,height));
      base *= .96+.08*dunes*detail+.17*grain-.57*cut;
      base = mix(base,vec3(.93,.81,.69),smoothstep(.9,.99,abs(p.y)+.07*rough));
      relief -= cut*.24;
    } else if (uType == 5) {
      float land = smoothstep(.45,.49,height);
      float coast = bell((height-.501)/.062);
      float hubs = smoothstep(.49,.76,sand+.17*rough);
      float road = bell((ridge-.47+.085*rough)/.017);
      float lights = (coast*.31+.91*hubs+.42*road)*land*(.06+.94*smoothstep(.02,.39,grain+dust));
      lights *= smoothstep(.28,.62,basin+.2*rough);
      glow = vec3(1.32,.69,.24)*lights*(1.-smoothstep(-.25,.04,dot(n,l)));
      base = mix(vec3(.005,.022,.061),vec3(.106,.147,.15)*(.56+sand),land);
      float cloud = field3(p*7.+seed+vec3(uWeatherTime*.015,0.,0.));
      base = mix(base,vec3(.72,.83,.93),smoothstep(.55,.97,cloud+.19*rough+.17*grain)*.7);
      relief *= .16*land;
    } else {
      float bowls = impact(q*4.7)+.51*impact(q*13.7)+.18*impact(q*39.);
      float fracture = abs(ridge-.52+.19*(sand-.5)+.06*rough+.016*grain);
      relief += .21*bowls;
      base = uTint*(.37+height*.96+.26*bowls+.17*rough+.21*grain+.13*dust);
      if (uType == 11) {
        float seams = bell(fracture/.012)*smoothstep(.33,.8,sand);
        base = mix(vec3(.012,.016,.025),uTint*.3,smoothstep(.31,.83,height));
        glow = (uVariant>.5?vec3(.98,.17,.013):vec3(.24,.48,.72))*seams*.65;
        relief -= .036*seams;
      }
    }
    // The physical moon mesh is already displaced. Its vertex normals can
    // turn back across a crater rim, so derive the detail basis from position.
    vec3 dir=normalize(radial);
    vec3 dx=dFdx(dir), dy=dFdy(dir);
    vec3 a=cross(dy,dir), b=cross(dir,dx);
    float det=dot(dx,a);
    vec3 grad=(a*dFdx(relief)+b*dFdy(relief))*sign(det)/max(abs(det),1.e-10);
    grad *= inversesqrt(1.+.0016*dot(grad,grad));
    diffuse = max(0.,dot(l,normalize(n-.038*grad)))*smoothstep(-.09,.13,dot(n,l));
    return base;
  }
`;

export function createOuterMaterial(surface) {
  const { type, seed, color, variant } = surface;
  return new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(0,1,0) },
      uWeatherTime: { value: 0 },
      uWorldSeed: { value: seed },
      uTint: { value: new THREE.Color(color) },
      uType: { value: kinds[type] },
      uVariant: { value: variant },
      uRingSpan: { value: new THREE.Vector2() },
      uRingDepth: { value: type === 'iceGiant' ? .23 : .54 },
    },
    vertexShader: `
      varying vec3 localP, worldN, toEye, axis, radial;
      void main() {
        localP = position;
        radial = mat3(modelMatrix)*position;
        worldN = mat3(modelMatrix)*normal;
        axis = normalize(modelMatrix[1].xyz);
        vec4 world = modelMatrix*vec4(position,1.);
        toEye = cameraPosition-world.xyz;
        gl_Position = projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      ${sphereNoiseGLSL}
      ${outerGLSL}
      void main() {
        vec3 n = normalize(worldN), p = normalize(localP), l = normalize(uLight);
        float facing = clamp(dot(n,normalize(toEye)),0.,1.);
        float mu = dot(n,l), day = smoothstep(-.11,.18,mu);
        float detail = 1.-smoothstep(.0017,.007,length(fwidth(p)));
        vec3 glow = vec3(0.);
        float diffuse = max(mu,0.);
        vec3 color;
        if (uType == 12) {
          float cell = field3(p*101.+uWorldSeed+uWeatherTime*.016);
          float veil = field3(p*18.+cell*.45);
          color = mix(vec3(.082,.25,.67),vec3(1.46,1.74,2.34),facing);
          color *= .63+.39*veil+.31*cell;
        } else {
          bool gas = uType==4 || uType==6 || uType==7;
          vec3 base;
          if (gas) base = atmosphere(p,uWorldSeed,detail,glow);
          else base = solid(p,uWorldSeed,detail,n,l,diffuse,glow);
          float shade = transmission(normalize(radial),l);
          float limb = pow(1.-facing,3.)*(.03+.81*day);
          float air = gas ? .59 : uType==5 ? .78 : uType==8 ? .012 : .17;
          vec3 scattering = uType==5 ? vec3(.048,.31,.86) : mix(uTint,vec3(.71,.81,1.),.36);
          color = base*(.015+diffuse*shade) + glow + scattering*limb*air*shade;
        }
        gl_FragColor = vec4(max(color,vec3(0.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
