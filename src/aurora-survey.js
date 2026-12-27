import { hashSeed } from './world-data.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const TAU = Math.PI * 2;
export const GLYPHS = ['潮', '星', '岚'];
export function siteDistance(player, marker) {
  const point = marker.hatch ?? marker;
  return Math.hypot(player.x - point.x, player.z - point.z);
}
const suffix = ['echo', 'ray', 'warden', 'dawn'];

/** 太阳系已知全部行星、矮行星与卫星 ID：地表严格不生成外星生物，仅部署人造科研设施 */
export const SOLAR_SYSTEM_WORLD_IDS = Object.freeze(new Set([
  'sol', 'mercury', 'venus', 'earth', 'moon', 'mars', 'phobos', 'deimos',
  'jupiter', 'io', 'europa', 'ganymede', 'callisto',
  'saturn', 'mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus',
  'uranus', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon',
  'neptune', 'proteus', 'triton', 'nereid',
  'pluto', 'charon', 'ceres',
]));

/**
 * 判断指定目标或 seed 是否属于太阳系天体。
 * - 太阳系天体返回 true（地表仅设人造物体，不设外星生物）；
 * - 系外恒星系天体及程序系外行星返回 false（可设原生外星生态生物）。
 */
export function isSolarSystemWorld(targetOrSeed) {
  if (!targetOrSeed) return false;
  if (typeof targetOrSeed === 'object') {
    if (targetOrSeed.systemId && String(targetOrSeed.systemId).toLowerCase() !== 'sol') return false;
    if (targetOrSeed.id && SOLAR_SYSTEM_WORLD_IDS.has(String(targetOrSeed.id).toLowerCase())) return true;
    if (targetOrSeed.visualBody?.id && SOLAR_SYSTEM_WORLD_IDS.has(String(targetOrSeed.visualBody.id).toLowerCase())) return true;
    if (targetOrSeed.seed) return isSolarSystemWorld(targetOrSeed.seed);
    return targetOrSeed.systemId === 'sol';
  }
  const text = String(targetOrSeed).trim().toLowerCase();
  if (!text) return false;
  if (SOLAR_SYSTEM_WORLD_IDS.has(text)) return true;
  const parts = text.split(':');
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    const seg = parts[i].trim();
    if (!seg) continue;
    if (SOLAR_SYSTEM_WORLD_IDS.has(seg)) return true;
    // 兼容类似 "mars-false" / "earth-true" 的探针测试 seed
    const base = seg.split('-')[0];
    if (i === 0 && parts.length === 1 && SOLAR_SYSTEM_WORLD_IDS.has(base)) return true;
  }
  return false;
}

export function createSurvey(target, discoveries) {
  const hash = hashSeed(target.seed);
  const prefix = 'aurora-' + hash.toString(36) + '-';
  const reflected = hash % 2;
  const phase = (hash >>> 2) % 3;
  const order = [phase, (phase + 1 + reflected) % 3, (phase + 2 - reflected) % 3];
  const solarOnly = isSolarSystemWorld(target);
  let step = 0;
  while (step < suffix.length && discoveries.has(prefix + suffix[step])) step++;
  const sites = [
    { type: 'ship', visualKind: 'ship', name: '登陆舰', x: 0, z: 7, range: 10 },
    {
      type: 'ray',
      visualKind: solarOnly ? 'ground-observation-site' : 'ray',
      name: solarOnly ? '风场观测基点' : '星纱鳐',
      x: -5.3,
      z: -11.8,
      range: 5.3,
    },
    {
      type: 'warden',
      visualKind: solarOnly ? 'ground-observation-site' : 'warden',
      name: solarOnly ? '地表取样盘' : '曜甲兽',
      x: 6.6,
      z: -13,
      range: 5.8,
    },
    { type: 'relay', visualKind: 'relay', name: '光穹中枢', x: 3, z: -23, range: 4.6 },
  ].map(m => ({ ...m, id: prefix + m.type, homeX: m.x, homeZ: m.z, active: true }));
  return {
    prefix, step, sites, order, solarOnly,
    companion: false, match: 0, syncing: false, navigate: false,
    timer: 0, elapsed: 0, scan: 0, message: '', flash: 0,
  };
}

export function nextSite(field) {
  return field.sites[field.step === 4 ? 0 : Math.max(1, field.step)];
}

export function surveyText(field, player) {
  const site = nextSite(field);
  const d = siteDistance(player, site);
  const near = d <= site.range;
  const solar = Boolean(field.solarOnly);
  const title = solar
    ? ['唤醒失联前哨', '读取风场观测基点', '记录地表取样盘', '点亮光穹中枢', '前哨已重启'][field.step]
    : ['唤醒失联前哨', '追踪星纱鳐', '接触曜甲兽', '点亮光穹中枢', '前哨已重启'][field.step];
  let hint = field.step === 0
    ? (solar ? '扫描周围，标出地表观测位置' : '扫描周围，寻找两道生命信号')
    : field.step === 4 ? '双生回路已接通，返回登陆舰可升空'
    : near ? (field.step === 3 ? '连接中枢，按回声顺序调谐' : (solar ? '在近距离读取地表观测数据' : '在近距离记录它的生命频谱'))
    : '跟随地面光标，接近' + site.name;
  if (field.timer > 0) hint = field.message;
  const action = field.step === 0 ? '扫描' : !near ? (field.navigate ? '停止引导' : '自动前往')
    : (solar ? ['扫描', '读取风场', '记录样本', '连接中枢', '登舰'] : ['扫描', '采集回声', '建立共鸣', '连接中枢', '登舰'])[field.step];
  return { title, hint, action, near, distance: Math.round(d), site };
}

function feedback(field, message) {
  field.message = message;
  field.timer = 2.7;
}

