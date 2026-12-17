// One deterministic, seamless longitude field for the globe, map and scans.
// No measured topography exists here. Heights, materials and shadowing are art.
const tau = 2 * Math.PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sq = x => x * x;
const wrap = (x, n) => ((x % n) + n) % n;
const smooth = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
export function sequence(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

function noiseLayer(values, width, height, nx, ny, amplitude, rand) {
  const cells = Float32Array.from({ length: nx * (ny + 1) }, () => rand() - .5);
  for (let y = 0; y < height; y++) {
    const v = y * ny / height, row = Math.floor(v) * nx, fy = smooth(v % 1);
    for (let x = 0; x < width; x++) {
      const u = x * nx / width, a = Math.floor(u), b = (a + 1) % nx, fx = smooth(u % 1);
      values[y * width + x] += amplitude * lerp(
        lerp(cells[row+a], cells[row+b], fx), lerp(cells[row+nx+a], cells[row+nx+b], fx), fy);
    }
  }
}

export const common = {tau,clamp,smooth,lerp};

// One body-fixed radial displacement field. In addition to height, store a
// separate albedo mask: impact rays should *not* become raised wheel spokes.
export function makeRelief(width = 2048) {
  const height = width / 2, size = width * height;
  const h = new Float32Array(size), dust = new Float32Array(size);
  const ridge = new Float32Array(size), grit = new Float32Array(size);
  const rand = sequence(0x1e105);
  for (let i=0; i<9; i++) {
    noiseLayer(h,width,height,5<<i,3<<i,.054 * .56**i,rand);
    noiseLayer(ridge,width,height,11<<i,6<<i,.67 * .67**i,rand);
    noiseLayer(dust,width,height,8<<i,4<<i,.37 * .78**i,rand);
    if (i>=4) noiseLayer(grit,width,height,8<<i,4<<i,.85 * .72**(i-4),rand);
  }
  // Broad folded terrain, bright scarps and low-angle faults. Connect across
  // the dateline, and taper towards the poles to avoid singular derivatives.
  for(let y=0; y<height; y++) {
    const lat = Math.PI*(.5-y/height);
    for(let x=0; x<width; x++) {
      const i = y*width+x, lon = tau*(x/width-.5);
      const z = Math.abs(ridge[i]+.17*dust[i]);
      const f = lat+.72-.26*Math.sin(2*lon-1)+.032*Math.sin(8*lon)+ridge[i]*.055;
      h[i] += .0031/(1+z*19) + .0016*grit[i] - .013*Math.exp(-sq(f/.034)) - .006*Math.exp(-sq((f-.09)/.016));
      dust[i] += .21*grit[i] + .22*ridge[i]-.15 - .3*Math.exp(-sq(f/.042));
    }
  }

  function impact(lon,lat,radius,depth) {
    const cx=(lon+180)*width/360, cy=(90-lat)*width/360;
    const r=radius*width/360, squash=Math.max(.19, Math.cos(lat*tau/360));
    const large=radius>8, young=lon===10&&lat===-5, fresh=radius>4 || rand()>.89;
    const seed=rand()*tau, extent=Math.ceil(r*(fresh?3.4:1.8));
    const dx=Math.min(width/2-1,Math.ceil(extent/squash));
    const ref=h[clamp(Math.floor(cy),0,height-1)*width+wrap(Math.round(cx),width)];
    const rayStrength=fresh?.42+.55*rand():.03;
    const rays=new Float32Array(720);
    if (fresh) {
      for(let t=0;t<23;t++) {
        const p=Math.floor(rand()*720), falloff=1.5+rand()*11, scale=rand();
        for(let j=-23;j<=23;j++)rays[wrap(p+j,720)]+=scale*Math.exp(-sq(j/falloff));
      }
    }
    for (let y=Math.max(0,Math.floor(cy)-extent);y<=Math.min(height-1,Math.ceil(cy)+extent);y++) {
      const v=(y-cy)/r;
      for(let x=Math.floor(cx)-dx; x<=Math.ceil(cx)+dx; x++) {
        const u=(x-cx)*squash/r, d2=u*u+v*v;
        if (d2>(fresh?11.5:3.16))continue;
        const i=y*width+wrap(x,width);
        const a=Math.atan2(v,u), dz=ridge[i], gr=grit[i];
        // Old multi-ring basins retain scalloped walls, slump terraces,
        // interrupted breaches and ragged uplift. Not geodetic data.
        const wobble=.026*Math.sin(a*5+seed)+.022*Math.sin(9*a)+.052*dz+.01*gr;
        const d = Math.sqrt(d2)*(1+wobble*(young?.38:1));
        const walls=smooth(clamp((d-.50)/.5)), crest=Math.exp(-sq((d-1)/.076));
        const fall=Math.exp(-Math.max(0,d-1)*5.1);
        const inner=smooth(clamp((1.1-d)/.6));
        const rayIndex=(a/tau+.5)*720+dz*3+gr*.8;
        const fan=rays[wrap(Math.floor(rayIndex),720)];
        const blanket=fall*clamp((d-1)*12);
        const raysMask=fan*rayStrength*clamp((d-.91)*13)*clamp(1.55-d*.48);
        if(d<1.65) {
          const uplift=large&&!young ? .69*Math.exp(-sq((d+.012-.091*dz-.016*gr)/.16)) : 0;
          const slumps=large&&!young ? .034*Math.sin(d*63+9*dz+2*gr+1.4*Math.sin(9*a))*Math.exp(-sq((d-.83)/.21)) : 0;
          const scarp=large ? .19*dz+.065*gr+.077*Math.sin(19*a+seed+3*dz) : .07*gr;
          const shelf=large ? smooth(clamp((d-.24)/.38)) : clamp(d);
          const bowl=large ? 1-walls : 1-smooth(clamp(d));
          h[i] = lerp(h[i],ref+gr*.00165,inner*(large?.88:.32))
            + depth*(-(young?1.05:.86)*bowl+uplift+slumps + (young?.41:.27)*crest+.14*blanket
            + scarp*(.9*crest+.39*inner*shelf+.31*blanket)+.041*fan*blanket);
          dust[i]=lerp(dust[i],-.58+.27*gr,.78*inner)+.24*crest+.22*blanket+.26*uplift+scarp*.55*crest;
        }
        dust[i]+=raysMask*(.77+gr*.5+dz*.2);
        if(young)dust[i]+=.57*crest+.43*blanket;
      }
    }
  }
  // The two overlapping impacts are the near-side landmark. Secondary
  // craters are deposited after the primary so they cut through the rim.
  impact(-15,8,20,.058);
  impact(10,-5,11,.044);
  impact(117,-18,25,.066);
  impact(-136,34,15,.05);
  for(let i=0;i<13400;i++) {
    const r=(i<95?5.2:i<800?2.45:i<3100?1.15:.46)*(.21+.79*rand()**3);
    const lon=360*rand()-180, lat=Math.asin(2*rand()-1)*360/tau;
    if(Math.abs(lon+10)<29&&Math.abs(lat)<21&&r>1.65)continue;
    if(Math.hypot(lon+15,lat-8)<10 && r>.8)continue;
    if(Math.abs(lon-117)<21&&Math.abs(lat+18)<21&&r>3.8)continue;
    impact(lon,lat,r,r*(.0017+rand()*.0026));
  }
  // Breach, inner satellites and a young ray crater on the southeast wall.
  impact(-20,10,2.8,.012); impact(1,18,3.25,.013);
  impact(-27,-1,2.15,.011); impact(-25.2,-2.8,1.22,.008);
  impact(13,-13,3.4,.015); impact(-37,-9,5.1,.022);
  impact(-9,31,7,.026); impact(-6,32,2,.01);

  // Narrow rays from the youngest exposed deposit. Fade with distance and
  // break them up with the same roughness map as the underlying terrain.
  for(let y=0;y<height;y++){
    const v=(90-y*360/width)-8;
    for(let x=0;x<width;x++){
      const u=x*360/width-165, r=Math.sqrt(u*u+v*v), i=y*width+x;
      if(r>72)continue;
      const du=u-25,dv=v+13, d2=Math.sqrt(du*du+dv*dv);
      if(d2<43 && d2>7){
        const a=Math.atan2(dv,du)+.019*ridge[i]+.009*grit[i];
        const line=Math.cos(11*a+2.3*Math.sin(7*a))+.47*Math.sin(38*a)+.5*Math.cos(61*a);
        dust[i]+=clamp((43-d2)/31)*clamp((d2-7)*.29)*(.11+1.05*clamp(line-.56))*(1+.5*grit[i]);
      }
      const noise=ridge[i]+.25*grit[i];
      // The primary's dark, smooth central plain and bright melt fragments.
      if(r<18){
        const fade=1-smooth(clamp((r+noise*2-12)/6));
        dust[i]-=.36*fade;
        h[i]-=.0012*grit[i]*fade;
      }
      if(r>16){
        const a=Math.atan2(v,u)+.023*noise;
        const ray=Math.cos(17*a+1.43*Math.sin(6*a))+Math.sin(41*a+Math.cos(19*a))*.62+.31*Math.sin(153*a);
        const f=clamp((r-17)/7)*clamp((72-r)/47);
        dust[i]+=f*(.19+.81*clamp(ray-.53))*(.82+.48*grit[i]);
      }
    }
  }
  const east=new Float32Array(size), north=new Float32Array(size);
  for(let y=0;y<height;y++){
    const fade=smooth(clamp(Math.sin(y*Math.PI/(height-1))*5));
    for(let x=0;x<width;x++){
      const i=y*width+x;
      h[i]*=fade;
      dust[i]=clamp(dust[i]*fade,-.8,1);
    }
  }
  for(let y=1;y<height-1;y++){
    const scale=width/(2*tau), lat=Math.PI*(.5-y/height);
    for(let x=0;x<width;x++){
      const i=y*width+x;
      east[i]=clamp((h[y*width+(x+1)%width]-h[y*width+(x+width-1)%width])*scale/Math.max(.2,Math.cos(lat)),-2,2);
      north[i]=clamp((h[i-width]-h[i+width])*scale,-2,2);
    }
  }
  return {width,height,h,dust,east,north};
}
