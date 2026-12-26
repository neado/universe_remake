// Two hand-flown waypoint routes over the local Earth watershed. Coordinates
// use earthFreeFlight manual.x/manual.z and absolute metres above the pad datum.
export const WIND_ROUTES = {
  ground: {
    name: '河谷低飞',
    points: [
      { name: '北岸出发', x: 0, z: -513, altitude: 36, radius: 45 },
      { name: '湖湾上空', x: 0, z: -1243, altitude: 44, radius: 55 },
      { name: '河谷深处', x: 0, z: -2293, altitude: 48, radius: 60 },
    ],
  },
  gallery: {
    name: '山口观测',
    points: [
      { name: '东侧转向', x: 600, z: -493, altitude: 120, radius: 55 },
      { name: '山前爬升', x: 2000, z: -843, altitude: 360, radius: 65 },
      { name: '山口鞍部', x: 3600, z: -993, altitude: 520, radius: 70 },
    ],
  },
};

const PAD = Object.freeze({ name: '停机坪', x: 0, z: 7, altitude: 0, radius: 10 });
const radiansToDegrees = 180 / Math.PI;
const signedDegrees = value => ((value + 180) % 360 + 360) % 360 - 180;

// Return guidance for the selected waypoint. Once a route has no remaining
// point, keep the cue aimed at the exact local pad used by earthHelmStatus.
export function windRouteCue(key, index, p) {
  const route = WIND_ROUTES[key];
  if (!route && key !== 'home') return null;

  const validIndex = !!route && Number.isInteger(index) && index >= 0 && index < route.points.length;
  const point = validIndex ? route.points[index] : PAD;
  const returning = !validIndex;
  const x = Number.isFinite(p?.x) ? p.x : 0;
  const z = Number.isFinite(p?.z) ? p.z : 7;
  const dx = point.x - x;
  const dz = point.z - z;
  const distance = Math.hypot(dx, dz);
  const bearing = distance < 1e-9
    ? 0
    : (Math.atan2(dx, -dz) * radiansToDegrees + 360) % 360;
  // Manual yaw is positive toward west. Negating it gives compass heading,
  // where positive bearing error means the waypoint lies to the pilot's right.
  const yaw = Number.isFinite(p?.yaw) ? p.yaw : 0;
  const error = signedDegrees(bearing + yaw * radiansToDegrees);
  const height = p?.height;
  const altitudeTolerance = 25;
  const padContact = returning
    && Number.isFinite(height)
    && height - (Number.isFinite(p?.groundHeight) ? p.groundHeight : point.altitude) < 2.2
    && Math.hypot(p?.vx ?? Infinity, p?.vy ?? Infinity, p?.vz ?? Infinity) < 2.8;
  const arrived = (returning ? distance < point.radius : distance <= point.radius)
    && (returning ? padContact : Number.isFinite(height)
      && Math.abs(height - point.altitude) <= altitudeTolerance);

  return {
    key,
    name: route?.name ?? '返航',
    point,
    index,
    total: route?.points.length ?? 0,
    distance,
    bearing,
    error,
    arrived,
    returning,
  };
}

// A route belongs to this manual session. Switching to home never erases
// a passed gate. Restore the book's preferred route only on taking the seat.
export function steerWindRoute(p,task,cycle=false) {
  const unlocked = Object.keys(WIND_ROUTES).filter(k=>task?.done[k]);
  const modes = ['home',...unlocked];
  const nav = p.nav ??= {key:unlocked.includes(task?.flight) ? task.flight : 'home',
    passed:{ground:0,gallery:0},complete:false};
  if(cycle) nav.key=modes[(modes.indexOf(nav.key)+1)%modes.length];
  const key=nav.key;
  let cue=windRouteCue(key,nav.passed[key]??0,p);
  if(cue.arrived && !cue.returning) {
    cue=windRouteCue(key,++nav.passed[key],p);
  }
  nav.complete=cue.returning && key!=='home' && cue.arrived;
  nav.switchable=unlocked.length>0;
  nav.cue=cue;
  return nav;
}


