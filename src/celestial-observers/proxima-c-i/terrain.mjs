// Boreas is fictional. Coordinates, heights, reflectance and occultation are
// dimensionless instrument-model values, not an inferred surface of Proxima c.
export const DIAMETER = 856;
const R = DIAMETER / 2;
const sat = x => Math.max(0, Math.min(1, x));
const mix = (a, b, x) => a + (b-a) * x;
function ramp(a,b,x) {
  const n = sat((x-a)/(b-a));
  return n*n*(3-2*n);
}
function seed(x,y) {
  let k = Math.imul(x, 1640531513) ^ Math.imul(y, 2246822519);
  k = Math.imul(k ^ (k >>> 16), 2246822519);
  return ((k ^ (k >>> 13)) >>> 0) / 4294967296;
}
function grain(x,y) {
  const i = Math.floor(x), j = Math.floor(y), a=ramp(0,1,x-i), b=ramp(0,1,y-j);
  return mix(mix(seed(i,j),seed(i+1,j),a),mix(seed(i,j+1),seed(i+1,j+1),a),b)-.5;
}
const bell = x => Math.exp(-x*x);
export const SITES = Object.freeze([
  {x:-.39, y:.255, name:'双峰盆地'},
  {x:.07, y:-.15, name:'断裂谷'},
  {x:-.47, y:-.34, name:'冰原'}
]);
// These centres correspond to the disk and the magnifier on the same plate.
export const STAGE = Object.freeze({cx:430, cy:280, radius:253, width:1280, height:560});
export function locate(x,y) {
  const norm = Math.hypot(x,y);
  const k = norm > .98 ? .98/norm : 1;
  return {x:x*k, y:y*k};
}
export function eclipse(x,y,phase) {
  // Traverse an extended shadow across the disk. Its duration, path, edge
  // width and residual flux are stylised, not orbital predictions.
  const offset = (88 - phase) * .118;
  const distance = Math.hypot(x-offset, y+.23*offset);
  return mix(.075,1,ramp(1.16,1.72,distance));
}

function impact(height, albedo, ox, oy, radius, salt) {
  const size = radius*R, cx=(ox+1)*R, cy=(1-oy)*R;
  const f = size>34 ? 2.25 : 1.48;
  const x0=Math.max(0,Math.floor(cx-f*size)), y0=Math.max(0,Math.floor(cy-f*size));
  const x1=Math.min(DIAMETER,Math.ceil(cx+f*size)), y1=Math.min(DIAMETER,Math.ceil(cy+f*size));
  const relief = Math.pow(radius,.72)*.097;
  // Local tangent projection foreshortens crater rims toward the limb.
  const d2=ox*ox+oy*oy;
  const factor=d2>1e-6 ? (1/Math.sqrt(Math.max(.086,1-d2))-1)/d2 : 0;
  for(let y=y0;y<y1;++y) for(let x=x0;x<x1;++x) {
    const u=(x+.5-cx)/size, v=(y+.5-cy)/size;
    const fwd=(u*ox-v*oy)*factor, dx=u+ox*fwd, dy=v-oy*fwd;
    const i=y*DIAMETER+x;
    let t=Math.sqrt(dx*dx+dy*dy);
    if(t>f) continue;
    const a=Math.atan2(dy,dx)+salt;
    const slumps=.032*Math.sin(5*a)+.018*Math.sin(13*a)+.04*grain(21*dx,21*dy);
    t*=1+slumps;
    const rim=bell((t-1)/.094), inside=1-ramp(.52,.996,t);
    const peak=size>26 ? .74*bell(Math.sqrt((dx+.09)**2+(dy-.04)**2)/.18)
        +.60*bell(Math.sqrt((dx-.085)**2+(dy+.065)**2)/.135) : 0;
    const terrace=.17*bell((t-.77)/.042)*ramp(-.35,.24,grain(dx*6,dy*6));
    const rays=size>34 ? Math.pow(.5+.5*Math.sin(27*a+4*Math.sin(17*a)+t*1.3),5)
        *ramp(2.2,1.02,t)*ramp(.93,1.08,t)*(.75+grain(30*dx,30*dy)) : 0;
    height[i]+=relief*(.65*rim-.67*inside+peak+terrace+.09*rays);
    albedo[i]+=.17*rim-.086*inside+.11*peak+.27*rays;
  }
}
export function createField() {
  const size=DIAMETER*DIAMETER;
  const layer=()=>new Float32Array(size);
  const elevation=layer(), albedo=layer(), rock=layer(), slope=layer(), rim=layer(), z=layer(), horizon=layer();
  for(let j=0;j<DIAMETER;++j) for(let i=0;i<DIAMETER;++i) {
    const x=(i+.5)/R-1, y=1-(j+.5)/R, k=j*DIAMETER+i;
    const r=1-x*x-y*y;
    if(r<-.04) continue;
    z[k]=Math.sqrt(Math.max(0,r));
    const a=grain(5*x,5*y+2.3), b=grain(14*x,14*y), c=grain(41*x,41*y);
    const d=grain(115*x,115*y), grit=grain(263*x,263*y);
    const warp=.085*a+.045*b+.012*c+.006*d, plates=grain(9*(x+warp),7*y+3);
    const ripples=grain(26*x+warp*11,112*(y+.41*x+warp*.49));
    const ridge=(1-Math.abs(plates)*1.95)**4;
    const vein=.0032*c+.007*b+.002*d;
    let cut=0, shoulder=0, shift=0;
    for(let band=0;band<3;band++) {
      const fault=band===0 ? y-.24*x+.173-.083*Math.sin(6*x-.22)
          : band===1 ? y+.42*x-.44+.069*Math.cos(10*x)
          : x-.38*y-.37+.114*Math.sin(7*y+.9);
      const dist=fault+warp*(band===2 ? .34:.59)+vein;
      const breakage=.26+.74*ramp(-.37,.23,b+.41*a+.21*c);
      const width=band===0 ? .014:.009;
      cut+=bell(dist/width)*breakage;
      shoulder+=bell((Math.abs(dist)-width*1.78)/(.66*width))*breakage;
      shift+=(ramp(-.018,.014,dist)-.5)*breakage;
    }
    const dark=sat(cut*.81+.8*ramp(.06,.37,-plates-a*.32)+.14*d);
    elevation[k]=.023*a+.012*b+.0052*c+.0023*d+.0013*grit+.0026*ripples
      +.0035*ridge-.012*cut+.008*shoulder+.005*shift;
    albedo[k]=.77+.20*a+.12*b+.067*c+.115*d+.077*grit+.077*ripples
      +.054*ridge-.33*dark+.087*shoulder;
    rock[k]=dark;
  }
  impact(elevation,albedo,-.39,.255,.235,1);
  impact(elevation,albedo,.40,-.422,.126,2);
  impact(elevation,albedo,.06,.662,.114,3);
  impact(elevation,albedo,-.614,-.558,.097,4);
  for(let n=0;n<870;n++) {
    const x=seed(n,5)*1.93-.965, y=seed(n,13)*1.93-.965;
    if(x*x+y*y>.946)continue;
    const radius=.0038+.055*seed(n,29)**6;
    if(radius>.024 && Math.hypot(x+.39,y-.255)<.235)continue;
    impact(elevation,albedo,x,y,radius,n);
  }
  // Parallel stellar rays move along a fixed projected azimuth when phase
  // changes. Cache directional slopes and a short-range terrain horizon once.
  for(let y=1;y<DIAMETER-1;++y) for(let x=1;x<DIAMETER-1;++x) {
    const i=y*DIAMETER+x;
    if (!z[i]) continue;
    const dx=(elevation[i+1]-elevation[i-1])*R*.5;
    const dy=(elevation[i-DIAMETER]-elevation[i+DIAMETER])*R*.5;
    slope[i]=.935*dx-.3546477*dy;
    rim[i]=1/Math.sqrt(1+dx*dx+dy*dy);
    let max=0;
    for(let n=3;n<64;n=Math.ceil(n*1.51)){
      const u=x-Math.round(n*.935), v=y-Math.round(n*.3546477);
      if(u<0||v<0||!z[v*DIAMETER+u])break;
      max=Math.max(max,(elevation[v*DIAMETER+u]-elevation[i])*R/n);
    }
    horizon[i]=max;
  }
  return {elevation,albedo,rock,slope,rim,z,horizon};
}

