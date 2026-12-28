// Synthetic Mars. Only numerical design parameters and a fixed seed enter this
// module. No files, observational rasters, network or current time are inputs.
export const seed = 0x4d415253;
export const width=4096, height=width/2;
const count=width*height, rad=Math.PI/180, ppd=width/360;
const sat=x=>Math.min(1,Math.max(0,x));
const eased=x=>x*x*(3-2*x);
const smooth=(a,b,x)=>eased(sat((x-a)/(b-a)));
const sq=x=>x*x;
const bell=x=>Math.abs(x)>=3.6?0:Math.exp(-x*x);
const wrap=x=>x-360*Math.floor((x+180)/360);
const tau=Math.PI*2;

function randomStream(n){
  return ()=>{
    n ^= n<<13;n ^= n>>>17;n ^= n<<5;
    return (n>>>0)/4294967296;
  };
}
const random=randomStream(seed);
const table=Float32Array.from({length:65536},()=>random()*2-1);
function noise(x,y,z=0){
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
  const u=eased(x-a),v=eased(y-b),w=eased(z-c);
  const t=a+b*317+c*7919;
  const line=i=>table[i&65535]*(1-u)+table[(i+1)&65535]*u;
  const f=line(t)*(1-v)+line(t+317)*v;
  return w===0?f:f*(1-w)+w*(line(t+7919)*(1-v)+line(t+8236)*v);
}
function ellipse(x,y,cx,cy,rx,ry,tilt=0){
  const dx=wrap(x-cx);
  const d=sq(dx/rx)+sq((y-cy-dx*tilt)/ry);
  return d>10?0:Math.exp(-d);
}

// Raised flanks, overlapping calderas and terraced scarps. Coordinates locate
// the main shields. Individual lava lobes and collapse pits are invented.
const shields=[
  [-133.8,18.65,5.3,23600,1.0],[-104.1,11.8,3.1,14300,.45],
  [-112.8,.8,3.4,9200,.32],[-120.5,-8.35,3.7,11800,.55],
  [-106.8,40.4,8.2,6000,.20],[147.2,25.,3.6,13800,.41],
  [146.1,18.4,1.45,5400,.26],[150.,32.,1.8,3800,.22],
];

