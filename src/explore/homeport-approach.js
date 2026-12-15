import { MathUtils, Vector3 } from 'three';

export const HOMEPORT_SYSTEM = 'imperial-core';
export const HOMEPORT_BERTH = Object.freeze([1383.5, -21.05, 0]);
export const ARRIVAL_SECONDS = 31;

const knots = [
  [0,    2830, -3950, -2360, 0],
  [4,    2140, -2460, -1730, 500],
  [8,    1610, -1230,  -980, 390],
  [12,   1120,  -345,  -510, 150],
  [15,   1110,  -140,  -370, 95],
  [18,   1215,   -78,  -220, 62],
  [21.3, 1330,   -36,  -105, 34],
  [24.2, 1378, -21.05,  -57, 13],
  [27.5, 1384, -21.05,  -18, 6],
  [ARRIVAL_SECONDS, ...HOMEPORT_BERTH, 0],
];
const waypoints = knots.map(([, x, y, z]) => new Vector3(x, y, z));
const berth = waypoints.at(-1);
const tangents = waypoints.map((p, i) => waypoints[Math.min(waypoints.length - 1, i + 1)]
  .clone().sub(waypoints[Math.max(0, i - 1)]).normalize());
const smooth = MathUtils.smoothstep;
const mix = MathUtils.lerp;
const upAxis = new Vector3(0, 1, 0);

export function arrivalStage(t) {
  if (t < 9) return 0;
  if (t < 15) return 1;
  if (t < 24.2) return 2;
  return t < ARRIVAL_SECONDS ? 3 : 4;
}

export function createHomeportApproach() {
  // Frame data is scratch space. No allocation or object creation as we fly.
  const pose = {
    point: new Vector3(), velocity: new Vector3(), fwd: new Vector3(),
    eye: new Vector3(), aim: new Vector3(), up: new Vector3(), fov: 50,
  };
  const slide = new Vector3(), side = new Vector3(), target = new Vector3(), inward = new Vector3(), sight = new Vector3();
  return {
    sample(seconds, aspect) {
      const t = MathUtils.clamp(seconds, 0, ARRIVAL_SECONDS);
      let i = 0;
      while (i < knots.length - 2 && t > knots[i + 1][0]) i++;
      const dt = knots[i + 1][0] - knots[i][0];
      const u = (t - knots[i][0]) / dt;
      const u2 = u * u, u3 = u2 * u;
      const p = waypoints[i], q = waypoints[i + 1];
      const m = tangents[i], n = tangents[i + 1];
      const a = knots[i][4], b = knots[i + 1][4];
      // Cubic Hermite: the same world-space derivative on both sides of
      // every knot. Endpoint slopes are zero, not a last-frame snap.
      pose.point.copy(p).multiplyScalar(2 * u3 - 3 * u2 + 1)
        .addScaledVector(q, -2 * u3 + 3 * u2)
        .addScaledVector(m, (u3 - 2 * u2 + u) * dt * a)
        .addScaledVector(n, (u3 - u2) * dt * b);
      slide.subVectors(q, p);
      pose.velocity.copy(slide).multiplyScalar((6 * u - 6 * u2) / dt)
        .addScaledVector(m, (3 * u2 - 4 * u + 1) * a)
        .addScaledVector(n, (3 * u2 - 2 * u) * b);
      if (pose.velocity.lengthSq() > 1e-8) pose.fwd.copy(pose.velocity).normalize();
      else {
        // Limiting tangent at zero speed: at rest we keep the direction
        // implied by the curve rather than snapping to the segment chord.
        pose.fwd.copy(slide).multiplyScalar(6 / dt);
        if (u > .5) pose.fwd.addScaledVector(m, -2 * a).addScaledVector(n, -4 * b);
        else pose.fwd.addScaledVector(m, -4 * a).addScaledVector(n, -2 * b);
        pose.fwd.normalize();
      }

      // The ring's axis is up while distant. The actual inland horizon
      // becomes up during entry, preserving the city side of the view.
      inward.set(-pose.point.x, 0, -pose.point.z).normalize();
      const horizon = smooth(t, 10, 20);
      pose.up.copy(upAxis).lerp(inward, horizon).normalize();
      side.crossVectors(pose.fwd, pose.up).normalize();
      const wide = 1 - smooth(aspect, .50, 1.22);
      const close = smooth(t, 19.8, ARRIVAL_SECONDS);
      pose.eye.copy(pose.point).addScaledVector(pose.fwd, -mix(24, 12, close))
        .addScaledVector(pose.up, mix(4.2, 2.5, close))
        .addScaledVector(side, mix(3.8, 2.0, wide));
      // Look at the macroform, then the district, finally down through the
      // real terminal approach. Don't look back over the ship at the berth.
      target.copy(berth).multiplyScalar(mix(.16, 1, smooth(t, 3.5, 16.5)))
        .addScaledVector(pose.fwd, mix(0, 19, smooth(t, 20, 28)));
      target.sub(pose.eye).normalize();
      pose.distance = pose.point.distanceTo(berth);
      pose.fov = mix(53 + 20 * wide, 49 + 14 * wide, smooth(t, 6, 14))
        + 12 * smooth(t, 15, 24) - 8 * close;
      // Reframe for narrow displays while keeping the same ship track.
      // Projecting this angular budget into the narrower image dimension
      // bounds the ship centre during the tight inward turn.
      sight.subVectors(pose.point, pose.eye).normalize();
      const maxAngle = Math.atan(.61 * Math.tan(pose.fov * Math.PI / 360) * Math.min(1, aspect));
      const angle = sight.angleTo(target);
      if (angle > maxAngle) {
        const inv = 1 / Math.sin(angle);
        target.multiplyScalar(Math.sin(maxAngle) * inv)
          .addScaledVector(sight, Math.sin(angle - maxAngle) * inv);
      }
      pose.aim.copy(pose.eye).addScaledVector(target, 80);
      return pose;
    },
  };
}
