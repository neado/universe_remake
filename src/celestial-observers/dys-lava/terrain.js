// Channels are dry pigment / elevation / thermal proxy / same proxy, averaged.
// All terrain noise lives on a sphere; no texture seam on the invisible hemisphere.
export const W=1536,H=768,R=5;
const sat=x=>Math.min(1,Math.max(0,x));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const sq=x=>x*x;
const bell=x=>Math.exp(-x*x);
const mix=(a,b,t)=>a+(b-a)*t;
const random=new Float32Array(65536);
for(let i=0,s=7169;i<random.length;i++){
 s=Math.imul(1664525,s)+1013904223|0;
 random[i]=(s>>>0)/4294967296;
}
function xy(i,u,v){
 return mix(mix(random[i&65535],random[(i+1)&65535],u),
            mix(random[(i+181)&65535],random[(i+182)&65535],u),v);
}
function rock(x,y,z){
 const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z),i=a+181*b+2917*c;
 const u=smooth(0,1,x-a),v=smooth(0,1,y-b),w=smooth(0,1,z-c);
 return mix(xy(i,u,v),xy(i+2917,u,v),w)-.5;
}
const ellipse=(x,y,a,b)=>Math.sqrt(sq(x/a)+sq(y/b))-1;
// lon and lat in radians; x,y,z are unit sphere coordinates.
function geology(x,y,z,lon,lat,output,i){
 const mass=rock(x*3.3,y*4.2,z*3.8);
 const lava=rock(x*7+7,y*7-2,z*8+mass*1.9);
 const roll=rock(x*14+lava,y*19+mass*2,z*16);
 const fault=rock(x*21+roll*.67,y*27+lava,z*18+mass*3);
 const ridges=rock(43*x+fault,42*y+roll,36*z+lava*2);
 const ash=rock(x*82+4,y*89,z*73+roll*1.6);
 const grit=rock(x*162,y*137,z*163);
 const fissure=Math.abs(lava+.42*roll+.2*fault+.063*ridges+.033*ash);
 const scar=1-smooth(.003,.049,fissure);
 const ridge=1-smooth(.003,.182,Math.abs(roll+.34*fault+.17*ridges+.069*ash));
 const province=smooth(-.29,.21,mass+.24*lava+.092*fault);
 const relief=.11*ridges+.1*fault+.079*ash+.042*grit+.08*ridge-.09*scar;
 let value=.36+.25*province+.42*lava+.22*roll+relief+.30*ash+.13*grit;
 let height=.37+.19*province+.15*lava+.2*roll+relief;
 let heat=.012+.56*sq(scar)*smooth(.16,.38,mass-.33*roll+.34*ash);
 const a=lon-.82,b=lat-.06;
 if(Math.abs(a)<1.18&&Math.abs(b)<.93){
  // Overlapping, sheared collapse basins, a low sill, cold rafts, and a satellite hollow.
  const p=a+.28*b+.078*roll+.021*ridges+.009*grit;
  const q=b-.29*a+.066*lava+.052*fault+.019*ash+.010*grit;
  const west=.183*ellipse(p+.154,q-.022,.277,.184);
  const east=.126*ellipse(p-.209,q+.019+.063*Math.sin(7*p),.202,.138);
  const tail=.064*ellipse(p-.355,q+.026,.178,.061);
  const old=.094*ellipse(p+.563,q+.28-.22*(p+.56),.126,.084);
  const basin=Math.min(west,east,tail,old);
  const raft=Math.min(.048*ellipse(p+.17,q-.063+.47*(p+.17),.093,.051),
    .021*ellipse(p+.032,q+.019,.037,.024),.03*ellipse(p-.25,q+.09,.059,.028));
  const d=Math.max(basin,-raft);
  const floor=1-smooth(-.012,.015,d);
  const cliff=bell((d-.019)/.026);
  const terrace=bell((basin-.083-.03*roll)/.019)*smooth(-.24,.27,lava-.28*ash);
  const broken=smooth(-.15,.25,.82*roll+.86*fault+.77*ridges+.27*grit);
  const cold=1-smooth(.003,.04,-raft);
  height=mix(height+.134*cliff+.13*terrace,.211+.034*ash+.052*roll+.02*grit,floor);
  value=mix(value+.20*cliff+.18*terrace,.205+.16*fault+.17*ash+.13*roll+.12*grit,floor);
  // Isolated emissive ribbons live on the inside of the scarps. Attenuate cool tongues and the old pit.
  const width=.004+.007*broken+.003*ash;
  const fringe=bell((d+.013)/width);
  const zone=smooth(-.38,-.15,q+.19*roll+.08*ash);
  const lip=fringe*(.075+.86*broken+.24*grit)*cold*(.26+.74*zone);
  const cinders=bell((basin+.042)/.043)*Math.max(0,ash+grit+.23)*broken;
  heat=mix(heat,.011+.12*scar+.048*ridge,floor)+lip+.21*cinders*cold;
 }
 output[i]=Math.round(255*sat(value));output[i+1]=Math.round(255*sat(height));
 output[i+2]=Math.round(255*sat(heat));
}
// Two sliding sums, no in-place feedback. Longitude wraps; latitude clamps.
// Kernel applies to scalar values, before the shared display transform.
export function average(map,w,h,r){
 const tmp=new Uint32Array(w*h),n=2*r+1;
 for(let y=0;y<h;y++){
  let total=0;const k=y*w;
  for(let x=-r;x<=r;x++)total+=map[4*(k+(x+w)%w)+2];
  for(let x=0;x<w;x++){
   tmp[k+x]=total;
   total+=map[4*(k+(x+r+1)%w)+2]-map[4*(k+(x-r+w)%w)+2];
  }
 }
 for(let x=0;x<w;x++){
  let total=0;
  for(let y=-r;y<=r;y++)total+=tmp[Math.max(0,y)*w+x];
  for(let y=0;y<h;y++){
   map[4*(y*w+x)+3]=Math.round(total/(n*n));
   total+=tmp[Math.min(h-1,y+r+1)*w+x]-tmp[Math.max(0,y-r)*w+x];
  }
 }
}
// Fixed north-south transect through the west shore. Contiguous FWHM around
// each peak, at that peak's own half level; unit = native model texel.
export function profile(map,channel,lon=.53){
 const x=Math.floor(W*(.5+lon/(2*Math.PI))),a=Math.floor(H*(.5+.07/Math.PI)),b=Math.floor(H*(.5+.34/Math.PI));
 const at=y=>map[(y*W+x)*4+channel];let k=a;
 for(let y=a+1;y<b;y++)if(at(y)>at(k))k=y;
 const peak=at(k);
 let l=k,r=k;
 while(l>a&&at(l-1)*2>=peak)l--;
 while(r+1<b&&at(r+1)*2>=peak)r++;
 return {peak:peak/255,width:r-l+1,x,y:k};
}
let cached;
export function bake(){
 if(cached)return cached;
 const map=new Uint8Array(W*H*4),cos=new Float64Array(W),sin=new Float64Array(W),lon=new Float64Array(W);
 for(let i=0;i<W;i++){
  lon[i]=2*Math.PI*((i+.5)/W-.5);cos[i]=Math.cos(lon[i]);sin[i]=Math.sin(lon[i]);
 }
 for(let j=0;j<H;j++){
  const lat=Math.PI*((j+.5)/H-.5),c=Math.cos(lat),s=Math.sin(lat);
  for(let i=0;i<W;i++)geology(c*cos[i],s,c*sin[i],lon[i],lat,map,(j*W+i)*4);
 }
 average(map,W,H,R);
 return cached={map,fine:profile(map,2),coarse:profile(map,3)};
}
