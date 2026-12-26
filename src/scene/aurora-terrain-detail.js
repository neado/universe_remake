import * as THREE from 'three';
import { inEstate } from './earth-estate.js';

const TAU = Math.PI * 2;
const ORIGIN = new THREE.Object3D();
const COLORS = new THREE.Color();

function hash(value) {
  let h = 2166136261;
  for (const ch of String(value)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

function randomFor(value) {
  let state = hash(value) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clearOfLandmarks(x, z, radius) {
  // Keep the touchdown apron, rover spawn, station, antenna and marked course clear.
  if (Math.hypot(x, z - 7) < 17 + radius) return false;
  if (Math.hypot(x, z) < 4.4 + radius) return false;
  if (z < 1 && z > -32 && Math.abs(x) < 3.2 + radius) return false;
  if (Math.hypot(x + 19, z + 5) < 9 + radius) return false;
  if (Math.hypot(x + 11, z + 3) < 3.2 + radius) return false;
  if (Math.hypot(x - 13, z + 22) < 9 + radius) return false;
  if (Math.hypot(x + 18, z + 30) < 6 + radius) return false;
  if (Math.hypot(Math.abs(x) - 7, z + 5) < 2.2 + radius) return false;
  return true;
}

function createPool(tier, rockGeometry, plantGeometry, rockMaterial, plantMaterial) {
  const group = new THREE.Group();
  group.name = `terrain-detail-${tier.name}`;
  const rocks = new THREE.InstancedMesh(rockGeometry, rockMaterial, tier.rocks);
  const plants = new THREE.InstancedMesh(plantGeometry, plantMaterial, tier.plants);
  rocks.name = `terrain-detail-${tier.name}-rocks`;
  plants.name = `terrain-detail-${tier.name}-flora`;
  rocks.count = 0;
  plants.count = 0;
  rocks.castShadow = false;
  plants.castShadow = false;
  rocks.receiveShadow = true;
  plants.receiveShadow = true;
  group.add(rocks, plants);
  return { group, rocks, plants, key: '' };
}

function fillChunk(pool, tier, cx, cz, seed, biome, terrainHeight, playerX, playerZ, low, shared) {
  const key = `${tier.name}:${cx}:${cz}:${low ? 1 : 0}:${playerX}:${playerZ}`;
  if (pool.key === key) return;
  pool.key = key;
  const { rocks, plants } = pool;
  rocks.count = 0;
  plants.count = 0;
  if (Math.abs(cx * tier.size) > 360 || Math.abs(cz * tier.size) > 360) return;

  const rng = randomFor(`${seed}:${biome?.name ?? 'unknown'}:${tier.name}:${cx}:${cz}`);
  const density = low ? tier.lowDensity : tier.density;
  const rockCount = Math.round(tier.rocks * density);
  const alpine=biome?.name==='earth-alpine';
  const supportsPlants = ['crystal-blades', 'obsidian-spires'].includes(biome?.floraStyle)
    || (!biome?.airless && ['lush', 'xeno', 'martian-canyon'].includes(biome?.floraStyle));
  const plantCount = Math.round(tier.plants * density * (supportsPlants ? 1 : 0));
  const rockColor = shared.rockColor;
  const floraColor = shared.floraColor;
  let ri = 0, pi = 0, attempts = 0;

  while ((ri < rockCount || pi < plantCount) && attempts++ < (rockCount + plantCount) * 3 + 12) {
    // Candidate positions cannot depend on which other rocks were culled.
    const x = cx * tier.size + (rng() - 0.5) * tier.size;
    const z = cz * tier.size + (rng() - 0.5) * tier.size;
    const distance = Math.hypot(x - playerX, z - playerZ);
    const visible = distance >= tier.minRadius && distance <= tier.maxRadius && Math.abs(x) <= 358 && Math.abs(z) <= 358;
    const size = rng();
    const rockScale = tier.rockMin + size * size * tier.rockRange;
    const plantScale = 0.58 + rng() * 0.62;
    const target = (ri < rockCount && (pi >= plantCount || rng() < 0.68)) ? 'rock' : 'plant';
    const clearance = target === 'rock' ? rockScale * 1.25 : plantScale * 0.28;
    const variation = randomFor(Math.floor(rng() * 0x7fffffff));
    if (alpine && (target!=='rock' || Math.hypot(x,z)<71 || inEstate(x,z))) continue;
    if (!visible || !clearOfLandmarks(x, z, clearance)) continue;

    const ground = terrainHeight(x, z, seed);
    const yaw = variation() * TAU;
    if (target === 'rock') {
      const sx = rockScale * (0.75 + variation() * 0.8);
      const sy = rockScale * (0.34 + variation() * 0.48);
      const sz = rockScale * (0.65 + variation() * 0.7);
      ORIGIN.position.set(x, ground + sy * (alpine || biome?.name==='luna-maria' ? .08 : .53), z);
      ORIGIN.rotation.set((variation() - 0.5) * 0.28, yaw, (variation() - 0.5) * 0.28);
      ORIGIN.scale.set(sx, sy, sz);
      ORIGIN.updateMatrix();
      rocks.setMatrixAt(ri, ORIGIN.matrix);
      COLORS.copy(rockColor).offsetHSL((variation() - 0.5) * 0.018, (variation() - 0.5) * 0.08, (variation() - 0.5) * 0.12);
      rocks.setColorAt(ri++, COLORS);
    } else {
      ORIGIN.position.set(x, ground, z);
      ORIGIN.rotation.set(0, yaw, (variation() - 0.5) * 0.12);
      ORIGIN.scale.set(plantScale, plantScale * (0.72 + variation() * 0.8), plantScale);
      ORIGIN.updateMatrix();
      plants.setMatrixAt(pi, ORIGIN.matrix);
      COLORS.copy(floraColor).offsetHSL((variation() - 0.5) * 0.025, (variation() - 0.5) * 0.1, (variation() - 0.5) * 0.13);
      plants.setColorAt(pi++, COLORS);
    }
  }

  rocks.count = ri;
  plants.count = pi;
  rocks.instanceMatrix.needsUpdate = true;
  plants.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  if (plants.instanceColor) plants.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  plants.computeBoundingSphere();
  rocks.userData.activeCount = ri;
  plants.userData.activeCount = pi;
}

/**
 * Recyclable deterministic surface dressing around a walking player.
 * terrainHeight must use the scene signature terrainHeight(x, z, seed).
 */
export function createTerrainDetail(seed, biome, terrainHeight) {
  if (typeof terrainHeight !== 'function') throw new TypeError('terrainHeight must be a function');
  const group = new THREE.Group();
  group.name = 'aurora-recyclable-terrain-detail';
  const floraStyle = biome?.floraStyle ?? 'barren';
  const alive = ['lush', 'xeno', 'martian-canyon'].includes(floraStyle) && !biome?.airless;
  const crystal = floraStyle === 'crystal-blades';
  const volcanic = floraStyle === 'obsidian-spires';
  const rockColor = new THREE.Color(biome?.rockColor ?? biome?.basaltColor ?? '#57544d');
  const floraColor = new THREE.Color(
    crystal ? (biome?.crystalColor ?? '#7be4ff')
      : volcanic ? (biome?.crystalColor ?? '#ff7840')
        : alive ? (floraStyle === 'martian-canyon' ? '#9a6042' : '#6a9671')
          : (biome?.groundHigh ?? '#a7a29a'),
  );
  const shared = { rockColor, floraColor };
  const rockMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.08, flatShading: true });
  const plantMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: crystal ? 0.38 : 0.92,
    metalness: crystal ? 0.25 : 0.02,
    emissive: volcanic ? (biome?.crystalColor ?? '#ff5124') : '#000000',
    emissiveIntensity: volcanic ? 0.18 : 0,
    flatShading: true,
  });
  const rockGeometry = new THREE.IcosahedronGeometry(1, 1);
  const plantGeometry = crystal || volcanic
    ? new THREE.ConeGeometry(0.42, 1, crystal ? 5 : 6)
    : new THREE.ConeGeometry(0.22, 1, 4);
  plantGeometry.translate(0, 0.47, 0);
  const tiers = [
    { name: 'near', size: 24, radius: 1, minRadius: 15, maxRadius: 58, density: 0.76, lowDensity: 0.34, rockMin: 0.12, rockRange: 0.52, rocks: 9, plants: 6 },
    { name: 'middle', size: 70, radius: 1, minRadius: 51, maxRadius: 155, density: 0.88, lowDensity: 0.32, rockMin: 0.30, rockRange: 1.05, rocks: 19, plants: 12 },
    { name: 'far', size: 210, radius: 1, minRadius: 140, maxRadius: 430, density: 0.86, lowDensity: 0, rockMin: 0.7, rockRange: 2.1, rocks: 26, plants: 10 },
  ];
  const pools = tiers.map((tier) => Array.from({ length: 9 }, () => createPool(tier, rockGeometry, plantGeometry, rockMaterial, plantMaterial)));
  for (const tierPools of pools) for (const pool of tierPools) group.add(pool.group);

  let priorX = NaN, priorZ = NaN, priorLow = null, priorVisibility = '';
  function update(x, z, altitude, low = false) {
    x = Number.isFinite(x) ? x : 0;
    z = Number.isFinite(z) ? z : 0;
    altitude = Math.max(0, Number.isFinite(altitude) ? altitude : 0);
    low = Boolean(low);
    const nearX = Math.round(x / tiers[0].size), nearZ = Math.round(z / tiers[0].size);
    const visibilityKey = `${altitude < 58 ? 1 : 0}:${!low && altitude < 48 ? 1 : 0}:${!low && altitude < 27 ? 1 : 0}`;
    if (nearX === priorX && nearZ === priorZ && low === priorLow && visibilityKey === priorVisibility) return;
    priorX = nearX; priorZ = nearZ; priorLow = low; priorVisibility = visibilityKey;

    tiers.forEach((tier, tierIndex) => {
      const visibility = tierIndex === 0 ? altitude < 58 : tierIndex === 1 ? !low && altitude < 48 : !low && altitude < 27;
      const step = tier.size;
      const centerX = Math.round(nearX * tiers[0].size / step), centerZ = Math.round(nearZ * tiers[0].size / step);
      const ring = pools[tierIndex];
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const slot = (dz + 1) * 3 + dx + 1;
          const pool = ring[slot];
          const cx = centerX + dx, cz = centerZ + dz;
          pool.group.visible = visibility;
          if (visibility) fillChunk(pool, tier, cx, cz, seed, biome, terrainHeight, nearX * tiers[0].size, nearZ * tiers[0].size, low, shared);
        }
      }
    });
  }
  group.userData.update = update;
  group.userData.dispose = () => {
    rockGeometry.dispose();
    plantGeometry.dispose();
    rockMaterial.dispose();
    plantMaterial.dispose();
  };
  update(0, 0, 0, false);
  return { group, update };
}
