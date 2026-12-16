import { normalDepth, ringMu, RING_MODEL } from './model.js';

const mix=(a,b,t)=>a+(b-a)*t;
const clamp=x=>Math.min(1,Math.max(0,x));
const wave=(x,y)=>.53*Math.sin(18.3*x+12.8*y)+.29*Math.cos(36.3*x-24.1*y)+.18*Math.sin(98*x+53*y);
const center=(w,h)=>[w*.47,h*.50,Math.min(w/7.7,h/4.96)];
const background=(xn,yn)=>Math.exp(-4.2*xn*xn-5.0*yn*yn);
const abscissa=r=>Math.max(0, Math.min(1,(r-RING_MODEL.minRadius)/(RING_MODEL.maxRadius-RING_MODEL.minRadius)));

// A local projected sightline illustration. It is not the game planet texture
// or a reconstruction of Cassini images; reflected ring display color is not T.
export function ringArt(ctx,angle) {
  const {width:w,height:h}=ctx.canvas;
  const [cx,cy,s]=center(w,h), mu=ringMu(angle);
  const im=ctx.createImageData(w,h), px=im.data;
  const rows=new Float32Array(1500);
  for(let i=0;i<rows.length;i++)rows[i]=normalDepth(i/430);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i-cx)/s,y=(j-cy)/s, yr=y/mu, r=Math.hypot(x,yr);
    const k=(j*w+i)*4;
    const g=background(x*.36,y*.45);
    let R=6+9*g,G=10+11*g,B=20+22*g;
    const d=x*x+y*y;
    const planet=d<1.008;
    if(planet){
      const z=Math.sqrt(Math.max(0,1-d));
      const sun=clamp(.53*z-.54*x-.34*y);
      const bands=Math.sin(y*20+x*.96+.6*wave(x,y));
      const curls=wave(x*.9+.13*bands,y*1.63);
      const cloud=clamp(.48+.17*bands+.27*curls);
      const limb=Math.max(0,1-z)*Math.max(.04,sun)*.26;
      const exposure=.23+1.08*sun;
      const rim=clamp((1.008-d)*98);
      R=mix(R,(88+104*cloud)*exposure+121*limb,rim);
      G=mix(G,(79+110*cloud)*exposure+120*limb,rim);
      B=mix(B,(137+106*cloud)*exposure+180*limb,rim);
    }
    if(r<2.36&&r>1.20&&(!planet||y>0)){
      const ri=r*430, m0=Math.floor(ri), op=mix(rows[m0],rows[m0+1],ri-m0);
      const tint=.55+.43*Math.sin(3*r);
      // Display only approximate reflected color, not measured transmission.
      const soft=.58+.32*Math.sin(101*r+.3)+.10*Math.sin(289*r);
      const darkness=x>.2&&yr<.1? .84+.15*clamp(Math.abs(yr)*.62):1;
      const alpha=clamp((1-Math.exp(-op/(.34+.67*mu)))*darkness);
      const band=.59+.41*soft;
      R=mix(R,(133+71*tint)*band*darkness,alpha);
      G=mix(G,(126+84*tint)*band*darkness,alpha);
      B=mix(B,(163+57*tint)*band*darkness,alpha);
    }
    px[k]=R;px[k+1]=G;px[k+2]=B;px[k+3]=255;
  }
  ctx.putImageData(im,0,0);
  const rand=i=>{const n=Math.sin(i*53.618+7.3)*14753.311;return n-Math.floor(n);};
  for(let i=0;i<99;i++){
    const x=w*rand(3*i),y=h*rand(3*i+2);
    // Don't make background decoration appear in front of the planet or discs.
    if(Math.hypot((x-cx)/s,(y-cy)/(s*mu))<2.39||Math.hypot(x-cx,y-cy)<1.05*s)continue;
    const glow=rand(3*i+1);
    ctx.fillStyle='rgba(182,208,241,'+(.16+.48*glow)+')';
    ctx.fillRect(x,y,glow>.89?2:1,glow>.89?2:1);
  }
}

export function samplePoint(art,radius){
  const [cx,cy,s]=center(art.width,art.height);
  return {x:100*(cx+s*radius)/art.width,y:100*cy/art.height,depth:normalDepth(radius)};
}

export const chartX=r=>36+abscissa(r)*548;
export const chartY=t=>119-clamp(t)*98;
