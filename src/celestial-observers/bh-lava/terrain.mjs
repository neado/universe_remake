import { clamp, measure } from './model.mjs';

// A fixed noise tile keeps all survey scales registered to the same surface.
const tile = new Float32Array(256*256);
let seed = 734692;
for (let i=0; i<tile.length; ++i) {
  seed = Math.imul(1664525,seed) + 1013904223;
  tile[i] = (seed>>>0) / 4294967296;
}
const at = (i,j) => tile[(i&255) + ((j&255)<<8)];
function noise(x,y) {
  const i = Math.floor(x), j = Math.floor(y);
  let a = x-i, b = y-j;
  a *= a*(3-2*a); b *= b*(3-2*b);
  return (1-b)*((1-a)*at(i,j) + a*at(i+1,j)) + b*((1-a)*at(i,j+1) + a*at(i+1,j+1));
}
function fold(x,y) {
  let v=0, a=.54;
  for (let i=0; i<6; ++i) {
    v += a*(noise(x,y)-.5);
    [x,y] = [1.72*x + 1.24*y+10,1.72*y - 1.24*x];
    a *= .51;
  }
  return v;
}

// Distance proxy for the edge between the two nearest uneven basalt rafts.
function seam(x,y) {
  const a = Math.floor(x), b = Math.floor(y);
  let first = 10, next = 10;
  for (let j=b-1; j<=b+1; ++j) for (let i=a-1; i<=a+1; ++i) {
    const dx = x-i-.1-.8*at(i,j);
    const dy = y-j-.1-.8*at(i+19,j-31);
    const d = dx*dx+dy*dy;
    if (d < first) { next=first; first=d; }
    else if (d < next) next=d;
  }
  return Math.sqrt(next)-Math.sqrt(first);
}
function basin(x,y,r,oblateness) {
  return Math.sqrt(x*x + y*y*oblateness) / r;
}
export function terrain(width,height,station) {
  const scale = Math.min(width*.43,height*.409) * station.zoom;
  const cx = width*.5 - station.x*scale, cy = height*.515 - station.y*scale;
  const field = new Float32Array(width*height).fill(-1);
  const relief = new Float32Array(field.length), depth = new Float32Array(field.length);
  const rock = new Float32Array(field.length);
  let best = -1, px = 0, py = 0;
  for (let j=0; j<height; ++j) {
    const y = (j-cy)/scale;
    for (let i=0; i<width; ++i) {
      const x=(i-cx)/scale, k=j*width+i;
      const z2=1-x*x-y*y;
      if (z2 <= 0) continue;
      const z=depth[k]=Math.sqrt(z2);
      // The z term foreshortens the plates at the rim. Warp before fracturing.
      const ax=x*(1+.44*(1-z)), ay=y*(1+.44*(1-z));
      const warp = fold(ax*5+9,ay*5-4), swell=fold(ax*6-7,ay*6+1);
      const u=ax+.136*warp, v=ay+.102*swell;
      const grain=fold(u*88,v*88), rough=noise(u*887,v*887)-.5;
      const grit=noise(u*2320,v*2320)-.5;
      const block=seam(u*4.85+8,v*4.85-9);
      const splinters=seam(u*17-7+grain*.22,v*17+3);
      const shards=seam(u*53,v*53);
      const dy=y+.158-.24*(x-.278), sy=y-.295+.48*(x+.417);
      const radial = Math.min(basin(x-.278,dy,.142,1.62),basin(x+.417,sy,.104,1.29),
        basin(x+.287,sy+.019,.057,1.44)) + .147*swell+.063*grain;
      const lip = Math.abs(radial-1);
      const rift = Math.abs(v+.111-.32*u-.136*Math.sin(7*u+.48)-.044*warp);
      const activity=clamp(1.57*noise(ax*2.1+7,ay*2.1-17)-.23);
      const vigor = clamp(.18+.67*activity+1.65*swell+.46*grain+.27*rough+.15*grit);
      // Hot-area model. All other shading, rim light and bloom are illustration only.
      const main = clamp(1.16 - block/(.007+.059*vigor*vigor));
      const cracks = clamp(1-splinters/.043)*vigor*vigor;
      const fine = clamp(1-shards/.027)*vigor;
      let f = Math.max(main*(.001+vigor*vigor),cracks*(.01+.46*main+.19*vigor),fine*.009);
      const gulf=clamp(1-rift/(.006+.023*vigor));
      f = Math.max(f,gulf*gulf*clamp(.3+grain*2+vigor-.28*rough));
      if (radial < 1.12) {
        const pools=clamp(1-lip/(.043+.113*vigor));
        const rafts=clamp(1-splinters/.059);
        const island=clamp(1.4 - shards*13);
        f = Math.max(f*clamp((radial-.96)*6.25), pools*clamp(.78+grain*2+rough*.56),
          rafts*(.005+.18*vigor), island*.0013);
      }
      // Sub-pixel pores add faint texture only at short infrared wavelengths.
      const pores=clamp(.21+grain+.08*grit)*.00016*vigor;
      field[k]=clamp(f+pores);
      const cap=clamp((radial-.84)*6.25);
      relief[k] = (.28+.72*cap)*(.2*warp+.32*swell+.235*grain+.038*rough+.019*grit
        +.098*clamp(splinters*7)+.049*clamp(shards*5)-.177*clamp(1-block*7))
        -.22*gulf+.21*clamp(1-Math.abs(radial-1.18)*6)-.33*(1-cap)-.13*Math.sqrt(f);
      rock[k] = clamp(.51+.55*grain+.34*rough+.24*grit+warp*.48);
      const score = Math.min(1,f)-10*((i/width-.5)**2+(j/height-.51)**2);
      if (score>best) { best=score; px=i; py=j; }
    }
  }
  return {width,height,cx,cy,scale,depth,relief,field,rock,px,py};
}

const ramps = [
  [[8,8,25],[45,21,79],[136,38,107],[232,72,59],[255,175,58],[255,253,193]],
  [[4,11,28],[13,46,95],[12,126,157],[32,189,174],[195,228,167],[255,255,239]],
];
export function colors(mode) {
  const stops=ramps[mode-1];
  return Array.from({length:4097},(_,i)=>{
    const {T}=measure((i/4096)**3)[mode-1];
    const v=clamp((T-360)/1110)*5, a=Math.min(4,Math.floor(v));
    return stops[a].map((x,k)=>x+(stops[a+1][k]-x)*(v-a));
  });
}
