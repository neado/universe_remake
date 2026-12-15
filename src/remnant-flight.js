// M1 is its own expedition. Four-photo saves keep their original completion.
export const REMNANT = {
  id: 'remnant', title: '星云深潜', name: '蟹状星云', en: 'Crab Nebula',
  wonder: 'crab-filament-shell', moment: '客星余晖',
  detail: '外层细丝包围着蓝色的内云，脉冲星风在中心不断补充能量。回放把漫长的演化压缩到数秒，颜色用来区分不同的发光区域。',
};
export const SAMPLES = [
  { id: 'hydrogen', label: '氢发射丝', short: '氢', color: '#ff9a68', x: -10, y: 4, z: 42,
    note: '红色细丝勾勒出爆发抛出的气体。' },
  { id: 'oxygen', label: '氧发射丝', short: '氧', color: '#6ff4e0', x: 9, y: 9, z: 94,
    note: '青绿色标出了电离氧的发光区域。' },
  { id: 'wind', label: '脉冲星风', short: '星风', color: '#bdcaff', x: 0, y: -3, z: 151,
    note: '同步辐射点亮了星云的内层。' },
];
export const CRUISE_SPEED = 9.8;
export const SAMPLE_RADIUS = 3.4;
export const REPLAY_SECONDS = 10;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const origin = { x: 0, y: 0, z: 0 };
export const sampleId = sample => 'm1:' + sample.id;
export function resumePoint(found) {
  const missing = SAMPLES.findIndex(s => !found(sampleId(s)));
  return missing < 0 ? SAMPLES.length : missing;
}

export function createDive(stage = 0) {
  const { x, y, z } = SAMPLES[stage - 1] ?? origin;
  return {
    x, y, z, aimX: x, aimY: y, vx: 0, vy: 0, speed: 0,
    stage, pilot: false, started: false, paused: false, flash: 0, elapsed: 0,
    replay: 1, playing: false, cockpit: false, band: 0,
  };
}

export function steerDive(d, dx, dy) {
  if (d.stage === SAMPLES.length) return;
  d.pilot = d.paused = false;
  d.started = true;
  d.aimX = clamp(d.aimX + dx, -21, 21);
  d.aimY = clamp(d.aimY + dy, -14, 17);
}

export function aimDive(d, pilot) {
  const knot = SAMPLES[d.stage];
  if (!knot) return;
  d.started = true;
  d.paused = false;
  d.pilot = pilot;
  d.aimX = knot.x;
  d.aimY = knot.y;
}

export function alignment(d) {
  const knot = SAMPLES[d.stage];
  if (!knot) return { distance: 0, error: 0, inside: true, progress: 1 };
  const distance = knot.z - d.z;
  const error = Math.hypot(knot.x - d.x, knot.y - d.y);
  const previous = SAMPLES[d.stage - 1] ?? origin;
  const fraction = (d.z - previous.z) / (knot.z - previous.z);
  return { distance, error, inside: error <= SAMPLE_RADIUS, progress: (d.stage + fraction) / SAMPLES.length };
}

// Scalar approach with exact exponential damping and bounded acceleration.
// The ship brakes outside the sample volume. Never credit a flyby for crossing
// a depth plane when the player hasn't actually flown into the glowing knot.
export function advanceDive(d, seconds, reduced = false) {
  if (d.paused || !Number.isFinite(seconds) || seconds <= 0) return null;
  let left = Math.min(seconds, .25);
  d.flash = Math.max(0, d.flash - left);
  if (SAMPLES[d.stage] || d.playing) d.elapsed += left;
  if (!SAMPLES[d.stage]) {
    if (d.playing) {
      d.replay = Math.min(1, d.replay + left / REPLAY_SECONDS);
      if (d.replay === 1) d.playing = false;
    }
    return null;
  }
  if (!d.started) return null;
  const knot = SAMPLES[d.stage];
  while (left > 1e-8) {
    const dt = Math.min(1 / 90, left);
    left -= dt;
    const damp = 1 - Math.exp(-8 * dt);
    d.vx += (clamp((d.aimX - d.x) * 3.4, -11, 11) - d.vx) * damp;
    d.vy += (clamp((d.aimY - d.y) * 3.4, -11, 11) - d.vy) * damp;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    const { error, distance, inside } = alignment(d);
    const range = inside ? distance : Math.max(0, distance - 7);
    const desired = Math.min(CRUISE_SPEED, range * 2.5);
    d.speed += clamp(desired - d.speed, -24 * dt, 11 * dt);
    d.z += Math.min(range, d.speed * dt);
    if (Math.hypot(error, knot.z - d.z) <= SAMPLE_RADIUS) {
      d.flash = 1.65;
      d.stage++;
      if (d.stage === SAMPLES.length) {
        d.speed = d.vx = d.vy = 0;
        d.pilot = false;
        d.replay = reduced ? 1 : 0;
        d.playing = !reduced;
      } else if (d.pilot) aimDive(d, true);
      return knot;
    }
  }
  return null;
}
