// Canis III: a synthetic relief field. Coordinates label artwork, not survey data.
const W = 2048, H = W / 2, TAU = Math.PI * 2;
const wrap = i => i & (W - 1);
const s = t => t * t * (3 - 2 * t);
const sat = v => Math.min(1, Math.max(0, v));

function randomSeries(seed) {
  return () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

// Value noise with a closed longitude seam and one extra row for the south pole.
function octave(dst, random, span, amp) {
  const cols = W / span;
  const g = Float32Array.from({length: cols * (H / span + 1)}, () => random() * 2 - 1);
  for (let y = 0; y < H; y++) {
    const row = (y / span | 0) * cols, v = s((y % span) / span);
    for (let x = 0; x < W; x++) {
      const i = x / span | 0, j = (i + 1) % cols;
      const a = g[row+i] * (1-v) + g[row+cols+i] * v;
      const b = g[row+j] * (1-v) + g[row+cols+j] * v;
      dst[y*W+x] += (a + (b-a) * s((x % span) / span)) * amp;
    }
  }
}

export function makeRelief() {
  const rand = randomSeries(0x53495233);
  const height = new Float32Array(W*H);
  const albedo = new Float32Array(W*H);
  for (let step = 128; step >= 1; step /= 2) {
    octave(height, rand, step, 0.078 * Math.pow(step, 0.66));
    octave(albedo, rand, step, step >= 8 ? 0.115 : 0.05);
  }
  // An oblique double fault. Its walls and the grooves between them are geometry,
  // not screen-aligned strokes, so they turn with the globe.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y*W+x;
      const path = y - 480 + 95*Math.sin(TAU*x/W + 1.3)
        + 22*Math.sin(5*TAU*x/W) + 6*Math.sin(13*TAU*x/W) + height[k]*3;
      const t = Math.abs(x-1370) / 305;
      const edge = sat(1-t*t);
      if (edge > 0) {
        const groove = Math.min(Math.abs(path), Math.abs(path-42-13*Math.cos(x*0.035)));
        height[k] += edge*(2.2*sat(1-groove/23)-5.2*sat(1-groove/7));
        albedo[k] -= edge*0.19*sat(1-groove/12);
      }
    }
  }

  // Bowl, raised rim, debris blanket and optional azimuthally broken bright rays.
  function impact(cx, cy, r, rays=0, strength=1) {
    const ratio = Math.max(0.15, Math.sin(Math.PI*cy/H));
    const radius = r*(rays ? 3.9 : 1.4), extent = Math.min(W/2, radius/ratio);
    const deep = Math.min(9, r*0.2)*strength;
    const offset = rand()*TAU;
    const yMin = Math.max(0, Math.floor(cy-radius)), yMax = Math.min(H-1,cy+radius);
    for (let y = yMin; y <= yMax; y++) {
      const v = (y-cy)/r;
      for (let x = Math.floor(cx-extent); x < cx+extent; x++) {
        const u = (x-cx)*ratio/r;
        const k = y*W + wrap(x);
        const d0 = Math.sqrt(u*u+v*v);
        if (d0 > (rays ? 3.9 : 1.4)) continue;
        const a = Math.atan2(v,u) + offset;
        const d = d0*(1 + 0.019*Math.sin(a*5) + 0.015*Math.cos(a*11)
          + (r>15 ? 0.042*albedo[k] : 0));
        if (d < 1.39) {
          const rim = Math.pow(sat(1-Math.abs(d-1)/0.36),2);
          const bowl = s(sat((0.92-d)/0.34));
          const peak = r > 15 ? 0.62*sat(1-d/0.23) : 0;
          height[k] += deep*(0.55*rim - bowl + peak);
          albedo[k] += (0.14*rim - 0.083*bowl + 0.09*peak)*strength;
        }
        if (rays && d > 0.9) {
          const thin = Math.pow(0.5+0.5*Math.sin(a*37+1.3*Math.sin(a*5)+0.31*height[k]), 9);
          const lobes = Math.pow(0.5+0.5*Math.cos(a*13+0.5*Math.sin(a*9)+0.18*height[k]), 4);
          albedo[k] += rays * (0.15 + (thin*0.54 + lobes*0.68) * (0.76+0.23*Math.sin(a*19)+0.24*Math.cos(a*8)))
            * sat(1-(d-1)/2.9) * sat(2*d-1.8) * (0.35+1.1*rand());
        }
      }
    }
  }
  const crater = (lon, lat, size, rays, depth) =>
    impact((lon/360+0.5)*W,(0.5-lat/180)*H,size,rays,depth);
  crater(157,-15,147,0,0.72);
  crater(-105,21,97,0,0.95);
  crater(-74,-19,68,0,1);
  crater(-51,-15,63,0,0.98);
  crater(106,61,49,0.36,1);
  crater(-18,13,54,0.84,1);
  crater(18,-38,33,0.52,1);
  for(let i=0;i<26000;i++){
    const radius = 0.9 + 1.9*Math.pow(rand(), 2) + 18*Math.pow(rand(), 45);
    impact(rand()*W, Math.acos(2*rand()-1)/Math.PI*H, radius, 0, 0.4+rand()*0.67);
  }
  for(let i=0; i<13; i++) crater(130+i*3.6,13+6*Math.sin(i/5),5.5+rand()*4.5,0,1.2);
  for (let y=0;y<H;y++) {
    for (let x=0;x<W;x++) {
      const k=y*W+x;
      const u=Math.min(Math.abs(x-W*(.5+157/360)),W-Math.abs(x-W*(.5+157/360)));
      const v=y-H*(.5+15/180);
      albedo[k]-=.29*s(sat((151-Math.sqrt(u*u+v*v)+2.8*height[k])/30));
    }
  }
  const pixels = new Uint8ClampedArray(W*H*4);
  for(let y=0;y<H;y++){
    const c = Math.sin(Math.PI*y/H), fade = sat(c*7);
    for(let x=0;x<W;x++){
      const k=y*W+x;
      const du=height[y*W+wrap(x+1)] - height[y*W+wrap(x-1)];
      const dv=height[Math.min(H-1,y+1)*W+x] - height[Math.max(0,y-1)*W+x];
      pixels[4*k]=128 + 105*du*fade/Math.max(0.4,c);
      pixels[4*k+1]=128 + 105*dv*fade;
      pixels[4*k+2]=128 + (albedo[k]*145+height[k]*3.6)*fade;
      pixels[4*k+3]=128 + height[k]*11*fade;
    }
  }
  return { width:W, height:H, pixels };
}
