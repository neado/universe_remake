import { getStarSystemPreset } from '../../data/star-systems-catalog.js';
const target=getStarSystemPreset('gargantua').planets.find(x=>x.id==='gargantua-halo');
export const haloDefaults=Object.freeze({phase:90,g:.72});
export function isHaloRingTarget(primary,system,raw) {
  const body=raw?.body ?? raw;
  return primary?.isMesh===true && primary.name==='grand-orbit-primary:gargantua-halo'
    && system?.id==='gargantua' && system.isCatalogPreset!==false && !system.procedural
    && body?.id===target.id && (raw?.id==null || raw.id===target.id)
    && ![raw?.isMoon,raw?.isStar,raw?.procedural,raw?.parentId,body.isMoon,body.isStar,
        body.procedural,body.parentId].some(Boolean)
    && [raw?.systemId,body.systemId].every(x=>x==null || x==='gargantua')
    && (body===target || ['name','kind','color','radius','hasRing'].every(key=>body[key]===target[key]));
}
const RAD=Math.PI/180;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,Number.isFinite(x)?x:l));
export function haloScatter(phaseAngle,g) {
  const phase=clamp(phaseAngle,0,180),bias=clamp(g,0,.78);
  // Astronomical phase is source–particle–observer; the scattering
  // deflection is between incoming and outgoing rays (its supplement).
  const deflection=180-phase, cosine=Math.cos(deflection*RAD);
  const enhancement=(1-bias*bias)/(1+bias*bias-2*bias*cosine)**1.5;
  return {phase,g:bias,deflection,enhancement};
}
