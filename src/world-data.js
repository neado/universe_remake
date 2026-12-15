/**
 * Deterministic world data for the fresh Atlas Drift implementation.
 * Radii and orbital distances are presentation units for an educational scene,
 * not scale-accurate measurements. Colors are packed 0xRRGGBB integers.
 */

const SUN_AU_KM = 149_597_870;
export const SOLAR_BODIES = Object.freeze([
  Object.freeze({ id: 'mercury', name: 'Mercury', color: 0xaaa49c, radius: 1.15, realRadiusKm: 2440, orbit: 18, semiMajorAxisKm: 57_909_050, period: 0.241, kind: 'terrestrial', material: 'rocky', moons: [] }),
  Object.freeze({ id: 'venus', name: 'Venus', color: 0xe5ba79, radius: 1.65, realRadiusKm: 6052, orbit: 27, semiMajorAxisKm: 108_208_000, period: 0.615, kind: 'terrestrial', material: 'cloud', moons: [] }),
  Object.freeze({ id: 'earth', name: 'Earth', color: 0x4789d8, radius: 1.78, realRadiusKm: 6371, orbit: 36, semiMajorAxisKm: 149_597_870, period: 1, kind: 'terrestrial', material: 'ocean', moons: [{ id: 'moon', name: 'Moon', color: 0xc7c9ce, radius: .32, phase: .8 }] }),
  Object.freeze({ id: 'mars', name: 'Mars', color: 0xc86643, radius: 1.38, realRadiusKm: 3390, orbit: 50, semiMajorAxisKm: 227_939_200, period: 1.881, kind: 'terrestrial', material: 'rocky', moons: [{ id: 'phobos', name: 'Phobos', color: 0x8f7668, radius: .18, phase: 1.6 }, { id: 'deimos', name: 'Deimos', color: 0xb8a797, radius: .13, phase: 3.5 }] }),
  Object.freeze({ id: 'jupiter', name: 'Jupiter', color: 0xd7ae80, radius: 4.8, realRadiusKm: 69911, orbit: 148, semiMajorAxisKm: 778_479_000, period: 11.86, kind: 'gas-giant', material: 'jovian', moons: [{ id: 'io', name: 'Io', color: 0xeacb62, radius: .35, phase: .45 }, { id: 'europa', name: 'Europa', color: 0xb8d6dd, radius: .30, phase: 1.95 }, { id: 'ganymede', name: 'Ganymede', color: 0xaaa397, radius: .48, phase: 3.45 }, { id: 'callisto', name: 'Callisto', color: 0x6d6870, radius: .43, phase: 5.0 }] }),
  Object.freeze({ id: 'saturn', name: 'Saturn', color: 0xe5cf9c, radius: 4.1, realRadiusKm: 58232, orbit: 258, semiMajorAxisKm: 1_433_530_000, period: 29.46, kind: 'gas-giant', material: 'saturn', moons: [
    { id: 'mimas', name: 'Mimas', color: 0xb8b9b4, radius: .16, phase: .9 },
    { id: 'enceladus', name: 'Enceladus', color: 0xe8f6f6, radius: .21, phase: 2.3 },
    { id: 'tethys', name: 'Tethys', color: 0xd1d1ca, radius: .24, phase: 3.7 },
    { id: 'dione', name: 'Dione', color: 0xaaa9a4, radius: .25, phase: 4.8 },
    { id: 'rhea', name: 'Rhea', color: 0xc1c2bd, radius: .29, phase: 5.7 },
    { id: 'titan', name: 'Titan', color: 0xc88c53, radius: .48, phase: .5 },
    { id: 'iapetus', name: 'Iapetus', color: 0x8f887d, radius: .28, phase: 1.8 },
  ] }),
  Object.freeze({ id: 'uranus', name: 'Uranus', color: 0x85d4d6, radius: 3.05, realRadiusKm: 25362, orbit: 476, semiMajorAxisKm: 2_872_460_000, period: 84.01, kind: 'ice-giant', material: 'ice', moons: [
    { id: 'miranda', name: 'Miranda', color: 0xd6d9d4, radius: .17, phase: 1.1 },
    { id: 'ariel', name: 'Ariel', color: 0xc7d2cf, radius: .23, phase: 2.6 },
    { id: 'umbriel', name: 'Umbriel', color: 0x65605c, radius: .22, phase: 4.1 },
    { id: 'titania', name: 'Titania', color: 0x9ea3a0, radius: .27, phase: 5.3 },
    { id: 'oberon', name: 'Oberon', color: 0x858782, radius: .26, phase: .4 },
  ] }),
  Object.freeze({ id: 'neptune', name: 'Neptune', color: 0x426fe0, radius: 3.0, realRadiusKm: 24622, orbit: 710, semiMajorAxisKm: 4_495_060_000, period: 164.8, kind: 'ice-giant', material: 'ice', moons: [
    { id: 'proteus', name: 'Proteus', color: 0x5c5b58, radius: .16, phase: 2.1 },
    { id: 'triton', name: 'Triton', color: 0xc8c8bd, radius: .36, phase: .8, retrograde: true },
    { id: 'nereid', name: 'Nereid', color: 0x8b8178, radius: .15, phase: 4.4 },
  ] })
]);

