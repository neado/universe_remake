import { Vector3, MathUtils } from 'three';

const { clamp, damp } = MathUtils;
const point = (name, x, y, z, note, radius = 10) => ({ name, at: new Vector3(x,y,z), note, radius });
const sphere = (x,y,z,radius) => ({ center: new Vector3(x,y,z), radius });

// Local flight volumes use one right-handed coordinate system. Looking straight
// ahead is -Z. Body sizes, times and distances are scaled for close flybys.
export const WORLDS = [
  {
    id: 'aurora', title: '极光之海', tab: '极光', name: 'TRAPPIST-1f', en: 'Aurora', tint: '#6efad0',
    wonder: 'trappist-1f-eyeball',
    moment: '极光骤亮', detail: '沿着绿色帘幕飞行，抬头能看到更高处的紫红色微光。这里用不同颜色表现大气在不同高度的发光。',
    bodies: [sphere(0,-244,-67,220), sphere(52,19,-171,16)],
    zones: [
      point('翠绿光帘', 0,0,-47,'绿色光带沿着大气的弧度起伏。'),
      point('紫色帘顶', -38,17,-82,'从高处俯瞰，光帘像一条弯曲的河。'),
      point('冰原晨线', 23,-13,-115,'掠过晨昏线，冰面映出极光。'),
    ],
  },
  {
    id: 'binary', title: '双星潮桥', tab: '双星', name: '天鹅座双星', en: 'Binary', tint: '#ffbc73',
    wonder: 'cygnus-accretion-bridge',
    moment: '吸积盘增亮', detail: '橙红恒星的外层气体沿弯曲的路径流向蓝白伴星。靠近伴星时，气流逐渐汇入旋转的盘。',
    bodies: [sphere(-48,5,-106,32), sphere(44,0,-96,12)],
    zones: [
      point('引力鞍点', -5,3,-84,'两颗星之间的狭窄通道连接着它们的引力区。',12),
      point('气流弯道', 21,13,-77,'物质并未直落，气流在这里转弯。',9),
      point('盘缘热斑', 49,6,-72,'气流汇入盘缘，撞击区变得更亮。',9),
    ],
  },
  {
    id: 'comet', title: '彗尾追逐', tab: '彗星', name: '远行者', en: 'Comet', tint: '#90dfff',
    moment: '彗核喷发', detail: '蓝色离子尾背离恒星延展，较宽的尘埃尾向一侧弯曲。绕过彗核，能看到从表面涌出的多束喷流。',
    bodies: [sphere(-20,-3,-78,11)],
    zones: [
      point('彗发边缘', -6,1,-63,'冰升华释放气体，携带细尘形成朦胧的彗发。',12),
      point('蓝色离子尾', 25,11,-102,'带电粒子随恒星风向远处延伸。'),
      point('弯曲尘尾', 76,-15,-130,'尘埃受辐射压影响，形成宽阔弯曲的尾迹。',13),
    ],
  },
  {
    id: 'rifts', title: '冰环穿梭', tab: '冰环', name: '琥珀巨行星', en: 'Ice rings', tint: '#ffdb9c',
    moment: '流星雨', detail: '从环面上方看，环带像连成一片的缎带。贴近后，独立运行的冰块和岩屑才逐渐分开。',
    bodies: [sphere(48,28,-177,78), sphere(-61,18,-98,10)],
    zones: [
      point('碎冰带', 0,-4,-47,'明亮的碎冰分散在一条很薄的环带里。'),
      point('环缝暗区', -42,-8,-76,'这里的粒子稀疏，露出了背景星空。'),
      point('牧羊卫星', -42,16,-100,'小卫星的引力会影响附近环粒的轨道。',9),
    ],
  },
  {
    id: 'stargate', title: '星门圣殿', tab: '星门', name: '苍穹遗迹', en: 'Stargate', tint: '#f7d694',
    wonder: 'sanctum-white-gate',
    moment: '时空谐振',
    detail: '双互锁珠白玉环与黄金比率反旋金环界定远古入口，清透门心向中心逐层变暗、直透远星。穿越引航双弧并冲过量子门膜，即可唤醒远古时空谐振。',
    bodies: [sphere(112,-24,-222,42)],
    gates: [{ center: new Vector3(0,-1.8,-94), radius: 34, tubeRadius: 4.2 }],
    zones: [
      point('引航双弧', 0,-0.6,-34,'错层珠白双弧界定宽阔航道，远古白玉星门悬于星海正前方。',10),
      point('外环准晶', -26,12,-58,'掠过双互锁珠白玉环与黄金比率反旋金环，细观外缘十二处准晶尖碑。',11),
      point('量子门心', 0,-1.8,-98,'正面直穿清透量子能量膜中心，飞船扰动激起黄金比率时空涟漪。',11),
    ],
  },
].map(s => ({ ...s, free: true, wonder: s.wonder || ('flight-' + s.id) }));

