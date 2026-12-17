// Generate one persistent, periodic cylindrical atlas. R = elevation, G = albedo.
// The metre scale is deliberately undefined. No imagery or machine assets.
export async function terrain(width=2048, signal) {
  // Yield in batches, so opening this instrument cannot stall host input for
  // the entire map build. Cancellation frees the arrays without uploading.
  let sliceStart=performance.now();
  async function checkpoint(){
    signal?.throwIfAborted();
    if (performance.now()-sliceStart < 14) return;
    await new Promise(resolve=>setTimeout(resolve,0));
    signal?.throwIfAborted();
    sliceStart=performance.now();
  }
  const height=width/2, size=width*height, tau=Math.PI*2, unit=width/tau;
  let seed=0x8e92a4;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const H=new Float32Array(size), A=new Float32Array(size);
  const ease=x=>x*x*(3-2*x);
  for(let freq=8;freq<=width;freq*=2) {
    const rows=freq/2+1;
    const grid=Float32Array.from({length:freq*rows},()=>rand()-.5);
    const amplitude=0.073 * (freq/8)**-.29;
    for(let j=0;j<height;j++){
      if (!(j%64)) await checkpoint();
      const v=j*freq/width, row=Math.floor(v)*freq, dy=ease(v%1);
      for(let i=0;i<width;i++){
        const u=i*freq/width, x=Math.floor(u), dx=ease(u%1);
        const a=row+x,b=row+(x+1)%freq;
        const n=(1-dy)*(grid[a]*(1-dx)+grid[b]*dx)+dy*(grid[a+freq]*(1-dx)+grid[b+freq]*dx);
        const k=j*width+i;
        H[k]+=amplitude*n;
        A[k]+=amplitude*(freq<=16?6:2.1)*n;
      }
    }
  }
  function impact(lon,lat,angularRadius,rays=false) {
    const x=(lon+Math.PI)*unit, y=(lat+Math.PI/2)*unit, r=angularRadius*unit;
    const cos=Math.max(.25,Math.cos(lat)), span=r*(rays?6.2:1.7);
    const depth=Math.min(.23, .044*(r**.42)), turn=rand()*tau;
    const phase=rand()*tau;
    const plume=rays?Float32Array.from({length:256},()=>rand()):null;
    function sector(angle, count) {
      const index=angle/tau*count;
      const k=Math.floor(index);
      const mix=ease(index-k);
      return plume[k%count]*(1-mix)+plume[(k+1)%count]*mix;
    }
    for(let j=Math.max(0,Math.floor(y-span));j<Math.min(height,y+span+1);j++){
      const dy=(j-y)/r;
      for(let i=Math.floor(x-span/cos);i<=x+span/cos;i++){
        const dx=(i-x)*cos/r, d=Math.sqrt(dx*dx+dy*dy);
        if(d>(rays?6.2:1.7))continue;
        const k=j*width+(i+width)%width;
        const theta=Math.atan2(dy,dx)+turn;
        const u=d*(1+.028*Math.sin(5*theta)+.014*Math.sin(11*theta)+.011*Math.cos(23*theta+phase));
        if(u<1.65) {
          const rim=Math.exp(-((u-1)**2)*58);
          const floor=-Math.min(.92,Math.max(0,(.95-u)*2.4));
          const peak=r>18 ? .69*Math.exp(-u*u*38)*(.91+.23*Math.sin(theta*4)):0;
          // The freshest large impacts bury earlier topography inside the rim.
          if (rays || r>34) {
            const bury=ease(Math.max(0,Math.min(1,(1.21-u)*3.0)));
            H[k]*=1-.82*bury;
            A[k]*=1-.64*bury;
          }
          H[k]+=depth*(floor+peak+.53*rim+.09*Math.cos(u*41)*Math.exp(-((u-.85)**2)*21));
          A[k]+=depth*(.92*rim+.34*floor)+.035*Math.exp(-((u-1.14)**2)*17);
        }
        if(rays && u>1) {
          const angle=theta+tau+.009*Math.sin(u*2+theta*4)+.015*(rand()-.5);
          const lobe=sector(angle,27)**3;
          const filaments=sector(angle,164)**3;
          const gain=.19+.43*lobe+.42*filaments;
          const reach=3.+3.2*sector(angle,15);
          A[k]+=(.52+.48*rand())*Math.max(0,1-(u-1)/(reach-1))**1.65 * gain;
        }
      }
    }
  }
  for(let n=0;n<240;n++) {
    if (!(n%12)) await checkpoint();
    impact(tau*rand()-Math.PI,Math.asin(1.88*rand()-.94),.032+rand()**3*.091);
  }
  impact(2.54,.15,.29);
  impact(-1.22,-.085,.201);
  impact(-.948,-.032,.116);
  await checkpoint();
  impact(-.23,.05,.119,true);
  await checkpoint();
  impact(.95,-.25,.096,true);
  for(let n=0;n<16000;n++) {
    if (!(n%256)) await checkpoint();
    const x=tau*rand()-Math.PI, y=Math.asin(1.99*rand()-.995);
    const fresh=(x+.23)**2+(y-.05)**2 < .014;
    impact(x,y,.0028+rand()**7*(fresh ? .003 : .021));
  }
  for(let i=0;i<16;i++) impact(-.76+.023*i,.05+.013*i+.004*Math.sin(i),.009+rand()*.005);
  const bytes=new Uint8ClampedArray(size*2);
  for(let i=0;i<size;i++){
    if (!(i%131072)) await checkpoint();
    const polar=Math.min(1,Math.min(i/width,height-i/width)/(.079*height));
    bytes[2*i]=255*(.53+H[i]*1.25*polar);
    bytes[2*i+1]=255*(.57+A[i]*polar);
  }
  return {width,height,data:new Uint8Array(bytes.buffer)};
}
