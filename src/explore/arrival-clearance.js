// Just after taking the helm the bow may point straight into the visible
// cloud deck. Clip only the inward velocity, retaining lateral thrust and
// full manual attitude control. Dedicated dives and orbital entry bypass it.
export function skimArrivalBody(position, velocity, body, hullRadius) {
  const x=position.x-body.x, y=position.y-body.y, z=position.z-body.z;
  const d=Math.hypot(x,y,z);
  const floor=body.radius*1.055+1.35*hullRadius;
  if (d>=floor || !d) return;
  const f=floor/d;
  position.set(body.x+x*f,body.y+y*f,body.z+z*f);
  const inward=Math.min(0,(x*velocity.x+y*velocity.y+z*velocity.z)/(d*d));
  velocity.x-=x*inward;
  velocity.y-=y*inward;
  velocity.z-=z*inward;
}

// Carry a grazing course around a curved horizon. Only compensate for
// angular travel, never seek a waypoint or pull the ship down to a height.
export function followLimb(state, forward, body, dt) {
  const x=state.position.x-body.x, y=state.position.y-body.y, z=state.position.z-body.z;
  const r=Math.hypot(x,y,z);
  if (!(r>0) || r>=body.radius*1.72) return;
  const slope=(forward.x*x+forward.y*y+forward.z*z)/r;
  if (Math.abs(slope)>=.32) return;
  const speed=Math.max(0,state.velocity.dot(forward));
  const weight=Math.min(1,(1.72-r/body.radius)*3,(.32-Math.abs(slope))*5);
  const bend=Math.min(.52,speed/r)*Math.min(.08,dt)*weight;
  const fx=forward.x-bend*x/r, fy=forward.y-bend*y/r, fz=forward.z-bend*z/r;
  if (bend>0 && Math.hypot(fx,fz)>.18) {
    state.yaw=Math.atan2(-fx,-fz);
    state.pitch=Math.atan2(fy,Math.hypot(fx,fz));
  }
}

// Orbit the chase camera around the hull, not the planet. The pilot stays
// in the same part of the frame and can fly out of the shot at any time.
export function frameLimb(eye,look,ship,body,forward,up) {
  const inward=body.position.clone().sub(ship);
  const distance=inward.length();
  if(!distance || distance>body.radius*3.1)return;
  inward.divideScalar(distance);
  const leaving=-inward.dot(forward);
  const weight=Math.min(1,(3.1-distance/body.radius)*1.3,(.72-leaving)*2.4);
  if(weight<=0)return;
  const axis=look.clone().sub(eye).normalize();
  const limb=Math.asin(Math.min(1,body.radius/distance));
  const turn=weight*Math.min(.52,axis.angleTo(inward)-limb-.14);
  if(turn<=0)return;
  axis.cross(inward).normalize();
  eye.sub(ship).applyAxisAngle(axis,turn).add(ship);
  look.sub(ship).applyAxisAngle(axis,turn).add(ship);
  // Carry the local up vector through the same turn. A fixed world up
  // flips the view when the sight line crosses a planetary pole.
  return up?.applyAxisAngle(axis,turn);
}
