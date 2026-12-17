export const M2 = Object.freeze({
  id:'cygd-ii', name:'Cygnus M2', systemId:'cygnus-binary', parentId:'cygnus-d',
  route:'atlas-orbit:cygd-ii', classification:'fictional-satellite'
});
export function isCygnusM2Orbit({view,systemId,body}={}) {
  return view==='orbit' && systemId===M2.systemId && body?.id===M2.id
    && body.isMoon===true && body.parentId===M2.parentId;
}
export const ELEVATIONS=Object.freeze([14,34,60]);
export const STATIONS=Object.freeze([
  {percent:5,label:'环外校准'},{percent:12,label:'外环薄幕'},{percent:19,label:'狭缝'},
  {percent:25,label:'密环'},{percent:50,label:'母星遮挡'},{percent:76,label:'出掩'}].map(Object.freeze));
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const tau=Math.PI*2;
const hash=(i,k)=>{const h=Math.sin(i*127.1+k*311.7)*43758.5453;return h-Math.floor(h)};
const bump=(r,c,w)=>Math.exp(-((r-c)*(r-c))/(w*w));
// The photometer and the image share one radial density profile. No data assets.
const impact=.47, inner=1.27, outer=2.39;
function opticalDepth(radius) {
  if (radius<inner || radius>outer) return 0;
  const gap=bump(radius,1.805,.039);
  return (.11+.45*bump(radius,1.42,.11)+.92*bump(radius,1.57,.115)
    +.34*bump(radius,1.94,.095)+.24*bump(radius,2.23,.123)
    +.047*Math.cos((radius-1.27)*78)**2)*(1-.974*gap);
}
export function sampleOccultation(percent,elevation=34) {
  if(!Number.isFinite(percent)||!Number.isFinite(elevation)) throw new TypeError('Finite position and elevation required');
  const position=clamp(percent,0,100), alpha=clamp(elevation,10,80), x=2.8*(position/50-1);
  const radius=Math.hypot(x,impact), projected=Math.hypot(x,impact*Math.sin(alpha*Math.PI/180));
  // The chord is in the ring plane, whereas the opaque silhouette lives on the sky.
  if(projected<=1) return {position,elevation:alpha,x,radius,kind:'disk',vertical:null,transmission:0};
  const vertical=opticalDepth(radius);
  if(!vertical) return {position,elevation:alpha,x,radius,kind:'clear',vertical:0,transmission:1};
  const transmission=Math.exp(-vertical/Math.sin(alpha*Math.PI/180));
  return {position,elevation:alpha,x,radius,kind:vertical<.066?'gap':'ring',vertical,transmission};
}
export function sampleCurve(elevation,segments=192) {
  if(!Number.isInteger(segments)||segments<2||segments>4096)throw new RangeError('2–4096 curve intervals expected');
  return Array.from({length:segments+1},(_,i)=>sampleOccultation(i*100/segments,elevation));
}
const groups=Object.freeze({
  clear:['无环阻挡','unobscured'],
  ring:['环粒子衰减','attenuated'],
  gap:['低光深环隙','gap'],
  disk:['母星不透明遮挡','opaque']
});
const modes=Object.freeze({light:'透过率',depth:'法向光深',geometry:'几何校准'});
const phaseColor={clear:'#a6f4d7',ring:'#ffe3ab',gap:'#88f0e1',disk:'#dbb79e'};

function makeCanvas(doc,w,h) {
  const canvas=doc.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas 2D unavailable');
  return [canvas,ctx];
}
function gradient(ctx,x,y,a,b,stops){
  const g=ctx.createRadialGradient(x,y,a,x,y,b);
  stops.forEach(([at,color])=>g.addColorStop(at,color));return g;
}
function text(ctx,s,x,y,fill='#a4b6d1',size=13) {
  ctx.font='600 '+size+'px ui-monospace, monospace';ctx.fillStyle=fill;ctx.fillText(s,x,y);
}


// Cygnus d is fictional. Lighting and colour are art-directed; the normalized
// stellar flux on the plot, not the tonemapped colour of the image, is T.
const ease=t=>t*t*(3-2*t);
const smooth=(a,b,x)=>ease(clamp((x-a)/(b-a)));
const field=new Float32Array(256*256);
for(let i=0,v=314159;i<field.length;i++){
  v=(Math.imul(v,1664525)+1013904223)>>>0;
  field[i]=v/2147483648-1;
}
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=ease(x-i),v=ease(y-j);
  const a=i&255,b=(i+1)&255,c=(j&255)*256,d=((j+1)&255)*256;
  return mix(mix(field[c+a],field[c+b],u),mix(field[d+a],field[d+b],u),v);
}
function fbm(x,y,n=5){
  let sum=0,g=.55;
  for(let i=0;i<n;i++){
    sum+=g*noise(x,y);
    const v=x*1.69+y*1.31;
    y=y*1.69-x*1.31;x=v;g*=.53;
  }
  return sum;
}

