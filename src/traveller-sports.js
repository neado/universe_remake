// Ground traversal is opt-in on the Earth lawn. The six time-trial pads and
// the low-gravity worlds retain their own jump tuning.
const clamp = (v,a,b) => Math.max(a,Math.min(v,b));
const damp = (a,b,k,dt) => a+(b-a)*(1-Math.exp(-k*dt));
export const TRAINING = { x:-17, z:-4.4, range:1.2, name:'西侧训练道', type:'farm', stop:{x:-17,z:-4.4} };
export function trainingCourse(ground) {
  const blocks = [[-17,-8.5,.84,.92,'vault'],[-17,-15,1.55,2.25,'grip']];
  const pads = blocks.map(([x,z,r,h,kind])=>({x,z,r,y:ground(x,z)+h,h,kind}));
  const wall = {x:-18.28,z:-22.5,half:4.65,top:ground(-18.28,-22.5)+3.9};
  const solids = pads.map(p=>({...p,yMin:p.y-p.h-1.5,yMax:p.y-.02}));
  for(let i=-8;i<=8;i++) solids.push({x:wall.x,z:wall.z+i*.55,r:.30,yMin:wall.top-7,yMax:wall.top,kind:'wall'});
  return {pads,solids,wall};
}

export function resetSport(m) {
  m.skating=m.wing=m.duck=false;
  m.ski=m.glide=m.carve=m.crouch=m.wall=m.roll=m.rollLeft=m.rollQueue=m.wallLeft=m.wallLock=0;
  m.traverse=null;
  m.airKick=m.pushOff=m.brake=m.touchdown=0;
  m.braking=false;
  m.grab=m.hang=m.noteTime=0;
  m.note=''; m.forecast=null; m.trick=false;
}
export function toggleGear(m, player) {
  if (!m.outdoor || m.traverse || m.wallLeft > 0 || m.rollLeft>0) return;
  if (m.airborne) {
    m.skating=m.trick=false;
    m.wing=!m.wing && m.energy>3;
    if (m.wing) {
      m.dashLeft=m.slideLeft=m.rollQueue=0;
      player.jetpackVel=Math.min(player.jetpackVel,1.8);
    }
  } else {
    m.skating=!m.skating;
    m.duck=false;
    m.dashLeft=m.slideLeft=m.rollLeft=0;
    if (m.skating && m.speed < 2) {
      m.vx=-Math.sin(player.yaw)*4;
      m.vz=-Math.cos(player.yaw)*4;
    }
  }
}

// Sample the current ballistic path. Only show a short prediction during
// descent, and suppress it if the path crosses an obstacle or changes mode.
export function forecastLanding(p,m,floor,pads,obstacles,g) {
  if (!m.airborne || p.jetpackVel>=0 || p.jetpacking || m.wing || m.wallLeft || m.traverse) return null;
  const y=floor(p.x,p.z)+p.jetpackHeight;
  let last=y;
  for (let step=1;step<=15;step++){
    const time=step*.05;
    const x=p.x+time*m.vx, z=p.z+time*m.vz;
    const h=y+p.jetpackVel*time-.5*g*time*time;
    let support=floor(x,z), pad=null;
    for(const a of pads){
      if (last>=a.y-.07 && a.y>support && (a.x-x)**2+(a.z-z)**2<=a.r*a.r) {
        support=a.y;
        pad=a;
      }
    }
    for(const o of obstacles??[]){
      if(pad && o.kind===pad.kind && o.x===pad.x && o.z===pad.z) continue;
      if(h<o.yMax && last+1.78>o.yMin && (o.x-x)**2+(o.z-z)**2<(o.r+.44)**2) return null;
    }
    if(h<=support) return {x,z,y:support,time,pad};
    last=h;
  }
  return null;
}

export function sportContact(m,pad) {
  if (m.hang>.18) {
    m.note=m.skating ? (m.trick ? '腾板抓板' : '平稳落板') : m.rollLeft ? '受身缓冲' :
      pad ? '落台成功' : m.touchdown>13 ? '重落' : m.touchdown<4 ? '轻落' : '平稳落地';
    m.noteTime=.84;
  }
  m.trick=false;
  m.hang=0;
}

// Signed grade, aerodynamic drag and braking work on actual ground speed.
// Lateral pressure changes heading gradually, counter-steering sheds speed.
export function coast(p,m,held,dt,ground,glide) {
  const speed=Math.hypot(m.vx,m.vz);
  const turn=Number(held.has('KeyD'))-Number(held.has('KeyA'));
  const front=held.has('KeyW'), brake=held.has('KeyS');
  const heading=speed>.3 ? Math.atan2(-m.vx,-m.vz) : p.yaw;
  const diff=p.yaw-heading;
  const assist=clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-.8,.8);
  const steer=(glide?1.48:clamp(2.25-speed*.042,.95,2.25))*turn;
  const a=heading+dt*(turn ? -steer : assist*(front ? 2.9 : .85));
  const nx=-Math.sin(a), nz=-Math.cos(a);
  const grade=glide ? 0 : clamp((ground(p.x+nx*.45,p.z+nz*.45)-ground(p.x-nx*.45,p.z-nz*.45))/.9,-1.1,1.1);
  const drag=.012*speed*speed+.88+Math.abs(turn)*speed*.13;
  const v=glide ? damp(speed,brake?5.5:front?16:11,2.8,dt) :
    clamp(speed+dt*((front ? 9 : 0)-grade*21-drag-(brake?19:0)),0,28);
  if (!brake && !front && speed<.2 && grade>-.08 && !glide) { m.vx=m.vz=0; }
  else { m.vx=nx*v; m.vz=nz*v; }
  if (turn) p.yaw-=dt*steer;
  m.carve=damp(m.carve,turn*clamp(speed/9,0,1),9,dt);
  m.braking=brake && v>.4;
  if (glide) {
    p.jetpackVel=damp(p.jetpackVel,front?-3.45:-2.2,6,dt);
    m.energy=Math.max(0,m.energy-dt*5.5);
    if (m.energy<.5) m.wing=false;
  }
}

