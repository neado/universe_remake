import { nextSite, siteDistance } from './aurora-survey.js';
import { planCourtyardWalk } from './courtyard-guide.js';

// The pilot, touchdown solver and hull collision stay on the pad centre.
// Feet and interaction prompts use the walkable spot below the forward hatch.
export function prepareCourtyard(field) {
  const [pad, drone, rover, relay] = field.sites;
  field.courtyard = true;
  pad.hatch = { x: pad.x, z: pad.z - 3.15 };
  pad.range = 1.75;
  drone.range = 4.4;
  Object.assign(rover, { x: 5.35, homeX: 5.35, range: 4.2 });
  Object.assign(relay, { x: 1.8, homeX: 1.8, z: -18.8, homeZ: -18.8, range: 3.45 });
}

export function roomAction(info, player) {
  if (!info?.entry) return null;
  if (!info.inside) return siteDistance(player, info.entry) <= 3.2 ? 'enter' : null;
  const { x, z } = info.anchor;
  const level = info.interior.userData.level();
  const dx = player.x - x, dz = player.z - z;
  if (level === 'gallery' && dz < -2.45) return 'observe';
  if (level === 'lobby') {
    if (Math.hypot(dx, dz - 3.82) < 1.55) return 'leave';
    if (Math.abs(dx) < 2.66 && Math.abs(dz - .25) < 1.98) return 'service';
  }
  return 'locate';
}

export const ROOM_COPY = {
  enter: ['进入基地', '水晶庭院', '接近中庭终端可补给，登上二楼可观察农田'],
  leave: ['离开基地', '中庭气闸', '门外通往勘测区和停机坪'],
  service: ['终端补给', '中庭工作台', '恢复推进能量、护盾和生命值，检查前哨进度'],
  observe: ['观察农田', '二楼观景窗', '用记录书读取窗外的风车与水渠'],
  locate: ['查看导览', '水晶庭院', '一楼中央是工作台，沿右侧楼梯上楼观察农田'],
};

export function cancelReading(m) {
  m.reading = m.readTarget = null;
  m.gesture = null;
  m.gestureTime = 0;
}

// Resolve the command at the moment of contact, never on keydown. Echo
// buttons sound immediately; only the last correct note writes a discovery.
export function startReading(field, player, m, action) {
  const site = nextSite(field);
  const close = siteDistance(player, site) <= site.range;
  const scan = action === 'scan' || (action === 'use' && field.step === 0);
  const sample = action === 'use' && close && !field.syncing && [1, 2].includes(field.step);
  const tune = field.syncing && Number.isInteger(action) && field.match === field.order.length - 1
    && action === field.order[field.match];
  if (!scan && !sample && !tune) return false;
  if (m.airborne || m.slideLeft > 0 || m.dashLeft > 0 || m.sprint > .5 || m.reading) return true;
  field.navigate = false;
  m.gesture = scan ? 'scan' : sample ? 'sample' : 'tune';
  m.gestureTime = 0;
  m.readTarget = site.type === 'ship' ? null : site;
  m.reading = { action: scan ? 'scan' : action, step: field.step, site: scan ? null : site, tune };
  return true;
}

export function tickReading(field, player, m, dt) {
  if (!m.gesture) return;
  const pending = m.reading;
  m.gestureTime += dt;
  if (m.airborne || m.dashLeft > 0 || m.slideLeft > 0 || m.sprint > .5 ||
      (pending && (field.step !== pending.step || (pending.tune && !field.syncing)
      || (pending.site && siteDistance(player, pending.site) > pending.site.range)))) {
    cancelReading(m);
    return;
  }
  if (pending && m.gestureTime >= .48) {
    m.reading = null;
    return pending.action;
  }
  if (m.gestureTime >= .82) cancelReading(m);
}

function routeTo(site, player, obstacles, anchor) {
  const point = site.hatch ?? site;
  const dx = player.x - point.x, dz = player.z - point.z;
  const stop = site.hatch ? 0 : Math.min(2.85, site.range * .68);
  const ratio = Math.min(1, stop / Math.max(.001, Math.hypot(dx, dz)));
  const end = site.stop ?? { x: point.x + dx * ratio, z: point.z + dz * ratio };
  const path = planCourtyardWalk(player, end, obstacles, anchor);
  if (!path?.length || siteDistance(path.at(-1), site) > site.range) return null;
  return { site, path, cursor: 0, stuck: 0, x: player.x, z: player.z };
}

import { TRAINING } from './traveller-sports.js';
export function guideCourtyard(field, player, dt, reduced, obstacles, anchor) {
  const site = field.navigate === 'training' ? TRAINING : field.navigate === 'farm' ? field.windmill.target : field.navigate === 'ship' ? field.sites[0] : nextSite(field);
  let route = field.walk;
  if (route?.site !== site) route = field.walk = routeTo(site, player, obstacles, anchor);
  if (!route || route.stuck > .65) {
    field.walk = null;
    field.navigate = false;
    field.timer = 3;
    field.message = '前方通道受阻，请先移至开阔处再引导';
    return;
  }
  route.stuck = Math.hypot(player.x - route.x, player.z - route.z) < .001 ? route.stuck + dt : 0;
  route.x = player.x;
  route.z = player.z;
  const next = route.path[route.cursor];
  const dx = next.x - player.x, dz = next.z - player.z;
  const distance = Math.hypot(dx, dz);
  const delta = Math.min(dt * 5.2, distance);
  if (distance > .0001) {
    player.x += dx * delta / distance;
    player.z += dz * delta / distance;
  }
  const arriving = route.cursor === route.path.length - 1 && distance < 1.3;
  const angle = arriving ? site.type === 'farm' ? 0 : Math.atan2(player.x - site.x, player.z - site.z) : Math.atan2(-dx, -dz);
  const turn = Math.atan2(Math.sin(angle - player.yaw), Math.cos(angle - player.yaw));
  player.yaw += reduced ? turn : turn * (1 - Math.exp(-dt * 9));
  player.pitch = Math.max(-.12, Math.min(.08, player.pitch));
  if (distance <= delta + .001 && ++route.cursor === route.path.length) {
    if (site.type === 'farm') player.yaw = Math.round(player.yaw/(Math.PI*2)) * Math.PI*2;
    field.navigate = false;
    field.walk = null;
  }
}
