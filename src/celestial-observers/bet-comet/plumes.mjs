// Model coordinates in nucleus radii; the local +X axis is anti-stellar.
// A jet is attached to an actual vertex of the displaced nucleus rather than
// to its bounding sphere. No separate emissive sprites cover the surface.
import {position} from './model.mjs';
const directions=[[.81,.44,-.47],[.48,.80,.36],[.76,-.12,-.63]];
export function surfaceVents(positions){
 return directions.map(d=>{
  let score=-Infinity,anchor;
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
   const v=(x*d[0]+y*d[1]+z*d[2])/Math.hypot(x,y,z);
   if(v>score){score=v;anchor=[x,y,z];}
  }return anchor;
 });
}
// [vent, characteristic fine fraction, orbital lag, vertical cant, phase,
//   transverse opening, scattering]. The wings do not share a single age.
const fans=[
 [0,.75,-.54, .40,.31,.66, .88],
 [0,.54,-.18, .12,2.30,.84, .61],
 [1,.36, .39, .68,1.12,1.22,.83],
 [2,.85,-.63,-.51,3.94,.55, .50],
 [1,.27, .74, .39,5.22,.86, .43],
 [2,.49, .20,-.42,2.74,1.52,.46],
];
const normal=r=>r()+r()+r()-1.5;
const clamp01=x=>Math.max(0,Math.min(1,x));
const fade=(lo,hi,t)=>{const k=clamp01((t-lo)/(hi-lo));return k*k*(3-2*k)};
export function dustSeed(r){
 const lane=fans[Math.floor(r()*fans.length)],veil=r()<.23;
 // Continuous age floor plus broad overlapping, irregular release waves;
 // grains never occupy isolated, narrow cohorts of identical ages.
 const p=lane[4],t=r()**1.04;
 const pulse=.52+.25*Math.sin(10.6*t+p+.77*Math.sin(7*t+2*p))+.18*Math.cos(17.3*t-1.35*p);
 const w=lane[5]*(.37+.67*pulse+.32*fade(.1,.72,t))*(veil?2.55:1);
 const g=clamp01(lane[1]+.12*Math.sin(5.3*t+p)+(.115+.17*w)*normal(r));
 const s=normal(r),b=normal(r),z=normal(r),slope=.40*Math.sin(2.2*p+4.7*t);
 return {v:lane[0],t,g,release:lane[2]+.19*Math.sin(4.4*t+p)+(.12+.16*w)*s,
  cross:lane[3]+.32*Math.sin(6.6*t+p)+w*(.24*b+s*slope),disp:z*w,
  jetX:s,jetY:b,jetZ:z,
  diam:(veil?.66:1)*(.029+.205*t**.80)*(.49+.90*r()),
  alpha:(veil?.025:.094)*lane[6]*(.43+1.14*pulse)*(.52+.67*r())*(1-.73*fade(.49,1,t)),
  shade:clamp01(.18+.55*g+.13*s+.16*r())};
}
export function dustPosition(seed,anchor,beta){
 const {t,g,release,cross,disp,v,jetX,jetY,jetZ}=seed;
 const p=position(t,g,release,cross,disp,beta),lift=1-Math.exp(-9*t);
 // Deflect out of the vent first, then blend onto the long swept dust arc.
 // Spreading and wandering start at zero, preserving surface contact.
 return [anchor[0]+p[0]-.38+.037*lift*jetX,
  anchor[1]+p[1]-.035+lift*([.43,.69,.02][v]+.08*jetY),
  anchor[2]+p[2]-.28+lift*([-.29,.10,-.49][v]+.10*jetZ)];
}
export function ionSeed(r){
 const t=r()**1.13,f=r(),v=f<.73?0:2,filament=r()<.57?0:r()<.62?1:2,side=normal(r),vert=normal(r);
 return {t,v,filament,side,vert,
 diam:(.030+.20*t)*(.67+.82*r()),shade:clamp01(.49+.26*normal(r)),
 alpha:(.12+.10*r())*(filament===0?1:.59)*(.78+.22*Math.sin(11*t+filament))*(1-.93*fade(.40,1,t))};
}
export function ionPosition(s,anchor){
 const {t,filament:f,side,vert}=s;
 const breadth=t*(.20+.85*t)*(1+.28*Math.sin(8.7*t+.5)),bend=t*t;
 return [anchor[0]+30.2*t,anchor[1]+.26*(1-Math.exp(-7*t))+.16*t+(.26*Math.sin(8*t+f)*t+f*.48*bend)+vert*breadth,
  anchor[2]-.17*(1-Math.exp(-7*t))-.39*t+(.27*Math.sin(11*t+1.13*f)*t-f*.80*bend)+side*breadth];
}
