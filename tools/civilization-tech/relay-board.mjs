import { limits, names, restore, run } from './relay.mjs';

const $ = id => document.getElementById(id);
const put = (id, label, tone = 'plain') => {
  const el = $(id);
  el.textContent = label;
  el.dataset.tone = tone;
};
const storage = 'atlas-drift/far-tide-board/1';
const phases = ['origin', 'hub', 'anchor', 'fortress'];
const read = { none: '尚未收到报告', suspected: '单站 · 疑似', confirmed: '双站 · 已确认', cleared: '已复测放行' };
const receipts = { none: '未签收', local: '本地见证', filed: '已归档' };
const groups = {
  origin: ['jump', 'hold'],
  hub: ['check', 'mark', 'relay', 'tow', 'wait', 'hold'],
  anchor: ['land', 'wait', 'hold'],
  fortress: ['fit', 'verify', 'wait', 'hold'],
};
let state = run();
try {
  const record = sessionStorage.getItem(storage);
  if (record) state = restore(record);
} catch { /* Read-only or incompatible storage: this screen still runs. */ }
const total = run().reserve;
const buttons = new Map(Object.entries(names).map(([key, name]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'command';
  b.dataset.command = key;
  const hint = document.createElement('small');
  b.append(name, hint);
  b.addEventListener('click', () => act(key));
  return [key, b];
}));

function attempt(command) {
  try { return { next: run([...state.record.commands, command]) }; }
  catch (error) { return { reason: error.message }; }
}
function advice(title, text, tone = 'plain') {
  $('advisor').dataset.tone = tone;
  put('advice-title', title, tone);
  put('advice', text);
}
function showAdvice() {
  if (state.outcome === 'reopened')
    return advice('轮换恢复', '已恢复下一班轮换。一次修复不会扩大管辖或把远汐登记为殖民地。', 'ok');
  if (state.outcome === 'shelter')
    return advice('本班中止', '货件封存；有限的维生与救援储备留给本站，不承诺自动脱困。', 'warn');
  if (!state.discretionary)
    return advice('只保留维生与救援', '可调度储备已经耗尽。封存待援，不挪用这三格。', 'warn');
  if (state.alert === 'none')
    return advice('先交接货物', '货件占两席。干线、辅线和短驳泊位都要各自通过检查。');
  if (state.alert === 'suspected')
    return advice('单站信号不是航行许可', '旧航标已停用。先让另一座站复核，不替它填精确预警时间。', 'warn');
  if (state.phase === 'hub') {
    if (state.markUntil > state.tick)
      return advice('只校准了下一班', '辅线许可即将过期。现在转运，或在等班后重新标定。');
    return advice('两条路，各有代价', '灯标更省，但到货只能离线签收；临时中继多耗储备，能先报平安。');
  }
  if (state.phase === 'anchor')
    return advice('下一段是实际短驳', '货柜到锚地不足以签收。短驳泊位开放、检修合格且够两席才能入堡。');
  if (state.fixed)
    return advice('永久中继已接通', '当地临时权限终止；星区还要复测主线，不能用维修报告代替复航。', 'ok');
  if (!state.online)
    return advice('本地签收，不是复航', '远汐只做本站处置，签收不扩权。复联即交回临时权限并归档。', 'warn');
  return advice('临时链路已归档', '临时链路可送家书，但不能恢复班线。修主线仍要用运到的精密芯与当地托架。');
}

function render() {
  const s = state, i = phases.indexOf(s.phase);
  put('main-route', ({
    none: '主线 · 尚无异常回报', suspected: '主线 · 旧标停用，待复核',
    confirmed: s.fixed ? '主线 · 中继恢复，待复测' : '主线 · 失标，停运',
    cleared: '主线 · 轮换恢复',
  })[s.alert], s.alert === 'cleared' ? 'ok' : s.alert === 'none' ? 'plain' : 'warn');
  put('link', i === 0 ? '待交接' : s.online ? '远汐联机' : '远汐失联', i === 0 ? 'plain' : s.online ? 'ok' : 'warn');
  put('alert', read[s.alert], s.alert === 'suspected' ? 'warn' : 'plain');
  put('receipt', receipts[s.receipt], s.receipt === 'local' ? 'warn' : s.receipt === 'filed' ? 'ok' : 'plain');
  put('authority', s.localPower ? '本站临时处置' : s.published ? '已交还临时权限' : '常态', s.localPower ? 'warn' : 'plain');
  for (const [index, li] of [...$('route').children].entries()) {
    li.dataset.used = String(index < i);
    if (index === i) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  }
  const held = limits.loop + limits.rescue;
  put('available', String(s.discretionary), s.discretionary === 0 ? 'warn' : 'plain');
  put('keep-life', limits.loop + ' 格');
  put('keep-rescue', limits.rescue + ' 格');
  put('spent', total - s.reserve + ' 格');
  put('shift', '第 ' + s.tick + ' 班');
  put('temporary', s.fixed ? '永久回路在线' : s.linkUntil > s.tick ? '临时联机第 ' + s.linkUntil + ' 班到期' : s.buoyUsed ? '临时中继已到期' : '临时中继尚未布设');
  $('meter').replaceChildren(...Array.from({length: total}, (_, j) => {
    const dot = document.createElement('span');
    dot.className = 'tick';
    dot.dataset.kind = j < total - s.reserve ? 'spent' : j < total - held ? 'free' : 'held';
    return dot;
  }));
  put('materials', '合金 ' + s.resources.alloyLots + ' 批 · 散热 ' + s.resources.heatSpare + ' 格');
  put('handover', s.published + ' 轮');
  const cmds = $('commands');
  const wanted = s.outcome ? [] : groups[s.phase].map(key => buttons.get(key));
  if (wanted.length !== cmds.children.length || wanted.some((b, idx) => cmds.children[idx] !== b)) {
    cmds.replaceChildren(...wanted);
    if (!wanted.length) {
      const p = document.createElement('p');
      p.textContent = s.outcome === 'reopened' ? '本次演练完成，可重开。' : '本次演练已中止，可重开。';
      cmds.append(p);
    }
  }
  for (const b of wanted) {
    const key = b.dataset.command;
    const {next} = attempt(key);
    b.dataset.allowed = String(Boolean(next));
    const hint = b.lastElementChild;
    hint.textContent = next ? key === 'hold' ? '终止' : '可签发' : '查原因';
  }
  const events = s.events.length ? [...s.events].reverse() : [{tick: 0, message: '准备交接。等待第一条观测回报。'}];
  $('events').replaceChildren(...events.map(e => {
    const li = document.createElement('li'), time = document.createElement('time');
    time.textContent = '班 ' + e.tick;
    li.append(time, e.message);
    return li;
  }));
  if (!s.events.length) showAdvice();
}

function save() {
  try { sessionStorage.setItem(storage, JSON.stringify(state.record)); } catch { /* Optional. */ }
}

function act(command) {
  const { next, reason } = attempt(command);
  if (!next) {
    advice('暂不签发 · ' + names[command], reason, 'warn');
    return;
  }
  const active = document.activeElement, old = state.phase;
  state = next;
  save();
  render();
  showAdvice();
  if (active instanceof HTMLElement && (old !== state.phase || state.outcome) && !active.isConnected)
    ($('commands').querySelector('button') ?? $('reset')).focus();
}

$('reset').addEventListener('click', () => {
  state = run();
  save();
  render();
  buttons.get('jump').focus();
});
render();
showAdvice();
