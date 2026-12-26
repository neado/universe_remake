// One source of dimensions for scene geometry, approach paths and boot contact.
// Coordinates here are metres relative to the courtyard, not the landing pad.
export const SERVICE = {
  ground: { x:-1.68, z:-24.7 },
  pads: [
    { x:2.55, z:-27.6, y:1.05, r:1.44 },
    { x:2.55, z:-31.4, y:2.14, r:1.44 },
    { x:2.55, z:-35.2, y:3.23, r:1.56 },
  ],
};
export const WIND_ID = 'farm:windmill:';
export const BEATS = [1, 0, 2];
export const VANE_DEGREES = 24;
const near = (p, s) => Math.hypot(p.x-s.x, p.z-s.z) <= s.range;
export const routeTitle = key => key === 'ground' ? '沿渠检修' : '高处校准';

export function createWindmillTask(ids) {
  // The optional second route is a separate field note, never a prerequisite.
  // The legacy prototype also wrote "fixed" and "observation" as discoveries.
  const done = { ground:ids.has(WIND_ID+'ground'), gallery:ids.has(WIND_ID+'gallery') };
  const fixed = done.ground || done.gallery;
  let flight = done.ground ? 'ground' : done.gallery ? 'gallery' : null;
  if (done.ground && done.gallery) {
    for (const id of ids) {
      if (id === WIND_ID+'ground' || id === WIND_ID+'gallery') flight = id.slice(WIND_ID.length);
    }
  }
  return {
    observed: fixed || ids.has(WIND_ID+'observation'), fixed, done, flight,
    focus:null, puzzle:null, silent:null, zone:null, pad:-1, safe:-1,
    match:0, angle:0, listen:0, light:-1, flash:0, message:'', age:0,
    book:false, target:null, sites:null, pads:[],
  };
}

export function bindWindmill(task, info) {
  if (!task || !info?.anchor || task.anchor === info.anchor) return;
  const { x, z } = task.anchor = info.anchor;
  const base = info.ground(x,z);
  const local = (spec, name, range) => ({ ...spec, name, range, x:x+spec.x, z:z+spec.z, type:'farm' });
  task.pads = SERVICE.pads.map((pad,i) => ({
    ...local(pad, '检修台 '+(i+1), pad.r), y:base + pad.y, lift:pad.y,
  }));
  const cabinet = local(SERVICE.ground, '水渠检修柜', 2.45);
  cabinet.height = 1.06;
  task.supports = task.pads.concat(info.training?.pads ?? []);
  const launch = local({ x:SERVICE.pads[0].x, z:-23.8 }, '浮台起跳点', 1.65);
  // Both walks finish on the approach side, facing the first interaction.
  cabinet.stop = { x:cabinet.x, z:cabinet.z+1.72 };
  launch.stop = { x:launch.x, z:launch.z+.02 };
  const instrument = task.pads.at(-1);
  task.sites = { ground:cabinet, gallery:launch,
    vane:{ x:instrument.x + instrument.r*.78, z:instrument.z-.3, height:instrument.lift+.44, type:'farm' } };
}

export function windmillZone(task, room, p, m) {
  if (!task?.sites || p.flying || m.airborne) return null;
  if (room) return room === 'observe' ? 'window' : null;
  const height = p.jetpackHeight ?? 0;
  if (height < .18) {
    if (near(p,task.sites.ground)) return 'ground';
    if (near(p,task.sites.gallery)) return 'launch';
  }
  const i = task.pads.findIndex(pad => near(p,pad) && Math.abs(height - pad.lift) < .13);
  return i < 0 ? null : i === task.pads.length-1 ? 'gallery' : 'pad'+i;
}

export function leaveWindmill(field, dismiss = false) {
  const t = field?.windmill;
  if (!t) return;
  if (field.navigate === 'farm') field.navigate = false;
  if (field.walk?.site?.type === 'farm') field.walk = null;
  t.silent = dismiss ? t.zone : null;
  t.focus = t.puzzle = t.target = null;
  t.match = t.listen = t.flash = 0;
  t.light = t.safe = -1;
  t.book = false;
}

export function trackWindmill(field, key) {
  const t = field.windmill;
  leaveWindmill(field);
  t.focus = key;
  t.target = t.sites[key];
  field.walk = null;
  field.navigate = 'farm';
}

export function countRoutes(t) {
  return Number(t.done.ground) + Number(t.done.gallery);
}

export function windmillHint(t, message, seconds=2.4) {
  t.message = message;
  t.flash = seconds;
}