function frame(elevation,wide){
  // Wide retains the v1 framing, so a camera-matched A/B needs no image edits.
  const tilt=wide?-.246:-.31, a=elevation*Math.PI/180;
  return {
    w:wide?1024:1440,h:wide?430:768,
    cx:wide?585:791,cy:wide?220:elevation===60?383:355,
    scale:wide?92:elevation===60?169:217,
    cos:Math.cos(tilt),sin:Math.sin(tilt),open:Math.sin(a),rise:Math.cos(a)
  };
}
export function sightline(percent,elevation=34,wide=false){
  const sample=sampleOccultation(percent,elevation);
  const {cx,cy,scale,cos,sin,open}=frame(sample.elevation,wide);
  const dx=sample.x*scale,dy=impact*open*scale;
  return {x:cx+dx*cos-dy*sin,y:cy+dx*sin+dy*cos,sample};
}

// A distant, filamentary dust lane. Veiling and light are separate; no
// additive shell sprites. Composite the parent and its ring in front later.
function firmament(doc,w,h){
  const [sky,c]=makeCanvas(doc,w,h);
  const [dust,g]=makeCanvas(doc,w>>1,h>>1);
  const image=g.createImageData(dust.width,dust.height),p=image.data;
  for(let j=0,k=0;j<dust.height;j++)for(let i=0;i<dust.width;i++,k+=4){
    const x=2*i/w,y=2*j/h;
    const u=4.2*x,v=3.2*(y-.27+.29*x);
    const flow=fbm(u,v,4),swirl=fbm(u+flow*1.4,v+flow*.73+31,5);
    const wisps=fbm(u*3+swirl,v*7+flow*3,5);
    const band=v+flow*.69+swirl*.36+wisps*.092-.08;
    const haze=bump(band,0,.66)*(.56+swirl*.6+wisps*.38);
    const silk=(bump(band,.08,.08)+.56*bump(band,-.28,.042))*(.42+swirl*.52);
    const shade=smooth(-.8,.54,-swirl+wisps*.57+.07);
    const strands=.92*bump(band,.096+swirl*.17,.023)+.53*bump(band,-.044,.08);
    const knot=fbm(u*8+swirl*2+19,v*22+flow,4);
    const warm=(haze+silk*.66+strands*(knot+.36)*.44)*(.57+shade)*bump(x,.23,.28);
    const wisp=smooth(-.3,.52,swirl+wisps*.55)*bump(band,-.31,.4);
    const cool=(.5+.5*flow)*bump(y-.75+.4*x+flow*.45,0,.32)+haze*.39;
    const d=field[(k>>2)&65535]*1.65;
    p[k]=5+warm*110+cool*7+wisp*12+d;
    p[k+1]=8+warm*52+cool*28+wisp*10+d;
    p[k+2]=17+warm*24+cool*45+wisp*15+d;
    p[k+3]=255;
  }
  g.putImageData(image,0,0);c.drawImage(dust,0,0,w,h);
  for(let i=0;i<Math.floor(w*h/560);i++){
    const x=w*hash(i,8),y=h*hash(i,12),b=hash(i,13)**8;
    c.fillStyle=(i%7?'rgba(194,221,255,':'rgba(255,210,157,')+(.20+.74*b)+')';
    const s=.48+.88*b;c.fillRect(x,y,s,s);
    if(b>.94){
      c.fillStyle=gradient(c,x,y,0,5,[[0,'#ddecff70'],[1,'#bbd4ff00']]);
      c.fillRect(x-5,y-5,10,10);
    }
  }
  // A close warm/cool pair on a separate sightline from the occulted source.
  // Tiny cores only, without washes over the main subject.
  for(const [x,y,r,b] of [[.182,.306,.068,true],[.198,.298,.036,false]]){
    const cx=x*w,cy=y*h,s=r*w;
    c.fillStyle=gradient(c,cx,cy,0,s,[[0,'#fffef0'],[.012,b?'#fff4d4':'#ddf9ff'],
      [.04,b?'#ffc073d8':'#a5e5ffa8'],[.16,b?'#ff873d5f':'#39baff32'],[1,'#40103000']]);
    c.fillRect(cx-s,cy-s,2*s,2*s);
    c.save();c.translate(cx,cy);c.rotate(-.16);
    const ray=c.createLinearGradient(-s*.43,0,s*.43,0);
    ray.addColorStop(0,'#ffffff00');ray.addColorStop(.5,'#fffce4b8');ray.addColorStop(1,'#ffffff00');
    c.fillStyle=ray;c.fillRect(-s*.43,-.55,.86*s,1.1);c.restore();
  }
  return sky;
}

