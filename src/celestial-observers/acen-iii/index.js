import {HEIGHT_SPAN, EAST, NORTH, CAP_EXTENT, overprint, packHeight, sculpt} from './regolith.mjs';
import { BASIN_CENTER, sampleBasin } from './basin.mjs';
/**
 * Toliman III / acen-iii. Fictional cold cratered outer moon.
 * Deterministic component plates; no ephemerides, assets, or runtime imports.
 */
export const ACEN_III = Object.freeze({
  id: 'acen-iii', route: 'atlas-orbit:acen-iii', parentId: 'alpha-cen-ab',
  name: 'Toliman III', shortName: 'Toliman III', provenance: 'FICTION',
  scale: 'schematic', supportsSurfaceLanding: false,
  model: 'Callisto-inspired airless impact terrain',
  surfaceEvidence: 'procedural; no observed surface, size, atmosphere or orbit',
});

const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const hypot3 = (x,y,z) => Math.hypot(x,y,z) || 1;
const unit = (x,y,z) => { const f = hypot3(x,y,z); return [x/f,y/f,z/f]; };
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const rad = a => a * Math.PI / 180;
const rnd = seed => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const smooth = (a,b,x) => { const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
function preset(id, heading, note, lon, lat, roll, lightA, lightB, radius, center, parent, mode) {
  return Object.freeze({id, heading, note, lon, lat, roll, lightA:Object.freeze(lightA), lightB:Object.freeze(lightB),
    radius, center:Object.freeze(center), parent:parent ? Object.freeze(parent):null, mode});
}
export const ACEN_III_VIEWS = Object.freeze([
  preset('approach','Outsystem approach','Outer moon against the banded host. Relative sizes are staged for readability.',12,9,-12,[-.82,-.55,.46],[.73,.24,.38],.257,[.57,.52],[.78,.47,.54],'survey'),
  preset('basin','Ring-basin survey','An old impact basin preserves broken scarps around a broad, brighter floor.',22,1,-8,[-.64,-.53,.50],[.77,.10,.45],.444,[.65,.54],null,'survey'),
  preset('terminator','Grazing-light transect','Low-incidence illumination resolves nested rims and ejecta variations.',53,14,16,[-.92,-.37,.27],[.74,-.03,.26],.472,[.65,.55],null,'survey'),
  preset('antipodes','Antipodal pass','The reverse hemisphere separates overlapping old craters from sharp young rims.',194,-14,-19,[.7,-.55,.57],[-.62,.58,.2],.348,[.59,.52],null,'survey'),
  preset('companion-light','Companion-lit limb','Warm grazing light and cooler fill are illustrative, not a predicted ephemeris.',-39,18,15,[-.95,-.19,-.59],[.84,-.15,.52],.355,[.58,.52],null,'survey'),
  preset('relief','Impact-rim relief','False-colour relief isolates the procedural rim geometry; this is not a sensor map.',37,-12,18,[-.63,-.64,.72],[.83,.1,.43],.361,[.58,.52],null,'relief'),
  preset('polar','South-polar survey','A tilted view resolves pits close to the pole without adding an atmosphere or ice cap.',93,-67,-27,[-.46,-.73,.68],[.79,.24,.22],.365,[.58,.52],null,'survey'),
  preset('recession','Outbound conjunction','The banded primary drops behind the moon on a schematic outbound viewpoint.',-133,8,29,[.84,-.43,.44],[-.7,.13,.28],.255,[.63,.51],[.64,.53,.405],'survey'),
]);

// Vector centres avoid a longitude seam. Radius is chord length on a unit sphere.
const feature = (lon,lat,size,depth,bright,ring=1) => {
  const p=rad(lon), q=rad(lat);
  return Object.freeze([Math.sin(p)*Math.cos(q), Math.sin(q), Math.cos(p)*Math.cos(q), size, depth, bright, ring]);
};
const rng = rnd(0x6ac31d1);
const craters = [
  feature(18,6,.19,.021,.20,1), feature(52,-30,.19,.052,.26), feature(-14,29,.155,.068,.43),
  feature(195,-17,.31,.066,.23,2), feature(158,24,.174,.065,.42), feature(122,-58,.29,.047,.28,2),
  feature(-73,19,.23,.054,.32,2), feature(-145,-32,.17,.049,.48), feature(58,55,.21,.055,.28),
];
for(let i=0;i<72;i++){
  const lon=rng()*360, lat=Math.asin(2*rng()-1)*180/Math.PI;
  craters.push(feature(lon,lat,.024+Math.pow(rng(),1.7)*.153,.021+rng()*.05,.13+rng()*.35));
}
// Smaller, older impacts overlap the major basins. Same seeded catalogue in
// both the scene mesh and the observer; not a digitized map of Callisto.
for(let i=0;i<136;i++){
  const lon=rng()*360,lat=Math.asin(2*rng()-1)*180/Math.PI;
  craters.push(feature(lon,lat,.009+Math.pow(rng(),2)*.044,.002+rng()*.008,.035+rng()*.145));
}
export const ACEN_III_FEATURE_COUNT = craters.length;

// A crater that passes the original chord check must lie inside this conservative
// axis-aligned extent. Grid buckets retain catalog order and don't approximate shading.
const GRID = 8;
const CHORD_LIMIT_SQ = 2.82;
const GRID_EPSILON = 1e-9;
const cell = v => clamp(Math.floor((v+1)*(GRID/2)),0,GRID-1);
const bucket = (x,y,z) => ((x*GRID+y)*GRID+z);
const craterGrid = Array.from({length:GRID**3},()=>[]);
for(const f of craters){
  const [cx,cy,cz,size]=f;
  const extent=1.14*Math.sqrt(CHORD_LIMIT_SQ)*size+GRID_EPSILON;
  for(let x=cell(cx-extent);x<=cell(cx+extent);x++)
    for(let y=cell(cy-extent);y<=cell(cy+extent);y++)
      for(let z=cell(cz-extent);z<=cell(cz+extent);z++)
        craterGrid[bucket(x,y,z)].push(f);
}

function lattice(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
 let u=x-i,v=y-j,w=z-k;u*=u*(3-2*u);v*=v*(3-2*v);w*=w*(3-2*w);
 const h=(a,b,c)=>{
   let n=Math.imul(a,374761393)^Math.imul(b,668265263)^Math.imul(c,1446648777);
   n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
 };
 const lerp=(a,b,q)=>a+(b-a)*q;
 const v0=lerp(lerp(h(i,j,k),h(i+1,j,k),u),lerp(h(i,j+1,k),h(i+1,j+1,k),u),v);
 const v1=lerp(lerp(h(i,j,k+1),h(i+1,j,k+1),u),lerp(h(i,j+1,k+1),h(i+1,j+1,k+1),u),v);
 return lerp(v0,v1,w);
}

function field(x,y,z, gradient) {
  const f1=Math.sin(7.1*x+8.7*y+5.4*z),f2=Math.sin(-13.2*x+9.5*y+11.7*z);
  const f3=Math.sin(23.6*x-11.8*y+15.1*z),f4=Math.sin(40.4*x+23.4*y-36.7*z);
  const weather=lattice(x*6.2+21,y*6.2-5,z*6.2+9), rubble=lattice(x*38.2-4,y*38.2+11,z*38.2-3);
  const fine=lattice(x*125.1+69,y*125.1-34,z*125.1+4);
  const disruption=lattice(x*91.7-8,y*91.7+1,z*91.7+23);
  let h=.008*f1+.0038*f2+.0018*f3+.00055*f4+.0016*(rubble-.5);
  let dx=0,dy=0,dz=0;
  if(gradient){
    const a=Math.cos(7.1*x+8.7*y+5.4*z)*.008,b=Math.cos(-13.2*x+9.5*y+11.7*z)*.0038;
    const c=Math.cos(23.6*x-11.8*y+15.1*z)*.0018,d=Math.cos(40.4*x+23.4*y-36.7*z)*.00055;
    dx=7.1*a-13.2*b+23.6*c+40.4*d;dy=8.7*a+9.5*b-11.8*c+23.4*d;dz=5.4*a+11.7*b+15.1*c-36.7*d;
  }
  const antique=sampleBasin(x,y,z,weather,disruption,gradient);
  let alb=.345+.091*(weather-.5)+.065*(rubble-.5)+.073*(fine-.5)+.018*f1;
  if(antique){h+=antique.h;dx+=antique.dx;dy+=antique.dy;dz+=antique.dz;alb+=antique.albedo;}
  let scars=0;
  const nearby=craterGrid[bucket(cell(x),cell(y),cell(z))];
  for(const [cx,cy,cz,size,depth0,bright,rings] of nearby){
    const depth=depth0*(antique?.untouched??1)*.55;
    const warp=.92+.125*disruption+.050*Math.sin(59*x-39*y+71*z+7*cx-3*cz);
    const q=2*(1-(x*cx+y*cy+z*cz))/(size*size*warp*warp);
    if(q>CHORD_LIMIT_SQ)continue;
    const r=Math.sqrt(Math.max(0,q));
    const rough=.50+.47*disruption;
    const bowl=r<1 ? (1-r*r)**2 : 0;
    const slope=6.8+4*rubble,p=(r-1)*slope,rim=Math.exp(-p*p);
    let rise=depth*(.30*rough*rim-bowl),dr=depth*(-.60*rough*slope*p*rim+(r<1?4*r*(1-r*r):0));
    if(rings>1){
      const p2=(r-1.26)*(6.5+2*rubble),e2=Math.exp(-p2*p2),p3=(r-1.49)*8.2,e3=rings>2?Math.exp(-p3*p3):0;
      rise+=rough*depth*(.14*e2+.10*e3);
      dr-=rough*depth*(.28*(6.5+2*rubble)*p2*e2+.20*8.2*p3*e3);
    }
    h+=rise;
    if(gradient && r>1e-5){const d=-dr/(r*size*size*warp*warp);dx+=d*cx;dy+=d*cy;dz+=d*cz;}
    const striae=.5+.5*Math.sin(83*x+104*y-91*z+14*cx+3*cy);
    const ejecta=Math.exp(-(((r-1.19)*(2.9+rubble))**2))*(.15+.34*rubble+.4*disruption*striae);
    const lift=bright*(.15*rough*rim-.10*bowl+.26*ejecta);
    alb+=lift;
    scars+=Math.max(0,lift);
  }
  return {h,alb:clamp(alb,.19,.70),dx,dy,dz,weather,grain:fine,scars:clamp(scars+(antique?.scarp??0)*.19,0,.4)};
}
function normalFor(x,y,z,f){
 const radial=x*f.dx+y*f.dy+z*f.dz;
 return unit(x-(f.dx-x*radial)*.60,y-(f.dy-y*radial)*.60,z-(f.dz-z*radial)*.60);
}
function mineral(f){
 const base=.085+(f.alb-.19)*.58+f.scars*.13;
 const tint=.050*(f.weather-.5);
 return [base*(1.075+tint),base*(.994-.27*tint),base*(.890-.63*tint)];
}
function matte(A,V){
 const a=Math.max(0,A),v=Math.max(0,V);
 // Powdery particulate diffuse scattering; no specular lobe or Fresnel rim.
 return a>0 ? .63*a+.43*a/(a+.75*v+.14) : 0;
}

export function sampleAcenIII(lon, lat) {
  if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>90) throw new RangeError('Invalid surface coordinate');
  const p=rad(lon),q=rad(lat);
  const {h,alb} = field(Math.sin(p)*Math.cos(q),Math.sin(q),Math.cos(p)*Math.cos(q),false);
  return Object.freeze({relief:h,albedo:alb});
}

