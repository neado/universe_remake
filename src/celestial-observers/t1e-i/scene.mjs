import {drawRock, sequence} from './relief.mjs';

const tau = Math.PI*2;
const AU_KM = 149597870.7;
const HOST = Object.freeze({massEarth:.692, axisAU:.02925, periodDays:6.1});
export function model(percent) {
  if (!Number.isFinite(percent) || percent < 25 || percent > 65) throw new RangeError('Trial radius: 25–65% of Hill radius');
  // Circular, coplanar, massless test satellite; not a survival prediction.
  const hill = HOST.axisAU * AU_KM * Math.cbrt(HOST.massEarth / (3*.09*332946));
  const distance = hill * percent/100;
  const hours = tau * Math.sqrt(distance ** 3 / (398600.44*HOST.massEarth)) / 3600;
  return {hill, distance, hours, zone: percent < 40 ? 'inner' : percent <= 45 ? 'edge' : 'outer'};
}
const ink='#a5ece0', muted='#91a7bc', amber='#ffbd87';
function circle(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,tau);}
function radial(ctx,x,y,r,colors) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for (const [v,color] of colors) g.addColorStop(v,color);
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function label(ctx,x,y,s,color=muted,align='left') {
  ctx.fillStyle=color;ctx.textAlign=align;
  ctx.font='12px ui-monospace, monospace';ctx.fillText(s,x,y);
}

function stars(ctx,w,h) {
  const rand=sequence(71142);
  ctx.fillStyle='#050910';ctx.fillRect(0,0,w,h);
  radial(ctx,w*.16,h*.13,w*.79,[[0,'#163044'],[.48,'#0d1b2e'],[1,'#05091000']]);
  radial(ctx,w*.85,h*.69,w*.6,[[0,'#271a25'],[.65,'#17132188'],[1,'#05091000']]);
  for (let i=0; i<w*h*.00155; i++) {
    const x=w*rand(),y=h*rand(),size=.31+rand()**6*1.08;
    ctx.globalAlpha=.24+rand()*.67;
    ctx.fillStyle=i%9===0?'#ffcfac':'#d7e7fc';
    circle(ctx,x,y,size);ctx.fill();
    if (i%93===0) radial(ctx,x,y,4,[[0,'#9aeaffcd'],[1,'#5189d600']]);
  }
  ctx.globalAlpha=1;
}

// Mother planet: an illustrative cloud/ocean palette, not a colour measurement.
function parent(ctx,x,y,r) {
  ctx.save();ctx.translate(x,y);ctx.rotate(-.32);
  radial(ctx,0,0,r*1.8,[[0,'#51abce91'],[.55,'#339fe149'],[.65,'#2861bd25'],[1,'#247ad100']]);
  circle(ctx,0,0,r);ctx.clip();ctx.fillStyle='#1b527b';ctx.fillRect(-r,-r,r*2,r*2);
  const rand=sequence(12998);
  for(let i=0;i<3800;i++){
    const v=rand()*2-1,u=rand()*2-1;
    const band=Math.sin(12*u+Math.sin(v*8)*1.5+Math.cos(u*6))*Math.sin(13*v+3*u);
    const a=.12+.26*rand()+.31*band;
    if(a<.18)continue;
    ctx.globalAlpha=a;ctx.fillStyle=i%3?'#a0d9f7':'#78d4ca';
    ctx.beginPath();ctx.ellipse(u*r,v*r,r*(.004+.088*rand()),r*(.002+.013*rand()),.21*Math.sin(u*8+3*v),0,tau);ctx.fill();
  }
  ctx.globalAlpha=1;
  const dark=ctx.createRadialGradient(.42*r,.51*r,.04*r,.42*r,.51*r,r*1.68);
  dark.addColorStop(0,'#070d1a');dark.addColorStop(.58,'#081023f9');dark.addColorStop(.72,'#0a142988');
  dark.addColorStop(.89,'#b8ecff18');dark.addColorStop(1,'#bdedffce');ctx.fillStyle=dark;ctx.fillRect(-r,-r,r*2,r*2);
  radial(ctx,0,0,r,[[0,'#6fc7ff00'],[.9,'#6fc7ff00'],[.98,'#77cbff26'],[1,'#aaebff88']]);
  ctx.restore();
}

