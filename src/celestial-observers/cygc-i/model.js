// Distances lie along the common camera direction unless noted. All sizes are
// authored model settings, not external measurements. Don't tie them to the game mesh.
export const GEOMETRY = Object.freeze({ moonZ: 38000, moonR: 650, parentZ: 255000, parentR: 8100 });
export const PRESETS = Object.freeze({
  together: Object.freeze([0, 0]),
  one: Object.freeze([2800, 1.1]),
  reverse: Object.freeze([2800, -1.1]),
  wide: Object.freeze([4800, 0]),
});
const RAD = Math.PI / 180;
function clamp(value, lo, hi, fallback) {
  return Number.isFinite(value) ? Math.max(lo, Math.min(hi, value)) : fallback;
}
function look(cameraX, objectX, z, radius) {
  const dx = objectX - cameraX;
  return { bearing: Math.atan2(dx, z) / RAD, angularRadius: Math.asin(radius / Math.hypot(dx, z)) / RAD };
}
export function makeStereo(baseline, alignment) {
  const b = clamp(baseline, 0, 4800, PRESETS.one[0]);
  const a = clamp(alignment, -2.4, 2.4, PRESETS.one[1]);
  const { moonZ, moonR, parentZ, parentR } = GEOMETRY;
  const moonX = moonZ * Math.tan(a * RAD);
  const view = (x) => {
    const moon = look(x, moonX, moonZ, moonR), parent = look(x, 0, parentZ, parentR);
    const gap = Math.abs(moon.bearing - parent.bearing);
    const extent = moon.angularRadius + parent.angularRadius;
    return { moon, parent, gap, relation: gap >= extent ? 'clear' : gap <= parent.angularRadius - moon.angularRadius ? 'central' : 'edge' };
  };
  const A = view(-b / 2), B = view(b / 2);
  return { baseline: b, alignment: a, A, B,
    moonParallax: A.moon.bearing - B.moon.bearing,
    parentParallax: A.parent.bearing - B.parent.bearing };
}