export function resolveAcenIIIView(id='approach'){
  const view=ACEN_III_VIEWS.find(v=>v.id===id);
  if(!view) throw new RangeError('Unknown Toliman III view: '+id);
  return view;
}

function axes(v){
  const l=rad(v.lon),p=rad(v.lat),r=rad(v.roll), c=Math.cos(r),s=Math.sin(r);
  const u=[Math.cos(l),0,-Math.sin(l)], t=[-Math.sin(l)*Math.sin(p),Math.cos(p),-Math.cos(l)*Math.sin(p)];
  const z=[Math.sin(l)*Math.cos(p),Math.sin(p),Math.cos(l)*Math.cos(p)];
  return [u.map((x,i)=>x*c+t[i]*s),t.map((x,i)=>x*s-t[i]*c),z];
}

function makeScratchCanvas(owner,w,h){
  const scratch=owner.ownerDocument?.createElement('canvas') ??
    (typeof OffscreenCanvas!=='undefined' ? new OffscreenCanvas(w,h) : null);
  if(!scratch) throw new TypeError('Canvas factory unavailable');
  scratch.width=w;scratch.height=h;
  return scratch;
}

function body(c,w,h,v,giant){
  const a=giant?v.parent:[...v.center,v.radius];
  const cx=a[0]*w,cy=a[1]*h,R=a[2]*h;
  const left=Math.max(0,Math.floor(cx-R-1)),top=Math.max(0,Math.floor(cy-R-1));
  const sw=Math.min(w,Math.ceil(cx+R+1))-left, sh=Math.min(h,Math.ceil(cy+R+1))-top;
  if(sw<=0||sh<=0) return;
  const im=c.createImageData(sw,sh), dst=im.data;
  const [rx,ry,rz]=axes(v);
  const light0=unit(...v.lightA),light1=unit(...v.lightB);
  const rotate = ([X,Y,Z]) => unit(rx[0]*X+ry[0]*Y+rz[0]*Z,rx[1]*X+ry[1]*Y+rz[1]*Z,rx[2]*X+ry[2]*Y+rz[2]*Z);
  const sunA=rotate(light0),sunB=rotate(light1);
  const gamma=n=>255*(n<=.0031308 ? 12.92*clamp(n) : 1.055*Math.pow(clamp(n),1/2.4)-.055);
  for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
    const X=(left+i+.5-cx)/R,Y=(top+j+.5-cy)/R, d=X*X+Y*Y;
    const cover=clamp((1-Math.sqrt(d))*R+.52);
    if(cover===0)continue;
    const Z=Math.sqrt(Math.max(0,1-d));
    let rgb;
    if(giant){
      const k=Y*.92-X*.38, theta=TAU*k;
      const turbulence=.19*(lattice(X*11,Y*9,Z*6)-.5)+.13*Math.sin(17*X+31*k)+.06*Math.sin(26*Z-16*k+10*X);
      const bands=.47+.16*Math.sin(4.9*theta+turbulence)+.094*Math.sin(12.3*theta+4*turbulence)
        +.082*Math.cos(2.3*theta)+.039*Math.cos(31*theta+24*turbulence);
      const light=.027+.61*Math.pow(Math.max(0,-X*.59-Y*.31+Z*.745),.86);
      const aerosol=.0035*(1-Z)**2;
      rgb=[(bands*.73+.036)*light+aerosol, (bands*.55+.025)*light+aerosol*.64, (bands*.42+.035)*light+aerosol*.67];
    }else{
      const [x,y,z]=rotate([X,Y,Z]), f=field(x,y,z,true);
      const n=normalFor(x,y,z,f), mu=Math.max(0,dot(n,rz));
      const A=matte(dot(n,sunA),mu)*smooth(-.045,.125,x*sunA[0]+y*sunA[1]+z*sunA[2]);
      const B=matte(dot(n,sunB),mu)*smooth(-.035,.13,x*sunB[0]+y*sunB[1]+z*sunB[2]);
      const occlusion=clamp(.95+Math.min(0,f.h)*4.7,.48,.97);
      if(v.mode==='relief'){
        const p=clamp(.47+f.h*10.7),l=(.20+.64*A)*occlusion;
        rgb=[(.079+.46*p**1.5)*l, (.15+.46*p)*l, (.22+.25*(1-Math.abs(2*p-1)))*l];
      }else{
        const m=mineral(f),fill=v.id==='companion-light'?.13:.048;
        const a=.013+.92*A,b=fill*B;
        rgb=[m[0]*occlusion*(a+b*.75),m[1]*occlusion*(a+b*.94),m[2]*occlusion*(a+b*1.16)];
      }
    }
    const k=(j*sw+i)*4;
    dst[k]=gamma(rgb[0]);dst[k+1]=gamma(rgb[1]);dst[k+2]=gamma(rgb[2]);dst[k+3]=Math.round(255*cover);
  }
  // putImageData does not composite; stage in a transient canvas so edge alpha preserves stars.
  const scratch=makeScratchCanvas(c.canvas,sw,sh);
  scratch.getContext('2d').putImageData(im,0,0);
  c.drawImage(scratch,left,top);
}

