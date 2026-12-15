import { placePads } from './aurora-motion.js';

// Scores follow simulated time, including time spent standing still after the
// first move. Keep the whole fastest run so every split has the same reference.
const sessionBests = new Map();
const start = { x: -5, z: -.1 };
function readBest(key, size) {
  const cached = sessionBests.get(key);
  try {
    const times = JSON.parse(globalThis.localStorage.getItem(key));
    if (Array.isArray(times) && times.length === size &&
        times.every((t,i) => Number.isFinite(t) && t > (times[i-1] ?? 0)) &&
        (!cached || times.at(-1) <= cached.times.at(-1))) {
      return { times, saved:true };
    }
  } catch { /* Private browsing or a damaged entry. */ }
  return cached ?? null;
}

export function createCourse(ground, worldSeed, returnPose) {
  const pads = placePads(ground);
  const key = 'atlas-drift.aurora.six.v1.' + worldSeed;
  const c = {
    pads, returnPose, key, index:0, time:0, running:false, splits:[],
    best:readBest(key, pads.length), newBest:false,
    step(dt, support, moving) {
      if (c.index >= pads.length || (!c.running && !moving)) return;
      c.running = true;
      c.time += dt;
      if (support !== pads[c.index]) return;
      c.splits.push(c.time);
      c.index++;
    },
  };
  return c;
}

export function finishCourse(c) {
  if (c.index !== c.pads.length || c.splits.length !== c.index) return;
  c.best = readBest(c.key, c.pads.length);
  if (c.best && c.best.times.at(-1) <= c.time) return;
  const times = c.splits.slice();
  let saved = false;
  try {
    globalThis.localStorage.setItem(c.key, JSON.stringify(times));
    saved = true;
  } catch { /* Keep the new record for this page even if storage is blocked. */ }
  c.best = { times, saved };
  sessionBests.set(c.key, c.best);
  c.newBest = true;
}

export function aimAtPad(player, pad) {
  player.yaw = Math.atan2(player.x - pad.x, player.z - pad.z);
  player.pitch = -.08;
}

// Call after clearing velocities and pending inputs. Height is relative to the
// terrain, not to the previous support surface.
export function recallCourse(c, player, ground) {
  const pad = c.pads[c.index - 1] ?? start;
  player.x = pad.x;
  player.z = pad.z;
  player.jetpackHeight = pad === start ? 0 : Math.max(0, pad.y - ground(pad.x, pad.z));
  if (c.pads[c.index]) aimAtPad(player, c.pads[c.index]);
}

export function courseReadout(c, p, m, ground) {
  const pad = c.pads[c.index];
  const best = c.best ? (c.best.saved ? '最佳 ' : '本页最佳 ') + c.best.times.at(-1).toFixed(2) + ' s' : '';
  if (!pad) {
    return { title:(c.newBest ? '新纪录' : '完成') + ' · ' + c.time.toFixed(2) + ' 秒',
      distance:'', hint:best + (c.best?.saved ? ' · 已保存在本机' : ' · 未写入本机') };
  }
  const dx = p.x - pad.x, dz = p.z - pad.z;
  const distance = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz) - p.yaw;
  const turn = Math.round(Math.atan2(Math.sin(angle), Math.cos(angle)) * 180 / Math.PI);
  const above = ground(p.x,p.z) + p.jetpackHeight >= pad.y - .07;
  const over = distance <= pad.r;
  const bearing = over ? (above ? '已在上方' : '向上跳') :
    Math.abs(turn) < 6 ? '正前方' : (turn > 0 ? '左转 ' : '右转 ') + Math.abs(turn) + '°';
  let hint = '疾跑起跳 · 空中再跳一次';
  if (m.airborne && over && above) hint = '松开跳跃，微调方向落台';
  else if (c.index && !m.airborne && p.jetpackHeight < .07) hint = '点回位返回上一座，计时继续';
  else if (c.index && c.best) {
    const diff = c.splits.at(-1) - c.best.times[c.index - 1];
    const split = Math.abs(diff) < .005 ? '到台持平' :
      '到台' + (diff < 0 ? '快 ' : '慢 ') + Math.abs(diff).toFixed(2) + ' s';
    hint = best + ' · ' + split;
  } else if (best) hint = best + ' · 挑战个人纪录';
  else if (c.index) hint = '分段 ' + (c.splits.at(-1) - (c.splits.at(-2) ?? 0)).toFixed(2) + ' s · 对准后起跳';
  return { title:'第 ' + (c.index + 1) + ' 台 · ' + bearing, distance:distance.toFixed(1) + ' m', hint };
}
