// A generated backplate: a dust lane, point spread functions and a cold
// hypothetical TRAPPIST-1e. The palette and cloud motions are artistic.
import {sequence,common} from './relief.mjs';
const {tau,clamp,smooth,lerp}=common;
const seed=sequence(0x3bbd);
const lattice=Float32Array.from({length:256*256},()=>seed()-.5);
function value(x,y){
  const i=Math.floor(x),j=Math.floor(y);
  const u=smooth(x-i),v=smooth(y-j);
  const lo=(j&255)<<8,hi=(j+1&255)<<8,a=i&255,b=i+1&255;
  return lerp(lerp(lattice[lo+a],lattice[lo+b],u),
              lerp(lattice[hi+a],lattice[hi+b],u),v);
}
function fog(x,y,count) {
  let f=0,gain=1;
  for(let i=0;i<count;i++){
    f+=gain*value(x,y);
    const u=1.63*x+1.25*y;
    y=1.63*y-1.25*x;x=u;gain*=.59;
  }
  return f;
}
const bell=x=>1/(1+x*x);
function sky(ctx,w,h){
  const t=ctx.createImageData(w,h),pixels=t.data;
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++){
      const x=i/w,y=j/h,p=(i+j*w)*4;
      const d=y+.92*x-.79;
      const warp=fog(5*x,4*y,5), billow=fog(4*x+warp,6*y,5);
      const band=d+.147*warp+.093*billow;
      const plume=fog(14*x+3.7*warp+billow,10*y+2.3*billow,7);
      const veil=bell(5*band), stars=bell(11*band);
      const tracer=bell((band+.036*plume)*43);
      const q=clamp(.49+plume*.74+warp*.19);
      const density=(.5+q)*veil+stars*(q*1.4+.3)+.61*tracer;
      const shadow=clamp(.64+plume*.53+billow*.24);
      const hot=bell((x-.52)*5)*bell((y-.18)*3);
      const glow=bell(5*(y-.23))*bell(6*(x-.18));
      const small=fog(67*x+plume*5+billow*6,49*y+warp*10,5);
      const cloud=density*(.26+shadow)*(.67+q*.66)*clamp(.66+small*.29, .24, 1.3)*1.34;
      const filaments=bell((band+.053*plume+.03*billow)*83)*shadow;
      pixels[p]=3+cloud*(7+hot*25)+glow*6+filaments*16;
      pixels[p+1]=6+cloud*(17+hot*6)+glow*22+filaments*19;
      pixels[p+2]=11+cloud*(24-hot*8)+glow*23+filaments*26;
      pixels[p+3]=255;
    }
  }
  ctx.putImageData(t,0,0);
}
function glow(ctx,x,y,r,color,level){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [p,a] of [[0,1],[.06,.62],[.24,.17],[.5,.043],[1,0]])
    g.addColorStop(p,'rgba('+color+','+a*level+')');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function stars(ctx,w,h) {
  const rnd=sequence(0x71242);
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  for(let i=0; i<w*h*.012; i++) {
    const x=w*rnd(),y=h*rnd();
    const band=bell((y/h+.92*x/w-.79)*6);
    if(rnd()>.22+.75*band)continue;
    const lum=rnd()**7, u=rnd(), size=(.26+lum*.93)*Math.max(1,w/1900);
    const rgb=u<.61?'181,215,244':u<.86?'248,213,165':'165,229,232';
    ctx.globalAlpha=.25+lum*.67;
    ctx.fillStyle='rgb('+rgb+')';
    ctx.fillRect(x,y,size,size);
    if(lum>.75)glow(ctx,x,y,size*(3+u*4),rgb,.44);
    if(lum>.993){
      glow(ctx,x,y,23,rgb,.34);
      ctx.fillStyle='#fff';ctx.fillRect(x-1,y,3,1);ctx.fillRect(x,y-1,1,3);
    }
  }
  ctx.restore();
}
export function createSky(w,h) {
  const canvas=typeof document==="undefined"?new OffscreenCanvas(w,h):document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{alpha:false});
  const clouds=typeof document==="undefined"?new OffscreenCanvas(w,h):document.createElement("canvas");
  clouds.width=Math.min(w,1152);clouds.height=Math.ceil(h*clouds.width/w);
  sky(clouds.getContext('2d'),clouds.width,clouds.height);
  ctx.drawImage(clouds,0,0,w,h);stars(ctx,w,h);
  return canvas;
}
export function createPlanet(radius) {
  const img=document.createElement('canvas');
  const r=Math.ceil(radius), size=Math.ceil(3*r), origin=size/2;
  img.width=img.height=size;
  const ctx=img.getContext('2d');
  const pixels=ctx.createImageData(size,size),a=pixels.data;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++) {
    const x=(i-origin)/r,y=(origin-j)/r,d=Math.hypot(x,y),p=(i+j*size)*4;
    const z=Math.sqrt(Math.max(0,1-d*d)),sun=.536*x+.774*y-.416*z;
    const edge=Math.max(0,sun+.07),rim=Math.exp(-Math.abs(1-d)*66)*edge**1.65;
    const glow=bell((1-d)*11)*edge;
    if(d>1.) {
      a[p]=112+148*rim;a[p+1]=224+150*rim;a[p+2]=255;
      a[p+3]=clamp(rim*1.22+glow*.36)*255;
      continue;
    }
    // Tilted belts drawn on a sphere, advected by nested eddies.
    const lon=Math.atan2(x*.891-y*.454,z),lat=Math.asin(y*.891+x*.454);
    const u=lon*3.5,v=lat*4.5;
    const warp=fog(u,v,5), eddy=fog(1.7*u+.8*warp,1.3*v+warp,5);
    const cloud=fog(u*3+eddy+5*warp,7*v+eddy*4+warp*3,7);
    const streak=clamp(.53+warp*.53+cloud*.95+.27*eddy);
    const ice=Math.pow(streak,2),lit=Math.sqrt(Math.max(0,sun))*smooth(clamp(sun*7));
    const edgeGlow=Math.pow(1-z,5)*edge;
    a[p]   =3 + lit*(8+ice*184)+rim*218+55*edgeGlow+18*glow;
    a[p+1] =8 + lit*(70+ice*158)+rim*242+129*edgeGlow+44*glow;
    a[p+2] =15 + lit*(91+ice*131)+rim*244+192*edgeGlow+61*glow;
    a[p+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  return img;
}
export function beacon(ctx,x,y,scale=1){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.globalCompositeOperation='lighter';
  glow(ctx,0,0,275,'255,139,66',.59);
  glow(ctx,0,0,81,'255,182,93',.92);
  glow(ctx,0,0,22,'255,235,192',1.);
  ctx.fillStyle='#fff4e2';ctx.beginPath();ctx.arc(0,0,4,0,tau);ctx.fill();
  ctx.save();ctx.scale(6,.18);glow(ctx,0,0,72,'255,170,106',.36);ctx.restore();
  for(let i=0;i<3;i++) {
    ctx.rotate(Math.PI/3);
    ctx.save();ctx.scale(1.4,.027);glow(ctx,0,0,70,'255,224,190',.73);ctx.restore();
  }
  ctx.restore();
}
