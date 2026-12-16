import { getStarSystemPreset } from '../../data/star-systems-catalog.js';

const parent = getStarSystemPreset('gargantua').planets.find(body=>body.id==='gargantua-mann');
const moon = parent.moons.find(body=>body.id==='mann-i');
export const maxGlaciesEccentricity=.35;
export const glaciesDefaults=Object.freeze({eccentricity:.18,phase:0});
export function isGlaciesTideTarget(primary,system,raw) {
  const body=raw?.body ?? raw;
  return primary?.isMesh === true && primary.name==='grand-orbit-primary:mann-i'
    && system?.id==='gargantua' && system.isCatalogPreset!==false && !system.procedural
    && body?.id==='mann-i' && (raw?.id==null || raw.id===body.id)
    && raw?.parentId===parent.id && raw?.isMoon===true && !raw?.isStar && !raw?.procedural
    && !body.procedural && !body.isStar
    && [raw?.systemId,body.systemId].every(id=>id==null || id==='gargantua')
    && (body===moon || ['name','color','radius','phase'].every(key=>body[key]===moon[key]));
}

const clamp=(x,max)=>Math.min(max,Math.max(0,Number.isFinite(x)?x:0));
// Two-body ellipse, mean anomaly proportional to elapsed time. The model's
// relative instantaneous tidal gradient is not a full stress tensor, heat,
// crack displacement, mass, internal structure, or plume model.
export function sampleGlaciesTide(eccentricity, phase) {
  const e=clamp(eccentricity,maxGlaciesEccentricity), t=clamp(phase,1);
  const M=2*Math.PI*t;
  let E=M;
  for(let i=0;i<8;i++) E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  const x=Math.cos(E)-e,y=Math.sqrt(1-e*e)*Math.sin(E),r=1-e*Math.cos(E);
  return {e,t,meanAnomaly:M,eccentricAnomaly:E,x,y,r,
    gradient:1/(r*r*r),periApoRatio:((1+e)/(1-e))**3};
}
