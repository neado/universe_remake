// One coherent discovery-era parameter set, not a current archive composite.
// Borucki et al. (2012), table 1 and §§5/7; Claret & Bloemen (2011) coefficients.
export const KEPLER_22_DISCOVERY = Object.freeze({
  ratio: 0.0222, impact: 0.768, durationH: 7.415,
  limb: Object.freeze([0.4599, 0.1219, 0.4468, -0.2800]),
});

// Specific intensity in the Kepler band relative to the center of the disk.
// r is projected distance from the center, in stellar radii.
export function keplerIntensity(r) {
  const q = Math.sqrt(Math.sqrt(Math.max(0, 1 - r * r)));
  const [a, b, c, d] = KEPLER_22_DISCOVERY.limb;
  return 1 - (a + b + c + d) + q * (a + q * (b + q * (c + q * d)));
}

export function keplerHostSample(r, darkened = true) {
  const projectedRadius = Math.max(0, Math.min(1, r));
  const { impact, ratio } = KEPLER_22_DISCOVERY;
  // The center of b can trace this annulus on either side of mid-transit.
  // For a finite disk b can cover some inner radii even when its center can't.
  const sampled = projectedRadius >= impact;
  return {
    projectedRadius, mu: Math.sqrt(1 - projectedRadius ** 2),
    intensity: darkened ? keplerIntensity(projectedRadius) : 1,
    chordX: sampled ? Math.sqrt(projectedRadius ** 2 - impact ** 2) : null,
    canOccult: projectedRadius >= impact - ratio,
  };
}
