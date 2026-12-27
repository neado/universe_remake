import * as THREE from 'three';
import { EDMUNDS_HIGH_DESERT } from './edmunds-desert.js';
import { createLandingGrid } from './landing-grid.js';
import { inEstate } from './earth-estate.js';
import {
  MARTIAN_MOONS, martianSurfaceSkyGLSL,
  martianStarlight, setMartianMoonTopocentric,
} from './martian-surface-sky.js';
import { attachLunarEarth, lunarEarthLitFraction, lunarStarlight, lunarVacuumSkyGLSL } from './lunar-observer.js';

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;

function hashStr(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

function seededRng(seed) {
  let s = hashStr(seed) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mk(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}


/**
 * 写实硬核科幻行星生态色板（《星际穿越》《火星救援》《死亡搁浅》低饱和真实物理大气）：
 * - 火星（rust-canyon）：氧化铁红岩地貌 + 稀薄 CO2 琥珀暮色天穹
 * - 程序行星按 seed 轮换冰原玄武岩（cryo-basalt）、泰坦硅藻盐湖（amber-haze）、黑曜石荒原（ash-caldera）
 */
const WORLD_BIOME_PRESETS = {
  mercury: {
    name: 'mercury-crater', airless: true, skyBody: 'blazing-sun', floraStyle: 'barren',
    zenith: [0.01, 0.01, 0.02], midSky: [0.03, 0.03, 0.05], horizon: [0.14, 0.12, 0.10],
    fog: '#1c1a18', groundLow: '#222326', groundMid: '#4c4e54', groundHigh: '#858890',
    rockColor: '#2d3036', basaltColor: '#3a3e46', crystalColor: '#ffd27d',
  },
  venus: {
    name: 'venus-inferno', airless: false, skyBody: 'none', floraStyle: 'obsidian-spires', lavaVeins: true,
    zenith: [0.22, 0.11, 0.03], midSky: [0.58, 0.34, 0.10], horizon: [0.95, 0.68, 0.24],
    fog: '#b87628', groundLow: '#28160c', groundMid: '#5c3818', groundHigh: '#9c682c',
    rockColor: '#22140e', basaltColor: '#332016', crystalColor: '#ff7b38',
  },
  earth: {
    name: 'earth-alpine', airless: false, skyBody: 'none', floraStyle: 'lush',
    zenith: [0.06, 0.24, 0.62], midSky: [0.24, 0.52, 0.86], horizon: [0.72, 0.88, 0.98],
    fog: '#80c7ec', groundLow: '#589433', groundMid: '#93c33e', groundHigh: '#77b366',
    rockColor: '#48525c', basaltColor: '#56626e', crystalColor: '#54f0d2',
  },
  moon: {
    name: 'luna-maria', airless: true, skyBody: 'earth', floraStyle: 'barren',
    zenith: [0.008, 0.01, 0.02], midSky: [0.02, 0.025, 0.04], horizon: [0.09, 0.10, 0.13],
    fog: '#161920', groundLow: '#2e3136', groundMid: '#686d75', groundHigh: '#aeb4be',
    rockColor: '#3d4148', basaltColor: '#4c515a', crystalColor: '#7be4ff',
  },
  mars: {
    name: 'rust-canyon', airless: false, skyBody: 'phobos-deimos', martianAtmosphere: true, floraStyle: 'martian-canyon', iceSeepage: true,
    zenith: [0.16, 0.105, 0.094], midSky: [0.43, 0.245, 0.148], horizon: [0.87, 0.47, 0.255],
    fog: '#8e4b30', groundLow: '#2b242c', groundMid: '#9a4728', groundHigh: '#d87a42',
    rockColor: '#48342e', basaltColor: '#2d282c', crystalColor: '#58e8ff',
  },
  phobos: {
    name: 'phobos-monolith', airless: true, skyBody: 'mars', floraStyle: 'barren',
    zenith: [0.01, 0.01, 0.02], midSky: [0.04, 0.025, 0.03], horizon: [0.18, 0.10, 0.08],
    fog: '#211514', groundLow: '#2c2220', groundMid: '#58443e', groundHigh: '#82685e',
    rockColor: '#382b28', basaltColor: '#463632', crystalColor: '#ff9d5c',
  },
  deimos: {
    name: 'deimos-regolith', airless: true, skyBody: 'mars', floraStyle: 'barren',
    zenith: [0.01, 0.01, 0.02], midSky: [0.03, 0.025, 0.03], horizon: [0.16, 0.12, 0.10],
    fog: '#1e1917', groundLow: '#342c28', groundMid: '#6b5c52', groundHigh: '#9c8a7c',
    rockColor: '#3e3530', basaltColor: '#4e443d', crystalColor: '#ffd084',
  },
  jupiter: {
    name: 'jovian-aerostat', airless: false, skyBody: 'ringed-giant', floraStyle: 'xeno',
    zenith: [0.08, 0.05, 0.12], midSky: [0.42, 0.22, 0.18], horizon: [0.92, 0.62, 0.38],
    fog: '#985c42', groundLow: '#322026', groundMid: '#7c4c3e', groundHigh: '#d49a6a',
    rockColor: '#3d282e', basaltColor: '#4e3438', crystalColor: '#ffae52',
  },
  io: {
    name: 'io-caldera', airless: true, skyBody: 'jupiter', floraStyle: 'obsidian-spires', lavaVeins: true,
    zenith: [0.02, 0.02, 0.03], midSky: [0.12, 0.09, 0.03], horizon: [0.46, 0.36, 0.08],
    fog: '#3d3012', groundLow: '#28220c', groundMid: '#8c761e', groundHigh: '#e0be38',
    rockColor: '#221c14', basaltColor: '#342b1a', crystalColor: '#ff642e',
  },
  europa: {
    name: 'europa-chaos', airless: true, skyBody: 'jupiter', floraStyle: 'crystal-blades',
    zenith: [0.01, 0.02, 0.05], midSky: [0.05, 0.12, 0.22], horizon: [0.28, 0.52, 0.72],
    fog: '#2c4c68', groundLow: '#385872', groundMid: '#82b0cc', groundHigh: '#dcf4ff',
    rockColor: '#4a6882', basaltColor: '#5c829e', crystalColor: '#58f4ff',
  },
  ganymede: {
    name: 'ganymede-grooves', airless: true, skyBody: 'jupiter', floraStyle: 'crystal-blades',
    zenith: [0.01, 0.02, 0.04], midSky: [0.05, 0.08, 0.14], horizon: [0.22, 0.30, 0.40],
    fog: '#283646', groundLow: '#2c3640', groundMid: '#5c6c7a', groundHigh: '#a4b8c8',
    rockColor: '#38424c', basaltColor: '#485460', crystalColor: '#7be4ff',
  },
  callisto: {
    name: 'callisto-valhalla', airless: true, skyBody: 'jupiter', floraStyle: 'barren',
    zenith: [0.01, 0.01, 0.03], midSky: [0.03, 0.04, 0.08], horizon: [0.14, 0.16, 0.24],
    fog: '#1c202c', groundLow: '#22242e', groundMid: '#484c5c', groundHigh: '#848c9e',
    rockColor: '#2c303c', basaltColor: '#3a3f4e', crystalColor: '#98d8ff',
  },
  saturn: {
    name: 'kronos-citadel', airless: false, skyBody: 'saturn-rings', floraStyle: 'xeno',
    zenith: [0.06, 0.08, 0.18], midSky: [0.28, 0.26, 0.22], horizon: [0.88, 0.74, 0.48],
    fog: '#968058', groundLow: '#363024', groundMid: '#78684c', groundHigh: '#cfb888',
    rockColor: '#423b2e', basaltColor: '#544c3c', crystalColor: '#ffe082',
  },
  titan: {
    name: 'titan-methane', airless: false, skyBody: 'saturn-rings', floraStyle: 'xeno',
    zenith: [0.14, 0.09, 0.04], midSky: [0.46, 0.28, 0.10], horizon: [0.88, 0.56, 0.20],
    fog: '#a66828', groundLow: '#1c2628', groundMid: '#5c462c', groundHigh: '#987648',
    rockColor: '#28221c', basaltColor: '#383026', crystalColor: '#58e8d8',
  },
  uranus: {
    name: 'uranus-diamond', airless: false, skyBody: 'ringed-giant', floraStyle: 'crystal-blades',
    zenith: [0.02, 0.12, 0.22], midSky: [0.10, 0.38, 0.48], horizon: [0.48, 0.86, 0.90],
    fog: '#4c9ca6', groundLow: '#1e3e48', groundMid: '#468292', groundHigh: '#b4f0f5',
    rockColor: '#284c58', basaltColor: '#366270', crystalColor: '#88ffff',
  },
  neptune: {
    name: 'neptune-supersonic', airless: false, skyBody: 'ringed-giant', floraStyle: 'crystal-blades',
    zenith: [0.02, 0.05, 0.24], midSky: [0.08, 0.20, 0.58], horizon: [0.32, 0.58, 0.96],
    fog: '#3868b8', groundLow: '#182852', groundMid: '#2e5298', groundHigh: '#8ec0ff',
    rockColor: '#203464', basaltColor: '#2c4682', crystalColor: '#66dcff',
  },
};

// The atlas and deep-space charts approach the same ice ocean from
// different orbits. Neither landing belongs in the random biome pool.
const MILLER_ICE_SHELF = {
  name: 'miller-ice-shelf', airless: false, skyBody: 'none', floraStyle: 'crystal-blades',
  zenith: [0.015, 0.045, 0.11], midSky: [0.09, 0.24, 0.38], horizon: [0.58, 0.80, 0.91],
  fog: '#759eb8', groundLow: '#285570', groundMid: '#79abc4', groundHigh: '#def6fb',
  rockColor: '#365871', basaltColor: '#4f7894', crystalColor: '#93edff',
};

// Europa II is a landable ice ocean in Orion, not Jupiter's airless moon.
const ORION_PACK_ICE = {
  name: 'orion-pack-ice', airless: false, skyBody: 'none', floraStyle: 'crystal-blades',
  zenith: [0.012, 0.035, 0.092], midSky: [0.065, 0.21, 0.34], horizon: [0.46, 0.81, 0.84],
  fog: '#6994ab', groundLow: '#16395b', groundMid: '#82b9d1', groundHigh: '#e9f8ff',
  rockColor: '#334f69', basaltColor: '#527492', crystalColor: '#86efec',
};

// A fictional twilight palette for both landing sites. Keep their local
// vegetation, but neither chart puts a ringed giant in this system.
const TRAPPIST_E_TWILIGHT = {
  name: 'trappist-e-twilight', airless: false, skyBody: 'none', floraStyle: 'xeno',
  zenith: [0.025, 0.052, 0.14], midSky: [0.08, 0.20, 0.36], horizon: [0.94, 0.57, 0.37],
  fog: '#798995', groundLow: '#163847', groundMid: '#43776e', groundHigh: '#b8c599',
  rockColor: '#24404a', basaltColor: '#304451', crystalColor: '#79e8dc',
};
const TRAPPIST_E_GROVE = { ...TRAPPIST_E_TWILIGHT, floraStyle: 'lush' };

const EXPEDITION_BIOMES = [
  // Preserve procedural rust-canyon worlds, including their fictitious ring.
  // Only the real Mars preset owns the dusty corridor and Phobos / Deimos.
  {
    ...WORLD_BIOME_PRESETS.mars, martianAtmosphere: false, skyBody: 'twin-moons-ring',
    zenith: [0.04, 0.04, 0.13], midSky: [0.26, 0.13, 0.22], horizon: [0.92, 0.46, 0.21],
  },
  {
    name: 'cryo-basalt', airless: false, skyBody: 'ringed-giant', floraStyle: 'crystal-blades',
    zenith: [0.03, 0.08, 0.16], midSky: [0.14, 0.26, 0.38], horizon: [0.58, 0.72, 0.80],
    fog: '#5e798c', groundLow: '#26333f', groundMid: '#485d6c', groundHigh: '#8ea2ae',
    rockColor: '#232b34', basaltColor: '#2e3844', crystalColor: '#7be4ff',
  },
  {
    name: 'amber-haze', airless: false, skyBody: 'saturn-rings', floraStyle: 'xeno',
    zenith: [0.07, 0.07, 0.13], midSky: [0.28, 0.23, 0.21], horizon: [0.78, 0.62, 0.42],
    fog: '#8e7152', groundLow: '#3a3228', groundMid: '#766149', groundHigh: '#a88c68',
    rockColor: '#2b2622', basaltColor: '#3a342e', crystalColor: '#f2b85c',
  },
  {
    name: 'emerald-xeno', airless: false, skyBody: 'ringed-giant', floraStyle: 'lush',
    zenith: [0.03, 0.14, 0.22], midSky: [0.10, 0.36, 0.38], horizon: [0.46, 0.78, 0.68],
    fog: '#4c8276', groundLow: '#1c322e', groundMid: '#2f5c4e', groundHigh: '#74a88e',
    rockColor: '#243436', basaltColor: '#304446', crystalColor: '#68ffd8',
  },
  {
    name: 'volcanic-hell', airless: false, skyBody: 'ringed-giant', floraStyle: 'obsidian-spires', lavaVeins: true,
    zenith: [0.08, 0.03, 0.05], midSky: [0.28, 0.10, 0.08], horizon: [0.78, 0.32, 0.16],
    fog: '#7a3624', groundLow: '#1c1416', groundMid: '#442622', groundHigh: '#7c4432',
    rockColor: '#1a1416', basaltColor: '#281e20', crystalColor: '#ff6e38',
  },
  {
    name: 'vacuum-crater', airless: true, skyBody: 'ringed-giant', floraStyle: 'barren',
    zenith: [0.01, 0.01, 0.03], midSky: [0.03, 0.04, 0.07], horizon: [0.12, 0.15, 0.22],
    fog: '#181e28', groundLow: '#242832', groundMid: '#4e5464', groundHigh: '#8c94a6',
    rockColor: '#2e3340', basaltColor: '#3c4252', crystalColor: '#7be4ff',
  },
];

// Match the catalogue's ochre rock on descent. Keep the same near-vacuum
// gameplay and props, without the procedural giant in the landing sky.
const PROXIMA_D_REGOLITH = {
  ...EXPEDITION_BIOMES.find(b => b.name === 'vacuum-crater'),
  skyBody: 'none', groundLow: '#5a2b22', groundMid: '#c4613c', groundHigh: '#eeab78',
};

// Carry the illustrated orbital crust onto the ground, not the procedural
// giant. Keep each site's seeded pressure, weather, survey fauna and station.
const TRAPPIST_B_CRUST = {
  surfaceRifts: 'lava', skyBody: 'none',
  zenith: [0.05, 0.03, 0.06], midSky: [0.29, 0.095, 0.07], horizon: [0.94, 0.41, 0.18],
  fog: '#804637', groundLow: '#391b1a', groundMid: '#874535', groundHigh: '#b77758',
  rockColor: '#473034', basaltColor: '#392c31',
};
const TRAPPIST_H_CRUST = {
  surfaceRifts: 'frost', skyBody: 'none',
  zenith: [0.02, 0.04, 0.09], midSky: [0.095, 0.20, 0.32], horizon: [0.61, 0.76, 0.88],
  fog: '#7391aa', groundLow: '#396185', groundMid: '#97bcd3', groundHigh: '#edf6ff',
  rockColor: '#5e7f98', basaltColor: '#536c85',
};

// Both charts depict lava fissures on Carina b. Unlike TRAPPIST, this
// system does have ringed neighbours: leave the local sky and weather intact.
const CARINA_B_CRUST = {
  surfaceRifts: 'lava', groundLow: '#2d1821', groundMid: '#793627', groundHigh: '#c3774b',
  rockColor: '#442731', basaltColor: '#32232a',
};

export function getExpeditionBiome(seed, isMars = null, site = null) {
  const text = String(seed ?? '').toLowerCase();
  const parts = text.split(':');
  const local = resolveSiteBiome(text, parts, isMars);
  if (isMars || parts.length < 2 || !EXPEDITION_BIOMES.includes(local)) return local;
  const target = parts.at(-1);
  if (target === 'carina-b' || target === 'car-lava') return { ...local, ...CARINA_B_CRUST };
  if (target === 'trappist-1b' || target === 'tr1-b') return { ...local, ...TRAPPIST_B_CRUST };
  if (target === 'trappist-1h' || target === 'tr1-h') return { ...local, ...TRAPPIST_H_CRUST };
  // No ring system in either TRAPPIST chart. Suppress just the generic
  // sky ring on these landing routes; keep their seeded bodies and twilight.
  if (target === 'trappist-1c' || target === 'trappist-1d' || target === 'tr1-d'
    || target === 'trappist-1f' || target === 'tr1-f' || target === 'tr1-g') {
    return { ...local, hideSkyRing: true };
  }
  // Carry Vela b's illustrated carbon crust and metallic haze into the lush
  // landing variant. Preserve its seeded habitat, sky companion and survey.
  if (target === 'vela-b' && local.name === 'emerald-xeno') {
    return {
      ...local, metalMist: true,
      zenith: [0.025, 0.04, 0.10], midSky: [0.115, 0.24, 0.37], horizon: [0.56, 0.80, 0.92],
      fog: '#527589', groundLow: '#15171f', groundMid: '#363d52', groundHigh: '#768697',
      rockColor: '#272936', basaltColor: '#2e3543',
    };
  }
  // Only generic flight-sector terrain is inferred from the orbiter. Named
  // environments above and the atlas's procedural seed sequence take priority.
  if (!site) return local;
  const family = {
    ice:'cryo-basalt', moon:'vacuum-crater', desert:'amber-haze',
    lava:'volcanic-hell', obsidian:'vacuum-crater', toxic:'amber-haze',
    ocean:'emerald-xeno', eyeball:'cryo-basalt',
  }[site.type];
  const base=EXPEDITION_BIOMES.find(b=>b.name===family);
  if (!base) return local;
  const result={...base, skyBody:site.parentColor!=null?'ringed-giant':'none',
    parentColor:site.parentColor, hideSkyRing:!site.ring};
  if (site.type==='ice') Object.assign(result,{
    groundLow:'#254661',groundMid:'#749bb3',groundHigh:'#d4eef6',
    rockColor:'#47657e',basaltColor:'#5882a1',crystalColor:'#b2f5ff',
  });
  return result;
}

function resolveSiteBiome(text, parts, isMars) {
  // Only the final token identifies the destination; earlier tokens can be user input.
  const target = parts.at(-1);
  if (!isMars && parts.length > 1 && target === 'trappist-1e') return TRAPPIST_E_TWILIGHT;
  if (!isMars && parts.length > 1 && target === 'tr1-e') return TRAPPIST_E_GROVE;
  if (!isMars && parts.length > 1 && target === 'ori-ice') return ORION_PACK_ICE;
  if (!isMars && parts.length > 1 && target === 'proxima-d') return PROXIMA_D_REGOLITH;
  if (!isMars && parts.length > 1 && (target === 'gargantua-miller' || target === 'bh-ice')) return MILLER_ICE_SHELF;
  if (!isMars && parts.length > 1 && target === 'gargantua-edmunds') return EDMUNDS_HIGH_DESERT;
  for (let i = parts.length - 1; i >= 1; i -= 1) {
    // An explicit non-Mars target (including a generated namesake) overrides
    // a 'mars' token in the user's seed. Legacy seed-only Mars lookups still work.
    if (parts[i] === 'mars' && (isMars === false || i !== parts.length - 1)) return EXPEDITION_BIOMES[0];
    if (WORLD_BIOME_PRESETS[parts[i]]) return WORLD_BIOME_PRESETS[parts[i]];
  }
  if (isMars) return WORLD_BIOME_PRESETS.mars;
  const local = EXPEDITION_BIOMES[hashStr(text) % EXPEDITION_BIOMES.length];
  // The inner relay's seeded canyon inherits Martian brine. Show hot basalt
  // instead, without switching to the volcanic station or changing the sky.
  if (parts.length > 1 && target === 'dyson-relay-inner' && local.iceSeepage) {
    return {
      ...local, iceSeepage: false, surfaceRifts: 'lava',
      groundLow: '#351d19', groundMid: '#71362a', groundHigh: '#c37542',
    };
  }
  return local;
}

// Illustrative companion on the same dome, not a second light or shadow pass.
// Use the existing solar direction so pause and photo presets stay in sync.
const cygnusSkyGLSL = /* glsl */ `
        vec3 east = normalize(vec3(-sun.z, 0.0, sun.x));
        vec3 cygnusSecondary = normalize(sun + 0.22 * east - 0.05 * cross(east, sun));
        vec3 offset = dir - cygnusSecondary;
        float r2 = dot(offset, offset);
        float aa = clamp(0.65 * fwidth(r2), 0.000025, 0.00020);
        float companionDisc = 1.0 - smoothstep(0.00060 - aa, 0.00060 + aa, r2);
        float corona = (1.0 - smoothstep(0.0005, 0.004, r2)) / (1.0 + 1150.0 * r2);
        float visible = smoothstep(0.03, 0.10, cygnusSecondary.y) * smoothstep(0.0, 0.03, dir.y)
          * (1.0 - smoothstep(0.0, 2.0, uAltitude));
        col += visible * (vec3(1.0, 0.42, 0.19) * companionDisc + vec3(0.45, 0.10, 0.035) * corona);`;

/** 真实物理瑞利/米氏散射大气穹顶（无夸张糖果带，干净深邃地平线散射） */
export function createExpeditionSky(biome, { observerId = null, lunarObserverSite = null, lunarEarthFactory = null } = {}) {
  const lunar = observerId === 'moon' && biome.name === 'luna-maria' && biome.airless === true;
  const martian = observerId === 'mars' && biome.martianAtmosphere === true;
  const binary = (observerId === 'cygnus-b' || observerId === 'cygnus-c') && EXPEDITION_BIOMES.includes(biome);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uAltitude: { value: 0 },
      uTime: { value: 0 },
      uZenith: { value: new THREE.Vector3(...biome.zenith) },
      uMid: { value: new THREE.Vector3(...biome.midSky) },
      uHorizon: { value: new THREE.Vector3(...biome.horizon) },
      uAirless: { value: biome.airless ? 1.0 : 0.0 },
      uMartian: { value: biome.martianAtmosphere ? 1.0 : 0.0 },
      uSunDirection: { value: new THREE.Vector3(-.48, .46, -.86).normalize() },
      uSunScale: { value: biome.skyBody === 'blazing-sun' ? 2.6 : 1.0 },
      uTwinTwilight: { value: biome.skyBody === 'twin-moons-ring' ? 1.0 : 0.0 },
      ...(martian ? {
        uPhobos: { value: new THREE.Vector4() },
        uDeimos: { value: new THREE.Vector4() },
        uMartianDust: { value: .72 },
        uMartianStars: { value: 0 },
      } : {}),
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uAltitude;
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform float uAirless;
      uniform float uMartian;
      uniform vec3 uSunDirection;
      uniform float uSunScale;
      uniform float uTwinTwilight;
      varying vec3 vDir;
      ${martian ? '#define MARTIAN_OBSERVER\n' + martianSurfaceSkyGLSL : ''}
      ${lunar ? '#define LUNAR_OBSERVER\n' + lunarVacuumSkyGLSL : ''}
      float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 dir = normalize(vDir);
        vec3 sun = uSunDirection;
        float sunCos = max(dot(dir, sun), 0.0);
        float atmo = (1.0 - smoothstep(68.0, 136.0, uAltitude)) * (1.0 - uAirless);
        if (uMartian > 0.5) atmo = 1.0 - smoothstep(14.0, 82.0, uAltitude);
        #ifdef MARTIAN_OBSERVER
        // Both Mars render paths share this thin atmosphere ascent envelope.
        gl_FragColor = vec4(renderMartianSky(dir,sun,atmo,uZenith,uMid,uHorizon),1.);
        #elif defined(LUNAR_OBSERVER)
        gl_FragColor = vec4(renderLunarVacuum(dir,sun),1.);
        #else
        float h = clamp(dir.y, -0.15, 1.0);

        vec3 spaceZen = vec3(0.008, 0.012, 0.028);
        vec3 zen = mix(spaceZen, uZenith, atmo);
        vec3 mid = mix(vec3(0.015, 0.028, 0.065), uMid, atmo);
        vec3 hor = mix(vec3(0.06, 0.08, 0.14), uHorizon, atmo);

        vec3 col = mix(hor, mid, smoothstep(-0.02, 0.22, h));
        col = mix(col, zen, smoothstep(0.18, 0.72, h));
        if (uAirless > 0.5) col = vec3(0.002, 0.003, 0.005);
        if (uMartian > 0.5) {
          // A residual, grazing warm path outlasts the overhead column.
          vec3 dustSky = mix(uHorizon, uMid, smoothstep(-0.04, 0.26, h));
          dustSky = mix(dustSky, uZenith, smoothstep(0.10, 0.70, h));
          float edge = exp(-abs(dir.y) * 12.0) * (1.0 - smoothstep(42.0, 95.0, uAltitude));
          col = mix(vec3(0.003, 0.004, 0.008), dustSky, max(atmo, edge));
        }

        // 太阳圆盘与日冕（水星巨大日轮 / 火星远景冷青白恒星配暖琥珀地平散射）
        float discEdge = mix(1.0 - 0.0008 * uSunScale * uSunScale, 0.99972, uTwinTwilight);
        vec3 sunGlowTint = mix(vec3(1.0, 0.80, 0.54), vec3(0.46, 0.86, 1.0), uTwinTwilight * 0.88);
        vec3 sunCoreTint = mix(vec3(1.0, 0.96, 0.88), vec3(0.90, 0.98, 1.0), uTwinTwilight);
        col += sunGlowTint * pow(sunCos, mix(22.0 / uSunScale, 155.0, uTwinTwilight)) * (0.28 * atmo + 0.55 * uTwinTwilight);
        col += sunCoreTint * smoothstep(discEdge - 0.00025, discEdge + 0.00010, sunCos);${binary ? cygnusSkyGLSL : ''}

        // 无大气星球或高纬薄暮穹顶高区可见锐利圆点深空繁星
        if (h > -0.02) {
          vec2 starUv = vec2(atan(dir.z, dir.x) * 76.0, dir.y * 108.0);
          vec2 starCell = floor(starUv);
          vec2 starLocal = fract(starUv) - vec2(0.5);
          float rnd = sHash(starCell);
          float pinpoint = exp(-dot(starLocal, starLocal) * 44.0);
          float starVis = max(1.0 - atmo * 0.88, uTwinTwilight * smoothstep(0.08, 0.36, h) * 0.95) * step(0.954, rnd) * pinpoint;
          col += mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.90, 0.75), fract(rnd * 31.7)) * starVis * 1.32;
        }

        float auroraWave = sin(dir.x * 5.0 + dir.z * 3.5 + uTime * 0.25) * 0.5 + 0.5;
        float auroraMask = smoothstep(0.10, 0.45, h) * (1.0 - smoothstep(0.55, 0.90, h)) * auroraWave;
        col += vec3(0.28, 0.84, 0.86) * auroraMask * 0.20 * atmo * (1.0 - uMartian) * (1.0 - uTwinTwilight * 0.65);
        float mwRift = sin(dir.x * 16.0 + dir.y * 12.0) * cos(dir.z * 11.0 - dir.y * 9.0);
        float mwBand = exp(-pow((dir.y * 0.68 - dir.x * 0.48 - 0.14) * 4.8, 2.0));
        float mwCore = exp(-pow((dir.y * 0.68 - dir.x * 0.48 - 0.14) * 14.0, 2.0)) * (0.72 + 0.28 * mwRift);
        vec3 mwColor = mix(vec3(0.32, 0.44, 0.68), vec3(0.46, 0.38, 0.74), uTwinTwilight);
        col += mwColor * mwBand * (1.0 - 0.8 * max(uAirless, uMartian)) * (0.24 + 0.28 * uTwinTwilight) * (1.0 - atmo * (0.55 - 0.38 * uTwinTwilight));
        col += vec3(0.72, 0.82, 1.0) * mwCore * 0.22 * uTwinTwilight * smoothstep(0.10, 0.36, h);

        gl_FragColor = vec4(col, 1.0);
        #endif
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(975, 40, 24), skyMat);
  const group = new THREE.Group();
  group.add(dome);

  // 按星球真实天文关系与地表三视图奇观生成天际星体（双陨坑卫星 + 巨环弧带 / 地球 / 土星环）
  const skyKind = martian || lunar ? 'none' : biome.skyBody ?? 'ringed-giant';
  if (skyKind === 'twin-moons-ring' || skyKind === 'phobos-deimos') {
    const makeMoon = (rad, px, py, pz) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(rad, 36, 24),
        new THREE.ShaderMaterial({
          vertexShader: `
            varying vec3 vNormal; varying vec3 vLocal;
            void main() {
              vLocal = normalize(position);
              vNormal = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            varying vec3 vNormal; varying vec3 vLocal;
            void main() {
              vec3 sun = normalize(vec3(-0.76, 0.28, 0.38));
              float ndl = smoothstep(-0.06, 0.66, dot(normalize(vNormal), sun));
              float c1 = sin(vLocal.x * 13.0 + vLocal.z * 7.0) * cos(vLocal.y * 15.0);
              float c2 = sin(vLocal.x * 31.0 - vLocal.y * 23.0) * cos(vLocal.z * 27.0);
              float regolith = 0.76 + 0.16 * c1 + 0.08 * c2;
              vec3 col = vec3(0.78, 0.76, 0.74) * regolith * (0.06 + ndl * 0.94);
              gl_FragColor = vec4(col, clamp(0.32 + ndl * 0.68, 0.0, 0.96));
            }
          `,
          transparent: true, depthWrite: false,
        }),
      );
      m.position.set(px, py, pz);
      return m;
    };
    if (skyKind === 'phobos-deimos') {
      // Directional cues, not an ephemeris. Neither moon has a giant ring.
      group.add(makeMoon(1.18, 118, 168, -540), makeMoon(.46, 178, 134, -530));
      group.userData.skyUniforms = skyMat.uniforms;
      return group;
    }
    group.add(makeMoon(35, 118, 168, -540), makeMoon(17, 178, 134, -530));
    if (biome.hideSkyRing) {
      group.userData.skyUniforms = skyMat.uniforms;
      return group;
    }

    // 横贯天穹左侧向上的柔光行星环弧带
    const ringMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color('#e2bc96') } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float band = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.58, vUv.y);
          float taper = sin(vUv.x * 3.14159);
          float ripple = 0.72 + 0.28 * sin(vUv.y * 22.0);
          gl_FragColor = vec4(uColor, band * taper * ripple * 0.18);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const arcGeo = new THREE.RingGeometry(590, 618, 128, 1, Math.PI * 0.16, Math.PI * 0.66);
    const arc = new THREE.Mesh(arcGeo, ringMat);
    arc.position.set(-200, -355, -560);
    arc.rotation.set(0.28, 0.20, 0.24);
    group.add(arc);
  } else if (skyKind !== 'none' && skyKind !== 'blazing-sun') {
    const megaGroup = new THREE.Group();
    const posY = skyKind === 'earth' ? 128 : skyKind === 'mars' ? 136 : 168;
    const posX = skyKind === 'earth' ? 145 : 225;
    megaGroup.position.set(posX, posY, -490);
    const colA = skyKind === 'earth' ? '#2c78e4' : skyKind === 'mars' ? '#c8603c' : skyKind === 'jupiter' ? '#d89b68' : skyKind === 'saturn-rings' ? '#ebd298' : biome.crystalColor;
    const colB = skyKind === 'earth' ? '#e8f6ff' : skyKind === 'mars' ? '#7a3424' : skyKind === 'jupiter' ? '#9e442c' : skyKind === 'saturn-rings' ? '#b89458' : biome.crystalColor;
    const radius = skyKind === 'earth' ? 54 : skyKind === 'mars' ? 68 : 108;
    const hostBody = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 36, 24),
      new THREE.ShaderMaterial({
        uniforms: {
          uColA: { value: new THREE.Color(biome.parentColor ?? colA) },
          uColB: { value: new THREE.Color(biome.parentColor!=null ? '#e0cfbc' : colB) },
        },
        vertexShader: `
          varying vec3 vNormal; varying vec3 vView; varying vec3 vPos;
          void main() {
            vPos = normalize(position);
            vNormal = normalize(mat3(modelMatrix) * normal);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vView = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uColA; uniform vec3 uColB;
          varying vec3 vNormal; varying vec3 vView; varying vec3 vPos;
          void main() {
            float ndl = smoothstep(-0.12, 0.68, dot(normalize(vNormal), normalize(vec3(-0.62, 0.32, -0.72))));
            float bands = 0.5 + 0.5 * sin(vPos.y * 18.0 + sin(vPos.x * 5.0) * 1.4);
            float rim = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vView))), 2.4);
            vec3 col = mix(uColA, uColB, bands * 0.68) * (0.14 + ndl * 0.86) + uColB * rim * 0.38;
            gl_FragColor = vec4(col, clamp(0.18 + ndl * 0.76 + rim * 0.32, 0.0, 0.92));
          }
        `,
        transparent: true, depthWrite: false,
      })
    );
    megaGroup.add(hostBody);
    if (!biome.hideSkyRing && (skyKind === 'saturn-rings' || skyKind === 'ringed-giant')) {
      const inner = skyKind === 'saturn-rings' ? 136 : 128;
      const outer = skyKind === 'saturn-rings' ? 285 : 215;
      const megaRing = new THREE.Mesh(
        new THREE.RingGeometry(inner, outer, 96),
        new THREE.MeshBasicMaterial({
          color: skyKind === 'saturn-rings' ? '#f6dfb0' : biome.crystalColor,
          side: THREE.DoubleSide, transparent: true, opacity: skyKind === 'saturn-rings' ? 0.42 : 0.24,
          blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      megaRing.rotation.set(Math.PI * 0.36, 0.24, -0.30);
      megaGroup.add(megaRing);
    }
    group.add(megaGroup);
  }
  const uniforms = skyMat.uniforms;
  if (lunar) {
    const earth = attachLunarEarth(group, lunarObserverSite, lunarEarthFactory);
    const observer = group.userData.lunarObserver;
    group.userData.updateObserver = (time, altitude) => {
      const sun = uniforms.uSunDirection.value;
      if (earth) {
        earth.material.uniforms.uLight.value.copy(sun);
        earth.material.uniforms.uLunarHorizonY.value = group.position.y;
        const weather = earth.material.uniforms.uWeatherTime;
        if (weather) weather.value = time*.14;
      }
      observer.earthLitFraction = lunarEarthLitFraction(observer.direction,sun);
      return lunarStarlight(sun.y,altitude);
    };
  }
  if (martian) {
    setMartianMoonTopocentric(uniforms.uPhobos.value, MARTIAN_MOONS[0], 0);
    setMartianMoonTopocentric(uniforms.uDeimos.value, MARTIAN_MOONS[1], 0);
    group.userData.updateObserver = (time, altitude, clouds, dim) => {
      const opacity = martianStarlight(uniforms.uSunDirection.value.y, altitude, clouds, dim);
      uniforms.uMartianStars.value = opacity;
      uniforms.uMartianDust.value = .64 + Math.min(.43, dim*.74 + clouds*.26);
      setMartianMoonTopocentric(uniforms.uPhobos.value, MARTIAN_MOONS[0], time);
      setMartianMoonTopocentric(uniforms.uDeimos.value, MARTIAN_MOONS[1], time);
      return opacity;
    };
  }
  group.userData.skyUniforms = uniforms;
  return group;
}

/** 高空稀薄卷云层 */
export function createExpeditionCloudLayer(height, phase, biome) {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uPhase: { value: phase },
      uTime: { value: 0 },
      uDensity: { value: 0 },
      uDark: { value: new THREE.Vector3(...biome.midSky) },
      uLight: { value: new THREE.Vector3(...biome.horizon) },
    },
    vertexShader: `
      varying vec2 vPlane;
      void main() {
        vPlane = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vPlane;
      uniform float uPhase;
      uniform float uTime;
      uniform float uDensity;
      uniform vec3 uDark;
      uniform vec3 uLight;
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec2 pos = vPlane * vec2(0.011, 0.022) + vec2(uTime * 0.015, uPhase * 78.1);
        float n = noise2(pos) * 0.56 + noise2(pos * 2.3) * 0.29 + noise2(pos * 4.8) * 0.15;
        float edge = 1.0 - smoothstep(420.0, 620.0, length(vPlane));
        float coverage = smoothstep(0.44, 0.78, n) * edge;
        gl_FragColor = vec4(mix(uDark, uLight, smoothstep(0.50, 0.84, n)), coverage * uDensity);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1360, 1360), material);
  mesh.position.set(0, height, 0);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/** 写实多岩层沉积岩/风蚀地貌地形 */
export function createExpeditionTerrain(seed, biome, terrainHeight, { futureOnly = false } = {}) {
  const { geometry, update } = createLandingGrid(seed, biome, terrainHeight);
  const alpine = biome.name === 'earth-alpine';
  const lunarSoil = biome.name === 'luna-maria';
  const weathered = alpine || lunarSoil || biome.iceSeepage;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: lunarSoil ? .98 : .86,
    metalness: lunarSoil ? 0 : .08,
  });
  const rifts = biome.surfaceRifts;
  material.customProgramCacheKey = () => `expedition-terrain:${futureOnly}:${alpine}:${lunarSoil}:${Boolean(biome.iceSeepage)}:${rifts ?? Boolean(biome.lavaVeins)}`;
  material.onBeforeCompile = (shader) => {
    const detailVaryings = weathered ? 'varying vec3 vExpEast;\nvarying vec3 vExpNorth;\n' : '';
    shader.vertexShader = 'varying vec3 vExpPos;\n' + detailVaryings + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vExpPos = position;
      ${weathered ? 'vExpEast = normalMatrix[0]; vExpNorth = normalMatrix[2];' : ''}`,
    );
    if (alpine) {
      shader.uniforms.uExpSoil = { value: new THREE.Color('#e1b26b') };
      shader.uniforms.uExpMoss = { value: new THREE.Color('#8aca37') };
      // Red channel stores the ambient occlusion of the subalpine stands.
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','');
    }
    shader.fragmentShader = `
      varying vec3 vExpPos;
      ${detailVaryings}
      ${alpine ? 'uniform vec3 uExpSoil; uniform vec3 uExpMoss;' : ''}
      float tHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }
      float tNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(tHash(i), tHash(i + vec2(1.0, 0.0)), u.x),
          mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float tFilter(float cellWidth) {
        return 1.0 - smoothstep(0.14, 0.55, cellWidth);
      }
      float tFbm(vec2 p, float footprint) {
        float v = 0.0, a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 3; i++) {
          v += a * mix(0.5, tNoise(p), tFilter(footprint));
          p = rot * p * 2.07;
          footprint *= 2.07;
          a *= 0.5;
        }
        return v;
      }
      ${weathered ? `
      // Interpolate the height and its analytic gradient from the same four samples.
      vec3 tGrain(vec2 p, float footprint) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        vec2 du = 6.0 * f * (1.0 - f);
        float a = tHash(i);
        float b = tHash(i + vec2(1.0, 0.0));
        float c = tHash(i + vec2(0.0, 1.0));
        float d = tHash(i + vec2(1.0, 1.0));
        float low = mix(a, b, u.x);
        float high = mix(c, d, u.x);
        vec2 gradient = du * vec2(mix(b - a, d - c, u.y), high - low);
        return vec3(0.5, 0.0, 0.0) + tFilter(footprint) * vec3(mix(low, high, u.y) - 0.5, gradient);
      }
      ` : ''}
    \n` + shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 groundPos = vExpPos.xz;
        vec2 uvPos = groundPos * 0.14;
        float groundFootprint = max(length(dFdx(groundPos)), length(dFdy(groundPos)));
        float macro = tFbm(uvPos, groundFootprint * 0.14);
        float detail = tFbm(uvPos * 4.2 + vec2(11.3, 7.1), groundFootprint * 0.588);
        ${weathered ? `
        mat2 grainRotation = mat2(0.86, 0.51, -0.51, 0.86);
        vec2 grainPos = grainRotation * groundPos;
        vec3 sediment = tGrain(grainPos * 1.34 + vec2(8.4, 19.6), groundFootprint * 1.34);
        vec3 grit = tGrain(grainPos * 5.7 + vec2(32.5, -8.6), groundFootprint * 5.7);
        float chips = smoothstep(0.58, 0.83, grit.x + (sediment.x - 0.5) * 0.30);
        float terrainPatch = macro + (detail - 0.4375) * 0.46 + (sediment.x - 0.5) * 0.17;
        ${alpine ? `
        // The groundskeeper leaves alternating mower passes on the lawn.
        // All paths use metres in the landing frame, including the apron.
        float legacyEstate = ${futureOnly ? '0.0' : '1.0'};
        float bank=tFbm(groundPos*.036,groundFootprint*.036);
        float apron=length(groundPos-vec2(0.,7.));
        float campus=1.-smoothstep(31.,53.,length(groundPos*vec2(1.,.82)));
        float mow=smoothstep(-.20,.20,sin(dot(groundPos,vec2(1.22,.58))))*tFilter(.28*groundFootprint);
        vec3 lawn=mix(vec3(.086,.356,.077),vec3(.354,.638,.071),smoothstep(.20,.64,bank));
        lawn*=.955+.061*mow+.039*(detail-.4)+.023*(grit.x-.5);
        vec3 wild=mix(vec3(.087,.335,.114),uExpMoss,smoothstep(.29,.55,bank*.65+terrainPatch*.35));
        wild=mix(wild,vec3(.535,.65,.123),smoothstep(.52,.58,bank*.61+.39*macro));
        vec3 tuft=mix(wild,lawn,campus);
        vec2 farm=(groundPos-vec2(-22.,-96.))/vec2(45.,48.);
        float fieldEdge=max(abs(farm.x),abs(farm.y));
        vec2 cropUV=(groundPos+vec2(67.,143.))/vec2(22.5,24.);
        vec2 furrow=min(fract(cropUV),1.-fract(cropUV));
        float crop=smoothstep(.016,.038,min(furrow.x,furrow.y))*(1.-smoothstep(.977,1.,fieldEdge));
        float parcel=tHash(floor(cropUV)+1.);
        vec2 furrows=parcel<.23 || parcel>.76 ? groundPos.yx : groundPos;
        float rows=.5+.5*sin(3.15*furrows.x+.42*sin(furrows.y*.27))*tFilter(groundFootprint*.28);
        vec3 grain=mix(vec3(.79,.345,.029),vec3(.985,.564,.065),rows);
        vec3 alfalfa=mix(vec3(.102,.324,.046),vec3(.308,.546,.057),rows);
        tuft=mix(tuft,mix(grain,alfalfa,step(.47,parcel))*(.91+.15*parcel),crop*legacyEstate);
        float dapple=tFbm(grainRotation*groundPos*.008+vec2(.7,.14),groundFootprint*.008);
        tuft*=mix(vec3(.64,.81,.91),vec3(1.05,1.,.93),
          smoothstep(.24,.395,dapple+.13*(macro-.43))+.22*campus);
        float aa=clamp(groundFootprint*.74,.006,.34);
        float beyond=smoothstep(21.,47.,-groundPos.y);
        float lane=abs(groundPos.x-mix(.5*sin(.18*groundPos.y),-9.5,beyond))-1.12;
        lane=max(lane,max(groundPos.y-7.,-groundPos.y-104.));
        // Leave the two beds before turning uphill. Keep both verges clear.
        float bend=max(groundPos.x-8.,0.);
        float fork=abs(groundPos.y+15.45+bend*.83-2.5*sin(bend*.128))-1.04;
        fork=max(fork,max(-groundPos.x,groundPos.x-57.));
        float drive=max(abs(groundPos.y+64.)-1.04,max(-groundPos.x-49.,groundPos.x+9.5));
        float yard=min(length(groundPos-vec2(-24.,-74.))-6.6,length(groundPos-vec2(-43.,-72.))-7.3);
        yard=min(yard,min(length(groundPos-vec2(-13.,-104.))-7.,length(groundPos-vec2(-55.,-107.))-6.4));
        float spur=max(abs(groundPos.x+24.)-.85,abs(groundPos.y+68.)-4.);
        spur=min(spur,max(abs(groundPos.x+43.)-.94,abs(groundPos.y+66.)-2.));
        spur=min(spur,max(abs(groundPos.y+98.)-.89,abs(groundPos.x+32.25)-22.75));
        spur=min(spur,max(abs(groundPos.x+55.)-.89,abs(groundPos.y+101.)-3.));
        float walk=min(min(lane,fork),apron-3.24);
        walk=min(walk,min(min(drive,yard),spur));
        float joint=abs(fract(groundPos.y*.86)-.5);
        float stones=(1.-smoothstep(.002,.013+aa,joint))*tFilter(groundFootprint*1.12);
        vec3 paving=mix(uExpSoil,vec3(.94,.815,.564),.67)*(.95+.09*macro-.21*stones);
        paving=mix(paving,vec3(.688,.434,.164)*(.93+.125*detail),smoothstep(38.,50.,-groundPos.y));
        paving=mix(paving,vec3(.998,.893,.655),smoothstep(-.19-aa,-.19+aa,walk));
        paving*=1.-.17*(1.-smoothstep(0.,.032+aa,abs(walk+.22)));
        ${futureOnly ? `
        // The path follows the actual exit-to-lobby axis in local metres.
        // Filter gravel and joints by footprint so they stay stable in descent.
        vec2 axis=normalize(vec2(8.2,-22.45));
        vec2 station=vec2(dot(groundPos,vec2(-axis.y,axis.x)),dot(groundPos,axis));
        float lateral=abs(station.x);
        float stop=max(-station.y-.8,station.y-23.);
        float edge=max(stop,lateral-1.34);
        float wash=length(groundPos-vec2(0.,7.));
        float traffic=min(edge,abs(wash-4.96)-.54);
        float gritWeight=tFilter(groundFootprint*6.1);
        float flecks=tNoise(grainPos*19.)*tFilter(groundFootprint*16.);
        float swale=smoothstep(.24,.67,bank*.38+terrainPatch*.62+.16*(detail-.35));
        vec3 turf=mix(vec3(.052,.161,.064),vec3(.255,.377,.093),swale);
        turf=mix(turf,vec3(.388,.371,.139),smoothstep(.46,.72,detail)*.41);
        turf*=.78+.29*sediment.x+.15*grit.x+.23*flecks+.24*(mow-.5);
        turf*=mix(vec3(.75,.80,.94),vec3(1.08,1.03,.92),smoothstep(.27,.57,dapple));
        vec2 sod=grainPos*vec2(42.,8.);
        turf*=1.+.40*(tNoise(sod)-.5)*tFilter(groundFootprint*26.);
        vec3 scree=mix(vec3(.094,.113,.096),vec3(.49,.411,.266),
          .44*sediment.x+.34*grit.x+.16*flecks);
        float border=1.-smoothstep(.05,.95,traffic+.51*(detail-.47)+.23*(sediment.x-.5));
        turf=mix(turf,scree,border);
        tuft=mix(tuft,turf,1.-smoothstep(25.,73.,length(groundPos)));
        float ribbon=1.-smoothstep(-aa,.025+aa,edge);
        vec2 panel=vec2(station.x/.90,station.y/1.58);
        panel.y+=.3*step(.45,lateral);
        vec2 groove=abs(fract(panel+vec2(.5,0.))-.5)*vec2(.90,1.58);
        float seam=(1.-smoothstep(.008,.023+aa,min(groove.x,groove.y)))*tFilter(groundFootprint*1.35);
        float brass=1.-smoothstep(.012,.027+aa,abs(lateral-1.213));
        vec3 slab=mix(vec3(.35,.39,.385),vec3(.59,.565,.48),
          .55*macro+.33*tHash(floor(panel+vec2(.5,0.))))*(.83+.25*grit.x+.08*flecks);
        slab*=1.-.57*seam-.17*smoothstep(1.22,1.31,lateral);
        slab=mix(slab,vec3(.642,.405,.146),brass*.86);
        tuft=mix(tuft,slab,ribbon);
        tuft*=1.-.36*(1.-smoothstep(4.58,5.18,wash));
        ` : ''}
        diffuseColor.rgb=mix(tuft,paving,(1.-smoothstep(-aa,aa,walk))*legacyEstate);
        diffuseColor.rgb*=mix(vec3(.49,.607,.71),vec3(1.),mix(1.,smoothstep(-3.8,.37,yard),legacyEstate));
        #ifdef USE_MAP
          float shade=texture2D(map,groundPos/768.+.5).r;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.23,.45,.65),shade*legacyEstate);
        #endif
        ` : `
        ${lunarSoil ? `
        float grey=dot(diffuseColor.rgb,vec3(.30,.58,.12));
        diffuseColor.rgb = vec3(1.035,1.006,.966)*grey;
        float ash=0.90+.29*(macro-.4)+.26*sediment.x+.39*(grit.x-.5);
        diffuseColor.rgb *= ash+.28*chips-.18*smoothstep(.49,.75,terrainPatch);
        ` : `
        float dust = smoothstep(0.32, 0.57, terrainPatch);
        vec3 exposedRock = diffuseColor.rgb * vec3(0.66, 0.61, 0.58);
        vec3 oxideDust = diffuseColor.rgb * vec3(1.27, 1.18, 1.09);
        diffuseColor.rgb = mix(exposedRock, oxideDust, dust);
        diffuseColor.rgb *= 0.85 + sediment.x * 0.24 + (grit.x - 0.5) * 0.32 + chips * 0.29;
        `}
        `}
        ` : `
        float strata = tNoise(vec2(vExpPos.y * 0.85, macro * 2.5));
        diffuseColor.rgb *= 0.84 + macro * 0.24 + detail * 0.14 + (strata - 0.5) * 0.08;
        `}
        ${biome.iceSeepage ? `
        float canyonDepth = 1.0 - smoothstep(-9.8, -6.2, vExpPos.y);
        float brineMask = smoothstep(0.46, 0.76, tFbm(uvPos * 0.45 + vec2(3.1, -2.4), groundFootprint * 0.063));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.74, 0.92), canyonDepth * brineMask * 0.62);
        ` : ''}
        ${rifts === 'lava' ? `
        // Broken, incandescent seams in basalt; fade before the cracks alias.
        float hotEdge = abs(macro - 0.47 + 0.09 * (detail - 0.44));
        float melt = smoothstep(0.34, 0.58, detail) * tFilter(groundFootprint * 0.82);
        totalEmissiveRadiance += melt * (vec3(1.70, 0.36, 0.044) * (1.0 - smoothstep(0.003, 0.017, hotEdge))
          + vec3(0.46, 0.064, 0.01) * (1.0 - smoothstep(0.0, 0.043, hotEdge)));
        ` : rifts === 'frost' ? `
        float iceSeam = abs(macro - 0.425 + 0.045 * (detail - 0.44));
        float fissure = (1.0 - smoothstep(0.002, 0.018, iceSeam)) * tFilter(groundFootprint * 0.82);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.20, 0.39, 0.55), fissure);
        ` : biome.lavaVeins ? `
        float crack = 1.0 - smoothstep(0.0, 0.055, abs(detail - 0.52));
        float lowMask = 1.0 - smoothstep(-6.0, 1.5, vExpPos.y);
        diffuseColor.rgb += vec3(1.35, 0.38, 0.06) * crack * lowMask * 1.4;
        ` : ''}
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        ${weathered ? `
        vec2 groundGradient = (sediment.yz * 0.075 + grit.yz * 0.065) * grainRotation;
        ${alpine ? futureOnly ? 'groundGradient*=1.35-.9*ribbon;' : 'groundGradient*=1.-.91*campus;' : ''}
        normal = normalize(normal - vExpEast * groundGradient.x - vExpNorth * groundGradient.y);
        ` : `
        vec2 np = vExpPos.xz * 0.55;
        float nC = tNoise(np);
        float nX = tNoise(np + vec2(0.08, 0.0));
        float nZ = tNoise(np + vec2(0.0, 0.08));
        normal = normalize(normal + vec3((nC - nX) * 1.1, 0.0, (nC - nZ) * 1.1));
        `}
        `
      );
  };
  const terrain = new THREE.Mesh(geometry, material);
  terrain.userData.trackPlayer = update;
  return terrain;
}

function buildErodedMesaGeometry() {
  const geo = new THREE.CylinderGeometry(0.68, 1.08, 1.0, 28, 9);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 0.02) {
      const gully = Math.sin(ang * 7.0 + Math.cos(ang * 3.0) * 1.4) * 0.14 + Math.cos(ang * 13.0) * 0.06;
      const ledge = Math.sin((y + 0.5) * 18.0) * 0.045;
      const talus = y < -0.2 ? (-0.2 - y) * 0.45 : 0;
      const scale = 1.0 + gully + ledge + talus;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedSpireGeometry() {
  const geo = new THREE.CylinderGeometry(0.05, 0.56, 1.0, 14, 8);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r > 0.01) {
      const flute = Math.sin(ang * 5.0 + y * 3.2) * 0.16;
      const strataRing = Math.sin(y * 24.0) * 0.11;
      const scale = 1.0 + flute + strataRing;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 写实外星地质地貌（彻底舍弃卡通蘑菇）：
 * 1. 六角柱状玄武岩石林（Columnar Basalt Formations）
 * 2. 火星峡谷风蚀阶梯平顶红岩台地与矿物石笋（Eroded Mesas & Mineral Spires）
 */
export function createExpeditionGeology(seed, biome, terrainHeight) {
  const group = new THREE.Group();
  const rng = seededRng(`${seed}:exp-geo`);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // 1. 六角柱状玄武岩柱群（火星峡谷强化高密度暗色玄武岩台阶柱阵）
  const floraStyle = biome.floraStyle ?? 'xeno';
  const mars = biome.martianAtmosphere === true;
  const basin = biome.name==='earth-alpine' || biome.name==='luna-maria';
  const clusterCount = floraStyle === 'martian-canyon' ? 40 : 24;
  const colsPerCluster = floraStyle === 'martian-canyon' ? 6 : 5;
  // Per-instance colors already include the basalt albedo. Reserve 43 m for the station and approach.
  const colMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.14, flatShading: true });
  const columns = new THREE.InstancedMesh(basin ? new THREE.IcosahedronGeometry(.61,0) : new THREE.CylinderGeometry(0.45, 0.54, 1, 6), colMat, clusterCount * colsPerCluster);
  const baseBasalt = new THREE.Color(biome.basaltColor);

  let idx = 0;
  for (let c = 0; c < clusterCount; c++) {
    const dist = 46 + Math.sqrt(rng()) * 145;
    const ang = rng() * TAU;
    const cx = Math.sin(ang) * dist;
    const cz = Math.cos(ang) * dist;
    if (biome.name==='earth-alpine' && (dist<75 || inEstate(cx,cz))) continue;
    for (let k = 0; k < colsPerCluster; k++) {
      const ox = cx + (rng() - 0.5) * 2.5;
      const oz = cz + (rng() - 0.5) * 2.5;
      if (biome.name==='earth-alpine' && inEstate(ox,oz)) continue;
      const oy = terrainHeight(ox, oz, seed);
      const h = (floraStyle === 'martian-canyon' ? 2.2 : 1.6) + rng() * 5.8;
      const w = 0.78 + rng() * 1.15;
      // Keep the same seeded sites but bury most of the basalt on Mars.
      const rise=basin ? h*(.09+.13*Math.abs(Math.sin(cx*.17+oz*.27))) : mars ? h*(.12+.24*Math.abs(Math.sin(cx*.12+oz*.33))) : h;
      dummy.position.set(ox, oy + rise * (basin ? -.14 : mars ? .25 : .42), oz);
      dummy.rotation.set((rng() - 0.5) * 0.08, rng() * TAU, (rng() - 0.5) * 0.08);
      dummy.scale.set(w, rise, mars || basin ? w*1.36 : w);
      dummy.updateMatrix();
      columns.setMatrixAt(idx, dummy.matrix);
      col.copy(baseBasalt).offsetHSL(0, 0, (rng() - 0.4) * 0.08);
      columns.setColorAt(idx, col);
      idx++;
    }
  }
  columns.count=idx;
  columns.instanceMatrix.needsUpdate = true;
  group.add(columns);

  // 2. 星球差异化地表奇观（火星风蚀阶梯红岩台地+灰白矿物尖塔 / 翠绿生态树冠 / 冰晶刃 / 黑曜石柱）
  if (floraStyle === 'martian-canyon') {
    // 2a. 中远景风蚀阶梯红岩台地 (Sculpted Eroded Red-Rock Mesas & Buttes)
    const mesaCount = 26;
    const mesaGeo = buildErodedMesaGeometry();
    const mesaMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.90, metalness: 0.06 });
    const mesaTiers = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount * 3);
    const tierColors = mars ? [new THREE.Color('#663e30'), new THREE.Color('#8a5139'), new THREE.Color('#a76e4c')]
      : [new THREE.Color('#743422'), new THREE.Color('#a44c2a'), new THREE.Color('#d27642')];
    let mIdx = 0;
    for (let m = 0; m < mesaCount; m++) {
      const dist = 104 + rng() * 150;
      const ang = rng() * TAU;
      const mx = Math.sin(ang) * dist;
      const mz = Math.cos(ang) * dist;
      const my = terrainHeight(mx, mz, seed);
      const baseW = 8.5 + rng() * 12.0;
      const totalH = (9.5 + rng() * 14.5) * (mars ? .55+.37*Math.abs(Math.sin(mx*.32)) : 1);
      for (let tier = 0; tier < 3; tier++) {
        const w = baseW * (1 - tier * 0.24);
        const h = totalH * (0.42 - tier * 0.08);
        const yaw=rng()*TAU;
        const aspect=.72+rng()*.45;
        const shift=mars ? tier*baseW*.1 : 0;
        dummy.position.set(mx+shift*Math.cos(ang), my + totalH * (tier * .28 + .14), mz+shift*Math.sin(ang));
        dummy.rotation.set(0, mars ? .48+.21*yaw : yaw, 0);
        dummy.scale.set(mars ? w*1.46 : w, h, w*aspect*(mars ? .71 : 1));
        dummy.updateMatrix();
        mesaTiers.setMatrixAt(mIdx, dummy.matrix);
        mesaTiers.setColorAt(mIdx, tierColors[tier]);
        mIdx++;
      }
    }
    mesaTiers.instanceMatrix.needsUpdate = true;
    group.add(mesaTiers);

    // 2b. 近中景簇生风蚀水热矿物石笋/尖塔 (Sculpted Layered Mineral Spires)
    const spireClusters = 18;
    const spiresPerCluster = 4;
    const spireMat = new THREE.MeshStandardMaterial({ color: mars ? '#b2967c' : '#c4b8ab', roughness: 0.74, metalness: 0.12 });
    const spireGeo = buildSculptedSpireGeometry();
    const spires = new THREE.InstancedMesh(spireGeo, spireMat, spireClusters * spiresPerCluster);
    let sIdx = 0;
    for (let sc = 0; sc < spireClusters; sc++) {
      const dist = 46 + Math.sqrt(rng()) * 46;
      const ang = rng() * TAU;
      const sx = Math.sin(ang) * dist;
      const sz = Math.cos(ang) * dist;
      for (let k = 0; k < spiresPerCluster; k++) {
        const px = sx + (rng() - 0.5) * 2.2;
        const pz = sz + (rng() - 0.5) * 2.2;
        const py = terrainHeight(px, pz, seed);
        const h = 2.0 + rng() * 4.2;
        const w = 0.45 + rng() * 0.55;
        dummy.position.set(px, py - 0.25, pz);
        dummy.rotation.set((rng() - 0.5) * 0.10, rng() * TAU, (rng() - 0.5) * 0.10);
        dummy.scale.set(w, mars ? h*.34 : h, w);
        dummy.updateMatrix();
        spires.setMatrixAt(sIdx, dummy.matrix);
        sIdx++;
      }
    }
    spires.instanceMatrix.needsUpdate = true;
    group.add(spires);
  } else if (floraStyle === 'crystal-blades' || floraStyle === 'obsidian-spires') {
    const isIce = floraStyle === 'crystal-blades';
    const bladeCount = 64;
    const bladeMat = new THREE.MeshStandardMaterial({
      color: isIce ? '#9cecff' : '#241818',
      emissive: isIce ? '#28a8d8' : '#ff4818',
      emissiveIntensity: isIce ? 0.45 : 0.55,
      roughness: isIce ? 0.12 : 0.42,
      metalness: isIce ? 0.55 : 0.65,
      flatShading: true,
    });
    const bladeGeo = new THREE.ConeGeometry(0.65, 5.8, isIce ? 5 : 6);
    bladeGeo.translate(0, 2.6, 0);
    const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
    for (let i = 0; i < bladeCount; i++) {
      const dist = 46 + Math.sqrt(rng()) * 132;
      const ang = rng() * TAU;
      const bx = Math.sin(ang) * dist;
      const bz = Math.cos(ang) * dist;
      const by = terrainHeight(bx, bz, seed);
      const s = 0.65 + rng() * 1.65;
      dummy.position.set(bx, by - 0.3, bz);
      dummy.rotation.set((rng() - 0.5) * 0.52, rng() * TAU, (rng() - 0.5) * 0.52);
      dummy.scale.set(s * 0.75, s * (1.0 + rng() * 0.6), s * 0.55);
      dummy.updateMatrix();
      blades.setMatrixAt(i, dummy.matrix);
    }
    blades.instanceMatrix.needsUpdate = true;
    group.add(blades);
  }

  const rockCount = floraStyle === 'barren' ? 225 : 156;
  const rockMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: basin ? .015 : floraStyle === 'barren' ? 0.24 : 0.10, flatShading: floraStyle === 'barren' });
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), rockMat, rockCount);
  const baseRock = new THREE.Color(biome.basaltColor);

  for (let i = 0; i < rockCount; i++) {
    // Small scree stays beyond the spawn, outpost approach, and vent interaction area.
    const dist = biome.name==='earth-alpine' ? 180+91*rng() : i < 72
      ? 43 + Math.sqrt(rng()) * 34
      : 72 + (rng() ** 1.3) * 204;
    const ang = rng() * TAU;
    const x = Math.sin(ang) * dist;
    const z = Math.cos(ang) * dist;
    const s = i < 72
      ? 0.12 + (rng() ** 2.4) * 0.82
      : 0.20 + (rng() ** 3.5) * 2.2;
    dummy.position.set(x, terrainHeight(x, z, seed) + s * (basin ? -.09 : .18), z);
    dummy.scale.set(s * (1.2 + rng() * 0.6), s * (0.4 + rng() * 0.6), s * (0.75 + rng() * 0.6));
    dummy.rotation.set(rng() * 0.5, rng() * TAU, rng() * 0.5);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    col.copy(baseRock).offsetHSL(0, 0, (rng() - 0.3) * 0.10);
    rocks.setColorAt(i, col);
  }
  rocks.instanceMatrix.needsUpdate = true;
  group.add(rocks);
  return group;
}

/** 贴地硬核精密科研前哨（低矮耐风沙观测站 + 通信锅形天线阵 + 贴地输电管线） */
export function createResearchOutpost(seed, terrainHeight, biome = null) {
  const base = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: '#d6dde4', roughness: 0.40, metalness: 0.38 });
  const darkFrame = new THREE.MeshStandardMaterial({ color: '#262f38', roughness: 0.48, metalness: 0.62 });
  const glass = new THREE.MeshStandardMaterial({
    color: '#1b3d4f', roughness: 0.15, metalness: 0.65, emissive: '#ffaa4a', emissiveIntensity: 0.22,
  });
  const cyanLed = new THREE.MeshBasicMaterial({ color: '#5ce8ff' });

  const placeAt = (obj, x, z, yOff = 0) => {
    obj.position.set(x, terrainHeight(x, z, seed) + yOff, z);
    base.add(obj);
    return obj;
  };

  // 1. 科研主居住舱（压低抗风八边形科研站 + 外部散热鳍片 + 顶部全息星图信标）
  const hab = new THREE.Group();
  hab.add(
    mk(new THREE.CylinderGeometry(3.8, 4.3, 0.8, 8), darkFrame, 0, 0.4, 0),
    mk(new THREE.CylinderGeometry(3.4, 3.6, 2.2, 8), hull, 0, 1.9, 0),
    mk(new THREE.CylinderGeometry(3.52, 3.52, 0.45, 8), glass, 0, 2.2, 0),
    mk(new THREE.CylinderGeometry(2.2, 3.4, 0.85, 8), darkFrame, 0, 3.4, 0),
    mk(new THREE.TorusGeometry(2.3, 0.07, 8, 24), cyanLed, 0, 3.85, 0),
  );
  hab.children[4].rotation.x = Math.PI / 2;
  // 4 组外部工业散热鳍片与锚定撑杆
  for (let f = 0; f < 4; f++) {
    const a = (f / 4) * TAU + Math.PI / 4;
    const fin = mk(new THREE.BoxGeometry(0.18, 1.9, 1.15), darkFrame, Math.cos(a) * 3.85, 1.75, Math.sin(a) * 3.85);
    fin.rotation.y = -a + Math.PI / 2;
    hab.add(fin);
  }
  placeAt(hab, -19, -5, -0.35);
  const habLight = new THREE.PointLight('#ffd296', 2.4, 32);
  habLight.position.set(-19, terrainHeight(-19, -5, seed) + 4.5, -2);
  base.add(habLight);

  // 能量护盾充能塔（科研站旁，强化科幻殖民辨识度）
  const pylon = new THREE.Group();
  pylon.add(
    mk(new THREE.CylinderGeometry(0.55, 0.85, 4.6, 8), darkFrame, 0, 2.3, 0),
    mk(new THREE.TorusGeometry(0.95, 0.055, 8, 20), cyanLed, 0, 3.6, 0),
    mk(new THREE.TorusGeometry(0.75, 0.045, 8, 20), cyanLed, 0, 4.4, 0),
    mk(new THREE.SphereGeometry(0.28, 12, 8), cyanLed, 0, 5.0, 0),
  );
  pylon.children[1].rotation.x = pylon.children[2].rotation.x = Math.PI / 2;
  placeAt(pylon, -11, -3, -0.2);

  // 2. 深空射电通信锅形天线阵（缓慢追踪旋转）
  const dishMount = new THREE.Group();
  const mast = mk(new THREE.CylinderGeometry(0.32, 0.52, 3.6, 10), darkFrame, 0, 1.8, 0);
  const dishPivot = new THREE.Group();
  dishPivot.position.set(0, 3.7, 0);
  const dish = mk(new THREE.SphereGeometry(2.1, 20, 12, 0, TAU, 0, 0.9), hull, 0, 0, 0);
  dish.rotation.x = -Math.PI * 0.34;
  const feed = mk(new THREE.CylinderGeometry(0.06, 0.10, 1.8, 8), darkFrame, 0, 0.9, -0.9);
  feed.rotation.x = Math.PI * 0.28;
  const tip = mk(new THREE.SphereGeometry(0.14, 10, 8), cyanLed, 0, 1.5, -1.55);
  dishPivot.add(dish, feed, tip);
  dishMount.add(mast, dishPivot);
  placeAt(dishMount, -24, 3, -0.2);

  // 3. 气象/辐射监测塔
  const tower = new THREE.Group();
  tower.add(
    mk(new THREE.CylinderGeometry(0.35, 0.65, 6.2, 6), darkFrame, 0, 3.1, 0),
    mk(new THREE.TorusGeometry(0.65, 0.06, 8, 18), cyanLed, 0, 6.2, 0),
  );
  tower.children[1].rotation.x = Math.PI / 2;
  placeAt(tower, 16, -7, -0.2);

  // 4. 贴地导引输电管线
  const lineMat = new THREE.LineBasicMaterial({ color: '#6fd8e8', transparent: true, opacity: 0.38 });
  for (const [[ax, az], [bx, bz]] of [[[0, 7], [-19, -5]], [[0, 7], [0, -20]], [[0, 7], [16, -7]]]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      pts.push(new THREE.Vector3(x, terrainHeight(x, z, seed) + 0.14, z));
    }
    base.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
  }

  // 5. 生态专属地貌喷口（低温冰泉 / 热液喷口 / 荧光孢子烟囱）
  const ventAccent = biome?.crystalColor ?? '#66e6f2';
  const ventGlowMat = new THREE.MeshBasicMaterial({ color: ventAccent, transparent: true, opacity: 0.55 });
  const ventRockMat = new THREE.MeshStandardMaterial({ color: biome?.rockColor ?? '#4a3d38', roughness: 0.9, metalness: 0.06 });
  for (const [vx, vz] of [[-28, 18], [26, 20], [-14, -34], [32, -16]]) {
    const vent = new THREE.Group();
    vent.add(
      mk(new THREE.ConeGeometry(1.45, 2.2, 7, 1, true), ventRockMat, 0, 1.1, 0),
      mk(new THREE.CylinderGeometry(0.42, 0.72, 2.8, 10, 1, true), ventGlowMat, 0, 2.2, 0),
    );
    placeAt(vent, vx, vz, -0.15);
  }

  base.userData.dishPivot = dishPivot;
  return base;
}

/** 写实工业风可开采地质矿脉晶核（多簇高纯度棱柱晶簇 + 金属矿床基座） */
export function createMineralNodeModel(resource = 'sodium') {
  const colHex = resource === 'carbon' ? '#ff4f5e' : resource === 'dihydrogen' ? '#38d6ff' : '#ffb838';
  const group = new THREE.Group();
  const rock = new THREE.MeshStandardMaterial({ color: '#1e242d', roughness: 0.78, metalness: 0.34, flatShading: true });
  const vein = new THREE.MeshStandardMaterial({
    color: colHex, emissive: colHex, emissiveIntensity: 0.68, roughness: 0.14, metalness: 0.42, flatShading: true,
  });
  const coreGlow = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const base = mk(new THREE.DodecahedronGeometry(0.58, 0), rock, 0, 0.22, 0);
  base.scale.set(1.3, 0.55, 1.2);
  group.add(base);
  for (const [sx, sy, sz, rad, h, rx, rz] of [
    [0, 0.72, 0, 0.20, 1.28, 0.05, 0.06],
    [-0.26, 0.54, 0.15, 0.15, 0.94, -0.32, 0.24],
    [0.28, 0.50, -0.14, 0.16, 0.98, 0.28, -0.26],
    [0.10, 0.44, 0.26, 0.13, 0.78, 0.36, 0.18],
  ]) {
    const shard = mk(new THREE.ConeGeometry(rad, h, 5), vein, sx, sy, sz);
    shard.rotation.set(rx, sx * 2.1, rz);
    group.add(shard);
  }
  group.add(mk(new THREE.OctahedronGeometry(0.16, 0), coreGlow, 0, 0.52, 0));
  return group;
}

/** 写实大气微尘粒子（克制低饱和） */
export function createExpeditionDust(seed, biome, terrainHeight, pixelRatio = 1.5) {
  const count = 220;
  const rng = seededRng(`${seed}:exp-dust`);
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 4 + Math.sqrt(rng()) * 85;
    const a = rng() * TAU;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    positions[i * 3] = x;
    positions[i * 3 + 1] = terrainHeight(x, z, seed) + 0.5 + rng() * 10;
    positions[i * 3 + 2] = z;
    phases[i] = rng() * TAU;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(biome.crystalColor) },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.35 + aPhase) * 0.9;
        p.y += sin(uTime * 0.50 + aPhase * 1.4) * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vAlpha = 0.25 * (1.0 - smoothstep(35.0, 85.0, -mv.z));
        gl_PointSize = clamp(2.2 * uPixelRatio * 55.0 / max(12.0, -mv.z), 1.2, 5.5 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float r2 = dot(gl_PointCoord - vec2(0.5), gl_PointCoord - vec2(0.5));
        if (r2 > 0.25) discard;
        gl_FragColor = vec4(uColor, exp(-r2 * 16.0) * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, timeUniform: mat.uniforms.uTime };
}

/** 贴地精密激光雷达扫描波（按 Q 触发，柔和地平扫描光环） */
export function createScanPulseEffect(scene) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uProgress: { value: 1.0 } },
    vertexShader: `
      varying vec3 vLocal;
      void main() {
        vLocal = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      varying vec3 vLocal;
      void main() {
        float fade = (1.0 - uProgress) * smoothstep(0.0, 0.08, uProgress);
        float horizonBand = exp(-pow((vLocal.y - 0.06) * 7.5, 2.0));
        float fineRing = smoothstep(0.96, 1.0, sin(vLocal.y * 42.0)) * 0.22;
        float alpha = (horizonBand * 0.52 + fineRing * horizonBand) * fade;
        gl_FragColor = vec4(0.36, 0.92, 0.96, clamp(alpha, 0.0, 0.55));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20, 0, TAU, 0, Math.PI * 0.55), mat);
  dome.visible = false;
  scene.add(dome);
  let active = false, age = 0;
  return {
    trigger(x, y, z) {
      dome.position.set(x, y - 1.0, z);
      dome.scale.setScalar(1);
      dome.visible = true;
      active = true;
      age = 0;
      mat.uniforms.uProgress.value = 0;
    },
    update(dt) {
      if (!active) return;
      age += dt;
      const t = Math.min(1, age / 1.5);
      mat.uniforms.uProgress.value = t;
      dome.scale.setScalar(2 + Math.pow(t, 0.78) * 155);
      if (t >= 1) { active = false; dome.visible = false; }
    },
  };
}

