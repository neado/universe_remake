// ATLAS DRIFT · 远汐堡垒 / isolated turn-based rules. No clock or game-save access.
// A command log is the only source of truth. All units are fictional shift budgets.
export const limits = Object.freeze({ loop: 2, rescue: 1, kitSlots: 2 });
const floor = limits.loop + limits.rescue;
const epoch = 'far-tide/1';

const hardware = {
  trunk: { open: true, serviced: true, slots: 3 },
  bypass: { open: true, serviced: true, slots: 2 },
  berth: { open: true, serviced: true, slots: 2 },
  heatSpare: 1, alloyLots: 1, kitReleased: true, compatible: true, secondReport: true,
};

function setup(options) {
  const h = structuredClone(hardware);
  for (const [key, value] of Object.entries(options)) {
    if (!Object.hasOwn(h, key)) throw Error('未知场景参数');
    if (typeof h[key] === 'object') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('设施无效');
      for (const field of Object.keys(value)) {
        if (!Object.hasOwn(h[key], field)) throw Error('未知设施参数');
      }
      Object.assign(h[key], value);
    } else h[key] = value;
  }
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const flag = x => typeof x === 'boolean';
  if (![h.trunk, h.bypass, h.berth].every(g => flag(g.open) && flag(g.serviced) && count(g.slots))
      || !count(h.heatSpare) || !count(h.alloyLots) || !flag(h.kitReleased) || !flag(h.compatible)
      || !flag(h.secondReport))
    throw Error('场景参数无效');
  return h;
}

export const names = Object.freeze({
  jump: '跨河系交接', check: '双站复核', mark: '复测辅线', relay: '布设临时中继',
  tow: '转运至外锚地', land: '短驳入堡', fit: '就地装配', verify: '复测主线', wait: '等一班', hold: '封存待援',
});
const costs = { jump: 0, check: 1, mark: 1, relay: 2, tow: 1, land: 1, fit: 2, verify: 1, wait: 1, hold: 0 };

function requireThat(ok, why) {
  if (!ok) throw Error(why);
}

function useGate(port) {
  requireThat(port.open, '航门或泊位关闭');
  requireThat(port.serviced, '未完成检修');
  requireThat(port.slots >= limits.kitSlots, '本班货位不足');
  port.slots -= limits.kitSlots;
}

function connected(s) {
  return s.phase === 'origin' || s.fixed || s.linkUntil > s.tick;
}

function reconcile(s) {
  const online = connected(s);
  if (online && s.localPower) {
    s.published += 1;
    s.localPower = false;
  }
  if (online && s.receipt === 'local') s.receipt = 'filed';
  if (!online) s.localPower = true;
}

