import { dot, station, rad } from './ranging.js';

// name, subtitle, azimuth, latitude, roll, disc radius (fraction of height),
// center X/Y or surface feature to track, calibrator phase
export const shots = [
  ['双弧初见','戴森外轨 · 冰巨星全景',12,21,22,.352,[.556,.463],18],
  ['环影','南半球 · 密环投影',-43,-14,-27,.738,[.555,.296],61],
  ['极光帘','北极夜面 · 磁极光带',112,51,-27,.624,[.58,.54],94],
  ['失联侧','背光面 · 暗环遮掩',133,-19,31,.408,[.549,.463],180],
  ['掠环','环面上方 · 冰粒分带',-75,4.2,-12,.24,[.54,.426],257],
  ['风眼','北纬云带 · 涡旋核心',-28,16,51,1.39,[.516,.48],290],
  ['中继站','近景 · 放大示意',28,9,32,1.05,station,330],
  ['冰冠','北极上空 · 迎光弧',-132,79,-52,.369,[.541,.456],103],
];
export function camera(view,w,h) {
  const a=view.az*rad, b=view.lat*rad, r=view.roll*rad;
  const sa=Math.sin(a), ca=Math.cos(a), sb=Math.sin(b), cb=Math.cos(b);
  const R=[ca,0,-sa], U=[-sa*sb,cb,-ca*sb], eye=[sa*cb,sb,ca*cb];
  const right=R.map((x,i)=>x*Math.cos(r)-U[i]*Math.sin(r));
  const up=U.map((x,i)=>x*Math.cos(r)+R[i]*Math.sin(r));
  const radius=view.size*Math.min(h,w/.94);
  const target=view.target;
  let cx=target[0]*w, cy=target[1]*h;
  if(target.length===3) {
    cx=w*.50-dot(target,right)*radius;
    cy=h*.45+dot(target,up)*radius;
  }
  return { right,up,eye,cx,cy,radius };
}

function glow(ctx,x,y,r,c) {
  const light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,c);
  light.addColorStop(1,'#5696ff00');
  ctx.fillStyle=light; ctx.fillRect(x-r,y-r,r*2,r*2);
}
function wing(ctx) {
  const shell=new Path2D('M 8 -5 C 22 -42 74 -41 95 11 C 72 -19 51 -18 21 4 L 8 0 Z');
  ctx.fillStyle='#0c1f34'; ctx.translate(0,6); ctx.fill(shell); ctx.translate(0,-6);
  const pearl=ctx.createLinearGradient(4,0,87,-20);
  ['#376986','#fafdf9','#9bcde3','#425c80','#fff1c8'].forEach((c,i)=>pearl.addColorStop(i/4,c));
  ctx.fillStyle=pearl; ctx.fill(shell);
  ctx.strokeStyle='#edd09a'; ctx.lineWidth=1.2; ctx.stroke(shell);
  ctx.save(); ctx.clip(shell);
  for(let i=14;i<88;i+=4) {
    ctx.strokeStyle=i%12===2?'#2a485eaa':'#16365766';
    ctx.lineWidth=i%12===2?.75:.3;
    ctx.beginPath();ctx.moveTo(i,-37);ctx.lineTo(i-15+i*.27,15);ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle='#78ffff'; ctx.lineWidth=1.1;
  ctx.stroke(new Path2D('M 13 3 Q 58 -29 86 7'));
  ctx.strokeStyle='#f3c877'; ctx.lineWidth=.65;
  ctx.stroke(new Path2D('M 12 -22 Q 64 -69 102 8 M 22 7 Q 52 -18 80 9'));
  glow(ctx,95,11,19,'#40fff8');
  ctx.fillStyle='#fff';ctx.fillRect(94,10,2,2);
}

// Non-scale relay glyph, at its actual projected position. Suppress when occulted.
export function relay(ctx,cam) {
  const { eye, right, up, cx, cy, radius }=cam;
  ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  const x=dot(station,right), y=dot(station,up);
  if (dot(station,eye)<0 && x*x+y*y<=1) return;
  if (eye[1]<0) {
    const r=Math.hypot(...station.map((v,i)=>v-eye[i]*station[1]/eye[1]));
    if (r>1.17 && r<2.05) return;
  }
  ctx.save(); ctx.translate(cx+x*radius,cy-y*radius);
  const size=radius*.00161;
  ctx.scale(size,size);
  ctx.rotate(-Math.atan2(up[0],right[0])+.24);
  glow(ctx,0,0,62,'#003b88cb');
  wing(ctx);
  ctx.save(); ctx.rotate(Math.PI); wing(ctx); ctx.restore();
  ctx.strokeStyle='#ffe4a7';ctx.lineWidth=.9;
  for (const r of [15,19,24]) {
    ctx.beginPath();ctx.ellipse(0,0,r,r*.49,-.28,0,Math.PI*2);ctx.stroke();
  }
  ctx.strokeStyle='#163a5b';ctx.lineWidth=3;
  ctx.beginPath(); ctx.moveTo(0,-32);ctx.lineTo(0,32);ctx.stroke();
  ctx.strokeStyle='#f8c979';ctx.lineWidth=1;ctx.stroke();
  ctx.beginPath(); ctx.arc(0,0,12,0,Math.PI*2);ctx.fillStyle='#112f48';ctx.fill();ctx.stroke();
  ctx.globalCompositeOperation='lighter';glow(ctx,0,0,32,'#40baff');glow(ctx,0,0,13,'#92fff9');
  glow(ctx,0,0,7,'#ffffff');
  ctx.fillStyle='#d6ffffbd';ctx.fillRect(-48,-.5,96,.75);
  ctx.restore();
}
