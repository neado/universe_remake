import { rng } from './model.js';

// Periodic scalar noise tile, sampled in deliberately incommensurate octaves.
const table = Float32Array.from({ length: 65536 }, rng(7543));
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x-i, v = y-j;
  const a = u*u*(3-2*u), b = v*v*(3-2*v);
  const x0 = i & 255, x1 = (i+1) & 255;
  const y0 = (j & 255) << 8, y1 = ((j+1) & 255) << 8;
  return (table[y0+x0]*(1-a)+table[y0+x1]*a)*(1-b)
       + (table[y1+x0]*(1-a)+table[y1+x1]*a)*b;
}

export function surface(w, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

// Sample the visible hemisphere as a relief field. Nested scarps and cavities
// alter both the silhouette and the cast shadow, rather than a decal overlay.
export function boulder(size, seed, squash, spin, light, crater) {
  const canvas = surface(size), ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size), data = image.data;
  const h = new Float32Array(size*size), albedo = new Float32Array(h.length);
  const rand = rng(seed), c = Math.cos(spin), s = Math.sin(spin);
  const unit = size * .41, half = size / 2;
  const shift = rand()*80, offset = rand()*80;
  const transform = (x, y) => [(x*c+y*s), (-x*s+y*c)/squash];
  const pits = [];
  if (crater) pits.push([-.18,.1,.375]);
  for (let i = 0; i < (size > 90 ? 23 : 4); i++) {
    const px = rand()*1.46-.73, py = rand()*1.46-.73;
    pits.push([px, py, .024 + rand()**4*.173]);
  }
  for (let iy = 1; iy < size-1; iy++) {
    for (let ix = 1; ix < size-1; ix++) {
      const [x,y] = transform((ix-half)/unit,(iy-half)/unit);
      const dist = x*x + y*y;
      if (dist > 1.44) continue;
      const u = x+shift, v = y+offset;
      const m = noise(u*2.25, v*2.25), n = noise(v*5.1, u*4.9);
      const rough = noise(u*12.3, v*10.3);
      const shape = .89 + .37*(m-.5)+.164*(n-.5)+.057*(rough-.5)
        + .024*(noise(u*36,v*36)-.5) + .015*(rand()-.5);
      if (dist > shape*shape) continue;
      const t = Math.sqrt(1 - dist/(shape*shape));
      // Deliberately rough, anisotropic, multi-scale facets on an ellipsoid.
      const a = u + n*.039, b = v + m*.175;
      const ridge = Math.abs(noise(a*16,b*9)-.5);
      const fine = noise(a*47,b*52), grit = noise(a*117,b*129);
      let relief = .155*(m-.5)+.08*(n-.5)+.058*(rough-.5) + .066*ridge
        +.022*(fine-.5)+.012*(grit-.5)+.005*(rand()-.5);
      for (const [px,py,r] of pits) {
        const d2 = ((x-px)**2+(y-py)**2)/(r*r);
        if (d2 > 1.65) continue;
        const d = Math.sqrt(d2) + .078*(rough-.5);
        relief += r*(.092*Math.exp(-((d-.91)**2)*96)
          - .315*Math.max(0,1-d*d*1.35) + .066*Math.exp(-d*d*62));
      }
      const j = iy*size+ix;
      h[j] = .01 + unit*(.61*t + (.37 + t*.63)*relief);
      albedo[j] = .49+.46*noise(u*4.3,v*4.3)+.21*grit+.23*rand()-.26*ridge;
    }
  }

  const [lx, ly, lz] = light;
  const edge = (x,y) => x < 0 || x >= size || y < 0 || y >= size;
  for (let y = 1; y < size-1; y++) {
    for (let x = 1; x < size-1; x++) {
      const i = y*size+x, z = h[i];
      if (z <= 0) continue;
      const nx = (h[i-1]-h[i+1])*.5, ny = (h[i-size]-h[i+size])*.5;
      const inv = 1/Math.sqrt(nx*nx+ny*ny+1);
      const dot = (nx*lx+ny*ly+lz)*inv;
      let shadow = 1;
      if (dot > 0) {
        // Stride grows with range so high-frequency shadows stay local.
        for (let t = 1.5; t < size; t = t*1.19+.5) {
          const xx = Math.round(x+lx*t), yy = Math.round(y+ly*t);
          if (edge(xx,yy)) break;
          const obstacle = h[yy*size+xx];
          if (obstacle <= 0) break;
          if (obstacle-z > t*lz+.56) { shadow = .035; break; }
        }
      }
      const ambience = albedo[i]*(.7+.33*inv+.33*Math.max(0,ny*inv));
      const rim = albedo[i]*(1-inv)**3;
      const beam = 236*shadow*albedo[i]*Math.max(0,dot)**.74;
      data[4*i]   = 4 + 12*ambience + 27*rim + beam;
      data[4*i+1] = 7 + 17*ambience + 38*rim + beam*.889;
      data[4*i+2] = 15+ 26*ambience + 54*rim + beam*.765;
      data[4*i+3] = 255;
    }
  }
  ctx.putImageData(image,0,0);
  return canvas;
}
