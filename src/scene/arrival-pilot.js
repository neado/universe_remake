import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

export const arrivalHullScale = aspect => .54 * MathUtils.clamp(aspect,.54,1);

// The hull and camera travel as a pair. Keep the ship clear of the limb even
// on charts where a whole planet is smaller than the normal chase distance.
export class ArrivalPilot {
  position = new Vector3();
  attitude = new Quaternion();
  velocity = new Vector3();
  local = new Vector3();
  trim = new Euler(0,0,0,'YXZ');
  anchorLast = new Vector3();
  normal = new Vector3();
  forward = new Vector3();
  steer = new Quaternion();
  scale = 1;
  ready = false;

  constructor(camera, ship) {
    if (!ship) return;
    const inverse = camera.quaternion.clone().invert();
    this.startOffset = ship.position.clone().sub(camera.position).applyQuaternion(inverse);
    this.startTurn = inverse.multiply(ship.quaternion);
    this.berth = ship.position.clone();
  }

  update(camera, distance, t, bank, dt, frame) {
    this.bank = bank;
    const native = Boolean(this.startOffset);
    const shot = frame?.shot;
    const anchor = frame?.anchor;
    // Let the *camera* leave the encounter. Keeping the ship on the retreating
    // camera would put a late takeover thousands of units away at the chart.
    if (shot && anchor && this.ready && t>=shot.keys.at(-2)[0]) {
      this.position.copy(anchor).add(this.berth);
      this.velocity.multiplyScalar(Math.exp(-dt*3.5));
      return;
    }
    const reveal = MathUtils.smootherstep(t,0,.19);
    const pull = MathUtils.smootherstep(t,.74,.99);
    const skim = MathUtils.smootherstep(t,.09,.39)*(1-MathUtils.smootherstep(t,.52,.76));
    const narrow = Math.min(camera.aspect,1);
    this.scale = native ? 1 : Math.min(1,distance * .013);
    const beat = t-(shot?.closest[0] ?? .43);
    const alongside = MathUtils.smootherstep(beat,-.27,-.095)*(1-MathUtils.smootherstep(beat,-.095,.065));
    const overtake = MathUtils.smootherstep(beat,-.065,.09)*(1-MathUtils.smootherstep(beat,.09,.27));
    const boom = 1-.34*alongside+.40*overtake;
    const depth = native ? Math.min(21*boom, Math.max(7.6,distance*.245)) : 7.6*this.scale*boom;
    const height = depth*Math.tan(camera.fov*Math.PI/360);
    // Slip across the stern as the lens widens. Keep the inside of the
    // turn clear for the landmark, then let the hull fall out of frame.
    const direction = Math.sign(shot?.closest[2] || 1);
    const x = MathUtils.clamp(bank*1.12+direction*(.18*alongside-.29*overtake)-.04,-.54,.54);
    this.local.set(x*height*narrow,-(.34+.11*skim-.18*overtake+1.15*pull)*height,-depth);
    this.trim.set(.065+skim*.045,bank*.76+direction*(.46*alongside-.18*overtake),bank*.82);
    this.attitude.setFromEuler(this.trim);
    if (native) {
      this.local.lerp(this.startOffset,1-reveal);
      this.attitude.slerp(this.startTurn,1-reveal);
    }
    this.attitude.premultiply(camera.quaternion);
    this.local.applyQuaternion(camera.quaternion).add(camera.position);
    if (shot?.skim && anchor && frame.bodyRadius>0) {
      // Leave a hull's clearance, including when the camera looks down from a bank.
      const radial=this.normal.subVectors(this.local,anchor);
      const r=radial.length();
      const floor=frame.bodyRadius*(native ? 1.055 : 1.23)+(native ? 2.1 : 0);
      radial.normalize();
      if (r<floor) this.local.addScaledVector(radial,floor-r);
      const f=this.forward.set(0,0,-1).applyQuaternion(this.attitude);
      // The visible horizon is a tangent to the *globe*, not the plane at
      // the ship. The latter points into empty sky even a radius above it.
      // Retain a little sky beyond the limb for forward motion on takeover.
      const inward=radial.negate();
      const angle=f.angleTo(inward);
      const horizon=Math.asin(frame.bodyRadius/Math.max(r,floor))+.065;
      if (angle>.001 && angle<Math.PI-.001) {
        const blend=MathUtils.smootherstep(t,.08,.28);
        const turn=blend*Math.max(-.52*angle,angle-horizon);
        const axis=inward.crossVectors(f,inward).normalize();
        this.attitude.premultiply(this.steer.setFromAxisAngle(axis,turn));
      }
    }
    // Chart pullback and time acceleration can exceed the flight envelope by
    // orders of magnitude. Carry the direction, never the unbounded speed.
    if (this.ready && dt>0) {
      this.velocity.subVectors(this.local,this.position);
      if (anchor) this.velocity.add(this.anchorLast).sub(anchor);
      this.velocity.multiplyScalar(1/dt).clampLength(0,native ? 18 : 6*this.scale);
    }
    if (anchor) {
      this.anchorLast.copy(anchor);
      this.berth ??= new Vector3();
      this.berth.subVectors(this.local,anchor);
    }
    this.position.copy(this.local);
    this.ready = true;
  }
}
