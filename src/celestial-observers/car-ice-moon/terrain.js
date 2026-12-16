const cap=v=>Math.min(1,Math.max(0,v)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=cap((x-a)/(b-a));return t*t*(3-2*t);};
const bell=t=>Math.exp(-t*t);
function h(x,y,z){
 let n=Math.imul(x,0x447cc97f)^Math.imul(y,0x873a3c15)^Math.imul(z,0x19349663);
 n=Math.imul(n^(n>>>15),0xddafe551);
 return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y,z){
 const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
 const u=smooth(0,1,x-a),v=smooth(0,1,y-b),w=smooth(0,1,z-c);
 return mix(mix(mix(h(a,b,c),h(a+1,b,c),u),mix(h(a,b+1,c),h(a+1,b+1,c),u),v),
  mix(mix(h(a,b,c+1),h(a+1,b,c+1),u),mix(h(a,b+1,c+1),h(a+1,b+1,c+1),u),v),w);
}
const features=[
 [-.54,.26,.19,.58],[-.34,-.42,.084,.58],[.62,.33,.09,.53],
 [.37,-.48,.11,.66],[-.63,-.37,.053,.72],[.73,-.03,.057,.43],
 [.16,-.54,.041,.50],[-.23,.58,.054,.48],
];
const crossings=[[-.53,.22,.064,1.17,.66],[-.31,-.31,.064,-.6,.83],
 [-.065,.31,.064,1.14,1.], [.22,.27,.038,-.2,.88],[.40,-.25,.069,2.1,.65],[.64,.15,.062,.61,.48]];
export const RELIEF=.028;
export function sampleFloor(x,y,z,out=new Float32Array(2)){
 const broad=noise(x*5.7+8,y*6.5-5,z*6.7),ridge=noise(15*x-12,17*y+20,14*z+2);
 const fine=noise(71*x+.8,73*y+5,69*z+11),rough=noise(36*x+8,33*y-3,32*z+3);
 const face=smooth(-.24,.36,z);
 let height=.45+.12*(broad-.5)+.074*(ridge-.50)+.034*(fine-.5)+.055*(rough-.5);
 let value=.55+.31*(broad-.5)+.16*(ridge-.5)+.096*(fine-.5)+.10*(rough-.5);
 for(const [k,s,c,w,amt] of crossings){
  const axis=y-k-s*x-c*Math.sin(x*4.7+w)+.021*(rough-.5);
  const localized=face*amt*(.57+.43*noise(10*x+w,8*y,8*z))*smooth(-.89,-.62,x)*(1-smooth(.57,.92,x));
  const core=bell(axis/(.014+.005*ridge)),rim=bell((Math.abs(axis)-.019)/.013);
  height+=localized*(.11*rim-.10*core);value+=localized*(.036*rim-.148*core);
 }
 for(const [a,b,r,d] of features){
  const rr=Math.hypot((x-a)*.94,(y-b)*1.02)/r+.14*(rough-.5);
  const rim=bell((rr-1)/.23), hollow=1-smooth(.31,1,rr);
  height+=(.19*rim-.22*hollow)*d*face;value+=(.09*rim-.065*hollow)*d*face;
 }
 out[0]=cap(height);out[1]=cap(value);return out;
}
let cache;
export function bakeWedgeFloor(){
 if(cache)return cache;
 const w=864,h=432,N=w*h,pixels=new Uint8Array(4*N), heights=new Float32Array(N);
 const seed=new Float32Array(2),x=new Float64Array(w),z=new Float64Array(w),c=new Float64Array(h);
 for(let i=0;i<w;i++){const a=2*Math.PI*((i+.5)/w-.5);x[i]=Math.sin(a);z[i]=Math.cos(a);}
 for(let j=0;j<h;j++){
  const l=Math.PI*((j+.5)/h-.5),y=Math.sin(l);c[j]=Math.cos(l);
  for(let i=0;i<w;i++){
   const p=j*w+i;sampleFloor(c[j]*x[i],y,c[j]*z[i],seed);
   heights[p]=seed[0];pixels[4*p]=Math.round(255*seed[0]);pixels[4*p+1]=Math.round(255*seed[1]);
  }
 }
 for(let j=0;j<h;j++){
  const up=Math.min(h-1,j+1),down=Math.max(0,j-1);
  const dx=4*Math.PI/w*Math.max(.02,c[j]),dy=Math.PI/h*(up-down);
  for(let i=0;i<w;i++){
   const p=j*w+i,l=j*w+(i+w-1)%w,r=j*w+(i+1)%w;
   pixels[4*p+2]=Math.round(255*cap(.5+(heights[r]-heights[l])*RELIEF/dx));
   pixels[4*p+3]=Math.round(255*cap(.5+(heights[up*w+i]-heights[down*w+i])*RELIEF/dy));
  }
 }
 cache={width:w,height:h,pixels};return cache;
}
