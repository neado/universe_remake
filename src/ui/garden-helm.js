import './garden-helm.css';

const put=(id,value)=>{
  const el=document.getElementById(id);
  if(el.textContent!==value) el.textContent=value;
};
const degrees=yaw=>((Math.round(-yaw*180/Math.PI)%360)+360)%360;

export function helmReadings(route,status,nav) {
  const {manual:p}=route, {cue}=nav;
  const heading=degrees(p.yaw);
  const agl=Math.round(Math.max(0,p.height-(p.groundHeight||0)));
  const delta=cue.point.altitude-p.height;
  const error=cue.distance<1 ? 0 : cue.error;
  // A fixed angular tolerance can miss a far gate. Keep a margin for roll-in.
  const aligned=Math.abs(error)<3 && Math.abs(Math.sin(error*Math.PI/180))*cue.distance < cue.point.radius*.64;
  const turn=aligned ? '直行' : (error<0?'左':'右')+Math.max(1,Math.round(Math.abs(error)))+'°';
  const range=cue.distance>999?(cue.distance/1000).toFixed(1)+' km':Math.round(cue.distance)+' m';
  const phase=status.contact?'landed':route.hold?'hover':p.pullUp?'warning':p.boost>.45?'boost':'flight';
  const guidance=cue.returning ? (status.contact ? '空格起飞 · V 视角'
    : cue.distance<10 ? 'Z 下降 · 停稳后 X 离座' : turn+' · 停机坪 '+range)
    : cue.point.name+' '+range+' · '+turn+' · '+(delta>25?'↑':delta<-25?'↓':'')+cue.point.altitude+' m';
  return {heading,agl,phase,guidance,error,delta,aligned};
}

export function showHelm(app,route,status,nav,seat,reduced) {
  const p=route.manual;
  const h=helmReadings(route,status,nav);
  app.dataset.helm=status.speed+'kmh/'+Math.round(p.height)+'m/'+h.heading+'deg/'+h.phase;
  const panel=document.getElementById('helm-vector');
  const leg=nav.key+'-'+nav.cue.index;
  if (panel.dataset.leg!==leg) panel.dataset.leg=leg;
  put('helm-heading',String(h.heading).padStart(3,'0')+'°');
  put('helm-clearance','离地 '+h.agl+' m  ·  '+(p.vy>0?'+':'')+Math.round(p.vy)+' m/s');
  const touch=window.matchMedia('(pointer:coarse), (max-width:790px)').matches;
  const guidance=touch && nav.cue.returning && nav.cue.distance<10 ?
    (status.contact ? '上箭头起飞 · 停泊离座' : '下箭头下降 · 停稳后离座') : h.guidance;
  put('helm-nav',p.pullUp?'地形接近 · 拉起':guidance);
  const selector=document.getElementById('helm-cycle');
  selector.hidden=!nav.switchable;
  if(!seat)return;
  const bank=document.getElementById('helm-bank');
  bank.setAttribute('transform','rotate('+(reduced?0:Math.round(status.bank*.55))+')');
  const guide=document.getElementById('helm-guide');
  guide.hidden=nav.cue.returning && nav.cue.distance<10;
  if (!guide.hidden) {
    // Heading cue is constrained to a readable band around the flight director.
    const x=Math.max(-26,Math.min(26,h.error*.58));
    const y=Math.max(-14,Math.min(14,-h.delta*.16));
    guide.style.transform='translate('+x.toFixed(1)+'vw,'+y.toFixed(1)+'vh) rotate(45deg)';
    guide.classList.toggle('aligned',h.aligned && Math.abs(h.delta)<25);
  }
}
