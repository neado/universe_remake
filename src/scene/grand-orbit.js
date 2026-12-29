/**
 * 主图谱探索级「超级巨无霸」近轨舞台构建器（Grand Orbit Stage）
 *
 * 按分级巨物比例法则塑造行星/卫星/恒星相对星舰的压倒性体量感：
 * - 气态巨星：R = 1680（含星环外径 ~3850），d/R ≈ 1.38
 * - 冰巨星  ：R = 1260，d/R ≈ 1.32
 * - 岩质行星：R = 960， d/R ≈ 1.24（低轨视角张角 ~108°，弯曲地平线与瑞利大气弧光横贯全屏）
 * - 天然卫星：R = 580，d/R = 1.44，前景弧面与远处母星同框
 * - 主恒星  ：R = 1800，d/R ≈ 1.65（挂载 3D 磁拱日珥与日冕）
 *
 * 纯程序化零外部贴图，0 每帧 GC，自带完整 dispose() 防止显存泄漏。
 */
import * as THREE from 'three';
import { flightProfile } from './earth-moon-flight.js';
import { MARS_ENTRY_HEIGHT_KM, MARS_ORBIT_TILT, MARS_TOUCHDOWN_TIME, marsEntry } from './mars-entry.js';
import { MARS_RADIUS_KM, MARTIAN_MOONS, setMartianMoonTopocentric } from './martian-surface-sky.js';
import { isMainSaturn, SATURN_RING_INNER_RATIO, SATURN_RING_OUTER_RATIO } from './saturn-main-rings.js';
import {
  createDeepSpaceObservatory,
  createPlanetCloudEnvelope,
  createRayleighAtmosphere,
  createSolarCoronaShell,
  createSolarCoronaStreamers,
  createUranusRingMesh,
} from './solar-upgrades.js';
import {
  createJupiterAtmosphereMaterial,
  createSaturnRingSystem,
  createSolarProminenceSystem,
} from './celestial-showcase.js';
import {
  createNeptuneAtmosphereMaterial,
  createUranusAtmosphereMaterial,
  upgradeSatellitePhenomena,
} from './ice-giants-and-moons.js';
import { createSolarDeepBackdrop } from './solar-deep-backdrop.js';
import { installCygnusDRingObservation } from './cygnus-d-ring-observation.js';
import { createExtremeStarPhenomenon, createOrbitWonderBeacon, createStellarSphereMaterial } from './extreme-wonders.js';
import { installShowcaseOrbitSurface } from './showcase-orbit.js';
import { hasMarsFlightMaps } from './mars-flight-maps.js';

const GAS_GIANT_IDS = new Set(['jupiter', 'saturn']);
const ICE_GIANT_IDS = new Set(['uranus', 'neptune']);

// The grand-orbit stage is a readable game-space projection. Preserve the
// proven Earth reference radius while keeping smaller and larger real bodies
// in the correct order instead of giving every terrestrial planet one shell.
function readableRadius(realRadiusKm, referenceKm, base, exponent, min = .56, max = 1.42) {
  const km = Number(realRadiusKm);
  if (!Number.isFinite(km) || km <= 0) return base;
  const ratio = THREE.MathUtils.clamp((km / referenceKm) ** exponent, min, max);
  return base * ratio;
}