// The wide view resolves the spherical M2, not the close terrain cutout.
// Noise is sampled on the sphere to avoid a polar seam or concentric rings.
function moonGlobe(doc,w,h){
  const [canvas,g]=makeCanvas(doc,w,h), size=258, top=193, radius=size*.5;
  const data=g.createImageData(size,size),p=data.data;
  const crater=Array.from({length:45},(_,i)=>{
    const a=hash(i,52)*tau,r=Math.sqrt(hash(i,73))*.99;
    return [r*Math.sin(a),r*Math.cos(a),Math.sqrt(1-r*r),.016+.15*hash(i,61)**4];
  });
  const surface=new Float32Array(size*size);
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k++){
    const x=(i+.5)/radius-1,y=(j+.5)/radius-1;
    if(x*x+y*y>=1)continue;
    const z=Math.sqrt(1-x*x-y*y);
    const ridge=fbm(x*10+z*7,y*10+z*3);
    const cliffs=fbm(x*25+ridge,y*22+z*14,4);
    let rock=.4*ridge+.2*cliffs;
    for(const [cx,cy,cz,r] of crater){
      const d2=(x-cx)**2+(y-cy)**2+(z-cz)**2;
      if(d2>r*r*1.8)continue;
      const u=Math.sqrt(d2)/r+cliffs*.11;
      rock+=.29*bump(u,1,.125)-.39*smooth(.98,.60,u);
    }
    surface[k]=rock;
  }
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k++){
    const x=(i+.5)/radius-1,y=(j+.5)/radius-1;
    const d=x*x+y*y;if(d>=1)continue;
    const z=Math.sqrt(1-d),r=surface[k];
    const diffuse=clamp(.79*x-.55*y-.27*z);
    const relief=clamp(.53+2.9*((surface[k-1]??0)-r)+2*(r-(surface[k-size]??0)));
    const lum=diffuse*(.29+.71*relief)*clamp(.80+r)+.07*clamp(.5+r);
    const edge=diffuse*(1-z)**3;
    p[4*k]=7+lum*172+edge*71;p[4*k+1]=11+lum*189+edge*88;
    p[4*k+2]=18+lum*216+edge*85;p[4*k+3]=255*clamp((1-d)*radius*.5);
  }
  g.putImageData(data,-68,top);return canvas;
}

// Foreground: broken ice bluffs with scattered terrace ejecta. Heights are
// evaluated once and shaded from finite differences, not painted ellipses.
function foreground(doc,w,h,wide){
  if(wide)return moonGlobe(doc,w,h);
  const [layer,g]=makeCanvas(doc,w,h);
  const sw=565,sh=285;
  const out=g.createImageData(sw,sh),p=out.data;
  const heights=new Float32Array((sw+1)*(sh+1)), pigments=new Float32Array(heights.length);
  const cx=-420,cy=1534,r=1100;
  const craters=Array.from({length:21},(_,i)=>[hash(i,6),hash(i,7),.022+.14*hash(i,12)**3]);
  for(let j=0,k=0;j<=sh;j++)for(let i=0;i<=sw;i++,k++){
    const x=i-cx,y=j+h-sh-cy, z=r-Math.sqrt(x*x+y*y);
    if(z < -16){heights[k]=-1e3;continue}
    const u=i/sw,v=Math.sqrt(Math.max(0,z)/sh);
    const warp=fbm(u*7,v*6);
    const dune=fbm(u*14+warp,v*9+warp,6);
    const basin=fbm(u*24+dune*.6,v*32+warp,4);
    const fracture=Math.abs(noise(u*14+dune*.3,v*6+warp*.54));
    let q=0;
    for(const [a,b,s] of craters){
      const dx=(u-a)/s,dy=(v-b)/s;
      if(dx*dx+dy*dy>2.7)continue;
      const d=Math.sqrt(dx*dx+dy*dy)+.12*basin;
      q+=s*(.46*bump(d,1,.117)-smooth(.93,.51,d));
    }
    const rock=warp*13+dune*9+basin*4-1.75*bump(fracture,0,.06)+q*88;
    const ridge=fbm(i*.083,j*.094)+.52*fbm(i*.22,j*.33,3);
    heights[k]=rock+ridge*2.9; pigments[k]=.62+warp*.48+dune*.34+basin*.27+ridge*.33;
  }
  for(let j=0,n=0;j<sh;j++)for(let i=0;i<sw;i++,n+=4){
    const k=j*(sw+1)+i,t=heights[k], x=i-cx,y=j+h-sh-cy;
    const z=r-Math.sqrt(x*x+y*y)+t*.73;
    if(z<=0)continue;
    const dx=t-heights[k+1],dy=t-heights[k+sw+1];
    const light=clamp((.65*dx-.82*dy+.09-z*.005)/Math.sqrt(1+dx*dx+dy*dy));
    const ridge=Math.exp(-z*.08),v=clamp(pigments[k],.12,1.36)*(.09+light*(.58+.32*ridge));
    p[n]=6+v*129+ridge*84;
    p[n+1]=11+v*161+ridge*91;
    p[n+2]=21+v*187+ridge*92;
    p[n+3]=255*clamp(z);
  }
  g.putImageData(out,0,h-sh);return layer;
}


