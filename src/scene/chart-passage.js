import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import { createFlypastArrayGeometry } from './flypast-array.js';
import { solidBatch } from './flypast-optics.js';

// Distances are in local hull units. Keep the two entries for a given star
// distinct: they can approach entirely different sides of the same landmark.
const belt = (tilt, thickness, mass, slope) => ({ tilt, thickness, mass, slope });
const wing = (variant, tilt, reach, sweep) => ({ variant, tilt, reach, sweep });
const stream = (tilt, bend, pulse, drift) => ({ tilt, bend, pulse, drift });
export const chartPassages = {
  sol: belt(.09, .9, 3.8, .14),
  'alpha-centauri': belt(-.45, 2.6, 2.4, -.42),
  'trappist-1': belt(.32, 1.6, 2.1, .56),
  vega: belt(-.28, .65, 5.3, -.38),
  carina: belt(.39, 3.6, 5.9, .51),
  'flight-carina-pillars': belt(-.37, 5, 6.7, -.64),
  'flight-arrakis-dune': belt(.19, 1.35, 6.2, .72),
  'flight-trappist-seven': belt(-.58, 1.2, 2.9, -.37),
  'dyson-horizon': wing('collector', -.48, 34, .42),
  'flight-dyson-horizon': wing('collector', .72, 40, -.68),
  'elysian-sanctum': wing('arc', 1.27, 31, -.44),
  'flight-imperial-core': wing('arc', .12, 41, .62),
  'flight-ancient-gate': wing('arc', -.81, 27, .83),
  sirius: stream(.71, .16, .42, 1.2),
  gargantua: stream(.19, .38, .16, 1.6),
  'flight-gargantua-bh': stream(-.24, -.56, .18, -1.8),
  'vela-pulsar': stream(1.20, .24, 1.8, 1.4),
  'flight-vela-pulsar': stream(-1.02, -.33, 1.38, -1.6),
  'cygnus-binary': stream(.34, -.62, .45, -1.18),
  'flight-cygnus-binary': stream(-.34, .72, .63, 1.32),
  'crab-nebula': stream(-.68, .94, .74, .56),
  'flight-betelgeuse-supergiant': stream(-.14, 1.12, .32, .43),
  'flight-kepler-oceanica': stream(1.35, .68, .24, .3),
};

export function createPassageWing(profile, sun) {
  return solidBatch(false, 10, sun, createFlypastArrayGeometry(profile.variant));
}

// The second span stays farther out and moves slowly across the window
// while the first goes overhead. Neither inherits a later turn of the ship.
export function addPassageWings(field, items, at, cross, lift, sign) {
  const { reach, sweep, variant } = field.passage;
  const basis = new Matrix4().makeBasis(cross, lift, field.axis.clone().negate());
  for (let i=0; i<2; i++) {
    const side = i === 0 ? sign : -sign;
    const p = at(side*(i ? 15 : 6), side*(i ? 32 : 12.5), i ? 32 : 4);
    const orientation = new Quaternion().setFromRotationMatrix(basis
      .clone().multiply(new Matrix4().makeRotationY(sweep*side))
      .multiply(new Matrix4().makeRotationX(variant === 'arc' ? .42 : -.55)));
    items.push({batch:field.wings, p, orientation, size:reach*(i ? 1.52 : .94),
      v:cross.clone().multiplyScalar(side*.48), tint:new Color(i ? 0x94a4bd : 0xffffff)});
  }
}

// Give the smallest chips, the shoulder of the belt and the large, slow
// outcrops different depths. Keep a navigable gap along the original axis.
export function addBeltRidge(field, items, at, sign) {
  const {mass, thickness, slope} = field.passage;
  for (let i=0; i<14; i++) {
    const u = i / 13;
    const size = i === 13 ? mass : .16 + (.25+u*u)*field.random()*.87;
    const offset = sign*(4.9+u*(mass+8)+size);
    const p = at(offset, field.jitter(thickness)*.62 + sign*(1.6+u*1.2),
      offset*slope + 13*u + field.jitter(2.4));
    items.push({batch:field.rocks, p, size, v:new Vector3(),
      tint:field.cold.clone().lerp(field.hot, .15+.42*u),
      spin:field.jitter(.44)/Math.max(size,.7), phase:field.jitter(Math.PI)});
  }
}
