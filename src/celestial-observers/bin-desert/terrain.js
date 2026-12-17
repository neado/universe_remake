// A spherical quintic chart concentrates samples on the outcrops. No decals.
export const W=1024,H=640;
export const lon=t=>t*(.265+(Math.PI-.265)*t**4);
export const lat=t=>t*(.19+(Math.PI/2-.19)*t**4);
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mix=(a,b,u)=>a+u*(b-a);
const bell=x=>Math.exp(-x*x);
const table=new Float32Array(65536);
for(let i=0,s=73193;i<table.length;i++){
 s=Math.imul(s,1664525)+1013904223|0;table[i]=(s>>>0)/4294967296-.5;
}
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),k=i+241*j;
 const a=smooth(0,1,x-i),b=smooth(0,1,y-j);
 return mix(mix(table[k&65535],table[(k+1)&65535],a),
   mix(table[(k+241)&65535],table[(k+242)&65535],a),b);
}
// Each surviving cap has a talus foot, stepped cliffs and an angular crest.
function remnant(dx,dy,w,h,shear,warp){
 const s=dx/w+shear*dy/h,t=dy/h;
 const edge=Math.max(.94*s+.34*t,-.72*s+.69*t,-.49*s-.85*t,.39*s-.89*t,.93*t,-.9*s+.12*t)+warp;
 return .32*smooth(1.58,.82,edge)+.43*smooth(.99,.66,edge)
    +.165*smooth(.81,.52,edge)+.085*smooth(.63,.59,edge);
}
function landscape(a,b,heights,tones,k){
 // Seamless low-frequency masses, weathered scarps and dark sandy pockets.
 const c=Math.cos(b),east=Math.sin(a)*c,up=Math.cos(a)*c,north=Math.sin(b);
 const x=east+.51*up,y=north-.31*up;
 const mass=noise(3*x-1.4*y,4*y+1),fold=noise(9*x+1.3*mass,13*y+mass);
 const slab=noise(23*x+1.24*fold,31*y+.62*mass);
 const grit=noise(64*x+.8*slab,59*y+.8*fold);
 const dust=noise(123*x+1.3*grit,135*y+slab);
 const pebble=noise(297*x+.5*dust,271*y+.8*grit);
 const flake=noise(711*x,696*y);
 const micro=.47*dust+.32*pebble+.21*flake;
 const weather=slab+.54*grit+.4*micro;
 const drift=noise(8*x+.81*mass,36*y+6*x+1.8*fold+slab);
 const broad=smooth(-.29,.33,mass+.65*fold+.36*weather);
 const uplands=.008+.019*broad+.005*weather+.014*fold+.0016*grit+.00072*micro;
 const wash=b+.063*Math.sin(a*4.4)+.020*Math.sin(a*15)+.023*fold+.016*slab+.0038*grit+.00086*micro;
 const basinWidth=.071+.037*bell(a/.48)+.036*bell((a+.61)/.39)+.009*fold;
 const tributary=Math.abs(wash+.048+.106*Math.sin(a*5-.4)+.018*slab)-.018+.22*bell(a/.39);
 const fault=Math.min(Math.abs(wash)-basinWidth,tributary);
 const influence=smooth(1.88,1.05,Math.abs(a)),wall=smooth(-.037,.018,fault);
 const scarp=bell((fault+.009)/.012);
 const chasm=-.034+.003*fold+.0028*slab+.00085*grit+.00044*micro;
 const gullies=bell((wash+.036+.016*fold-.003*grit)/.005)*smooth(.035,.08,Math.abs(b)+.48*Math.abs(a));
 let height=mix(uplands,mix(chasm,uplands,wall)-.003*gullies+.008*scarp*weather,influence);
 let stone=.41+.21*broad+.32*fold+.24*slab+.22*grit+.14*micro+.16*drift;
 const floor=(1-wall)*influence;
 const wind=noise(53*a+6*slab+grit,180*b+29*a+2.4*slab+grit+.36*dust);
 stone=mix(stone,.48+.14*fold+.18*weather+.17*drift-.14*gullies+.115*wind,floor);
 let peak=0;
 if(Math.abs(a)<.44&&Math.abs(b)<.26){
  const dx=a+.0026*grit+.00066*micro,dy=b+.0014*dust+.00059*pebble;
  const warp=.135*grit+.083*dust+.045*pebble+.018*flake;
  const base=remnant(dx+.049,dy-.006,.031,.021,.31,warp);
  const spine=remnant(dx+.024,dy-.009,.014,.011,-.23,warp);
  const island=remnant(dx+.022,dy+.029,.013,.009,.13,warp);
  const needle=remnant(dx+.060,dy+.012,.008,.008,.05,warp);
  const delta=remnant(dx-.075,dy-.045,.039,.018,-.2,warp);
  const shoulder=remnant(dx+.128,dy-.064,.065,.025,.88,warp);
  const knoll=remnant(dx-.104,dy+.063,.028,.017,-.24,warp);
  peak=Math.max(.045*base,.050*spine,.022*island,.033*needle,.019*delta,.029*shoulder,.018*knoll);
  height=Math.max(height,chasm+peak);
  const block=smooth(.001,.008,peak);
  height+=block*(.0009*grit+.00059*dust+.00028*micro);
  stone+=block*(.12+.29*micro+.16*dust);
 }
 const level=height+.0038*slab+.0015*grit+.00055*pebble;
 const ledges=bell((level+.016)/.0021)+.76*bell((level+.003)/.0015)+.57*bell((level-.006)/.001);
 const face=Math.min(1,scarp+smooth(.002,.019,peak));
 height+=face*(.0009*ledges+.00055*dust+.00026*flake);
 stone+=face*(.20*ledges-.11+.25*micro);
 const poles=smooth(1.25,1.571,Math.abs(b));
 heights[k]=mix(height,.019,poles);
 tones[4*k+2]=Math.round(255*clamp(mix(stone,.56,poles)));
 tones[4*k+3]=Math.round(255*clamp(.5+micro+.25*flake));
}
// For a ray L, (X-Lx*Z/Lz,Y-Ly*Z/Lz) is constant. Sweep the spherical
// patch towards decreasing Z. A previous sample with larger projected X
// at the same projected Y blocks this source. Independent finite discs.
function visibility(raw,shape,source,channel,spread){
 const {X,Y,Z,first,last,bottom,top}=shape;
 const scale=1820,n=4096,horizon=new Float32Array(n);
 const rays=[[0,0],[-.74,0],[.74,0],[0,-.74],[0,.74],[-.48,-.48],[.48,.48],[.48,-.48],[-.48,.48]];
 const output=new Float32Array(W*H);
 for(const [ax,ay] of rays){
  horizon.fill(-3);
  const dx=source.x/source.z+ax*spread,dy=source.y/source.z+ay*spread;
  for(let i=first;i<=last;i++){
   let prev=0,prevX=0;
   for(let j=bottom;j<=top;j++){
    const k=j*W+i;
    const x=X[k]-dx*Z[k],y=(Y[k]-dy*Z[k])*scale+n/2;
    const ix=Math.floor(y),v=y-ix;
    const limit=mix(horizon[ix],horizon[ix+1],v);
    output[k]+=smooth(-.00054,.00004,x-limit);
    if(j>bottom&&y>prev){
     for(let h=Math.ceil(prev);h<=ix;h++){
      const depth=mix(prevX,x,(h-prev)/(y-prev));
      horizon[h]=Math.max(horizon[h],depth);
     }
    }
    prev=y;prevX=x;
   }
  }
 }
 for(let j=bottom;j<=top;j++)for(let i=first;i<=last;i++){
  const k=j*W+i;
  const weight=smooth(0,45,Math.min(i-first,last-i,j-bottom,top-j));
  raw[2*k+channel]=Math.round(255*mix(1,output[k]/rays.length,weight));
 }
}
let lastMap;
export function bake({warm,cool}){
 const key=[warm.x,warm.y,warm.z,cool.x,cool.y,cool.z].join('/');
 if(lastMap?.key===key)return lastMap;
 const size=W*H,heights=new Float32Array(size),surface=new Uint8Array(size*4);
 const masks=new Uint8Array(size*2).fill(255);
 const a=Float64Array.from({length:W},(_,i)=>lon((i+.5)*2/W-1));
 const b=Float64Array.from({length:H},(_,j)=>lat((j+.5)*2/H-1));
 const X=new Float32Array(size),Y=new Float32Array(size),Z=new Float32Array(size);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const k=j*W+i;
  landscape(a[i],b[j],heights,surface,k);
  const r=1+heights[k],c=r*Math.cos(b[j]);
  X[k]=c*Math.cos(a[i]);Y[k]=r*Math.sin(b[j]);Z[k]=-c*Math.sin(a[i]);
 }
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const k=j*W+i,left=Math.max(i-1,0),right=Math.min(i+1,W-1);
  const bot=Math.max(j-1,0),top=Math.min(j+1,H-1);
  const sx=(heights[j*W+right]-heights[j*W+left])/((a[right]-a[left])*Math.max(.1,Math.cos(b[j])));
  const sy=(heights[top*W+i]-heights[bot*W+i])/(b[top]-b[bot]);
  const f=127/Math.hypot(1,sx,sy);
  surface[4*k]=Math.round(127+f*sx);surface[4*k+1]=Math.round(127+f*sy);
 }
 const patch={X,Y,Z,first:a.findIndex(x=>x>-.85),last:a.findIndex(x=>x>.48),
  bottom:b.findIndex(x=>x>-.40),top:b.findIndex(x=>x>.4)};
 visibility(masks,patch,warm,0,.018);
 visibility(masks,patch,cool,1,.014);
 return lastMap={key,heights,surface,masks,a,b};
}

