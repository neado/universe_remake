import { clamp } from './model.mjs';
import { colors } from './terrain.mjs';

// One background plate: an imagined inclined disk. No lensing solution is implied.
function sky(ctx,w,h) {
  let seed=1048576;
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const tau=2*Math.PI;
  function halo(x,y,r,rgb,a) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba('+rgb+','+a+')');
    g.addColorStop(.38,'rgba('+rgb+','+a*.26+')');
    g.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  ctx.save();
  ctx.fillStyle='#03060d'; ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='lighter';
  halo(w*.86,h*.18,w*.45,'39,83,123',.33);
  halo(w*.22,h*.62,w*.52,'153,40,9',.29);
  for(let n=0;n<w*h/540;++n) {
    const x=rng()*w,y=rng()*h,r=rng()**14*1.5+.27;
    ctx.fillStyle='rgba(209,234,255,'+(.23+.68*rng())+')';
    ctx.fillRect(x,y,r,r);
    if (r>1.58) halo(x,y,r*5,'150,197,255',.38);
  }
  ctx.translate(.178*w,.44*h); ctx.rotate(-.278);
  const r=Math.min(.072*w,h*.129);
  halo(0,0,r*5,'211,72,18',.5);
  for (let i=0;i<1450;i++) {
    const d=.1+Math.pow(rng(),1.7);
    const x=(rng()-.34)*w*1.67;
    const y=(rng()-.5)*r*d*1.7;
    halo(x,y,r*(.025+.43*rng()),'227,114,60',.018+.027*rng());
  }
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='#02030a';ctx.beginPath();ctx.arc(0,0,r,tau,0,true);ctx.fill();
  ctx.globalCompositeOperation='lighter';
  // Distant orbit caustic and two thin arcs of incandescent dust.
  for(let k=0;k<210;++k) {
    const t=rng(), R=r*(1+t*t*.54);
    const brightness=(1-t)**2;
    ctx.beginPath();
    ctx.ellipse(0,0,R,R*.989,0,.16+rng()*.08,tau-.10);
    ctx.lineWidth=.35+rng()*.85;
    ctx.strokeStyle='rgba(255,127,64,'+(.007+.038*brightness)+')';
    ctx.stroke();
  }
  for(let k=0;k<136;++k) {
    const t=.09+rng(), R=r*(1.38+t**2*4.6);
    ctx.beginPath();
    ctx.ellipse(0,0,R,R*.103,0,0,Math.PI);
    ctx.strokeStyle='rgba(255,170,86,'+(.01+.118*(1-t)**2)+')';
    ctx.lineWidth=.4+rng();
    ctx.stroke();
  }
  for (let k=0;k<1600;k++) {
    const angle=rng()*tau;
    const d=1.04+.84*(rng()**2);
    const x=r*d*Math.cos(angle), y=r*d*Math.sin(angle);
    const dust=rng();
    if (d<1.08 || y<0) halo(x,y,r*(.01+dust*.16),'248,124,54',.025+.028*dust);
    halo(x*2.7,y*.20,r*(.01+dust*.16),'249,141,74',.024+.029*dust);
  }
  ctx.restore();
}
function layer(canvas) {
  const out=canvas.ownerDocument.createElement('canvas');
  out.width=canvas.width; out.height=canvas.height;
  return out;
}

export function render(canvas,t,mode) {
  const {width:w,height:h,cx,cy,scale,depth,relief,field,rock}=t;
  canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext('2d',{alpha:false});
  const globe=layer(canvas), glow=layer(canvas);
  const base=globe.getContext('2d'), fire=glow.getContext('2d');
  const surface=base.createImageData(w,h), heat=fire.createImageData(w,h);
  const rgb=surface.data, bloom=heat.data;
  const lut=mode ? colors(mode) : null;
  if (!mode) sky(ctx,w,h);
  else {ctx.fillStyle='#050814';ctx.fillRect(0,0,w,h);}
  for(let j=0;j<h;++j) for(let i=0;i<w;++i) {
    const k=j*w+i, p=k*4, z=depth[k];
    if(!z) continue;
    const f=field[k], r=rock[k];
    rgb[p+3]=255;
    if (lut) {
      const c=lut[Math.round(Math.cbrt(f)*4096)];
      rgb[p]=c[0];rgb[p+1]=c[1];rgb[p+2]=c[2];
      continue;
    }
    const x=(i-cx)/scale, y=(j-cy)/scale;
    const dx=relief[k]-(relief[k-1]??relief[k]);
    const dy=relief[k]-(relief[k-w]??relief[k]);
    const slope=(dx*1.44+dy*.82)*Math.min(7,2.75+scale*.001);
    const rim=(1-z)**3;
    const key=clamp(-x*.92-y*.47+.19*z);
    const fill=clamp(x*.6-y*.66);
    const texture=(.38+r*.81)*(1.1+relief[k]);
    const light=texture*(.14+1.01*key+.46*fill)*clamp(.38+slope);
    const cool=fill*light;
    const ember=Math.sqrt(f)*(.58+.42*z);
    rgb[p]= 6 + light*101+key*rim*202 + fill*rim*41 + 426*ember;
    rgb[p+1]= 9 + light*69+cool*38 + key*rim*85 + fill*rim*127 + 218*ember**1.4;
    rgb[p+2]= 15 + light*71+cool*99 + key*rim*48 + fill*rim*229 + 125*f*f;
    bloom[p]=255*clamp(ember*2.1);
    bloom[p+1]=132*f;
    bloom[p+2]=21*f;
    bloom[p+3]=255;
  }
  base.putImageData(surface,0,0);
  ctx.drawImage(globe,0,0);
  if (!mode) {
    fire.putImageData(heat,0,0);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const [radius,alpha] of [[1.9,.73],[7,.72],[27,.69],[61,.53]]) {
      ctx.filter='blur('+radius+'px)';
      ctx.globalAlpha=alpha;ctx.drawImage(glow,0,0);
    }
    ctx.restore();
  }
}
