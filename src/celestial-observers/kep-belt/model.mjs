// Geometry in the rotating native belt frame. No change to the orbital catalog or physics.
export const ID = 'kep-belt';
export const SYSTEM = 'kepler-oceanica';
export const ROUTE = 'deep-approach:' + ID;
export const ANCHOR = Object.freeze([Math.cos(.41)*1710, 56, Math.sin(.41)*1710]);
// See the broken face with the real Kepler key light grazing across it, not behind it.
export const YAW = -2.53;
export const matches = (system, id, route) =>
  system === SYSTEM && id === ID && (route === undefined || route === ROUTE);
const step = seed => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

// Distinct ejecta knots in three depth sheets, not two curves with evenly spaced instances.
// Each record is [x,y,z, horizontal/vertical/depth dispersion, relative mass].
const knots = [
  [-7,11,  5,  6,4,5,13], [ 8,15, 13,  8,6,7,23],
  [29,12, -4,  6,5,5,13], [47,21,-17, 10,8,8,14],
  [56,13,-26,  6,5,6, 5], [ 4,-10, 4,  7,5,7,15],
  [23,-15,-13, 9,7,6,12], [43,-11, 9,  4,5,4, 5]
];
export function makeFamily() {
  const rand=step(0x5ce14b17), out={coarse:[],fine:[],tracers:[]};
  const roll=()=>rand()+rand()-1;
  for (const [type,count] of [['coarse',30],['fine',190],['tracers',36]]) {
    for(let i=0;i<count;i++) {
      let k=0,b=rand()*100;
      for(;k<knots.length-1&&b>=knots[k][6];k++)b-=knots[k][6];
      const [cx,cy,cz,dx,dy,dz]=knots[k], lobe=cy>0?1:-1, v=roll();
      const x=cx+dx*roll(),y=cy+dy*v,z=cz+dz*roll()+1.8*v;
      const size=type==='coarse'?1.22+2.15*rand()**1.4:
        type==='fine'?.54+1.03*rand()**1.35:.30+.62*rand();
      const s=[size*(.87+.88*rand()),size*(.56+.45*rand()),size*(.52+.54*rand())];
      // Uneven open channel remains visible between strands even in the coarse sample.
      const keepOut=Math.max(s[1],s[2])+.45*s[0]+1.05;
      out[type].push({p:[x,1.9+lobe*Math.max(keepOut,Math.abs(y-1.9)),z],s,
        a:[roll()*1.85,roll()*2.65,roll()*2.30+lobe*.11],mineral:rand(),lobe,knot:k,
        t:Math.min(1,Math.max(0,(x+15)/81))});
    }
  }
  return out;
}
export function sampleTrack(u,aspect=16/9) {
  u=Math.min(1,Math.max(0,Number(u)||0));
  aspect=Math.max(.25,Math.min(4,Number(aspect)||16/9));
  const t=u*u*u*(u*(u*6-15)+10),sway=Math.sin(t*Math.PI);
  const extra=Math.max(0,(1.69/aspect)-1)*82;
  const oblique=sway*sway;
  return {eye:[-30+66*t+65*oblique,31-8*sway+extra*.20,123-45*sway+extra],
    look:[3+6*t-5*oblique,3.6+1.5*sway,0],fov:40};
}