function apply(s, command) {
  requireThat(typeof command === 'string' && Object.hasOwn(names, command), '未知动作');
  requireThat(!s.outcome, '本次演练已结束');
  const h = s.resources;
  const cost = costs[command];
  requireThat(s.reserve - cost >= floor, '余量只够维生和救援；封存待援');
  const atHub = s.phase === 'hub';
  const nextTick = s.tick + cost;
  let message;
  switch (command) {
    case 'jump':
      requireThat(s.phase === 'origin', '货件已发出');
      requireThat(h.kitReleased && h.compatible, '无授权货件或接口不兼容');
      useGate(h.trunk);
      s.phase = 'hub';
      s.alert = 'suspected';
      message = '精密芯到达邻河枢纽。星暴后，远汐失联；单站异常，主线旧航标停用。';
      break;
    case 'check':
      requireThat(atHub && s.alert === 'suspected', '没有待复核异常');
      requireThat(h.secondReport, '缺第二站回报，不能确认可用路线');
      s.alert = 'confirmed';
      message = '两站确认：仅枢纽至外锚地主线失标。星区保留一班辅线救援货运。';
      break;
    case 'mark':
      requireThat(atHub && s.alert === 'confirmed', '先在枢纽复核异常');
      requireThat(s.markUntil < s.tick + 1, '本班标定仍有效');
      s.markUntil = nextTick + 1;
      message = '独立灯标只校准下一班辅线。未收到堡垒回话。';
      break;
    case 'relay':
      requireThat(atHub && s.alert === 'confirmed', '先在枢纽复核异常');
      requireThat(!s.buoyUsed, '临时中继已用完');
      s.buoyUsed = true;
      s.linkUntil = nextTick + 5;
      s.markUntil = nextTick + 1;
      message = '临时中继接通五班，校准下一班辅线。远汐发回轮值平安信。';
      break;
    case 'tow':
      requireThat(atHub && s.alert === 'confirmed' && s.markUntil >= nextTick,
        '旧导航作废；复核后重新标定辅线');
      useGate(h.bypass);
      s.phase = 'anchor';
      message = '货柜转至外锚地。下一步须核实短驳泊位。';
      break;
    case 'land':
      requireThat(s.phase === 'anchor', '货柜未到锚地');
      useGate(h.berth);
      s.phase = 'fortress';
      s.receipt = 'local';
      message = '短驳抵堡，轮值员验货。';
      break;
    case 'fit':
      requireThat(s.phase === 'fortress' && !s.fixed, '须先签收，且只装配一次');
      requireThat(h.alloyLots > 0 && h.heatSpare > 0, '缺本地合金或散热余量不足');
      h.alloyLots -= 1;
      h.heatSpare -= 1;
      s.fixed = true;
      message = '本地工坊制成托架，装入运抵的精密芯。永久中继恢复，主线仍待复测。';
      break;
    case 'verify':
      requireThat(s.fixed, '缺少永久中继，不能恢复班次');
      s.alert = 'cleared';
      s.outcome = 'reopened';
      message = '星区复测通过。下一班轮换船能回来，观测队把归期填进了家书。';
      break;
    case 'wait':
      requireThat(s.phase !== 'origin', '尚未出发');
      message = '一班过去。';
      break;
    case 'hold':
      s.outcome = 'shelter';
      message = '货物就地封存。暂停任务，保留有限维生和救援储备，未恢复班线。';
      break;
  }
  s.tick = nextTick;
  s.reserve -= cost;
  reconcile(s);
  if (command === 'land') message += s.receipt === 'filed' ? '已归档。' : '签收只记在本地。';
  s.events.push({ tick: s.tick, command, message, reserve: s.reserve, online: connected(s),
    authority: s.localPower ? 'limited-local' : 'ordinary', receipt: s.receipt });
}

function fixture(scenario) {
  const id = JSON.stringify(setup(scenario));
  return id === JSON.stringify(hardware) ? 'standard' : id;
}

export function run(commands = [], scenario = {}) {
  requireThat(Array.isArray(commands) && commands.length <= 32, '演练记录无效');
  const s = {
    resources: setup(scenario), phase: 'origin', tick: 0, reserve: 12, alert: 'none',
    localPower: false, published: 0, receipt: 'none', linkUntil: 0, markUntil: 0,
    fixed: false, buoyUsed: false, outcome: null, events: [],
  };
  for (const command of commands) apply(s, command);
  // The expedition is not a colony. A receipt never changes jurisdiction or population.
  return { ...s, online: connected(s), discretionary: s.reserve - floor,
    outpost: 'expedition', coloniesAdded: 0, jurisdictionChanged: false,
    nextRotation: s.outcome === 'reopened', record: { epoch, fixture: fixture(scenario), commands: [...commands] } };
}

// Store no mutable authority, stock or reward fields. The caller supplies the original
// hardware fixture; changing it starts a different scenario, not a game-save migration.
export function restore(json, scenario = {}) {
  const saved = JSON.parse(json);
  requireThat(saved?.epoch === epoch && Array.isArray(saved.commands), '不是本轮远汐记录');
  requireThat(saved.fixture === fixture(scenario), '场景变化，拒绝重放');
  return run(saved.commands, scenario);
}