// Planet and ring use the same line of sight. In the ring frame, the near
// plane has positive y and z. A far-side sample cannot cover the giant.
const shoulder=v=>v<190?v:190+61*(1-Math.exp((190-v)/61));
function occultor(g,camera){
  const {w,h,cx,cy,scale,cos,sin,open,rise}=camera;
  const image=g.getImageData(0,0,w,h),p=image.data;
  const lx=-.744,ly=-.65,lz=-Math.sqrt(1-lx*lx-ly*ly);
  const solarOpening=-ly*rise+lz*open;
  const bound=scale*2.42, left=Math.max(0,Math.floor(cx-bound)), right=Math.min(w,Math.ceil(cx+bound));
  for(let j=Math.max(0,Math.floor(cy-bound));j<Math.min(h,cy+bound);j++){
    for(let i=left;i<right;i++){
      const k=(j*w+i)*4, a=(i+.5-cx)/scale,b=(j+.5-cy)/scale;
      const x=a*cos+b*sin,y=b*cos-a*sin,d2=x*x+y*y,d=Math.sqrt(d2);
      const plane=y/open,ringR=Math.sqrt(x*x+plane*plane);
      let red=p[k],green=p[k+1],blue=p[k+2];
      const lightSide=clamp((x*lx+y*ly)/Math.max(.01,d)+.08);
      const coldSide=clamp((x*.86-y*.49)/Math.max(.01,d));
      if(d<1.002+1/scale){
        const z=Math.sqrt(Math.max(0,1-d2)),mu=x*lx+y*ly+z*lz;
        const latitude=-y*rise+z*open;
        const grain=fbm(6*x+2*z,latitude*20,4);
        const bands=latitude+grain*.017+.006*Math.sin(13*x+z*4);
        const vortex=(x+.36)**2+((latitude-.53)*2.7)**2;
        const swirl=Math.exp(-vortex*35);
        const beta=bands+swirl*.047*Math.sin(48*x+grain*2+latitude*20);
        const detail=smooth(.035,.5,z);
        const fine=fbm(16*x+swirl*4,160*beta,4)*detail;
        const aerosol=clamp(.51+.24*Math.sin(beta*39+fine*.5)+.16*Math.cos(beta*84)*detail+fine*.36+.16*grain+.21*swirl);
        const clouds=clamp(.46+.32*Math.sin(beta*17)+.12*Math.sin(125*beta)*detail+fine*.57);
        let key=smooth(-.048,.48,mu)*(.43+.57*clamp(mu));
        // Intersect the light ray with the equatorial plane, not with a
        // screen-space stripe. Shadow tracks both tilt and planet curvature.
        const distance=-latitude/solarOpening;
        if(distance>0){
          const u=x+distance*lx,v=(y+distance*ly)/open;
          key*=.18+.82*Math.exp(-opticalDepth(Math.sqrt(u*u+v*v))/solarOpening);
        }
        const secondary=Math.max(0,x*.87-y*.47-z*.29);
        const dusk=secondary**1.2*(.6+.4*clouds);
        const shadowLight=(.3+.7*clouds)*Math.exp(-Math.abs(latitude)*4);
        const forward=(1-z)**3;
        const hot=forward*lightSide;
        const cool=forward*coldSide;
        const alpha=clamp((1-d)*scale+.5);
        red=mix(red,6+key*(108+108*aerosol+28*clouds)+dusk*23+hot*78+cool*13+shadowLight*11,alpha);
        green=mix(green,10+key*(54+116*aerosol+38*clouds)+dusk*72+hot*118+cool*76+shadowLight*13,alpha);
        blue=mix(blue,21+key*(36+85*aerosol+49*clouds)+dusk*97+hot*144+cool*109+shadowLight*19,alpha);
      }
      if(d>1-1/scale&&d<1.46){
        const dist=Math.max(0,d-1);
        const haze=(.71*Math.exp(-51*dist)+.23*Math.exp(-9*dist))*smooth(-1/scale,.3/scale,d-1);
        red+=haze*(176*lightSide+15*coldSide);
        green+=haze*(112*lightSide+80*coldSide);
        blue+=haze*(67*lightSide+115*coldSide);
      }
      if(ringR>=inner-.01&&ringR<outer+.01&&(y>0||d>1)){
        const radial=clamp(ringR,inner,outer);
        const coverage=clamp(.5+scale*open*Math.min(ringR-inner,outer-ringR));
        const t=opticalDepth(radial);
        const depth=t/open,opacity=(1-Math.exp(-depth))*coverage;
        const zl=plane*rise;
        const shadowDot=lx*x+ly*y+lz*zl;
        const impact2=ringR*ringR-shadowDot*shadowDot;
        const sun=shadowDot>0?1:smooth(.77,1.23,impact2);
        // Two scales of radial structure, prefiltered along a projected
        // pixel so the fine banding falls away at grazing angles.
        const footprint=Math.sqrt(x*x+plane*plane/(open*open))/(radial*scale);
        const grain=noise(28*x,28*plane);
        const striae=1+.22*noise(radial*45,9)+.21*noise(radial*136,5)*clamp(1-footprint*63)+.10*grain;
        const rim=bump(radial,2.315,.024)+.8*bump(radial,1.89,.022);
        const dust=.66+.34*smooth(1.29,1.51,radial);
        const ice=smooth(1.62,2.23,radial),shine=clamp(1-.48*x-.19*plane,.41,1.42);
        const filament=(.43*bump(radial,1.295,.012)+.37*bump(radial,2.352,.01)+.45*bump(radial,1.682,.016))*clamp(.024/footprint);
        const key=dust*striae*((.82+.39*rim+filament)*shine*sun+.105);
        const fill=(.81-.52*sun)*(.68+.32*striae);
        const coolRim=.48*smooth(1.65,2.39,radial)+.52*ice;
        const rr=key*(199-87*coolRim)+fill*22;
        const gg=key*(162+26*coolRim)+fill*65;
        const bb=key*(126+105*coolRim)+fill*96;
        red=mix(red,rr,opacity);
        green=mix(green,gg,opacity);
        blue=mix(blue,bb,opacity);
      }
      // Soft shoulder for glancing light; retain dim gaps and colour.
      p[k]=shoulder(red);p[k+1]=shoulder(green);p[k+2]=shoulder(blue);
    }
  }
  g.putImageData(image,0,0);
}

