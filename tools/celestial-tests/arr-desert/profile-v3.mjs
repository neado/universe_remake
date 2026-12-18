// Source-domain geometry, NOT a substitute for the gameplay observations.
// Use the analytic sampler also used for renderer vertex displacement.
import {landscape,axes,trunk,HERO_LON,HERO_LAT,ease,RADIUS_MODEL_KM,EXAGGERATION} from '../../../src/celestial-observers/arr-desert/topography.mjs';
import {W,H,lonAt,latAt} from '../../../src/celestial-observers/arr-desert/sampler.mjs';
const profiles=[.34,.52,.73].map(u=>{
 const x=-.51+.87*ease(0,1,u),y0=HERO_LAT+trunk(x),samples=[];
 for(let i=0;i<=80;i++){const dy=-.20+.005*i;const h=landscape(...axes(HERO_LON+x,y0+dy))[0];samples.push([+dy.toFixed(4),+h.toFixed(4)]);}
 return {phase:u,localLongitude:x,centralFloorKm:samples[40][1],southWallMaxKm:Math.max(...samples.slice(0,33).map(v=>v[1])),northWallMaxKm:Math.max(...samples.slice(48).map(v=>v[1])),samplesLatitudeOffsetRadVsHeightKm:samples};});
console.log(JSON.stringify({scope:'Analytic model cross-sections through camera aims. Kilometres are fictional model coordinates, not observed geology or pixel proof.',baseRadiusModelKm:RADIUS_MODEL_KM,displayExaggeration:EXAGGERATION,segments:[W,H],heroAngularCellRad:[lonAt(209)-lonAt(210),latAt(110)-latAt(111)],profiles},null,2));
