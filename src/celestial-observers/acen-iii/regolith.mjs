// Terrain synthesis for the flight globe only. Artistic relief in units of R,
// not a measurement or a projection of Callisto onto this fictional moon.
import {BASIN_CENTER} from './basin.mjs';

export const HEIGHT_SPAN = .128;
export const CAP_EXTENT = .76;
const east = [BASIN_CENTER[2], 0, -BASIN_CENTER[0]];
const q = Math.hypot(...east);
export const EAST = Object.freeze(east.map(x=>x/q));
export const NORTH = Object.freeze([
  EAST[2]*BASIN_CENTER[1],
  EAST[0]*BASIN_CENTER[2]-EAST[2]*BASIN_CENTER[0],
  -EAST[0]*BASIN_CENTER[1]
]);
const clamp = x => Math.min(1,Math.max(0,x));
function smooth(lo,hi,x) {
  const t=clamp((x-lo)/(hi-lo));
  return t*t*(3-2*t);
}
export const packHeight = h => Math.round(clamp(.5+h/HEIGHT_SPAN)*255);

// Younger oblique doublet cuts across two old scarps. Its wing-shaped fresh
// blanket is tied to the same impact, not screen-space noise or an overlay.
function impact(out,u,v,radius,depth,twist,grain) {
  const r2=u*u+v*v;
  if (r2>=radius*radius*25) return;
  const r=Math.sqrt(r2)/radius;
  const a=Math.atan2(v,u)+twist;
  const fold=1+.043*Math.sin(a*5)+.021*Math.sin(a*11+.7)+.072*(grain-.5);
  const d=r*fold;
  const lip=(d-1)*6.8;
  const rim=Math.exp(-lip*lip);
  const floor=d<1 ? (1-d*d)**2 : 0;
  const peak=Math.exp(-24*d*d);
  const fall=1-smooth(1,1.75,d);
  const relief=.49*rim-floor+.43*peak;
  out.h += depth*relief*fall;
  if (r>1e-5 && fall>0) {
    const slope=depth*fall*fold*(-6.664*lip*rim+(d<1 ? 4*d*(1-d*d) : 0)-20.64*d*peak);
    const rate=slope/(radius*radius*r);
    out.du+=u*rate;
    out.dv+=v*rate;
  }
  const fan=.5+.5*Math.cos(2*a-.53);
  const length=1.9+fan*2.52+grain*.34;
  const fade=(1-smooth(1.01,length,d))*smooth(.83,1.21,d);
  const streak=.5+.5*Math.sin(19*a+3.7*Math.sin(a*5)+.52*d);
  const filament=.5+.5*Math.cos(41*a+.38*d+grain);
  out.fresh += .48*rim+.26*peak+fade*(.28+.73*fan)*(.15+.64*streak**5+.33*filament**6)*(.63+.59*grain);
}

export function overprint(u,v,grain) {
  // Keep the expensive angular field strictly within the high-res cap.
  if (u<-.21 || u>.55 || v<-.62 || v>.14) return null;
  const out={h:0,du:0,dv:0,fresh:0};
  impact(out,u-.165,v+.236,.072,.016,.57,grain);
  impact(out,u-.277,v+.166,.034,.008,.73,grain);
  return out;
}

// Preserve UVs and reference normals: the shader uses those reference normals
// as orthographic coordinates. Move actual mesh vertices, not just shading.
// Shader cap and grid positions interpolate the same packed relief bytes.
function height(tex,u,v,repeat) {
  const {w,h,color}=tex;
  const i=u*w-.5, j=Math.min(h-1,Math.max(0,v*h-.5));
  const a=Math.floor(i), b=Math.floor(j);
  const x0=repeat ? (a+w)%w : Math.max(0,Math.min(w-1,a));
  const x1=repeat ? (x0+1)%w : Math.min(x0+1,w-1);
  const y1=Math.min(b+1,h-1);
  const at=(y,x)=>color[4*(y*w+x)+3];
  const top=at(b,x0)+(at(b,x1)-at(b,x0))*(i-a);
  const low=at(y1,x0)+(at(y1,x1)-at(y1,x0))*(i-a);
  return ((top+(low-top)*(j-b))/255-.5)*HEIGHT_SPAN;
}

export function sculpt(geometry,map,basin) {
  const {position,normal}=geometry.attributes;
  for(let i=0;i<position.count;i++) {
    const x=normal.getX(i), y=normal.getY(i), z=normal.getZ(i);
    const sample=a=>x*a[0]+y*a[1]+z*a[2];
    const u=sample(EAST)/CAP_EXTENT, v=sample(NORTH)/CAP_EXTENT;
    const weight=sample(BASIN_CENTER)>.65 ? 1-smooth(.84,.97,Math.sqrt(u*u+v*v)) : 0;
    // Both copies of the seam/poles must share one sample and stay welded.
    const s=Math.abs(y)>.9999999 ? 0 : Math.atan2(z,-x)/(2*Math.PI);
    let h=height(map,s,Math.asin(Math.max(-1,Math.min(1,y)))/Math.PI+.5,true);
    if(weight>0) h+=weight*(height(basin,u*.5+.5,v*.5+.5,false)-h);
    const k=1+h;
    position.setXYZ(i,position.getX(i)*k,position.getY(i)*k,position.getZ(i)*k);
  }
  position.needsUpdate=true;
  geometry.computeBoundingSphere();
  return geometry;
}