export const entryFor = hash => hash === '#flight' ? WORLDS[0] : WORLDS.find(w => hash === '#' + w.id);
export const markId = (world,i) => 'fly:' + world.id + ':' + i;
export const MAX_SPEED = 36;
export const CRUISE = 18;
export const LIMIT = 232;
const origin = new Vector3(0,0,-70);
const forward = new Vector3(), delta = new Vector3(), desired = new Vector3(), normal = new Vector3();
const aim = new Vector3(), star = new Vector3();
const direction = (y,p,v) => v.set(Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p));
const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
const closestUnseen = d => {
  let best = Infinity, next = d.target;
  d.world.zones.forEach((_,i) => {
    if (d.seen[i]) return;
    const dist = zonePosition(d,i,aim).distanceTo(d.pos);
    if (dist < best) { next = i; best = dist; }
  });
  return next;
};
export function newFlight(world, found = () => false) {
  const d = {
    world, pos: new Vector3(), velocity: new Vector3(), yaw: 0, pitch: 0, bank: 0,
    clock: 0, throttle: 0, pilot: false, single: false, cockpit: false, paused: false,
    seen: world.zones.map((_,i) => Boolean(found(markId(world,i)))), target: 0,
    event: 0, notice: '', timer: 0, contact: 0, last: -1, framing: false, pullback: 0,
  };
  d.target = Math.max(0,d.seen.indexOf(false));
  return d;
}
export function drift(d, seconds, out) {
  return d.world.id === 'comet'
    ? out.set(Math.sin(seconds*.155)*9, Math.sin(seconds*.31)*3, Math.sin(seconds*.14)*6)
    : out.set(0,0,0);
}
export function zonePosition(d,i,out) {
  return drift(d,d.clock,out).add(d.world.zones[i].at);
}
export const finished = d => d.seen.every(Boolean);
export function steer(d, yaw, pitch) {
  d.framing = d.pilot = d.paused = false;
  d.yaw = angle(d.yaw + yaw);
  d.pitch = clamp(d.pitch + pitch, -1.50, 1.50);
  d.bank = clamp(d.bank - yaw*1.8,-.54,.54);
}
export function pilot(d, single = false) {
  d.framing = false;
  d.single = single;
  d.pilot = true;
  d.paused = false;
  d.throttle = CRUISE;
}
export function stop(d) {
  d.throttle = 0;
  d.pilot = false;
}
export function cycle(d) {
  d.target = (d.target+1)%d.seen.length;
  d.timer = 0;
}
function message(d, value) {
  d.notice = value;
  d.timer = 2.9;
}
export function phenomenon(d, frameSubject = true) {
  if (!finished(d)) return;
  if (frameSubject) {
    stop(d);
    d.framing = true;
  }
  d.event = 8;
  d.paused = false;
  message(d,d.world.moment + ' · 可按空格拍摄');
}
// Turn to face the phenomenon after assisted arrival. A manual flyby always
// retains the pilot's heading unless they explicitly choose the replay.
function framePhenomenon(d,dt,quiet) {
  const {world}=d;
  const center=world.gates?.[0].center ?? world.bodies[0].center;
  drift(d,d.clock,aim).add(center);
  if(world.id==='aurora')aim.set(0,2,-60);
  if(world.id==='binary')aim.copy(world.bodies[1].center);
  if(world.effect==='geyser'||world.effect==='eruption')aim.set(27,22,-84);
  if(world.effect==='station')aim.copy(world.zones[2].at);
  delta.subVectors(aim,d.pos);
  const k=quiet?1:1-Math.exp(-dt*3.45);
  d.yaw=angle(d.yaw+angle(Math.atan2(delta.x,-delta.z)-d.yaw)*k);
  d.pitch=clamp(d.pitch+(Math.atan2(delta.y,Math.hypot(delta.x,delta.z))-d.pitch)*k,-1.50,1.50);
}
function protect(d, center, radius) {
  normal.subVectors(d.pos,center);
  const distance = normal.length();
  if (distance >= radius) return;
  if (distance < .0001) normal.set(0,0,1);
  else normal.divideScalar(distance);
  d.pos.copy(center).addScaledVector(normal,radius);
  const inward = d.velocity.dot(normal);
  if (inward < 0) d.velocity.addScaledVector(normal,-1.28*inward);
  if (!d.pilot && d.contact === 0) {
    d.throttle = 0;
    if (d.timer < .5) message(d, '已自动制动 · 转向后继续飞行');
  }
  d.contact = .75;
}
function protectGateRing(d, gate) {
  // 星门位于 XY 平面（法线沿 Z 轴），仅对外圈珠白实体环壁实施环面防撞，门心中央 100% 放行穿越！
  const dx = d.pos.x - gate.center.x;
  const dy = d.pos.y - gate.center.y;
  const dz = d.pos.z - gate.center.z;
  const radial = Math.hypot(dx, dy);
  if (radial < 0.001) return;
  const cx = gate.center.x + (dx / radial) * gate.radius;
  const cy = gate.center.y + (dy / radial) * gate.radius;
  const cz = gate.center.z;
  const safeR = (gate.tubeRadius || 4.8) + 1.85;
  const distSq = (d.pos.x - cx) ** 2 + (d.pos.y - cy) ** 2 + dz * dz;
  if (distSq >= safeR * safeR) return;
  star.set(cx, cy, cz);
  protect(d, star, safeR);
}
function navigate(d,dt) {
  const distance = delta.subVectors(zonePosition(d,d.target,aim),d.pos).length();
  // Skirt the near limb if the route intersects a solid body.
  for (const body of d.world.bodies) {
    drift(d,d.clock,star).add(body.center);
    normal.subVectors(star,d.pos);
    const t = clamp(normal.dot(delta) / Math.max(.001,delta.lengthSq()),0,1);
    normal.addScaledVector(delta,-t).negate();
    if (t>0 && normal.length() < body.radius+4) {
      if (normal.lengthSq()<1) normal.set(0,1,0);
      delta.addScaledVector(normal.normalize(),(body.radius+8)/Math.max(.18,t));
    }
  }
  const dy = angle(Math.atan2(delta.x,-delta.z)-d.yaw);
  const dp = Math.atan2(delta.y,Math.hypot(delta.x,delta.z))-d.pitch;
  const turn = clamp(dy*4,-2.05,2.05)*dt;
  d.yaw = angle(d.yaw+turn);
  d.pitch = clamp(d.pitch+clamp(dp*4,-1.65,1.65)*dt,-1.50,1.50);
  d.bank = clamp(d.bank-turn*1.5,-.48,.48);
  d.throttle = Math.min(24,distance*1.35)*Math.max(0,Math.cos(dy)*Math.cos(dp));
}

