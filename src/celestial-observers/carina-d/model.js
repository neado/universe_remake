// One illustrative radial screen; no Saturn samples or inferred mass.
const clamp = (x,a,b)=>Math.min(b,Math.max(x,a));
const smooth = (a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const between = (lo,hi,r,d=.018)=>smooth(lo-d,lo+d,r)*(1-smooth(hi-d,hi+d,r));
const bell = x=>Math.exp(-x*x);

export const RING_MODEL = Object.freeze({
  minRadius:1.16,maxRadius:2.40,minAngle:8,maxAngle:90,defaultAngle:38,defaultRadius:1.63,
  gapStart:1.785,gapEnd:1.875,
});
export const STOPS = Object.freeze([
  Object.freeze({value:1.37,label:'内纱'}),
  Object.freeze({value:1.63,label:'密环'}),
  Object.freeze({value:1.83,label:'环缝'}),
  Object.freeze({value:2.03,label:'外环'}),
]);
export const ANGLES = Object.freeze([12,38,75]);

export function normalDepth(r) {
  if(!Number.isFinite(r))return 0;
  const inner=between(1.27,1.46,r,.022)*(.25+.06*Math.sin(163*r+.5));
  const main=between(1.48,1.765,r,.026)*(1.51+.19*Math.sin(93*r)+.10*Math.sin(181*r+1.7));
  const faint=.094*bell((r-1.830)/.008)+.031*between(1.777,1.879,r,.014);
  const outer=between(1.888,2.17,r,.035)*(.62+.15*Math.sin(r*121)+.072*Math.sin(277*r+2))
    *(1-.82*bell((r-2.113)/.009));
  const rim=.14*bell((r-2.264)/.012)+.036*bell((r-2.291)/.010);
  return Math.max(0,inner+main+faint+outer+rim);
}

export function ringMu(deg) {
  return Math.sin(clamp(Number.isFinite(deg)?deg:RING_MODEL.defaultAngle,RING_MODEL.minAngle,RING_MODEL.maxAngle)*Math.PI/180);
}

export function profileAt(r,deg) {
  const angle=clamp(Number.isFinite(deg)?deg:RING_MODEL.defaultAngle,RING_MODEL.minAngle,RING_MODEL.maxAngle);
  const radius=clamp(Number.isFinite(r)?r:RING_MODEL.defaultRadius,RING_MODEL.minRadius,RING_MODEL.maxRadius);
  const mu=ringMu(angle),tau=normalDepth(radius),slant=tau/mu;
  const transmission=Math.exp(-slant);
  return {radius,angle,mu,tau,slant,transmission,normalTransmission:Math.exp(-tau)};
}