export function startTraverse(p,m,y,ground,dx,dz,pads,solids) {
  if (!m.outdoor || m.skating || m.wing || m.traverse || m.airborne || m.rollLeft>0 || m.energy<6) return;
  for (const pad of pads) {
    if (pad.kind!=='grip' && pad.kind!=='vault') continue;
    const rx=pad.x-p.x,rz=pad.z-p.z,len=Math.hypot(rx,rz);
    if (len<.001 || len>pad.r+1.52 || pad.y-y<.38 || pad.y-y>2.85 || dx*rx+dz*rz<.85*len) continue;
    const vault=pad.kind==='vault';
    const x=pad.x+(vault?rx/len*(pad.r+1.02):0), z=pad.z+(vault?rz/len*(pad.r+1.02):0);
    const end=vault ? ground(x,z) : pad.y;
    if (Math.abs(end-pad.y)>1.7 || solids?.some(o=>o.kind!==pad.kind && end<o.yMax &&
        end+1.88>o.yMin && Math.hypot(o.x-x,o.z-z)<o.r+.46)) continue;
    m.traverse={kind:pad.kind,t:0,duration:vault?.51:.83,x0:p.x,z0:p.z,y0:y,top:pad.y,x,z,end};
    m.energy-=6;
    m.jumpQueue=m.slideLeft=m.dashLeft=m.rollLeft=m.slideQueue=m.rollQueue=0;
    m.requestDash=p.jetpacking=false;
    p.jetpackVel=0;
    m.airborne=true;
    return;
  }
}
export function stepTraverse(p,m,dt,ground) {
  const a=m.traverse;
  a.t=Math.min(1,a.t+dt/a.duration);
  const u=a.t, vault=a.kind==='vault';
  const lerp=clamp((u-(vault?.18:.45))/(vault?.64:.55),0,1);
  const k=lerp*lerp*(3-2*lerp), lift=Math.min(1,u/(vault?.27:.62));
  const y=a.y0+(a.top-a.y0)*Math.sin(lift*Math.PI*.5)+
    (vault ? .34*Math.sin(u*Math.PI)+(a.end-a.top)*Math.max(0,(u-.76)/.24)**2 : .12*Math.sin(u*Math.PI));
  const x=a.x0+(a.x-a.x0)*k, z=a.z0+(a.z-a.z0)*k;
  m.vx=(x-p.x)/dt; m.vz=(z-p.z)/dt;
  m.speed=Math.hypot(m.vx,m.vz);
  p.x=x;p.z=z;
  m.grace=0;
  if (u>=1) {
    m.traverse=null;
    m.airborne=false;
    m.canKick=true;
    m.landing=.42;
    m.impactPeak=.42;
    m.speed=m.vx=m.vz=0;
    return a.end;
  }
  return Math.max(ground(x,z),y);
}

export function stepWall(p,m,wall,y,dt,held) {
  m.wallLock=Math.max(0,m.wallLock-dt);
  const offset=p.x-wall.x;
  const canRun=Math.abs(offset)<1.95 && Math.abs(p.z-wall.z)<wall.half && y<wall.top &&
    Math.abs(m.vz)>3 && held.has('KeyW') && m.energy>0 && !m.wing && !m.skating;
  if (!m.airborne || !canRun) {
    if (m.wallLeft>0) m.wallLock=.28;
    m.wallLeft=0;
    return;
  }
  if (!m.wallLeft && !m.wallLock && p.jetpackVel<5) m.wallLeft=.83;
  if (m.wallLeft<=0) return;
  const away=Math.sign(offset)||1;
  if (m.jumpQueue>0) {
    m.vx=away*8.4; m.vz=Math.sign(m.vz)*8; p.jetpackVel=8.15;
    m.jumpQueue=m.wallLeft=0;
    m.wallLock=.6; m.momentum=.32; m.airKick=1; m.canKick=false;
    return;
  }
  m.wallLeft=Math.max(0,m.wallLeft-dt);
  m.energy=Math.max(0,m.energy-dt*17);
  m.vx=(wall.x+away*.88-p.x)*9;
  m.vz=Math.sign(m.vz)*9.3;
  p.jetpackVel=Math.max(-1.25,p.jetpackVel);
  m.wall=away;
  if (!m.wallLeft) m.wallLock=.4;
}
