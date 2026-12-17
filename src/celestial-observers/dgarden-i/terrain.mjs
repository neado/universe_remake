/*
 * Aurelia-D | one deterministic solid, in body coordinates.
 * Radii, ages, colour and cutaway profiles below are art parameters, not
 * measurements. Nothing in this file runs until prewarm or globe creation.
 */
// Encode only finite, bounded normal half floats; subnormals become +/-0.
const temp=new Float32Array(1), bits=new Uint32Array(temp.buffer);
function half(value){
  temp[0]=value;
  const u=bits[0], magnitude=u&0x7fffffff;
  if(magnitude<0x38800000)return 0;
  return ((u>>>16)&0x8000)|((magnitude-0x38000000+4096)>>>13);
}
const TAU = Math.PI * 2;
const clamp = x => Math.max(0, Math.min(1, x));
function ramp(a, b, x) {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
function rng(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function lattice() {
  const random=rng(51795), v=Float32Array.from({length: 64**3},()=>random() * 2 - 1);
  return (x,y,z)=>{
    const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
    const a=i&63,b=(i+1)&63,c=(j&63)<<6,d=((j+1)&63)<<6,e=(k&63)<<12,f=((k+1)&63)<<12;
    const u=x-i,t=y-j,w=z-k;
    const l=u*u*(3-2*u),m=t*t*(3-2*t),n=w*w*(3-2*w);
    return ((v[a+c+e]*(1-l)+v[b+c+e]*l)*(1-m)+(v[a+d+e]*(1-l)+v[b+d+e]*l)*m)*(1-n)
         + ((v[a+c+f]*(1-l)+v[b+c+f]*l)*(1-m)+(v[a+d+f]*(1-l)+v[b+d+f]*l)*m)*n;
  };
}

// Power-of-two latitude grid. Texel centres deliberately straddle the poles
// and prime meridian. Stamps use chord distance, never raw UV distance.
function* bakeAureliaD() {
  const width=2048;
  const height=width/2, N=width*height, ss=width/TAU;
  const noise=lattice(),random=rng(7051);
  const H=new Float32Array(N), C=new Float32Array(N), F=new Float32Array(N);
  const gravel=new Float32Array(N),fault=new Float32Array(N);
  const xs=Float64Array.from({length:width},(_,i)=>Math.cos((i+.5)/ss));
  const zs=Float64Array.from({length:width},(_,i)=>Math.sin((i+.5)/ss));
  const ys=Float64Array.from({length:height},(_,i)=>Math.sin((i+.5)/ss-Math.PI/2));
  const cs=Float64Array.from(ys,y=>Math.sqrt(1-y*y));
  for(let j=0;j<height;j++){
    const y=ys[j],cos=cs[j];
    for(let i=0;i<width;i++){
      const p=j*width+i,x=xs[i]*cos,z=zs[i]*cos;
      const wx=x+.081*noise(x*5+1,y*5,z*5), wy=y+.067*noise(z*7,y*7+9,x*7),
            wz=z+.1*noise(x*3,y*3,z*3+2);
      const base=noise(wx*2.4,wy*2.4,wz*2.4)+.46*noise(wx*5.3,wy*5.3,wz*5.3)
                 +.22*noise(wx*11,wy*11,wz*11);
      const high=ramp(-.55,.22,base);
      const ridge=noise(wx*18,wy*22,wz*15);
      const rift=noise(wx*42-1,wy*44,wz*32);
      const detail=noise(x*97,y*97,z*97), small=noise(x*185,y*185,z*185);
      const dust=noise(x*327,y*327,z*327);
      const broken=detail*.55+small*.32+dust*.19;
      gravel[p]=broken;
      fault[p]=ridge*.65+rift*.42+broken*.52;
      const topography=.0050*(.43-Math.abs(ridge))+.0021*(.41-Math.abs(rift))
                      +.00095*detail+.00048*small+.00026*dust;
      H[p]=base*.013 + high*.004 + topography*(.20+.72*high);
      C[p]=clamp(.112+.265*high+.134*base+.046*ridge+.028*rift+.037*broken);
    }
    if((j&3)===3)yield;
  }

  // Degrade an older rim before adding a younger one: chronology matters.
  // Bounding in latitude and longitude is only a broad phase.
  function* stamp(lat,lon,R,depth,complexity,fresh,seed,hero=false) {
    const y=Math.sin(lat),c=Math.cos(lat),cx=Math.cos(lon),cz=Math.sin(lon),x=c*cx,z=c*cz;
    const reach=R*1.58, angular=2*Math.asin(reach*.5);
    const start=Math.max(0,Math.floor((lat-angular+Math.PI/2)*ss));
    const end=Math.min(height,Math.ceil((lat+angular+Math.PI/2)*ss));
    const span=c<=Math.sin(angular)?width/2:Math.min(width/2,Math.ceil(Math.asin(Math.sin(angular)/c)*ss)+1);
    const mid=Math.floor(lon*ss);
    const offset=H[Math.max(0,Math.min(height-1,Math.floor((lat+Math.PI/2)*ss)))*width+(mid&(width-1))];
    const big=R>.041;
    for(let j=start;j<end;j++){
      if(big && j%12===0)yield;
      const dy=ys[j]-y;
      for(let i=mid-span;i<mid+span;i++){
        const u=i&(width-1),p=j*width+u;
        const dx=xs[u]*cs[j]-x,dz=zs[u]*cs[j]-z;
        const q=dx*dx+dy*dy+dz*dz;
        if(q>reach*reach)continue;
        const a=(dz*cx-dx*cz)/R,b=(dy*c-y*(dx*cx+dz*cz))/R;
        const rough=fault[p],grain=gravel[p];
        const fracture=big ? noise(3.5*a+seed,3.5*b,seed)+.44*noise(10*a,10*b+8,seed) : 0;
        const asym=hero?(.074*a-.047*b+1)*(.047*a*b+.051*(a*a-b*b)):0;
        const r=Math.sqrt(q)/R + .032*fracture + .008*rough + asym;
        // Post-impact slump on one flank; the shelf is split by a radial
        // gash. The opposite wall is steeper and carries fine runnels.
        const slump=hero ? ramp(.12,.68,-a+.31*b-.21*fracture) : 0;
        const chute=hero ? Math.max(0,1-10*Math.abs(.67*a+.71*b-.08*fracture))*slump : 0;
        const exterior=ramp(.96,1.52,r), rim=Math.max(0,1-Math.abs(r-1)/(r>1?.38:.22));
        const slope=complexity*.59;
        const collapse=big ? .031*fracture+.008*rough+.077*slump+.058*chute : 0;
        const bowl=ramp(.13+slope,.998,r+collapse)*.65+.35*ramp(.19+slope*.73,1.02,r);
        const cliffs=big ? complexity*(.101*ramp(.63,.68,r-collapse)
                    +.14*ramp(.77,.83,r+collapse)-.24*ramp(.46,1.01,r)) : 0;
        let profile=-(1-bowl)+.269*rim*rim*(1+.43*fracture+.18*rough-.89*slump)+cliffs;
        if (complexity>.08 && r<.65) {
          const ax=(a*.85+b*.53), ay=(b*.85-a*.53);
          const peak=Math.max(0,1-Math.hypot((ax-.045)*2.85,(ay-.023)*4.35)+.16*fracture,
            .84-Math.hypot((ax+.17)*4.6,(ay-.02)*5.3)+.22*fracture,
            .63-Math.hypot((ax-.22)*5.1,(ay+.083)*7.0)+.14*fracture);
          profile+=complexity*peak*(1+.143*rough+.077*grain);
          if(hero) profile-=.31*Math.max(0,1-29*Math.abs(ay+.12*ax+.03*fracture+.008*grain))*peak;
        }
        const wall=ramp(.47,.72,r)*(1-ramp(.97,1.21,r));
        if(hero && wall>0){
          const t=1/Math.hypot(a,b);
          const groove=noise(a*t*54+2,b*t*54,r*5);
          profile+=wall*(.057*groove-.17*chute);
        }
        const broken=(wall*.052+.009)*(rough+.55*grain);
        const replace=complexity*(1-ramp(.40,.96,r))*.88;
        H[p]=H[p]*(1-replace)+offset*replace + depth*(profile+broken*(1-exterior));
        const rock=fresh*(.40*rim+.25*wall+.18*(1-exterior))*(1+.53*rough);
        C[p]=clamp(C[p]*(1-(R>.058 ? .51 : .21)*(1-bowl))+.022*grain*(1-exterior)+rock*.29);
        F[p]=clamp(F[p]+rock);
      }
    }
  }
  const deg=Math.PI/180;
  for (let i=0;i<92;i++){
    const r=.04+random()**3*.094;
    yield* stamp(Math.asin(2*random()-1),random()*TAU,r,r*(.044+.056*random()),random()*.62,random()*.32,i);
    if(!(i%8))yield;
  }
  yield* stamp(16*deg,237*deg,.297,.029,.76,.16,23);
  yield* stamp(-15*deg,61*deg,.14,.013,.13,.04,34);
  yield* stamp(12*deg,34*deg,.143,.016,.64,.06,81);
  yield* stamp(39*deg,113*deg,.164,.021,.38,.17,82);
  yield* stamp(-23*deg,94*deg,.214,.031,.74,.39,65);
  yield* stamp(-29*deg,83*deg,.124,.024,.69,.47,79);
  yield* stamp(41*deg,77*deg,.095,.014,.33,.19,101);
  yield* stamp(37*deg,24*deg,.135,.021,.18,.39,105);
  // An oblique impact: streaks are long and narrow in the downrange
  // sector, swept up into uneven fans. Cross-range falloff is not periodic.
  const lat=15*deg,lon=62*deg,cx=Math.cos(lon),cz=Math.sin(lon),cy=Math.cos(lat),sy=Math.sin(lat);
  for(let j=0;j<height;j++){
    for(let i=0;i<width;i++){
      const p=j*width+i,x=xs[i]*cs[j],y=ys[j],z=zs[i]*cs[j];
      const along=x*cx+z*cz,ct=cy*along+sy*y;
      if(ct<.069||ct>.981)continue;
      const a=z*cx-x*cz,b=cy*y-sy*along;
      const span=Math.hypot(a,b),u=a/span,v=b/span,d=Math.sqrt(2-2*ct);
      const k=noise(u*7,v*7,d*1.7+2);
      const warp=.05*noise(u*4+5,v*4,d*.96)+.006*fault[p];
      const e=u+v*warp,f=v-u*warp;
      const coarse=noise(e*18,f*18,d*.54+1);
      const fine=noise(e*67,f*67,d*2+5);
      const veins=noise(e*179,f*179,d*6+12);
      const comb=clamp(.44+.43*k+.36*coarse+.32*fine+.2*veins+.16*gravel[p]);
      const angle=.84*u+.54*v;
      const fan=(.34+.66*ramp(-.72,.76,angle)+.21*k);
      const ash=ramp(.19,.29,d)*(1-ramp(.32,1.21+.09*k,d));
      const plume=(1-ramp(.28,.98,d))*.13+comb*comb*1.42+.32*ramp(.90,.995,angle)*(.63+.4*fine);
      const debris=.76+.56*noise(x*19,y*19,z*19)+.27*fault[p];
      const curtain=.59+.41*ramp(-.72,.30,noise(u*5,v*5,d*6)+.47*k);
      const power=clamp(ash*fan*plume*debris*curtain);
      H[p]+=.004*power*(.49+fault[p]);
      C[p]=clamp(C[p]+power*.47);
      F[p]=clamp(F[p]+power);
    }
    if(!(j%4))yield;
  }
  yield* stamp(lat,lon,.283,.037,.93,.69,51,true);
  yield;
  // Impacts and secondary chains keep a distribution of ages and sizes.
  for(let i=0;i<21500;i++){
    const r=.0047+Math.pow(random(),17)*.013+(i<360?random()*.038:0);
    const life=Math.pow(random(),1.75);
    const la=Math.asin(2*random()-1),lo=random()*TAU;
    const avoid=Math.cos(lo-lon)*Math.cos(la)*cy+Math.sin(la)*sy>.963;
    yield* stamp(la,lo,r,r*(.042+.198*life)*(avoid ? .29 : 1),.04,.087*life,i);
    if(!(i%96))yield;
  }
  for (let g=0;g<76;g++){
    const angle=(random()-.50)*4.34+.37,dist=.40+random()*.61,scale=.005+random()*.012;
    for(let m=0;m<8;m++){
      const step=dist+scale*m*1.34;
      const theta=angle+.019*random();
      const la=Math.asin(sy*Math.cos(step)+cy*Math.sin(step)*Math.sin(theta));
      const lo=lon+Math.atan2(Math.cos(theta)*Math.sin(step)*cy, Math.cos(step)-sy*Math.sin(la));
      const radius=scale*(.44+random()*.54);
      yield* stamp(la,lo,radius,radius*(.052+random()*.079),0,.084,m);
    }
  }
  // Late secondary impacts, clear of the uplifted peak.
  yield* stamp(8.6*deg,57.7*deg,.024,.0051,.17,.21,633);
  yield* stamp(7.3*deg,57.1*deg,.009,.0017,0,.16,631);
  yield* stamp(22.5*deg,65.1*deg,.017,.0039,.10,.17,505);
  yield* stamp(-9*deg,91*deg,.043,.009,.24,.53,555);
  // Each texel: RGBA16F altitude, local fracture, substrate and fresh ejecta. Average altitude
  // before packing each mip; hardware interpolation stays in half precision.
  const levels=[];
  for(let w=width,h=height;w>=1;w/=2,h=Math.max(1,h/2)){
    const data=new Uint16Array(4*w*h);
    for(let j=0;j<h;j++){
      for(let i=0;i<w;i++){
        const k=j*w+i;
        if(w<width){
          const a=2*(j*w*2+i),b=h===1&&w===1?a:a+w*2;
          H[k]=(H[a]+H[a+1]+H[b]+H[b+1])*.25;
          C[k]=(C[a]+C[a+1]+C[b]+C[b+1])*.25;
          F[k]=(F[a]+F[a+1]+F[b]+F[b+1])*.25;
          fault[k]=(fault[a]+fault[a+1]+fault[b]+fault[b+1])*.25;
        }
        data[k*4]=half(H[k]);
        data[k*4+1]=half(fault[k]);
        data[k*4+2]=half(C[k]);
        data[k*4+3]=half(F[k]);
      }
      if(!(j%16))yield;
    }
    levels.push({data,width:w,height:h});
  }
  return levels;
}

let cached, pending, cursor;
function nextPortion(){
  cursor ??= bakeAureliaD();
  const s=cursor.next();
  if(s.done){cached=s.value;cursor=undefined;}
}
export function getAureliaDField() {
  while(!cached)nextPortion();
  return cached;
}
export function prewarmAureliaD() {
  if(cached)return Promise.resolve();
  if(!pending)pending=(async()=>{
    while(!cached){
      const start=performance.now();
      do {
        nextPortion();
        if(cached)return;
      }while(performance.now()-start<6);
      await new Promise(ok=>setTimeout(ok,0));
    }
  })().finally(()=>{pending=null;});
  return pending;
}
