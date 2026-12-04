/**
 * Seeded catalog primitives for the Atlas Drift teaching universe.
 * Every position, name and environmental value here is procedural illustrative
 * content, not an observed astronomical catalog or a scientific forecast.
 */

import { PROVENANCE, RESOURCE_KEYS } from './catalog-constants.js';
export { PROVENANCE, RESOURCE_KEYS };
export { buildStarCatalog } from './star-catalog.js';

const UINT_RANGE = 0x100000000;
const SPECTRAL_CLASSES = Object.freeze([
  { code: 'O', name: 'blue-white giant', color: 0x82aaff, weight: 0.006, temperature: [28000, 42000], hazard: [42, 92] },
  { code: 'B', name: 'blue giant', color: 0x9ab9ff, weight: 0.022, temperature: [10500, 28000], hazard: [28, 74] },
  { code: 'A', name: 'white star', color: 0xd8e3ff, weight: 0.065, temperature: [7500, 10500], hazard: [18, 55] },
  { code: 'F', name: 'yellow-white star', color: 0xfff0cf, weight: 0.12, temperature: [6000, 7500], hazard: [10, 42] },
  { code: 'G', name: 'yellow star', color: 0xffd889, weight: 0.18, temperature: [5100, 6000], hazard: [7, 35] },
  { code: 'K', name: 'orange dwarf', color: 0xffa968, weight: 0.25, temperature: [3700, 5100], hazard: [4, 30] },
  { code: 'M', name: 'red dwarf', color: 0xff7769, weight: 0.357, temperature: [2300, 3700], hazard: [2, 36] }
]);

const REGIONS = Object.freeze([
  'inner disk', 'Perseus arm', 'Norma arm', 'Carina arm', 'outer disk', 'halo'
]);

const BIOMES = Object.freeze([
  { id: 'basalt-desert', label: 'basalt desert', temperature: [-88, 31], water: [0, 0.04], atmosphere: [0.01, 0.26], life: 0.08 },
  { id: 'frost-steppe', label: 'frost steppe', temperature: [-155, -24], water: [0.02, 0.20], atmosphere: [0.08, 0.74], life: 0.16 },
  { id: 'salt-ocean', label: 'saline ocean', temperature: [-9, 39], water: [0.42, 0.94], atmosphere: [0.43, 1.75], life: 0.76 },
  { id: 'iron-highlands', label: 'iron highlands', temperature: [-61, 47], water: [0.01, 0.16], atmosphere: [0.18, 1.05], life: 0.34 },
  { id: 'cloud-archipelago', label: 'cloud archipelago', temperature: [4, 48], water: [0.28, 0.87], atmosphere: [0.72, 2.8], life: 0.63 },
  { id: 'silica-dunes', label: 'silica dunes', temperature: [-37, 86], water: [0, 0.07], atmosphere: [0.02, 0.68], life: 0.12 },
  { id: 'twilight-boreal', label: 'twilight boreal', temperature: [-44, 22], water: [0.12, 0.63], atmosphere: [0.31, 1.42], life: 0.72 },
  { id: 'cryovolcanic', label: 'cryovolcanic plain', temperature: [-187, -64], water: [0.08, 0.57], atmosphere: [0, 0.34], life: 0.24 },
  { id: 'ammonia-marsh', label: 'ammonia marsh', temperature: [-108, -18], water: [0.03, 0.41], atmosphere: [0.34, 1.6], life: 0.47 }
]);

const POI_TYPES = Object.freeze([
  { kind: 'survey-relay', names: ['Survey relay', 'Beacon tower', 'Transit marker'] },
  { kind: 'impact-basin', names: ['Glass crater', 'Buried basin', 'Rim fracture'] },
  { kind: 'mineral-vein', names: ['Ferrite seam', 'Chromatic ridge', 'Gold trace'] },
  { kind: 'ruin', names: ['Silent array', 'Weathered vault', 'Signal monolith'] },
  { kind: 'cave', names: ['Lava tube', 'Subsurface fissure', 'Ice pocket'] },
  { kind: 'landing-zone', names: ['Sheltered shelf', 'Beacon plateau', 'Stable landing basin'] }
]);