// The same test is used for hand flight, single-target assistance and tours.
// Substeps keep even boosted approaches from skipping thin encounter volumes.
export function advanceFlight(d,seconds,keys,rocks,discover,quiet=false) {
  if (d.paused || !Number.isFinite(seconds)) return;
  let left = clamp(seconds,0,.24);
  const axis = (a,b) => Number(keys.has(a))-Number(keys.has(b));
  const turn = axis('KeyD','KeyA') + axis('ArrowRight','ArrowLeft');
  const pitch = axis('ArrowUp','ArrowDown');
  const thrust = keys.has('KeyW'), brake = keys.has('KeyS'), boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  while (left>1e-8) {
    const dt = Math.min(left,1/90);
    left -= dt;
    d.clock += dt;
    for (const k of ['event','timer','contact']) d[k] = Math.max(0,d[k]-dt);
    if (turn || pitch) steer(d,turn*dt*1.31,pitch*dt*1.04);
    if (brake || thrust || boost || d.throttle>0) d.framing=false;
    if (brake) stop(d);
    else if (thrust || boost) {
      d.pilot = false;
      d.throttle = boost ? MAX_SPEED : Math.min(CRUISE,d.throttle+dt*23);
    } else if (d.throttle>CRUISE && !d.pilot) d.throttle = CRUISE;
    if (d.pilot) navigate(d,dt);
    if (d.framing) framePhenomenon(d,dt,quiet);
    d.pullback = damp(d.pullback, d.framing && !quiet ? 1 : 0, 3, dt);
    d.bank = damp(d.bank,0,5.1,dt);
    desired.copy(direction(d.yaw,d.pitch,forward)).multiplyScalar(d.throttle);
    if (!d.pilot && d.throttle>0 && d.world.id==='binary') {
      for (const body of d.world.bodies) {
        normal.subVectors(body.center,d.pos);
        const pull = Math.min(4,body.radius*530/Math.max(1,normal.lengthSq()));
        desired.addScaledVector(normal.normalize(),pull);
      }
    }
    d.velocity.lerp(desired,1-Math.exp(-dt*(d.throttle ? 3.6 : 8.5)));
    d.pos.addScaledVector(d.velocity,dt);
    for (const b of d.world.bodies) protect(d,drift(d,d.clock,star).add(b.center),b.radius+2.1);
    if (d.world.gates) {
      for (const gate of d.world.gates) protectGateRing(d, gate);
    }
    for (const b of rocks) protect(d,b.center,b.radius+1.1);
    normal.subVectors(d.pos,origin);
    if (normal.lengthSq()>LIMIT*LIMIT) {
      d.pos.copy(origin).addScaledVector(normal.normalize(),LIMIT-.01);
      d.velocity.setScalar(0);
      stop(d);
      message(d,'抵达航区边缘 · 点按标记返航');
    }
    d.world.zones.forEach((zone,i) => {
      if (d.seen[i] && !(d.pilot && i===d.target)) return;
      if (zonePosition(d,i,aim).distanceToSquared(d.pos)>zone.radius**2) return;
      if (!d.seen[i]) {
        d.seen[i] = true;
        d.last = i;
        d.event = 3;
        message(d, zone.name+' · '+zone.note);
        if (finished(d)) phenomenon(d,d.pilot);
        discover(i);
      }
      if (i!==d.target) return;
      if (d.pilot && (d.single || finished(d))) stop(d);
      if (!finished(d)) d.target = closestUnseen(d);
    });
  }
}
