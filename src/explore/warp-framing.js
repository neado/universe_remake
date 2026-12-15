import { MathUtils, Spherical, Vector3 } from 'three';

// Keep cruise and braking on the same position and velocity curve. The ring
// interior has limited clearance, so it only uses the short, linear approach.
export const STREAK_SECONDS = 2.35;
export const BRAKE_EXPONENT = 2.6;
export const OPEN_APPROACH = { start: 0.52, slide: 128, brakeSeconds: 1.8, extra: 3420 };
export const RING_APPROACH = { start: 0.92, slide: 28, brakeSeconds: 1.42, extra: 0 };

export function approachDistance(path, progress) {
  const seconds = (1 - progress) * STREAK_SECONDS;
  const speed = path.slide * BRAKE_EXPONENT / path.brakeSeconds;
  const remaining = (1 - progress) / (1 - path.start);
  return path.slide + speed * seconds + path.extra * remaining ** 3;
}

// A shot is defined by the apparent size of the destination, not its world diameter.
// The singularity is a billboard, the binary and the collector include extended structures.
export function arrivalDistance(system) {
  if (system.isBlackHole) return 322;
  if (system.isBinaryAccretion) return 550;
  if (system.isPulsarSystem) return 450;
  if (system.id === 'dyson-horizon') return 670;
  return (system.starRadius || 180) * (system.starMode === 'redSupergiant' ? 2.65 : 2.95);
}

// All poses are evaluated in the moving ship frame. The camera never has to
// chase a 128-unit displacement through a second, frame-rate-dependent filter.
export class WarpFraming {
  eye = new Vector3();
  look = new Vector3();
  back = new Vector3();
  right = new Vector3();
  up = new Vector3();
  pivot = new Vector3();
  aimOffset = new Vector3();
  from = new Spherical();
  to = new Spherical();
  orbit = new Spherical();

  begin(camera, ship) {
    // Match the starting view in camera coordinates. A world-space chord can
    // pass through the ship when the player starts on the other side of a planet.
    this.back.set(0, 0, 1).applyQuaternion(camera.quaternion);
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const offset = this.eye.copy(camera.position).sub(ship);
    this.launchDepth = Math.max(1, offset.dot(this.back));
    this.launchFov = camera.fov;
    const halfHeight = this.launchDepth * Math.tan(MathUtils.degToRad(this.launchFov / 2));
    this.launchSide = MathUtils.clamp(offset.dot(this.right) / (halfHeight * Math.min(camera.aspect, 1.65)), -0.85, 0.85);
    this.launchLift = MathUtils.clamp(offset.dot(this.up) / halfHeight, -0.85, 0.85);
    this.launchYaw = Math.atan2(this.back.x, this.back.z);
    this.launchPitch = -Math.asin(MathUtils.clamp(this.back.y, -1, 1));
  }

  track(ship, yaw, pitch, aspect, fov, distance, side, lift, pan) {
    const a = yaw + pan;
    const cp = Math.cos(pitch);
    this.back.set(Math.sin(a) * cp, -Math.sin(pitch), Math.cos(a) * cp);
    this.right.set(Math.cos(a), 0, -Math.sin(a));
    this.up.crossVectors(this.back, this.right);
    const halfHeight = distance * Math.tan(MathUtils.degToRad(fov / 2));
    this.eye.copy(ship).addScaledVector(this.back, distance)
      .addScaledVector(this.right, halfHeight * side * Math.min(aspect, 1.65))
      .addScaledVector(this.up, halfHeight * lift);
    this.look.copy(this.eye).addScaledVector(this.back, -100);
  }

  departure(ship, yaw, aspect, charge, streak) {
    const rush = Math.sin(streak * Math.PI);
    const approach = MathUtils.smoothstep(streak, 0.64, 1);
    const fov = MathUtils.lerp(this.launchFov, 56, charge * charge)
      + 18 * rush + 12 * approach;
    const t = 1 - (1 - charge) ** 3;
    const turn = yaw - this.launchYaw;
    const angle = this.launchYaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * t;
    const depth = this.launchDepth * (19 / this.launchDepth) ** t;
    this.track(ship, angle, this.launchPitch * (1 - t), aspect, fov, depth + rush * 4,
      MathUtils.lerp(this.launchSide, 0.18, t), MathUtils.lerp(this.launchLift, 0.27, t),
      0.08 * approach * Math.min(1, aspect));
    return fov;
  }

  arrival(ship, yaw, pitch, aspect, progress, interior) {
    const brake = MathUtils.smoothstep(progress, 0, 0.78);
    const settle = MathUtils.smoothstep(progress, 0.68, 1);
    const fov = interior ? 68 : 68 - 26 * brake + 2 * settle;
    const pan = interior ? 0 : (0.08 + 0.082 * brake) * Math.min(1, aspect);
    this.track(ship, yaw, pitch, aspect, fov, interior ? 14.5 : 19 + 4 * brake - 2 * settle,
      0.18 + 0.17 * brake, 0.27 + 0.13 * brake, pan);
    return fov;
  }

  beginReveal(camera, look, anchor, center, preset) {
    // The same camera can be 75 units from the planet and 1200 from its star.
    // Orbit the near body first, then pan to the star as the system comes into view.
    this.pivot.copy(anchor);
    this.from.setFromVector3(this.eye.copy(camera.position).sub(anchor));
    this.aimOffset.copy(look).sub(camera.position).setLength(this.from.radius).add(this.eye);
    this.eye.setFromSphericalCoords(preset.toDist, Math.PI / 2 - preset.toPitch, preset.toYaw);
    this.to.setFromVector3(this.eye.add(center).sub(anchor));
    const turn = this.to.theta - this.from.theta;
    this.to.theta = this.from.theta + Math.atan2(Math.sin(turn), Math.cos(turn));
  }

  reveal(progress, anchor, center) {
    const t = MathUtils.smoothstep(progress, 0, 1);
    const pan = MathUtils.smoothstep(progress, 0.56, 1);
    const radius = this.from.radius * (this.to.radius / this.from.radius) ** t;
    this.orbit.set(radius, MathUtils.lerp(this.from.phi, this.to.phi, t),
      MathUtils.lerp(this.from.theta, this.to.theta, t));
    this.look.lerpVectors(anchor, this.pivot, pan);
    this.eye.setFromSpherical(this.orbit).add(this.look);
    this.look.lerp(center, pan).addScaledVector(this.aimOffset, 1 - MathUtils.smoothstep(progress, 0.08, 0.76));
    this.orbit.setFromVector3(this.back.copy(this.eye).sub(center));
  }
}
