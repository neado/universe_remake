// Formal Solar System Saturn only; shared by disk, cloud-top shadow and LOD particles.
// Radial geography is based on NASA/JPL rings data, while optical depths and color
// are authored approximations, not measurements or a recreation of a Cassini exposure.
export const SATURN_EQUATORIAL_RADIUS_KM = 60268;
export const SATURN_RING_INNER_RATIO = 66900 / SATURN_EQUATORIAL_RADIUS_KM;
export const SATURN_RING_OUTER_RATIO = 140470 / SATURN_EQUATORIAL_RADIUS_KM;

export const SATURN_MAIN_BANDS_KM = Object.freeze([
  // name, inner/outer radius, normal optical depth, edge feather in km
  ['D', 66900, 74510, .014, 180],
  ['C', 74510, 92000, .17, 160],
  ['B', 92000, 117580, 1.42, 125],
  ['Cassini', 117580, 122170, .028, 115],
  ['A', 122170, 136780, .57, 110],
  // The thin F core and visible strand envelope are deliberately widened at playable scale.
  ['F', 140095, 140320, .28, 45],
].map(Object.freeze));

export const SATURN_MAIN_GAPS_KM = Object.freeze([
  ['Encke', 133410, 325, .98],
  ['Keeler', 136487, 42, .94],
].map(Object.freeze));

export function isMainSaturn(body) {
  return body?.id === 'saturn' && !body.procedural && (!body.systemId || body.systemId === 'sol');
}

const ease = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
// Same edge kernel on both sides keeps the integrated radial weight equal to
// the feature width even as the two ramps overlap. All arguments use one unit.
export function saturnBandCoverage(r, lo, hi, w) {
  return Math.max(0, ease(lo - w, lo + w, r) - ease(hi - w, hi + w, r));
}
const gap = (mid, width, x) => saturnBandCoverage(x, mid - width / 2, mid + width / 2, width * .15);

export function saturnOpticalDepth(radiusInSaturnRadii) {
  const km = radiusInSaturnRadii * SATURN_EQUATORIAL_RADIUS_KM;
  const values = SATURN_MAIN_BANDS_KM.map(([, lo, hi, depth, w]) => saturnBandCoverage(km, lo, hi, w) * depth);
  for (const [, mid, width, strength] of SATURN_MAIN_GAPS_KM) values[4] *= 1 - gap(mid, width, km) * strength;
  return values.reduce((sum, value) => sum + value, 0);
}

export function sampleMainSaturnRingRadius(rand, planetRadius) {
  for (let i = 0; i < 28; i += 1) {
    const rho = SATURN_RING_INNER_RATIO + (SATURN_RING_OUTER_RATIO - SATURN_RING_INNER_RATIO) * rand();
    const tau = saturnOpticalDepth(rho);
    if (tau >= .08 && rand() < Math.min(.99, tau * .63)) return rho * planetRadius;
  }
  return (105000 / SATURN_EQUATORIAL_RADIUS_KM) * planetRadius;
}

const dec = km => (km / SATURN_EQUATORIAL_RADIUS_KM).toFixed(8);
const aperture = (lo, hi, w) => `saturnBand(r,${dec(lo)},${dec(hi)},max(${dec(w)},filterWidth))`;
const parts = SATURN_MAIN_BANDS_KM.map(([, lo, hi, tau, w]) => `${tau.toFixed(6)}*${aperture(lo, hi, w)}`);
const gaps = SATURN_MAIN_GAPS_KM.map(([, mid, width, k]) =>
  `(1.0-${k.toFixed(6)}*${aperture(mid-width/2,mid+width/2,width*.15)})`).join('*');

// The spotlight has its own art-directed radii, but needs the same filter as
// the formal disk and shadow. Never attenuate a narrow feature a second time.
export const saturnBandGLSL = /* glsl */ `
  float saturnBand(float r, float lo, float hi, float w) {
    return max(0.0, smoothstep(lo-w,lo+w,r) - smoothstep(hi-w,hi+w,r));
  }
`;

export const saturnMainRingsGLSL = /* glsl */ `
  ${saturnBandGLSL}
  float saturnOpticalDepth(float r, float filterWidth) {
    return ${parts[0]}+${parts[1]}+${parts[2]}+${parts[3]}+${parts[4]}*${gaps}+${parts[5]};
  }
`;
