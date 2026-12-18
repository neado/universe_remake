// Fictional pressure rafts on an ice world. Body-local radians, height/radius.
const ref=Math.atan2(-2860,1120),g=x=>Math.exp(-x*x),limit=x=>Math.max(0,Math.min(1,x));
const S=(a,b,x)=>{const t=limit((x-a)/(b-a));return t*t*(3-2*t)};
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
export const dir=(u,v)=>[Math.cos(u+ref)*Math.cos(v),Math.sin(v),Math.sin(u+ref)*Math.cos(v)];
export const spine=u=>.073+.103*Math.sin(1.86*u+.54)+.038*Math.sin(5.3*u);
// start/end, lat at midpoint, bearing, bow, uplift, width, orientation
export const rafts=[
 [-1.39,-.46,-.064,.14,.08,.026,.078,1],[-.76,-.06,.024,-.17,.053,.040,.062,-1],
 [-.13,.445,-.057,.21,.095,.039,.067,1],[.31,.874,.061,-.17,.068,.049,.059,-1],
 [.716,1.247,-.090,.24,.088,.057,.076,1],[1.135,1.778,.020,-.14,.092,.037,.069,-1],
 [1.82,2.68,-.072,.13,.037,.027,.073,-1]
];
export function trace(r,u){
 const [a,b,k,s,bow,h,w,turn]=r,t=(u-a)/(b-a),zc=spine(u)+k+s*(u-(a+b)/2)+bow*Math.sin(Math.PI*t)*turn+
   .017*Math.sin(7.4*t+.69*a)*Math.sin(Math.PI*t)+.005*Math.sin(22*t+2*a);
 const taper=S(0,.23,t)*(1-S(.70,1,t));
 return {t,zc,h:h*taper*(.88+.12*Math.sin(6.1*t+turn)),w:w*(.30+.70*Math.sqrt(taper))*(.9+.17*Math.sin(5.4*t)),turn,taper};
}
export function surface(x,y,z){
 const u=wrap(Math.atan2(z,x)-ref),v=Math.asin(Math.max(-1,Math.min(1,y))),micro=Math.sin(24*u+19*v)*Math.cos(22*v-7*u);
 let cliff=0,rim=0,runoff=0,pit=0,apron=0,fan=0;
 for(const r of rafts){
  if(u<r[0]||u>r[1])continue;
  const {t,zc,h,w,taper,turn}=trace(r,u),d=(v-zc)*turn/w;
  if(Math.abs(d)>6)continue;
  // Steep thrust face, a rounded lip, long eroded backslope and low toe.
  const face=d<0?g(d/.29):Math.exp(-1.45*Math.pow(d,1.5)),rise=h*face*(.96+.04*micro);
  const toe=h*.21*g((d+.76)/.28),terrace=h*.21*g((d-1.22)/.40);
  cliff=Math.max(cliff,rise+terrace);rim=Math.max(rim,limit(rise/.047));pit=Math.max(pit,toe);
  const lee=taper*g((d+.78)/.37);
  runoff=Math.max(runoff,lee);apron=Math.max(apron,taper*g((d+.30)/1.62));
  const s=-d-.48;if(s>0&&s<3.1){
   const widen=.030+.123*s,branches=g((t-.36-.073*s)/widen)+.8*g((t-.71+.085*s)/(.76*widen));
   fan=Math.max(fan,limit(branches*taper*S(0,.43,s)*(1-S(.85,2.85,s))*(.9+.1*micro)));
  }
 }
 // Weathered older gouge truncated and laterally displaced beneath young rafts.
 const across=v-spine(u),oldD=(u-.843)-.60*across+.024*Math.sin(9*v)+(across<-.03?.070:0);
 const oldRun=S(-.75,-.52,across)*(1-S(.48,.77,across));
 const old=oldRun*g(oldD/.051),lip=oldRun*g((oldD+.062)/.032),visibleOld=old*(1-S(.001,.018,cliff));
 const grain=.5+.5*Math.sin(8*x+13*y+2*Math.cos(6*z))*Math.cos(11*z-3*y),base=.012+.0035*grain+.0018*micro;
 const exposed=base+Math.max(cliff,.0034*lip)-Math.max(pit,.0082*visibleOld);
 const floor=limit(runoff+.56*visibleOld),snow=.0134*runoff+.012*fan+.0042*visibleOld;
 return {exposed,snow,crest:rim,floor,apron,fan,old:visibleOld,stria:grain};
}
