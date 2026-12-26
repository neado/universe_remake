import * as THREE from 'three';
import { EDMUNDS_HIGH_DESERT } from './edmunds-desert.js';

const TAU = Math.PI * 2;
// Simulated local near-ground conditions. Mars's thin atmosphere can carry
// dust, but this is not live weather, atmospheric pressure or a force model.
// https://science.nasa.gov/mars/facts/
const marsPreview = Object.freeze({
  'mars-clear': Object.freeze({ wind:.12, clouds:.04, fog:.025, dim:0 }),
  'mars-haze': Object.freeze({ wind:.50, clouds:.39, fog:.36, dim:.12 }),
  'mars-storm': Object.freeze({ wind:.94, clouds:.98, fog:.72, dim:.43 }),
});
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function hash(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
function rngFor(seed) {
  let s = hash(`${seed}:weather`) || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Volumetric, camera-following weather for the expedition surface scene. */
export function createExpeditionWeather(seed, biome = {}) {
  const group = new THREE.Group();
  group.name = 'expedition-weather';
  group.frustumCulled = false;
  const airless = Boolean(biome?.airless);
  if (airless) {
    group.userData.update = () => ({ label: '无大气', wind: 0, clouds: 0, fog: 0, dim: 0 });
    return group;
  }

  const style = biome?.floraStyle ?? '';
  const dusty = biome === EDMUNDS_HIGH_DESERT || style === 'martian-canyon' || String(biome?.name).includes('mars');
  const icy = style === 'crystal-blades' || /cryo|ice|europa|neptune|uranus/i.test(String(biome?.name));
  const kind = dusty ? 'dust' : icy ? 'snow' : 'rain';
  const rand = rngFor(seed);
  const cap = 900;
  const streakGeo = kind === 'rain'
    ? new THREE.BoxGeometry(0.018, 0.72, 0.018)
    : new THREE.IcosahedronGeometry(kind === 'snow' ? 0.075 : 0.055, 0);
  // In the Mars habitat, visibility comes mostly from suspended dust in
  // the fog pass. Only the near envelope needs individually visible grains.
  if (biome.martianAtmosphere) streakGeo.scale(.19,.19,.19);
  const particleMaterial = new THREE.MeshBasicMaterial({
    color: dusty ? '#c77c53' : icy ? '#c9f2ff' : '#a9d9ed',
    transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.NormalBlending,
  });
  // The metal mist follows the existing cloud cycle and instance budget.
  // Shorten the rain geometry into suspended grains and use dust advection.
  const metalMist = kind === 'rain' && biome?.metalMist === true;
  const windborne = kind === 'dust' || metalMist;
  if (metalMist) {
    streakGeo.scale(3, .06, 3);
    particleMaterial.color.set('#bfeaff');
  }
  const particles = new THREE.InstancedMesh(streakGeo, particleMaterial, cap);
  particles.name = `${metalMist ? 'metal-mist' : kind}-volume-particles`;
  // The mist follows the descent. Its cached airborne bounds miss the landing pad.
  if (metalMist) particles.frustumCulled = false;
  particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particles.count = 0;
  group.add(particles);

  const records = Array.from({ length: cap }, () => ({
    x: (rand() - 0.5) * 44,
    y: rand() * 25,
    z: (rand() - 0.5) * 44,
    phase: rand(),
    speed: 0.7 + rand() * 0.8,
    size: 0.65 + rand() * 0.9,
    sway: rand() * TAU,
  }));
  const dummy = new THREE.Object3D();
  const flow = new THREE.Vector3();
  const target = { wind: 0, clouds: 0, fog: 0, dim: 0 };
  let current = { ...target };
  let previousMode = 'auto';
  let transitionFrom = { ...target };
  let transitionElapsed = 2.2;
  let advectX = 0;
  let advectZ = 0;
  let simulationElapsed = 0;

  // Four 13.75 second stages yield a complete, smooth 55 second auto cycle.
  function autoWeather(time) {
    const phase = ((time % 55) + 55) % 55 / 55;
    const segment = phase * 4;
    const index = Math.floor(segment), f = segment - index;
    const ramp = smooth(0.08, 0.92, f);
    const stages = [
      { wind: 0.18, clouds: 0.10, fog: 0.05, dim: 0.02 },
      { wind: 0.56, clouds: 0.54, fog: 0.22, dim: 0.10 },
      { wind: 0.86, clouds: 0.92, fog: 0.62, dim: 0.34 },
      { wind: 0.36, clouds: 0.38, fog: 0.24, dim: 0.12 },
    ];
    const a = stages[index], b = stages[(index + 1) % stages.length];
    const out = {};
    for (const k of Object.keys(a)) out[k] = a[k] + (b[k] - a[k]) * ramp;
    // Three broad gust envelopes during the cycle keep wind perceptibly variable.
    out.wind = clamp01(out.wind + 0.13 * (0.5 + 0.5 * Math.sin(time * 0.83 + hash(seed) * 1e-6)));
    return out;
  }
  const showerLabel = metalMist ? '金属雾' : '风雨';
  const labels = (v) => v < 0.2 ? '晴风' : v < 0.48 ? '多云' : v < 0.78 ? showerLabel : '强风暴';

  group.userData.update = (input = {}) => {
    const time = Number.isFinite(input.time) ? input.time : 0;
    const dt = Math.max(0, Number.isFinite(input.dt) ? input.dt : 0);
    const localPreview = biome.martianAtmosphere === true && Object.hasOwn(marsPreview,input.mode);
    const mode = localPreview || ['clear', 'storm', 'auto'].includes(input.mode) ? input.mode : 'auto';
    const quality = clamp01(Number.isFinite(input.quality) ? input.quality : 1);
    const reduced = Boolean(input.reduced);
    const position = { x: Number(input.x) || 0, y: Number(input.y) || 0, z: Number(input.z) || 0 };
    const altitude = clamp01((Number(input.altitude) || 0) / 132);
    let desired;
    if (localPreview) desired = marsPreview[mode];
    else if (mode === 'clear') desired = { wind: 0.12, clouds: 0.04, fog: 0.025, dim: 0 };
    else if (mode === 'storm') desired = { wind: 0.94, clouds: 0.98, fog: 0.72, dim: 0.43 };
    else desired = autoWeather(time);

    if (mode !== previousMode) {
      transitionFrom = { ...current };
      transitionElapsed = 0;
      previousMode = mode;
    }
    if (mode !== 'auto' || transitionElapsed < 2.2) {
      transitionElapsed = Math.min(2.2, transitionElapsed + dt);
      const f = smooth(0, 2.2, transitionElapsed);
      for (const k of Object.keys(desired)) current[k] = transitionFrom[k] + (desired[k] - transitionFrom[k]) * f;
    } else {
      // Auto is a pure function of scene time, so pause (dt=0) freezes it exactly.
      current = { ...desired };
    }

    const wind = clamp01(current.wind);
    const clouds = clamp01(current.clouds * (1 - altitude * 0.72));
    const fog = clamp01(current.fog * (1 - altitude * 0.62));
    const dim = clamp01(current.dim * (1 - altitude * 0.5));
    const intensity = kind === 'rain' ? smooth(0.28, 0.82, clouds) : smooth(0.34, 0.86, wind);
    const maxByQuality = reduced ? 105 : Math.round(cap * (0.16 + 0.84 * quality));
    const visibleCount = Math.round(maxByQuality * intensity);
    // Keep volumetric particles close to the moving explorer, with downward rain/snow
    // and low, wind-driven desert dust. No screen-space overlay or random flicker.
    // Reduced-motion opt-in shows a settled dust field rather than blasting
    // it past the camera. The existing Auto simulation is unmodified.
    const particleDt = localPreview && reduced ? 0 : dt;
    simulationElapsed += particleDt;
    const elapsed = simulationElapsed;
    const fallRate = windborne ? .24 : kind === 'snow' ? 1.1 : 9;
    flow.set(wind * (windborne ? 5.2 : 2.1), 0, 0.65 * wind);
    // Advect with simulation dt, not absolute time, so pauses hold particle flow.
    advectX += flow.x * particleDt;
    advectZ += flow.z * particleDt;
    const wrap = (v, span) => ((v + span / 2) % span + span) % span - span / 2;
    const cycleHeight = windborne ? 7.5 : 18;
    for (let i = 0; i < visibleCount; i++) {
      const p = records[i];
      const driftX = wrap(p.x + advectX + Math.sin(elapsed * 0.45 + p.sway) * wind * 0.8, 44);
      const driftZ = wrap(p.z + advectZ + Math.cos(elapsed * 0.31 + p.sway) * wind * 0.55, 44);
      const cycleY = ((p.y - elapsed * fallRate * p.speed) % cycleHeight + cycleHeight) % cycleHeight;
      // Rain and snow reach near foot level before respawning above the local volume.
      dummy.position.set(position.x + driftX, position.y + cycleY + 0.18, position.z + driftZ);
      dummy.rotation.set(-Math.atan2(flow.z, fallRate), 0, Math.atan2(flow.x, fallRate));
      const streak = kind === 'rain' ? 1 : kind === 'snow' ? 0.48 : 0.62;
      dummy.scale.set(p.size, streak * (1 + wind * 0.55), p.size);
      dummy.updateMatrix(); particles.setMatrixAt(i, dummy.matrix);
    }
    particles.count = visibleCount;
    particles.instanceMatrix.needsUpdate = visibleCount > 0;
    particleMaterial.opacity = kind === 'rain' ? 0.62 * intensity : kind === 'snow' ? 0.8 * intensity : (biome.martianAtmosphere ? .31 : .52) * intensity;
    group.visible = visibleCount > 0;

    let label = labels(clouds);
    if (mode === 'clear' && clouds < 0.12) label = '晴风';
    if (mode === 'storm' && clouds > 0.82) label = dusty ? '沙尘暴' : '强风暴';
    if (dusty && clouds > 0.38) label = clouds > 0.78 ? '沙尘暴' : '风沙';
    if (icy && clouds > 0.42) label = clouds > 0.78 ? '暴雪' : '风雪';
    return { label, wind, clouds, fog, dim };
  };
  return group;
}