const FLORA_NAMES = Object.freeze(['glass frond', 'iron moss', 'coil fern', 'silver reed', 'ember lichen', 'salt fan']);
const FAUNA_NAMES = Object.freeze(['ridge crawler', 'dust glider', 'cave grazer', 'lumen skitter', 'tide strider', 'mantle burrower']);
const ROMAN = Object.freeze(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']);

/** FNV-1a 32-bit string hash; stable across engines and sessions. */
function seedHash(seed) {
  const text = String(seed ?? 'ATLAS-7');
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function rngFor(seed) {
  let state = seedHash(seed) || 0x6d2b79f5;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / UINT_RANGE;
  };
}

function between(random, min, max) {
  return min + (max - min) * random();
}

function integer(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

function choose(random, values) {
  return values[Math.floor(random() * values.length)];
}

function chooseSpectral(random) {
  const roll = random();
  let cumulative = 0;
  for (const type of SPECTRAL_CLASSES) {
    cumulative += type.weight;
    if (roll <= cumulative) return type;
  }
  return SPECTRAL_CLASSES[SPECTRAL_CLASSES.length - 1];
}

function safeStarId(star) {
  if (typeof star === 'string' || typeof star === 'number') return String(star);
  return String(star?.id ?? 'unlisted-star');
}

function systemSpectral(seed, star) {
  const classLabel = star?.spectralClass ?? star?.spectralType;
  if (star && typeof star === 'object' && typeof classLabel === 'string') {
    const match = classLabel.match(/[OBAFGKM]/);
    const type = SPECTRAL_CLASSES.find(entry => entry.code === match?.[0]) ?? SPECTRAL_CLASSES[4];
    return { ...type, spectralType: classLabel };
  }
  const random = rngFor(`${seed}:${safeStarId(star)}:spectral`);
  const type = chooseSpectral(random);
  return { ...type, spectralType: `${type.code}${integer(random, 0, 9)}` };
}

/** Generate one star system on demand, keyed by both world seed and stable star ID. */
export function generateStarSystem(seed = 'ATLAS-7', star = 'unlisted-star') {
  const starId = safeStarId(star);
  const starData = star && typeof star === 'object' ? star : {};
  const random = rngFor(`${seed}:${starId}:system`);
  const spectral = systemSpectral(seed, star);
  const planetCount = integer(random, 4, 9);
  const anchor = starData.name ?? `System ${starId}`;
  const planets = Array.from({ length: planetCount }, (_, index) => generatePlanet(seed, starId, index, anchor));
  const ageGyr = Number(between(random, 0.2, 12.8).toFixed(2));
  const region = starData.region ?? choose(random, REGIONS);
  const hazard = Number.isFinite(starData.hazard) ? starData.hazard : integer(random, spectral.hazard[0], spectral.hazard[1]);

  return {
    id: starId,
    name: anchor,
    seed: seedHash(`${seed}:${starId}`),
    region,
    hazard,
    hazardLevel: hazard < 20 ? 'low' : hazard < 45 ? 'moderate' : hazard < 70 ? 'high' : 'extreme',
    star: {
      id: starId,
      name: anchor,
      type: spectral.name,
      starType: spectral.name,
      spectralClass: spectral.spectralType,
      spectralType: spectral.spectralType,
      spectral: spectral.spectralType,
      color: starData.color ?? spectral.color,
      temperatureK: Number.isFinite(starData.temperatureK) ? starData.temperatureK : integer(random, spectral.temperature[0], spectral.temperature[1]),
      luminosity: Number.isFinite(starData.luminosity) ? starData.luminosity : Number((0.08 + random() * 16).toFixed(3)),
      massSolar: Number.isFinite(starData.massSolar) ? starData.massSolar : Number(between(random, 0.12, 2.8).toFixed(3)),
      hazard,
      region,
      provenance: PROVENANCE
    },
    planets,
    planetCount,
    provenance: PROVENANCE
  };
}

/** Generate a deterministic planet and its optional procedural discoveries. */
export function generatePlanet(seed = 'ATLAS-7', starId = 'unlisted-star', index = 0, hostName = null) {
  const planetIndex = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  const id = `${String(starId)}:planet:${planetIndex + 1}`;
  const random = rngFor(`${seed}:${id}:planet`);
  const biome = choose(random, BIOMES);
  const kindRoll = random();
  const kind = kindRoll < 0.15 ? 'gas-giant' : kindRoll < 0.27 ? 'ice-giant' : 'terrestrial';
  const landable = kind === 'terrestrial';
  const radius = Number(between(random, 0.75, kind === 'gas-giant' ? 4.7 : 2.1).toFixed(3));
  const atmosphereDensity = Number(between(random, biome.atmosphere[0], biome.atmosphere[1]).toFixed(3));
  const waterCoverage = Number(between(random, biome.water[0], biome.water[1]).toFixed(3));
  const temperatureC = Number(between(random, biome.temperature[0], biome.temperature[1]).toFixed(1));
  const gravity = Number(between(random, 0.12, kind === 'gas-giant' ? 2.9 : 1.75).toFixed(3));
  const lifePresent = random() < biome.life;
  const atmosphereMode = choose(random, ['nitrogen-rich', 'carbon-dioxide-rich', 'nitrogen-methane', 'thin-argon', 'hydrogen-helium', 'water-vapor']);
  const pressureKPa = Number((atmosphereDensity * between(random, 6, 105)).toFixed(2));
  const atmosphere = {
    density: atmosphereDensity,
    pressureKPa,
    composition: atmosphereMode,
    breathable: false,
    provenance: PROVENANCE
  };
  const water = {
    surfaceCoverage: waterCoverage,
    subsurface: random() < 0.42,
    liquidLikely: temperatureC > -5 && temperatureC < 48 && waterCoverage > 0.1,
    provenance: PROVENANCE
  };

  const resources = Object.fromEntries(RESOURCE_KEYS.map(key => [key, Math.round(random() * (landable ? 100 : 45))]));
  const poiCount = integer(random, 0, 6);
  const pois = Array.from({ length: poiCount }, (_, poiIndex) => {
    const type = choose(random, POI_TYPES);
    return {
      id: `${id}:poi:${poiIndex + 1}`,
      name: choose(random, type.names),
      kind: type.kind,
      x: Number(between(random, -92, 92).toFixed(2)),
      z: Number(between(random, -92, 92).toFixed(2)),
      discovered: false,
      reward: choose(random, RESOURCE_KEYS),
      provenance: PROVENANCE
    };
  });
  const floraCount = lifePresent ? integer(random, 1, 4) : 0;
  const faunaCount = lifePresent && random() < 0.78 ? integer(random, 1, 4) : 0;
  const flora = Array.from({ length: floraCount }, (_, floraIndex) => ({
    id: `${id}:flora:${floraIndex + 1}`,
    name: choose(random, FLORA_NAMES),
    discovered: false,
    reward: choose(random, RESOURCE_KEYS),
    provenance: PROVENANCE
  }));
  const fauna = Array.from({ length: faunaCount }, (_, faunaIndex) => ({
    id: `${id}:fauna:${faunaIndex + 1}`,
    name: choose(random, FAUNA_NAMES),
    discovered: false,
    reward: choose(random, RESOURCE_KEYS),
    provenance: PROVENANCE
  }));

  // Moons are deterministic educational examples, not a claim about observed
  // exomoon populations. Gas and ice giants reliably receive companions while
  // terrestrial planets only receive them occasionally.
  const moonRandom = rngFor(`${seed}:${id}:moons`);
  const moonCount = kind === 'gas-giant'
    ? integer(moonRandom, 2, 4)
    : kind === 'ice-giant'
      ? integer(moonRandom, 1, 3)
      : moonRandom() < 0.24 ? (radius > 1.55 && moonRandom() < 0.18 ? 2 : 1) : 0;
  const moonColors = [0xc9b99b, 0x8ea4b1, 0xd4c8ae, 0x9f9ba9, 0xb9a184];
  const moons = Array.from({ length: moonCount }, (_, moonIndex) => ({
    id: `${id}:moon:${moonIndex + 1}`,
    name: `${ROMAN[planetIndex % ROMAN.length]}-${String.fromCharCode(97 + moonIndex)}`,
    color: choose(moonRandom, moonColors),
    radius: Number(between(moonRandom, 0.12, kind === 'gas-giant' ? 0.48 : 0.31).toFixed(3)),
    phase: Number((moonRandom() * Math.PI * 2).toFixed(6)),
    provenance: PROVENANCE
  }));

  const ordinal = ROMAN[planetIndex % ROMAN.length];
  const hostLabel = String(hostName ?? starId);
  return {
    id,
    starId: String(starId),
    index: planetIndex,
    name: `${hostLabel} ${ordinal}`,
    color: choose(random, [0xc77e52, 0x65aabb, 0xb59a77, 0x8d8acb, 0xa5bb73, 0xc986a3, 0x9dabb7]),
    radius,
    orbit: Number((13 + planetIndex * between(random, 14, 22) + between(random, 0, 7)).toFixed(3)),
    period: Number((0.18 + (planetIndex + 1) ** 1.54 * between(random, 0.42, 1.25)).toFixed(3)),
    kind,
    landable,
    biome: biome.label,
    biomeId: biome.id,
    temperature: temperatureC,
    temperatureC,
    tempC: temperatureC,
    gravity,
    gravityEarth: gravity,
    atmosphere,
    atmosphereDensity,
    water,
    resources,
    pois,
    flora,
    fauna,
    moons,
    lifePresent,
    terrain: {
      seed: seedHash(`${seed}:${id}:terrain`),
      roughness: Number(between(random, 0.18, 0.94).toFixed(3)),
      craterDensity: Number(between(random, 0.04, 0.86).toFixed(3)),
      heightScale: Number(between(random, 4, 36).toFixed(2)),
      provenance: PROVENANCE
    },
    hazard: Math.round(between(random, 0, 100)),
    provenance: PROVENANCE
  };
}
