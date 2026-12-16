export const CROWN_FROST_ID='scrown-ii', CROWN_FROST_PARENT='sanctum-crown', CROWN_FROST_SYSTEM='elysian-sanctum';
export const CROWN_FROST_SUN=Object.freeze([-.64,.38,.69]);
export const CROWN_FROST_LATS=Object.freeze({broad:10,balanced:31,compact:52});
export const CROWN_FROST_LABELS=Object.freeze({broad:'宽霜幕',balanced:'中等霜幕',compact:'窄霜幕',bare:'仅看底质'});
export const CROWN_FROST_SOURCES=Object.freeze([
  ['NASA · Voyager 2 海卫一南极投影','https://science.nasa.gov/photojournal/tritons-southern-hemisphere/'],
  ['NASA · Voyager 2 海卫一自然色边缘','https://science.nasa.gov/resource/the-limb-of-triton/'],
]);
export const CROWN_FROST_BOUNDARY='Sanctum II 是金环冠冕的虚构冰卫星；霜界、覆盖率和照明均是模型。Voyager 2 实测的海卫一只作轮廓和亮暗类比；这不是对 Sanctum II 成分、大气或羽流的探测，也不预测季节、凝结、升华或时间。';

export function canonicalCrownFrostHost(system,target) {
  const body=target?.body??target;
  if(system?.id!==CROWN_FROST_SYSTEM||system.isCatalogPreset!==true||
     target?.id!==CROWN_FROST_ID||body?.id!==CROWN_FROST_ID||target.isMoon!==true||
     target.parentId!==CROWN_FROST_PARENT||target.isStar||body.isStar||target.procedural||body.procedural||
     (target.systemId!=null&&target.systemId!==CROWN_FROST_SYSTEM)||
     (body.systemId!=null&&body.systemId!==CROWN_FROST_SYSTEM)||
     (body.parentId!=null&&body.parentId!==CROWN_FROST_PARENT)||
     (target.route!=null&&target.route!=='atlas-orbit:'+CROWN_FROST_ID))return null;
  return system.planets?.find(p=>p.id===CROWN_FROST_PARENT&&p.moons?.some(m=>m.id===CROWN_FROST_ID))??null;
}

export const DEG=Math.PI/180;
const range01=x=>Math.min(1,Math.max(0,x));
const smooth=(a,b,x)=>{const t=range01((x-a)/(b-a));return t*t*(3-2*t);};
// Identical sinusoidal margin equation in JS and GLSL. Longitudes wrap.
export function frostMargin(nominal,lon){
  return nominal+6.8*Math.sin(3*lon+.52)+3.8*Math.sin(7*lon-1.32)
    +1.64*Math.cos(15*lon+.26)+.67*Math.sin(23*lon-1.19);
}
export function frostMask(nominal,lat,lon){
  return smooth(-1.7,1.8,lat-frostMargin(nominal,lon));
}
export function modeledArea(nominal){
  if(!Number.isFinite(nominal)||nominal<2||nominal>70)throw new RangeError('frost margin must be 2–70°');
  // Average spherical surface north of the variable contour; no view or
  // illumination weighting. The thin optical edge is omitted from this figure.
  let area=0;const n=720;
  for(let i=0;i<n;i++)area+=(1-Math.sin(frostMargin(nominal,(i+.5)*2*Math.PI/n)*DEG))*.5;
  return area/n;
}

