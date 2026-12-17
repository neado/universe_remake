import {drawRock} from './fallback.mjs';
import {createSky, createPlanet, beacon} from './sky.mjs';
import {createTerrain} from './terrain.mjs';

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

function parent(ctx,x,y,r,field) {
  const size=Math.ceil(r);
  if(!field.planets)field.planets=new Map();
  if(!field.planets.has(size)){
    if(field.planets.size>=3)field.planets.clear();
    field.planets.set(size,createPlanet(size));
  }
  ctx.drawImage(field.planets.get(size),x-1.5*r,y-1.5*r,3*r,3*r);
}

function orbit(ctx,x,y,r,percent,field) {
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
  parent(ctx,x,y,.12*r,field);
  radial(ctx,tx,ty,18,[[0,color],[1,color+'00']]);ctx.fillStyle='#f5fff8';circle(ctx,tx,ty,4.2);ctx.fill();
  label(ctx,tx+9,ty-10,'Eos',color);
  label(ctx,x,y+r*.13+13,'TRAPPIST-1e','#d4e1ec','center');
  label(ctx,x,y+r*.45+18,'0.40–0.45 Rʜ',amber,'center');
  label(ctx,x,y-r*.87,'Rʜ ≈ '+Math.round(result.hill/100)*100+' km',muted,'center');
}

export function pixelSize(rect){
  const {width:w,height:h}=rect;
  const density=Math.min(1.5,devicePixelRatio||1,2400/w,1500/h);
  return {width:Math.ceil(w*density),height:Math.ceil(h*density),density};
}
export function paint(canvas,field,state) {
  const rect=canvas.getBoundingClientRect();
  const w=rect.width,h=rect.height;
  if (!w||!h) return;
  const {width,height,density}=pixelSize(rect);
  // Reassigning the same width/height discards the visible 2D backing
  // store. On some compositors repeated slider redraws then become black.
  if (canvas.width!==width || canvas.height!==height) {
    canvas.width=width; canvas.height=height;
  }
  const ctx=canvas.getContext('2d',{willReadFrequently:true,alpha:false});
  ctx.resetTransform();
  const phone=w<700, chart=state.view==='orbit', map=state.view==='map';
  const x=phone?w*.51:w*.673, y=phone?h*.365:h*.484;
  const flyby=state.view==='flyby';
  const radius=Math.max(10,Math.min(phone?w*.36:w*.25,h*(phone?.215:.32)));
  if(!field.sky||field.sky.width!==canvas.width||field.sky.height!==canvas.height)
    field.sky=createSky(canvas.width,canvas.height);
  ctx.drawImage(field.sky,0,0);
  ctx.scale(density,density);
  if(chart) {
    canvas.dataset.engine='diagram';
    orbit(ctx,x,y,Math.min(w*(phone?.415:.26),h*(phone?.215:.32)),state.percent,field);
    return;
  }
  if (!map) {
    const mx=phone?w*.185:w*.192,my=phone?h*.153:flyby?h*.178:h*.264;
    const mr=Math.min(w*.124,h*(flyby?.106:.147));
    parent(ctx,mx,my,mr,field);
    beacon(ctx,mx+mr*.845,my-mr*.55,phone?.47:mr/147);
  }
  const r=map?Math.min(w*(phone?.421:.268),h*.43):radius*state.zoom;
  const flyRadius=r*1.65;
  const fx=flyby?(phone?w*.56:w*.706)+.09*flyRadius:x;
  const fy=flyby?(phone?h*.35:h*.54)+.76*flyRadius:y;
  const params={x:fx*density,y:fy*density,r:(flyby?flyRadius:r)*density,longitude:state.longitude,flyby,
    light:state.light, channel:state.view, rectangular:map};
  if(!map&&field.renderer===undefined){
    try {field.renderer=createTerrain(field);} catch {field.renderer=null;}
  }
  const drawn=!map&&field.renderer?.draw(ctx,params);
  if(!drawn)drawRock(ctx,field,{...params,x:x*density,y:y*density,r:r*density});
  canvas.dataset.engine=drawn?'mesh':map?'map':'fallback';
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