// Trough polylines in signed east longitude / north latitude. Each has a
// separate shoulder width and depth. Carve the union to keep mesas in between.
const faults=[
  [.93,7400,[-91,-7,-84,-7.4,-78,-8.4,-73,-8.8,-69,-9.5,-64,-10.6,-59,-11.1,-55,-12.3,-50,-12.4,-47,-12.1]],
  [.79,5900,[-87,-6.8,-82,-5.7,-77,-5.1,-74,-5.6,-73,-6.9,-71,-8.9]],
  [.94,6900,[-77,-8,-72,-7.5,-68,-7.8,-63,-9.1,-61,-10.1,-58,-11.6]],
  [1.04,6700,[-78,-8.4,-74,-10.6,-69,-11.7,-65,-12.7,-63,-12.8,-58,-11.5]],
  [.68,5100,[-60,-11,-58,-9,-56,-8.7,-54,-10,-52,-11.8,-49,-12]],
  [.50,3500,[-51,-12.6,-48,-14.3,-44,-15.4,-42,-15.3,-40,-13.8]],
  [.44,3500,[-81,-7.6,-82.5,-4,-81.6,-1,-81.8,2.5,-82.7,5.3]],
  [.77,6200,[-66,-9.6,-64,-7.2,-63,-5.8,-61,-5,-59,-4]],
  [.71,5400,[-65,-9.5,-63,-11.3,-59,-12.9,-55,-14.4,-50,-14.4]],
  [.32,3300,[-69,-12.8,-65,-14.3,-60,-15.2,-57,-15.9]],
  [.48,4100,[-54,-10.5,-53,-7.8,-52,-7.5,-48,-4.3,-48,1.4]],
  [.36,2800,[-45,-13.3,-42,-9.4,-43,-7.3,-39,-4.4,-39,-1.5]],
  [.38,3800,[-77,-5.6,-76.3,-3.2,-74,-2.1,-73.8,-.5]],
  [.39,3500,[-88,-6.8,-89,-8.5,-91.7,-10.4,-95,-10.7]],
  [.46,4600,[-91.7,-5,-90.6,-7,-92,-8.1,-93.7,-7.6,-98,-9.6]],
];
function canyonNetwork(){
  const segments=[];
  const add=(ax,ay,bx,by,w,d,branch=false)=>{
    const vx=bx-ax,vy=by-ay;
    segments.push({ax,ay,vx,vy,w,d,branch,inv:1/(vx*vx+vy*vy)});
  };
  const rng=randomStream(seed+51);
  for(const [w,d,path] of faults)for(let i=2;i<path.length;i+=2){
    const x=path[i-2],y=path[i-1],dx=path[i]-x,dy=path[i+1]-y;
    add(x,y,x+dx,y+dy,w,d);
    for(let k=0;k<11;k++){
      const t=rng(), x0=x+t*dx,y0=y+t*dy;
      const length=w*(.94+1.72*rng()), ang=(rng()<.5?-1:1)*(.98+1.3*rng());
      add(x0,y0,x0+Math.cos(ang)*length,y0+Math.sin(ang)*length,.17+.39*rng(),d*(.65+.34*rng()),true);
    }
  }
  for(let i=0;i<115;i++){
    const x=-102+14*rng(),y=-10.5+7*rng(),angle=rng()*tau;
    add(x,y,x+Math.cos(angle)*(1+2*rng()),y+Math.sin(angle)*1.8,.11+.21*rng(),1700+2600*rng());
  }
  const bins=Array.from({length:36*14},()=>[]);
  for(const f of segments){
    for(let y=0;y<14;y++)for(let x=0;x<36;x++){
      if(Math.abs(x*2-106-f.ax)>Math.abs(f.vx)+3.8 || Math.abs(y*2-21-f.ay)>Math.abs(f.vy)+3.8)continue;
      bins[x+y*36].push(f);
    }
  }
  return bins;
}
const segments=canyonNetwork();
function rift(x,y,rough){
  if(x< -107||x>= -35||y< -22||y>=6) return 0;
  const local=segments[Math.floor((x+107)/2)+36*Math.floor((y+22)/2)];
  x+=.26*noise(x*1.5,y*1.1)+.07*noise(x*4,y*3);
  y+=.26*noise(x*.94,y*1.37,9)+.12*noise(x*3,y*3,3)+.14*rough;
  let cut=0;
  for(const f of local){
    const dx=x-f.ax,dy=y-f.ay;
    if(Math.abs(dx)>Math.abs(f.vx)+2.6||Math.abs(dy)>Math.abs(f.vy)+2.6) continue;
    const t=sat((dx*f.vx+dy*f.vy)*f.inv);
    const dist=(sq(dx-t*f.vx)+sq(dy-t*f.vy))/(f.w*f.w);
    if(dist>5)continue;
    const k=Math.sqrt(dist)*(1+.30*rough+.24*noise(x*.73,y*.83))*(f.branch?1+t*t:1);
    const profile=(1-smooth(.56,1.09,k))*.76+(1-smooth(.30,1.76,k))*.24;
    cut=Math.max(cut,profile*f.d*(f.branch?1-smooth(.19,1.1,t):1));
  }
  return cut*(.96+.091*noise(x*1.2,y*.72)+.101*rough+.055*noise(x*7,y*3))
    *smooth(-35,-38,x)*smooth(6,3,y);
}

