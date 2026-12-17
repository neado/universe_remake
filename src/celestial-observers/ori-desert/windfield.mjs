// Smooth, deterministic 3D field, evaluated on the unit sphere. Heights are fractions of
// the reference radius; deliberately exaggerated. This is not elevation data from Mars.
export const epochs = [
  {name:'沙层覆盖', fraction:1},
  {name:'风蚀露岩', fraction:.08},
];
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const sin=Math.sin,cos=Math.cos;
export function terrain(x,y,z) {
  const warp=.62*sin(3.8*z-2*y)+.32*sin(6.6*x+4*z)+.18*cos(9*y-3*z);
  const s=8.8*x+5.1*y+1.2*z+warp;
  const t=-1.7*x+2.5*y+1.1*z+.38*sin(3.2*z+4*y);
  // Longitudinally varying envelopes interrupt the parallel wind-aligned spindles.
  const spindle=Math.pow(Math.max(0,.5+.5*cos(4.5*s+.75*sin(2*t))),3.4)
    * smooth(-.6,.72,cos(5*t+.85*sin(s*.75))+.26*cos(1.6*s+2.8*t));
  const basin=.5+.5*sin(4*x+1.5*z-2*y+warp);
  const terraces=smooth(-.34,.58,cos(3.3*t-2.8*sin(.7*s)));
  const bed=.007*sin(2.5*s+t)+.011*terraces+.048*spindle-.022*basin;
  const dune=Math.pow(.5+.5*cos(2.7*s+5.3*t+.95*sin(1.8*t)),1.5);
  const loose=.008+.032*basin*(.54+.46*dune)+.010*(1-spindle)*dune;
  return {bed,loose,spindle,dune,terraces,basin};
}
