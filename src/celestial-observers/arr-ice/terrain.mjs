// Synthetic ice-stratigraphy survey, not a mapped or measured exoplanet.
// Longitude 0 faces the approaching spacecraft; positive longitude turns
// towards the evening terminator. All lengths below are radius fractions.
const ref=Math.atan2(-2860,1120),g=x=>Math.exp(-x*x),clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
export const dir=(u,v)=>[Math.cos(u+ref)*Math.cos(v),Math.sin(v),Math.sin(u+ref)*Math.cos(v)];
export const spine=u=>.08+.13*Math.sin(1.8*u+.6)+.048*Math.sin(5.3*u)-.032*Math.tanh(11*(u-.69))+.011*Math.sin(16*u)-.005*Math.cos(31*u);
export function surface(x,y,z) {
 const u=wrap(Math.atan2(z,x)-ref),v=Math.asin(Math.max(-1,Math.min(1,y)));
 const micro=Math.sin(27*u+13*v)*Math.cos(19*v-9*u);
 let crest=0,floor=0,apron=0,shoulder=0;
 function ridge(d,weight,scale,age,run) {
  if(weight<.0005||Math.abs(d)>.24*scale)return;
  const spacing=scale*(.027+.008*Math.sin(7*run+age)+.003*Math.sin(39*run));
  const a=Math.max(.4,.86+.18*Math.sin(13*run)+.14*micro);
  const left=g((d+spacing)/(scale*.016*a)),right=g((d-spacing*1.3)/(scale*(.021+.004*Math.cos(12*run))));
  const r=(left*.96+right*(.64+.19*Math.sin(11*run)))*weight;
  crest=Math.max(crest,r);floor=Math.max(floor,weight*g(d/(scale*.019)));
  apron=Math.max(apron,weight*g(d/(scale*.077)));shoulder+=weight*.0025*Math.tanh(d/(scale*.033))*g(d/(scale*.14));
 }
 const main=spine(u);
 ridge(v-main,smooth(-1.4,-.74,u)*(1-smooth(1.55,2.04,u)),1,0,u);
 // An older conjugate cuts under the younger main ridge. Its two ends are
 // offset and fade separately: this is not a lattice of closed great circles.
 const off=v-main;const t=(u-.79)*.56+(v-.10)*.83;
 ridge(((u-.81)-.67*(v-.14)-.025*Math.sin(10*v)+(off<0?.061:0))*.81,
   smooth(-.83,-.57,t)*(1-smooth(.42,.79,t))*smooth(.035,.102,Math.abs(off)),
   .77,1,t);
 ridge(v-(main+.14+.11*(u-.48)+.045*Math.sin(6*u+1)),.72*smooth(-.14,.06,u)*(1-smooth(.6,.88,u)),.66,3,u);
 ridge((v+.27+.34*(u-.35)-.024*Math.sin(9*u))*.93,.69*smooth(-.58,-.28,u)*(1-smooth(.34,.56,u)),.68,5,u);
 ridge(v-(.45+.15*Math.sin(2*u-.9)),.52*smooth(-1.7,-1.29,u)*(1-smooth(-.24,-.02,u)),.72,8,u);
 // Older, local exposures on the non-survey hemisphere, not repeated rings.
 ridge(v-(.1+.3*Math.sin(2*u+1)),.57*smooth(1.73,2.05,Math.abs(u)),.83,9,u);
 const grain=.5+.5*Math.sin(8*x+13*y+2*Math.cos(6*z))*Math.cos(11*z-3*y);
 const exposed=.008+.0017*grain+shoulder+.0175*crest-.0044*floor+.0018*apron;
 const snow=.0124*floor+.0018*apron*(1-clamp(crest));
 return {exposed,snow,crest,floor,apron,stria:grain};
}
