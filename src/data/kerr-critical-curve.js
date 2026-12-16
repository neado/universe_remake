// Gralla & Lupsasca, Phys. Rev. D 101, 044031 (2020), Eqs. 39–41 & 55–67.
// A distant stationary observer. M=1, all outputs in r_g=GM/c².
// These are capture boundaries, not a radiative transfer or brightness model.
export const SCHWARZSCHILD_SCREEN_RADIUS = Math.sqrt(27);
export const KERR_SPIN_LIMIT = 0.99;
const SEGMENTS = 128;

function root(fn, lower, upper) {
  let lo = lower, hi = upper;
  const sign = fn(lo) >= 0;
  for (let k = 0; k < 52; k++) {
    const mid = (lo + hi) / 2;
    if ((fn(mid) >= 0) === sign) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function circle(radius) {
  return Array.from({ length: 2 * SEGMENTS }, (_, i) => {
    const p = Math.PI * i / SEGMENTS;
    return [radius * Math.cos(p), radius * Math.sin(p)];
  });
}

export function kerrCriticalCurve(spin, inclinationDeg) {
  // Avoid the extremal NHEK limit; the display spans a*=0..0.99.
  if (!Number.isFinite(spin) || !Number.isFinite(inclinationDeg) ||
      spin < 0 || spin > KERR_SPIN_LIMIT || inclinationDeg < 0 || inclinationDeg > 90) {
    throw new RangeError('Expected 0 ≤ spin ≤ 0.99 and 0° ≤ inclination ≤ 90°');
  }
  const a = spin, a2 = a * a;
  const outerHorizon = 1 + Math.sqrt(1 - a2);
  if (a < 1e-6) {
    // Schwarzschild branch, including negligible machine-scale spins.
    const b = SCHWARZSCHILD_SCREEN_RADIUS;
    return { curve: circle(b), width: 2 * b, height: 2 * b, displacement: 0, outerHorizon };
  }
  const photonMin = 2 + 2 * Math.cos((2 / 3) * Math.acos(-a));
  const photonMax = 2 + 2 * Math.cos((2 / 3) * Math.acos(a));
  // Constants of motion divided by energy (lambda) or energy squared (eta).
  const lambda = r => -(r * r * (r - 3) + a2 * (r + 1)) / (a * (r - 1));
  const eta = r => r ** 3 * (4 * a2 - r * (r - 3) ** 2) / (a2 * (r - 1) ** 2);
  const polarR = root(lambda, photonMin, photonMax);
  if (inclinationDeg < 1e-4 || a * Math.sin(inclinationDeg * Math.PI / 180) < 1e-7) {
    // On the spin axis only the L_z=0 spherical photon orbit is seen.
    const b = Math.sqrt(eta(polarR) + a2);
    return { curve: circle(b), width: 2 * b, height: 2 * b, displacement: 0, outerHorizon };
  }

  const theta = inclinationDeg * Math.PI / 180;
  const sin = Math.sin(theta), cos = Math.cos(theta), cot2 = (cos / sin) ** 2;
  const alpha = r => -lambda(r) / sin;
  const beta2 = r => eta(r) + a2 * cos ** 2 - lambda(r) ** 2 * cot2;
  const r0 = inclinationDeg === 90 ? photonMin : root(beta2, photonMin, polarR);
  const r1 = inclinationDeg === 90 ? photonMax : root(beta2, polarR, photonMax);
  const xmin = alpha(r0), xmax = alpha(r1);
  // Sample densely near the horizontal extrema where beta grows as sqrt(r-r0).
  const half = Array.from({ length: SEGMENTS + 1 }, (_, k) => {
    if (k === 0) return [xmin, 0];
    if (k === SEGMENTS) return [xmax, 0];
    const t = 0.5 - 0.5 * Math.cos(Math.PI * k / SEGMENTS);
    const r = r0 + (r1 - r0) * t;
    return [alpha(r), Math.sqrt(Math.max(0, beta2(r)))];
  });
  let lo = r0, hi = r1;
  for (let i = 0; i < 36; i++) {
    const l = lo + (hi - lo) / 3, h = hi - (hi - lo) / 3;
    if (beta2(l) < beta2(h)) lo = l;
    else hi = h;
  }
  const upper = Math.sqrt(Math.max(0, beta2((lo + hi) / 2)));
  // The sign of displacement is a convention for the left-right axis, not sky orientation.
  return {
    curve: half.concat(half.slice(1, -1).reverse().map(([x, y]) => [x, -y])),
    height: 2 * upper, width: xmax - xmin, displacement: (xmax + xmin) / 2,
    outerHorizon, // Boyer–Lindquist coordinate, not a projected circular silhouette
  };
}
