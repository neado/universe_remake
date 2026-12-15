// A short, unpressurised, suit-on shuttle. No second copy of the survey,
// manual boarding, landing or orbit route. Distances are local terrain metres.
const radius = 2.8;
const seconds = { call: 3.8, stepOn: .94, ride: 4.8, stepOff: .8 };
const smooth = t => t * t * (3 - 2 * t);
const distance = (a,b) => Math.hypot(b.x - a.x, b.z - a.z);
const blend = (a,b,t) => ({ x: a.x + (b.x-a.x)*t, z: a.z + (b.z-a.z)*t });

export function createLunarLink(target, station, sites, ground, obstacles) {
  if (target?.id !== 'moon' || !target.isMoon || target.procedural || station?.archetype !== 'vacuum') return null;
  const ship = sites.find(s => s.type === 'ship' && s.active);
  const wing = station.wingAnchor;
  if (!ship || !wing) return null;
  const a = { x: ship.x + 2.3, z: ship.z - 7.7, name: '登陆坪' };
  const b = { x: wing.x - 4.2, z: wing.z + 3.6, name: '干涉站' };
  const length = distance(a,b);
  if (!(length > 12 && length < 28) || distance(a,ship) > ship.range) return null;
  // Offsets keep both exits beyond the coaming, and in range of the actual
  // ship and wing. Reject a route if a revised station obstructs the easement.
  const exits = [a,b].map(s => ({ x: s.x - 1.85, z: s.z }));
  if (distance(exits[0],ship) > ship.range || distance(exits[1],wing) >= 7.5) return null;
  let previous;
  for (let i=0; i<=64; i++) {
    const p = blend(a,b,i/64);
    const h = ground(p.x,p.z);
    if (!Number.isFinite(h) || (i && Math.abs(h - previous) > .65 * length/64)) return null;
    if (obstacles.some(o => distance(o,p) < o.r + 1.75)) return null;
    previous = h;
  }
  if (exits.some(e => obstacles.some(o => distance(o,e) < o.r + .56))) return null;
  return {
    stops:[a,b], exits, length, yaw:Math.atan2(a.x-b.x,a.z-b.z),
    phase:'idle', dock:0, dest:0, time:0, t:0, lift:0,
  };
}

export const occupied = link => !!link && link.phase !== 'idle' && link.phase !== 'call';
export const carriage = link => blend(link.stops[0], link.stops[1], link.t);

export function linkPrompt(link, player) {
  if (!link) return null;
  if (link.phase === 'arrived') return { text:'下车 · '+link.stops[link.dock].name };
  if (link.phase !== 'idle') {
    const left = Math.abs(link.dest-link.t)*link.length;
    const label = { call:'接驳车驶来', stepOn:'登车中', ride:'驶向'+link.stops[link.dest].name, stepOff:'下车中' };
    return { text:label[link.phase]+(left > .5 ? ' · '+Math.ceil(left)+' m' : ''), disabled:true };
  }
  const stop = link.stops.findIndex(s => distance(s,player) <= radius);
  if (stop < 0) return null;
  return { stop, text:stop === link.dock ? '接驳 · 去'+link.stops[1-stop].name : '呼叫月面接驳' };
}

export function useLunarLink(link, player, motion, reduced) {
  if (motion.airborne || motion.slide > 0 || motion.dash > 0 || player.jetpackHeight > .05) return false;
  const prompt = linkPrompt(link,player);
  if (!prompt || prompt.disabled) return false;
  link.time = 0;
  if (link.phase === 'arrived') link.phase = 'stepOff';
  else if (prompt.stop !== link.dock) {
    link.phase = 'call';
    link.dest = prompt.stop;
  } else {
    link.phase = 'stepOn';
    link.start = { x:player.x,z:player.z };
    link.dest = 1-link.dock;
    const delta = link.yaw + link.dock*Math.PI - player.yaw;
    link.turn = reduced ? 0 : Math.atan2(Math.sin(delta),Math.cos(delta));
  }
  return true;
}

// Do not use wall time; a suspended tab or pause must not complete a journey.
export function tickLunarLink(link, player, dt) {
  if (!link || !(dt>0) || !seconds[link.phase]) return;
  const { phase, dock, dest, stops } = link;
  const duration = seconds[phase];
  const before = smooth(link.time / duration);
  link.time = Math.min(duration,link.time+Math.min(.1,dt));
  const done = link.time >= duration, u = smooth(link.time/duration);
  if (phase === 'stepOn') {
    Object.assign(player,blend(link.start,stops[dock],u));
    player.yaw += link.turn * (u-before);
    link.lift = u;
    if (done) link.phase = 'ride';
  } else if (phase === 'stepOff') {
    Object.assign(player,blend(stops[dock],link.exits[dock],u));
    link.lift = 1-u;
    if (done) link.phase = 'idle';
  } else {
    link.t = dock + (dest-dock)*u;
    if (phase === 'ride') Object.assign(player,carriage(link));
    if (done) {
      link.dock = dest;
      link.phase = phase === 'call' ? 'idle' : 'arrived';
    }
  }
  if (done) link.time = 0;
}