function complete(field, save) {
  const solar = Boolean(field.solarOnly);
  const names = solar
    ? ['双生观测坐标', '风场基点 · 近地风谱', '取样盘 · 表层岩谱', '光穹前哨复苏']
    : ['双生信号', '星纱鳐 · 翼膜频谱', '曜甲兽 · 晶壳频谱', '光穹前哨复苏'];
  const notes = solar
    ? ['两处地表观测点已标出', '已记录近地风谱，前往另一处观测点', '地表样本数据已配对，连接前方中枢', '光穹上线，新勘测记录已写入档案']
    : ['两道生命信号已标出', '已采集翼膜频谱，寻找另一道回声', '双频已配对，连接前方中枢', '光穹上线，新的回声已写入档案'];
  if (field.step >= suffix.length) return;
  const index = field.step;
  save(field.prefix + suffix[index], '远征', names[index]);
  field.step++;
  field.scan = 1;
  field.navigate = false;
  field.syncing = false;
  field.flash = 1;
  feedback(field, notes[index]);
}

export function surveyAction(field, player, action, save) {
  if (action === 'companion') {
    if (field.solarOnly) return;
    if (field.step !== 4) return;
    field.companion = !field.companion;
    const label = field.solarOnly ? '勘测浮游艇' : '星纱鳐';
    feedback(field, field.companion ? `${label}伴飞中，悬跃耗能减半` : `${label}已返回待命位`);
    return;
  }
  if (action === 'scan') {
    field.scan = 1;
    if (field.step === 0) complete(field, save);
    else feedback(field, field.step === 4 ? '光穹运行稳定 · 信标指向登陆舰' : nextSite(field).name + ' · 信号锁定');
    return;
  }
  if (action === 'close') { field.syncing = false; return; }
  if (action === 'home') {
    field.walk = null;
    field.navigate = field.navigate === 'ship' ? false : 'ship';
    field.syncing = false;
    return;
  }
  const site = nextSite(field);
  const close = siteDistance(player, site) <= site.range;
  if (field.syncing && Number.isInteger(action)) {
    if (!close || field.step !== 3) { field.syncing = false; return; }
    if (field.order[field.match] === action) {
      field.match++;
      if (field.match === field.order.length) complete(field, save);
    } else {
      field.match = 0;
      feedback(field, '相位不符，按左至右的回声顺序重试');
    }
    return;
  }
  if (action !== 'use' || field.syncing) return;
  if (field.step === 0) return surveyAction(field, player, 'scan', save);
  if (!close) { field.navigate = field.navigate === 'site' ? false : 'site'; return; }
  field.navigate = false;
  if (field.step === 4) return 'board';
  if (field.step === 3) { field.syncing = true; field.match = 0; field.timer = 0; return; }
  complete(field, save);
}

export function advanceSurvey(field, player, dt, manual, reduced) {
  if (dt <= 0) return;
  field.elapsed += dt;
  field.timer = Math.max(0, field.timer - dt);
  field.scan = Math.max(0, field.scan - dt * .38);
  field.flash = Math.max(0, field.flash - dt * .65);
  const t = reduced ? 0 : field.elapsed;
  const [, ray, warden] = field.sites;
  if (field.solarOnly) {
    // Solar-System targets are fixed, terrain-level observation sites.
    ray.x = ray.homeX;
    ray.z = ray.homeZ;
    ray.lift = 0;
    warden.x = warden.homeX;
    warden.z = warden.homeZ;
    field.companion = false;
  } else {
    // Keep native exoplanet fauna close enough for a biological survey.
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const aimX = field.companion ? player.x + 3.4 * cos - 6.5 * sin : ray.homeX;
    const aimZ = field.companion ? player.z - 3.4 * sin - 6.5 * cos : ray.homeZ;
    const wander = field.courtyard && !field.companion ? .19 : 1;
    const dxRay = aimX + Math.sin(t * .51) * 1.15 * wander - ray.x;
    const dzRay = aimZ + Math.sin(t * .27 + .8) * .88 * wander - ray.z;
    const gain = Math.min(1 - Math.exp(-dt * 3.5), 14 * dt / Math.max(.01, Math.hypot(dxRay, dzRay)));
    ray.x += dxRay * gain;
    ray.z += dzRay * gain;
    ray.yaw = Math.atan2(dxRay, dzRay);
    ray.lift = (ray.lift ?? 0) + ((field.companion ? player.jetpackHeight ?? 0 : 0) - (ray.lift ?? 0)) * gain;
    warden.x = warden.homeX + (field.courtyard ? 0 : Math.cos(t * .35) * .76);
    warden.z = warden.homeZ + (field.courtyard ? 0 : Math.sin(t * .4) * .85);
  }
  if (manual) field.navigate = false;
  if (field.syncing && siteDistance(player, field.sites[3]) > field.sites[3].range) field.syncing = false;
  if (!field.navigate) { field.walk = null; return; }
  if (field.courtyard) return; // The courtyard controller follows a collision-tested path.
  const site = field.navigate === 'ship' ? field.sites[0] : nextSite(field);
  const dx = site.x - player.x, dz = site.z - player.z;
  const distance = Math.hypot(dx, dz);
  const stop = site.type === 'ship' ? 6.6 : site.range * .65;
  const delta = Math.min(6.8 * dt, Math.max(0, distance - stop));
  const goal = Math.atan2(-dx, -dz);
  const spin = ((goal - player.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
  player.yaw += reduced ? spin : spin * (1 - Math.exp(-dt * 6));
  player.pitch = clamp(player.pitch, -.12, .08);
  if (distance <= stop + .04) { field.navigate = false; return; }
  player.x += dx / distance * delta;
  player.z += dz / distance * delta;
}
