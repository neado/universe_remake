import { dot, station, trace } from './ranging.js';

// Scientific overlay, not visible light. The chord is an orthographic
// projection registered to the instrument's camera, including the far side.
export function echo(ctx,cam,signal,progress=null) {
  const {right,up,cx,cy,radius}=cam;
  const {end,nearest,reach}=trace(signal);
  const project=p=>[cx+radius*dot(p,right),cy-radius*dot(p,up)];
  const [x,y]=project(station), [ex,ey]=project(end);
  const color=signal.visible?'#7afef4':'#ff966f';
  const u=Math.max(.82, Math.min(1.75,ctx.canvas.height/804));
  const glow=(x0,y0,r,tint)=>{
    const g=ctx.createRadialGradient(x0,y0,0,x0,y0,r);
    g.addColorStop(0,'#ffffff');g.addColorStop(.15,tint);g.addColorStop(1,tint+'00');
    ctx.fillStyle=g;ctx.fillRect(x0-r,y0-r,2*r,2*r);
  };
  ctx.save();
  ctx.lineCap='round';
  const path=new Path2D();
  path.moveTo(x,y);path.lineTo(ex,ey);
  ctx.lineWidth=5*u;ctx.strokeStyle='#04132391';ctx.stroke(path);
  ctx.lineWidth=1.7*u;ctx.strokeStyle=color;
  ctx.shadowColor=color;ctx.shadowBlur=9*u;ctx.stroke(path);ctx.shadowBlur=0;
  // A lost signal stops on the *near* intersection with the reference sphere.
  // The cyan lozenge on a successful path marks its point of closest approach.
  const [ax,ay]=project(signal.visible?nearest:end);
  glow(x,y,7*u,'#ffe5aa');
  glow(ex,ey,13*u,color);
  ctx.beginPath();
  if(signal.visible) {
    ctx.moveTo(ax-7*u,ay);ctx.lineTo(ax,ay-7*u);
    ctx.lineTo(ax+7*u,ay);ctx.lineTo(ax,ay+7*u);ctx.closePath();
  } else {
    ctx.moveTo(ax-8*u,ay-8*u);ctx.lineTo(ax+8*u,ay+8*u);
    ctx.moveTo(ax+8*u,ay-8*u);ctx.lineTo(ax-8*u,ay+8*u);
  }
  ctx.lineWidth=4*u;ctx.strokeStyle='#071531';ctx.stroke();
  ctx.lineWidth=2*u;ctx.strokeStyle=color;ctx.stroke();
  if(progress!==null) {
    const t=progress/reach;
    glow(x+(ex-x)*t,y+(ey-y)*t,17*u,'#f5fbff');
  }
  ctx.restore();
}
