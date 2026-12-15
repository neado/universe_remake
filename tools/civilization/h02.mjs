// H02 听雨廊: isolated, renderer-independent prototype. No access to game saves.
// Coordinates are local metres. +x looks out, +y is up, +z follows the rail.
const episode = 'H02/B07/first-rain@1';
const phases = ['waiting', 'delivered', 'recorded'];

function record(phase) {
  return Object.freeze({ episode, phase });
}
export const initial = record('waiting');

function index(state) {
  const i = phases.indexOf(state?.phase);
  if (state?.episode !== episode || i < 0) throw new Error('不是本轮 H02 记录');
  return i;
}

// Persist only the monotone milestone. A transient shower is never replayed.
// Merge *within one save slot*. The host must serialize concurrent writes.
export function restore(json) {
  const parsed = JSON.parse(json);
  return record(phases[index(parsed)]);
}

export function merge(a, b) {
  return record(phases[Math.max(index(a), index(b))]);
}

export const sill = Object.freeze({ x: 0, y: 0.82, z: 0 });
export const opening = Object.freeze({ halfLength: 12, bottom: sill.y, top: 3.5 });

// A single rib, swept along z. Heavy service end, clear cantilever lip.
// Shape is quadratic in span; thickness tapers independently, without spikes.
export function section(t) {
  if (!Number.isFinite(t) || t < 0 || t > 1) throw new RangeError('截面参数须在 0…1');
  const x = -6 * (1 - t);
  const underside = 2.4 + 1.1 * t + 7 * t * (1 - t);
  return { x, underside, top: underside + 0.68 - 0.50 * t };
}

// Proxy for sight-line tests only. Keep the target in world space; do not put
// moving trains or the curled shoreline on a screen-space backdrop.
export function throughWindow(eye, target) {
  if (![eye?.x, eye?.y, eye?.z, target?.x, target?.y, target?.z].every(Number.isFinite)
      || eye.x < -6 || eye.x >= 0 || target.x <= 0) return null;
  const f = -eye.x / (target.x - eye.x);
  const y = eye.y + f * (target.y - eye.y);
  const z = eye.z + f * (target.z - eye.z);
  if (y <= opening.bottom || y >= opening.top || Math.abs(z) >= opening.halfLength) return null;
  return { y, z };
}

// Interaction is from the public floor only, never through the glazing.
// Feet come from the host's on-foot controller, not from a free camera.
function withinReach(feet) {
  return Number.isFinite(feet?.x) && Number.isFinite(feet?.z)
    && feet.x < 0 && Math.hypot(feet.x, feet.z) <= 1.2;
}

export function inspect(state, feet) {
  const i = index(state);
  const canDivert = i === 1 && withinReach(feet);
  return {
    message: [
      '空槽 · 等待冰料抵达。可先回站。',
      canDivert ? '冰料已到 · 沿凹口引流，让水经过雨窗。' : '冰料已到 · 靠近临窗触槽。',
      '雨后 · 水已回流，课堂量尺留下了这场雨的刻度。',
    ][i],
    canDivert, canReturn: true, waterline: i === 2, gauge: i === 2 ? '满尺' : '空尺',
  };
}

// The receipt is a separate host event, NOT a B07 board read or boarding.
// Only the first successful local action yields an effect, never the save.
export function step(state, event, feet) {
  const i = index(state);
  if (i === 0 && event?.type === 'receipt' && event.from === 'B07'
      && event.to === 'H02' && event.cargo === 'ice') {
    return { state: record('delivered'), effect: null };
  }
  if (i === 1 && event?.type === 'divert' && withinReach(feet)) {
    return { state: record('recorded'), effect: 'rain-window-once' };
  }
  return { state, effect: null };
}