/** B 键部署的宙斯盾双联磁轨哨戒炮塔（Aegis Dual-Rail Sentry Turret） */
export function createAutoTurretModel() {
  const turret = new THREE.Group();
  const darkArmor = new THREE.MeshStandardMaterial({
    color: '#3c4c5e', roughness: 0.34, metalness: 0.38, flatShading: true,
    emissive: '#0e1824', emissiveIntensity: 0.24,
  });
  const alloy = new THREE.MeshStandardMaterial({
    color: '#8fa2b8', roughness: 0.28, metalness: 0.42, flatShading: true,
    emissive: '#16202c', emissiveIntensity: 0.20,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: '#ee923e', roughness: 0.32, metalness: 0.34, flatShading: true,
    emissive: '#341604', emissiveIntensity: 0.22,
  });
  const cyan = new THREE.MeshBasicMaterial({ color: '#58f2ff' });

  // 三脚液压抓地支腿 + 中央旋转底座环
  turret.add(
    mk(new THREE.CylinderGeometry(0.36, 0.48, 0.38, 6), darkArmor, 0, 0.26, 0),
    mk(new THREE.TorusGeometry(0.38, 0.035, 6, 16), cyan, 0, 0.46, 0),
  );
  turret.children[1].rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.52;
    const leg = new THREE.Group();
    leg.rotation.y = ang;
    const strut = mk(new THREE.BoxGeometry(0.12, 0.14, 0.78), alloy, 0, 0.16, 0.46);
    strut.rotation.x = 0.28;
    const pad = mk(new THREE.CylinderGeometry(0.14, 0.18, 0.08, 6), darkArmor, 0, 0.04, 0.82);
    leg.add(strut, pad);
    turret.add(leg);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.82, 0);
  const housing = mk(new THREE.BoxGeometry(0.58, 0.34, 0.76), darkArmor, 0, 0, 0.04);
  const topShield = mk(new THREE.BoxGeometry(0.48, 0.10, 0.62), accent, 0, 0.21, 0.06);
  const opticEye = mk(new THREE.BoxGeometry(0.22, 0.07, 0.05), cyan, 0, 0.08, -0.35);
  const radarDish = mk(new THREE.CylinderGeometry(0.16, 0.04, 0.06, 8), alloy, -0.26, 0.28, 0.14);
  radarDish.rotation.x = 0.6;
  head.add(housing, topShield, opticEye, radarDish);

  for (const s of [-0.22, 0.22]) {
    const ammoPod = mk(new THREE.BoxGeometry(0.14, 0.24, 0.42), alloy, s * 1.45, -0.02, 0.08);
    const barrelUpper = mk(new THREE.BoxGeometry(0.055, 0.045, 0.96), alloy, s, 0.035, -0.68);
    const barrelLower = mk(new THREE.BoxGeometry(0.055, 0.040, 0.88), darkArmor, s, -0.035, -0.64);
    const railGlow = mk(new THREE.BoxGeometry(0.028, 0.024, 0.82), cyan, s, 0.0, -0.64);
    head.add(ammoPod, barrelUpper, barrelLower, railGlow);
  }
  turret.add(head);
  turret.userData.head = head;
  return turret;
}

