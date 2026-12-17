// All lengths are fractions of a synthetic moon radius. Directions are body-fixed.
export const GRAZE_DEG=19;
const P=Math.PI, exp=Math.exp, sq=x=>x*x, clamp=x=>Math.max(0,Math.min(1,x));
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function unit(a){const n=Math.hypot(...a);return a.map(x=>x/n)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const HERO=unit([-.72,.25,.648]);
const east=unit(cross([0,1,0],HERO));
export const LIGHTS=[1,-1].map(s=>unit(HERO.map((v,i)=>v*Math.sin(GRAZE_DEG*P/180)+s*east[i]*Math.cos(GRAZE_DEG*P/180))));
function crater(c,r,phase){const center=unit(c), e=unit(cross(Math.abs(center[1])>.97?[1,0,0]:[0,1,0],center));return {c:center,r,phase,e,n:cross(center,e)}}
let seed=0xb427bd01;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
export const CRATERS=[crater(HERO,.40,.7),crater([.65,.1,-.74],.37,1.9),crater([-.55,-.35,-.77],.27,4.1),crater([.2,.9,.39],.24,2.2)];
// A curved crater chain and seeded field of ages/sizes, not tiled decals.
for(let i=0;i<6;i++){const d=unit(HERO.map((v,j)=>v+east[j]*(.39+.107*i)+[0,.17*Math.sin(.65*i)-.25,0][j]));CRATERS.push(crater(d,.058+.021*(1+Math.sin(i*1.34)),.9*i))}
for(let i=0;i<110;i++){const y=2*rand()-1,a=2*P*rand(),m=Math.sqrt(1-y*y);CRATERS.push(crater([m*Math.cos(a),y,m*Math.sin(a)],.035+.16*Math.pow(rand(),2.8),rand()*6.28))}
const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)};
export function terrain(p){
 const [x,y,z]=p;let h=.003*(Math.sin(8*x+5*y)*Math.cos(6*z-3*y)+.43*Math.sin(27*y+9*z)*Math.cos(19*x-5*z)), tone=.55+.09*Math.sin(7*x+2*y)*Math.sin(9*z-2*y)+.05*Math.sin(29*z+13*y),rays=0;
 for(const c of CRATERS){
   const d=dot(p,c.c), d2=Math.max(0,2-2*d);if(d2>sq(c.r*2.8))continue;
   const a=Math.atan2(dot(p,c.n),dot(p,c.e)), mul=1+.034*Math.sin(3*a+c.phase)+.038*Math.sin(5*a-c.phase)+.012*Math.sin(12*a+c.phase);
   const q=Math.sqrt(d2)/(c.r*mul),rim=exp(-sq((q-.98)/.102)),floor=1-smooth(.43,1.015,q),terrace=exp(-sq((q-.69)/.09)),peak=exp(-sq(q/.157));
   h+=c.r*(-.195*floor+.077*rim+.034*terrace+.091*peak);tone+=.16*rim-.11*floor+.14*peak;
   const ejecta=smooth(.97,1.14,q)*(1-smooth(1.2,2.8,q));rays+=.15*ejecta*Math.pow(.5+.5*Math.cos(13*a+2.4*Math.sin(4*a+c.phase)+c.phase),13);
 }return [h,clamp(tone+rays)];
}
// Trace the up-light horizon through actual displaced terrain on the sphere.
export function visibility(p,h,l,terrainAt){
 const nl=dot(p,l);if(nl<=-.09)return 0;
 const t=unit(l.map((v,i)=>v-nl*p[i]));const slope=nl/Math.max(.01,Math.sqrt(1-nl*nl));let excess=-1;
 for(const d of [.018,.045,.084,.14,.22,.33,.49]){const q=p.map((v,i)=>v*Math.cos(d)+t[i]*Math.sin(d));const hh=(1+terrainAt(q))*Math.cos(d)-1;excess=Math.max(excess,(hh-h)/Math.sin(d)-slope)}
 return 1-smooth(-.085,.065,excess);
}
