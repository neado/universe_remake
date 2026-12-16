import { clamp, light, surfacePoint } from './world.mjs';

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const rng = random(0x6c7aff);
const lattice = Float32Array.from({ length: 64 ** 3 }, rng);
const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));

function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const a = i & 63, b = (i + 1) & 63, c = (j & 63) << 6, d = ((j + 1) & 63) << 6;
  const e = (k & 63) << 12, f = ((k + 1) & 63) << 12;
  const u = ease(x - i), v = ease(y - j), w = ease(z - k);
  return lerp(
    lerp(lerp(lattice[e+c+a], lattice[e+c+b], u), lerp(lattice[e+d+a], lattice[e+d+b], u), v),
    lerp(lerp(lattice[f+c+a], lattice[f+c+b], u), lerp(lattice[f+d+a], lattice[f+d+b], u), v), w);
}

// Stable spherical crater centres, bucketed for fast evaluation near the surface.
const cells = new Map();
const key = (x, y, z) => x + 64 * y + 4096 * z;
function basin(x, y, z, radius) {
  const edge = 1.55 * radius, c = { x, y, z, radius };
  for (let i = Math.floor((x-edge)*10); i <= (x+edge)*10; i++)
    for (let j = Math.floor((y-edge)*10); j <= (y+edge)*10; j++)
      for (let k = Math.floor((z-edge)*10); k <= (z+edge)*10; k++) {
        const id = key(i, j, k);
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id).push(c);
      }
}
basin(...surfacePoint(0, 0, { lat: 12, lon: 35 }), .155);
for (let i = 0; i < 3600; i++) {
  const y = 2 * rng() - 1, angle = 2 * Math.PI * rng(), radial = Math.sqrt(1 - y*y);
  basin(Math.sin(angle)*radial, y, Math.cos(angle)*radial, .004 + rng() ** 7 * (i < 320 ? .102 : .028));
}

function terrain(x, y, z, dst, p) {
  const continent = noise(3*x+7, 3*y, 3*z);
  const drift = noise(7*x, 7*y, 7*z);
  const n = noise(14*x, 14*y+9, 14*z);
  const rough = noise(38*x, 38*y, 38*z);
  const granules = noise(92*x, 92*y, 92*z);
  const snow = noise(235*x, 235*y, 235*z);
  const dust = noise(525*x, 525*y, 525*z);
  const offset = (drift-.5)*.15 + (n-.5)*.055 + (rough-.5)*.018 + (granules-.5)*.006;
  // Two cross-cutting networks. The troughs and their rims share coordinates
  // with the enhanced overlay; rotating the camera never regenerates a map.
  // Broad tilted great/small-circle traces are broken up by finer ridging.
  const warp = offset*.41 + (granules-.5)*.003 + (snow-.5)*.0012;
  const arcs = Math.min(Math.abs(.36*x+.89*y-.23*z-.05+warp),
    Math.abs(.78*x-.48*y+.47*z-.18-warp),
    Math.abs(.51*x+.12*y-.85*z+.48+warp*.47),
    Math.abs(.03*x+.95*y+.31*z+.18+warp));
  const fault = Math.min(arcs*1.25, Math.abs(noise(x*3.2+offset,y*3.2+offset,z*3.2+4)-.47+warp*.57)*2.9);
  const filaments = Math.abs(noise(x*7+11,y*7+offset,z*7+offset) - .55);
  const line = 1-smooth(.002,.016,fault), fine = 1-smooth(.001,.009,filaments);
  const halo = (1-smooth(.013,.064,fault))*(.52+.72*drift);
  const rim = (1-smooth(.002,.014,Math.abs(fault-.022)));
  const cracks = Math.max(line,.45*fine);
  const polar = smooth(.69,.94, Math.abs(y)+(n-.5)*.09+(rough-.5)*.035);
  const chaos = smooth(.23,.7,continent*.56+drift*.44);
  const rock = (rough-.5)*.0038+(granules-.5)*.0019+(snow-.5)*.0009+(dust-.5)*.00042;
  let height = .004*continent+.005*drift+.002*n + rock*(.19+chaos)
    + (.00148*rim-.0025*line-.00078*fine)*(1-.68*polar);
  let tone = .72 + (continent-.5)*.36+(drift-.5)*.24+(n-.5)*.12+
    (rough-.5)*.12+(snow-.5)*.08+(dust-.5)*.055+.14*polar-.12*chaos
    + (.1*rim-.27*cracks-.14*halo)*(1-.65*polar);
  const near = cells.get(key(Math.floor(x*10),Math.floor(y*10),Math.floor(z*10)));
  if (near) for (const c of near) {
    const d2 = (x-c.x)**2+(y-c.y)**2+(z-c.z)**2;
    if (d2 > c.radius*c.radius*2.25) continue;
    const u = Math.sqrt(d2)/c.radius + (rough-.5)*.055 + (granules-.5)*.025;
    const wall = 1-smooth(.015,.26,Math.abs(u-.97));
    const bowl = 1-smooth(.48,1.02,u);
    const summit = (1-smooth(0,.21,u))*smooth(.036,.09,c.radius);
    height += c.radius*(.047*wall-.089*bowl+.039*summit);
    tone += .115*wall-.075*bowl+.07*summit;
  }
  dst[p] = height; dst[p+1] = tone; dst[p+2] = cracks; dst[p+3] = halo;
}

