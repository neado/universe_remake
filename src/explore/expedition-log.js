// Leg order is part of the save format. Only a flight made on this
// itinerary advances it, independently of the atlas's lifetime discoveries.
export const expeditions = [
  { id:'horizon', title:'光的尽头', legs:[
    ['bh-core', '绕过黑洞的暗影，看吸积盘的远端怎样弯到头顶。'],
    ['vela-ns', '循着脉冲靠近中子星，等一道蓝白色光束扫过舰艏。'],
    ['bin-stars', '沿红巨星的边缘转向，追踪流向伴星的炽热物质。'],
  ]},
  { id:'aurora', title:'极夜航线', legs:[
    ['imp-gas', '从宽阔的冰环外侧切入，穿过环隙，俯瞰云顶的巨大风暴。'],
    ['imp-icegiant', '越过冰巨星的细环，爬升到蓝色云层上方的极光带。'],
    ['kep-22b', '贴着晨昏线飞向暗面，在海洋与星空的交界处寻找极光。'],
  ]},
  { id:'sunward', title:'逐日之旅', legs:[
    ['bet-star', '飞向参宿四，在红色光球边缘仰望拱起的日珥。'],
    ['dys-ring', '沿集能器的内弧切入，看一重重巨环掠过恒星。'],
    ['car-comet', '追上远去的彗星，沿蓝色离子尾与尘埃扇面飞向彗核。'],
  ]},
];

const key = 'atlas.explore.expeditions.v1';

export function expeditionLog(progress) {
  let saved, persistent = true;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* optional */ }
  const records = new Map();
  for (const route of expeditions) {
    const entry = saved?.routes?.[route.id];
    if (!Number.isInteger(entry?.step) || entry.step < 0 || entry.step > route.legs.length) continue;
    if (!route.legs.slice(0,entry.step).every(([id]) => progress(id) === 7)) continue;
    const seen = entry.seen;
    const valid = [1,3].includes(seen) && entry.step < route.legs.length &&
      (progress(route.legs[entry.step][0]) & seen) === seen;
    records.set(route.id,{step:entry.step, seen:valid ? seen : 0});
  }
  let recent = records.has(saved?.recent) ? saved.recent : null;
  function write(route, step, seen) {
    recent = route.id;
    records.set(recent, {step,seen});
    try {
      localStorage.setItem(key, JSON.stringify({recent,routes:Object.fromEntries(records)}));
      persistent = true;
    } catch { persistent = false; }
  }
  return {
    get persistent() { return persistent; },
    get recent() { return expeditions.find(r => r.id === recent); },
    read: route => records.get(route.id),
    depart(route, step) {
      const record = records.get(route.id);
      if (step === 0 || step === record?.step) write(route, step, record?.step === step ? record.seen : 0);
    },
    sample(route, step, pass) {
      const record = records.get(route.id);
      if (record?.step !== step || pass.id !== route.legs[step]?.[0] ||
          ![1,3,7].includes(pass.seen) || pass.seen <= record.seen) return false;
      if (pass.seen === 7 && pass.done) write(route,step+1,0);
      else if (pass.seen !== 7) write(route,step,pass.seen);
      else return false;
      return true;
    },
  };
}
