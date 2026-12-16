// Rest wavelengths in vacuum: NIST C II and the weak blend described in the
// IRIS line-formation paper (Rathore & Carlsson 2015), not Vela-b data.
// Areas and the 5 km/s one-sigma intrinsic width are illustrative assumptions.
export const CII = Object.freeze([
  Object.freeze({ nm: 133.45323, area: .72, color: '#8adcf9' }),
  Object.freeze({ nm: 133.56625, area: .12, color: '#a193ff' }),
  Object.freeze({ nm: 133.57077, area: 1, color: '#e4a5fc' }),
]);
export const SPEED_OF_LIGHT_KM_S = 299792.458;
export const RANGE = Object.freeze({ min: 133.24, max: 133.79 });
export const RESOLUTIONS = Object.freeze([850, 1300, 2000, 3200, 5000, 8000, 13000, 17000]);
export const INTRINSIC_KM_S = 5;
const gaussianFwhm = Math.sqrt(8 * Math.log(2));
const gaussianArea = Math.sqrt(2 * Math.PI);
export const CONTINUUM = .035;  // arbitrary flat toy continuum, not photon counts

function bound(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
export function emissionParameters(radialVelocity = 0, resolution = 5000) {
  const v = bound(radialVelocity, -140, 140, 0);
  const r = bound(resolution, RESOLUTIONS[0], RESOLUTIONS.at(-1), 5000);
  const beta = v / SPEED_OF_LIGHT_KM_S;
  const shiftFactor = Math.sqrt((1 + beta) / (1 - beta));
  const lines = CII.map(line => {
    const center = line.nm * shiftFactor;
    const intrinsic = center * INTRINSIC_KM_S / SPEED_OF_LIGHT_KM_S;
    // Toy Gaussian line-spread function at each shifted wavelength.
    const instrumentFwhm = center / r;
    const sigma = Math.hypot(intrinsic, instrumentFwhm / gaussianFwhm);
    return { ...line, center, instrumentFwhm, sigma };
  });
  return { lines, velocity: v, resolution: r, separation: lines[2].center - lines[0].center };
}

export function spectrumAt(nm, model, enabled = true) {
  if (!enabled) return CONTINUUM;
  return model.lines.reduce((value, line) => {
    const z = (nm - line.center) / line.sigma;
    return value + .01 * line.area * Math.exp(-.5 * z ** 2) / (line.sigma * gaussianArea);
  }, CONTINUUM);
}

export function peakCount(model, enabled = true) {
  // Distinct local maxima of the noiseless toy spectrum, not a detection test.
  if (!enabled) return 0;
  const n = 740, delta = (RANGE.max - RANGE.min) / n;
  let previous = spectrumAt(RANGE.min, model), rising = false, peaks = 0;
  for (let i = 1; i <= n; i++) {
    const value = spectrumAt(RANGE.min + i * delta, model);
    if (value < previous && rising && previous > CONTINUUM + .012) peaks++;
    rising = value > previous;
    previous = value;
  }
  return peaks;
}
