// Spherical signed relief. Heights, offsets and widths are invented fractions
// of this model radius, not values inferred from LROC or its image scale.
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
const classes=Array.from({length:22},()=>[]);
for(let i=0;i<408;i++){
 const y=hash(i+528)*2-1,a=hash(i+1867)*Math.PI*2,r=Math.sqrt(1-y*y);
 const x=Math.sin(a)*r,z=Math.cos(a)*r,d=.021+.129*Math.pow(hash(i+7490),6);
 if(z>.61 && Math.abs(x)<.45+d && Math.abs(y)<.24+d && d>.036)continue;
 const p={x,y,z,d,depth:d*(.44+.50*hash(i+189))};
 for(let j=0;j<22;j++)if(Math.abs(y-(j*.1-.95))<d*1.75+.06)classes[j].push(p);
}
export function faultAxis(x){return -.018-.071*x+.0051*Math.sin(19*x+.66)+.003*Math.sin(49*x+2.01);}
export function localRelief(x,y,stage,warp=0,residual=0){
 const cut=y-faultAxis(x);
 const move=stage===0?0:(ramp(-.015,.015,cut)-.5)*.139;
 const sx=x+.164-move,sy=y+.005;
 const q=Math.sqrt(sx*sx+sy*sy)/.209;
 const radius=q*(1+.048*warp+.029*residual);
 // Broken terraces on the old, collapsed wall. They move with the rim.
 const bench=.0088*(1-ramp(.015,.094,Math.abs(radius-.746)))*ramp(-.114,.055,sy+.33*sx);
 const knoll=.024*(1-ramp(.005,.058,Math.hypot(sx-.012,sy-.019)));
 const shear=(1-ramp(.35,.58,Math.abs(x)))*(1-ramp(.05,.16,Math.abs(cut)));
 const displacement=stage===0?0:shear*(.0135*(ramp(-.01,.01,cut)-.5)-.009*(1-ramp(.002,.020,Math.abs(cut))));
 const fresh=Math.hypot(x-.204,y+.028)/.105*(1+.024*residual+.011*warp);
 const cover=stage===2?1-ramp(1.03,1.38,fresh):0;
 const fractured=.209*pit(radius)*(1+warp*.20+residual*.08)+bench+knoll+displacement;
 const height=fractured*(1-cover)+(stage===2?.105*pit(fresh):0);
 return {height,old:radius,young:fresh,cover,cut};
}
export function sampleSurface(x,y,z){
 const broad=n3(x,y,z,3.9),upland=n3(x,y,z,8),slope=n3(x,y,z,19),grit=n3(x,y,z,47);
 const district=.059*broad+.028*upland+.013*slope+.006*grit;
 const warp=2*slope+grit;
 let small=0;
 for(const p of classes[Math.floor((y+1)*10)]??[]){
  const dy=y-p.y,dx=x-p.x,dz=z-p.z,dist=dx*dx+dy*dy+dz*dz;
  if(dist>p.d*p.d*2.9)continue;
  small+=p.depth*pit(Math.sqrt(dist)/p.d*(1+.09*grit+.06*slope));
 }
 const h=1+district+small+.013*x*y-.019*y*y+.008*Math.sin(9*z+1.8*x);
 if(z<.72)return [h,h,h,.0];
 const orig=localRelief(x,y,0,warp,grit),slip=localRelief(x,y,1,warp,grit),late=localRelief(x,y,2,warp,grit);
 const fadeOut=ramp(.72,.83,z);
 return [h+orig.height*fadeOut,h+slip.height*fadeOut,h+(late.height-.88*late.cover*small)*fadeOut,late.cover];
}
// Tiled microtopography, made locally with a fixed seed. Tiny eroded impacts
// mingle with blocky regolith; broad geology stays anchored on the sphere.
export function microTerrain(size=512){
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
