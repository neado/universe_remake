// A fictional cloud field, not a simulation of Saturn or a measured velocity map.
export const ID='sanctum-crown', SYSTEM='elysian-sanctum', ROUTE='atlas-orbit:sanctum-crown';
export const CASSINI={
 jet:'https://science.nasa.gov/photojournal/vortex-and-rings/',
 shear:'https://science.nasa.gov/photojournal/fluid-fantasy/',
 eye:'https://science.nasa.gov/photojournal/the-rose/'
};
export const TAU=Math.PI*2, VORTEX=Object.freeze([-.064,.098]);
export const isCrown=(system,id,isMoon=false,isStar=false)=>system===SYSTEM&&id===ID&&isMoon===false&&isStar===false;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const blend=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const gauss=(x,s)=>Math.exp(-((x/s)**2));
const sin=Math.sin,cos=Math.cos;
function hash(i,j,k) {
 let h=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k,2147483647))|0;
 h=Math.imul(h^(h>>>13),1274126177);
 return ((h^(h>>>16))>>>0)/4294967295;
}
function nois(x,y,z){
 const j=Math.floor(x),k=Math.floor(y),l=Math.floor(z), u=smooth(0,1,x-j),v=smooth(0,1,y-k),w=smooth(0,1,z-l);
 const lo=blend(blend(hash(j,k,l),hash(j+1,k,l),u),blend(hash(j,k+1,l),hash(j+1,k+1,l),u),v);
 const hi=blend(blend(hash(j,k,l+1),hash(j+1,k,l+1),u),blend(hash(j,k+1,l+1),hash(j+1,k+1,l+1),u),v);
 return blend(lo,hi,w);
}
export const eastTrack= .33;
export const westTrack= .65;
export function zonalDrift(lat) {return .72*cos((lat-.33)*Math.PI/.32)+.105;}
export function trackAt(lon,lat,phase){return lon+zonalDrift(lat)*phase;}
export function localSpin(radius){return 4.0*Math.exp(-radius*5.8)+.78;}
const beige=[.92,.787,.56], cream=[.982,.906,.740], dark=[.403,.257,.174], gold=[.77,.500,.268];
const deep=[.17,.216,.210], mist=[.68,.74,.66], frost=[.86,.892,.735], obsidian=[.10,.119,.133];

export function point(lon,lat){const c=cos(lat);return [c*cos(lon),sin(lat),c*sin(lon)];}
export function trackPolar(x,z,phase) {
 const dx=(x-VORTEX[0])*1.07,dz=(z-VORTEX[1])*.92,r=Math.hypot(dx,dz),theta=Math.atan2(dz,dx)+localSpin(r)*phase;
 return [VORTEX[0]+cos(theta)*r/1.07,VORTEX[1]+sin(theta)*r/.92];
}
export function cloudColor(x,y,z,phase=0){
 const lat=Math.asin(clamp(y,-1,1)), delta=-phase*zonalDrift(lat), u=x*cos(delta)-z*sin(delta),v=x*sin(delta)+z*cos(delta);
 const n0=nois(u*7+2,y*12-1,v*7+4),n1=nois(u*22+10,y*38-6,v*22+17);
 const meander=nois(9*u+n0,y*19+12,9*v-n0+6);
 const beltRip=sin(9.4*u-5.6*v+lat*10+3.2*n0);
 const warp=lat+.040*sin(7*u+4*v+n0*3)*cos(lat)**2+.043*(n0-.5)+.015*(n1-.5)
              +.041*(meander-.5)*(.45+.55*cos(lat)**2)+.014*beltRip;
 const eddy=nois(u*34+3,warp*100+(n0-.5)*1.8,v*34-5);
 const grain=nois(u*96+14,warp*161-13,v*96+12);
 const feather=sin(warp*167+n1*7.7+6.9*eddy+3*meander);
 const major=.44*sin(warp*33+.84+1.15*(n0-.5))+.25*sin(warp*58+.8+2.4*(n1-.5))+.16*sin(warp*102+.45+4.0*(eddy-.5))
              +.115*feather*(.35+.65*meander)+.15*(grain-.5);
 const band=clamp(.48+.51*major+.19*(n1-.5)+.16*(eddy-.5));
 const bandRidge=smooth(.57,.84,band), copper=clamp(.38+.55*sin(warp*10-.7)+.22*(eddy-.5));
 const soft=clamp(.22+(1-band)*.38+.11*(n0-.5));
 let r=blend(blend(dark[0],gold[0],copper),beige[0],soft),g=blend(blend(dark[1],gold[1],copper),beige[1],soft),b=blend(blend(dark[2],gold[2],copper),beige[2],soft);
 const brighter=.59*band+ .28*bandRidge*(.33+.63*eddy)+.07*grain+.14*(meander-.5);
 r=blend(r,cream[0],brighter);g=blend(g,cream[1],brighter);b=blend(b,cream[2],brighter);

 if(y>.58){
  const radius=Math.hypot(x,z), theta=Math.atan2(z,x);
  const cap=1-smooth(.491,.784,radius), outer=.497+.024*sin(theta*3+.71)+.011*sin(theta*7+1.2)+.023*(n0-.5);
  const ring=gauss(radius-outer,.020)*(.69+.25*eddy)+.43*gauss(radius-outer-.045,.017)-.31*gauss(radius-outer+.032,.012);
  const dx=x-VORTEX[0],dz=z-VORTEX[1],rad=Math.hypot(dx*1.07,dz*.92);
  const az=Math.atan2(dz*.92,dx*1.07)-phase*localSpin(rad);
  const fibril=sin(84*rad+5.0*az+.61*sin(az*4.0+rad*31)+3.6*(n1-.5));
  const thin=sin(rad*150+8.7*az+.95*sin(az*5+rad*23)+3.4*eddy);
  const long=.5+.5*sin(radius*115-2*theta+2.7*n0+.3*sin(theta*13));
  const cyclone=1-smooth(.18,.277,rad), cut=1-smooth(.025,.060,rad);
  let wisps=clamp(.29+.20*long+.30*eddy+.67*ring);
  const outline=.45*gauss(rad-.081,.019)+.33*gauss(rad-.136,.020);
  wisps=blend(wisps,clamp(.29+.23*fibril+.15*thin+.49*outline+.15*(grain-.5)),cyclone);
  const white=Math.pow(clamp(wisps),2)*.52;
  const polar=[0,1,2].map(i=>blend(blend(deep[i],mist[i],wisps),frost[i],white)*(1-.06*(n0-.5)));
  r=blend(r,blend(polar[0],obsidian[0],cut*.90),clamp(cap+.25*ring));
  g=blend(g,blend(polar[1],obsidian[1],cut*.90),clamp(cap+.25*ring));
  b=blend(b,blend(polar[2],obsidian[2],cut*.90),clamp(cap+.25*ring));
 }
 return [clamp(r),clamp(g),clamp(b)];
}
