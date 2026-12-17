// Snapshot model. Positions in planetary radii; no implicit conversion to catalog render units.
export const destination = Object.freeze({
  id:'dyson-ice-outpost', alias:'body:dyson-horizon:dyson-ice-outpost',
  entry:'atlas-orbit:dyson-ice-outpost', name:'戴森外轨 · 寒冰中继星',
});
export const R = 19800;
export const station = Object.freeze([0,0.81,0.85]);
export const rad = Math.PI/180;
const C = 299792.458; // km/s
export const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

// Nearest point on closed segment: grazing a sphere counts as a lost path.
export function link(a,b) {
  const d = b.map((x,i)=>x-a[i]);
  const len2 = dot(d,d);
  const t = len2 ? Math.max(0,Math.min(1,-dot(a,d)/len2)) : 0;
  const q = a.map((x,i)=>x+t*d[i]);
  const visible = dot(q,q)>1;
  const lengthKm = Math.sqrt(len2)*R;
  return { visible, lengthKm, delayMs:visible ? 2e3*lengthKm/C : null, clearanceKm:(Math.hypot(...q)-1)*R };
}
export function sound(phase) {
  if (!Number.isFinite(phase)) throw new RangeError('Expected a finite angle');
  const beacon = [2.7*Math.sin(rad*phase),0,2.7*Math.cos(rad*phase)];
  return { ...link(station,beacon), phase, beacon };
}

// First point reached by the outbound signal. Never draw a returned signal
// through the sphere even if the beacon itself is in the observer's sky.
export function trace(signal) {
  const d=signal.beacon.map((x,i)=>x-station[i]);
  const dd=dot(d,d);
  const t0=-dot(station,d)/dd;
  const closest=Math.max(0,Math.min(1,t0));
  const hit=signal.visible ? 1 : t0-Math.sqrt(Math.max(0,t0*t0-(dot(station,station)-1)/dd));
  const point=t=>station.map((x,i)=>x+t*d[i]);
  return {reach:hit, nearest:point(closest), end:point(hit)};
}