function orbit(ctx,x,y,r,percent) {
  const result=model(percent), q=percent/100;
  // Distances are scaled relative to R_H; marker and parent disk are illustrative.
  ctx.lineWidth=1;
  for(const f of [.25,.4,.45,.65,1]){
    ctx.setLineDash(f===.4||f===.45?[]:[2,6]);
    circle(ctx,x,y,r*f);ctx.strokeStyle=f===.4||f===.45?'#e8a660a8':'#90bcd663';ctx.stroke();
  }
  ctx.setLineDash([]);
  circle(ctx,x,y,.425*r);ctx.strokeStyle='#ffac5b20';ctx.lineWidth=.05*r;ctx.stroke();
  for(let i=0;i<72;i++){
    const a=i*tau/72;
    ctx.strokeStyle='#6c94ad88';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));
    ctx.lineTo(x+r*Math.cos(a)*(i%6?1.012:1.032),y+r*Math.sin(a)*(i%6?1.012:1.032));ctx.stroke();
  }
  const color=result.zone==='inner'?ink:amber;
  ctx.lineWidth=1.5;ctx.strokeStyle=color;circle(ctx,x,y,q*r);ctx.stroke();
  const tx=x+q*r*Math.cos(-.64),ty=y+q*r*Math.sin(-.64);
  ctx.lineWidth=1;ctx.setLineDash([4,3]);
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();ctx.setLineDash([]);
  parent(ctx,x,y,.12*r);
  radial(ctx,tx,ty,18,[[0,color],[1,color+'00']]);ctx.fillStyle='#f5fff8';circle(ctx,tx,ty,4.2);ctx.fill();
  label(ctx,tx+9,ty-10,'Eos',color);
  label(ctx,x,y+r*.13+13,'TRAPPIST-1e','#d4e1ec','center');
  label(ctx,x,y+r*.45+18,'0.40–0.45 Rʜ',amber,'center');
  label(ctx,x,y-r*.87,'Rʜ ≈ '+Math.round(result.hill/100)*100+' km',muted,'center');
}

export function paint(canvas,field,state) {
  const rect=canvas.getBoundingClientRect();
  const w=rect.width,h=rect.height;
  if (!w||!h) return;
  const density=Math.min(1.5,devicePixelRatio||1,1650/w,1500/h);
  canvas.width=Math.ceil(w*density);canvas.height=Math.ceil(h*density);
  const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false});
  const phone=w<700, chart=state.view==='orbit', map=state.view==='map';
  const x=phone?w*.5:w*.665, y=phone?h*.365:h*.456;
  const radius=Math.max(10,Math.min(phone?w*.36:w*.25,h*(phone?.215:.32)));
  ctx.scale(density,density);stars(ctx,w,h);
  if(chart) {
    orbit(ctx,x,y,Math.min(w*(phone?.415:.26),h*(phone?.215:.32)),state.percent);
    return;
  }
  if (!map) {
    const mx=phone?w*.132:w*.175, my=phone?h*.19:h*.29;
    const mr=Math.min(w*.083,h*.106);
    parent(ctx,mx,my,mr);
    if(!phone && state.zoom<1.8)label(ctx,mx,my+mr+22,'TRAPPIST-1e  /  示意','#93b1c6','center');
    if(state.zoom<=1.06&&!phone) {
      ctx.lineWidth=1;ctx.strokeStyle='#a1bbce55';
      for(let i=0;i<120;i++) {
        const a=i*tau/120;
        ctx.beginPath();ctx.moveTo(x+Math.cos(a)*radius*1.25,y+Math.sin(a)*radius*1.16);
        ctx.lineTo(x+Math.cos(a)*radius*(i%10?1.26:1.287),y+Math.sin(a)*radius*(i%10?1.17:1.197));ctx.stroke();
      }
    }
  }
  const r=map?Math.min(w*(phone?.421:.268),h*.43):radius*state.zoom;
  drawRock(ctx,field,{x:x*density,y:y*density,r:r*density,longitude:state.longitude,
    light:state.light, channel:state.view, rectangular:map});
  if(map) {
    const rw=r*1.13, rh=r*.565;
    ctx.strokeStyle='#dceafa66';ctx.lineWidth=1;ctx.setLineDash([3,6]);
    for(let i=-4;i<=4;i++){
      ctx.beginPath();ctx.moveTo(x+i*rw/4,y-rh);ctx.lineTo(x+i*rw/4,y+rh);ctx.stroke();
      if(i%2===0) label(ctx,x+i*rw/4,y+rh+19,((state.longitude+i*45+540)%360-180)+'°',muted,'center');
    }
    for(let i=-2;i<=2;i++){
      ctx.beginPath();ctx.moveTo(x-rw,y+i*rh/2);ctx.lineTo(x+rw,y+i*rh/2);ctx.stroke();
    }
    ctx.setLineDash([]);
    label(ctx,x-rw,y-rh-14,'+90°  /  北','#d6e3ef');
    label(ctx,x+rw,y-rh-14,'等距圆柱投影',muted,'right');
  }
}
