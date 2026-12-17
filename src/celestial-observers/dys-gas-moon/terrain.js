// Fractions of a radius, not Cassini measurements. Reuse the seeded impact
// noise and regolith kernels from bh-moon; the folds are unique to this world.
const fade=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;
function ramp(a,b,x){return fade(Math.max(0,Math.min(1,(x-a)/(b-a))));}
function hash(n){n=Math.imul(n^(n>>>16),0x21f0aaad);n=Math.imul(n^(n>>>15),0x735a2d97);return ((n^(n>>>15))>>>0)/4294967296;}
function n3(x,y,z,f){
 x*=f;y*=f;z*=f;
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=fade(x-i),v=fade(y-j),w=fade(z-k);
 const a=i+j*389+k*9547,b=a+9547;
 return mix(mix(mix(hash(a),hash(a+1),u),mix(hash(a+389),hash(a+390),u),v),
  mix(mix(hash(b),hash(b+1),u),mix(hash(b+389),hash(b+390),u),v),w)-.5;
}
function pit(q){
 // Flattened floor, steep inner slope, narrow rim and a long outer apron.
 return -.27*(1-ramp(.47,.99,q))+.099*(q<1?ramp(.79,1,q):1-ramp(1,1.24,q))+.030*(1-ramp(1,1.56,q));
}

