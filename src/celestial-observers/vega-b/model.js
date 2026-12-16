import { getStarSystemPreset } from '../../data/star-systems-catalog.js';

const target = getStarSystemPreset('vega').planets.find(p=>p.id==='vega-b');
export function isVegaBCloudTarget(primary,system,raw) {
  const body=raw?.body ?? raw;
  return primary?.isMesh === true && primary.name==='grand-orbit-primary:vega-b'
    && system?.id==='vega' && system.isCatalogPreset!==false && !system.procedural
    && body?.id==='vega-b' && (raw?.id==null || raw.id==='vega-b')
    && [raw?.systemId,body.systemId].every(id=>id==null || id==='vega')
    && ![raw?.procedural,raw?.isMoon,raw?.isStar,raw?.parentId,
         body.procedural,body.isMoon,body.isStar,body.parentId].some(Boolean)
    && (body===target || ['name','kind','material','color','realRadiusKm'].every(key=>body[key]===target[key]));
}

export const vegaBCloudRange=Object.freeze({minUm:7.2,maxUm:10.4,featureUm:8.6});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,Number.isFinite(x)?x:a));
// One collimated ray along one illustrative limb path; an educational optical
// depth, not the disk-integrated Vega b or WASP-17 b transit depth. The shape,
// strength, and width of the Gaussian are arbitrary; only the real analogue's
// feature location is borrowed. No iron, pressure, or condensate retrieval.
export function sampleVegaBChord(wavelengthUm,relativeQuartz) {
  const wavelength=clamp(wavelengthUm,vegaBCloudRange.minUm,vegaBCloudRange.maxUm);
  const quartz=clamp(relativeQuartz,0,1);
  const continuum=.125+.034*(10.4-wavelength);
  const feature=.89*quartz*Math.exp(-.5*((wavelength-vegaBCloudRange.featureUm)/.255)**2);
  const transmitted=Math.exp(-(continuum+feature));
  return {wavelength,quartz,continuum,feature,transmitted,blocked:1-transmitted,
    backgroundBlocked:1-Math.exp(-continuum)};
}
