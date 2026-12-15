import * as THREE from 'three';
import { skiffSweep } from './elysanthem-skiff.js';

const SECTIONS = 18;
const SIDES = 10;
const { lerp } = THREE.MathUtils;

export function seam(points, radius) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), SECTIONS, radius, 5, false);
}

// Two cubic rails define the changing chord. The foil bulges along the frame's
// outward vector, borrowing the closed elliptical sections of the landing skiff.
function fairing(upper, lower, sample, crown, side) {
  const curves = [upper, lower].map(rail => new THREE.CubicBezierCurve(...rail.map(point => new THREE.Vector2(...point))));
  const frame = t => {
    const [upperRail, lowerRail] = curves.map(curve => curve.getPoint(t));
    const a = sample(upperRail), b = sample(lowerRail);
    return { upperRail, lowerRail, a: a.point, b: b.point, normal: a.normal.add(b.normal).normalize() };
  };
  const middle = frame(.50);
  const next = frame(.51);
  const tangent = next.a.clone().add(next.b).sub(middle.a).sub(middle.b);
  const across = middle.a.clone().sub(middle.b);
  const winding = side * Math.sign(middle.normal.clone().cross(tangent).dot(across));
  const frames = Array.from({ length: SECTIONS + 1 }, (_, i) => frame(i / SECTIONS));
  const point = (section, angle) => {
    const t = section / SECTIONS;
    const { upperRail, lowerRail } = frames[section];
    const thickness = crown * (.11 + .89 * Math.sin(t * Math.PI) ** .72);
    const bulge = Math.sin(angle);
    const across = .5 + .5 * Math.cos(angle);
    // A straight chord between shell samples would cut through the shell.
    const surface = sample(lowerRail.clone().lerp(upperRail, across));
    const position = surface.point.addScaledVector(surface.normal, thickness * bulge * (bulge > 0 ? 1 : .48));
    position.x *= side;
    return position;
  };
  const geometry = skiffSweep(SECTIONS, SIDES, (t, angle) => point(Math.round(t * SECTIONS), angle * winding));
  const uv = [];
  for (let i = 0; i <= SECTIONS; i++) for (let j = 0; j < SIDES; j++) uv.push(i / SECTIONS, j / SIDES);
  uv.push(0, .5, 1, .5);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));

  return {
    geometry,
    edge(radius, angle = Math.PI - .31, start = 1, end = SECTIONS - 1) {
      return seam(frames.slice(start, end + 1).map((_, i) => point(start + i, angle)), radius);
    },
  };
}

// Map the rails' y and angle to an existing armor profile so the separate
// plating stays flush from front, side and rear without sharing animation state.
export function wrapFairing(profile, upper, lower, exponent, lift, crown, side) {
  const sample = ({ x: y, y: angle }) => {
    const next = profile.findIndex(([height]) => height >= y);
    const i = Math.max(1, next < 0 ? profile.length - 1 : next);
    const [low, w0, d0, z0, x0 = 0] = profile[i - 1];
    const [high, w1, d1, z1, x1 = 0] = profile[i];
    const t = THREE.MathUtils.clamp((y - low) / (high - low), 0, 1);
    const sin = Math.sin(angle), cos = Math.cos(angle);
    return {
      point: new THREE.Vector3(lerp(x0, x1, t) + (lerp(w0, w1, t) + lift) * Math.sign(sin) * Math.abs(sin) ** exponent,
        y, lerp(z0, z1, t) - (lerp(d0, d1, t) + lift) * Math.sign(cos) * Math.abs(cos) ** exponent),
      normal: new THREE.Vector3(sin, 0, -cos),
    };
  };
  return fairing(upper, lower, sample, crown, side);
}