export function tickWindmill(field, room, p, m, dt) {
  const t = field.windmill;
  if (!t?.sites) return;
  const prev = t.zone;
  t.zone = windmillZone(t,room,p,m);
  if (t.zone !== prev) t.silent = null;
  if (t.puzzle && t.puzzle !== t.zone) leaveWindmill(field);
  t.pad = t.zone === 'gallery' ? 2 : t.zone?.startsWith('pad') ? Number(t.zone.at(-1)) : -1;
  if (t.pad >= 0) t.safe = t.pad;
  if (field.navigate === 'ship' || field.syncing || field.training) {
    if (t.focus || t.puzzle) leaveWindmill(field);
    return;
  }
  t.age += dt;
  t.flash = Math.max(0,t.flash-dt);
  t.light = -1;
  if (t.puzzle === 'ground') {
    t.listen += dt;
    const beat = Math.floor(t.listen / .58);
    if (beat < BEATS.length && t.listen % .58 < .4) t.light = BEATS[beat];
  }
  // Hold the existing raised-book pose while the player reads and responds.
  t.book = Boolean(t.puzzle || t.focus === 'map');
  if (t.book && !m.reading && !m.airborne && m.speed < .5 && m.sprint < .45) {
    m.gesture = t.puzzle ? 'tune' : 'scan';
    m.gestureTime = Math.min(.39,(m.gestureTime || 0)+dt);
  }
}

export function startWindmillRead(field,p,m,kind) {
  const t = field.windmill;
  if (!t?.zone || field.syncing || field.training || p.flying || m.reading ||
      m.airborne || m.slideLeft > 0 || m.dashLeft > 0 || m.sprint > .5) return false;
  if (kind === 'fix' && (t.puzzle !== t.zone || !t.observed || t.done[t.zone])) return false;
  const site = t.zone === 'ground' ? t.sites.ground : t.zone === 'gallery' ? t.sites.vane : null;
  field.navigate = false;
  field.walk = null;
  m.reading = { action:{ windmill:kind, zone:t.zone }, step:field.step };
  m.gesture = kind === 'fix' ? 'tune' : 'scan';
  m.readTarget = site;
  m.gestureTime = 0;
  return true;
}

// Returned commands are committed by tickReading on hand contact. Recheck
// the exact station and floor after the animation, including a walk-away.
export function commitWindmillRead(field, action, record) {
  const t = field.windmill;
  if (!t || !action.zone || action.zone !== t.zone || field.syncing || field.training) return null;
  const key = t.zone;
  if (action.windmill === 'inspect') {
    if (!t.observed && !record(WIND_ID+'observation','任务线索','停转的风车 · 风向偏转 24°',key)) return 'error';
    t.observed = true;
    t.focus = 'map';
    t.puzzle = null;
    return 'inspect';
  }
  if (action.windmill !== 'fix' || !t.observed || t.puzzle !== key || t.done[key]) return null;
  if (key === 'ground' ? t.match !== BEATS.length : key !== 'gallery' || t.angle !== VANE_DEGREES) return null;
  if (!record(WIND_ID+key,'航线',key === 'gallery' ? '风向标 · 山口观测' : '水渠 · 河谷低飞',key)) {
    t.match = 0;
    return 'error';
  }
  if (!t.fixed) record(WIND_ID+'fixed','任务完成','风车已恢复',key);
  t.done[key] = t.fixed = true;
  t.flight = key;
  leaveWindmill(field);
  t.focus = 'map';
  return key;
}

export function beginCalibration(t, key) {
  if (!t.observed || t.done[key] || (key !== 'ground' && key !== 'gallery') || t.zone !== key) return false;
  t.puzzle = t.focus = key;
  t.angle = t.match = t.listen = t.flash = 0;
  t.light = -1;
  return true;
}

export function calibrate(t, digit) {
  if (!t.puzzle || t.puzzle !== t.zone || ![0,1,2].includes(digit)) return 'ignore';
  if (t.puzzle === 'ground') {
    if (t.match === BEATS.length) return 'ready';
    if (digit !== BEATS[t.match]) {
      t.match = t.listen = 0;
      windmillHint(t,'节拍不符，听完三拍再试',1.7);
      return 'retry';
    }
    t.flash = 0;
    return ++t.match === BEATS.length ? 'ready' : 'progress';
  }
  if (digit === 1) {
    if (t.angle === VANE_DEGREES) return 'ready';
    windmillHint(t,'刻线还没重合，调到 +24° 再锁定');
    return 'retry';
  }
  t.angle = Math.min(48,Math.max(-48,t.angle+(digit-1)*6));
  t.flash = 0;
  return 'progress';
}