// Work on the sphere for every noise band. The last and first columns sample
// adjacent points on a circle. Longitudinal masks vanish at the poles.
function crust(h,dust,ages){
  const sine=new Float64Array(width),cosine=new Float64Array(width);
  for(let i=0;i<width;i++){
    sine[i]=Math.sin((i+.5)*tau/width);
    cosine[i]=Math.cos((i+.5)*tau/width);
  }
  for(let row=0;row<height;row++){
    const lat=90-(row+.5)/ppd, y=Math.sin(lat*rad), cos=Math.cos(lat*rad);
    const taper=smooth(0,.24,cos);
    for(let col=0;col<width;col++){
      const i=row*width+col,lon=wrap((col+.5)/ppd);
      const x=sine[col]*cos,z=cosine[col]*cos;
      const a=noise(4.2*x,4.2*y,4.2*z),b=noise(9.4*x,9.4*y,9.4*z);
      const c=noise(20.3*x,20.3*y,20.3*z);
      const m=noise(43*x,43*y,43*z),n=noise(91*x,91*y,91*z);
      const f=noise(184*x,184*y,184*z),g=noise(389*x,389*y,389*z),j=noise(702*x,702*y,702*z);
      const detail=.42*n+.30*f+.18*g+.10*j;
      const plates=a+.55*b+.27*c+.18*m+.15*detail;
      const border=-1+13*x-7*z+4*plates;
      const old=1-smooth(-7,10,lat-border+2.1*c+detail);
      const rise=ellipse(lon,lat,-108,3,28,32,-.18);
      const bulge=ellipse(lon,lat,146,23,18,15);
      const lowlands=ellipse(lon,lat,111,41,27,19)+ellipse(lon,lat,-40,39,30,26);
      const roughness=.32+.86*old+.39*(1-Math.abs(old*2-1));
      const rough=(190*m+111*n+74*f+57*g+36*j)*roughness;
      let altitude=-3650+5280*old+996*plates+341*c+rough+taper*(6660*rise+3400*bulge-1330*lowlands);
      let age=sat((.14+.69*old+.13*b+.08*c)*(1-.81*rise)*(1-.76*bulge));
      age*=1-.51*ellipse(lon,lat,-69,-20,24,16);
      let lava=0;
      // The floors are subdued. The outer ejecta belt has more relief.
      for(const [cx,cy,rx,ry,depth] of basins){
        if(Math.abs(lat-cy)>ry*1.85)continue;
        const r=Math.hypot(wrap(lon-cx)/rx,(lat-cy)/ry)+.029*m+.019*detail;
        if(r>1.85)continue;
        const inside=1-smooth(.64,1.1,r);
        altitude+=-inside*(depth+.53*rough+.32*plates*1000)+bell((r-1.15)/.20)*(1600+rough*1.6);
        age*=1-.81*inside;
      }
      for(const [cx,cy,radius,peak,scarp] of shields){
        if(Math.abs(lat-cy)>radius*2.7)continue;
        const dx=wrap(lon-cx)*Math.cos(cy*rad),dy=lat-cy;
        if(Math.abs(dx)>radius*2.7)continue;
        const u=dx/radius,v=dy/radius;
        const r=Math.hypot(u,v);
        if(r>=2.5)continue;
        const angle=Math.atan2(v,u);
        const blades=noise(u/(r+.02)*12+.63*n,v/(r+.02)*12+.71*f,5.5*r);
        const fringe=.071*noise(u*3.8,v*3.8)+.061*Math.sin(angle*4+.48)+.043*detail;
        const q=r*(1+fringe);
        const mantle=1-smooth(.71,1.51,q);
        const slip=1-smooth(.878,1.01,q);
        const ramp=Math.pow(sat(1-q/1.22),1.23);
        const apron=bell((q-1.29)/.48)*(1-smooth(1.85,2.28,q));
        const collapse=smooth(-.58,.43,-u+.32*m+.19*detail);
        const relief=apron*(.024+.018*noise(u*7,v*7)+collapse*(.016+.015*Math.sin(47*q+6*m+6*detail)));
        const cap=Math.max(bell(Math.hypot(u*1.23,v)*12),.8*bell(Math.hypot(u+.066,v-.022)*17));
        const flows=noise(7*u+3*m,8*v+2*n)+.53*noise(15*u,14*v,2*detail);
        altitude+=peak*((1-.24*scarp)*ramp+scarp*.24*slip+relief
                    +.013*mantle*blades*smooth(.11,.53,q)-.159*smooth(.11,.44,cap)
                    +.016*mantle*flows+.014*bell((q-.37)/.24)*Math.cos(28*q+flows*1.4));
        age*=1-.98*mantle;
        lava+=.054*cap-.032*bell((q-.98)/.09)*scarp+(.007*blades+.014*flows)*mantle;
      }
      const cut=rift(lon,lat,detail);
      altitude-=cut;
      age*=1-smooth(120,1850,cut);
      // Warped borders separate dust deposits from exposed basalt. The
      // elongated stains are coupled to terrain, independent of illumination.
      const offset=2.4*c+1.65*m+1.4*detail;
      const wx=lon+3.5*b+offset, wy=lat+2.2*c+offset*.73+1.1*plates;
      const ground=ellipse(wx,wy,-35,-18,22,10,.35)*.77+
        ellipse(wx,wy,-61,-39,31,13,.23)*.79+
        ellipse(wx,wy,-86,-31,17,6,.11)*.54+
        ellipse(wx,wy,-108,-47,21,5,-.33)*.58+
        ellipse(wx,wy,-67,-31,23,5,-.12)*.29+
        ellipse(wx,wy,-14,-6,17,9,-.11)*.88+
        ellipse(wx,wy,-46,22,7,11,-.46)*.87+
        ellipse(wx,wy,-34,35,15,6,-.18)*.59+
        ellipse(wx,wy,-26,51,22,11,-.29)*.51+
        ellipse(wx,wy,-49,-8,9,9,.21)*.56+
        ellipse(wx,wy,68,10,11,22,.37)*1.25+
        ellipse(wx,wy,57,-15,27,8,-.19)*.91+
        ellipse(wx,wy,10,-32,24,10,.15)*.74+
        ellipse(wx,wy,112,-15,25,8,-.5)*.81+
        ellipse(wx,wy,99,-27,34,11,-.22)*.64+
        ellipse(wx,wy,143,-26,22,8,.15)*.69+
        ellipse(wx,wy,-170,-19,22,5,.14)*.73+
        ellipse(wx,wy,-140,-39,23,8,.19)*.52+
        ellipse(lon+detail,lat+.7*n,119,19,4.2,17,1.74)*.61+
        ellipse(lon,lat,93,33,2.6,3.9,-.33)*.81+
        ellipse(wx,wy,94,59,58,16,-.18)*.85;
      const exposed=smooth(.12,.98,ground+.064*a+.071*m+.14*detail+.05*j)*taper;
      const wind=noise(x*23+c*.89,y*122+m*1.3,z*33+detail);
      const fractured=ellipse(lon,lat,-61,-9,19,6,.03)+ellipse(lon,lat,-45,-5,10,12,.41);
      altitude+=fractured*(478*detail+151*g+97*j);
      const province=ellipse(lon,lat,-68,-10,37,6,-.14);
      // Wind sweeps iron-rich dust onto the volcanic rise. Darker ancient
      // terrain emerges south of the main troughs and along the scarps.
      const upland=ellipse(wx,wy,-99,12,25,19,.07);
      const south=ellipse(wx,wy,-106,-39,26,8,-.07)+.88*ellipse(wx,wy,-68,-21,23,6,.09);
      const channel=ellipse(wx,wy,-43,37,17,9,-.08);
      const worn=ellipse(wx,wy,-56,-17,8,8,-.43)+ellipse(wx,wy,-32,-33,12,8,.31);
      let tone=.524+.022*b+.019*c+.014*m+.024*detail+.012*wind+.041*rise*taper
              -.277*exposed-.054*sat(cut/5400)-lava-.022*old-.032*fractured*(1-detail);
      const terrace=smooth(1200,3400,cut)*(1-smooth(3750,5200,cut));
      const gullies=bell((cut-4570)/810);
      tone+=province*(.061+.037*c+.056*terrace-.107*gullies+.028*n);
      tone+=.074*upland-.138*south-.103*channel-.098*worn;
      tone+=.015*wind*(.24+south+exposed)+.017*g*(.18+exposed);
      tone-=.054*ellipse(wx,wy,-49,-11,6.3,11,1.15);
      tone+=.025*ellipse(wx,wy,-86,-36,20,9,-.18);
      // Strip fine dust from steep, dissected slopes. Variable burial softens
      // the edge of wind-scoured markings and the oldest crater rims.
      tone+=.021*exposed*wind+.028*exposed*f-.029*exposed*old;
      tone+=sat(cut/3000)*(.032*wind+.041*f+.044*j);
      if(Math.abs(lat)>57){
        const north=lat>0;
        const polar=smooth(57,73,Math.abs(lat));
        const signed=north?1:-1;
        const u=x/rad+(north?.29:1.54),v=z/rad-(north?1.64:1.81);
        const distance=Math.hypot(u,v);
        const center=1-smooth(.71,4.5,distance);
        const angle=Math.atan2(u,v);
        const distort=1.14*m+.59*n+.33*f+.17*g;
        const edge=distance+distort+.87*Math.sin(angle*3+.5)+.46*Math.cos(angle*5);
        const radius=north?8.57:5.38;
        const drift=noise(u*.35,v*.35,10)+.48*noise(u*.89,v*.89,22);
        const lee=noise(u*.41,v*.51,5)+.34*noise(u*2,v*2,31);
        const phase=signed*6*angle-distance*5.25+2.4*c+2*distort+1.4*b+1.65*drift;
        const spiral=Math.cos(phase)+.16*Math.cos(phase*2+.7*n)+.27*n+.16*f;
        const trough=smooth(.59,1.03,spiral)*(1-center)*smooth(-.55,.23,lee+.38*n+.42*detail);
        const fracture=north?bell((v+.34*u-1.55-.39*m-.23*drift)/(.26+.115*distance))*smooth(.3,4.2,-u):0;
        const ice=1-smooth(radius-.4,radius+.18,edge+.5*detail+2.72*fracture);
        const streak=bell((edge-radius-3.65)/1.56);
        const frost=smooth(.04,.35,streak*(.37+.49*n+.7*detail)-.14+.14*m+.054*drift)*smooth(.25,-.42,v/8);
        const exposedIce=sat(ice*(1-1.16*trough)-fracture+.94*frost);
        altitude+=polar*(1800*ice+220*m-480*trough*ice-760*fracture);
        const dune=bell((edge-radius-1.88)/3.85)*smooth(-.61,.91,-v*.12+.46*m+.41);
        const mineral=.369+.05*plates+.048*detail-.17*dune+.019*wind;
        tone+=polar*(mineral+(.879-mineral)*exposedIce-tone);
        age*=1-.97*polar;
      }
      h[i]=altitude;
      dust[i]=tone;
      ages[i]=age;
    }
  }
}
const basins=[[70,-42,23,15,7810],[-43,-49,13.8,9.7,5320],[87,12,10.8,9.8,3060],[178,13,9.6,8.6,1850]];

