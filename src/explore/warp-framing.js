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

  // Match the view at ignition, then swing around the moving ship. Interpolating
  // eye positions directly can take the camera through the hull on a U-turn.
  local(ship, aspect, t, eye, look, fov) {
    const turn = MathUtils.smoothstep(t, 0, 1);
    const back = this.back.subVectors(eye,look).normalize();
    const delta = Math.atan2(back.x,back.z) - this.launchYaw;
    const yaw = this.launchYaw + Math.atan2(Math.sin(delta),Math.cos(delta)) * turn;
    const pitch = MathUtils.lerp(this.launchPitch,-Math.asin(MathUtils.clamp(back.y,-1,1)),turn);
    const right = this.right.set(back.z,0,-back.x).normalize();
    const up = this.up.crossVectors(back,right);
    const offset = this.eye.subVectors(eye,ship);
    const endDepth = Math.max(1,offset.dot(back));
    const h = endDepth * Math.tan(MathUtils.degToRad(fov / 2));
    const depth = this.launchDepth * (endDepth / this.launchDepth) ** turn;
    const lens = MathUtils.lerp(this.launchFov,fov,turn);
    this.track(ship,yaw,pitch,aspect,lens,depth,
      MathUtils.lerp(this.launchSide,offset.dot(right)/(h*Math.min(aspect,1.65)),turn),
      MathUtils.lerp(this.launchLift,offset.dot(up)/h,turn),0);
    eye.copy(this.eye);
    look.copy(this.look);
    return lens;
  }

  departure(ship, yaw, aspect, charge, streak, pitch = 0) {
    const rush = Math.sin(streak * Math.PI);
    const approach = MathUtils.smoothstep(streak, 0.64, 1);
    const fov = MathUtils.lerp(this.launchFov, 56, charge * charge)
      + 18 * rush + 12 * approach;
    const t = 1 - (1 - charge) ** 3;
    const turn = yaw - this.launchYaw;
    const angle = this.launchYaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * t;
    // Stay beside the ribbons through ignition. Open the shot again at
    // the destination, meeting arrival() at the original 19-unit depth.
    const close = MathUtils.lerp(16,12.4,MathUtils.smoothstep(aspect,.55,1.35));
    const depth = this.launchDepth * (close / this.launchDepth) ** t;
    this.track(ship, angle, this.launchPitch * (1 - t) + pitch, aspect, fov, depth + rush * 2 + (19-close)*approach,
      MathUtils.lerp(this.launchSide, 0.18, t), MathUtils.lerp(this.launchLift, 0.27, t),
      0.08 * approach * Math.min(1, aspect));
    return fov;
  }

  arrival(ship, yaw, pitch, aspect, progress, interior, scale = 1) {
    const brake = MathUtils.smoothstep(progress, 0, 0.78);
    const settle = MathUtils.smoothstep(progress, 0.68, 1);
    const fov = interior ? 68 : 68 - 26 * brake + 2 * settle;
    const pan = interior ? 0 : (0.08 + 0.082 * brake) * Math.min(1, aspect);
    this.track(ship, yaw, pitch, aspect, fov, interior ? 14.5 : (19 + 4 * brake - 2 * settle) * scale,
      0.18 + 0.17 * brake, 0.27 + 0.13 * brake, pan);
    return fov;
  }

  beginReveal(camera, look, anchor, center, preset) {
    this.shot = preset.shot;
    this.bodyRadius = preset.bodyRadius || 0;
    this.nativeFlight = !!preset.nativeFlight;
    this.aspect = camera.aspect || 1;
    // The same camera can be 75 units from the planet and 1200 from its star.
    // Orbit the near body first, then pan to the star as the system comes into view.
    this.pivot.copy(anchor);
    this.from.setFromVector3(this.eye.copy(camera.position).sub(anchor));
    // Ring width, orbit compression and portrait framing all change the
    // starting radius. Author the low pass against the actual globe.
    this.rangePower = 1;
    if (this.shot?.skim && this.bodyRadius) {
      const floor = this.bodyRadius*this.shot.skim + (this.nativeFlight ? 6.8 : 0);
      this.rangePower = Math.log(Math.min(.88,floor/this.from.radius))/Math.log(this.shot.closest[1]);
    }
    this.aimOffset.copy(look).sub(camera.position).setLength(this.from.radius).add(this.eye);
    this.eye.setFromSphericalCoords(preset.toDist, Math.PI / 2 - preset.toPitch, preset.toYaw);
    this.to.setFromVector3(this.eye.add(center).sub(anchor));
    const keys = this.shot?.keys;
    const last = keys?.[keys.length-2];
    const release = this.from.theta + (last?.[2] ?? 0);
    const turn = this.to.theta - release;
    this.to.theta = release + Math.atan2(Math.sin(turn), Math.cos(turn));
    this.bank = this.lens = 0;
  }

  reveal(progress, anchor, center) {
    const keys = this.shot?.keys;
    const last = keys?.[keys.length-2];
    const pull = MathUtils.smootherstep(progress, last ? last[0] - .06 : 0, 1);
    const pan = MathUtils.smootherstep(progress, last ? last[0] + .04 : .41, 1);
    let radius = 1, azimuth = 0, elevation = 0, side = 0, lift = 0;
    if (keys) {
      let i = 0;
      while (i < keys.length-2 && progress > keys[i+1][0]) i++;
      radius = sample(keys,i,progress,1);
      // Continue in the direction of travel until the chart takes over.
      // Rewinding the pass here would swing back across the disk a second time.
      azimuth = progress < last[0] ? sample(keys,i,progress,2) : last[2];
      elevation = progress < last[0] ? sample(keys,i,progress,3) : last[3];
      side = sample(keys,i,progress,4);
      lift = sample(keys,i,progress,5);
      this.bank = sample(keys,i,progress,6);
      this.lens = sample(keys,i,progress,7);
    }
    const near = this.from.radius * radius ** this.rangePower;
    const distance = near * (this.to.radius / near) ** pull;
    this.orbit.set(distance,
      MathUtils.clamp(MathUtils.lerp(this.from.phi-elevation,this.to.phi,pull),.025,Math.PI-.025),
      MathUtils.lerp(this.from.theta+azimuth,this.to.theta,pull));
    this.look.lerpVectors(anchor, this.pivot, pan);
    this.back.setFromSpherical(this.orbit);
    this.eye.copy(this.back).add(this.look);
    this.right.set(Math.cos(this.orbit.theta),0,-Math.sin(this.orbit.theta));
    this.up.crossVectors(this.back,this.right).normalize();
    this.look.lerp(center,pan)
      .addScaledVector(this.aimOffset, 1 - MathUtils.smootherstep(progress,0,.31))
      .addScaledVector(this.right,side*near*Math.min(1,this.aspect+.16)).addScaledVector(this.up,lift*near);
    if (this.shot?.portal && progress>0 && progress<.68) this.crossGate(progress,anchor);
    this.anchor = anchor;
    this.orbit.setFromVector3(this.back.subVectors(this.eye,center));
  }

  // A spherical orbit cannot take a ship through the center. Fly a chord
  // through the open aperture, let the rim pass overhead, then pan back only
  // after clearing it. Use the initial approach axis in both renderers.
  crossGate(t,anchor) {
    const weight=MathUtils.smootherstep(t,0,.18)*(1-MathUtils.smootherstep(t,.59,.68));
    let i=0;
    while (i<passage.length-2 && t>passage[i+1][0]) i++;
    const z=sample(passage,i,t,1), x=sample(passage,i,t,2), y=sample(passage,i,t,3);
    const turn=sample(passage,i,t,4);
    const scale=this.from.radius*Math.min(1,this.aspect+.13);
    this.back.setFromSpherical(this.from).normalize();
    this.right.set(Math.cos(this.from.theta),0,-Math.sin(this.from.theta));
    this.up.crossVectors(this.back,this.right);
    this.gateEye ??= new Vector3();
    this.gateAim ??= new Vector3();
    this.gateEye.copy(anchor).addScaledVector(this.back,z*scale)
      .addScaledVector(this.right,x*scale).addScaledVector(this.up,y*scale);
    this.gateAim.copy(this.gateEye).addScaledVector(this.back,-Math.cos(turn)*scale)
      .addScaledVector(this.right,-Math.sin(turn)*scale).addScaledVector(this.up,-y*scale*.68);
    this.eye.lerp(this.gateEye,weight);
    this.look.lerp(this.gateAim,weight);
  }
}