function pixel(data,i,x,y,light,mode,out,k=4*i) {
  const {z,slope,rim,horizon,albedo,rock,elevation}=data;
  const macro=x*light.star[0]+y*light.star[1]+z[i]*light.star[2];
  const occlusion=mode==='occultation' ? eclipse(x,y,light.angle) : 1;
  const local=macro+slope[i]*sat(.98-Math.abs(macro)*.74);
  const incidence=sat(local*rim[i])*ramp(-.045,.08,macro);
  const shadow=.25+.75*ramp(-.087,.106,macro-horizon[i]*.81);
  const shade=incidence*shadow;
  if (!out) return {occlusion,shade};
  const al=sat(albedo[i]), ore=rock[i];
  if(mode==='survey') {
    // A fixed directional hillshade reveals relief on the unlit hemisphere.
    const high=ramp(-.014,.019,elevation[i]), l=.44+.83*sat((.5+slope[i])*(.55+.45*rim[i]));
    const pale=ramp(.58,.97,high);
    out[k]=(27+149*high+83*pale+51*ore)*l;
    out[k+1]=(71+110*high+62*pale-38*ore)*l;
    out[k+2]=(112+63*high+36*pale-54*ore)*l;
  } else {
    const ice=Math.sqrt(shade)*.48+.65*shade;
    const d=1-z[i], reflected=d*d*d;
    const direct=al*ice*occlusion;
    const bounce=(.41+.59*al)*(.54+.69*sat(.55+slope[i]))*(1-.68*shade);
    out[k]=4+direct*(272+49*ore)+18*bounce+12*reflected;
    out[k+1]=8+direct*(263-55*ore)+32*bounce+22*reflected;
    out[k+2]=15+direct*(246-91*ore)+48*bounce+28*reflected;
  }
  out[k+3]=255*sat(z[i]*17);
}

export function expose(data,state,mode,bytes) {
  for(let j=0;j<DIAMETER;++j) for(let i=0;i<DIAMETER;++i) {
    const k=j*DIAMETER+i;
    if(data.z[k]) pixel(data,k,(i+.5)/R-1,1-(j+.5)/R,state,mode,bytes);
  }
}

export function probe(data,place,state,mode) {
  const x=Math.floor((1+place.x)*R), y=Math.floor((1-place.y)*R);
  const i=y*DIAMETER+x;
  const {occlusion,shade}=pixel(data,i,(x+.5)/R-1,1-(y+.5)/R,state,mode,null);
  return {x,y,height:data.elevation[i],occlusion,irradiance:shade*occlusion};
}

// Retain the target's public RGB sample API for model regression probes.
export function sampleRgb(data,x,y,state,mode) {
  const u=Math.floor((1+x)*R), v=Math.floor((1-y)*R);
  const rgb=new Uint8ClampedArray(4);
  pixel(data,v*DIAMETER+u,(u+.5)/R-1,1-(v+.5)/R,state,mode,rgb,0);
  return [rgb[0],rgb[1],rgb[2]];
}
