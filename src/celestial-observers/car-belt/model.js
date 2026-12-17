/** Eight fictional survey fields, not sightings or named minor planets.
 * d = depth in the exercise's kilometres. radius = apparent size at a fixed
 * vertical framing. roll & bend shape a projected cross-section of the belt.
 */
export const BELT = Object.freeze({ inner: 1380, outer: 1740, fragments: 460 });

export const FIELDS = [
  { name: '断脊', label: 'RIDGELINE', seed: 39, d: 72, radius: .298, roll: -.23, bend: .22, sun: [.25, .31], light: .15, tint: 0, squash: .73, spin: -.35 },
  { name: '镜门', label: 'TWIN GATES', seed: 57, d: 141, radius: .138, roll: .41, bend: -.83, sun: [.68, .22], light: -.13, tint: 1, squash: .94, spin: .41, flanks: true },
  { name: '月牙', label: 'CRESCENT', seed: 184, d: 46, radius: .346, roll: .09, bend: .08, sun: [.69, .38], light: -.59, tint: 2, squash: .96, spin: .45 },
  { name: '琥珀湾', label: 'AMBER BAY', seed: 230, d: 218, radius: .104, roll: -.46, bend: .97, sun: [.24, .65], light: .35, tint: 3, squash: .56, spin: -.89, planet: [.79, .23, .219] },
  { name: '刻痕', label: 'IMPACT', seed: 168, d: 40, radius: .43, roll: .52, bend: -.78, sun: [.20, .28], light: .67, tint: 1, squash: .91, spin: -.13, crater: true },
  { name: '远帆', label: 'DISTANT SAIL', seed: 112, d: 168, radius: .173, roll: -.76, bend: -.08, sun: [.76, .55], light: .42, tint: 0, squash: .46, spin: -1.27, planet: [.20, .42, .138] },
  { name: '霜桥', label: 'PALE BRIDGE', seed: 206, d: 93, radius: .252, roll: .29, bend: .43, sun: [.35, .25], light: .07, tint: 2, squash: .59, spin: .18, twin: true },
  { name: '回声', label: 'ECHO ARC', seed: 484, d: 280, radius: .092, roll: -.12, bend: -1.68, sun: [.57, .62], light: -.35, tint: 3, squash: .89, spin: .76, flanks: true },
];

// Illustrative radial transects in catalogue units. Not kilometres.
export function transect(index) {
  const step = (BELT.outer-BELT.inner)/FIELDS.length;
  return [BELT.inner+step*index, BELT.inner+step*(index+1)];
}

// Coplanar, equal focal lengths, parallel cameras. Only the marked centre is
// measured. The gap is a two-station disparity, NOT an annual parallax angle.
export function project(depth, baseline, focalPx, side) {
  if (![depth, baseline, focalPx].every(v => Number.isFinite(v) && v > 0)
      || !Number.isFinite(side) || Math.abs(side) > 1) {
    throw new RangeError('Positive depth, baseline, focus; normalized station in [-1,1]');
  }
  return -side * focalPx * baseline / (2 * depth);
}

export function triangulate(leftPx, rightPx, baseline, focalPx) {
  const gap = leftPx - rightPx;
  if (![gap, baseline, focalPx].every(v => Number.isFinite(v) && v > 0)) {
    throw new RangeError('Positive disparity, baseline and focus required');
  }
  return { gap, km: baseline * focalPx / gap, degrees: 360 / Math.PI * Math.atan(gap / (2 * focalPx)) };
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
