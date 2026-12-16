import { noise, sample, clamp, frame, unproject, SITES } from './model.mjs';

function sky(ctx, w, h, site) {
  ctx.fillStyle = '#050913';
  ctx.fillRect(0, 0, w, h);
  const glow = (x, y, radius, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x-radius, y-radius, 2*radius, 2*radius);
  };
  const starX = w*.201, starY = h*.24;
  glow(starX, starY, w*.49, '#284261');
  glow(w*.9, h*.52, w*.4, '#4d2f2930');
  let seed = 42;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  for (let i=0; i<w*h/690; ++i) {
    const x = random()*w, y = random()*h;
    const a = random()**4;
    ctx.fillStyle = 'rgba(214,237,255,' + (.22+.77*a) + ')';
    ctx.beginPath(); ctx.arc(x,y,.31+a*.86,0,Math.PI*2); ctx.fill();
    if (a > .89) glow(x,y,4,'#b2cffa5c');
  }
  if (site !== 0 && site !== 4) return;
  glow(starX,starY,w*.14,'#285b8966');
  glow(starX,starY,41,'#5fbdff');
  glow(starX,starY,13,'#edfaff');
  ctx.fillStyle = '#fffff2';
  ctx.beginPath(); ctx.arc(starX,starY,4,0,Math.PI*2); ctx.fill();
  const flare = ctx.createLinearGradient(starX-110,0,starX+110,0);
  flare.addColorStop(0, 'transparent'); flare.addColorStop(.5, '#ceeeff'); flare.addColorStop(1, 'transparent');
  ctx.fillStyle = flare; ctx.fillRect(starX-110,starY,220,1);

  if (site !== 0) return;
  // A gas-giant disc with folded latitude bands in its own tilted frame.
  const r = Math.min(h*.259,w*.26), ox = w*.716, oy = h*.242;
  glow(ox,oy,r*1.2,'#feab64');
  const dx = Math.floor(ox-r), dy = Math.floor(oy-r), diam = Math.ceil(r*2);
  const disc = ctx.getImageData(dx, dy, diam, diam), d = disc.data;
  for (let y=0; y<diam; y++) for (let x=0; x<diam; x++) {
    const a = (x+dx-ox)/r, b = (y+dy-oy)/r, q = 1-a*a-b*b;
    if (q < 0) continue;
    const c = Math.sqrt(q), u = .949*a - .315*b;
    let v = .314*a + .943*b + .16*c;
    const cyclone = Math.hypot((u+.36)*.75,(v-.09)*2.46);
    v += .12*Math.sin(21*cyclone)*Math.exp(-cyclone*6);
    v += .048*(noise(u*5,v*6,c*5)-.5) + .016*(noise(u*19,v*32,c*19)-.5);
    const bands = .52*noise(u*1.8,v*16,1) + .24*noise(u*5,v*57,c*3)
      + .17*noise(u*8,v*129,c*7) + .07*noise(u*40,v*360,c*39);
    const light = Math.pow(clamp(.2-.87*a-.32*b+.49*c),.68);
    const edge = Math.pow(1-c,3)*clamp(.6-a);
    const j = (y*diam+x)*4;
    d[j] = 24 + (109+191*bands)*light + edge*151;
    d[j+1] = 20 + (17+231*bands)*light + edge*147;
    d[j+2] = 26 + (-9+189*bands)*light + edge*126;
    d[j+3] = 255;
  }
  ctx.putImageData(disc, dx, dy);
}

const lut = [[9,12,34], [29,44,87], [40,100,147], [75,194,181], [243,121,61], [255,211,80], [255,252,221]];
function infrared(dst, i, heat, shade) {
  const t = clamp(heat)*5.9999, k = Math.floor(t), f = t-k;
  for (let j=0; j<3; ++j) dst[i+j] = (lut[k][j]*(1-f) + lut[k+1][j]*f) * shade;
}

// One bounded, cancellable raster pass per station/resize; channel switches need no resampling.
export async function render(canvas, site, cancelled) {
  const ctx = canvas.getContext('2d', { alpha:false, willReadFrequently:true });
  const w = canvas.width, h = canvas.height;
  const f = frame(w,h,site,1);
  sky(ctx,w,h,site);
  const pixels = ctx.getImageData(0,0,w,h), dst = pixels.data;
  const heat = new ImageData(new Uint8ClampedArray(dst),w,h);
  const rockMap = new ImageData(new Uint8ClampedArray(dst),w,h);
  const prev = new Float32Array(w);
  let deadline = performance.now()+12;
  const sun = SITES[site].sun, lx = Math.sin(sun)*.9165, ly = .4, lz = Math.cos(sun)*.9165;
  for (let y=0; y<h; y++) {
    if (performance.now() > deadline) {
      await (globalThis.scheduler?.yield?.() ?? new Promise(done => setTimeout(done, 0)));
      if (cancelled()) return null;
      deadline = performance.now()+12;
    }
    let last = NaN;
    for (let x=0; x<w; x++) {
      const p = unproject(f,x+.5,y+.5);
      if (!p) { prev[x] = NaN; continue; }
      const a = (x+.5-f.ox)/f.r, b = (f.oy-y-.5)/f.r;
      const s = sample(p.x,p.y,p.z);
      const scale = .67*f.r*p.facing;
      const gx = (s.relief-last)*scale || 0, gy = (prev[x]-s.relief)*scale || 0;
      last = prev[x] = s.relief;
      const i = 4*(y*w+x);
      const normal = a*lx + b*ly + p.facing*lz;
      const lit = clamp((normal-gx*lx-gy*ly)/Math.sqrt(1+gx*gx+gy*gy));
      const side = clamp(.35+normal*3);
      const shade = .115 + side*(.09 + .83*Math.sqrt(lit));
      const relief = clamp(.52+.42*(gy-gx));
      infrared(heat.data, i, s.thermal, .77+.31*relief);
      {
        const dst = rockMap.data;
        // Illumination-independent synthetic elevation tint with NW relief shading.
        const contour = .19*clamp(1 - Math.abs((s.relief*145 % 1) - .5)*14);
        const level = clamp((s.relief-.027)*10);
        const value = (.52+relief*.81)*(1-contour);
        dst[i] = (32+185*level)*value;
        dst[i+1] = (64+158*level)*value;
        dst[i+2] = (79+118*level)*value;
      }
      {
        const rock = s.albedo + .065*s.wall;
        const material = 1 - .77*s.lake + .3*s.island;
        const fire = Math.min(1, s.shore*1.35);
        const reflected = (.085+.915*side)*shade*material;
        const rim = Math.pow(1-p.facing,4) * (.17+side*.8);
        dst[i] = 12 + ((92+238*rock)*reflected) + 287*fire**.55 + 136*rim;
        dst[i+1] = 16 + ((44+219*rock)*reflected) + 181*fire**1.51 + 118*rim;
        dst[i+2] = 26 + ((23+155*rock)*reflected) + 62*fire**3 + 96*rim;
      }
    }
  }
  return { f, layers:{ visible:pixels, heat, rock:rockMap } };
}