// time, longitudinal position, lateral offset, altitude, pan
const passage = [
  [0,1,0,0,0], [.17,.68,.08,.045,.10], [.29,.31,.056,-.035,.08],
  [.39,0,.052,-.068,0], [.46,-.22,.11,-.042,.39],
  [.53,-.43,.24,.04,1.62], [.61,-.65,.20,.095,2.83], [.68,-.8,.08,.12,3.04],
];

// Monotone cubic interpolation keeps the minimum clearance at the authored
// key, with continuous velocity through intermediate, non-turning keys.
function slope(a,b,c,k) {
  if (!a || !c) return 0;
  const l = (b[k]-a[k])/(b[0]-a[0]), r = (c[k]-b[k])/(c[0]-b[0]);
  return l*r > 0 ? 2*l*r/(l+r) : 0;
}
function sample(keys,i,t,k) {
  const a = keys[i], b = keys[i+1], dt = b[0]-a[0];
  const u = (t-a[0])/dt, v = 1-u;
  const m0 = slope(keys[i-1],a,b,k);
  const m1 = i === keys.length-3 && (k===2 || k===3) ? 0 : slope(a,b,keys[i+2],k);
  return MathUtils.lerp(a[k],b[k],u*u*(3-2*u)) + dt*u*v*(v*m0-u*m1);
}
