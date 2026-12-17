/**
 * Original synthetic terrain, never telemetry. Units internally are texels.
 * Longitude repeats, and polar cap amplitudes die down to a single pole.
 */
export const PI=Math.PI, TAU=PI*2, W=4096, H=W/2, SCALE=W/TAU;
export const SITES=Object.freeze([
 {name:'Harrow Basin',zh:'深辐盆地',lon:.29,lat:.09,radius:.235},
 {name:'Glass Meridian',zh:'琉璃断带',lon:-.86,lat:-.22,radius:.12},
 {name:'Blue Crown',zh:'蓝冠环山',lon:1.39,lat:.53,radius:.148},
 {name:'Far Rim',zh:'远岸冰原',lon:2.67,lat:-.06,radius:.30},
].map(Object.freeze));
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export function rng(seed){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
}
const rand=rng(453866), lut=Float32Array.from({length:65536},()=>rand()*2-1);
export function noise(x,y,mask=255) {
 let a=Math.floor(x), b=Math.floor(y);
 let u=x-a,v=y-b; u=u*u*(3-2*u); v=v*v*(3-2*v);
 const q=(b&255)<<8, r=((b+1)&255)<<8, l=a&mask, h=(a+1)&mask;
 return (lut[q+l]*(1-u)+lut[q+h]*u)*(1-v)+(lut[r+l]*(1-u)+lut[r+h]*u)*v;
}
function baseIce(N){
 const h=new Float32Array(N), a=new Float32Array(N);
 for(let y=0;y<H;y++) {
   const cos=Math.cos((y-H*.5)/SCALE);
   for(let x=0;x<W;x++){
     const i=y*W+x;
     const w=noise(x/128,y/128,31),v=noise(x/64,y/64+2,63);
     const u=x+57*w+9*v, t=y+69*v+7*w;
     const f=noise(u/256,t/256,15), k=noise(u/32,t/32,127);
     const plain=clamp(.5+1.6*f+.63*w+.44*k);
     const b=noise(u/16,t/16)*.5+noise(x/8,y/8)*.38+noise(x/4,y/4)*.24;
     const m=noise(x/2,y/2)*.6+noise(x,y)*.4;
     const ridges=(1-Math.abs(k*1.2+b))**4;
     h[i]=3.3*f+1.3*v+2.5*w+.73*k+(1.7*b+.47*m+.47*ridges)*(.25+1.5*plain)*cos;
     a[i]=.626+.32*f+.175*w+.114*k+.08*b+.044*m+.061*ridges;
   }
 }
 return {h,a};
}
function impacts(h,a){
 const next=rng(138562);
 function bowl(cx,cy,r,strength,spray=0) {
    const cos=Math.max(.27,Math.cos((cy-H*.5)/SCALE));
    const d=Math.ceil(r*(1.36+spray*1.5)), dx=Math.ceil(d/cos), seed=next()*123;
    const blk=Math.min(r*.27,3.5+Math.sqrt(r)*.51)*strength;
    const peak=clamp((r-12)*.026);
    for(let y=Math.max(0,cy-d);y<=Math.min(H-1,cy+d);y++){
     const fy=(y-cy)/r;
     for(let x=cx-dx;x<=cx+dx;x++){
       const fx=(x-cx)*cos/r, ds=fx*fx+fy*fy;
       if(ds>1.88&&!spray||ds>7.86)continue;
       const i=(x&(W-1))+y*W;
       const raw=Math.sqrt(ds);
       const chipping=noise(fx*5+seed,fy*5)+.53*noise(fx*16,fy*16+seed);
       const v=raw*(1+.063*chipping+.056*noise(fx*2,fy*2));
       if(v>1.34||spray&&v>.88){
         if(!spray)continue;
         const phi=Math.atan2(fy,fx)*32;
         const fan=clamp(.38+.54*noise(phi,seed)+.34*noise(phi*7,v+seed)+.24*noise(phi*21,v+seed));
         a[i]+=spray*.31*fan*fan*clamp((2.66-v)/1.32);
         if(v>1.34)continue;
       }
       const dish=clamp((.99-v)*3.75), slope=1-dish*dish*(3-2*dish);
       const rim=clamp(1-Math.abs(1-v)*7.1);
       const central=clamp((.24-v)*4)*peak;
       const platform=clamp((1.34-v)*2.94);
       const terraced=peak*.1*clamp(1-Math.abs(.86-v)*14);
       const fragments=noise(x*.23,y*.22)*.28+noise(x*.81,y*.82)*.24;
       const erosion=clamp(.67+noise(fx*1.45+seed,fy*1.45)*.79+.25*chipping+.24*noise(x*.073,y*.073),.012,1);
       h[i]+=erosion*blk*(slope-1+rim*(.46+.24*fragments)+central*(.76+fragments)+.13*platform+terraced);
       a[i]+=erosion*strength*(.18*rim+.064*platform-.08*dish+.12*central);
     }
    }
 }
 for(const [i,s] of SITES.entries())if(i!==1)bowl(Math.round(W/2+s.lon*SCALE),Math.round(H/2-s.lat*SCALE),s.radius*SCALE,.96,i===0?1:.45);
 for(let j=0;j<12400;j++) {
   const r=1.8+Math.pow(next(),4)*(j<86?72:j<870?34:10);
   bowl(Math.floor(next()*W),Math.floor((.5-Math.asin((next()-.5)*1.994)/PI)*H),r,.38+.7*next(),j%497===0?.97:0);
 }
}
function fractures(h,a){
 const next=rng(49026);
 // Min distance in a finite strip. Adjacent segments may overlap but never
 // add the same ridge twice. Segments wrap the longitudinal seam.
 const field=new Float32Array(W*H), weight=new Float32Array(W*H);
 function segment(x,y,X,Y,width,strength) {
    const dx=X-x,dy=Y-y,ll=1/(dx*dx+dy*dy);
    const l=Math.floor(Math.min(x,X)-width), r=Math.ceil(Math.max(x,X)+width);
    const t=Math.max(0,Math.floor(Math.min(y,Y)-width)), b=Math.min(H-1,Math.ceil(Math.max(y,Y)+width));
    for(let v=t;v<=b;v++){
      for(let u=l;u<=r;u++){
        const f=clamp(((u-x)*dx+(v-y)*dy)*ll);
        const du=u-x-f*dx,dv=v-y-f*dy;
        const d=1-Math.sqrt(du*du+dv*dv)/width;
        const i=v*W+(u&(W-1));
        if(d>field[i]) {field[i]=d;weight[i]=strength;}
      }
    }
 }
 function rift(x,y,length,bearing,bend,width,depth,branches=1) {
   const n=Math.ceil(length/8), phase=next()*6.28;
   let X=x,Y=y, walk=0;
   for(let j=0;j<n;j++){
     const s=j/n;
     walk=.95*walk+.11*(next()-.5);
     const angle=bearing+(s-.5)*bend+Math.sin(phase+s*7.2)*.088+walk;
     const taper=.12+.88*clamp(Math.min(s,1-s)*6);
     const w=width*taper*(.62+.41*next()+.28*Math.sin(phase+19*s)+.12*Math.sin(4.21*phase+86*s));
     X=x+Math.cos(angle)*8;Y=y+Math.sin(angle)*8;
     segment(x,y,X,Y,Math.max(.6,w),depth*taper);
     if(branches&&next()<.035&&s>.1&&s<.87)rift(x,y,length*(.08+next()*.41),angle+(next()-.5)*1.75,bend+next()-.5,width*(.25+next()*.28),depth*.74,branches-1);
     x=X;y=Y;
   }
 }
 for(let k=0;k<1600;k++){
   const large=k<47;
   rift(next()*W,next()*H,large?550+next()*1470:100+next()**2*550,
     next()<.43?.68+next()*.91:-.91+next()*.81,(next()-.5)*1.27,
     large?4+next()*16:1.2+next()*4.75,large?.82+next()*.35:.19+next()*.75,large?2:0);
 }
 // Two prominent spreading centres in the near hemisphere and one family
 // of curved, braided troughs. Companion ridges flank each central chasm.
 rift(1595,1577,1250,-.87,.48,30,1.25,2);
 rift(1660,510,864,.58,-.29,17,1.14,2);
 rift(2155,720,398,.94,-.96,11,.93,2);
 rift(1354,1250,716,-.73,.25,12,1.17,2);
 rift(1835,1152,552,-1.08,.4,9,1.24,1);
 rift(934,878,1130,.48,-.63,36,1.43,2);
 rift(2298,581,760,1.08,-.37,9,1.33);
 rift(1114,1630,1310,-.81,-.4,15,1.18);
 
 for(let y=0;y<H;y++){
   // Blend into polar stereographic-style procedural terraces to prevent
   // elongated cylindrical marks converging to a pinwheel at high latitude.
   const radius=Math.min(y,H-1-y);
   const factor=clamp((radius-135)/186);
   const cap=factor*factor*(3-2*factor);
   for(let x=0;x<W;x++){
     const i=y*W+x;
     const w=noise(x/128,y/128,31)*24+noise(x/32,y/32,127)*8.6+noise(x/8,y/8)*2.6+noise(x/2,y/2)*.42;
     const z=noise(x/256,y/256+35,15)*49+noise(x/64,y/64+35,63)*14+noise(x/16,y/16+13)*3.5+noise(x/4,y/4)*1.6;
     const ax=x+w, ay=clamp(y+z,0,H-1.001), ix=Math.floor(ax), iy=Math.floor(ay);
     const u=ax-ix,v=ay-iy, p=iy*W+(ix&(W-1)),q=iy*W+((ix+1)&(W-1));
     const f=(field[p]*(1-u)+field[q]*u)*(1-v)+(field[p+W]*(1-u)+field[q+W]*u)*v;
     const dep=weight[p], gouge=clamp((f-.62)*2.63), shoulders=clamp(1-Math.abs(.54-f)*3.3);
     const ditch=clamp(1-Math.abs(.3-f)*5);
     const fault=dep*(1+.33*noise(x*.13,y*.11)+.21*noise(x*.59,y*.61))*(1.28*shoulders-4.31*gouge-.48*ditch);
     h[i]+=fault;
     a[i]=clamp(a[i]+dep*(.125*shoulders-.71*gouge-.17*ditch-.16*f),.02,1);
     if(cap<1) {
       const ax=radius*Math.sin(x/SCALE),ay=radius*Math.cos(x/SCALE)+(y<H/2?0:1234);
       const drift=noise(ax/69,ay/69)+.37*noise(ax/21,ay/21);
       const streak=noise(ax/27+drift,ay/11+drift*.76);
       const sastrugi=noise(ax/5,ay/3)+.55*noise(ax/2,ay/2)+.23*noise(ax,ay);
       const band=Math.abs(streak+.34*sastrugi+.54*drift);
       h[i]=h[i]*cap+(3.6*drift+.32*sastrugi+1.3*streak-.84*band)*(1-cap);
       a[i]=a[i]*cap+clamp(.79+.17*drift-.132*band+.042*sastrugi)*(1-cap);
     }
   }
 }
}
let cache;
export function atlas() {
 if(cache)return cache;
 const N=W*H, {h,a}=baseIce(N);
 impacts(h,a);
 fractures(h,a);
 // Channel 0 is ice albedo, 1 relief; units shared by browser and Three.
 const surface=new Uint8Array(N*2);
 for(let i=0;i<N;i++){
   surface[2*i]=Math.round(a[i]*255);
   surface[2*i+1]=clamp(128+h[i]*8,0,255);
 }
 return cache=surface;
}