/** 3A 硬表面科幻敌对机械/异星合成体（重装歼灭机甲 Goliath Mech & 掠袭浮游战机 Wraith Drone） */
export function createEnemyUnitModel(kind = 'interceptor') {
  const isHeavy = kind === 'heavy';
  const group = new THREE.Group();
  const hullDark = new THREE.MeshStandardMaterial({
    color: '#343c4a', roughness: 0.32, metalness: 0.38, flatShading: true,
    emissive: '#10141c', emissiveIntensity: 0.24,
  });
  const armorCrimson = new THREE.MeshStandardMaterial({
    color: isHeavy ? '#8c2c28' : '#583668', roughness: 0.32, metalness: 0.36, flatShading: true,
    emissive: isHeavy ? '#42100c' : '#281234', emissiveIntensity: 0.38,
  });
  const metalTrim = new THREE.MeshStandardMaterial({
    color: '#96a4b6', roughness: 0.26, metalness: 0.44, flatShading: true,
  });
  const visorRed = new THREE.MeshBasicMaterial({ color: '#ff4838' });
  const coreAmber = new THREE.MeshBasicMaterial({ color: '#ff9d3b' });

  const rings = [];
  if (isHeavy) {
    // 重装歼灭机甲（Goliath Siege Mech：棱角装甲躯干 + 双肩导弹巢 + 双臂重型电浆炮 + 反关节机械腿）
    const chassis = mk(new THREE.BoxGeometry(1.12, 0.78, 0.96), hullDark, 0, 0.36, 0);
    const frontProw = mk(new THREE.BoxGeometry(0.92, 0.56, 0.42), armorCrimson, 0, 0.38, 0.52);
    frontProw.rotation.x = 0.22;
    const visorBar = mk(new THREE.BoxGeometry(0.64, 0.075, 0.06), visorRed, 0, 0.46, 0.73);
    const reactor = mk(new THREE.CylinderGeometry(0.20, 0.20, 0.08, 8), coreAmber, 0, 0.24, 0.70);
    reactor.rotation.x = Math.PI / 2;
    const reactorRing = mk(new THREE.TorusGeometry(0.28, 0.025, 6, 18), visorRed, 0, 0.24, 0.71);
    const outerRing = mk(new THREE.TorusGeometry(0.95, 0.022, 6, 24), visorRed, 0, 0.36, 0);
    outerRing.rotation.x = Math.PI / 2;
    rings.push(reactorRing, outerRing);
    group.add(chassis, frontProw, visorBar, reactor, reactorRing, outerRing);

    for (const side of [-1, 1]) {
      // 双肩四联微导弹发射巢
      const pod = mk(new THREE.BoxGeometry(0.38, 0.36, 0.52), armorCrimson, side * 0.68, 0.82, -0.05);
      pod.rotation.z = side * -0.12;
      const podFace = mk(new THREE.BoxGeometry(0.30, 0.26, 0.04), coreAmber, side * 0.68, 0.82, 0.22);
      // 侧翼重型双管电浆机炮
      const gunArm = mk(new THREE.BoxGeometry(0.24, 0.26, 0.68), metalTrim, side * 0.74, 0.26, 0.28);
      const barrel = mk(new THREE.CylinderGeometry(0.055, 0.065, 0.62, 6), hullDark, side * 0.74, 0.26, 0.78);
      barrel.rotation.x = Math.PI / 2;
      const muzzle = mk(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 6), visorRed, side * 0.74, 0.26, 1.08);
      muzzle.rotation.x = Math.PI / 2;
      // 反关节装甲机械腿
      const thigh = mk(new THREE.BoxGeometry(0.24, 0.52, 0.28), metalTrim, side * 0.46, -0.18, -0.08);
      thigh.rotation.x = -0.32;
      const shin = mk(new THREE.BoxGeometry(0.22, 0.58, 0.24), hullDark, side * 0.46, -0.62, 0.08);
      shin.rotation.x = 0.24;
      const foot = mk(new THREE.BoxGeometry(0.34, 0.14, 0.48), armorCrimson, side * 0.46, -0.92, 0.18);
      group.add(pod, podFace, gunArm, barrel, muzzle, thigh, shin, foot);
    }
  } else {
    // 掠袭浮游战机（Wraith Stealth Drone：前掠隐身刀翼 + 反重力发光环核 + 矢量推进舱 + 下挂脉冲枪）
    const fuselage = mk(new THREE.OctahedronGeometry(0.52, 0), hullDark, 0, 0.06, 0);
    fuselage.scale.set(0.85, 0.46, 1.85);
    const canopy = mk(new THREE.BoxGeometry(0.34, 0.14, 0.52), armorCrimson, 0, 0.18, 0.26);
    const eyeSensor = mk(new THREE.BoxGeometry(0.26, 0.048, 0.06), visorRed, 0, 0.16, 0.54);
    const gravCore = mk(new THREE.SphereGeometry(0.18, 12, 10), coreAmber, 0, 0.02, 0);
    const ringA = mk(new THREE.TorusGeometry(0.46, 0.024, 6, 20), visorRed, 0, 0.02, 0);
    ringA.rotation.x = Math.PI / 2;
    const ringB = mk(new THREE.TorusGeometry(0.34, 0.018, 6, 16), coreAmber, 0, 0.02, 0);
    rings.push(ringA, ringB);
    const underGun = mk(new THREE.CylinderGeometry(0.038, 0.048, 0.78, 6), metalTrim, 0, -0.14, 0.38);
    underGun.rotation.x = Math.PI / 2;
    group.add(fuselage, canopy, eyeSensor, gravCore, ringA, ringB, underGun);

    for (const side of [-1, 1]) {
      // 前掠锐角装甲翼 + 翼尖矢量推进器
      const wing = mk(new THREE.BoxGeometry(0.92, 0.055, 0.44), armorCrimson, side * 0.68, 0.06, 0.08);
      wing.rotation.y = side * 0.36;
      wing.rotation.z = side * -0.10;
      const bladeEdge = mk(new THREE.BoxGeometry(0.86, 0.024, 0.05), visorRed, side * 0.70, 0.06, 0.28);
      bladeEdge.rotation.y = side * 0.36;
      const thruster = mk(new THREE.CylinderGeometry(0.09, 0.11, 0.46, 6), metalTrim, side * 1.08, 0.02, -0.08);
      thruster.rotation.x = Math.PI / 2;
      const jetGlow = mk(new THREE.SphereGeometry(0.075, 8, 6), coreAmber, side * 1.08, 0.02, -0.32);
      group.add(wing, bladeEdge, thruster, jetGlow);
    }
  }
  group.userData.rings = rings;
  return group;
}

