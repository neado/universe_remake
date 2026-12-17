// Canis II: synthetic, unit-radius relief. Latitude increases from -π/2 to π/2.
// The same seeded plate is used for every camera, lighting and topographic pass.
// Build off the UI thread. Only the final packed RGBA array crosses to the GPU.
const TAU = Math.PI * 2;
export const WIDTH = 3072;
const smooth = t => t * t * (3 - 2 * t);
const clamp = t => t < 0 ? 0 : t > 1 ? 1 : t;
function randomStream(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Tile over the date line, but not from north to south.
function plate(w, frequency, octaves, decay, random) {
  const h = w / 2, result = new Float32Array(w * h);
  for (let p = 0, amp = 1; p < octaves; p++, frequency *= 2, amp *= decay) {
    const n = Math.min(frequency, w), step = n / w;
    const grid = new Float32Array(n * (n/2 + 1));
    for (let i=0; i<grid.length; i++) grid[i] = (random() - 0.5) * amp;
    for (let y=0, i=0; y<h; y++) {
      const v = y * step, row = Math.floor(v) * n, fy = smooth(v % 1);
      for (let x=0; x<w; x++,i++) {
        const u = x * step, col = Math.floor(u), fx = smooth(u-col);
        const ul = row + col, ur = row + (col+1)%n;
        result[i] += (grid[ul]*(1-fx)+grid[ur]*fx)*(1-fy)
                   + (grid[ul+n]*(1-fx)+grid[ur+n]*fx)*fy;
      }
    }
  }
  return result;
}

export function generate(width = WIDTH) {
  const w = width, h = w/2, k = w/TAU, N = w*h;
  const random = randomStream(14022027);
  const uplift = plate(w, 8, 9, .63, random);
  const fold = plate(w, 22, 8, .68, random);
  const grit = plate(w, 136, 6, .76, random);
  const z = new Float32Array(N), frost = new Float32Array(N);

  // Long undulations, folded rock and a fine, brittle surface. Work in fractions of radius.
  for (let i=0; i<N; i++) {
    const t = uplift[i], f = fold[i], g = grit[i];
    const lith = Math.abs(f + .8*t + .13*g);
    z[i] = .014*t + .003*f - .004*lith + .0011*g + .00032*(random()-.5);
    frost[i] = .36 + .25*f + .31*t + .10*g - .19*lith;
  }

  // Breached ramparts and staggered terraces. Radial ejecta fans share the impact's
  // center but vary with azimuth. Later, small pits overwrite the old ring floors.
  function impact(lon, lat, radius, age, rays = 0) {
    const cx = (lon / 360+.5)*w, cy = (lat/180+.5)*h;
    const r = radius*k, depth = Math.min(.022, radius*.24) * (1-age*.53);
    const rayExtent = rays ? 3.6 : 1.55;
    const extent = Math.ceil(r*rayExtent);
    const bottom = Math.max(0, Math.floor(cy)-extent), top = Math.min(h-1, Math.ceil(cy)+extent);
    const s = random()*TAU;
    const hasPeak = radius > .085;
    const cosLon = Math.cos(lat*Math.PI/180);
    for (let y=bottom;y<=top;y++) {
      const step = Math.max(.12, .5*(cosLon + Math.cos((y-h/2)/k)));
      const span = Math.min(w*.5,extent/step);
      const dy = (y-cy)/r;
      for (let x=Math.floor(cx-span); x<cx+span; x++) {
        const dx = (x-cx)*step/r;
        let d = Math.sqrt(dx*dx+dy*dy);
        if (d>rayExtent) continue;
        const i = y*w+(x+w)%w;
        const erode = (.05 + age*.1)*fold[i] + (.022+age*.05)*grit[i];
        d += erode * Math.min(d, 1);
        if (rays && d>.91) {
          const a = Math.atan2(dy,dx) + erode*.31+.008*grit[i];
          const fan = Math.max(0, Math.sin(16*a+s)+.68*Math.cos(31*a+3)+.48*Math.sin(53*a+2.1)+.42*Math.sin(127*a+s)-.22);
          frost[i] += rays*.60*fan*clamp((3.6-d)/2.6)**2 * (.64+grit[i]*.68);
        }
        if (d>1.55) continue;
        const wall = clamp((d-.42)/.56);
        const steps = hasPeak ? .039*Math.sin((d+.018*grit[i])*50)*wall*(1-wall)*4 : 0;
        const rim = Math.max(0, 1-Math.abs(d-1)/(d>1?.37:.18));
        const peak = hasPeak ? .55*clamp(1-4.6*Math.abs(d+erode)) : 0;
        const pit = 1-smooth(wall)-peak-steps;
        const rough = .26*grit[i]+.14*fold[i];
        const pile = (.25 + rough*.42)*rim*rim + .032*clamp(1-(d-1)/.53)*clamp((d-.94)/.15);
        z[i] += depth*(pile-pit + rough*.15*wall*rim);
        frost[i] += .33*rim - .12*Math.max(0,pit)+.4*peak;
      }
    }
  }
  function carpet(n, min, max, age) {
    for (let i=0; i<n; i++) {
      const radius = min + (max-min)*random()**3.2;
      const lat = Math.asin(1.94*(random()-.5))*180/Math.PI;
      impact(random()*360-180,lat,radius,random()*age);
    }
  }
  carpet(132,.045,.172,1);
  impact(-31,18,.31,.64,.27);
  impact(22,-14,.184,.22,.56);
  impact(56,28,.115,.1,.75);
  impact(-132,-15,.348,.34,.36);
  impact(152,37,.213,.35);
  impact(119,-27,.128,.06,.76);
  carpet(520,.014,.066,.94);

  // An en echelon chasm complex cuts the older floors. A downthrown block and
  // upturned edge give an asymmetric cross section under opposite lighting.
  function scarp(start,end,latitude,slope,width,drop,arc) {
    const left = Math.max(0, Math.floor(w/2+start*k)), right=Math.min(w,Math.ceil(w/2+end*k));
    for(let x=left; x<right; x++){
      const lon=(x-w/2)/k;
      const t = clamp((lon-start)/(end-start));
      const taper = Math.min(1,Math.sqrt(t*(1-t))*3.45);
      const center = latitude + slope*lon + arc*(t*(1-t)-.18);
      const cy = (h/2 + k*center);
      const r = (.12+width*4)*k;
      for(let y=Math.max(0,Math.floor(cy-r)); y<Math.min(h,cy+r); y++){
        const i = y*w+x;
        const v = (y-cy)/k + .042*uplift[i] + .023*fold[i] + .004*grit[i];
        const f = v/(width*(.40+.60*taper)*(.94+.44*uplift[i]+.35*fold[i]));
        if(Math.abs(f)>3.65) continue;
        const floor = smooth(clamp(1.66-Math.abs(f)*1.47));
        const rim = Math.max(0,1-Math.abs(f-1.03)*.8);
        const scuff = Math.max(0,1-Math.abs(f+.95)*1.72);
        const fresh = Math.max(0,1-Math.abs(f-.76)*1.4);
        z[i] += taper*drop*(.56*rim+.30*scuff-floor + .079*Math.cos(13*f+.44*grit[i])*fresh) * (.94+fold[i]*.22+grit[i]*.08);
        frost[i] += taper*(fresh*.91 + scuff*.37 - floor*.22);
      }
    }
  }
  scarp(-1.40,.60,.018,-.40,.043,.021, .79);
  scarp(-.98,1.36,.024,-.52,.041,.021,-.53);
  scarp(-.85,1.07,-.078,-.51,.020,.008,-.21);
  scarp(-.43,.83,-.183,-.22,.011,.007,.65);
  scarp(-1.53,-.10,.22,-.33,.015,.01,.38);
  scarp(-.1,1.35,.058,-.61,.009,.007,.92);
  scarp(-.72,.82,.11,.31,.013,.007,.11);
  scarp(-.81,.22,.14,.31,.007,.004,.13);
  scarp(.05,.83,.076,.48,.009,.005,-.12);
  scarp(-1.1,-.36,.06,-.22,.008,.004,.31);
  scarp(-2.61,-1.23,-.12,.18,.02,.011,-.96);
  carpet(2700,.0035,.026,.97);
  carpet(15500,.0015,.008,.85);
  impact(-12,-19,.096,.02,.93);
  impact(18,42,.071,.01,.88);

  // Longitudes converge at the poles. Re-project a low-latitude terrain patch
  // into each cap, blending the scalar fields *before* taking derivatives.
  for(let x=0;x<w;x++) {
    const a=(x+.5)/k, c=Math.cos(a), s=Math.sin(a);
    for(let pole=0;pole<2;pole++) for(let y=0;y<h*.19;y++) {
      const i=(pole===1?h-1-y:y)*w+x, r=y+.5;
      const u=(pole ? .846 : .207)*w+c*r, v=h*.52+s*r;
      const u0=Math.floor(u), v0=Math.floor(v), l=v0*w+u0;
      const t=smooth(clamp((.19-r/h+.028*fold[i])/.10));
      const a00=(1-u+u0)*(1-v+v0), a10=(u-u0)*(1-v+v0);
      const a01=(1-u+u0)*(v-v0), a11=(u-u0)*(v-v0);
      z[i]=z[i]*(1-t)+t*(a00*z[l]+a10*z[l+1]+a01*z[l+w]+a11*z[l+w+1]);
      frost[i]=frost[i]*(1-t)+t*(a00*frost[l]+a10*frost[l+1]+a01*frost[l+w]+a11*frost[l+w+1]);
    }
  }
  const data=new Uint8Array(N*4);
  for(let y=0;y<h;y++){
    const cosLat=Math.max(.12,Math.sin(Math.PI*(y+.5)/h));
    for(let x=0;x<w;x++){
      const i=y*w+x, l=x===0?i+w-1:i-1, r=x===w-1?i-w+1:i+1;
      const u=y<h-1?i+w:i, d=y>0?i-w:i;
      const sx = .5*k*(z[r]-z[l])/cosLat, sy=.5*k*(z[u]-z[d]);
      const cavity = clamp(k*(z[r]+z[l]+z[u]+z[d]-4*z[i])*.28);
      const inv = .5/Math.sqrt(1+sx*sx+sy*sy);
      data[i*4]   = Math.round(255*clamp(.5+z[i]*8));
      data[i*4+1] = Math.round(255*clamp(frost[i]-.26*cavity));
      data[i*4+2] = Math.round(255*(.5-sx*inv));
      data[i*4+3] = Math.round(255*(.5-sy*inv));
    }
  }
  return data;
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const bytes = generate();
  self.postMessage({ width: WIDTH, bytes }, [bytes.buffer]);
  self.close();
}