function backdrop(c,w,h){
  const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#04070c'); bg.addColorStop(.67,'#070d15');bg.addColorStop(1,'#090d11');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  const wash=c.createRadialGradient(w*.73,h*.35,1,w*.73,h*.35,h*.84);
  wash.addColorStop(0,'rgba(27,39,49,.21)');wash.addColorStop(.55,'rgba(22,38,49,.12)');wash.addColorStop(1,'rgba(4,7,12,0)');
  c.fillStyle=wash;c.fillRect(0,0,w,h);
  const stars=rnd(0xa3819), palette=['186,215,232','247,226,193','175,219,229','225,232,243'];
  for(let i=0;i<390;i++){
    const x=stars()*w,y=stars()*h,p=stars(),s=(.38+Math.pow(p,9)*1.22)*h/650;
    c.fillStyle='rgba('+palette[i%4]+','+(.07+.48*p*p)+')';c.fillRect(x,y,s,s);
  }
  c.strokeStyle='rgba(115,164,176,.10)'; c.lineWidth=1;
  for(let i=1;i<9;i++){
    const x=w*i/9;c.beginPath();c.moveTo(x,h*.13);c.lineTo(x,h*.86);c.stroke();
  }
}

function annotations(c,w,h,v){
  const margin=Math.max(21,.055*w), yTop=h*.112, title=Math.min(.074*h,w*.077);
  const small=Math.max(10,Math.min(h*.019,w*.022)), mon = px => px+'px ui-monospace, monospace';
  const ink='#e8eeec',gold='#e2b387',cyan='#a8c8ce',dim='#9cb0b4';
  const sans='system-ui, "DejaVu Sans", sans-serif', bodyPx=Math.max(9,h*.021);
  const compact=w/h<1.31;
  c.textBaseline='alphabetic';
  if(!compact){
    // Keep HUD legible over the giant and absent from the intended disc centre.
    const veil=c.createLinearGradient(0,0,w*.44,0);
    veil.addColorStop(0,'rgba(3,7,15,.96)');veil.addColorStop(.63,'rgba(3,7,15,.70)');veil.addColorStop(1,'rgba(3,7,15,0)');
    c.fillStyle=veil;c.fillRect(0,0,w*.44,h);
  }
  c.strokeStyle='rgba(151,199,207,.44)';c.lineWidth=1;
  const end=w-margin; const cut=42*h/650;
  for(const x of [margin,end])for(const y of [h*.063,h*.906]){
    const sx=x===margin?1:-1,sy=y<h*.5?1:-1;
    c.beginPath();c.moveTo(x+sx*cut,y);c.lineTo(x,y);c.lineTo(x,y+sy*cut*.52);c.stroke();
  }
  c.fillStyle=cyan;c.font=mon(small);c.fillText('ATLAS  /  ALPHA CENTAURI',margin,yTop+5);
  c.fillStyle=gold;c.font=mon(small);c.fillText('FICTION  ·  SYNTHETIC TERRAIN',margin,yTop+small*2.15);
  c.fillStyle=ink;c.font='500 '+title+'px '+sans;c.fillText('Toliman III',margin,compact?h*.258:h*.33);
  const yy=compact?h*.301:h*.385; c.fillStyle=gold;c.font='500 '+Math.min(h*.031,w*.043)+'px '+sans;
  c.fillText(v.heading,margin,yy);
  const left=compact?margin:end;const dy=compact?h*.80:h*.853;
  c.fillStyle=dim;c.font=mon(small);
  if(!compact) {
    c.textAlign='right';c.fillText('ACEN-III   /   '+String(ACEN_III_VIEWS.indexOf(v)+1).padStart(2,'0'),left,dy);c.textAlign='left';
  }
  c.fillStyle=ink; c.font='500 '+bodyPx+'px '+sans;
  if(!compact){
    let line='', y=yy+h*.055;
    for(const word of v.note.split(' ')){
      const n=line?line+' '+word:word;
      if(line && c.measureText(n).width>w*.224){c.fillText(line,margin,y);y+=Math.max(h*.032,bodyPx*1.26);line=word;} else line=n;
    }
    if(line)c.fillText(line,margin,y);
    const metadataY=Math.max(h*.616,y+bodyPx*2.0);
    c.fillStyle=cyan;c.font=mon(small);c.fillText('PARENT  /  α CEN COMPANION',margin,metadataY);
    c.fillStyle=dim;c.fillText(v.mode==='relief'?'MODE  /  MODEL RELIEF':'MODE  /  DUAL-KEY MODEL',margin,metadataY+Math.max(small*1.2,h*.032));
  }else{c.fillText(v.note,margin,dy,Math.max(1,w-2*margin));}
  c.fillStyle=dim;c.font=mon(small);c.fillText('SCHEMATIC SCALE  /  NOT OBSERVATIONAL DATA',margin,h*.954,Math.max(1,w-2*margin));
}

