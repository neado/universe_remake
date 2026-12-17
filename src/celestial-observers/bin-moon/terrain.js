// Two independent topographies share the same eroded bedrock. Fractions
// of the fictional lunar radius, not derived quantitative lunar relief.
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
const old=pits(31415,980,.011,.136),newer=pits(2731,1020,.009,.033);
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
export function sample(x,y,z){
 const a=noise(x,y,z,4.6),b=noise(y,z,x,11),c=noise(x,z,y,24),d=noise(y,x,z,51),e=noise(z,y,x,108);
 const chips=.007*d+.0032*e;
 const age=scars(old,x,y,z,c),late=scars(newer,x,y,z,d);
 const rock=.063*a+.029*b+.016*c+chips+age-.014*y+.016*x*y;
 const tone=.53+.32*a+.26*b+.27*c+.19*d+.09*e;
 if(z<.55)return [1+rock+late,1+rock+late,0,tone,0];
 // A broad lowland runs in from -X. The old crater straddles its upland
 // margin; varying base height knocks out only the low section of rim.
 const u=x+.041*b+.010*d,v=y+.064*c+.013*e;
 const plain=1-step(.58,1,Math.hypot((u+.39)/.61,(v-.41*u+.005)/.315));
 const q=Math.hypot(x-.015+.014*c+.004*d+.024*b,y-.015+.022*b+.006*e+.012*c)/.232;
 const lowland=rock-.051*plain*step(.55,.72,z);
 const grade=.003+.032*x+.021*y+.028*b+.023*c+1.18*chips;
 const base=mix(grade,lowland,step(.93,1.48,q));
 const wall=(.014+.021*c+.012*d+.021*b)*step(.734+.065*b,1,q)*(1-step(1,1.24+.14*c,q));
 const pit=.067*(1-step(.522+.11*c,1.03+.091*b,q));
 const cross=y-.39*x+.012+.021*Math.cos(27*x)+.044*c+.018*d;
 const breach=(1-step(-.152,-.063,x))*step(-.36,-.29,x)*(1-step(.046,.101,Math.abs(cross)));
 const block=1-step(.53,1.32,q);
 const crust=base+wall-pit+.39*age*block;
 const broken=crust-breach*Math.max(0,crust+.034+.012*c-.006*d);
 // Rocky islands in the dark material are the tips of two buried ridges.
 const rib=(cx,cy,sx,sy,t)=>{
  const A=x-cx+.009*d+.006*e,B=y-cy+.014*c+.005*e;
  return Math.max(0,1-Math.hypot((A+t*B)/sx,(B-t*A)/sy));
 };
 const ridge=Math.max(.087*rib(-.076,.026,.098,.059,.46),
     .081*rib(-.024,.047,.114,.065,.93),.060*rib(.069,.092,.093,.068,.28));
 const secondary=Math.hypot(x+.004*d-.068,y+.004*c+.079)/.064;
 const floor=broken+ridge-.025*(1-step(.28,.99,secondary))+.009*step(.71,1,secondary)*(1-step(1,1.22,secondary));
 // Low sinuous levee on the cooled material, not on the surviving wall.
 const channel=Math.abs(y-.199*x-.029*Math.sin(16*x)-.027*b-.011*d+.085);
 const bank=.0028*step(.001,.012,channel)*(1-step(.012,.027,channel))*(1-step(-.008,.18,x))
  *step(-.23,.18,b+.41*d+.09);
 const sea=-.0134+.0021*b+.0013*c+.00069*d+.00045*e+bank;
 const mask=step(.02,.50,1-step(1.02,1.43,q)+plain)*step(.55,.72,z);
 const fill=Math.max(0,sea-floor)*mask;
 const material=step(.00003,.0027,fill);
 // A signed material boundary avoids snapping a narrow coastline to
 // whichever coarse grid vertex first clears an arbitrary threshold.
 const boundary=Math.max(0,Math.min(1,.5+(sea-floor)/.036))*step(0,.35,mask);
 return [1+floor+late,1+floor+fill+late,material,tone,boundary];
}