// Rounded reference shape elements, with angles in degrees. These are fixed
// teaching inputs. They do not define an epoch or a planetary ephemeris.
export const SOLAR_ORBIT_ELEMENTS = Object.freeze({
  mercury: Object.freeze({ eccentricity: .206, inclination: 7.00, node: 48, periapsis: 29 }),
  venus: Object.freeze({ eccentricity: .007, inclination: 3.39, node: 77, periapsis: 55 }),
  earth: Object.freeze({ eccentricity: .017, inclination: 0, node: 0, periapsis: 103 }),
  mars: Object.freeze({ eccentricity: .093, inclination: 1.85, node: 50, periapsis: 287 }),
  jupiter: Object.freeze({ eccentricity: .049, inclination: 1.30, node: 100, periapsis: 274 }),
  saturn: Object.freeze({ eccentricity: .057, inclination: 2.49, node: 114, periapsis: 339 }),
  uranus: Object.freeze({ eccentricity: .046, inclination: .77, node: 74, periapsis: 97 }),
  neptune: Object.freeze({ eccentricity: .011, inclination: 1.77, node: 132, periapsis: 273 }),
});

export const AU_KM = SUN_AU_KM;

/** Stable unsigned FNV-1a hash. A string or number seed is accepted. */
export function hashSeed(seed) {
  const text = String(seed ?? 'ATLAS-7');
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function randomSource(seed) {
  let state = hashSeed(seed) || 0x6d2b79f5;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const STAR_COLORS = Object.freeze([0x8caeff, 0xb9ceff, 0xf1f4ff, 0xffe2b7, 0xffa77b]);

/**
 * Make a repeatable, four-arm stylized galaxy. `count` is clamped to 0..12000;
 * coordinates stay approximately within [-1, 1] so callers can scale them.
 */
export function seededGalaxy(seed = 'ATLAS-7', count = 1800) {
  const total = Number.isFinite(count) ? Math.max(0, Math.min(12000, Math.floor(count))) : 1800;
  const random = randomSource(seed);
  const stars = new Array(total);

  for (let i = 0; i < total; i++) {
    const radius = 0.035 + Math.sqrt(random()) * 0.94;
    const arm = i % 4;
    const angle = arm * (Math.PI / 2) + radius * 7.8 + (random() - 0.5) * (0.18 + radius * 0.22);
    const bar = radius < 0.22 ? 1.24 : 1;
    const x = Math.cos(angle) * radius * bar + (random() - 0.5) * 0.028;
    const z = Math.sin(angle) * radius + (random() - 0.5) * 0.028;
    const y = (random() + random() + random() - 1.5) * (0.012 + radius * 0.052);
    const warm = random();
    const colorIndex = warm < 0.12 ? 0 : warm < 0.28 ? 1 : warm < 0.68 ? 2 : warm < 0.91 ? 3 : 4;
    const size = (0.4 + Math.pow(random(), 3) * 2.8) * (radius < 0.2 ? 1.3 : 1);
    stars[i] = { x, y, z, size, color: STAR_COLORS[colorIndex] };
  }
  return stars;
}

function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function latticeHash(x, z, seed) {
  let h = seed ^ Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(z | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx0 = x - ix, fz0 = z - iz;
  const fx = fx0 * fx0 * (3 - 2 * fx0);
  const fz = fz0 * fz0 * (3 - 2 * fz0);
  const a = latticeHash(ix, iz, seed), b = latticeHash(ix + 1, iz, seed);
  const c = latticeHash(ix, iz + 1, seed), d = latticeHash(ix + 1, iz + 1, seed);
  const north = a + (b - a) * fx;
  const south = c + (d - c) * fx;
  return north + (south - north) * fz;
}

const WORLD_TERRAIN_MAP = Object.freeze({
  mercury: 'cratered',
  moon: 'cratered',
  phobos: 'cratered',
  deimos: 'cratered',
  callisto: 'cratered',
  iapetus: 'cratered',
  umbriel: 'cratered',
  proteus: 'cratered',
  nereid: 'cratered',
  venus: 'volcanic',
  io: 'volcanic',
  earth: 'terran',
  mars: 'canyon',
  europa: 'glacial',
  ganymede: 'glacial',
  mimas: 'glacial',
  enceladus: 'glacial',
  tethys: 'glacial',
  dione: 'glacial',
  rhea: 'glacial',
  miranda: 'glacial',
  ariel: 'glacial',
  titania: 'glacial',
  oberon: 'glacial',
  triton: 'glacial',
  uranus: 'glacial',
  neptune: 'glacial',
  titan: 'dunes',
  jupiter: 'aerostat',
  saturn: 'aerostat',
});

const PROCEDURAL_PROFILES = Object.freeze([
  'canyon', 'cratered', 'volcanic', 'glacial', 'terran', 'dunes', 'aerostat',
]);

export function resolveTerrainProfile(seed = 'ATLAS-7') {
  const text = String(seed ?? 'ATLAS-7').toLowerCase();
  const parts = text.split(':');
  for (let i = parts.length - 1; i >= 1; i -= 1) {
    const token = parts[i];
    if (WORLD_TERRAIN_MAP[token]) return WORLD_TERRAIN_MAP[token];
  }
  if (parts.length <= 1) return 'canyon';
  return PROCEDURAL_PROFILES[hashSeed(text) % PROCEDURAL_PROFILES.length];
}

function craterStamp(x, z, scale, seed) {
  const sx = x * scale, sz = z * scale;
  const ix = Math.floor(sx), iz = Math.floor(sz);
  let delta = 0;
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      const cx = ix + dx, cz = iz + dz;
      const h1 = latticeHash(cx, cz, seed);
      if (h1 < 0.42) continue;
      const ox = cx + 0.2 + latticeHash(cx + 17, cz - 13, seed + 7) * 0.6;
      const oz = cz + 0.2 + latticeHash(cx - 23, cz + 19, seed + 13) * 0.6;
      const rad = 0.22 + (h1 - 0.42) * 0.48;
      const d = Math.hypot(sx - ox, sz - oz) / rad;
      if (d < 1.35) {
        const bowl = d < 1.0 ? -(1.0 - d * d) * 1.15 : 0;
        const rim = Math.exp(-(((d - 1.02) / 0.18) ** 2)) * 0.42;
        delta += bowl + rim;
      }
    }
  }
  return delta;
}

/**
 * Deterministic multi-world terrain heightmap in world units.
 * Every Solar System planet, moon, and procedural world selects a distinct
 * geological profile while keeping a gentle landing apron near (0, 0).
 */
export function terrainHeight(x, z, seed = 'ATLAS-7') {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
  const phase = hashSeed(seed);
  const profile = resolveTerrainProfile(seed);

  const warpX = (valueNoise(x * 0.0028 + 17, z * 0.0028 - 9, phase + 31) - 0.5) * 36;
  const warpZ = (valueNoise(x * 0.0025 - 23, z * 0.0025 + 41, phase + 59) - 0.5) * 32;
  const u = x + warpX, v = z + warpZ;

  const province = valueNoise(u * 0.0085 + 5, v * 0.0078 - 11, phase + 101);
  const strata = valueNoise(u * 0.018 + 19, v * 0.016 - 7, phase + 131);
  const basinField = valueNoise(u * 0.0052 - 29, v * 0.0048 + 13, phase + 173);
  const contour = valueNoise((u + v * 0.17) * 0.012, (v - u * 0.12) * 0.010, phase + 211);
  const rubble = valueNoise(u * 0.052, v * 0.047, phase + 257) - 0.5;
  const fine = valueNoise(u * 0.14 + 3, v * 0.12 - 5, phase + 307) - 0.5;

  let height = 0;
  if (profile === 'cratered') {
    const maria = (province - 0.48) * 10.5;
    const bigCraters = craterStamp(x, z, 0.014, phase + 401) * 7.2;
    const midCraters = craterStamp(x + 31, z - 19, 0.036, phase + 509) * 3.1;
    const ejecta = rubble * 1.4 + fine * 0.55;
    height = maria + bigCraters + midCraters + ejecta - 1.8;
  } else if (profile === 'volcanic') {
    const ridgeA = 1 - Math.abs(valueNoise(u * 0.014, v * 0.014, phase + 419) - 0.5) * 2;
    const ridgeB = 1 - Math.abs(valueNoise(u * 0.031 + 7, v * 0.029 - 5, phase + 463) - 0.5) * 2;
    const caldera = craterStamp(x - 14, z + 22, 0.011, phase + 521) * 9.5;
    const lavaChannel = 1 - smoothstep(0.01, 0.08, Math.abs(contour - 0.5));
    height = (ridgeA ** 2.1) * 19.5 + (ridgeB ** 1.8) * 6.5 + caldera - lavaChannel * 5.2 + rubble * 2.2 - 5.5;
  } else if (profile === 'glacial') {
    const sheet = (province - 0.5) * 6.5;
    const riftA = 1 - smoothstep(0.008, 0.048, Math.abs(contour - 0.5));
    const riftB = 1 - smoothstep(0.008, 0.042, Math.abs(strata - 0.5));
    const iceRidge = Math.pow(Math.max(0, valueNoise(u * 0.026, v * 0.026, phase + 613) - 0.55) * 2.2, 1.7) * 8.5;
    height = sheet + iceRidge - riftA * 6.2 - riftB * 3.8 + fine * 0.35 - 1.2;
  } else if (profile === 'terran') {
    const mountain = Math.pow(smoothstep(0.42, 0.88, province), 1.5) * 26;
    const valley = (1 - smoothstep(0.28, 0.56, basinField)) * 6.5;
    const hills = (strata - 0.5) * 5.4 + rubble * 1.2 + fine * 0.3;
    height = mountain - valley + hills - 3.2;
  } else if (profile === 'dunes') {
    const windPhase = x * 0.048 + z * 0.022 + (province - 0.5) * 5.2;
    const primaryDune = Math.pow(1 - Math.abs(Math.sin(windPhase)), 1.65) * 9.2;
    const crossDune = Math.sin(z * 0.028 - x * 0.015 + strata * 3.0) * 2.4;
    const pan = smoothstep(0.35, 0.65, basinField);
    height = (primaryDune + crossDune) * pan + (province - 0.5) * 7.5 + fine * 0.25 - 3.0;
  } else if (profile === 'aerostat') {
    const spire = Math.pow(smoothstep(0.44, 0.82, province), 1.35) * 24;
    const terrace = Math.round(strata * 4) / 4 * 6.8;
    const abyss = (1 - smoothstep(0.26, 0.52, basinField)) * 12.5;
    height = spire + terrace - abyss + rubble * 1.5 - 4.5;
  } else {
    const mesa = smoothstep(0.54, 0.78, province) * (0.65 + 0.35 * strata);
    const basin = 1 - smoothstep(0.32, 0.58, basinField);
    const channelDistance = Math.abs(contour - 0.5);
    const erodedChannel = 1 - smoothstep(0.014, 0.072, channelDistance);
    const raw = (province - 0.5) * 18
      + mesa * 13.5
      - basin * 9.5
      - erodedChannel * 6.4
      + (strata - 0.5) * 3.0
      + rubble * 1.6
      + fine * 0.38
      - 2.4;
    // Stepped sedimentary canyon terracing blended smoothly for dramatic cliff ledges
    const stepped = Math.round(raw * 0.28) / 0.28;
    const r = Math.hypot(x, z);
    const apron = r < 20 ? smoothstep(8, 20, r) : 1;
    height = (raw * 0.72 + stepped * 0.28) * apron + (-2.2) * (1 - apron);
  }

  if (profile === 'terran') {
    // A high alpine province can sit 16 m above the landing pad. Spread that
    // rise beyond the survey route so the spawn does not sit inside a pit.
    const r = Math.hypot(x, z);
    const grade = smoothstep(7, 112, r);
    const nearRelief = (rubble * 1.35 + fine * 0.24) * smoothstep(5, 22, r);
    height = (-1.5 + nearRelief) * (1 - grade) + height * grade;
  } else {
    // Blend a graded landing corridor into the unmodified province. The
    // plateau covers the whole relay and animal route, including crater rims.
    const corridor = Math.hypot(x, z + 11);
    if (corridor < 67) {
      const pad = profile === 'canyon' ? -2.2 : -1.5;
      const fade = smoothstep(17, 67, corridor);
      const relief = (rubble * 1.35 + fine * .20) * smoothstep(7, 23, Math.hypot(x, z));
      height = (pad + relief) * (1 - fade) + height * fade;
    }
  }
  return Number.isFinite(height) ? height : 0;
}
