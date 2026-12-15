// Independent city start fixture. All dimensions are local, in metres.
export const LAYOUT = Object.freeze({
  width: 6.8, start: -9.6, end: 10.4,
  gate: .42, gap: 2.14, panelTravel: 1.22, avatar: .22,
  reader: Object.freeze({x:.76,z:-.65}),
  lobby: Object.freeze({x:-.61,z:7.25}),
});
const {width,start,end,gate,gap,avatar,reader,lobby}=LAYOUT;
const doorSeconds = .70;
const solid = Object.freeze([
  {x:-.61,z:7.56,w:.60,d:.34}, // real lobby counter
  {x:-2.83,z:7.16,w:.63,d:2.82}, {x:-2.86,z:-6.38,w:.63,d:2.82}, // seating
]);
const occupied = (x,z) => solid.some(o=>Math.abs(x-o.x)<o.w/2+avatar && Math.abs(z-o.z)<o.d/2+avatar);
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const within = (a,b,r) => Math.hypot(a.x-b.x,a.z-b.z) <= r;
const now = (x) => Number.isFinite(x) ? x : 0;

export function createJourney() {
  return { x: -.38, z: start, door:'secured', panel:0, passed:false, complete:false };
}
export function interaction(s) {
  if(s.complete) return { label:'已抵达发射接驳前厅', enabled:false };
  if(s.passed) return { label:'确认抵达发射接驳前厅', enabled:within(s,lobby,1.68) };
  if(s.door === 'opening') return { label:'闸门开启中', enabled:false };
  if(s.door === 'open') return { label:'从实体闸门步行通过', enabled:false };
  return { label:'核验本地接驳通行', enabled:within(s,reader,1.54) && s.z < gate };
}
export function use(s) {
  if(!interaction(s).enabled) return s;
  if(s.passed) return {...s,complete:true};
  return {...s,door:'opening'};
}

// A genuine threshold: sightline can pass the glass, the player cannot.
// Keep a player-sized capsule away from the solid flanks and moving panels.
export function advance(s, input = {}, seconds = 0) {
  const dt = clamp(now(seconds),0,.05);
  if(!dt) return s;
  let door = s.door, panel = s.panel;
  if(door === 'opening'){
    panel=clamp(panel+dt/doorSeconds,0,1);
    if(panel===1) door='open';
  }
  const side = now(input.x), forward = now(input.z), norm = Math.max(1,Math.hypot(side,forward));
  const step=3.4*dt;
  let x=clamp(s.x+side/norm*step,-width/2+avatar,width/2-avatar);
  let z=clamp(s.z+forward/norm*step,start,end);
  if (occupied(x,s.z)) x=s.x;
  if (occupied(x,z)) z=s.z;
  const guard = avatar+.096;
  const remaining=door==='open' ? gap/2-avatar : 0;
  const crossing = Math.min(s.z,z)<=gate+guard && Math.max(s.z,z)>=gate-guard;
  if(crossing && (door!=='open'||Math.abs(x)>remaining)){
    const outside=s.z<=gate-guard+1e-7;
    const inside=s.z>=gate+guard-1e-7;
    if(outside) z=Math.min(z,gate-guard);
    else if(inside) z=Math.max(z,gate+guard);
    else x=clamp(x,-remaining,remaining);
  }
  const passed=s.passed || (door==='open' && s.z<=gate+guard && z>gate+guard && Math.abs(x)<=remaining);
  return {x,z,door,panel,passed,complete:s.complete};
}