function hash(x,y,z){
  let n=Math.imul(x,0x632be5ab)^Math.imul(y,0x746cfd07)^Math.imul(z,0x933d7655);
  n=Math.imul(n^(n>>>16),0x85ebca6b);
  return ((n^(n>>>13))>>>0)/4294967295;
}
const mix=(a,b,t)=>a+(b-a)*t;
function noise(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
 const u=smooth(0,1,x-i),v=smooth(0,1,y-j),w=smooth(0,1,z-k);
 return mix(mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),v),
   mix(mix(hash(i,j,k+1),hash(i+1,j,k+1),u),mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u),v),w);
}
const pits=[
 [-.54,-.20,.16,.83],[-.75,.08,.048,.55],[-.45,-.46,.049,.57],[-.13,-.67,.09,.62],
 [-.21,.16,.151,.91],[.33,-.36,.14,.75],[.38,-.34,.049,.42],[.2,-.17,.055,.31],[.41,-.49,.025,.5],
 [.62,.26,.072,.47],[-.36,.37,.053,.42],[-.26,.58,.099,.44],[.60,-.43,.031,.54],
];
const gauss=x=>Math.exp(-x*x);
export const CROWN_HEIGHT=.034;
export function sampleCrownFloor(x,y,z,out=new Float32Array(2)){
 const broad=noise(x*6.8+3,y*7.3-2,z*7.6), mid=noise(x*18-1,y*19+11,z*17+8);
 const granular=noise(x*69+4,y*71+3,z*72+3), shoulders=noise(x*31+2,y*32-4,z*30+11);
 const apron=.63*broad+.37*mid;
 const folds=.7*gauss((y+.37+.14*Math.sin(2.45*x-.1))/.095)*smooth(-.69,.05,z)
     +.47*gauss((y+.50+.13*Math.sin(2*x+.2))/.064)*smooth(-.51,.22,z);
 let h=.40+.21*(broad-.45)+.096*(mid-.52)+.039*(granular-.52)+.033*(shoulders-.56)+.15*folds;
 let albedo=.49+.48*(apron-.48)+.13*(granular-.49)+.079*folds;
 const face=smooth(-.54,.17,z);
 for(const [cx,cy,r,f] of pits){
  const rr=Math.hypot(x-cx,(y-cy)*.92)/r+(mid-.52)*.14;
  const d=face*f, rim=.19*gauss((rr-.99)/.23)*(1-.43*range01((y-cy)*5));
  const bowl=(1-smooth(.48,.99,rr))*.20;
  h+=d*(rim-bowl);
  albedo+=d*(rim*.45-bowl*.34);
 }
 out[0]=range01(h);out[1]=range01(albedo);
 return out;
}

let baked;
export function crownFloorMap(){
 if(baked)return baked;
 const width=864,height=432,N=width*height,data=new Uint8Array(N*4);
 const fields=new Float32Array(N), a=new Float32Array(2);
 const x=new Float64Array(width),z=new Float64Array(width),c=new Float64Array(height);
 for(let i=0;i<width;i++){
  const l=2*Math.PI*((i+.5)/width-.5);x[i]=Math.sin(l);z[i]=Math.cos(l);
 }
 for(let j=0;j<height;j++){
  const phi=Math.PI*((j+.5)/height-.5),y=Math.sin(phi);c[j]=Math.cos(phi);
  for(let i=0;i<width;i++){
   sampleCrownFloor(x[i]*c[j],y,z[i]*c[j],a);
   const q=j*width+i;fields[q]=a[0];data[q*4]=Math.round(255*a[0]);data[q*4+1]=Math.round(255*a[1]);
  }
 }
 for(let j=0;j<height;j++){
  const prev=Math.max(0,j-1),next=Math.min(height-1,j+1);
  const eu=2*Math.PI/width*Math.max(.022,c[j]), ev=Math.PI/height*(next-prev);
  for(let i=0;i<width;i++){
   const q=j*width+i,e=j*width+(i+1)%width,w=j*width+(i+width-1)%width;
   const a=(fields[e]-fields[w])/(2*eu)*CROWN_HEIGHT;
   const b=(fields[next*width+i]-fields[prev*width+i])/ev*CROWN_HEIGHT;
   data[q*4+2]=Math.round(range01(a+.5)*255);
   data[q*4+3]=Math.round(range01(b+.5)*255);
  }
 }
 baked={width,height,data};return baked;
}
