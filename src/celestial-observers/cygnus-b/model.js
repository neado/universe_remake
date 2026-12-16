// A fictitious two-point-light model. The dimensionless geometry and colors
// are not a fit to either Kepler-16 or Cygnus X-1.
const R=Math.PI/180, D=3.2, SITE=23*R;
export const DEFAULTS=Object.freeze({phase:90,hour:0});
export const SOURCES=Object.freeze([
  Object.freeze({key:'a',orbit:.41,lum:.72,color:'#ffba7e'}),
  Object.freeze({key:'b',orbit:-.59,lum:1,color:'#8cdfff'}),
]);
const dot=(a,b)=>a.reduce((q,x,i)=>q+x*b[i],0);
const finite=(x,lo,hi,d)=>Number.isFinite(x)?Math.max(lo,Math.min(hi,x)):d;
export function localLighting(phase,hour,enabled=[true,true]) {
  const phaseDeg=finite(phase,0,359,DEFAULTS.phase), hDeg=finite(hour,-180,180,DEFAULTS.hour);
  const p=phaseDeg*R, h=hDeg*R, c=Math.cos(h),s=Math.sin(h);
  const sl=Math.sin(SITE),cl=Math.cos(SITE);
  const up=[-cl*c,-cl*s,sl],east=[s,-c,0],north=[sl*c,sl*s,cl];
  const stars=SOURCES.map((data,i)=>{
    const ray=[data.orbit*Math.cos(p)-D,data.orbit*Math.sin(p),0], distance=Math.hypot(...ray);
    const local=[dot(ray,east),dot(ray,north),dot(ray,up)].map(q=>q/distance);
    const [x,y,z]=local;
    const above=z>1e-10, illuminating=above&&enabled[i]!==false;
    const tip=illuminating?[-x/z,-y/z]:null; // post height h=1
    const flux=illuminating?data.lum * (D/distance)**2 * z:0;
    return {...data,above,enabled:enabled[i]!==false,illuminating,local,distance,tip,
      length:tip?Math.hypot(...tip):null,flux,elevation:Math.asin(finite(z,-1,1,0))/R,bearing:Math.atan2(x,-y)/R};
  });
  const angle=stars.every(a=>a.tip)&&stars.every(a=>a.length>1e-10)
    ? Math.acos(finite(dot(stars[0].tip,stars[1].tip)/(stars[0].length*stars[1].length),-1,1,1))/R
    : null;
  return {phase:phaseDeg,hour:hDeg,stars,total:stars[0].flux+stars[1].flux,angle};
}
