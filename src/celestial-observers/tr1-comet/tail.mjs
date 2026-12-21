// A schematic two-epoch tail: anti-stellar x, orbital lag y, cross-tail depth z.
// Distances in illustrative nucleus radii R; no measured TRAPPIST comet.
export const CUT=3.35, GAP=2.8, LENGTH=18;
export function rand(seed=0x1c8f39){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export function parcel(kind,t,s,h,lane,mode){
 const x=.43+LENGTH*t, fork=t>.34?Math.sin((t-.34)*2.3)*.72:0;
 if(kind==='dust'){
  const spread=.035+.17*Math.sqrt(t)+.84*t;
  // Distinct release ages form curved, sheared synchrones, fading into space.
  const sheet=lane*(.14+.63*Math.sqrt(t)+1.46*t)+.42*t*Math.sin(lane*4.1+t*8);
  return [.11+13.8*t, -.02-6.1*t*t-.57*t+sheet+s*spread+.18*t*Math.sin(4*t+lane),h*(.11+1.4*t)+1.5*t*t];
 }
 const broken=mode===1 && x>=CUT, q=broken?Math.min(1,(x-CUT)/6):0;
 return [x+(broken?GAP:0), .05+.26*Math.sin(9*t+.42)+.31*t+lane*(.16+.59*t+fork)+.16*Math.sin(16*t+lane*2.2)*(.17+t)+s*(.085+.24*t)+(broken?1.07+.92*q:0),
  h*(.095+.33*t)+lane*.16+Math.sin(8*t)*.23+(broken?.32+.6*q:0)];
}
