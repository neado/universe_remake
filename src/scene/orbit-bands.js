import { MathUtils } from 'three';

// Navigation coordinates are compressed. Distances are centre-to-ship
// radii, so changing a band's range never scales the body or the hull.
export const orbitBands = ['近轨', '中轨', '远轨'];
export function orbitRange(stage, band) {
  const { radius, orbitRatio, hasRing } = stage.scale;
  const framing = hasRing ? 2.1 : 1;
  return radius * [orbitRatio, Math.max(orbitRatio * 1.42, 2.45 * framing), 4.8 * framing][band];
}

export function orbitDistance(stage, player) {
  const c=stage.primary.position;
  return Math.hypot(player.x-c.x,player.orbitY-c.y,player.z-c.z);
}

// Manual steering cancels the destination, including queued landing.
// Compare logarithmic distance to the same radii used by the navigator.
export function nearestBand(stage, player) {
  const r=orbitDistance(stage,player);
  if (r*r < orbitRange(stage,0)*orbitRange(stage,1)) return 0;
  return r*r < orbitRange(stage,1)*orbitRange(stage,2) ? 1 : 2;
}

export function flyToBand(stage, player, band, reduced=false, onArrival=null) {
  if (!stage || !Number.isInteger(band) || !orbitBands[band]) return;
  const c = stage.primary.position;
  const x=player.x-c.x, y=player.orbitY-c.y, z=player.z-c.z;
  const r = Math.hypot(x,y,z);
  if (!(r>0)) return;
  const end = orbitRange(stage,band);
  // Keep yaw/trim in the tangent frame for worlds with atmospheric entry.
  // The ordinary space rig uses world axes, so aim at the actual body.
  const local = !!stage.scale.flightWorld;
  if (!local && !stage.band && !stage.transferBand && band) {
    stage.bandHome={x:x/r,y:y/r,z:z/r,yaw:player.yaw,pitch:player.pitch};
  }
  const home=stage.bandHome;
  const returning=!band && home && (home.x*x+home.y*y+home.z*z)/r>.9999;
  const yaw = local ? player.yaw : returning ? home.yaw : Math.atan2(x,z);
  const elevation = Math.atan2(-y,Math.hypot(x,z));
  const pitch = local ? -.06 : returning ? home.pitch : MathUtils.clamp(elevation + (band===0 ? .22 : .025),-1.38,1.38);
  stage.band = band;
  stage.transferBand = {
    x:x/r,y:y/r,z:z/r,r,end,elapsed:0,
    duration:reduced ? 0 : MathUtils.clamp(.85 + Math.abs(Math.log(end/r))*.92,1,3),
    pitch0:player.pitch,yaw0:player.yaw,bank0:player.bank ?? 0,
    pitch, turn: Math.atan2(Math.sin(yaw-player.yaw), Math.cos(yaw-player.yaw)), onArrival,
  };
  player.flightSpeed=player.throttle=0;
  player.boosting=false;
}

export function stepOrbitBand(stage, player, dt) {
  const voyage=stage?.transferBand;
  if (!voyage) return false;
  if (voyage.settled) {
    stage.transferBand=null;
    voyage.onArrival?.();
    return true;
  }
  voyage.elapsed+=Math.min(.075,Math.max(0,dt));
  const t=voyage.duration ? MathUtils.smootherstep(voyage.elapsed,0,voyage.duration) : 1;
  const r=voyage.r * (voyage.end/voyage.r)**t;
  const c=stage.primary.position;
  player.x=c.x+voyage.x*r;
  player.y=player.orbitY=c.y+voyage.y*r;
  player.z=c.z+voyage.z*r;
  player.yaw=voyage.yaw0+voyage.turn*t;
  player.pitch=MathUtils.lerp(voyage.pitch0,voyage.pitch,t);
  player.bank=voyage.bank0*(1-t);
  // Render the exact destination before handing the camera to descent.
  voyage.settled=t===1;
  return true;
}
