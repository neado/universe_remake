const cap=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=cap((x-a)/(b-a));return t*t*(3-2*t);};
const bell=x=>Math.exp(-x*x);
function h(x,y,z){
 let a=Math.imul(x,0x66a94555)^Math.imul(y,0x2e5051a5)^Math.imul(z,0xde4f3785);
 a=Math.imul(a^(a>>>15),0x4ca55ec7);
 return ((a^(a>>>16))>>>0)/4294967295;
}
function n(x,y,z){
 const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
 const s=smooth(0,1,x-a),t=smooth(0,1,y-b),u=smooth(0,1,z-c);
 return mix(mix(mix(h(a,b,c),h(a+1,b,c),s),mix(h(a,b+1,c),h(a+1,b+1,c),s),t),
  mix(mix(h(a,b,c+1),h(a+1,b,c+1),s),mix(h(a,b+1,c+1),h(a+1,b+1,c+1),s),t),u);
}
const pits=[
 [-.58,-.29,.14,.97],[.43,-.39,.18,.92],[.61,.32,.094,.73],[.22,.52,.072,.68],
 [-.41,.50,.048,.60],[-.59,.49,.077,.75],[.57,-.09,.056,.72],[.24,-.54,.063,.79],
 [-.26,-.53,.069,.66],[-.28,-.36,.047,.81],[.78,.10,.049,.68],[.28,.05,.045,.40],
];
const terraces=[
 [-.198,.059,.84],[-.108,.039,1.00],[-.016,.047,.75],[.086,.036,.88],[.174,.058,.51],
];
export const RELIEF=.041;
export function terraceAxis(u){
 return .66*Math.sqrt((u+.15)*(u+.15)+.018)-.287 + .051*Math.sin(u*8.4+.72);
}
export function sampleOlympusFloor(x,y,z,out=new Float32Array(3)){
 const patch=smooth(-.25,.38,z);
 const broad=n(6.8*x+3,7.8*y-4,7.1*z+6);
 const texture=n(24*x-8,21*y+2,19*z+8);
 const grain=n(73*x+14,71*y-7,72*z-8);
 const rough=n(39*x-1,35*y+16,32*z+7);
 const a=.91*x+.415*y,b=-.415*x+.91*y;
 const side=smooth(-.84,-.61,a)*(1.-smooth(.44,.72,a));
 const t=b-terraceAxis(a)+.016*(texture-.5)+.011*(rough-.53);
 const edges=side*patch*(.64+.36*smooth(.16,.81,z));
 let height=.48+.18*(broad-.51)+.078*(texture-.49)+.040*(grain-.5)+.034*(rough-.48);
 let shade=.455+.42*(broad-.50)+.19*(texture-.47)+.12*(grain-.50)+.03*(rough-.5);
 let geom=0;
 for(let i=0;i<terraces.length;i++){
  const [m,w,q]=terraces[i];
  const erosion=smooth(.20,.59,texture)*bell((a+.38+(i%2)*.4)/.41);
  const taper=1-.39*erosion;
  const lo=smooth(-w*.84,-w*.20,t-m), hi=smooth(w*.16,w*.72,t-m);
  const inner=lo-hi, slope=bell((t-m+w*.33)/(w*.35));
  height+=(.37*inner-.09*bell((t-m-w*.71)/(w*.40)))*q*edges*taper;
  shade+=(.047*inner+.056*slope-.024*bell((t-m-w*.72)/(w*.46)))*q*edges;
  geom+=inner*q*edges;
 }
 const terraceApron=smooth(-.42,-.26,t)*(1-smooth(.26,.45,t))*edges;
 height+=.08*terraceApron-.065*bell((t+.274)/.048)*edges*(.82+.18*rough);
 shade+=.032*terraceApron-.04*bell((t+.26)/.062)*edges;
 for(const [cx,cy,r,amount] of pits){
  const d=Math.hypot((x-cx)*1.06,(y-cy)*.94)/r+(texture-.54)*.12;
  const rim=.195*bell((d-.97)/.215)*(1-.39*cap((y-cy)*7));
  const bowl=.22*(1-smooth(.41,.94,d)),strength=amount*patch;
  height+=strength*(rim-bowl);shade+=strength*(.5*rim-.44*bowl);
 }
 out[0]=cap(height);out[1]=cap(shade);out[2]=cap(geom);
 return out;
}
let baked;
export function olympusMap(){
 if(baked)return baked;
 const width=896,height=448,len=width*height, results=new Uint8Array(len*4), exact=new Float32Array(len);
 const data=new Float32Array(3), x=new Float64Array(width),z=new Float64Array(width),cos=new Float64Array(height);
 for(let i=0;i<width;i++){const p=2*Math.PI*((i+.5)/width-.5);x[i]=Math.sin(p);z[i]=Math.cos(p);}
 for(let j=0;j<height;j++){
  const p=Math.PI*((j+.5)/height-.5),y=Math.sin(p);cos[j]=Math.cos(p);
  for(let i=0;i<width;i++){
   sampleOlympusFloor(x[i]*cos[j],y,z[i]*cos[j],data);
   const k=j*width+i;
   exact[k]=data[0];results[k*4]=Math.round(data[0]*255);results[k*4+1]=Math.round(data[1]*255);
  }
 }
 for(let j=0;j<height;j++){
  const prev=Math.max(0,j-1),next=Math.min(height-1,j+1);
  const v=Math.PI/height*(next-prev), u=4*Math.PI/width*Math.max(.02,cos[j]);
  for(let i=0;i<width;i++){
   const k=j*width+i;
   const dl=(exact[j*width+(i+1)%width]-exact[j*width+(i+width-1)%width])*RELIEF/u;
   const db=(exact[next*width+i]-exact[prev*width+i])*RELIEF/v;
   results[k*4+2]=Math.round(255*cap(.5+dl/1.4));results[k*4+3]=Math.round(255*cap(.5+db/1.4));
  }
 }
 baked={width,height,data:results};return baked;
}
