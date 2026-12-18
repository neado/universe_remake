// Dimensionless, invented topography. Nothing here is an ephemeris or a measured LRO height.
export const GRAZE_DEG=19;
const pi=Math.PI, sq=x=>x*x, clamp=x=>Math.max(0,Math.min(1,x));
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function unit(a){const n=Math.hypot(...a);return a.map(x=>x/n)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const HERO=unit([-.72,.25,.648]);
export const E=unit(cross([0,1,0],HERO)),N=cross(HERO,E);
export const LIGHTS=[1,-1].map(s=>unit(HERO.map((v,i)=>v*Math.sin(GRAZE_DEG*pi/180)+s*E[i]*Math.cos(GRAZE_DEG*pi/180))));
const smoother=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const wangle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const tri=(x,w)=>Math.max(0,1-Math.abs(x)/w);
export const local=(x,y)=>unit(HERO.map((v,i)=>v+E[i]*x+N[i]*y));
// The Elbow basin: offset blocks on one side and a breached, down-dropped rim across from them.
export function basin(x,y){
 const a=Math.atan2(y/.41,x/.51),cc=Math.cos(a),ss=Math.sin(a);
 const boundary=1+.105*Math.cos(3*a+.63)+.039*Math.sin(7*a-.72)+.024*Math.cos(11*a+1.1);
 const r=Math.hypot(x/.51,y/.41)/boundary;
 const slump=Math.exp(-sq(wangle(a,-.77)/.46));
 const breach=1-.95*Math.exp(-sq(wangle(a,-.93)/.19))-.80*Math.exp(-sq(wangle(a,2.27)/.10));
 const jag=.5*Math.sin(14*a+.7)+.28*Math.sin(29*a-1.1)+.22*Math.sin(47*a+1.8);
 const re=r+.12*slump+.020*jag;
 // Three scarp risers separated by broad benches, not three smooth annular bumps.
 const b1=.53+.056*cc-.05*slump+.021*Math.sin(4*a+.4);
 const b2=.70+.033*ss-.02*slump+.019*Math.cos(5*a-.8);
 const b3=.86+.023*cc+.017*Math.sin(6*a);
 const steps=.037*smoother(b1-.017,b1+.018,re)+.047*smoother(b2-.022,b2+.017,re)+.046*smoother(b3-.018,b3+.021,re);
 const floor=-.130+steps;
 const rim=.062*breach*(1+.23*jag)*tri(re-.998,.126)*(re<.998?1:.96);
 const Apron=Math.exp(-Math.max(0,r-1)*5)*smoother(.99,1.10,r)*(1-smoother(1.42,1.9,r));
 // Off-centre fractured peak massif with separate summits and a straight fault face.
 function summit(cx,cy,wx,wy,h,lean){const dx=(x-cx)/wx,dy=(y-cy)/wy;
  return h*Math.max(0,1-Math.max(Math.abs(dx+.36*dy),Math.abs(dy-.22*dx),Math.abs(.80*dx-.71*dy)))*(1+lean*Math.max(-.9,Math.min(.9,dy)))}
 const peak=Math.max(summit(-.055,.032,.136,.112,.112,-.12),summit(.019,.063,.074,.069,.079,.13),summit(-.126,-.030,.071,.066,.057,.08));
 const tongues=.024*slump*Math.max(0,1-Math.abs(r-.53)/.32)*(1+.38*Math.sin(19*a));
 const talus=.012*Apron*(.4+.6*Math.pow(Math.abs(Math.sin(13*a+1.2*Math.sin(6*a))),5));
 const strata=clamp(1-Math.min(Math.abs(re-b1)/.055,Math.abs(re-b2)/.058,Math.abs(re-b3)/.055));
 const frost=clamp(.16+.45*smoother(.04,.55,r)*(1-smoother(.55,.68,r))+.43*tri(re-b2-.045,.042)*(.54+.46*cc)-.74*strata-7*peak);
 return {r,h:floor+rim+peak+talus+tongues,peak,rim,frost,strata,slump};
}
let seed=0x15b941a;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const crater=(p,r,phi)=>({p:unit(p),r,phi});
export const CRATERS=[crater(local(.52,-.39),.087,.7),crater(local(.655,-.335),.059,1.2),crater(local(.749,-.254),.043,2.4),crater(local(-.48,.39),.071,1.8)];
// Background impacts never overwrite the terraced floor; no uniform foam field.
for(let i=0;i<86;i++){const y=2*rand()-1,a=2*pi*rand(),m=Math.sqrt(1-y*y);const p=[m*Math.cos(a),y,m*Math.sin(a)],r=.029+.15*rand()**2.6;if(dot(p,HERO)<Math.cos(.72+r))CRATERS.push(crater(p,r,rand()*2*pi))}
export function terrain(p){
 const [x,y,z]=p, d=dot(p,HERO),tect=.0028*(Math.sin(7*x+8*z)*Math.cos(11*y-4*z)+.48*Math.sin(19*x+18*y-7*z));
 let h=tect,bed=.43+.046*Math.sin(11*x+6*y)*Math.cos(10*z-3*x), ice=.30+.17*Math.sin(4*x+6*y-2*z);
 if(d>.57){
  const b=basin(dot(p,E)/d,dot(p,N)/d),blend=1-smoother(1.18,1.95,b.r);
  h+=b.h;bed=bed*(1-blend)+blend*(.37-.105*b.strata+.075*Math.min(1,b.peak*11)+.025*Math.sin(8*x+15*y));
  ice=ice*(1-blend)+b.frost*blend;
 }
 for(const c of CRATERS){const d2=2-2*dot(p,c.p);if(d2>sq(1.50*c.r))continue;const q=Math.sqrt(Math.max(0,d2))/c.r;
  const inb=1-smoother(.40,.98,q),rim=tri(q-.98,.23);h+=c.r*(-.183*inb+.083*rim);bed+=.030*rim-.064*inb;ice+=.13*inb-.12*rim}
 return [h,clamp(bed),clamp(ice)];
}
// Horizon test for direct raking light through displaced geometry. Both masks are permanent mesh attributes.
export function visibility(p,h,l,terrainAt){
 const nl=dot(p,l);if(nl<=-.09)return 0;
 const t=unit(l.map((v,i)=>v-nl*p[i])),slope=nl/Math.max(.01,Math.sqrt(1-nl*nl));let excess=-1;
 for(const d of [.012,.024,.040,.062,.089,.122,.166,.220,.30,.405,.52]){const q=p.map((v,i)=>v*Math.cos(d)+t[i]*Math.sin(d));const hh=(1+terrainAt(q))*Math.cos(d)-1;excess=Math.max(excess,(hh-h)/Math.sin(d)-slope)}
 return 1-smoother(-.105,.08,excess);
}