/** Render the in-game candidate observation component into a caller-owned canvas. */
export function renderAcenIII(ctx, { view='approach' }={}){
  if(!ctx?.canvas||typeof ctx.createImageData!=='function') throw new TypeError('Expected a CanvasRenderingContext2D');
  const {width:w,height:h}=ctx.canvas;
  if(w<150||h<150) throw new RangeError('Toliman III canvas is too small');
  const state=resolveAcenIIIView(view);
  ctx.save();
  try{
    ctx.setTransform(1,0,0,1,0,0);
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    backdrop(ctx,w,h);
    if(state.parent)body(ctx,w,h,state,true);
    // Portrait uses a smaller lower-center subject; draw annotations after geometry.
    const portrait=w/h<1.31 ? {...state,center:[.57,.55],radius:Math.min(state.radius,w*.45/h)} : state;
    body(ctx,w,h,portrait,false);
    annotations(ctx,w,h,state);
    return state;
  } finally {ctx.restore();}
}

/**
 * Optional host-owned observer lifecycle. Render a cached opaque plate when only
 * the destination changed; keep exactly one (view,width,height,surface owner).
 * Dispose the cached pixels on exit and call render again on a later entry.
 */
export function createAcenIIIObserver(){
  let last=null;
  return Object.freeze({
    render(ctx,{view='approach'}={}){
      if(!ctx?.canvas||typeof ctx.createImageData!=='function') throw new TypeError('Expected a CanvasRenderingContext2D');
      const {width,height,ownerDocument}=ctx.canvas;
      if(width<150||height<150) throw new RangeError('Toliman III canvas is too small');
      const state=resolveAcenIIIView(view);
      const owner=ownerDocument??null;
      if(!last||last.width!==width||last.height!==height||last.state!==state||last.owner!==owner){
        const canvas=makeScratchCanvas(ctx.canvas,width,height);
        renderAcenIII(canvas.getContext('2d'),{view:state.id});
        last={state,width,height,owner,canvas};
      }
      ctx.save();
      try{
        ctx.setTransform(1,0,0,1,0,0);
        ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
        ctx.drawImage(last.canvas,0,0);
      } finally {ctx.restore();}
      return state;
    },
    dispose(){last=null;},
  });
}

