import { PROVENANCE } from './catalog-constants.js';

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
const REGIONS = Object.freeze(['inner disk', 'Perseus arm', 'Norma arm', 'Carina arm', 'outer disk', 'halo']);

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
function between(random, min, max) { return min + (max - min) * random(); }
function integer(random, min, max) { return min + Math.floor(random() * (max - min + 1)); }
function choose(random, values) { return values[Math.floor(random() * values.length)]; }
function chooseSpectral(random) {
  const roll = random();
  let cumulative = 0;
  for (const type of SPECTRAL_CLASSES) {
    cumulative += type.weight;
    if (roll <= cumulative) return type;
  }
  return SPECTRAL_CLASSES[SPECTRAL_CLASSES.length - 1];
}
function starName(random, index) {
  const first = choose(random, ['Asterion', 'Nerith', 'Veyra', 'Orris', 'Caelum', 'Morrow', 'Thalen', 'Ilyra', 'Serein', 'Kestrel', 'Nacre', 'Solace']);
  const second = choose(random, ['Reach', 'Drift', 'Crown', 'Field', 'Wake', 'Span', 'Hollow', 'Lantern']);
  return `${first} ${second} ${String(index + 1).padStart(4, '0')}`;
}
function regionFor(random, radius) {
  if (radius < 0.16) return 'inner disk';
  if (radius > 0.88 && random() < 0.38) return 'halo';
  return choose(random, REGIONS.slice(1, 5));
}

/** Stable catalog data for the initial galaxy; IDs and seeded values are unchanged. */
export function buildStarCatalog(seed = 'ATLAS-7', count = 6200) {
  const total = Number.isFinite(count) ? Math.max(0, Math.min(12000, Math.floor(count))) : 6200;
  const catalogSeed = String(seed ?? 'ATLAS-7');
  const random = rngFor(`${catalogSeed}:catalog`);
  const catalogKey = seedHash(catalogSeed).toString(36);
  const catalog = new Array(total);
  for (let index = 0; index < total; index += 1) {
    const radial = 0.025 + Math.sqrt(random()) * 0.95;
    const armIndex = index % 4;
    const armNames = ['Perseus arm', 'Norma arm', 'Carina arm', 'outer disk'];
    const twist = radial * 7.7;
    const angle = armIndex * Math.PI / 2 + twist + (random() - 0.5) * (0.18 + radial * 0.3);
    const bulge = radial < 0.22 ? 1.12 : 1;
    const x = Math.cos(angle) * radial * bulge + (random() - 0.5) * 0.018;
    const z = Math.sin(angle) * radial + (random() - 0.5) * 0.018;
    const y = (random() + random() + random() - 1.5) * (0.009 + radial * 0.046);
    const spectral = chooseSpectral(random);
    const suffix = integer(random, 0, 9);
    const id = `sys-${catalogKey}-${index.toString(36).padStart(4, '0')}`;
    const region = radial < 0.16 ? 'inner disk' : (random() < 0.9 ? armNames[armIndex] : regionFor(random, radial));
    const hazard = Math.round(between(random, spectral.hazard[0], spectral.hazard[1]));
    catalog[index] = {
      id, name: starName(random, index), x, y, z, color: spectral.color,
      size: 0.48 + Math.pow(random(), 3.2) * 2.65,
      spectralClass: `${spectral.code}${suffix}`, spectralType: `${spectral.code}${suffix}`, spectral: `${spectral.code}${suffix}`,
      starType: spectral.name,
      temperatureK: integer(random, spectral.temperature[0], spectral.temperature[1]),
      luminosity: Number((0.06 + Math.pow(random(), 2.7) * (spectral.code === 'O' ? 22000 : 18)).toFixed(3)),
      massSolar: Number(between(random, spectral.code === 'M' ? 0.08 : 0.2, spectral.code === 'O' ? 45 : 2.1).toFixed(3)),
      hazard, hazardLevel: hazard < 20 ? 'low' : hazard < 45 ? 'moderate' : hazard < 70 ? 'high' : 'extreme',
      region, arm: region.includes('arm') ? region : armNames[armIndex], catalogIndex: index,
      systemSeed: seedHash(`${catalogSeed}:${id}:system`), provenance: PROVENANCE
    };
  }
  return catalog;
}
export default buildStarCatalog;
