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

// The asymmetric double basin and two grooves are fixed geological landmarks.
export function makeRelief(width = 1024) {
  const height = width / 2, size = width * height;
  const h = new Float32Array(size), dust = new Float32Array(size);
  const rand = sequence(0x1e105);
  for (let i = 0; i < 8; i++) {
    noiseLayer(h, width, height, 6 << i, 3 << i, .088 * .62 ** i, rand);
    noiseLayer(dust, width, height, 8 << i, 4 << i, .26 * .88 ** i, rand);
  }
  function impact(lon, lat, radius, depth, seed) {
    const cx = (lon + 180) * width / 360, cy = (90 - lat) * width / 360;
    const r = radius * width / 360, squash = Math.max(.16, Math.cos(lat * tau / 360));
    const extent = Math.ceil(1.7 * r);
    for (let y = Math.max(0, Math.floor(cy) - extent); y <= Math.min(height - 1, Math.ceil(cy) + extent); y++) {
      const dx = Math.ceil(extent / squash);
      for (let x = Math.floor(cx) - dx; x <= Math.ceil(cx) + dx; x++) {
        const i = y * width + wrap(x, width), u = (x-cx) * squash / r, v = (y-cy) / r;
        const dist = Math.sqrt(u * u + v * v);
        if (dist > 1.65) continue;
        const a = Math.atan2(v,u);
        const d = dist * (1 + .027 * Math.sin(5*a+seed) + .018 * Math.sin(11*a-seed) + .035 * dust[i]);
        const bowl = smooth(clamp((1-d)/.43)), crest = Math.exp(-sq((d-1)/.1));
        const peak = radius > 6 ? .38 * Math.exp(-sq(d/.17)) : 0;
        const ejecta = Math.max(0, Math.sin(a*27+seed)*.6 + Math.cos(51*a+seed)*.4)
          * Math.exp(-sq((d-1.15)/.24));
        h[i] += depth * (-bowl + .34*crest + peak + .08*ejecta);
        dust[i] += .26 * crest - .26 * bowl + .23 * ejecta;
      }
    }
  }
  impact(-15, 8, 20, .074, 4);
  impact(10, -5, 11, .051, 8);
  impact(117, -18, 25, .079, 3);
  impact(-136, 34, 15, .05, 3);
  for (let i=0; i<1550; i++) {
    const radius = .38 + rand() ** 5 * (i<150 ? 7.5 : 2);
    const lon = 360 * rand() - 180, lat = Math.asin(rand()*2 - 1) * 360 / tau;
    if (Math.abs(lon+9) < 31 && Math.abs(lat) < 22 && radius > 4) continue;
    impact(lon, lat, radius, radius * (.002 + rand() * .002), rand()*tau);
  }
  for(let y=0; y<height; y++) {
    const lat = Math.PI * (.5 - y/height), fade = smooth(clamp(Math.cos(lat) * 5));
    for(let x=0; x<width; x++) {
      const i = y*width+x, lon = tau * (x/width-.5);
      const f = lat + .49 - .41*Math.sin(2*lon-1) + .028*Math.sin(9*lon) + dust[i]*.024;
      h[i] = fade * (h[i] - .015*Math.exp(-sq(f/.028)) - .007*Math.exp(-sq((f-.085)/.016)));
      dust[i] = fade * dust[i];
    }
  }
  const east = new Float32Array(size), north = new Float32Array(size);
  for(let y=1; y<height-1; y++) {
    const scale = width / (2 * tau), lat = Math.PI*(.5-y/height);
    for(let x=0; x<width; x++) {
      const i = y*width+x;
      east[i] = clamp((h[y*width + (x+1)%width] - h[y*width + (x+width-1)%width]) *
        scale / Math.max(.25,Math.cos(lat)), -2, 2);
      north[i] = clamp((h[i-width] - h[i+width])*scale, -2, 2);
    }
  }
  return {width, height, h, dust, east, north};
}

// Interpolate slopes as well as altitude, so a close pass has no block seams.
function sample(field,i,j,off,u,v){
  return lerp(lerp(field[i],field[j],u),lerp(field[i+off],field[j+off],u),v);
}
const ramp = [[11,25,59],[20,77,128],[42,159,178],[144,222,196],[246,213,133],[252,121,81]];
function tint(data, index, t, lum) {
  const c = clamp(t,0,.9999)*(ramp.length-1), a = Math.floor(c);
  for(let j=0; j<3; j++) data[index+j] = lum * lerp(ramp[a][j], ramp[a+1][j], c-a);
}

