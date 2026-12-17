// Argos II is a fictional catalogue satellite. Only dimensionless quantities
// are used. A projected local strip approximates a small arc of the ring.
export const target = Object.freeze({
  id:'card-ii', parentId:'carina-d', systemId:'carina', name:'Argos II',
  aliases:Object.freeze(['card-ii', 'moon:carina:card-ii', 'atlas-orbit:card-ii']),
  route:'atlas-orbit:card-ii', color:0xaabce0, displayRadius:.34, catalogPhase:1.9,
  provenance:'fictional'
});
const DEG = Math.PI / 180;
export const clamp = (x,lo,hi)=>Math.min(hi,Math.max(lo,x));
export const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const surface = (x,y)=>[x,y,Math.sqrt(Math.max(0,1-x*x-y*y))];

// azimuth and phase set the incident direction. The strip direction is
// perpendicular to the ray; changing the opening only changes attenuation,
// not a physical orbital ephemeris.
export function geometry({azimuth, phase, tilt}) {
  const a=azimuth*DEG, p=phase*DEG, t=tilt*DEG;
  const c=Math.cos(a), s=Math.sin(a), u=Math.cos(p), v=Math.sin(p);
  const k=Math.cos(t), h=Math.sin(t);
  return {light:[c*v,s*v,u], axis:[-s*k+c*u*h,c*k+s*u*h,-v*h]};
}

export const halfWidth = .61;
const ramp = x=> {const t=clamp(x,0,1); return t*t*(3-2*t);};
const ring = (x,a,b,w=.012)=>ramp((x-a)/w)*ramp((b-x)/w);
// Optical-depth bands intentionally invented, not Cassini samples.
function opacity(x) {
  const minor=.032*Math.sin(266*x)+.065*Math.sin(97*x)+.035*Math.cos(175*x);
  const lace=.5+.5*Math.cos(132*x+.7*Math.sin(46*x));
  return ring(x,-.97,-.73)*(.09+.07*lace)
    + ring(x,-.68,-.397)*(.42+minor+.13*lace)
    + ring(x,-.31,.295)*(.98+.32*Math.cos(12*x)+minor+.18*lace)*(1-.8*ring(x,.12,.155,.004))
    + ring(x,.417,.832)*(.38+.14*Math.sin(29*x)+minor)*(1-.96*ring(x,.66,.7,.006))
    + ring(x,.9,.946)*(.21+.07*lace);
}
export const samples = 2048;
export const depthTable = Uint8Array.from({length:samples},(_,i)=>
  Math.round(255*clamp(opacity(i*2/(samples-1)-1),0,2)/2));
// Match GPU R8 texel-centre interpolation, including transparent edges.
export function depthAt(x) {
  const u=clamp((x+1)*.5,0,1)*(samples-1);
  const i=Math.floor(u), t=u-i;
  return 2/255*((1-t)*depthTable[i]+t*depthTable[Math.min(samples-1,i+1)]);
}
export function transmission(tau, opening) {
  if(!(tau>=0 && Number.isFinite(tau)) || !(opening>=1 && opening<=90)) throw RangeError('bad optical path');
  return Math.exp(-tau/Math.sin(opening*DEG));
}
export function measure(scene, point=scene.point) {
  const {axis,light}=geometry(scene), n=surface(...point);
  const offset=dot(n,axis), incidence=Math.max(0,dot(n,light));
  const tau=depthAt((offset-scene.shift)/halfWidth);
  const T=transmission(tau,scene.opening);
  return {tau,T,offset,incidence,flux:T*incidence};
}
// Each stop has its own viewpoint, lighting geometry and detector location.
// Position is in viewport fractions, radius in units of the short edge.
export const stops = Object.freeze([
  {title:'初入环影', label:'FIRST LIGHT', note:'从亮缘向内取样，比较环带与间隙的透光率。', phase:36, azimuth:148, tilt:12, opening:28, shift:-.14, yaw:23, radius:.41, centre:[.48,.50], point:[-.32,.23], mode:0},
  {title:'西缘细环', label:'FRINGE', note:'外侧细环在低开角下也能截去部分直射光。', phase:69, azimuth:163, tilt:-32, opening:11, shift:-.53, yaw:84, radius:.65, centre:[.61,.28], point:[-.65,.46], mode:0},
  {title:'穿过主带', label:'UMBRA', note:'把探针移过密环；暗部仍保留示意性环境光。', phase:43, azimuth:101, tilt:46, opening:47, shift:-.5, yaw:219, radius:.84, centre:[.44,.30], point:[.1,.35],mode:0},
  {title:'明隙剖面', label:'WINDOW', note:'伪彩编码透光率。主带与外环之间留有亮窗。', phase:24, azimuth:205, tilt:-28, opening:20, shift:.11, yaw:152, radius:.50, centre:[.48,.45], point:[.13,-.06],mode:1},
  {title:'远侧弯月', label:'NIGHT PASS', note:'即使透光率很高，夜侧也收不到直射光。', phase:119, azimuth:27, tilt:18, opening:33, shift:.12, yaw:165, radius:.385, centre:[.53,.52], point:[.15,-.15],mode:0},
  {title:'断崖斜照', label:'SCARP', note:'细看掠射光下的断壁。裂隙为合成地貌，不是水冰证据。', phase:80, azimuth:60, tilt:-12, opening:64, shift:.42, yaw:318, radius:1.11, centre:[.28,.07], point:[.26,.40],mode:0},
  {title:'南极光栅', label:'SOUTH GRID', note:'旋转视角，读出主带内细窄缺口形成的透光峰。', phase:59, azimuth:259, tilt:30, opening:15, shift:.02, yaw:291, radius:.75, centre:[.56,.84], point:[.31,-.49],mode:1},
  {title:'离影回望', label:'EGRESS', note:'移开投影，在无遮挡的向阳面建立参照。', phase:53, azimuth:222, tilt:-9, opening:35, shift:-1.60, yaw:103, radius:.36, centre:[.57,.54], point:[-.53,-.28], mode:0},
].map(s=>Object.freeze({...s,point:Object.freeze(s.point),centre:Object.freeze(s.centre)})));

export function pick(scene,w,h,left,top) {
  const radius = scene.radius*Math.min(w,h);
  const x=(left-w*scene.centre[0])/radius;
  const y=((1-scene.centre[1])*h-top)/radius;
  return x*x+y*y<.999 ? [x,y] : null;
}
