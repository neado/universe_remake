import { AU_KM, SOLAR_BODIES } from '../world-data.js';

// The eight-planet reference, their indices and generated systems stay intact.
// Append a separate observational target to the native atlas only. JPL SBDB
// solution 48 (TDB JD 2461200.5); rounded, educational, not a live ephemeris.
export const CERES = Object.freeze({
  id: 'ceres', name: 'Ceres', zh: '谷神星', kind: 'dwarf-planet', material: 'rocky',
  color: 0x686664, radius: .52, realRadiusKm: 470, orbit: 85,
  semiMajorAxisKm: Math.round(2.77 * AU_KM), period: 4.6, obliquityDeg: 4,
  orbitElements: Object.freeze({eccentricity: .0797, inclination: 10.6, node: 80.2, periapsis: 73.3}),
  moons: Object.freeze([]), landable: false,
});
export const SOLAR_CHART_BODIES = Object.freeze([...SOLAR_BODIES, CERES]);
export function ceresPhase(now = Date.now()) {
  const days = now / 86400000 + 2440587.5 - 2461200.5;
  const deg = 274 + 360 * days / 1680;
  return ((deg % 360 + 360) % 360) * Math.PI / 180;
}

export function isAtlasCeres(target, state = {}) {
  const body = target?.body ?? target;
  if (body !== CERES || (target.id != null && target.id !== CERES.id)
      || target.isStar || target.isMoon || target.parentId != null
      || (target.isMoon == null && state.selectedMoon)
      || target.procedural || state.procedural || state.scaleId === 7
      || state.systemSpec?.procedural || state.systemSpec?.isSol === false
      || [target.systemId, state.selectedSystemId, state.systemSpec?.id]
        .some(id => id != null && id !== 'sol')) return false;
  const planets = state.systemSpec?.planets;
  return planets == null || (Array.isArray(planets) && planets.find(p => p?.id === 'ceres') === CERES);
}
