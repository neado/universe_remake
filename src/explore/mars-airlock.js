// Locally scoped, non-persistent visit. Leaving the separate room never
// mutates the standing outdoor pilot, quest, weather or inventory.
export const MARS_AIRLOCK_ROUTE='mars-airlock';
const dtLimit=.08, radius=2.20;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const CHAMBER=Object.freeze({ halfWidth:1.57, near:1.52, far:-4.90, innerZ:-.90, safeReach:1.18,
  innerClearance:.98, consoleX:.00, consoleZ:-4.22, doorStop:.19 });
export function marsAirlockSite(target, station, sample) {
  if(target?.id!=='mars'||target.systemId!=='sol'||target.isMoon!==false||target.procedural!==false) return null;
  const root=station?.stationAnchor;
  if(!root||!Number.isFinite(root.x)||!Number.isFinite(root.z)||typeof sample!=='function') return null;
  // Survey approach side of the original Twin arc hall, at the projection
  // of its real facade hatch. The small marked exterior stop is reached on foot.
  const yaw=-.39, a=-1.82, b=5.25;
  const x=root.x+Math.cos(yaw)*a+Math.sin(yaw)*b, z=root.z-Math.sin(yaw)*a+Math.cos(yaw)*b;
  const y=sample(x,z);
  return Number.isFinite(y)?Object.freeze({x,y,z,yaw,range:radius}):null;
}
export function atMarsAirlock(s) {
  const {marsAirlockSite:site, player:p, survey, motion}=s;
  return Boolean(s.view==='surface'&&!s.approach&&site&&p&&survey&&!survey.syncing&&motion&&
    !p.flying&&!p.jetpacking&&!motion.airborne&&(p.jetpackHeight??0)<.03&&
    Math.hypot(p.x-site.x,p.z-site.z)<=site.range&&Math.abs(motion.speed??0)<.55);
}
export const createMarsChamber=()=>({phase:'sealed',clock:0,x:0,z:1.10,yaw:0,pitch:0,inspected:false});
const byOuter=c=>c.z>=.44;
const byConsole=c=>Math.hypot(c.x-CHAMBER.consoleX,c.z-CHAMBER.consoleZ)<=CHAMBER.safeReach;
export function chamberAction(c) {
  if(c.phase==='sealed'){
    c.phase='in-cycle';c.clock=.86;return true;
  }
  if(c.phase!=='open')return false;
  if(byOuter(c)){
    c.phase='out-cycle';c.clock=.82;return true;
  }
  if(byConsole(c)){c.inspected=true;return true;}
  return false;
}
export function chamberView(c) {
  if(c.phase==='sealed')return ['外闸已关闭 · 短程接驳舱','启动隔离循环，等内闸放行。','启动进舱循环',true];
  if(c.phase==='in-cycle')return ['隔离循环进行中','内外闸均保持关闭。','等待内闸开启',false];
  if(c.phase==='out-cycle'||c.phase==='done')return ['回程隔离循环','内闸已关闭，接驳舱将回到原地表位置。','等待回到地表',false];
  const nearConsole=byConsole(c), outer=byOuter(c);
  return ['生态舱短前室',
    outer?'可以返回地表，也可以前进到生态读表台。'
    : c.inspected?'水循环回路正常 · 培育舱保持隔离。沿原路返回标识区即可离开。'
    : '穿过内闸，走近尽头的蓝绿生态读表台。回程由入口启动。',
    outer?'启动回程循环':nearConsole?'读取生态状态':'请走近读表台或返回入口',outer||nearConsole];
}
export function stepMarsChamber(c, keys, dt) {
  dt=clamp(Number.isFinite(dt)?dt:0,0,dtLimit);
  if(c.phase==='in-cycle'||c.phase==='out-cycle'){
    c.clock=Math.max(0,c.clock-dt);
    if(c.clock>1e-6)return false;
    if(c.phase==='out-cycle'){c.phase='done';return true;}
    c.phase='open';
  }
  if(c.phase==='done')return true;
  const right=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
  const norm=Math.max(1,Math.hypot(right,forward));
  const cos=Math.cos(c.yaw), sin=Math.sin(c.yaw), travel=dt*1.85/norm;
  let x=clamp(c.x+(right*cos-forward*sin)*travel,-CHAMBER.halfWidth,CHAMBER.halfWidth);
  let z=clamp(c.z-(right*sin+forward*cos)*travel,CHAMBER.far,CHAMBER.near);
  const crossed=(z<=CHAMBER.innerZ)!==(c.z<=CHAMBER.innerZ);
  if(c.phase!=='open'||crossed&&Math.abs(x)>CHAMBER.innerClearance){
    z=c.z>CHAMBER.innerZ?Math.max(CHAMBER.innerZ+CHAMBER.doorStop,z)
      :Math.min(CHAMBER.innerZ-CHAMBER.doorStop,z);
  }
  // Within the thick door frame the capsule can only occupy the opening.
  if(Math.abs(z-CHAMBER.innerZ)<CHAMBER.doorStop){
    x=clamp(x,-CHAMBER.innerClearance,CHAMBER.innerClearance);
  }
  c.x=x;c.z=z;return false;
}
