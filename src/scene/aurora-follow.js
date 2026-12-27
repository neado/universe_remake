import { MathUtils, Vector3 } from 'three';

const { clamp, lerp, smoothstep } = MathUtils;
const angles = { rear:0, quarter:Math.PI * .27, side:Math.PI / 2, front:Math.PI };
const arc = a => Math.atan2(Math.sin(a), Math.cos(a));

// Work in the player's yaw frame. The running direction, simulation clock
// and pose driver never depend on a tracking shot.
export function createFollowShot() {
  return { angle:0, velocity:0, weight:0, orbit:0, mode:'rear' };
}

export function stepFollowShot(shot, mode, speed, dt, reduced) {
  if (mode === 'orbit') {
    if (shot.mode !== mode) shot.orbit = shot.angle;
    if (!reduced && speed > .02) shot.orbit = arc(shot.orbit + dt * (.25 + .28 * smoothstep(speed, .2, 4)));
  }
  shot.mode = mode;
  const target = mode === 'orbit' ? (reduced ? angles.side : shot.orbit) : angles[mode] ?? 0;
  const weight = mode === 'rear' ? 0 : 1;
  if (reduced) {
    shot.angle = target;
    shot.weight = weight;
    shot.velocity = 0;
  } else {
    // Exact critically damped response, keeping momentum through repeated
    // changes. Limit rotation independently from the shoulder dolly.
    const delta = arc(shot.angle - target);
    const k = 9, v = shot.velocity + k * delta, decay = Math.exp(-k * dt);
    const advance = (delta + v * dt) * decay - delta;
    shot.velocity = clamp((shot.velocity - k * v * dt) * decay,-3.9,3.9);
    shot.angle = arc(shot.angle + clamp(advance,-3.9*dt,3.9*dt));
    shot.weight = MathUtils.damp(shot.weight, weight, 7, dt);
    if (Math.abs(shot.weight-weight)<.0004) shot.weight=weight;
    if (Math.abs(delta)<.0001 && Math.abs(shot.velocity)<.001) {
      shot.angle=target;
      shot.velocity=0;
    }
  }
  return shot;
}

// Both ends of the sight line rotate about the same pivot. Compress the
// old 18 m look-ahead along its ray before blending to a waist-high focus.
export function frameFollowShot(shot, goal, aim, player, feet, motion, narrow) {
  const t = smoothstep(shot.weight, 0, 1);
  if (!t && !shot.angle) return;
  const x = player.x, z = player.z;
  const dx = goal.x-x, dz = goal.z-z;
  const range = Math.hypot(dx,dz);
  const ray = Math.min(1, range / Math.max(.01, Math.hypot(aim.x-goal.x, aim.z-goal.z)));
  const a = shot.angle, s = Math.sin(a), c = Math.cos(a);
  const yaw = player.yaw, view = yaw+a;
  const radius = (narrow ? 5.1 : 4.32) + .28 * motion.sprint;
  const lead = (narrow ? .24 : .64) * smoothstep(motion.speed, 0, 6) * Math.abs(s);
  const ax = dx + (aim.x-goal.x)*ray, az = dz + (aim.z-goal.z)*ray;
  const height = feet + 1.03 - .41 * motion.slide;
  aim.set(x + lerp(c*ax+s*az, -Math.sin(yaw)*lead, t),
    lerp(lerp(goal.y,aim.y,ray),height + (narrow ? .22 : 0), t),
    z + lerp(c*az-s*ax, -Math.cos(yaw)*lead, t));
  goal.set(x + lerp(c*dx+s*dz, Math.sin(view)*radius, t),
    lerp(goal.y, height + .64 + .28*c - clamp(player.pitch,-.65,.65)*2, t),
    z + lerp(c*dz-s*dx, Math.cos(view)*radius, t));
}
// Cache hull samples relative to the moving lift. Refresh the origin after each lift step.
// A single bounding box would also hide the ship in clear side-by-side shots.
export function createDockFade(ship) {
  const points=[], skins=new Set(), glows=new Set();
  const origin = ship.getWorldPosition(new Vector3());
  ship.updateWorldMatrix(true,true);
  const point = new Vector3();
  ship.traverse(part=>{
    if (!part.material) return;
    for (const mat of [part.material].flat()) {
      if (mat.uniforms?.uOpacity) glows.add(mat.uniforms.uOpacity);
      else if (!mat.transparent) skins.add(mat);
    }
    if (!part.isMesh || !/^(Starship_Ribbon_|ContinuousPearlWingbody|InsetPanoramicCanopy|IntegratedDriveNacelle|ElysanthemPetal)/.test(part.name)) return;
    const pos=part.geometry.attributes.position;
    for (let i=0;i<pos.count;i+=7) {
      point.fromBufferAttribute(pos,i).applyMatrix4(part.matrixWorld).sub(origin);
      points.push(point.x,point.y,point.z);
    }
  });
  let visibility=1;
  return (camera,feet,enabled,dt,reduced)=>{
    let target=1;
    if (enabled) ship.getWorldPosition(origin);
    if (enabled && camera.distanceToSquared(origin)<196) {
      // The sight line expands into the height of the avatar at its far end.
      const dx=feet.x-camera.x, dz=feet.z-camera.z, dy=feet.y+1-camera.y;
      const inverse=1/Math.max(.001, dx*dx+dz*dz);
      let clearance=1;
      for (let i=0;i<points.length;i+=3) {
        const x=origin.x+points[i]-camera.x, z=origin.z+points[i+2]-camera.z;
        const t=(dx*x+dz*z)*inverse;
        if (t<-.04 || t>1) continue;
        const y=Math.max(0,Math.abs(origin.y+points[i+1]-camera.y-t*dy)-.84*t);
        clearance=Math.min(clearance,(x-t*dx)**2+(z-t*dz)**2+y*y);
      }
      target=smoothstep(clearance,.12,.53);
    }
    if (target===1 && visibility===1) return;
    visibility=!enabled || reduced ? target : MathUtils.damp(visibility,target,target<visibility?35:13,dt);
    if (Math.abs(visibility-target)<.003) visibility=target;
    if (visibility===0) {
      ship.visible=false;
      return;
    }
    for (const mat of skins) {
      if (mat.transparent !== (visibility<1)) {
        mat.transparent=visibility<1;
        mat.needsUpdate=true;
      }
      mat.opacity=visibility*visibility;
    }
    // The craft animation restores each glow intensity before this pass.
    for (const glow of glows) glow.value*=visibility;
  };
}
