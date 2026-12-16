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
  preset('basin','Ring-basin survey','An old impact basin records several ring fronts around a dark, subdued floor.',18,2,-3,[-.45,-.67,.78],[.77,.1,.45],.374,[.59,.52],null,'survey'),
  preset('terminator','Grazing-light transect','Low-incidence illumination resolves nested rims and ejecta variations.',54,14,14,[-.97,-.21,.16],[.74,-.03,.26],.347,[.58,.52],null,'survey'),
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
  feature(18,6,.39,.065,.36,3), feature(52,-30,.19,.052,.26), feature(-14,29,.155,.068,.43),
  feature(195,-17,.31,.066,.23,2), feature(158,24,.174,.065,.42), feature(122,-58,.29,.047,.28,2),
  feature(-73,19,.23,.054,.32,2), feature(-145,-32,.17,.049,.48), feature(58,55,.21,.055,.28),
];
for(let i=0;i<72;i++){
  const lon=rng()*360, lat=Math.asin(2*rng()-1)*180/Math.PI;
  craters.push(feature(lon,lat,.024+Math.pow(rng(),1.7)*.153,.021+rng()*.05,.13+rng()*.35));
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
  const extent=Math.sqrt(CHORD_LIMIT_SQ)*size+GRID_EPSILON;
  for(let x=cell(cx-extent);x<=cell(cx+extent);x++)
    for(let y=cell(cy-extent);y<=cell(cy+extent);y++)
      for(let z=cell(cz-extent);z<=cell(cz+extent);z++)
        craterGrid[bucket(x,y,z)].push(f);
}

function field(x,y,z, gradient) {
  // Directional frequencies intentionally evaluated in 3D for seam-free albedo.
  const f1=Math.sin(7.1*x+8.7*y+5.4*z), f2=Math.sin(-13.2*x+9.5*y+11.7*z);
  const f3=Math.sin(23.6*x-11.8*y+15.1*z), f4=Math.sin(40.4*x+23.4*y-36.7*z);
  const f5=Math.sin(94.7*x-68.4*y+78.7*z), f6=Math.sin(128.2*x+103.3*y+89.1*z);
  let h=.013*f1+.0058*f2+.0026*f3+.0011*f4;
  let dx=0,dy=0,dz=0;
  if(gradient){
    const a=Math.cos(7.1*x+8.7*y+5.4*z)*.013,b=Math.cos(-13.2*x+9.5*y+11.7*z)*.0058;
    const c=Math.cos(23.6*x-11.8*y+15.1*z)*.0026,d=Math.cos(40.4*x+23.4*y-36.7*z)*.0011;
    dx=7.1*a-13.2*b+23.6*c+40.4*d;dy=8.7*a+9.5*b-11.8*c+23.4*d;dz=5.4*a+11.7*b+15.1*c-36.7*d;
  }
  let alb=.480+.046*f1+.032*f2+.018*f3+.016*f4+.013*f5+.01*f6;
  const nearby=craterGrid[bucket(cell(x),cell(y),cell(z))];
  for(const [cx,cy,cz,size,depth,bright,rings] of nearby){
    const q=2*(1-(x*cx+y*cy+z*cz))/(size*size);
    if(q>CHORD_LIMIT_SQ)continue;
    const r=Math.sqrt(Math.max(0,q));
    const bowl=r<1 ? (1-r*r)**2 : 0;
    const p=(r-1)*7.8, rim=Math.exp(-p*p);
    let rise=depth*(.42*rim-bowl), dr=depth*(-.84*7.8*p*rim+(r<1?4*r*(1-r*r):0));
    if(rings>1){
      const p2=(r-1.27)*8.8,e2=Math.exp(-p2*p2),p3=(r-1.51)*10.2,e3=rings>2?Math.exp(-p3*p3):0;
      rise+=depth*(.22*e2+.15*e3); dr-=depth*(.44*8.8*p2*e2+.30*10.2*p3*e3);
    }
    h+=rise;
    if(gradient && r>1e-5){const d=-dr/(r*size*size);dx+=d*cx;dy+=d*cy;dz+=d*cz;}
    const dust=(.5+.5*Math.sin(155*x+72*y-85*z))*(.5+.5*Math.sin(-62*x+141*y+76*z));
    const ejecta=Math.exp(-(((r-1.16)*3.3)**2))*(.30+.47*dust);
    alb+=bright*(.20*rim-.19*bowl+.19*ejecta);
  }
  return {h, alb:clamp(alb,.23,.76), dx,dy,dz};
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
  const gamma=n=>255*Math.pow(clamp(n),.86);
  for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
    const X=(left+i+.5-cx)/R,Y=(top+j+.5-cy)/R, d=X*X+Y*Y;
    const cover=clamp((1-Math.sqrt(d))*R+.52);
    if(cover===0)continue;
    const Z=Math.sqrt(Math.max(0,1-d));
    let rgb;
    if(giant){
      const k=Y*.92-X*.38, theta=TAU*k;
      const turbulence=Math.sin(17*X+33*k)*.11+Math.sin(27*Z-18*k+10*X)*.07;
      const bands=.47+.16*Math.sin(4.9*theta+turbulence)+.094*Math.sin(12.3*theta+4*turbulence)
        +.082*Math.cos(2.3*theta)+.039*Math.cos(31*theta+24*turbulence);
      const light=.083+.85*Math.pow(Math.max(0,-X*.59-Y*.31+Z*.745),.79);
      const aerosol=.047*(1-Z)**2;
      rgb=[(bands*1.31+.09)*light+aerosol, (bands*.91+.05)*light+aerosol*.64, (bands*.69+.055)*light+aerosol*.67];
    }else{
      const [x,y,z]=rotate([X,Y,Z]), f=field(x,y,z,true);
      const radial=x*f.dx+y*f.dy+z*f.dz;
      const n=unit(x-(f.dx-x*radial)*.61,y-(f.dy-y*radial)*.61,z-(f.dz-z*radial)*.61);
      const A=Math.max(0,dot(n,sunA)), B=Math.max(0,dot(n,sunB));
      const depth=clamp(.90+Math.min(0,f.h)*2.7,.42,.95);
      if(v.mode==='relief'){
        const p=clamp(.49+f.h*6.9),l=(.34+.66*A)*depth;
        rgb=[(.045+.64*p**2)*l, (.24+.56*p)*l, (.39+.30*(1-Math.abs(2*p-1)))*l];
      }else{
        const a=.036+.86*A,b=.118*B;
        const frost=clamp((f.alb-.47)*3.3,0,.4);
        rgb=[f.alb*depth*(a*1.14+b*.74),f.alb*depth*(a*1.00+b*1.08)+frost*.012,f.alb*depth*(a*.88+b*1.35)+frost*.026];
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
  const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#040812'); bg.addColorStop(.67,'#091723');bg.addColorStop(1,'#0d171c');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  const wash=c.createRadialGradient(w*.73,h*.35,1,w*.73,h*.35,h*.84);
  wash.addColorStop(0,'rgba(24,55,67,.36)');wash.addColorStop(.55,'rgba(19,37,52,.20)');wash.addColorStop(1,'rgba(4,7,12,0)');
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
  c.fillStyle=gold;c.font=mon(small);c.fillText('FICTION  ·  COMPONENT RENDER',margin,yTop+small*2.15);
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
    const portrait=w/h<1.31 ? {...state,center:[.55,.539],radius:Math.min(state.radius,w*.43/h)} : state;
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
