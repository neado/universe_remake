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
const ease = MathUtils.smootherstep;
const mix = MathUtils.lerp;
const upAxis = new Vector3(0, 1, 0);
const negativeFace = new Vector3(0, -140, 0);
// Ring-local framing point between the real bridge-0 (theta=0, y=-36)
// and the inlet on the inner wall. It is ahead of the ship in this beat;
// the camera will never have to whip backward across the ship to see it.
const innerShore = new Vector3(1389.3, -33, -10);
const verticalShore = new Vector3(1389.3, -33, -2);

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
  const slide = new Vector3(), side = new Vector3(), target = new Vector3();
  const inward = new Vector3(), sight = new Vector3(), landmark = new Vector3();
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
      const narrow = 1 - smooth(aspect, .50, 1.22);
      const close = smooth(t, 19.8, ARRIVAL_SECONDS);
      // Stay alongside the original pearl hull, ease out to show the
      // megastructure, then settle into the ordinary chase by shield entry.
      // These offsets move the camera only, never the ship, speed or berth.
      // Portrait spends its horizontal margin differently: a broader rim
      // reveal and a narrower lateral move toward the actual bridge.
      const room = smooth(aspect, .63, 1.34);
      const portrait = 1 - room;
      const flank = room * (1 - ease(t, 2.0, 10.6));
      const rim = room * ease(t, 2.6, 7.25) * (1 - ease(t, 8.8, 13.7));
      const shore = room * ease(t, 15.5, 19.2) * (1 - ease(t, 22.1, 24.2));
      const tallReveal = portrait * ease(t, 1.65, 5.4) * (1 - ease(t, 5.8, 9.3));
      const tallShore = portrait * ease(t, 16.05, 19.1) * (1 - ease(t, 23.95, 26.4));
      const back = mix(24, 12, close) - 8.6 * flank - 1.4 * tallShore;
      const above = mix(4.2, 2.5, close) + .35 * flank + 6.0 * shore + 3.4 * tallShore;
      const across = mix(3.8, 2.0, narrow)
        - mix(13.8, 7.3, narrow) * flank + mix(1.8, .5, narrow) * shore - 3.4 * tallShore;
      pose.eye.copy(pose.point).addScaledVector(pose.fwd, -back)
        .addScaledVector(pose.up, above).addScaledVector(side, across);
      // Scale progression: whole rim, then a real coastline/bridge, then
      // the original confirmation view. Blend directions rather than the
      // unequal distances to the geographical targets.
      target.copy(berth).multiplyScalar(mix(.16, 1, smooth(t, 3.5, 16.5)))
        .addScaledVector(pose.fwd, mix(0, 19, smooth(t, 20, 28)))
        .sub(pose.eye).normalize();
      landmark.subVectors(negativeFace, pose.eye).normalize();
      target.lerp(landmark, .66 * flank + .18 * rim + .61 * rim * (1 - flank)).normalize();
      target.lerp(landmark, .53 * tallReveal).normalize();
      landmark.subVectors(innerShore, pose.eye).normalize();
      target.lerp(landmark, .71 * shore).normalize();
      landmark.subVectors(verticalShore, pose.eye).normalize();
      target.lerp(landmark, .77 * tallShore).normalize();
      pose.distance = pose.point.distanceTo(berth);
      pose.fov = mix(53 + 20 * narrow, 49 + 14 * narrow, smooth(t, 6, 14))
        + 12 * smooth(t, 15, 24) - 8 * close
        + 22 * rim + 3 * flank - 6 * shore + 10 * tallReveal + 3.4 * tallShore;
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
