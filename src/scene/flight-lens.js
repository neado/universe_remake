import { CatmullRomCurve3, Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

export const FLIGHT_LENSES = ['追尾', '长镜头', '贴舰', '伴飞', '远景', '掠过'];
const PASS = 5;

// Shared, ship-relative lens rail. Azimuth, elevation, half-frame height in
// hull radii, horizontal/vertical framing, vertical FOV. The optical axis and
// framing can move independently without steering the vessel.
const hull = [.10, .10, 1.07, -.91, -.38, 64];
const wing = [1.13, -.15, 4.15, -.45, -.14, 36];
const wide = [-.30, .29, 12.4, .32, -.36, 43];
const presets = [null, null, hull, wing, wide, wing];
const beats = [
  [.18,.17,4.8,-.20,-.37,48],
  [.71,-.12,2.9,-.48,-.16,40],
  wing,
  [.77,.26,3.1,-.48,-.27,44],
  hull,
  [-.21,.09,2.16,-.03,-.47,61],
  [-.58,.18,6.9,.37,-.39,52],
  wide,
  [-.07,.36,8.4,.16,-.26,37],
];
// Arc length for travel, the same spline parameter for the matching lens.
// Interpolating log height makes a tenfold change in scale legible.
const rail = new CatmullRomCurve3(beats.map(b=>new Vector3(b[0],b[1],Math.log(b[2]))),true);
const framing = new CatmullRomCurve3(beats.map(b=>new Vector3(b[3],b[4],b[5])),true);
const WORLD_UP = new Vector3(0,1,0);
const { clamp, lerp, smootherstep, DEG2RAD } = MathUtils;

export class FlightLens {
  constructor() {
    this.up = new Vector3();
    this.right = new Vector3();
    this.back = new Vector3();
    this.arm = new Vector3();
    this.path = new Vector3();
    this.frame = new Vector3();
    this.rotation = new Quaternion();
    this.view = new Quaternion();
    this.basis = new Matrix4();
    this.euler = new Euler(0,0,0,'YXZ');
    this.value = new Float64Array(6);
    this.from = new Float64Array(6);
    this.tripod = new Vector3();
    this.axis = new Vector3();
    this.reset();
  }

  reset() {
    this.mode=0;
    this.up.copy(WORLD_UP);
    this.mix=this.startMix=this.time=0;
    this.transition=1;
    this.clearance=1;
    this.placed=false;
  }

  setMode(mode) {
    if (!Number.isInteger(mode) || !FLIGHT_LENSES[mode] || mode===this.mode) return;
    this.from.set(this.value);
    if (this.mode===PASS) this.from[0]=Math.atan2(Math.sin(this.from[0]),Math.cos(this.from[0]));
    this.startMix=this.mix;
    this.mode=mode;
    this.transition=this.time=0;
    this.placed=false;
  }

  get active() { return this.mode!==0 || this.mix>0; }

  followAnchor(delta) {
    if (this.placed) this.tripod.add(delta);
  }

  // Place the camera once in the local planetary frame. Even if the pilot
  // turns away, pan to keep the real ship in view. Never steer to hit a mark.
  plotPass(position, attitude, velocity, radius, aspect, motion, obstacles) {
    const { tripod, axis, arm, right, path, frame } = this;
    const width = clamp(aspect+.10,.55,1);
    if (!this.placed) {
      const speed=velocity?.length() ?? 0;
      if (speed>radius) axis.copy(velocity).normalize();
      else axis.set(0,0,-1).applyQuaternion(attitude);
      right.set(1,-.24,0).applyQuaternion(attitude);
      if (Math.abs(right.dot(axis))>.92) right.set(0,1,0).applyQuaternion(attitude);
      right.addScaledVector(axis,-right.dot(axis)).normalize();
      const lead=clamp(speed*2.65,8*radius,48*radius);
      const offset=clamp(speed*.29,2.75*radius,8*radius)/width;
      // At low altitude, place the observer above the cloud deck along the
      // tangent, not on a straight extrapolation through the planet.
      for (const body of obstacles ?? []) {
        if (body.landmark) continue;
        const normal=arm.subVectors(position,body.position ?? body);
        if (normal.length()>body.radius+offset+lead*.65) continue;
        normal.normalize();
        const radial=normal.dot(axis);
        if (radial>.25) continue;
        if (radial<-.98) axis.copy(right);
        axis.addScaledVector(normal,-normal.dot(axis)).normalize();
        right.copy(normal);
        break;
      }
      tripod.copy(position).addScaledVector(axis,lead).addScaledVector(right,offset);
      this.passYaw=null;
      this.placed=true;
    }
    arm.subVectors(tripod,position);
    const distance=arm.length()/radius;
    if (distance<2 || (this.transition===1 && (arm.dot(axis)<-radius*12 || distance>56 || this.time>8))) {
      this.setMode(0);
      return;
    }
    arm.applyQuaternion(this.rotation.copy(attitude).invert());
    // Unwrap the bearing through the +/-pi seam when the pilot banks away.
    const yaw=Math.atan2(arm.x,arm.z);
    const previous=this.passYaw ?? yaw;
    this.passYaw=yaw+Math.round((previous-yaw)/(2*Math.PI))*2*Math.PI;
    const fov=lerp(55,28,smootherstep(distance*width,3,17));
    path.set(this.passYaw,Math.atan2(arm.y,Math.hypot(arm.x,arm.z)),
      Math.log(Math.max(distance,2.2)*width*Math.tan(.5*fov*DEG2RAD)));
    frame.set(0,0,fov-motion*5);
  }

  // Shorten the arm before the near face of a solid body. Release slowly
  // when it clears. A ring opening, particle belt or light cone isn't solid.
  limitArm(position, radius, obstacles, dt) {
    let limit=1;
    const length=this.arm.length();
    for (const item of obstacles ?? []) {
      if (item.landmark) continue;
      const p=item.position ?? item;
      const x=p.x-position.x, y=p.y-position.y, z=p.z-position.z;
      const projection=(x*this.arm.x+y*this.arm.y+z*this.arm.z)/length;
      const r=item.radius + radius*.16;
      if (projection<=0 || projection>length+r) continue;
      const outside=x*x+y*y+z*z-r*r;
      const delta=projection*projection-outside;
      if (delta<=0 || outside<=0) continue;
      limit=Math.min(limit,(projection-Math.sqrt(delta))/length);
    }
    this.clearance=Math.min(limit,this.clearance+(1-this.clearance)*(1-Math.exp(-dt*4)));
    this.arm.multiplyScalar(Math.min(1,Math.max(this.clearance,1.35*radius/length)));
  }

  compose(dt,position,attitude,radius,aspect,pace,eye,look,fov,reduced=false,obstacles,velocity) {
    this.up.copy(WORLD_UP);
    if (!this.active) return fov;
    dt=clamp(dt,0,.08);
    this.time+=dt;
    this.transition=reduced ? 1 : Math.min(1,this.transition+dt/(this.mode===0 ? .65 : 1.12));
    const blend=smootherstep(this.transition,0,1);
    this.mix=lerp(this.startMix,this.mode===0 ? 0 : 1,blend);
    if (!this.mix) return fov;

    const {path,frame,value,arm,rotation,view,back,right,up}=this;
    const motion=reduced ? 0 : clamp(pace,0,1);
    if (this.mode===PASS && !reduced) {
      this.plotPass(position,attitude,velocity,radius,aspect,motion,obstacles);
    } else if (this.mode===1) {
      const t=rail.getUtoTmapping(reduced ? 0 : (this.time/28)%1);
      rail.getPoint(t,path);
      framing.getPoint(t,frame);
    } else if (this.mode) {
      const b=presets[this.mode];
      path.set(b[0],b[1],Math.log(b[2]));
      frame.set(b[3],b[4],b[5]);
    }
    if (this.mode) {
      const a=this.startMix===0 ? 1 : blend;
      value[0]=lerp(this.from[0],path.x,a);
      value[1]=lerp(this.from[1],path.y,a);
      value[2]=lerp(this.from[2],path.z,a);
      value[3]=lerp(this.from[3],frame.x,a);
      value[4]=lerp(this.from[4],frame.y,a);
      value[5]=lerp(this.from[5],frame.z,a);
    }

    // Blend in projected space. A world-space chord between two camera
    // positions can bisect the moving rings and lose the ship entirely.
    this.basis.lookAt(eye,look,WORLD_UP);
    view.setFromRotationMatrix(this.basis);
    arm.subVectors(eye,position);
    const initialDepth=Math.max(radius,arm.dot(back.setFromMatrixColumn(this.basis,2)));
    const initialHeight=initialDepth*Math.tan(fov*DEG2RAD*.5);
    const x=-arm.dot(right.setFromMatrixColumn(this.basis,0))/initialHeight;
    const y=-arm.dot(up.setFromMatrixColumn(this.basis,1))/initialHeight;
    const lens=lerp(fov,value[5]+motion*5,this.mix);
    const h=radius*Math.exp(value[2])/Math.min(1,Math.max(.55,aspect+.10));
    const height=initialHeight*(h/initialHeight)**this.mix;
    const depth=height/Math.tan(lens*DEG2RAD*.5);
    const heading=rotation.setFromEuler(this.euler.set(-value[1],value[0],0,'YXZ')).premultiply(attitude);
    view.slerp(heading,this.mix);
    up.set(0,1,0).applyQuaternion(view);
    right.set(1,0,0).applyQuaternion(view);
    back.set(0,0,1).applyQuaternion(view);
    arm.copy(back).multiplyScalar(depth)
      .addScaledVector(right,-height*lerp(x,value[3]*Math.min(1.36,aspect),this.mix))
      .addScaledVector(up,-height*lerp(y,value[4],this.mix));
    this.limitArm(position,radius,obstacles,dt);
    eye.copy(position).add(arm);
    look.copy(eye).addScaledVector(back,-depth);
    return lens;
  }
}
