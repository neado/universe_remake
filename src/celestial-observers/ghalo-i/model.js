import { getStarSystemPreset } from '../../data/star-systems-catalog.js';

const giant = getStarSystemPreset('gargantua').planets.find(p=>p.id==='gargantua-halo');
const horizon = giant.moons.find(m=>m.id==='ghalo-i');

// Angular disk radii are represented on a flat, local sky plane. All quantities
// are illustrative and normalized by the giant's apparent radius.
export const model = Object.freeze({
  angularRadius: .36,
  displayMoonRadius: .20,
  halfTrack: 1.85,
  start: -.86,
});
export const tracks = Object.freeze({
  center: Object.freeze({ impact: .12, label: '穿过本影' }),
  graze: Object.freeze({ impact: .86, label: '掠过半影' }),
  miss: Object.freeze({ impact: 1.48, label: '擦肩未食' }),
});
const clamp = (n,lo,hi) => Math.max(lo, Math.min(hi,n));
export function directFraction(distance, radius = model.angularRadius) {
  if (!Number.isFinite(distance) || distance < 0 || !Number.isFinite(radius) || radius < 0 || radius > 1) throw new RangeError('Invalid sky-plane disk geometry');
  if (!radius) return distance < 1 ? 0 : 1;
  if (distance >= 1+radius) return 1;
  if (distance <= 1-radius) return 0;
  const d=distance, r=radius;
  const capA = Math.acos(clamp((d*d+r*r-1)/(2*d*r),-1,1))*r*r;
  const capB = Math.acos(clamp((d*d+1-r*r)/(2*d),-1,1));
  const radicand = (-d+r+1)*(d+r-1)*(d-r+1)*(d+r+1);
  return clamp(1-(capA+capB-.5*Math.sqrt(Math.max(0,radicand)))/(Math.PI*r*r),0,1);
}
export function sample(s, track, lamp) {
  const b=tracks[track]?.impact;
  if (!Number.isFinite(b) || !Number.isFinite(s) || !['finite','point'].includes(lamp)) throw new RangeError('Unknown eclipse setup');
  const x=clamp(s,-model.halfTrack,model.halfTrack), d=Math.hypot(x,b);
  const finite=directFraction(d), point=directFraction(d,0);
  const flux=lamp==='finite'?finite:point;
  return {x,b,finite,point,flux,state:flux===0?'umbra':flux===1?'clear':'penumbra'};
}
export function contactPositions(impact, radius) {
  if (!(Number.isFinite(impact)&&Number.isFinite(radius)&&radius>=0)) throw new RangeError('Invalid shadow boundary');
  const delta=radius*radius-impact*impact;
  if (delta<0) return [];
  const x=Math.sqrt(delta);
  return x>0?[-x,x]:[0];
}
export function isHorizonITarget(primary,system,raw) {
  const body=raw?.body ?? raw;
  return primary?.isMesh===true && primary.name==='grand-orbit-primary:ghalo-i'
    && system?.id==='gargantua' && system.isCatalogPreset!==false && !system.procedural
    && body?.id==='ghalo-i' && (raw?.id==null || raw.id===body.id)
    && raw?.parentId===giant.id && raw?.isMoon===true && !raw?.isStar && !raw?.procedural
    && !body.procedural && !body.isStar
    && [raw?.systemId,body.systemId].every(id=>id==null || id==='gargantua')
    && (body===horizon || ['name','color','radius','phase'].every(key=>body[key]===horizon[key]));
}