// Sequential stamps: existing topography survives eroded impacts and is
// partially excavated by younger ones. Radius in grid samples at the equator.
function impactPopulation(h,dust,ages) {
  const rand=randomStream(seed+740);
  let impacts=0;
  function stamp(cx,cy,size,fresh,central=false) {
    const cos=Math.cos((90-(cy+.5)/ppd)*rad);
    const extent=1.93*size;
    if(cy<extent || cy+extent>=height-1)return;
    const base=h[Math.floor(cy)*width+Math.floor(cx)];
    const phase=tau*rand(),elongation=.9+rand()*.18;
    const depth=(.23+fresh*.77)*Math.min(3300,410*Math.pow(size,.65));
    const rim=depth*(.21+.22*fresh),alpha=(rand()-.44)*.19;
    const widthR=.088+.11*(1-fresh)+.24/size;
    const dxMax=extent/cos;
    for(let row=Math.ceil(cy-extent);row<=cy+extent;row++){
      const y=(row-cy)*elongation/size;
      for(let col=Math.ceil(cx-dxMax);col<=cx+dxMax;col++){
        const x=(col-cx)*cos/size, r=Math.sqrt(x*x+y*y);
        if(r>1.85)continue;
        const i=row*width+(col+width)%width;
        const rough=noise(x*4+phase,y*4)+.47*noise(x*12,y*12+phase);
        const q=r*(1+.052*rough+.028*Math.sin(3*Math.atan2(y,x)+phase));
        const apron=1-smooth(.94,1.72,q);
        const floor=1-smooth(.29+.27*fresh,1.01,q);
        const peak=(central?.74:.34*smooth(6,24,size))*bell(q/(central?.32:.18));
        const wall=bell((q-.985)/widthR);
        const rubble=rough*.11*depth*smooth(.45,.97,r)*apron;
        const spokes=noise(x/(r+.02)*16,y/(r+.02)*16,phase);
        h[i]+=(base-h[i])*.66*floor+depth*(peak-floor)+rim*wall+rubble;
        dust[i]+=.53*alpha*floor+.048*fresh*wall-.018*floor+
          (.058*spokes+.022*rough)*apron*fresh*smooth(.84,1.,q);
      }
    }
    impacts++;
  }
  for(const [n,min,max] of [[1250,11,36],[12400,4,13],[92000,1.45,5.45],[158000,.72,2.22]]){
    for(let k=0;k<n;k++){
      const x=rand()*width, y=height*(.5-Math.asin(2*rand()-1)/Math.PI);
      const i=Math.floor(y)*width+Math.floor(x);
      if(rand()>ages[i]*ages[i]*.68)continue;
      const size=min+(max-min)*Math.pow(rand(),2.3);
      stamp(x,y,size,.10+.83*rand()**1.6);
    }
  }
  stamp(137.4*ppd,95.4*ppd,1.29*ppd,.87,true);
  return impacts;
}