/** 写实前哨防卫与轨道支援管理器 */
export class FrontierCombatManager {
  constructor(scene, vfx, seed, terrainHeight) {
    this.scene = scene;
    this.vfx = vfx;
    this.seed = seed;
    this.terrainHeight = terrainHeight;
    this.turrets = [];
    this.strikes = [];
  }

  deployTurret(x, z) {
    if (this.turrets.length >= 3) {
      this.scene.remove(this.turrets.shift().mesh);
    }
    const y = this.terrainHeight(x, z, this.seed);
    const mesh = createAutoTurretModel();
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.turrets.push({ mesh, x, y: y + 0.9, z, cooldown: 0.4 });
    this.vfx?.spawnImpact({ x, y: y + 0.4, z }, '#58e8ff', 1.2, false);
    return this.turrets.length;
  }

  triggerOrbitalStrike(x, z) {
    const y = this.terrainHeight(x, z, this.seed);
    const beamGeo = new THREE.CylinderGeometry(0.42, 0.65, 160, 20, 1, true);
    beamGeo.translate(0, 80, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ccf8ff', transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    });
    const sheathGeo = new THREE.CylinderGeometry(1.35, 1.75, 160, 24, 1, true);
    sheathGeo.translate(0, 80, 0);
    const sheathMat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0.52 } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        varying float vH;
        void main() {
          vH = clamp(position.y / 160.0, 0.0, 1.0);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vView = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vView;
        varying float vH;
        void main() {
          float fresnel = pow(max(0.0, abs(dot(normalize(vNormal), normalize(vView)))), 1.8);
          float vFade = (1.0 - smoothstep(0.35, 1.0, vH));
          gl_FragColor = vec4(0.34, 0.92, 1.0, fresnel * vFade * uOpacity);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    });
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.add(new THREE.Mesh(beamGeo, beamMat), new THREE.Mesh(sheathGeo, sheathMat));
    this.scene.add(group);
    this.vfx?.spawnImpact({ x, y: y + 0.8, z }, '#78f2ff', 2.4, true);
    this.strikes.push({ group, beamGeo, beamMat, sheathGeo, sheathMat, age: 0, duration: 1.1 });
    return { x, y, z, radius: 18 };
  }