// Optional one-shot transfer. The coordinator chooses the loading screen
// on which it is safe to bake; no module singleton or background timer.
const preparedScenes=new WeakMap();
export function prepareCygnusM2(doc){
  if(typeof doc?.createElement!=='function')throw TypeError('M2 preload requires a document');
  const camera=frame(34,false), {w,h}=camera;
  const source=firmament(doc,w,h),cliff=foreground(doc,w,h,false);
  const [planet,g]=makeCanvas(doc,w,h);
  g.drawImage(source,0,0);occultor(g,camera);
  const receipt=Object.freeze({release(){preparedScenes.delete(receipt)}});
  preparedScenes.set(receipt,{source,cliff,planet,doc});return receipt;
}

function createSky(canvas,doc,preload){
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas 2D unavailable');
  const cache=new Map();
  let rebuilds=0,source=null,cliff=null,lastWide=null;
  const pending=preparedScenes.get(preload);
  if(pending?.doc===doc){
    ({source,cliff}=pending);lastWide=false;cache.set(34,pending.planet);
    preparedScenes.delete(preload);
  }
  const paint=(reading,mode,wide,clean)=>{
    const camera=frame(reading.elevation,wide);
    const {w,h,cx,cy,scale,cos,sin,open}=camera;
    if(lastWide!==wide){
      lastWide=wide;cache.clear();
      canvas.width=w;canvas.height=h;
      source=firmament(doc,w,h);
      cliff=foreground(doc,w,h,wide);
    }
    let layer=cache.get(reading.elevation);
    if(!layer){
      const [planet,g]=makeCanvas(doc,w,h);
      g.drawImage(source,0,0);occultor(g,camera);
      layer=planet;cache.set(reading.elevation,layer);rebuilds++;
    }
    ctx.drawImage(layer,0,0);
    const {x,y}=sightline(reading.position,reading.elevation,wide);
    const t=reading.transmission,c=phaseColor[reading.kind];
    // Only the reference marker survives complete extinction. The visible
    // star falls to zero behind the planet; its bloom also respects T.
    if(t>0){
      const radius=(wide?33:50)*(.55+.45*Math.sqrt(t));
      ctx.save();ctx.translate(x,y);ctx.globalAlpha=t**.4;
      ctx.fillStyle=gradient(ctx,0,0,0,radius,[[0,'#ffffed'],[.045,'#fff7c5'],[.11,'#fed690c9'],[.33,'#ffbe6434'],[1,'#ff964b00']]);
      ctx.fillRect(-radius,-radius,2*radius,2*radius);
      for(let i=0;i<2;i++){
        ctx.rotate(i?Math.PI*.5:-.16);
        const flare=ctx.createLinearGradient(-radius,0,radius,0);
        for(const [a,v] of [[0,0],[.5,.72],[1,0]])flare.addColorStop(a,'rgba(255,235,195,'+v+')');
        ctx.fillStyle=flare;ctx.fillRect(-radius,-.6,2*radius,1.2);
      }
      ctx.restore();
    }
    ctx.drawImage(cliff,0,0);
    if(clean)return;
    if(mode==='geometry'){
      ctx.save();ctx.beginPath();ctx.setLineDash([6,6]);
      ctx.lineWidth=1.6;ctx.strokeStyle='#ffe4aeaf';ctx.moveTo(cx,cy);
      ctx.lineTo(cx-impact*scale*open*sin,cy+impact*scale*open*cos);ctx.lineTo(x,y);ctx.closePath();ctx.stroke();
      ctx.restore();text(ctx,'b = 0.47 R',cx+28,cy-7,'#ffedb9',18);
    }
    ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.atan2(sin,cos));
    ctx.setLineDash([2,9]);ctx.strokeStyle='#bcdfef86';ctx.lineWidth=1.3;
    ctx.beginPath();ctx.moveTo(-2.8*scale,impact*scale*open);ctx.lineTo(2.8*scale,impact*scale*open);ctx.stroke();
    ctx.restore();
    ctx.save();ctx.translate(x,y);ctx.strokeStyle=c;ctx.lineWidth=2.1;ctx.shadowColor='#050810';ctx.shadowBlur=3;
    for(let i=0;i<4;i++){
      ctx.rotate(tau/4);ctx.beginPath();ctx.arc(0,0,wide?13:19,.35,1.22);ctx.stroke();
    }
    ctx.restore();
  };
  return {paint,get rebuilds(){return rebuilds},release(){cache.clear();source=null;cliff=null;canvas.width=0}};
}