function sky(ctx, width, height) {
  const field = random(198617), r = Math.max(width,height);
  const glow = ctx.createRadialGradient(width*.34, height*.65, 0, width*.34,height*.65,r*.75);
  glow.addColorStop(0, '#112334'); glow.addColorStop(.52,'#08121e'); glow.addColorStop(1,'#02060d');
  ctx.fillStyle = glow; ctx.fillRect(0,0,width,height);
  for (let i=0; i < width*height/1050; i++) {
    const x=field()*width, y=field()*height, t=field();
    ctx.fillStyle = 'rgba(197,221,254,' + (.1+.84*t*t) + ')';
    ctx.beginPath();ctx.arc(x,y,.3+.84*t**5,0,Math.PI*2);ctx.fill();
    if (t>.99) {
      ctx.fillStyle='rgba(181,225,255,.24)';
      ctx.fillRect(x-.5,y-4,1,8);ctx.fillRect(x-4,y-.5,8,1);
    }
  }
}

function giant(data, width, height, cx, cy, r) {
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const a=(x-cx)/r, b=(cy-y)/r, z2=1-a*a-b*b;
    if (z2 < -.042) continue;
    const pos=4*(x+width*y);
    if (z2<0) {
      const air= Math.exp(z2*121);
      data[pos]+=44*air; data[pos+1]+=104*air; data[pos+2]+=163*air; continue;
    }
    const z=Math.sqrt(z2), lat=.94*b-.30*a+.11*z;
    const curl=noise(a*6,lat*10,z*6)*.053+noise(a*12,lat*31,z*7)*.021;
    const l=lat+curl+noise(a*33,lat*62,z*28)*.007;
    const swirls=noise(a*4,l*60,z*3);
    const wisp=smooth(.52,.92,noise(a*9,l*96,z*6)) * smooth(.38,.64,swirls);
    const bands=.4*noise(0,l*13,3)+.32*noise(a*2,l*27,z)+.18*swirls+.10*noise(a*7,l*157,z*6);
    const lightness=clamp(.11+.81*z+.29*a+.39*b,.09,1);
    const air=(1-z)**3;
    data[pos]=(16+48*bands+79*wisp)*lightness+95*air;
    data[pos+1]=(37+97*bands+91*wisp)*lightness+115*air;
    data[pos+2]=(83+128*bands+75*wisp)*lightness+138*air;
  }
}

// CPU rasterizer: one height/albedo pass, then finite-difference relief.
// This runs on view changes, not on the host's animation loop.
export function render(canvas, view, preview=false) {
  const scale = Math.min(preview ? .4 : 1.5, (preview ? 360 : 1390)/Math.max(1,canvas.clientWidth));
  const w = Math.max(1,Math.round(canvas.clientWidth*scale));
  const h = Math.max(1,Math.round(canvas.clientHeight*scale));
  canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext('2d',{ alpha:false, willReadFrequently:true });
  sky(ctx,w,h);
  const image=ctx.getImageData(0,0,w,h), data=image.data;
  const unit=Math.min(w,h), cx=view.x*w, cy=view.y*h, r=view.radius*unit;
  if(view.host) giant(data,w,h,view.host[0]*w,view.host[1]*h,view.host[2]*unit);
  const mat=new Float32Array(w*h*4);
  const left=Math.max(0,Math.floor(cx-r)), right=Math.min(w,Math.ceil(cx+r));
  const top=Math.max(0,Math.floor(cy-r)), bottom=Math.min(h,Math.ceil(cy+r));
  for (let y=top; y<bottom; y++) for(let x=left; x<right; x++) {
    const point=surfacePoint((x+.5-cx)/r,(cy-y-.5)/r,view);
    if(point) terrain(point[0],point[1],point[2],mat,4*(x+y*w));
  }
  const [lx,ly,lz]=light(view);
  for (let y=top; y<bottom; y++) for(let x=left; x<right; x++) {
    const p=4*(x+y*w), tone=mat[p+1];
    if(!tone) continue;
    const a=(x+.5-cx)/r, b=(cy-y-.5)/r, z=Math.sqrt(Math.max(0,1-a*a-b*b));
    const dx=x>0 && x<w-1 && mat[p-3] && mat[p+5] ? (mat[p+4]-mat[p-4])*r*.5 : 0;
    const dy=y>0 && y<h-1 && mat[p-4*w+1] && mat[p+4*w+1] ? (mat[p-4*w]-mat[p+4*w])*r*.5 : 0;
    // Project a screen-space height differential onto the spherical tangent plane.
    const projection=a*dx+b*dy;
    const nx=a*(1+projection)-dx, ny=b*(1+projection)-dy, nz=z*(1+projection);
    const sun=a*lx+b*ly+z*lz;
    const lambert=Math.max(0,(nx*lx+ny*ly+nz*lz)/Math.sqrt(nx*nx+ny*ny+nz*nz));
    const keyLight=Math.pow(lambert,.63)*smooth(-.15,.055,sun);
    const fill=.045+.07*z+.055*(1-z)**3;
    const grain=mat[p+2], band=mat[p+3];
    const glow=Math.pow(1-z,5)*smooth(-.25,.38,sun);
    const contrast=clamp((tone-.39)*1.39,0,1);
    const intensity=(keyLight*.99+fill)*tone;
    let red=(188+95*contrast-76*band)*intensity+20*glow;
    let green=(223+69*contrast-21*band)*intensity+38*glow;
    let blue=(264+41*contrast-11*band)*intensity+59*glow;
    if(view.fractures) {
      const m=clamp(grain*1.1+band*.31,0,1);
      red=lerp(red*.52,255,m); green=lerp(green*.75,164,m); blue=lerp(blue*.81,65,m);
    }
    const blend=clamp((1-a*a-b*b)*r*.55,0,1);
    data[p]=lerp(data[p],red,blend);data[p+1]=lerp(data[p+1],green,blend);
    data[p+2]=lerp(data[p+2],blue,blend);
  }
  ctx.putImageData(image,0,0);
}