  update(dt, camera, activeEnemies = [], onTurretHit = null) {
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i];
      s.age += dt;
      const t = Math.min(1, s.age / s.duration);
      const inv = 1 - t;
      s.beamMat.opacity = inv * inv * 0.72;
      if (s.sheathMat) s.sheathMat.uniforms.uOpacity.value = inv * inv * 0.52;
      s.group.scale.set(0.55 + inv * 0.8, 1, 0.55 + inv * 0.8);
      if (s.age >= s.duration) {
        this.scene.remove(s.group);
        s.beamGeo.dispose(); s.beamMat.dispose();
        s.sheathGeo?.dispose(); s.sheathMat?.dispose();
        this.strikes.splice(i, 1);
      }
    }
    for (const turret of this.turrets) {
      turret.cooldown = Math.max(0, turret.cooldown - dt);
      let nearest = null, minDist = 42;
      for (const e of activeEnemies) {
        const d = Math.hypot(e.x - turret.x, e.z - turret.z);
        if (d < minDist) { minDist = d; nearest = e; }
      }
      if (nearest) {
        const head = turret.mesh.userData.head;
        if (head) head.rotation.y = Math.atan2(nearest.x - turret.x, nearest.z - turret.z) + Math.PI;
        if (turret.cooldown <= 0) {
          turret.cooldown = 0.95;
          const from = { x: turret.x, y: turret.y, z: turret.z };
          const to = { x: nearest.x, y: nearest.y, z: nearest.z };
          this.vfx?.spawnBeam(from, to, '#62f4ff', 0.16, 0.05);
          this.vfx?.spawnImpact(to, '#78f2ff', 0.72, false);
          if (typeof onTurretHit === 'function') onTurretHit(nearest.id, 22);
        }
      }
    }
  }

  dispose() {
    for (const t of this.turrets) this.scene.remove(t.mesh);
    this.turrets.length = 0;
    for (const s of this.strikes) {
      this.scene.remove(s.group);
      s.beamGeo.dispose(); s.beamMat.dispose();
    }
    this.strikes.length = 0;
  }
}