const CW=744,CH=134;
function createPlot(canvas,doc) {
  const ctx=canvas.getContext('2d');
  const [layer,bg]=makeCanvas(doc,CW,CH);const left=50,right=713,top=26,bottom=104,w=right-left,h=bottom-top;
  let cache='', rebuilds=0;
  const value=(d,m)=>m==='depth'?(d.vertical===null?null:clamp(d.vertical/1.28)):m==='geometry'?clamp(d.radius/2.9):d.transmission;
  return {
    paint(reading,mode){
      const key=mode+':'+(mode==='geometry'?'static':reading.elevation);
      if(key!==cache){
        rebuilds++;cache=key;
        bg.fillStyle='#0a121b';bg.fillRect(0,0,CW,CH);
        bg.strokeStyle='#4e7e903c';bg.lineWidth=1;
        for(let i=0;i<=4;i++){const y=top+i*h*.25;bg.beginPath();bg.moveTo(left,y);bg.lineTo(right,y);bg.stroke()}
        for(let i=0;i<=10;i++){const x=left+i*w*.1;bg.beginPath();bg.moveTo(x,top);bg.lineTo(x,bottom);bg.stroke()}
        const samples=sampleCurve(reading.elevation,512);let drawing=false;bg.beginPath();bg.lineWidth=2;
        bg.strokeStyle=mode==='depth'?'#ffc288':mode==='geometry'?'#ecb18d':'#8af3d5';
        for(const p of samples){
          const v=value(p,mode),x=left+w*p.position/100;
          if(v===null){drawing=false;continue}
          const y=bottom-h*v;
          if(drawing)bg.lineTo(x,y);else{bg.moveTo(x,y);drawing=true}
        }
        bg.stroke();
        text(bg,mode==='depth'?'TAU':mode==='geometry'?'R / Rplanet':'T / T0',left,17,'#c6e4e1',16);
        text(bg,'0%',left,128,undefined,16);text(bg,'50%',left+w*.5-14,128,undefined,16);text(bg,'100%',right-41,128,undefined,16);
        text(bg,mode==='depth'?'1.28':mode==='geometry'?'2.9':'1.0',3,top+5,undefined,16);
        text(bg,'0',14,bottom+3,undefined,16);
      }
      ctx.drawImage(layer,0,0);
      const x=left+w*reading.position/100;ctx.strokeStyle=phaseColor[reading.kind];
      ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();
      const v=value(reading,mode);
      if(v!==null){ctx.fillStyle=phaseColor[reading.kind];ctx.beginPath();ctx.arc(x,bottom-h*v,4.5,0,tau);ctx.fill()}
    },
    get rebuilds(){return rebuilds}
  };
}


const CSS=`
:host{display:block;color:#e6f0f2;font:14px/1.45 system-ui,"Noto Sans SC",sans-serif;--accent:#e4bc85;--dim:#a1b7bf}
*{box-sizing:border-box}
p,h2,figure,dl,dd,fieldset,legend{margin:0;padding:0}
article{background:#0a121b;margin:auto;max-width:1440px;min-width:0;overflow:hidden}
.sky{position:relative;background:#060d16;isolation:isolate}
canvas{display:block;width:100%;height:auto}
.sky canvas{touch-action:pan-y;cursor:crosshair}
[data-play]{border-color:#34505b;color:#cfdfdf}
header,.strip{display:flex;align-items:center;justify-content:space-between;gap:10px}
header{position:absolute;inset:0 0 auto;z-index:1;padding:18px 24px 36px;background:linear-gradient(#030b12bc,transparent);pointer-events:none}
header button{pointer-events:auto}
.micro,.strip,.fixture,dt,legend,figcaption{font-size:11px;letter-spacing:.08em;color:var(--dim)}
.micro{letter-spacing:.17em;font-family:ui-monospace,monospace;color:#e4bc85}
h2{font-size:clamp(18px,2.25vw,30px);margin-top:4px;letter-spacing:-.01em;font-weight:550;line-height:1.25}
h2 span{font-size:.51em;vertical-align:.17em;margin-left:.55em;color:#cee3e9;font-weight:450;letter-spacing:.13em}
.sky figcaption{position:absolute;inset:auto 0 0;padding:21px 24px 16px;background:linear-gradient(transparent,#030910a6);display:flex;justify-content:space-between;align-items:center;gap:5px;pointer-events:none;color:#c7dbde}
.sky figcaption b{font:500 12px/1.5 ui-monospace,monospace;letter-spacing:.08em}
button{font:inherit;font-size:12px;color:#b8cbd1;letter-spacing:.025em;cursor:pointer;border:1px solid transparent;background:transparent;border-radius:3px;min-height:32px;padding:5px 11px;white-space:nowrap}
button:hover{color:white;background:#19303a}
button[aria-pressed=true]{color:#ffdcac;border-color:#bb966074;background:#cea3671c}
button:focus-visible,input:focus-visible{outline:2px solid #98e4d8;outline-offset:2px}
header button{background:#06101c95;border-color:#c2e2ed36;color:#deebef}
.strip{padding:9px 20px;border-top:1px solid #1e333d;border-bottom:1px solid #1e333d;flex-wrap:wrap;row-gap:3px}
.strip strong{color:var(--accent);font-weight:500;letter-spacing:.05em}
.chips{display:flex;flex-wrap:wrap;gap:3px}
.instruments{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:6px 18px;padding:10px 20px}
fieldset{border:none;display:flex;align-items:center;gap:8px;min-width:0}
legend{float:left;line-height:32px}
fieldset:last-child{justify-content:flex-end}
.readout{display:grid;grid-template-columns:1fr 1.28fr;align-items:center;gap:10px;padding:0 20px}
.readings{display:grid;grid-template-columns:1.5fr 1fr .85fr 1fr;gap:4px;align-items:center}
dd{font:500 clamp(13px,1.45vw,20px)/1.65 ui-monospace,monospace;color:#ecf0f2;white-space:nowrap}
[data-kind]{color:#cfdbdf;font-size:clamp(12px,1.4vw,16px)}
[data-transmit]{color:#99edd5}
.scan{padding:10px 21px}
.slider{display:flex;gap:12px;align-items:center;white-space:nowrap;font-size:12px;color:var(--dim)}
.slider input{margin:0;width:100%;height:30px;accent-color:#e6be8b;cursor:ew-resize}
.stops{justify-content:space-between;padding-left:76px}
footer{display:flex;gap:8px;justify-content:space-between;align-items:center;padding:7px 20px 12px;color:var(--dim);font-size:12px}
footer button{border:1px solid #27414d}
[data-clean=true] .sky figcaption,[data-clean=true] header>div:first-child{display:none}
[data-clean=true] header{justify-content:flex-end;background:none;opacity:0}
[data-clean=true] header:focus-within,[data-clean=true] header:hover,[data-clean=true] .sky:hover header{opacity:1}
@media(max-width:730px){
  .instruments, .readout{grid-template-columns:1fr;gap:8px}
  fieldset:last-child{justify-content:flex-start}
  .strip,.instruments,.readout,.scan,footer{padding-left:12px;padding-right:12px}
  .readings{grid-template-columns:1.5fr 1fr .85fr 1fr}
  .sky figcaption{padding:14px 10px 6px;font-size:9px}
  .sky figcaption b{font-size:10px}
  .micro{display:none}
  .strip{letter-spacing:0}.strip strong{white-space:nowrap}
  header{padding:6px 10px 18px}
  h2 span{display:block;margin-left:0;font-size:10px}
  .stops{display:grid;grid-template-columns:repeat(3,1fr);padding-left:0}
  .chips{gap:2px}
  button{padding:4px 8px;font-size:12px}
  fieldset .chips{flex:1;justify-content:flex-end}
  [data-clean=true] header{opacity:1}
}
@media(max-width:400px){.readings{grid-template-columns:1.2fr 1fr}header button{font-size:11px;padding:4px 6px}.sky figcaption b{display:none}}
`;

