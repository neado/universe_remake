import { Vector3, MathUtils } from 'three';

const { clamp, damp } = MathUtils;
const collides = (x,y,z, room, anchor, solids) => {
  if (room) {
    const localZ = z - room.position.z, localX = x - room.position.x;
    if (Math.abs(localZ) > 4.79 || Math.abs(localX) > 8.96 || y > room.position.y + 6.5) return true;
    const gallery = localZ < .3 && localX < 4.1 && localX > -9.1;
    return gallery && Math.abs(y-room.position.y-3.18) < .22;
  }
  if (anchor) {
    const dx = x-anchor.x, dz = z-anchor.z;
    if ((dx/14.6)**4 + (dz/6.76)**4 < 1) return true;
    // The glass lobby projects beyond the main shell on the south side.
    if (Math.abs(dx)<2.34 && dz>6 && dz<7.36) return true;
  }
  for (const solid of solids) {
    if (y < solid.yMin-.16 || y > solid.yMax+.12) continue;
    const radius = solid.r + (solid.kind === 'skiff-hull' ? .58 : .21);
    if ((x-solid.x)**2 + (z-solid.z)**2 < radius*radius) return true;
  }
  return false;
};

// Inward motion is immediate. Only the return to the chosen distance is
// damped, so a fast turn cannot leave the eye embedded in a wall for a frame.
export function createGroundCamera() {
  const pivot = new Vector3(), end = new Vector3(), delta = new Vector3();
  let length = null, side = 1, zoom = 1;
  function step(settings,dt,reduced) {
    const desired = settings?.side ?? 1, range = settings?.zoom ?? 1;
    side = reduced ? desired : damp(side,desired,14,dt);
    zoom = reduced ? range : damp(zoom,range,14,dt);
    if (Math.abs(zoom-range) < .0002) zoom = range;
    if (Math.abs(side-desired) < .0002) side = desired;
    return { side, zoom };
  }
  function frame(goal, target, player, feet, drop) {
    // Scale both ends around the torso to preserve the viewing ray and leave
    // headroom at either zoom limit. This also works with the moving presets.
    pivot.set(player.x,feet+1.03-drop,player.z);
    goal.lerp(pivot,1-zoom);
    target.lerp(pivot,1-zoom);
  }
  function fit(goal, target, player, feet, ground, room, anchor, solids, dt, reduced, drop = 0) {
    pivot.set(player.x,feet+1.38-drop,player.z);
    end.copy(goal);
    delta.subVectors(end,pivot);
    const wanted = Math.max(.01,delta.length());
    delta.divideScalar(wanted);
    const stride = Math.min(.14,wanted/12);
    let max = wanted;
    for (let d=.07; d<=wanted+stride; d+=stride) {
      const s = Math.min(d,wanted);
      const x=pivot.x+s*delta.x, y=pivot.y+s*delta.y, z=pivot.z+s*delta.z;
      if (collides(x,y,z,room,anchor,solids) || (!room && y < ground(x,z)+.24)) {
        max = Math.max(.33,s-stride-.13);
        break;
      }
      if (d >= wanted) break;
    }
    length = Math.min(max, reduced || length == null ? max : damp(length,max,10,dt));
    if (length < wanted-.01) {
      goal.copy(pivot).addScaledVector(delta,length);
      // Keep a useful look direction even in a tight shoulder shot.
      target.addScaledVector(delta,-(wanted-length));
      const offset = side * .37 * (1-MathUtils.smoothstep(length,.8,2.45));
      const ox=delta.z*offset, oz=-delta.x*offset;
      if (offset && !collides(goal.x+ox,goal.y,goal.z+oz,room,anchor,solids)) {
        goal.x+=ox; goal.z+=oz;
        target.x+=ox; target.z+=oz;
      }
    }
    if (room) goal.y = clamp(goal.y,feet+.32,room.position.y+6.5);
    else goal.y = Math.max(goal.y, ground(goal.x,goal.z)+.24);
    return length;
  }
  // Inspection needs a complete shot even when the player's back is
  // against a wall. Find the nearest clear arc about the feet. Rotate
  // only the preview pose with the camera, never the simulation heading.
  function portrait(goal, target, yaw, elevation, distance, ground, room, anchor, solids) {
    const height=Math.sin(elevation), horizontal=Math.cos(elevation);
    let best=0, turn=0;
    for(let k=0;k<32;k++){
      const offset=Math.ceil(k/2)*(k%2?-1:1)*Math.PI/16;
      const xDir=Math.sin(yaw+offset)*horizontal,zDir=Math.cos(yaw+offset)*horizontal;
      let clearance=distance;
      for(let i=1;i<=24;i++){
        const s=distance*i/24, x=target.x+xDir*s,y=target.y+height*s,z=target.z+zDir*s;
        if (collides(x,y,z,room,anchor,solids) || (!room && y<ground(x,z)+.22)) {
          clearance=Math.max(0,s-distance/24-.08);
          break;
        }
      }
      if(clearance>best){best=clearance;turn=offset;}
      if(best>=distance-.01)break;
    }
    // The collision hull includes a safety margin around doors. In this
    // margin the first ray sample can already be inside it on every side.
    // Use the courtyard-facing half-space in that case.
    if(best<.9 && anchor && !room) {
      const outside=Math.atan2((target.x-anchor.x)*.42,target.z-anchor.z);
      turn=outside-yaw;
      best=distance;
    }
    const radius=Math.max(Math.min(distance,1.1),best);
    goal.set(Math.sin(yaw+turn)*horizontal,height,Math.cos(yaw+turn)*horizontal)
      .multiplyScalar(radius).add(target);
    goal.y=room ? clamp(goal.y,room.position.y+.3,room.position.y+6.48) : Math.max(goal.y,ground(goal.x,goal.z)+.25);
    return {turn,radius};
  }
  return { step, frame, fit, portrait, get length() { return length; }, reset() { length = null; } };
}