const {sin,cos,abs,max,min,floor,sqrt,exp}=Math;
export function fault(t){
 return .35*t-.008+.056*sin(17*t-.55)+.018*sin(26*t+1.8)+.0095*sin(52*t-.4)+.002*sin(93*t);
}
export function branch(t){return fault(t)*.78+.161-.049*t+.015*sin(11*t+2.2);}
const pits=Array.from({length:33},()=>[]);
for(let i=0;i<1150;i++){
 const y=hash(i+117)*1.86-1,az=hash(i+2982)*2*Math.PI,d=sqrt(1-y*y);
 const x=d*sin(az),z=d*cos(az),r=.011+.083*hash(i+12271)**5;
 const p={x,y,z,r,relief:r*(.4+.58*hash(i+38929))};
 for(let row=0;row<33;row++)if(abs(y-((row+.5)/16-1))<.033+1.52*r)pits[row].push(p);
}
function rift(u){
 return .0065*exp(-((abs(u)-1.24)**2)/.35)-.016*exp(-u*u*2.2)-.005*exp(-u*u*.28);
}
export function field(x,y,z){
 const shelf=n3(x,y,z,4.2),fold=n3(y,z,x,11),chaos=n3(z,x,y,37),grit=n3(x,y,z,118);
 const line=x*.81+z*.37-y*.23+.086*shelf+.038*fold+.007*chaos;
 const seam=abs(sin(line*12.3+1.8*sin(z*5.3+.6)+.71*cos(y*9.25-2.6*x)));
 const seam2=abs(sin((1.54*z+.31*x+y*.68+.028*fold+.017*chaos)*18.9));
 const strain=ramp(.04,.6,.22+shelf*.8+.83*fold);
 const shear=(.008*ramp(.75,.95,seam)-.011*ramp(.95,1,seam))*strain;
 let h=.022*shelf+.009*fold+.005*chaos+.0023*grit+shear+.0038*seam2*(1-strain);
 let shade=.81+.17*shelf+.17*fold+.1*chaos-.14*strain*ramp(.90,.995,seam);
 for(const p of pits[floor((y+1)*16)]??[]){
  const a=x-p.x,b=y-p.y,c=z-p.z,r2=(a*a+b*b+c*c)/(p.r*p.r);
  if(r2>2.4)continue;
  const u=sqrt(r2)*(1+.14*chaos+.058*grit);
  h+=p.relief*pit(u);
  shade+=.105*exp(-28*(u-1)**2)-.059*max(0,1-u);
 }
 if(y>.61){
  const t=ramp(.61,.917,y);
  const d=x-fault(z),a=branch(z);
  const width=.013+.0037*sin(z*31)+.004*chaos;
  const r=(d+.0032*chaos+.001*grit)/width;
  const q=(x-a+.0036*chaos)/(.011+.003*fold);
  const k=(x+.204-.08*sin(6*z)-.24*z+.022*cos(17*z)+.005*chaos)/.012;
  const wrinkled=abs(sin((x-.48*z+.031*fold+.033*shelf+.007*chaos)*90));
  const micro=.0025*wrinkled+.0019*grit+.0021*chaos;
  const cuts=rift(r)+.71*rift(q)+.66*rift(k)*ramp(-.43,-.21,z);
  const blue=exp(-.47*r*r)+.75*exp(-.66*q*q)+.7*exp(-.66*k*k)*ramp(-.43,-.21,z);
  h+=t*(cuts+micro-.57*shear);
  shade+=t*(.06-.54*blue+.07*wrinkled);
 }
 return [1+h,min(1,max(0,shade))];
}
function positionAt(x,z){
 const y=sqrt(1-x*x-z*z),h=field(x,y,z)[0];
 return [x*h,y*h,z*h];
}
export function sources(count=176){
 // Equal arc length, not equal z. No extra power where the fault bends.
 const steps=count*5,arc=[0],z0=-.357,z1=.364,dz=(z1-z0)/steps;
 for(let i=1;i<=steps;i++){
  const z=z0+i*dz;arc[i]=arc[i-1]+Math.hypot(dz,fault(z)-fault(z-dz));
 }
 const vents=[];let j=1;
 for(let i=0;i<count;i++){
  const s=(i+.5)/count,target=arc[steps]*s;
  while(j<steps&&arc[j]<target)j++;
  const z=z0+dz*(j-1+(target-arc[j-1])/(arc[j]-arc[j-1])),x=fault(z);
  const base=positionAt(x,z);
  const taper=ramp(0,.1,min(s,1-s));
  vents.push({base,x,z,jet:false,dir:[x*1.48+.035*sin(z*17),1,z*.98-.038*sin(x*15)],
   width:.0065,spread:.047,height:.57+.143*sin(z*9+.4)+.06*cos(25*z),power:taper*176/count});
 }
 const z=.213,x=branch(z);
 vents.push({base:positionAt(x,z),x,z,jet:true,dir:[x+.19,1,z*.86],width:.008,spread:.046,height:.81,power:6.4});
 return vents;
}
export function snowMap(size=512){
 const a=new Float32Array(size*size),at=(x,y)=>((y+size)%size)*size+(x+size)%size;
 for(let f=8;f<=size;f*=2){
  const grid=new Float32Array(f*f),stride=f/size,amp=.30*Math.pow(8/f,.51);
  for(let i=0;i<f*f;i++)grid[i]=amp*(hash(i+f*853)-.5);
  for(let y=0;y<size;y++){
   const j=Math.floor(y*stride),k=(j+1)%f,v=fade(y*stride-j);
   for(let x=0;x<size;x++){
    const i=Math.floor(x*stride),h=(i+1)%f,u=fade(x*stride-i);
    a[y*size+x]+=mix(mix(grid[f*j+i],grid[f*j+h],u),mix(grid[f*k+i],grid[f*k+h],u),v);
   }
  }
 }
 for(let i=0;i<890;i++){
  const cx=Math.floor(hash(i+1947)*size),cy=Math.floor(hash(i+7814)*size);
  const r=1+Math.pow(hash(i+2600),6)*9,extent=Math.ceil(1.6*r),amp=(.48+.49*hash(i+6945))*Math.sqrt(r)*.29;
  for(let y=-extent;y<=extent;y++)for(let x=-extent;x<=extent;x++){
   a[at(cx+x,cy+y)]+=amp*pit(Math.sqrt(x*x+y*y)/r);
  }
 }
 const map=new Uint8ClampedArray(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x;
  map[i*4]=128+(a[at(x-1,y)]-a[at(x+1,y)])*486;
  map[i*4+1]=128+(a[at(x,y-1)]-a[at(x,y+1)])*486;
  map[i*4+2]=127+a[i]*370;map[i*4+3]=255;
 }
 return new Uint8Array(map.buffer);
}