export function bake(){
  const h=new Float32Array(count), dust=new Float32Array(count), ages=new Float32Array(count);
  crust(h,dust,ages);
  const impacts=impactPopulation(h,dust,ages);
  const data=new Uint8Array(count*3);
  let min=Infinity,max=-Infinity,slopeSum=0,seamSum=0;
  // Interleaved 4-metre elevation (big endian, +12000 m) and diffuse tone.
  for(let y=0;y<height;y++){
    const pole=smooth(.5,12,Math.min(y+.5,height-y-.5));
    for(let x=0;x<width;x++){
      const i=y*width+x, left=h[x?i-1:i+width-1],right=h[x<width-1?i+1:i-width+1];
      const up=h[y?i-width:i],down=h[y<height-1?i+width:i];
      const curvature=(4*h[i]-left-right-up-down)/4;
      const tilt=Math.sqrt(sq(right-left)+sq(up-down));
      const tone=dust[i]+.077*Math.tanh(curvature/245)-.048*sat(tilt/2300);
      const level=Math.round((h[i]*pole+h[y*width]*(1-pole)+12000)/4);
      if(!Number.isFinite(level+tone)||level<0||level>65535)throw Error('Non-finite or out of range '+i);
      min=Math.min(min,level);max=Math.max(max,level);
      slopeSum+=Math.abs(h[i]-left);
      if(!x)seamSum+=Math.abs(h[i]-left);
      data[i*3]=level>>>8;data[i*3+1]=level;
      data[i*3+2]=Math.round(sat(tone*pole+dust[y*width]*(1-pole))*255);
    }
  }
  const sample=(lon,lat)=>{
    const j=3*(Math.floor((90-lat)*ppd)*width+Math.floor((lon+360)%360*ppd));
    return (data[j]*256+data[j+1])*4-12000;
  };
  const stats={seed,width,height,impacts,min:min*4-12000,max:max*4-12000,
    seamRatio:seamSum*width/slopeSum,olympus:sample(-133.8,18.65),hellas:sample(70,-42),gale:sample(137.4,-5.4)};
  if(stats.seamRatio>2 || stats.olympus<12000 || stats.hellas>-2000)throw Error(JSON.stringify(stats));
  return {data,stats};
}