/** Same CPU terrain as the observer, exported only for this real orbit sphere. */
let orbitBake;
// This unit template stays CPU-only. Cloning the baked vertex/index buffers
// avoids rebuilding the entire UV grid or re-sampling the height field on G.
// A live stage never receives the template, and owns all its GPU resources.
let crustTemplate;
function crust(THREE,radius,map,basin){
 const unit=crustTemplate??=sculpt(new THREE.SphereGeometry(1,176,124),map,basin);
 const geometry=unit.clone();
 const xyz=geometry.attributes.position.array;
 for(let i=0;i<xyz.length;i++) xyz[i]*=radius;
 geometry.parameters.radius=radius;
 geometry.boundingSphere.center.multiplyScalar(radius);
 geometry.boundingSphere.radius*=radius;
 return geometry;
}
const BASIN_EAST=EAST, BASIN_NORTH=NORTH, BASIN_TEXTURE_EXTENT=CAP_EXTENT;
function bakeLayer(w,h,patch){
 const color=new Uint8Array(w*h*4),normals=new Uint8Array(w*h*4);
 for(let j=0;j<h;j++){
  const theta=Math.PI*(1-(j+.5)/h),sy=Math.cos(theta),rho=Math.sin(theta);
  for(let i=0;i<w;i++){
   let x,y,z;
   if (patch){
    const u=(2*(i+.5)/w-1)*BASIN_TEXTURE_EXTENT,v=(2*(j+.5)/h-1)*BASIN_TEXTURE_EXTENT;
    const rr=u*u+v*v;
    if(rr>.95)continue; // outside the blended visible cap
    const k=Math.sqrt(1-rr);
    x=BASIN_CENTER[0]*k+BASIN_EAST[0]*u+BASIN_NORTH[0]*v;
    y=BASIN_CENTER[1]*k+BASIN_NORTH[1]*v;
    z=BASIN_CENTER[2]*k+BASIN_EAST[2]*u+BASIN_NORTH[2]*v;
   }else{
    const angle=TAU*(i+.5)/w;x=-Math.cos(angle)*rho;y=sy;z=Math.sin(angle)*rho;
   }
   const f=field(x,y,z,true);
   let fresh=0;
   if(x*BASIN_CENTER[0]+y*BASIN_CENTER[1]+z*BASIN_CENTER[2]>.67){
    const cut=overprint(x*EAST[0]+z*EAST[2],x*NORTH[0]+y*NORTH[1]+z*NORTH[2],f.grain);
    if(cut){
     f.h+=cut.h;
     f.dx+=cut.du*EAST[0]+cut.dv*NORTH[0];
     f.dy+=cut.dv*NORTH[1];
     f.dz+=cut.du*EAST[2]+cut.dv*NORTH[2];
     fresh=clamp(cut.fresh);
    }
   }
   const n=normalFor(x,y,z,f),c=mineral(f), occ=clamp(.965+Math.min(0,f.h)*5.7,.64,.98);
   const k=(j*w+i)*4;
   for(let k2=0;k2<3;k2++){
    color[k+k2]=Math.round(clamp(c[k2]*occ)*255);
    normals[k+k2]=Math.round((.5+.5*n[k2])*255);
   }
   // Linear data, not opacity. No new GPU maps or per-view bake.
   color[k+3]=packHeight(f.h);
   normals[k+3]=Math.round(fresh*255);
  }
 }
 return {w,h,color,normals};
}
function bakeOrbitTextures(){
 return {map:bakeLayer(768,384,false), basin:bakeLayer(448,448,true)};
}
export function createAcenIIIRockGlobe(THREE,radius){
 if(!Number.isFinite(radius)||radius<=0)throw new RangeError('Toliman III radius');
 const {map,basin}=orbitBake??=bakeOrbitTextures();
 const texture=({w,h},data,wrapS)=>{
  const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);
  t.wrapS=wrapS;t.wrapT=THREE.ClampToEdgeWrapping;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;return t;
 };
 const albedo=texture(map,map.color,THREE.RepeatWrapping),bump=texture(map,map.normals,THREE.RepeatWrapping);
 const capAlbedo=texture(basin,basin.color,THREE.ClampToEdgeWrapping),capBump=texture(basin,basin.normals,THREE.ClampToEdgeWrapping);
 const material=new THREE.ShaderMaterial({
  uniforms:{uTolimanBand:{value:0},uRockColor:{value:albedo},uRockNormal:{value:bump},uBasinColor:{value:capAlbedo},uBasinNormal:{value:capBump},uLight:{value:new THREE.Vector3(-.65,.55,.52).normalize()}},
  vertexShader:`
    varying vec2 vRockUV;
    varying vec3 vRockPos, vRockA, vRockB, vRockC, vRockSurface, vRockLocal;
    void main(){
      vRockUV=uv;vRockLocal=normal;
      mat3 m=mat3(modelMatrix);
      vRockA=normalize(m[0]);vRockB=normalize(m[1]);vRockC=normalize(m[2]);
      vRockPos=(modelMatrix*vec4(position,1.)).xyz;
      vRockSurface=normalize(m*normal);
      gl_Position=projectionMatrix*viewMatrix*vec4(vRockPos,1.);
    }`,
  fragmentShader:`
    uniform sampler2D uRockColor,uRockNormal,uBasinColor,uBasinNormal;
    uniform vec3 uLight;
    uniform float uTolimanBand;
    const float heightSpan=${HEIGHT_SPAN};
    const vec3 east=vec3(.9510565,0.,-.309017);
    const vec3 north=vec3(-.0323011,.9945219,-.0994125);
    vec2 capPlane(vec3 p){return vec2(dot(p,east),dot(p,north))/.76;}
    // Four short samples along the projected light ray. The 0.5*d*d term
    // drops the local horizon as the airless globe curves out of the plane.
    float horizon(vec2 uv, vec2 along, float incidence, float z0) {
      float block=0.;
      float d=.009;
      for(int i=0;i<4;i++) {
        float h=texture2D(uBasinColor,uv+d*along).a*heightSpan;
        float rise=h-z0-d*(incidence+.50*d);
        block=max(block,smoothstep(.0007,.0019+.055*d,rise));
        d*=2.05;
      }
      return 1.-.78*block;
    }
    varying vec2 vRockUV;
    varying vec3 vRockPos, vRockA, vRockB, vRockC, vRockSurface, vRockLocal;
    float ashHash(vec3 a){
      a=fract(a*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
    }
    float ashNoise(vec3 q){
      vec3 b=floor(q),u=fract(q);u=u*u*(3.-2.*u);
      float lo=mix(mix(ashHash(b),ashHash(b+vec3(1,0,0)),u.x),mix(ashHash(b+vec3(0,1,0)),ashHash(b+vec3(1,1,0)),u.x),u.y);
      float hi=mix(mix(ashHash(b+vec3(0,0,1)),ashHash(b+vec3(1,0,1)),u.x),mix(ashHash(b+vec3(0,1,1)),ashHash(b+vec3(1)),u.x),u.y);
      return mix(lo,hi,u.z);
    }
    float octave(vec3 p,float scale,vec3 shift,float footprint){
      return (ashNoise(p*scale+shift)-.5)*(1.-smoothstep(.25,1.14,footprint*scale));
    }
    void main(){
      vec3 local=normalize(vRockLocal);
      float px=max(length(dFdx(local)),length(dFdy(local)));
      float broad=octave(local,31.,vec3(8,3,7),px);
      float debris=octave(local,117.,vec3(13,31,2),px);
      float dust=octave(local,343.,vec3(14,66,8),px);
      vec2 cap=capPlane(local);
      float amount=(1.-smoothstep(.84,.97,length(cap)))*step(.65,dot(local,vec3(.3073242,.1045285,.9458465)));
      vec2 capUV=cap*.5+.5;
      vec4 raw=mix(texture2D(uRockColor,vRockUV),texture2D(uBasinColor,capUV),amount);
      vec4 detail=mix(texture2D(uRockNormal,vRockUV),texture2D(uBasinNormal,capUV),amount);
      vec3 c=raw.rgb,nMap=detail.rgb;
      float fresh=detail.a;
      // Darkened lowlands with cool fresh exposures on the asymmetric wings.
      c*=mix(vec3(.65,.58,.53),vec3(1.18,1.16,1.14),smoothstep(.20,.55,raw.a));
      c+=fresh*vec3(.37,.43,.48);
      c*=clamp(1.+.24*broad+.24*debris+.30*dust,.84,1.17);
      c+=smoothstep(.26,.42,debris)*vec3(.012,.012,.013);
      vec3 s=normalize(nMap*2.-1.);
      vec3 axis=normalize(cross(abs(local.y)>.9 ? vec3(1.,0.,0.) : vec3(0.,1.,0.),local));
      vec3 other=cross(local,axis);
      s=normalize(s+(debris*.15+dust*.08)*axis+(broad*.071-dust*.09)*other);
      vec3 n=normalize(vRockA*s.x+vRockB*s.y+vRockC*s.z);
      bool rake=uTolimanBand>.5 && uTolimanBand<1.5;
      vec3 L=rake ? normalize(vec3(.91,-.34,.38)) : normalize(uLight);
      vec3 V=normalize(cameraPosition-vRockPos);
      float mu=max(dot(n,V),0.), mu0=max(dot(n,L),0.);
      float scattered=.63*mu0+.43*mu0/(mu0+.75*mu+.14);
      float groundSun=dot(normalize(vRockSurface),L);
      float day=smoothstep(-.04,.105,groundSun);
      vec3 localLight=vec3(dot(L,vRockA),dot(L,vRockB),dot(L,vRockC));
      vec2 along=.5*capPlane(localLight-groundSun*local);
      float visibility=1.;
      if(amount>.0 && groundSun>-.06 && groundSun<.88){
        float shade=horizon(capUV,along,groundSun,raw.a*heightSpan);
        visibility=mix(1.,shade,amount*(1.-smoothstep(.69,.88,groundSun)));
      }
      vec3 warm=rake ? vec3(.83,.99,1.22) : vec3(1.08,1.,.91);
      vec3 bounced=vec3(.013,.019,.030)+vec3(.012,.015,.019)*max(0.,dot(normalize(vRockSurface),V));
      vec3 lit=c*(bounced+warm*(1.47*scattered*day*visibility));
      if(uTolimanBand>1.5) {
        // The false-colour legend is on the flight controls. Only this mode
        // encodes signed elevation; it is not a measured spectrum.
        vec3 low=mix(vec3(.012,.046,.11),vec3(.074,.27,.30),smoothstep(.15,.46,raw.a));
        vec3 height=mix(low,vec3(.82,.46,.14),smoothstep(.46,.73,raw.a));
        height=mix(height,vec3(.98,.90,.67),smoothstep(.14,.71,fresh));
        vec3 key=normalize(vec3(-.56,.47,.62));
        float slope=dot(n,key)-dot(normalize(vRockSurface),key);
        lit=height*clamp(.47+.30*mu+1.49*slope,.14,1.29)*(1.+.18*debris+.12*dust);
      }
      gl_FragColor=vec4(lit,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 });
 material.addEventListener('dispose',()=>{albedo.dispose();bump.dispose();capAlbedo.dispose();capBump.dispose();});
 const geometry=crust(THREE,radius,map,basin);
 const mesh=new THREE.Mesh(geometry,material);
 mesh.userData.tolimanIIIRock=true;return mesh;
}
