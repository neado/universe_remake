const mix=(x,y,k)=>x+(y-x)*k;
const smooth=x=>x*x*(3-2*x);
const step=(a,b,x)=>smooth(Math.max(0,Math.min(1,(x-a)/(b-a))));
function random(n){
 n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);
 return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,y,z,f){
 x*=f;y*=f;z*=f;
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=smooth(x-i),t=smooth(y-j),u=smooth(z-k);
 const p=i+337*j+337*337*k,q=p+337*337;
 return mix(mix(mix(random(p),random(p+1),s),mix(random(p+337),random(p+338),s),t),
   mix(mix(random(q),random(q+1),s),mix(random(q+337),random(q+338),s),t),u)-.5;
}
// Older, battered terrain and smaller fresh craters cut at different depths.
// Latitude bins avoid testing every crater on every vertex.
function pits(seed,count,r0,range){
 const bins=Array.from({length:48},()=>[]);
 for(let i=0;i<count;i++){
  const k=seed+7*i,y=random(k)*2-1,t=6.283185307*random(k+1),a=Math.sqrt(1-y*y);
  const r=r0+range*Math.pow(random(k+2),5),p={x:a*Math.cos(t),y,z:a*Math.sin(t),r,d:r*(.32+.68*random(k+3))};
  for(let j=0;j<48;j++)if(Math.abs(y-(j+.5)/24+1)<1.6*r+.022)bins[j].push(p);
 }
 return bins;
}
const old=pits(45992,1162,.010,.137),newer=pits(9407,1120,.009,.037);
function scars(group,x,y,z,k){
 let d=0;
 for(const p of group[Math.min(47,Math.floor(24*(y+1)))]){
  const a=x-p.x,b=y-p.y,c=z-p.z,r2=(a*a+b*b+c*c)/(p.r*p.r);
  if(r2<2.56){
   const q=Math.sqrt(r2)*(1+.102*k),lip=step(.74,1,q)*(1-step(1,1.29,q));
   d+=p.d*(.069*lip-.281*Math.max(0,1-q*q)+.018*(1-step(1,1.56,q)));
  }
 }
 return d;
}
// Three signed radius fields in units of model radius. They share the same
// outer rim, later pitting, albedo and lamp. A mask confines central uplift
// to the floor; the crescent terraces never move when the peak is removed.
export function sample(x,y,z){
 const a=noise(x,y,z,5),b=noise(y,z,x,13),c=noise(x,z,y,26),d=noise(y,x,z,56),e=noise(z,y,x,128);
 const chips=.006*d+.0028*e;
 const age=scars(old,x,y,z,c),late=scars(newer,x,y,z,d);
 const rock=.043*a+.026*b+.013*c+chips+age+.008*y-.009*x*y;
 const tone=.49+.33*a+.26*b+.28*c+.23*d+.14*e;
 const s=1+rock+late;
 if(z<.78)return [s,s,s,tone];
 // Tilted oblong outline and locally collapsed sections, not concentric hoops.
 const u=x+.015*b+.013*c+.003*d,v=1.056*y+.012*b+.017*d+.005*e;
 const q=Math.hypot(u-.035*v,v-.068*u)/.271;
 if(q>=1.43)return [s,s,s,tone];
 const local=1-step(.97,1.43,q),outer=1-step(.94,1.28+.13*b,q);
 const rim=step(.881,1.03+.066*c,q)*outer*(.023+.028*b+.017*c+.014*d);
 const base=1+mix(rock,.009*b+.006*c+chips+.21*age,local)+rim+late;
 const wall=.098*(1-step(.19,1,q));
 // Fault blocks break and overlap at the ends of two slump scarps.
 const off=.049*b+.028*c+.012*d,crest=q+off;
 const breakA=step(-.28,.014,y-.52*x+.05*c+.018*d);
 const breakB=step(-.14,.103,x+.82*y+.067*b);
 const bench1=step(.476+.105*breakB,.581+.105*breakB,crest+.066*c);
 const bench2=step(.627+.097*breakA,.730+.097*breakA,crest-.026*b+.026*d);
 const bench3=step(.805+.058*breakB,.929+.058*breakB,crest-.015*c);
 const collapse=.077*(1-(.25+.13*breakA)*bench1-(.40-.10*breakA)*bench2-(.35-.03*breakA)*bench3);
 const floor=base-mix(collapse,wall,.21)+.38*chips*(1-step(.64,.94,q));
 const ridge=(cx,cy,width,length,tilt)=>{
  const X=x-cx+.009*c+.005*d+.002*e,Y=y-cy+.014*c-.005*d;
  return Math.max(0,1-Math.hypot((X+tilt*Y)/width,(Y-tilt*X)/length));
 };
 const spine=Math.max(.080*ridge(-.017,.011,.109,.063,-.53),
   .062*ridge(.036,-.021,.071,.059,.65),.045*ridge(-.036,-.037,.036,.050,.08),
   .041*ridge(.052,.026,.042,.048,-.71));
 const peak=spine*(1+.14*c+.17*d+.09*e)*(1-step(.36,.51,q));
 // Patchy frost-like material is held fixed through all three modes.
 const frost=step(.63,1.04,q)*outer*(.18+.52*b+.22*d)-.045*(1-step(.42,.74,q))+.32*(1-step(.02,.35,q));
 return [base-wall,floor,floor+peak,tone+frost];
}
