export const ID='dyson-shepherd', SYSTEM='dyson-horizon', ROUTE='atlas-orbit:dyson-shepherd';
export const BOUNDARY='外环牧羊巨星是虚构的自然气态行星，不是戴森设施。环缝、颗粒光深、云带与照明为模型，不是这些天体或土星的实测。';
export const SOURCES=Object.freeze({
 gap:'https://science.nasa.gov/photojournal/seeing-the-difference/',
 shadow:'https://science.nasa.gov/photojournal/light-and-dark-tricks/',
 occultation:'https://doi.org/10.1088/0004-6256/140/6/1569',
});
export function exactShepherd(system,raw) {
 const body=raw?.body??raw;
 const authored=system?.planets?.find(p=>p.id===ID);
 return Boolean(system?.id===SYSTEM&&system.isCatalogPreset===true&&!system.procedural&&authored?.hasRing&&authored.kind==='gas-giant'&&
  raw?.id===ID&&body?.id===ID&&!raw.isMoon&&!body.isMoon&&!raw.isStar&&!body.isStar&&
  raw.parentId==null&&body.parentId==null&&!raw.procedural&&!body.procedural&&
  [raw.systemId,body.systemId].every(v=>v==null||v===SYSTEM)&&[raw.route,body.route].every(v=>v==null||v===ROUTE));
}
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const band=(x,lo,hi,t=.013)=>smooth(lo,lo+t,x)*(1-smooth(hi-t,hi,x));
const bump=(x,c,w)=>Math.exp(-Math.pow((x-c)/w,2));
export const INNER=1.14,OUTER=2.45,OBLATE=.914,TAU_MAX=1.8;
export const DIVISION=Object.freeze([1.785,1.922]);
export const GAP_POINT=1.846, RING_POINT=1.635;
export const VIEWS=Object.freeze({
 wide:Object.freeze({text:'全环',tilt:.55,yaw:.065,roll:-.24,range:4.10,fov:57}),
 division:Object.freeze({text:'缝隙近察',tilt:.69,yaw:.06,roll:-.31,range:3.32,fov:49}),
 edge:Object.freeze({text:'沿环掠视',tilt:.11,yaw:-.14,roll:.18,range:3.56,fov:55}),
 above:Object.freeze({text:'高纬俯看',tilt:1.11,yaw:-.08,roll:.19,range:4.03,fov:59}),
});
export const DEFAULT_SETTINGS=Object.freeze({view:'wide',az:-65,density:false});
export function normalizeSettings(q){
 return {view:Object.hasOwn(VIEWS,q?.view)?q.view:DEFAULT_SETTINGS.view,
  az:clamp(Number.isFinite(q?.az)?q.az:DEFAULT_SETTINGS.az,-115,115),
  density:q?.density===true};
}
export function solarVector(az){
 const k=normalizeSettings({az}).az*Math.PI/180,e=18*Math.PI/180;
 return [Math.sin(k)*Math.cos(e),Math.sin(e),Math.cos(k)*Math.cos(e)];
}
// Annular model only. Independent of azimuth, solar angle and simulated exposure.
export function opticalDepth(r){
 if(r<INNER||r>OUTER)return 0;
 const wave=.55+.45*Math.cos(97*r+1.6*Math.sin(19*r));
 let tau=.27*band(r,1.15,1.36,.051)+1.063*band(r,1.34,1.785,.052)
  +.74*band(r,1.922,2.348,.041)+.24*band(r,2.335,2.398,.019);
 tau*=.78+.23*wave+.082*Math.cos(218*r+.8)+.073*Math.sin(391*r-1.1);
 tau+=.072*bump(r,1.80,.065)+.031*bump(r,1.890,.026)+.026*bump(r,1.876,.0035);
 tau+=.146*bump(r,2.421,.0058)+.058*bump(r,2.413,.0041);
 tau*=1-.86*bump(r,2.275,.008);
 tau+=.28*bump(r,1.764,.010)+.12*bump(r,1.944,.010)+.065*bump(r,1.291,.007);
 return clamp(tau,0,TAU_MAX);
}
export const verticalTransmission=r=>Math.exp(-opticalDepth(r));
export function planetBlocksRing(x,z,sun){
 const [sx,sy,sz]=sun, syq=sy/OBLATE;
 const t=-(x*sx+z*sz)/(sx*sx+syq*syq+sz*sz);
 return t>0&&Math.hypot(x+t*sx,t*syq,z+t*sz)<1;
}