function normalizeColor(val, fallback = '#5cb4ff') {
  if (typeof val === 'string' && val.trim()) return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `#${(val >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
  }
  return fallback;
}

/**
 * 根据天体类型与体量计算超级巨无霸近轨比例、低轨距离比与动态裁剪面。
 */
export function resolveGrandOrbitScale(body, { isMoon = false, isStar = false } = {}) {
  const id = String(body?.id || '').toLowerCase();
  const kind = String(body?.kind || body?.type || '').toLowerCase();
  const rEarth = Number(body?.radiusEarth) || 0;

  if (isStar || body?.isStar || id === 'sol-star' || kind.includes('恒星') || kind.includes('star')) {
    const phenomenon = body?.phenomenon || null;
    if (phenomenon === 'black-hole') {
      return { tier: 'star', radius: 1450, orbitRatio: 2.18, verticalDrop: 0.04, nearClip: 0.35, farClip: 52000, hasRing: false, phenomenon };
    }
    if (phenomenon === 'dyson-array') {
      return { tier: 'star', radius: 1500, orbitRatio: 2.15, verticalDrop: 0.26, nearClip: 0.35, farClip: 52000, hasRing: false, phenomenon };
    }
    if (phenomenon === 'pulsar') {
      return { tier: 'star', radius: 1300, orbitRatio: 2.20, verticalDrop: 0.20, nearClip: 0.35, farClip: 52000, hasRing: false, phenomenon };
    }
    if (phenomenon === 'binary-accretion') {
      return { tier: 'star', radius: 1320, orbitRatio: 2.55, verticalDrop: 0.16, nearClip: 0.35, farClip: 52000, hasRing: false, phenomenon };
    }
    if (phenomenon === 'supernova-nebula') {
      return { tier: 'star', radius: 1480, orbitRatio: 2.38, verticalDrop: 0.14, nearClip: 0.35, farClip: 54000, hasRing: false, phenomenon };
    }
    if (phenomenon === 'ancient-stargate') {
      return { tier: 'star', radius: 1420, orbitRatio: 2.28, verticalDrop: 0.12, nearClip: 0.35, farClip: 54000, hasRing: false, phenomenon };
    }
    return {
      tier: 'star',
      radius: 1800,
      orbitRatio: 1.68,
      verticalDrop: 0.56,
      nearClip: 0.35,
      farClip: 48000,
      hasRing: false,
    };
  }
  if (!isMoon && (GAS_GIANT_IDS.has(id) || kind.includes('气态') || kind.includes('gas') || rEarth >= 6.0)) {
    const ringed = id === 'saturn' || Boolean(body?.hasRing || body?.ring || body?.rings);
    return {
      tier: 'gas-giant',
      radius: readableRadius(body?.realRadiusKm, 69911, 1680, .30, .78, 1.08),
      orbitRatio: ringed ? 2.38 : 1.76,
      verticalDrop: ringed ? 0.34 : 0.44,
      nearClip: 0.30,
      farClip: 46000,
      hasRing: ringed,
    };
  }
  if (!isMoon && (ICE_GIANT_IDS.has(id) || kind.includes('冰巨') || kind.includes('ice-giant') || rEarth >= 3.2)) {
    const ringed = id === 'uranus' || Boolean(body?.hasRing || body?.ring || body?.rings);
    return {
      tier: 'ice-giant',
      radius: readableRadius(body?.realRadiusKm, 25362, 1260, .34, .82, 1.08),
      orbitRatio: ringed ? 2.02 : 1.66,
      verticalDrop: 0.42,
      nearClip: 0.28,
      farClip: 38000,
      hasRing: ringed,
    };
  }
  if (isMoon) {
    return {
      tier: 'moon',
      radius: 580,
      orbitRatio: 1.44,
      // Moving the centre down the same orbital arc leaves the upper limb
      // about six degrees below level. Both ship cameras see the sky.
      verticalDrop: 1.11,
      nearClip: 0.22,
      farClip: 28000,
      hasRing: false,
    };
  }
  return {
    tier: 'terrestrial',
    radius: readableRadius(body?.realRadiusKm, 6371, 960, .56),
    orbitRatio: 1.42,
    verticalDrop: 0.54,
    nearClip: 0.25,
    farClip: 34000,
    hasRing: Boolean(body?.hasRing || body?.ring || body?.rings),
  };
}

/**
 * 计算低轨到高空连续缩放时的分段 near/far，防深度闪烁与飞船近裁切。
 */
export function computeGrandOrbitClip(scale, distToSurface = 240) {
  const baseNear = scale?.nearClip ?? 0.25;
  const baseFar = scale?.farClip ?? 34000;
  const near = THREE.MathUtils.clamp(distToSurface < 45 ? 0.12 : baseNear, 0.1, 0.6);
  const far = Math.max(baseFar, distToSurface * 14);
  return { near, far };
}

/**
 * 构建主图谱宏大近轨舞台：
 * - 将巨无霸主天体摆放在玩家斜下方晨昏线黄金构图位；
 * - 按天体挂载星环、高精大气、云层、日珥、卫星现象、地球双弧观测站、远景母星/卫星与 JWST 深空背景。
 */
export function createGrandOrbitStage({
  body,
  isMoon = false,
  isStar = false,
  parentBody = null,
  moons = [],
  originX = 0,
  originZ = 0,
  airless = false,
  createPlanetMesh = null,
  createSatelliteMesh = null,
  surfaceOwner = null,
  flightWorld = null,
  marsOrbit = false,
  skipBuiltinRings = false,
  sunDirection = null,
  wonderSpec = null,
  aspect = 1.6,
} = {}) {
  const group = new THREE.Group();
  group.name = 'grand-orbit-stage';
  const id = String(body?.id || 'mars').toLowerCase();
  const scale = resolveGrandOrbitScale(body, { isMoon, isStar });
  const R = scale.radius;
  const profile = flightProfile(flightWorld ?? (marsOrbit ? 'mars' : null));
  if (profile) {
    scale.flightWorld = profile.id;
    scale.marsOrbit = profile.id === 'mars';
    scale.orbitRatio = 1 + profile.orbitKm/profile.radiusKm;
    scale.verticalDrop = scale.orbitRatio * Math.cos(MARS_ORBIT_TILT);
  }
  const d = R * scale.orbitRatio;
  const dropY = R * scale.verticalDrop;
  const forwardZ = Math.sqrt(Math.max(100, d * d - dropY * dropY));

  const sunDir = (sunDirection ? sunDirection.clone() : new THREE.Vector3(-0.68, 0.48, 0.55)).normalize();
  const sunWorldPos = new THREE.Vector3(originX, 0, originZ).addScaledVector(sunDir, scale.farClip * 0.34);

  const updaters = [];
  const disposers = [];
  // A guided lunar orbit owns the same native controls and map as the chart.
  // Replacing its material asynchronously would detach the live uIceMode.
  // Standalone showcase stages retain the V43 worker and its existing payload.
  const solarMoonShowcase = !profile?.lunar && isMoon && id === 'moon' && parentBody?.id === 'earth'
    && (!body?.systemId || body.systemId === 'sol');
  const solarMarsShowcase = !isMoon && id === 'mars' && (!body?.systemId || body.systemId === 'sol');

  // 1) JWST 丝状深空星云背景穹顶
  let orbitBackdrop;
  try {
    const backdrop = createSolarDeepBackdrop({ radius: Math.min(18000, scale.farClip * 0.42) });
    backdrop.name = 'grand-orbit-deep-backdrop';
    backdrop.position.set(originX, 0, originZ);
    orbitBackdrop = backdrop;
    updaters.push((t, shipPos) => {
      if (shipPos) backdrop.position.copy(shipPos);
      if (backdrop.userData?.update) backdrop.userData.update(t);
    });
  } catch { /* 非关键背景兜底 */ }

  // 2) 主天体超级巨无霸球体（或极端奇观：黑洞 / 脉冲星 / 密近双星 / 戴森双弧阵）
  let primary;
  let isExtremePhenomenon = false;
  let extremeController = null;
  if (scale.tier === 'star') {
    const extremeFx = body?.phenomenon ? createExtremeStarPhenomenon(body.phenomenon, R) : null;
    if (extremeFx) {
      extremeController = extremeFx;
      primary = extremeFx.group;
      isExtremePhenomenon = true;
      updaters.push((t, _pos, dt) => extremeFx.update(t, dt));
      disposers.push(() => extremeFx.dispose?.());
    } else {
      const starColor = normalizeColor(body?.color, '#ffe4a8');
      const starMid = new THREE.Color(starColor);
      const starCore = starMid.clone().lerp(new THREE.Color('#fffaf0'), 0.65);
      const starLimb = starMid.clone().multiplyScalar(0.55);
      const starFx = createStellarSphereMaterial(starCore, starMid, starLimb, 1.0);
      primary = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), starFx.mat);
      updaters.push((t) => { starFx.uniforms.uTime.value = t; });
      try {
        const prom = createSolarProminenceSystem({ radius: R });
        primary.add(prom.group);
        // The prominence controller accumulates deltas; the photosphere above uses absolute time.
        updaters.push((_t, _ship, dt) => prom.update(dt));
        disposers.push(() => prom.dispose?.());
      } catch { /* fallback */ }
      try {
        const corona = createSolarCoronaShell(R * 1.16, starColor);
        primary.add(corona);
        const streamers = createSolarCoronaStreamers(R * 1.06, id || 'sol');
        primary.add(streamers);
      } catch { /* fallback */ }
    }
  } else if (solarMoonShowcase || solarMarsShowcase) {
    // The native asset arrives asynchronously. Avoid generating a second,
    // short-lived legacy planet and its textures on the flight thread.
    primary = new THREE.Mesh(
      new THREE.SphereGeometry(R, 56, 40),
      new THREE.MeshStandardMaterial({ color: body?.color || '#888b91', roughness: 0.92 }),
    );
  } else if (isMoon && typeof createSatelliteMesh === 'function') {
    primary = createSatelliteMesh(body, R);
  } else if (typeof createPlanetMesh === 'function') {
    primary = createPlanetMesh(body, R);
  } else {
    primary = new THREE.Mesh(
      new THREE.SphereGeometry(R, 64, 48),
      new THREE.MeshStandardMaterial({ color: body?.color || '#7c9ec4', roughness: 0.78, metalness: 0.05 }),
    );
  }
  primary.name = `grand-orbit-primary:${id}`;
  primary.position.set(originX, -dropY, originZ - forwardZ);
  if (scale.phenomenon === 'black-hole') primary.rotation.set(0.08, 0.22, -0.14);
  else if (scale.phenomenon === 'binary-accretion') primary.rotation.set(0.08, 0.0, -0.06);
  else if (scale.phenomenon === 'ancient-stargate') primary.rotation.set(0.14, -0.26, 0.05);
  else if (scale.phenomenon === 'supernova-nebula') primary.rotation.set(0.10, 0.18, -0.08);
  else primary.rotation.set(0.18, 0.45, -0.14);
  group.add(primary);
  if (solarMoonShowcase || solarMarsShowcase) {
    if (profile) {
      // Orient the near-side longitudes toward the entry corridor instead of
      // hovering above a pole. The trajectory itself remains in flight space.
      primary.rotation.set(MARS_ORBIT_TILT - Math.PI / 2, solarMoonShowcase ? .36 : .049, 0);
      sunDir.set(-.88,.395,.18).normalize();
    }
    // Guided Mars keeps the same analytic horizon on both sides of L. Do
    // not load or compile the old procedural globe behind that horizon.
    if (!(solarMarsShowcase && profile?.id==='mars' && hasMarsFlightMaps)) installShowcaseOrbitSurface(THREE, primary, {
      id: solarMoonShowcase ? 'moon' : 'mars',
      owner: surfaceOwner,
      radius: R,
      sunDir,
      updaters,
      disposers,
    });
  }
  // WebGLRenderer.compile follows traversal order. The main body must be
  // ready for the hand-off, while the sky can finish behind it.
  if (orbitBackdrop) group.add(orbitBackdrop);

  // The factories return controllers. Only their material can be drawn by
  // Three. The orbit already owns a sphere, so discard the preview geometry.
  function lightGlobe(globe, bodyId) {
    if (!globe?.material) return;
    const factory = bodyId === 'jupiter' ? createJupiterAtmosphereMaterial
      : bodyId === 'uranus' ? createUranusAtmosphereMaterial
      : bodyId === 'neptune' ? createNeptuneAtmosphereMaterial : null;
    if (factory) {
      const fx = factory({ sunDir });
      fx.group?.children[0]?.geometry?.dispose();
      globe.material.dispose();
      globe.material = fx.material;
      const { uTime, uSunDir } = fx.material.uniforms;
      updaters.push(t => {
        uTime.value = t;
        uSunDir.value.copy(sunDir);
      });
    } else {
      const uniforms = globe.material.uniforms;
      uniforms?.uLight?.value.copy(sunDir);
      if (uniforms?.uWeatherTime) updaters.push(t => { uniforms.uWeatherTime.value = t; });
    }
  }
  lightGlobe(primary, id);
  if (primary.userData.venusCloudDeck) {
    updaters.push((_t, _pos, dt, reduceEffects) =>
      primary.userData.updateVenusClouds(dt, reduceEffects));
  }

  // 3) 瑞利大气层与高空动态云层
  if (scale.tier !== 'star' && !airless && !primary.userData.venusCloudDeck && !(isMoon && primary.userData.hasLimbHaze)
      && !(solarMarsShowcase && id === 'mars')) {
    const atmoColor = id === 'mars' ? '#e88d5a'
      : id === 'venus' ? '#f2c87d'
      : id === 'titan' ? '#e0a24b'
      : id === 'jupiter' ? '#d9b084'
      : id === 'saturn' ? '#ebd29a'
      : id === 'uranus' ? '#9deaf2'
      : id === 'neptune' ? '#4a88ff'
      : normalizeColor(body?.color, '#5cb4ff');
    // Keep the fictional desert's thin limb clear of its small background moon.
    const thinDesert = scale.tier === 'terrestrial' && body?.id === 'gargantua-edmunds';
    const atmo = id === 'mars'
      ? createRayleighAtmosphere(R * 1.009, atmoColor, .25, 4.2)
      : thinDesert ? createRayleighAtmosphere(R * 1.004, atmoColor, .20, 4.2)
      : createRayleighAtmosphere(R * 1.028, atmoColor, 0.72, 3.2);
    atmo.name = 'grand-orbit-atmosphere';
    if (atmo.material?.uniforms?.uSunWorldPos) atmo.material.uniforms.uSunWorldPos.value.copy(sunWorldPos);
    primary.add(atmo);

    if (id === 'earth' || id === 'venus') {
      try {
        const clouds = createPlanetCloudEnvelope(R * 1.011, id);
        clouds.material.uniforms.uSunWorldPos.value.copy(sunWorldPos);
        clouds.name = 'grand-orbit-clouds';
        primary.add(clouds);
        updaters.push((_t, _pos, dt) => { clouds.rotation.y += (dt || 0) * 0.0045; });
      } catch { /* fallback */ }
    }
  }

  // 4) 巨型星环（土星多层解析本影 + 粒子环；天王星或系外带环巨星冰环）
  if (scale.hasRing && !skipBuiltinRings) {
    const customInner = !isMainSaturn(body) && Number.isFinite(body?.ringInnerRatio) ? body.ringInnerRatio : null;
    const customOuter = !isMainSaturn(body) && Number.isFinite(body?.ringOuterRatio) ? body.ringOuterRatio : null;
    if (id === 'saturn' || scale.tier === 'gas-giant') {
      try {
        const innerRatio = customInner ?? 1.24;
        const outerRatio = customOuter ?? 2.32;
        const saturnRings = createSaturnRingSystem({
          saturnOptics: isMainSaturn(body),
          dustTint: id === 'saturn' ? undefined : (body?.ringColor ?? body?.color),
          innerRadius: R * innerRatio,
          outerRadius: R * outerRatio,
          planetRadius: R,
          sunDir,
          particleCount: 520,
          chunkScale: .22,
        });
        saturnRings.group.name = 'grand-orbit-saturn-rings';
        // Tilt the whole planet. The rings, zonal winds and the analytical
        // ring shadow must share one equatorial plane, even during spin.
        primary.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.42,.22,-.18)));
        const innerR = isMainSaturn(body) ? SATURN_RING_INNER_RATIO : innerRatio;
        const deltaR = isMainSaturn(body) ? SATURN_RING_OUTER_RATIO - SATURN_RING_INNER_RATIO : (outerRatio - innerRatio);
        primary.material.uniforms?.uRingSpan?.value.set(innerR, deltaR);
        primary.add(saturnRings.group);
        installCygnusDRingObservation(body, primary, saturnRings.group);
        const context = { sunDir, cameraPos: null };
        updaters.push((_t, pos, dt) => {
          context.cameraPos = pos;
          primary.updateWorldMatrix(true, false);
          saturnRings.update(dt, context);
        });
        disposers.push(() => saturnRings.dispose?.());
      } catch { /* fallback */ }
    } else {
      try {
        const innerRatio = customInner ?? 1.38;
        const outerRatio = customOuter ?? 1.92;
        const uRing = createUranusRingMesh(R * innerRatio, R * outerRatio, R, sunDir);
        uRing.name = 'grand-orbit-uranus-rings';
        if (body?.ringColor && uRing?.material?.uniforms?.uColor) {
          uRing.material.uniforms.uColor.value.set(body.ringColor);
        }
        if (id === 'uranus') uRing.rotation.set(1.38, 0.12, 0.15);
        else {
          primary.rotation.set(.48, .45, -.25);
          primary.material.uniforms?.uRingSpan?.value.set(innerRatio, outerRatio - innerRatio);
        }
        primary.add(uRing);
      } catch { /* fallback */ }
    }
  }

  // 5) 特色卫星地质现象（Io / Enceladus / Titan / Triton / Miranda）
  function animateSatellite(spec, globe, radius) {
    // The atlas mesh factory already installs vents and the extended layers.
    // A standalone stage may provide only a bare sphere.
    const extended = globe.userData.naturalEnceladus || globe.userData.naturalTritonTerrain ? undefined
      : (globe.userData.updateExtendedPhenomena ?? upgradeSatellitePhenomena(spec, globe, radius));
    const vents = globe.userData.updatePhenomena;
    const ioPlume = globe.userData.updateIoPlume;
    const enceladusJets = globe.userData.updateEnceladusJets;
    if (vents || extended || ioPlume || enceladusJets) updaters.push((t, _ship, _dt, reduceEffects) => {
      vents?.(t);
      extended?.(t, sunDir);
      ioPlume?.(t, reduceEffects);
      enceladusJets?.(t, reduceEffects, sunDir);
    });
  }
  if (isMoon && !solarMoonShowcase) animateSatellite(body, primary, R);

  // 6) 地球近轨专属 ELYSANTHEM 双弧深空观测阵（增强巨构与行星的宏大尺度对照）
  if (!isMoon && id === 'earth') {
    try {
      const obs = createDeepSpaceObservatory(6.4);
      obs.name = 'grand-orbit-earth-observatory';
      obs.scale.setScalar(2.4);
      obs.position.set(originX + 22, 5.5, originZ - 46);
      obs.rotation.set(0.14, -0.52, 0.08);
      group.add(obs);
      updaters.push((_t, _pos, dt) => { obs.rotation.y += (dt || 0) * 0.06; });
    } catch { /* fallback */ }
  }

  // 7) 远景天幕伴星系统：
  //    - 处于卫星近轨时，在斜上方远景渲染「巨无霸母行星」（月球抬头见地球、木卫二抬头见木星、土卫六抬头见带环土星）
  //    - 处于行星近轨时，在远方弧线上点缀最多 3 颗真实伴生卫星
  let frameParent = null;
  if (isMoon && parentBody) {
    const parentTier = resolveGrandOrbitScale(parentBody, { isMoon: false });
    const parentR = Math.min(2600, parentTier.radius * 1.15);
    const parentMesh = typeof createPlanetMesh === 'function'
      ? createPlanetMesh(parentBody, parentR)
      : new THREE.Mesh(
          new THREE.SphereGeometry(parentR, 48, 36),
          new THREE.MeshStandardMaterial({ color: parentBody.color || '#6aa4e8', roughness: 0.72 }),
        );
    parentMesh.name = `grand-orbit-parent:${parentBody.id}`;
    // Anchor both bodies to the arrival point. Resize only changes the
    // composition angle, never the range, the ship pose or its free look.
    const range = parentR * (parentTier.hasRing ? 3.68 : parentTier.tier === 'gas-giant' ? 3.23 : 3.51);
    frameParent = ratio => {
      const wide = THREE.MathUtils.smoothstep(ratio, .45, 1.58);
      const bearing = .105 + wide * .241;
      const elevation = -.023 + wide * .048;
      const depth = Math.cos(elevation) * range;
      parentMesh.position.set(originX - Math.sin(bearing) * depth,
        Math.sin(elevation) * range, originZ - Math.cos(bearing) * depth);
    };
    frameParent(aspect);
    lightGlobe(parentMesh, parentBody.id);
    const pCustomInner = !isMainSaturn(parentBody) && Number.isFinite(parentBody?.ringInnerRatio) ? parentBody.ringInnerRatio : null;
    const pCustomOuter = !isMainSaturn(parentBody) && Number.isFinite(parentBody?.ringOuterRatio) ? parentBody.ringOuterRatio : null;
    if (parentMesh.userData?.skipBuiltinRings) {
      parentMesh.rotation.set(.38, .22, -.28);
    } else if (parentTier.hasRing && parentTier.tier !== 'gas-giant') {
      const pInner = pCustomInner ?? 1.38;
      const pOuter = pCustomOuter ?? 1.92;
      parentMesh.rotation.set(.48, .45, -.25);
      parentMesh.material.uniforms?.uRingSpan?.value.set(pInner, pOuter - pInner);
      const puRing = createUranusRingMesh(parentR * pInner, parentR * pOuter, parentR, sunDir);
      if (parentBody?.ringColor && puRing?.material?.uniforms?.uColor) {
        puRing.material.uniforms.uColor.value.set(parentBody.ringColor);
      }
      parentMesh.add(puRing);
    } else if (parentTier.hasRing) {
      try {
        const pInner = pCustomInner ?? 1.24;
        const pOuter = pCustomOuter ?? 2.28;
        const pr = createSaturnRingSystem({
          saturnOptics: isMainSaturn(parentBody),
          dustTint: isMainSaturn(parentBody) ? undefined : parentBody.hasRing ? (parentBody.ringColor ?? parentBody.color) : undefined,
          innerRadius: parentR * pInner,
          outerRadius: parentR * pOuter,
          planetRadius: parentR,
          sunDir,
          particleCount: 160,
          chunkScale: .22,
        });
        parentMesh.rotation.set(.42, .18, -.39);
        const innerR = isMainSaturn(parentBody) ? SATURN_RING_INNER_RATIO : pInner;
        const deltaR = isMainSaturn(parentBody) ? SATURN_RING_OUTER_RATIO - SATURN_RING_INNER_RATIO : (pOuter - pInner);
        parentMesh.material.uniforms?.uRingSpan?.value.set(innerR, deltaR);
        parentMesh.add(pr.group);
        const context = { sunDir, cameraPos: null };
        updaters.push((_t, pos, dt) => {
          context.cameraPos = pos;
          parentMesh.updateWorldMatrix(true, false);
          pr.update(dt, context);
        });
        disposers.push(() => pr.dispose?.());
      } catch { /* fallback */ }
    }
    updaters.push((_t, _pos, dt) => parentMesh.rotateY(dt * .004));
    group.add(parentMesh);
  } else if (!isMoon && Array.isArray(moons) && moons.length > 0) {
    const visibleMoons = moons.slice(0, 3);
    visibleMoons.forEach((mSpec, idx) => {
      const moon = marsOrbit && MARTIAN_MOONS[mSpec.id === 'phobos' ? 0 : 1];
      const mR = moon ? R * moon.radius / MARS_RADIUS_KM
        : Math.max(24, R * (0.045 + idx * 0.012));
      const mMesh = typeof createSatelliteMesh === 'function'
        ? createSatelliteMesh(mSpec, mR)
        : new THREE.Mesh(
            new THREE.SphereGeometry(mR, 28, 20),
            new THREE.MeshStandardMaterial({ color: mSpec.color || '#b8c0cc', roughness: 0.85 }),
          );
      mMesh.name = `grand-orbit-companion-moon:${mSpec.id}`;
      const angle = -0.65 + idx * 0.62;
      const dist = R * (2.55 + idx * 0.85);
      mMesh.position.set(
        primary.position.x + Math.sin(angle) * dist,
        primary.position.y + R * (0.95 + idx * 0.18),
        primary.position.z - Math.cos(angle) * dist * 0.45,
      );
      if (moon) {
        // Use the same phase for the transit meshes and the local orbital sky.
        const offset = marsEntry(1).rotation - MARS_TOUCHDOWN_TIME * 2*Math.PI / (3600*moon.hours);
        const v = setMartianMoonTopocentric(new THREE.Vector4(), moon, 0, MARS_ENTRY_HEIGHT_KM, offset);
        mMesh.position.set(v.x, v.y, v.z).multiplyScalar(mR/v.w)
          .applyAxisAngle(new THREE.Vector3(1,0,0), MARS_ORBIT_TILT).add(new THREE.Vector3(originX,0,originZ));
      }
      if (mMesh.material?.uniforms?.uLight) mMesh.material.uniforms.uLight.value.copy(sunDir);
      animateSatellite(mSpec, mMesh, mR);
      group.add(mMesh);
    });
  }

  // 8) 近轨 3D 奇观全息观测信标（悬浮在飞船与巨无霸天体之间的黄金前庭观赏点，刚入轨即可一眼识别并按 Q 光谱扫描）
  let wonderBeacon = null;
  if (wonderSpec) {
    try {
      wonderBeacon = createOrbitWonderBeacon({
        accentHex: wonderSpec.accentHex || '#e8c987',
        radius: 11.5,
      });
      const offset = Array.isArray(wonderSpec.beaconOffset) ? wonderSpec.beaconOffset : [0.22, 0.48];
      const ox = THREE.MathUtils.clamp(Number(offset[0]) || 0.22, -0.55, 0.55);
      const oy = THREE.MathUtils.clamp(Number(offset[1]) || 0.48, -0.5, 0.75);
      wonderBeacon.group.position.set(
        originX + ox * 72,
        THREE.MathUtils.clamp((oy - 0.36) * 38, -18, 22),
        originZ - 148,
      );
      if (scale.phenomenon === 'black-hole') {
        // Keep the scan radius. Leave the central shadow and the disk crossing
        // clear in both lenses, and avoid the portrait scan controls below.
        const pos = wonderBeacon.group.position;
        const range = Math.hypot(pos.x - originX, pos.y, pos.z - originZ);
        const wide = THREE.MathUtils.smoothstep(aspect, .67, 1.52);
        pos.set(-.14 - .55 * wide, .36 - .78 * wide, -1).setLength(range);
        pos.x += originX;
        pos.z += originZ;
      }
      // The beacon is a scan aid, not part of the orbital arrival composition.
      // Keep its world position API for optional tools, while removing the
      // repeated floating ring that appeared after every intra-system jump.
      wonderBeacon.group.visible = false;
      group.add(wonderBeacon.group);
      updaters.push((t, _pos, dt) => wonderBeacon.update(t, dt));
      disposers.push(() => wonderBeacon.dispose?.());
    } catch { /* fallback */ }
  }

  // 主天体缓慢宏伟自转
  updaters.push((t, _pos, dt) => {
    if (isExtremePhenomenon) {
      primary.rotation.y += dt * 0.0018;
    } else if (scale.hasRing) {
      primary.rotateY(dt * .0038);
    } else {
      primary.rotation.y += dt * (scale.tier === 'star' ? .0025 : .0038);
    }
  });

  function update(time, dt, shipPos = null, reduceEffects = false) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    for (let i = 0; i < updaters.length; i += 1) {
      updaters[i](time, shipPos, safeDt, reduceEffects);
    }
  }

  function dispose(retireMaterial) {
    for (let i = 0; i < disposers.length; i += 1) {
      try { disposers[i](); } catch { /* ignore */ }
    }
    group.traverse((obj) => {
      if (obj.geometry?.dispose) obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
      for (const m of mats) {
        if (m?.dispose) {
          if (retireMaterial) retireMaterial(m);
          else m.dispose();
        }
      }
    });
  }

  return {
    group,
    primary,
    scale,
    frameParent,
    sunDir,
    sunWorldPos,
    wonderSpec,
    wonderBeacon,
    phenomenon: scale.phenomenon ?? null,
    setNebulaBand(band) {
      return extremeController?.setBand ? extremeController.setBand(band) : 0;
    },
    getNebulaBand() {
      return extremeController?.getBand ? extremeController.getBand() : 0;
    },
    getWonderBeaconWorldPos(out = new THREE.Vector3()) {
      if (!wonderBeacon) return null;
      wonderBeacon.group.updateWorldMatrix(true, false);
      return wonderBeacon.group.getWorldPosition(out);
    },
    setWonderBeaconState(opts) {
      wonderBeacon?.setState?.(opts);
    },
    getSurfaceDistance(shipPos) {
      if (!shipPos) return d - R;
      return Math.max(1, primary.position.distanceTo(shipPos) - R);
    },
    update,
    dispose,
  };
}
