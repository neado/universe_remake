import { advanceMotion } from '../aurora-motion.js';
import { advanceSurvey, nextSite, siteDistance } from '../aurora-survey.js';
import { MARS_AIRLOCK_ROUTE } from './mars-airlock.js';

const forward = new Set(['KeyW']);
const movement = ['KeyW','KeyS','KeyA','KeyD','Space','KeyR','KeyZ','ControlLeft','ControlRight'];
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
export const wingNames = {
  cryo:'双弧深冰热钻采集井塔', thermal:'双弧偏折遮阳散热穹幕',
  vacuum:'双弧深空射电光学干涉阵', biosphere:'双弧大气生态温室弧廊',
};

// Aim along the nearer tangent when a pier, hull or tower cuts across the
// remaining walk. Keep extra clearance beyond the 0.44 m player capsule.
function heading(player, target, remaining, obstacles) {
  const yaw = Math.atan2(player.x-target.x, player.z-target.z);
  let best = remaining, result = yaw;
  for (const o of obstacles) {
    const dx = o.x-player.x, dz = o.z-player.z;
    const along = -dx*Math.sin(yaw)-dz*Math.cos(yaw);
    const side = dx*Math.cos(yaw)-dz*Math.sin(yaw);
    const r = o.r + .65;
    if (along <= 0 || Math.abs(side) >= r) continue;
    const entry = along - Math.sqrt(r*r-side*side);
    if (entry >= best) continue;
    best = entry;
    const tangent = Math.asin(Math.min(1, r/Math.hypot(dx,dz)));
    result = Math.atan2(-dx,-dz) + (side >= 0 ? tangent : -tangent);
  }
  return result;
}

export function walkSurface(state, held, dt, reduced, obstacles, station) {
  const { player, survey, motion, ground, surfaceTarget } = state;
  const manual = movement.some(code => held.has(code)) || motion.jumpQueue > 0 || motion.slideQueue > 0 || motion.requestDash;
  // Advance wildlife and scan timers only. Route both sources of movement
  // through the fixed-step walker so guidance cannot bypass contact or slopes.
  const route = manual ? false : survey.navigate;
  survey.navigate = false;
  advanceSurvey(survey, player, dt, manual, reduced);
  const destination = route === 'wing' ? station?.wingAnchor
    : route === MARS_AIRLOCK_ROUTE ? state.marsAirlockSite
    : route === 'ship' ? survey.sites[0] : route ? nextSite(survey) : null;
  const stop = route === 'wing' ? 5.6 : destination?.range * .65;
  const guiding = destination && siteDistance(player,destination) > stop;
  const viewYaw = player.yaw;
  if (guiding) {
    survey.navigate = route;
    player.yaw = heading(player, destination, siteDistance(player,destination)-stop, obstacles);
    player.pitch = Math.max(-.12, Math.min(.08, player.pitch));
  }
  advanceMotion(player, motion, guiding ? forward : held, dt, surfaceTarget.gravityG,
    survey.companion, ground, [], false, null, obstacles);
  if (guiding) {
    const delta = wrap(player.yaw-viewYaw);
    player.yaw = viewYaw + delta * (reduced ? 1 : 1-Math.exp(-dt*8));
    motion.forward = Math.cos(wrap(player.yaw-viewYaw)-delta);
    motion.strafe = Math.sin(wrap(player.yaw-viewYaw)-delta);
    if (siteDistance(player,destination) <= stop) survey.navigate = false;
  }
  if (motion.gesture) {
    motion.gestureTime += dt;
    if (motion.gestureTime >= 1.6 || motion.speed > .2 || motion.airborne) motion.gesture = null;
  }
  const nearBase = station?.stationAnchor && siteDistance(player,station.stationAnchor) < 7.2;
  if (nearBase || siteDistance(player,survey.sites[0]) < 6.5) {
    motion.energy = Math.min(100, motion.energy + dt * 22);
  }
  // Only an uninterrupted departure can board. A manual step, even inside
  // the boarding radius, must leave the pilot in control.
  if (route === 'ship' && !survey.navigate) {
    if (motion.airborne || siteDistance(player,destination)>stop) survey.navigate = route;
    else return true;
  }
  return false;
}
