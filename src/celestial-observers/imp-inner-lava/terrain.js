// Hand-directed fictional flow paths; coordinates are model longitude/latitude (radians).
// Older lobes are wider than the interrupted open channel. UV-seam-safe ground
// uses only 3D noise and the authored vent province never reaches the seam.
const MAIN=[[-.82,.29],[-.63,.31],[-.47,.19],[-.30,.20],[-.12,.05],[.05,-.03],[.25,-.045],[.36,-.20],[.50,-.37],[.71,-.39]];
const LOWER=[[-.22,.14],[-.20,-.04],[-.33,-.12],[-.51,-.15],[-.68,-.30]];
const UPPER=[[.05,-.03],[.22,.03],[.41,.15],[.57,.13],[.73,.19],[.90,.12]];
const EXTINCT=[[.24,.45],[.46,.38],[.56,.29],[.79,.303],[1.13,.40],[1.23,.31]];
const FAMILY=[MAIN,LOWER,UPPER,EXTINCT];
const min01=x=>Math.max(0,Math.min(1,x));
const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(l,h,x)=>{const t=min01((x-l)/(h-l));return t*t*(3-2*t);};
function hash(x,y,z){
 let n=Math.imul(x,0x6c50b47c)^Math.imul(y,0xb8ad6935)^Math.imul(z,0x1b56c4e9);
 n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);
 return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y,z){
 const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
 const f=x-a,g=y-b,h=z-c;
 const u=f*f*(3-2*f),v=g*g*(3-2*g),w=h*h*(3-2*h);
 return lerp(lerp(lerp(hash(a,b,c),hash(a+1,b,c),u),lerp(hash(a,b+1,c),hash(a+1,b+1,c),u),v),
   lerp(lerp(hash(a,b,c+1),hash(a+1,b,c+1),u),lerp(hash(a,b+1,c+1),hash(a+1,b+1,c+1),u),v),w);
}
function closest(x,y,p,out){
 let best=10,along=0;
 for(let i=1;i<p.length;i++){
  const [a,b]=p[i-1],[c,d]=p[i],dx=c-a,dy=d-b;
  const t=min01(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy));
  const ds=(x-a-t*dx)**2+(y-b-t*dy)**2;
  if(ds<best){best=ds;along=(i-1+t)/(p.length-1);}
 }
 out[0]=Math.sqrt(best);out[1]=along;
}
function crater(x,y,cx,cy,r,e=1){
 const a=Math.hypot((x-cx)*e,(y-cy)/e)/r;
 return -.12*Math.exp(-a*a*3.3)+.13*Math.exp(-(((a-1.02)*6.4)**2));
}
export function sample(lon,lat,out=[0,0,0,0]){
 const dx=Math.cos(lon)*Math.cos(lat),dy=Math.sin(lat),dz=Math.sin(lon)*Math.cos(lat);
 const n0=noise(dx*6+24,dy*6-19,dz*6+37);
 const n1=noise(dx*14-18,dy*14+17,dz*14-5);
 const n2=noise(dx*31+7,dy*31+88,dz*31-30);
 const n3=noise(dx*68+22,dy*68-53,dz*68-8);
 const fine=noise(dx*145+17,dy*145-1,dz*145+50);
 const p=lon+(n1-.5)*.11+(n2-.5)*.042,q=lat+(n0-.50)*.08+(n2-.5)*.055;
 let lobe=0, hot=0, bedding=0;
 const scratch=[0,0];
 if(lon> -1.30&&lon<1.62&&lat>-.75&&lat<.75){
  for(let i=0;i<FAMILY.length;i++){
   closest(p,q,FAMILY[i],scratch);
   const [d,t]=scratch;
   const width=[.168,.085,.074,.071][i]*(.69+.31*Math.sin(17*t+1.1)**2)+(n2-.5)*.035;
   const cover=1-smooth(width*.84,width*1.22,d);
   lobe=Math.max(lobe,cover*(.83+i*.035));
   // Ropy, nested folds along the margins. The cooled lobe floor is smooth
   // enough that narrow flow shoulders and scalloped boundaries read in relief.
   const rim=smooth(.40,.68,d/width)*cover;
   const ribs=Math.sin(17*d/width+9*t+n3*2.3+1.4*Math.sin(t*24));
   bedding=Math.max(bedding,rim*(.18+.82*smooth(.22,.89,ribs)));
   if(i<3){
    // Discontinuous open fissures plus a few breakouts on front, not fully molten lobes.
    const aperture=[.018,.012,.011][i]*(.60+.65*n3);
    const channel=1-smooth(aperture*.25,aperture,d);
    const exposed=smooth(.40,.74, n2*.53+n3*.32+fine*.15+(i===0?.07:0));
    const breakouts=[.23,.56,.84][i];
    const front=1-smooth(.012,.055,Math.hypot((t-breakouts)*1.5,d*.8));
    hot=Math.max(hot,(channel*exposed+front*.57)*(i===0?1:.44));
   }
  }
  const ventD=Math.hypot((p+.76)*.95,q-.289);
  hot=Math.max(hot,(1-smooth(.015,.062,ventD))*(.29+.73*fine));
 }
 const mesa=smooth(.28,.83,n0*.64+n1*.36);
 const ridge=Math.pow(1-Math.abs(n1*2-1),3)*.42 + Math.pow(1-Math.abs(n2*2-1),4)*.25;
 let height=.24 + .29*mesa + ridge*.23 + .050*n3 + .034*fine - .138*lobe + .081*bedding;
 height+=crater(p,q,-.59,.36,.22,.99)+crater(p,q,.88,-.36,.17,.89)+crater(p,q,-1.09,-.42,.14,1.15)+crater(p,q,.35,.56,.15,.92);
 const grain=n2*.10+n3*.17+fine*.10;
 const bed=.34+.37*n0+.18*mesa+grain;
 const fl=.24+grain*.62+.08*n1+.045*Math.sin(47*q+17*p+n2*13)+.21*bedding;
 out[0]=min01(lerp(bed,fl,lobe));out[1]=min01(height);out[2]=min01(hot*1.72);out[3]=min01(lobe);
 return out;
}
let atlas;
export function raster(W=768,H=384){
 if(atlas&&atlas.w===W&&atlas.h===H)return atlas.data;
 const data=new Uint8Array(W*H*4),v=[0,0,0,0];
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  sample(((i+.5)/W-.5)*Math.PI*2,((j+.5)/H-.5)*Math.PI,v);
  for(let k=0;k<4;k++)data[(j*W+i)*4+k]=Math.round(v[k]*255);
 }
 atlas={w:W,h:H,data};return data;
}