// Inverse orthographic projection; samples in body coordinates, not screen space.
// The rough silhouette and exaggerated tri-axial aspect are illustrative.
export function drawRock(ctx, surface, {x, y, r, longitude, light, channel, rectangular}) {
  const {width: w, height: h, east, north, dust, h: relief} = surface;
  const rx = r*1.13, ry = r*(rectangular ? .565 : .91);
  const left = Math.max(0, Math.floor(x-rx*1.12)), top = Math.max(0, Math.floor(y-ry*1.12));
  const outW = Math.min(ctx.canvas.width-left, Math.ceil(rx*2.24));
  const outH = Math.min(ctx.canvas.height-top, Math.ceil(ry*2.24));
  const img = ctx.getImageData(left,top,outW,outH), a=img.data;
  const sx = Math.sin(light*tau/360)*.96, sy=.28, sz=Math.cos(light*tau/360)*.96;
  const origin = longitude / 360 + .5;
  for(let row = 0; row<outH; row++) {
    const v = (y-top-row)/ry;
    for(let col=0; col<outW; col++) {
      const u = (left+col-x)/rx, k = (row*outW+col)*4;
      let lat, lon, px, py, pz;
      if (rectangular) {
        if (Math.abs(u)>1 || Math.abs(v)>1) continue;
        lat=v*Math.PI*.5; lon=u*Math.PI;
        px = Math.sin(lon)*Math.cos(lat); py=Math.sin(lat); pz=Math.cos(lon)*Math.cos(lat);
      } else {
        const d=u*u+v*v;
        if(d>1.21) continue;
        const az = Math.atan2(v,u);
        const edge = 1 + d * (.028*Math.cos(3*az+.011*longitude) + .026*Math.sin(5*az+.006*longitude)
          + .013*Math.cos(9*az-.019*longitude) + .004*Math.sin(41*az) + .002*Math.sin(103*az));
        if (d>=edge*edge) continue;
        px=u/edge; py=v/edge; pz=Math.sqrt(1-px*px-py*py);
        lat=Math.asin(py); lon=Math.atan2(px,pz);
      }
      const xx = w * (origin+lon/tau+1) % w, yy = clamp(h*(.5-lat/Math.PI),0,h-1);
      const row0 = Math.floor(yy), col0 = Math.floor(xx);
      const i = row0*w+col0, j = col0===w-1 ? i+1-w : i+1;
      const off = row0===h-1 ? 0 : w, fx=xx-col0, fy=yy-row0;
      const altitude=sample(relief,i,j,off,fx,fy);
      const cl=Math.cos(lon), sl=Math.sin(lon), cz=Math.cos(lat);
      const de=sample(east,i,j,off,fx,fy)*.72, dn=sample(north,i,j,off,fx,fy)*.72;
      const length=Math.sqrt(1+de*de+dn*dn);
      const lx=px-cl*de+sl*py*dn, ly=py-cz*dn, lz=pz+sl*de+cl*py*dn;
      const rawIncidence=(lx*sx + ly*sy + lz*sz)/length, sunward=px*sx+py*sy+pz*sz;
      const incidence=Math.max(0,rawIncidence) * smooth(clamp((sunward+.085)/.17));
      const shade = .85 + .19 * sample(dust,i,j,off,fx,fy) + clamp(altitude*1.45,-.16,.14);
      if(channel==='relief'||rectangular){
        const elevation = altitude*5.3+.51;
        const isoline = Math.abs((altitude*52+30)%1 - .5)<.047 ? .73 : 1;
        tint(a,k, elevation, isoline * (.78 + .30*clamp((.7*dn-.65*de+.6)/length,-1,1)));
      } else if (channel==='sun') {
        tint(a,k,incidence,.73+.26*shade);
      } else {
        const direct = Math.sqrt(incidence) * shade, fill = (.55+.4*(1-pz)+.26*lx)*shade;
        const bounce = Math.max(0, lx*.85+ly*.3+lz*.05)/length;
        a[k] = 248*direct + 19*fill + 6*bounce;
        a[k+1] = 199*direct + 27*fill + 17*bounce;
        a[k+2] = 158*direct + 44*fill + 34*bounce;
      }
      a[k+3]=255;
    }
  }
  ctx.putImageData(img,left,top);
}
