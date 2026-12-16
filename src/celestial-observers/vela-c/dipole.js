// An ideal vacuum dipole around a unit-radius sphere. The 59° and 0.30 R
// teaching preset is Uranus-inspired, not a model of Vela c or a Uranus field fit.
const rad=Math.PI/180;
export const DIPOLE_PRESET=Object.freeze({tilt:59,phase:38,offset:.30,L:2.62,meridian:.92});
export const OBSERVER_ELEVATION=17;
const bounded=(n,lo,hi,f)=>Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):f;
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const norm=a=>Math.hypot(...a);
export const axisZ=Object.freeze([0,0,1]);
export function dipoleFrame(tilt,phase,offset=0) {
  const t=bounded(tilt,0,75,DIPOLE_PRESET.tilt), p=Number.isFinite(phase)?((phase%360)+360)%360:DIPOLE_PRESET.phase;
  const d=bounded(offset,0,.3,0), a=t*rad,b=p*rad;
  const st=Math.sin(a), ct=Math.cos(a),s=Math.sin(b),c=Math.cos(b);
  return {tilt:t,phase:p,offset:d,center:[0,0,d],
    m:[st*c,st*s,ct], u:[ct*c,ct*s,-st], v:[-s,c,0]};
}
export function fieldPoint(frame,L,theta,longitude) {
  const s=Math.sin(theta),c=Math.cos(theta),l=s*L*s, x=l*s*Math.cos(longitude),y=l*s*Math.sin(longitude),z=l*c;
  return frame.u.map((el,i)=>frame.center[i]+x*el+y*frame.v[i]+z*frame.m[i]);
}
function intersect(frame,L,longitude,side) {
  // The chosen closed shell is outside the planet at its local equator
  // and inside the planet at each pole. Follow each leg to |position|=1.
  let lo=0,hi=Math.PI/2;
  for(let i=0;i<52;i++){
    const mid=(lo+hi)/2,angle=side===0?mid:Math.PI-mid;
    if(norm(fieldPoint(frame,L,angle,longitude))<1)lo=mid;else hi=mid;
  }
  const theta=side===0?(lo+hi)/2:Math.PI-(lo+hi)/2;
  const position=fieldPoint(frame,L,theta,longitude);
  return {theta,position,latitude:Math.asin(Math.max(-1,Math.min(1,position[2])))/rad};
}
export function fieldLine(frame,L,longitude,count=81) {
  const north=intersect(frame,L,longitude,0),south=intersect(frame,L,longitude,1);
  return { north,south,points:Array.from({length:count},(_,i)=>fieldPoint(frame,L,
    north.theta+(south.theta-north.theta)*i/(count-1),longitude)) };
}
export const camera=Object.freeze([0,-Math.cos(OBSERVER_ELEVATION*rad),Math.sin(OBSERVER_ELEVATION*rad)]);
const up=[0,Math.sin(OBSERVER_ELEVATION*rad),Math.cos(OBSERVER_ELEVATION*rad)];
export function project(world) {
  const x=world[0],y=dot(world,up),depth=dot(world,camera);
  return {x,y,depth,hidden:depth<0&&x*x+y*y<1-1e-9};
}
