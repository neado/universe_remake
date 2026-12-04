/**
 * Deterministic presentation-space structure for Atlas Drift's galaxy view.
 * Input catalog entries remain canonical; returned entries are render adapters.
 * All procedural geometry is illustrative rather than an observed Milky Way map.
 */

const TAU = Math.PI * 2;
const ARM_NAMES = Object.freeze(['主要臂 A · 示意', '主要臂 B · 示意', '次级臂 C · 示意', '次级臂 D · 示意']);
const MAX_STARS = 12000;
const DUST_COUNT = 2400;
const DIFFUSE_COUNT = 1800;
const UINT32 = 0x100000000;

function hashText(value) {
  const text = String(value ?? 'ATLAS-7');
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function rngFor(seed) {
  let state = hashText(seed) || 0x6d2b79f5;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / UINT32;
  };
}

function hashUnit(value) {
  return hashText(value) / UINT32;
}

function finite(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(low, high, value) {
  const t = clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
}

function canonicalId(entry, index) {
  if (typeof entry?.id === 'string' || typeof entry?.id === 'number') return String(entry.id);
  if (typeof entry?.name === 'string' && entry.name) return `name:${entry.name}`;
  return `catalog-index:${index}`;
}

function armPoint(armIndex, radius, t, rng) {
  const start = [-0.28, 2.78, 1.22, 4.62][armIndex];
  const winding = [4.82, 5.47, 4.18, 5.08][armIndex];
  const phase = start + winding * radius + (rng() - 0.5) * 0.11;
  const radialBend = 0.035 * Math.sin(radius * 10.5 + armIndex * 1.7);
  const r = clamp(radius + radialBend + (rng() - 0.5) * 0.035, 0.025, 0.985);
  const x = Math.cos(phase) * r;
  const z = Math.sin(phase) * r;
  return {
    x: clamp(x, -1.04, 1.04),
    y: clamp((rng() + rng() - 1) * (0.012 + r * 0.052), -0.11, 0.11),
    z: clamp(z, -1.04, 1.04),
    phase,
    radius: r
  };
}

function strongestArm(radius, angle) {
  let winner = 0;
  let best = Infinity;
  for (let arm = 0; arm < 4; arm += 1) {
    const start = [-0.28, 2.78, 1.22, 4.62][arm];
    const predicted = start + [4.82, 5.47, 4.18, 5.08][arm] * radius;
    const delta = Math.atan2(Math.sin(angle - predicted), Math.cos(angle - predicted));
    const error = Math.abs(delta) / (arm < 2 ? 0.14 : 0.23);
    if (error < best) { best = error; winner = arm; }
  }
  return { arm: winner, proximity: best };
}

function lowSaturationStar(item, armVisibility, seed) {
  const spectral = String(item.spectralClass ?? item.spectralType ?? '').charAt(0).toUpperCase();
  const colors = spectral === 'O' || spectral === 'B' || spectral === 'A'
    ? ['#c6d2d8', '#bdcbd2', '#d0d6d4']
    : spectral === 'K' || spectral === 'M'
      ? ['#d5c4a7', '#cbbba4', '#dfcbae']
      : ['#e5dcc8', '#e8dfd0', '#d9d2c2'];
  const variant = Math.floor(hashUnit(`${seed}:${item.id}:tone`) * colors.length);
  const size = clamp(finite(item.size, 1), 0.25, 8);
  return {
    color: colors[variant],
    opacity: clamp((0.22 + armVisibility * 0.34) * (0.58 + Math.sqrt(size) * 0.22), 0.14, 0.69),
    size: clamp(0.34 + Math.sqrt(size) * 0.62, 0.45, 1.72),
  };
}

function gaussian(rng) {
  return (rng() + rng() + rng() + rng() + rng() + rng() - 3) * 0.72;
}

/**
 * Build a render-oriented galaxy layout from canonical stars.
 * `catalog` is an array (max 12,000 accepted entries); malformed rows are
 * skipped. `seed` changes generated dust/nebula detail and deterministic pose
 * jitter. Dust/diffuse samples are capped at 4,200, with separate 3D bar and
 * bulge samples. Returns `{ seed, stars, arms, dust, diffuse, bar, bulge }`;
 * coordinates are normalized presentation units, not measured coordinates.
 */
export function buildGalaxyLayout(catalog, seed = 'ATLAS-7') {
  const source = Array.isArray(catalog) ? catalog.slice(0, MAX_STARS) : [];
  const worldSeed = String(seed ?? 'ATLAS-7');
  const rng = rngFor(`${worldSeed}:galaxy-layout:v2`);
  const stars = [];
  const armCounts = [0, 0, 0, 0];

  for (let index = 0; index < source.length; index += 1) {
    const item = source[index];
    if (!item || typeof item !== 'object') continue;
    const id = canonicalId(item, index);
    const cx = clamp(finite(item.x), -1.2, 1.2);
    const cz = clamp(finite(item.z), -1.2, 1.2);
    const canonicalRadius = clamp(Math.hypot(cx, cz), 0.025, 1);
    const canonicalAngle = Math.atan2(cz, cx);
    const choice = strongestArm(canonicalRadius, canonicalAngle);
    const arm = typeof item.catalogIndex === 'number' && Number.isFinite(item.catalogIndex)
      ? Math.abs(Math.floor(item.catalogIndex)) % 4
      : (index % 4);
    const armStrength = [1, 0.87, 0.56, 0.39][arm];
    const starRng = rngFor(`${worldSeed}:${id}:pose:v2`);
    const target = armPoint(arm, canonicalRadius, starRng(), starRng);
    const blend = 0.36 + hashUnit(`${id}:blend`) * 0.24;
    const x = clamp(cx * (1 - blend) + target.x * blend, -1.05, 1.05);
    const y = clamp(finite(item.y) * 0.45 + target.y * 0.55, -0.16, 0.16);
    const z = clamp(cz * (1 - blend) + target.z * blend, -0.84, 0.84);
    const nearest = strongestArm(Math.hypot(x, z), Math.atan2(z, x));
    const gap = nearest.proximity;
    const armVisibility = armStrength * (gap < 2.8 ? 1 : 0.60);
    const appearance = lowSaturationStar(item, armVisibility, worldSeed);
    armCounts[arm] += 1;
    stars.push({
      id,
      name: typeof item.name === 'string' ? item.name : id,
      catalogIndex: Number.isInteger(item.catalogIndex) ? item.catalogIndex : index,
      canonical: item,
      display: {
        x, y, z,
        color: appearance.color,
        opacity: appearance.opacity,
        size: appearance.size,
        arm: ARM_NAMES[arm],
        armIndex: arm,
        armStrength,
        armVisibility,
        depth: clamp((y + 0.16) / 0.32, 0, 1)
      }
    });
  }

  const arms = ARM_NAMES.map((name, armIndex) => {
    const weak = armIndex >= 2;
    const rngArm = rngFor(`${worldSeed}:arm:${armIndex}:v2`);
    const segmentCount = weak ? 160 : armIndex === 0 ? 250 : 218;
    const segments = [];
    for (let i = 0; i < segmentCount; i += 1) {
      // Gaps are deterministic and intentionally interrupt spiral bands.
      const t = i / segmentCount;
      if (rngArm() < (weak ? 0.38 : armIndex === 0 ? 0.25 : 0.30)) continue;
      const branch = rngArm() < (weak ? 0.16 : 0.31);
      const radius = 0.065 + t * 0.89;
      const point = armPoint(armIndex, radius, t, rngArm);
      const branchOffset = branch ? (rngArm() - 0.5) * (weak ? 0.11 : 0.22) : 0;
      const px = clamp(point.x + Math.cos(point.phase + Math.PI / 2) * branchOffset, -1.04, 1.04);
      const pz = clamp(point.z + Math.sin(point.phase + Math.PI / 2) * branchOffset, -1.04, 1.04);
      segments.push({
        x: px, y: point.y, z: pz,
        weight: [1, 0.82, 0.52, 0.37][armIndex],
        opacity: (weak ? 0.34 : 0.48) + rngArm() * (weak ? 0.24 : 0.36),
        size: 0.38 + rngArm() * (weak ? 0.48 : 0.72), branch
      });
    }
    return { id: `arm-${armIndex + 1}`, name, strength: weak ? 0.48 : 1, segments };
  });

  const dust = [];
  for (let i = 0; i < DUST_COUNT; i += 1) {
    const angle = rng() * TAU;
    const radius = 0.12 + Math.sqrt(rng()) * 0.86;
    const nearest = strongestArm(radius, angle);
    // Dust follows the gaps between arms, leaving broad dark lanes and voids.
    const lane = Math.abs(Math.sin(nearest.proximity * 0.68));
    if (lane < 0.25 || rng() < 0.30) continue;
    const warp = (rng() - 0.5) * 0.12;
    dust.push({
      x: clamp(Math.cos(angle + warp) * radius, -1.02, 1.02),
      y: clamp((rng() + rng() - 1) * 0.021, -0.05, 0.05),
      z: clamp(Math.sin(angle + warp) * radius, -1.02, 1.02),
      opacity: Number((0.24 + rng() * 0.42).toFixed(4)),
      size: Number((0.024 + rng() * 0.043).toFixed(4)),
      lane: nearest.arm
    });
  }

  const diffuse = [];
  for (let i = 0; i < DIFFUSE_COUNT; i += 1) {
    const arm = i % 4;
    const t = rng();
    // Broad scattered patches around arms, with explicit gaps to preserve voids.
    if (rng() < (arm > 1 ? 0.44 : 0.34)) continue;
    const point = armPoint(arm, 0.04 + Math.sqrt(t) * 0.92, t, rng);
    const spread = (0.018 + point.radius * 0.042) * (arm < 2 ? 1 : 1.28);
    const emission = arm < 2 && point.radius > 0.22 && rng() < 0.13;
    diffuse.push({
      x: clamp(point.x + (rng() - 0.5) * spread, -1.05, 1.05),
      y: clamp(point.y + (rng() - 0.5) * spread * 0.48, -0.13, 0.13),
      z: clamp(point.z + (rng() - 0.5) * spread, -1.04, 1.04),
      color: emission ? (rng() < 0.5 ? '#9b6670' : '#a8767b') : (arm < 2 ? '#a9b6b3' : '#aaa18e'),
      opacity: Number((emission ? 0.22 + rng() * 0.18 : 0.14 + rng() * 0.19).toFixed(4)),
      size: Number((emission ? 0.022 + rng() * 0.024 : 0.014 + rng() * 0.032).toFixed(4)),
      arm: ARM_NAMES[arm], emission
    });
  }

  const bulge = [];
  for (let index = 0; index < 1100; index += 1) {
    const x = gaussian(rng) * 0.105;
    const y = gaussian(rng) * 0.078;
    const z = gaussian(rng) * 0.091;
    const radius = Math.hypot(x / 0.16, z / 0.14);
    bulge.push({ x, y, z, size: 0.65 + rng() * 1.0,
      opacity: 0.24 + (1 - clamp(radius, 0, 1)) * 0.40,
      color: radius < 0.38 ? '#ecd9b6' : '#c9b99e' });
  }

  const bar = [];
  for (let index = 0; index < 720; index += 1) {
    const x = (rng() * 2 - 1) * 0.235;
    const taper = 1 - 0.48 * Math.pow(Math.abs(x) / 0.235, 1.8);
    bar.push({ x, y: gaussian(rng) * 0.023 * taper, z: gaussian(rng) * 0.041 * taper,
      size: 0.48 + rng() * 0.7, opacity: 0.18 + rng() * 0.22,
      color: rng() < 0.72 ? '#e4d4b8' : '#bfae91' });
  }

  return {
    seed: worldSeed,
    provenance: 'observationally-structured-procedural-illustration',
    generatorVersion: 2,
    stars,
    arms,
    dust,
    diffuse,
    bar,
    bulge,
    stats: {
      inputCount: source.length,
      renderedStars: stars.length,
      armCounts: Object.fromEntries(ARM_NAMES.map((name, index) => [name, armCounts[index]])),
      sampleCount: stars.length + arms.reduce((sum, arm) => sum + arm.segments.length, 0) + dust.length + diffuse.length + bar.length + bulge.length
    }
  };
}

export default buildGalaxyLayout;