export function mountCygnusM2(host,{onExit,returnFocus,focus=true,preload}={}) {
  if(!host?.ownerDocument||typeof host.append!=='function')throw TypeError('M2 requires a DOM host');
  const doc=host.ownerDocument, el=doc.createElement('section'), isFocus=returnFocus??doc.activeElement;
  const root=el.attachShadow({mode:'open'});el.setAttribute('aria-label','Cygnus M2 外环掩星台');
  root.innerHTML='<style>'+CSS+'</style><article><figure class="sky"><header><div>'+
  '<p class="micro">CYGNUS d &nbsp; / &nbsp; RING OCCULTATION</p>'+
  '<h2>Cygnus M2 <span>外环掩星台</span></h2></div><div class="chips">'+
  '<button type="button" data-wide aria-pressed="false">全景</button>'+
  '<button type="button" data-clean aria-pressed="false">净景</button>'+
  '<button type="button" data-exit>退出观测 ↗</button></div></header>'+
  '<canvas width="1440" height="768" role="img" aria-label="虚构近轨视场：前景 Cygnus M2 冰崖、Cygnus d 和星环、背景星"></canvas>'+
  '<figcaption><span>合成光场 · 非等比例</span><b data-track></b></figcaption></figure>'+
  '<div class="strip"><strong>虚构卫星 · 合成测光</strong><span>拖动视场扫星，弧标指向背景星；母星完全遮挡时星光消失。</span></div>'+
  '<div class="instruments"><fieldset><legend>图层</legend><div class="chips">'+
  Object.entries(modes).map(([id,label])=>'<button type="button" data-mode="'+id+'">'+label+'</button>').join('')+
  '</div></fieldset><fieldset><legend>视线仰角</legend><div class="chips">'+ELEVATIONS.map(a=>'<button type="button" data-angle="'+a+'">'+a+'°</button>').join('')+
  '</div></fieldset></div><div class="readout">'+
  '<dl class="readings" role="status" aria-live="polite"><div><dt>状态</dt><dd data-kind></dd></div>'+
  '<div><dt>透过率</dt><dd data-transmit></dd></div><div><dt>光深 τ</dt><dd data-depth></dd></div><div><dt>径向距离</dt><dd data-radius></dd></div></dl>'+
  '<figure class="plot"><canvas width="1024" height="164" role="img" aria-label="背景星光在虚构环和盘面上的模型剖面"></canvas></figure></div>'+
  '<div class="scan"><div class="slider"><button type="button" data-play aria-pressed="false">连续扫星</button><input aria-label="扫线位置" type="range" min="0" max="100" step="1" value="25"></div>'+
  '<div class="chips stops">'+STATIONS.map(x=>'<button type="button" data-percent="'+x.percent+'">'+x.label+'</button>').join('')+'</div></div>'+
  '<footer><p class="hint"></p><button type="button" data-reset>复位仪器</button></footer></article>';
  const article=root.querySelector('article'), cleanButton=root.querySelector('[data-clean]'), wideButton=root.querySelector('[data-wide]');
  const [sky,plot]=[...root.querySelectorAll('canvas')];
  const paintSky=createSky(sky,doc,preload),scope=createPlot(plot,doc);
  const slider=root.querySelector('input'), closeButton=root.querySelector('[data-exit]');
  const buttonList=[...root.querySelectorAll('[data-mode],[data-angle],[data-percent]')];
  let position=25,elevation=34,mode='light',active=true,wide=false,clean=false;
  const ctl=new AbortController(), signal=ctl.signal;
  const win=doc.defaultView, play=root.querySelector('[data-play]'), status=root.querySelector('[role=status]');
  let raf=null, drag=null;
  const update=()=>{
    const r=sampleOccultation(position,elevation);paintSky.paint(r,mode,wide,clean);scope.paint(r,mode);
    article.dataset.clean=String(clean);
    cleanButton.setAttribute('aria-pressed',String(clean));
    wideButton.setAttribute('aria-pressed',String(wide));
    root.querySelector('[data-track]').textContent='SCAN '+position+'%    /    '+elevation+'°    /    '+groups[r.kind][1].toUpperCase();
    const k=groups[r.kind][0], t=(r.transmission*100).toFixed(1)+'%';
    slider.value=String(Math.round(position));slider.setAttribute('aria-valuetext',position+'%，'+k+'，透过率 '+t);
    for(const b of buttonList){
      b.setAttribute('aria-pressed',String(b.dataset.mode===mode||b.dataset.angle===String(elevation)||b.dataset.percent===String(position)));
    }
    root.querySelector('[data-kind]').textContent=k;root.querySelector('[data-transmit]').textContent=t;
    root.querySelector('[data-depth]').textContent=r.vertical===null?'—':r.vertical.toFixed(3);
    root.querySelector('[data-radius]').textContent=r.radius.toFixed(2)+' R';
    root.querySelector('.hint').textContent=mode==='depth'?'琥珀色表示环法向光深；母星盘面不使用环粒子参数。':mode==='geometry'?'R 为环面中模拟径向距离（母星半径单位）；仰角控制透过率而非轨道。':'低仰角让光在粒子层中走得更长。密环让背景星变暗，环隙与环外可看见恢复。';
  };
  // Playback is opt-in only. Never spend frames drifting while idle or
  // spamming the live status region. An explicit seek always cancels it.
  const pause=()=>{
    if(raf!==null)win.cancelAnimationFrame(raf);
    raf=null;play.textContent='连续扫星';play.setAttribute('aria-pressed','false');
    status.setAttribute('aria-live','polite');
  };
  const seek=(clientX,clientY)=>{
    const box=sky.getBoundingClientRect(), cam=frame(elevation,wide);
    if(!box.width||!box.height)return;
    const u=(clientX-box.left)*cam.w/box.width-cam.cx;
    const v=(clientY-box.top)*cam.h/box.height-cam.cy;
    const x=(u*cam.cos+v*cam.sin)/cam.scale;
    position=clamp(Math.round((x/2.8+1)*200)/4,0,100);
    update();
  };
  sky.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    pause();drag=e.pointerId;sky.setPointerCapture(drag);seek(e.clientX,e.clientY);
  },{signal});
  sky.addEventListener('pointermove',e=>{if(e.pointerId===drag)seek(e.clientX,e.clientY)},{signal});
  sky.addEventListener('lostpointercapture',e=>{if(e.pointerId===drag)drag=null},{signal});
  play.addEventListener('click',()=>{
    if(raf!==null){pause();return}
    play.textContent='暂停扫星';play.setAttribute('aria-pressed','true');status.setAttribute('aria-live','off');
    const start=win.performance.now(),from=position===100?0:position;
    const tick=now=>{
      if(!active||raf===null)return;
      const next=Math.min(100,from+Math.floor(Math.max(0,now-start)/32)/4);
      if(next!==position){position=next;update()}
      if(position>=100){pause();return}
      raf=win.requestAnimationFrame(tick);
    };
    raf=win.requestAnimationFrame(tick);
  },{signal});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)pause()},{signal});
  const remove=restore=>{
    if(!active)return;
    active=false;pause();ctl.abort();paintSky.release();el.remove();
    if(restore&&isFocus?.isConnected&&typeof isFocus.focus==='function')isFocus.focus({preventScroll:true});
  };
  const dispose=()=>remove(Boolean(root.activeElement)||el.matches(':focus'));
  const close=()=>{if(!active)return;remove(true);onExit?.()};
  for(const b of buttonList)b.addEventListener('click',()=>{
    if(b.dataset.mode)mode=b.dataset.mode;
    else if(b.dataset.angle)elevation=Number(b.dataset.angle);
    else {pause();position=Number(b.dataset.percent)}
    update();
  },{signal});
  cleanButton.addEventListener('click',()=>{clean=!clean;update()},{signal});
  wideButton.addEventListener('click',()=>{wide=!wide;update()},{signal});
  slider.addEventListener('input',()=>{pause();position=Number(slider.value);update()},{signal});
  root.querySelector('[data-reset]').addEventListener('click',()=>{pause();position=25;elevation=34;mode='light';wide=false;clean=false;update()},{signal});
  closeButton.addEventListener('click',close,{signal});
  root.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();close()}
  },{signal});
  update();host.append(el);if(focus)closeButton.focus({preventScroll:true});
  return Object.freeze({element:el,dispose,diagnostics:()=>Object.freeze({plotRebuilds:scope.rebuilds,skyRebuilds:paintSky.rebuilds})});
}

