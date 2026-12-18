// Synthetic geomorphology, not a DEM. All heights are fractions of a model radius.
// Wind points towards +u in each erosional field; the flanks have real thickness.
export const epochs=[{name:'背风积沙',fraction:1},{name:'风蚀露脊',fraction:.08}];
export const clamp=x=>Math.min(1,Math.max(0,x));
const S=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k);};
const {sin,cos,abs,exp,hypot}=Math;
const unit=v=>{const l=hypot(...v);return v.map(x=>x/l);};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function province(c,w,h,rotation,seed){
 c=unit(c);const east=unit(cross([0,1,0],c)),north=cross(c,east);
 const a=east.map((x,i)=>x*cos(rotation)+north[i]*sin(rotation)),b=cross(c,a);
 return {c,a,b,w,h,seed};
}
// Wide, breached flagship depression, oblique cliff basin at the terminator,
// a polar amphitheatre, and two much smaller provinces. Not a tiled heightmap.
export const provinces=[
 province([-.88,.27,.46],.80,.52,-.46,.4),
 province([-.49,.08,-.87],.59,.39,.62,2.8),
 province([.12,.87,.47],.43,.34,-.82,4.3),
 province([.95,-.07,-.23],.54,.37,.34,6.6),
 province([-.06,-.83,.54],.52,.43,.77,8.2)
];
// Local peak u,v, length of the tapered lee, width, height and slight fan angle.
// Different lengths, a detached outlier and a small second rank break the comb.
const trains=[
 [-.49,-.37,.77,.084,.089,-.07],[-.26,-.17,.88,.076,.102,-.02],
 [-.53,.08,.94,.091,.128,.025],[-.13,.28,.70,.067,.098,.065],
 [-.48,.47,.54,.057,.070,.08],[.33,-.52,.45,.055,.060,-.095],
 [.50,.09,.35,.045,.047,.09],[-.63,-.02,.29,.044,.050,-.1],
];
export function terrain(x,y,z) {
 const p=[x,y,z],regional=.47*sin(4*x+3*z-.8*y)+.31*sin(8*y-3*x)+.22*cos(6*z+4*y);
 let bed=.006*regional+.0023*sin(14*y+6*z)*cos(10*x-3*y);
 let loose=.00025,spindle=0,dune=0,basin=0,rim=0;
 for(const q of provinces) {
   if(dot(p,q.c)<.34)continue;
   const u=dot(p,q.a)/q.w,v=dot(p,q.b)/q.h,seed=q.seed;
   const vv=v+.065*sin(3.7*u+seed)-.035*sin(7.9*u-2*v+seed);
   const r=hypot(u*(1+.05*v),vv)*(1+.035*sin(9*u+4*v+seed)+.021*cos(15*v-4*u));
   if(r>1.39)continue;
   const incomingBed=bed;
   const floor=1-S(.67,1.01,r);
   // Collapsed outlet and secondary notches cut the ramparts, rather than a complete ring.
   const breach=1-.90*exp(-14*(u-.78)**2-36*(v+.25)**2)-.46*exp(-32*(u+.82)**2-22*(v-.40)**2);
   const az=Math.atan2(vv,u);
   const slot=exp(-((r-.92)**2)/.052);
   // Subparallel erosional gullies cross the rim and drain inward. Several
   // sections have collapsed; individual benches should never form a lathe.
   const groove=(.5+.5*cos(19*az+3*sin(5*az+seed)+6.2*r))**5;
   const collapse=.18+.82*S(-.65,.57,.85*sin(2*az+seed)+.52*sin(6*az-2*r));
   const ledge=(S(.72,.88,r)-S(.93,1.23,r))*breach*(.45+.55*collapse)*(1-.37*groove);
   bed-=.017*groove*slot*collapse;
   const step=(S(.66,.704,r)-S(.745,.79,r))*.016*breach;
   bed+=-.070*floor+.074*ledge+step;basin=Math.max(basin,floor);rim=Math.max(rim,ledge);
   let high=0,apron=0;
   for(let j=0;j<trains.length;j++){
     const [cx,cy,L,W,H,bend]=trains[j];
     const d=u-cx+.032*sin(seed+j),t=d/L;
     if(t<-.28||t>1.16)continue;
     const axis=cy+bend*d+.019*sin(5*d+seed+j)*S(-.2,.21,t)+.008*sin(20*d+j)+.004*cos(39*d+seed);
     const offset=vv-axis, ww=W*(1-.72*clamp(t))*(1+.12*sin(13*d+j));
     const zc=abs(offset)/ww;if(zc>3.4)continue;
     // Abrupt upwind nose, long downwind taper. Two benches and irregular
     // transverse wind gaps produce distinct blocks within the same spine.
     const axial=S(-.20,.025,t)*(1-S(.035,1.06,t));
     const joint1=exp(-((t-.36-.11*sin(j)+.045*offset/ww)**2)/.0023);
     const joint2=exp(-((t-.66+.07*cos(j)-.035*offset/ww)**2)/.0013);
     const brk=1-(.58+.18*cos(j))*joint1-.32*joint2;
     const flank=(1-S(.08,1.05,zc))*.76+(1-S(.45,1.48,zc))*.24;
     const fluting=(.5+.5*cos(30*t+1.9*j+6*offset/ww))**4;
     const core=axial*flank*brk*(1-.11*fluting*S(.1,.9,zc));
     high=Math.max(high,H*core*(.94+.06*sin(22*d+6*vv)));
     spindle=Math.max(spindle,core);
     // Sand banks against a sheltered flank and fills a few wind gaps, not
     // the whole planet. The summit station stays in place across epochs.
     const bank=exp(-((offset/ww-.67)**2)*1.65)*S(-.03,.18,t)*(1-S(.53,1.02,t));
     apron=Math.max(apron,bank*(.55+.45*cos(j*2+seed)**2));
   }
   bed+=high;
   const pocket=exp(-((u-.25-.05*sin(seed))**2)/.095-((vv+.31)**2)/.036);
   const sand=clamp(.86*apron+.80*pocket+.26*exp(-21*(u+.57)**2-25*(vv-.30)**2))*floor;
   dune=Math.max(dune,sand);
   const ribbons=.5+.5*cos(44*u-19*vv+2.0*sin(7*vv+seed)+.8*sin(11*u));
   // A smaller province should not inherit the flagship's absolute cliff height.
   // At the grazing terminator, aged flanks slope into a wider talus bench.
   const maturity=q===provinces[0]?1:(.48+.30*q.w);
   bed=incomingBed+(bed-incomingBed)*maturity;
   loose=Math.max(loose,.00025+maturity*(sand*(.044+.018*ribbons)+.006*ledge*S(.1,.67,vv)));
 }
 return {bed,loose,spindle,dune,basin,rim};
}
