import { PLAYER_COLLISION_RADIUS } from './aurora-motion.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const valid = p => Number.isFinite(p?.x) && Number.isFinite(p?.z);
const EPS = 1e-6;

// Same walkable boundary as constrainWalk. Along a segment this quartic is
// convex. Locate its minimum instead of sampling the entire lawn every 8 cm.
function hitsGlass(a, b, center) {
  if (!center) return false;
  const x = (a.x - center.x) / 14.6, z = (a.z - center.z) / 6.76;
  const u = (b.x - a.x) / 14.6, v = (b.z - a.z) / 6.76;
  if (Math.min(x, x+u) > 1 || Math.max(x, x+u) < -1 ||
      Math.min(z, z+v) > 1 || Math.max(z, z+v) < -1) return false;
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; ++i) {
    const t = (lo + hi) * .5;
    if ((x + t*u) ** 3 * u + (z + t*v) ** 3 * v < 0) lo = t;
    else hi = t;
  }
  return (x + lo*u) ** 4 + (z + lo*v) ** 4 < 1 - EPS;
}

function clear(a, b, obstacles, center) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const len = dx*dx + dz*dz || 1;
  for (const o of obstacles) {
    const x = a.x - o.x, z = a.z - o.z;
    const t = Math.min(1, Math.max(0, -(x*dx + z*dz) / len));
    const radius = o.r + PLAYER_COLLISION_RADIUS;
    if ((x+t*dx) ** 2 + (z+t*dz) ** 2 < radius ** 2 - EPS) return false;
  }
  return !hitsGlass(a, b, center);
}

function ring(nodes, center, rx, rz, power, count) {
  const curve = n => Math.sign(n) * Math.abs(n) ** power;
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count;
    nodes.push({ x: center.x + rx * curve(Math.cos(a)), z: center.z + rz * curve(Math.sin(a)) });
  }
}

// Build a visibility graph once per guidance request, with a direct-path
// fast path. Recheck the final approach against the live survey radius.
export function planCourtyardWalk(start, target, obstacles = [], center) {
  if (!valid(start) || !valid(target) || !Array.isArray(obstacles)) return null;
  const solid = obstacles.filter(o => valid(o) && Number.isFinite(o.r) && o.r > 0);
  const goal = { x: target.x, z: target.z };
  if (!clear(start, start, solid, center)) return null;
  if (clear(start, goal, solid, center)) return [goal];
  const nodes = [start];
  for (const o of solid) {
    const r = (o.r + PLAYER_COLLISION_RADIUS + .07) / Math.cos(Math.PI / 16);
    ring(nodes, o, r, r, 1, 16);
  }
  if (center) ring(nodes, center, 15.22, 7.36, .5, 32);
  if (!clear(goal, goal, solid, center)) {
    const near = nodes.slice(1).filter(n => clear(n, n, solid, center) && distance(n, goal) < 3);
    if (!near.length) return null;
    Object.assign(goal, near.sort((a,b) => distance(a,goal) - distance(b,goal))[0]);
  }
  nodes.push(goal);
  const cost = nodes.map(() => Infinity), prev = new Map(), open = new Set([0]);
  cost[0] = 0;
  const score = i => cost[i] + distance(nodes[i], goal);
  while (open.size) {
    let best;
    for (const i of open) if (best === undefined || score(i) < score(best)) best = i;
    if (nodes[best] === goal) {
      const path = [];
      for (let i = best; i; i = prev.get(i)) path.push(nodes[i]);
      return path.reverse();
    }
    open.delete(best);
    for (let i = 1; i < nodes.length; ++i) {
      const next = cost[best] + distance(nodes[best], nodes[i]);
      if (cost[i] <= next || !clear(nodes[best], nodes[i], solid, center)) continue;
      cost[i] = next;
      prev.set(i, best);
      open.add(i);
    }
  }
  return null;
}
