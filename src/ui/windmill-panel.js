import { BEATS, countRoutes, routeTitle } from '../windmill-task.js';
import './windmill-panel.css';

// This card only replaces the active objective at a site or during an
// explicitly chosen walk. The same decision gates keyboard and touch input.
export function windContext(field, room, hatch) {
  const t = field?.windmill;
  if (!t?.sites || field.training || field.syncing || field.navigate === 'ship' || hatch) return null;
  if (t.focus === 'map') return 'map';
  if (room && room !== 'observe' && field.navigate !== 'farm') return null;
  if (t.puzzle) return t.puzzle;
  if (field.navigate === 'farm') return 'walking';
  if (t.zone && t.silent !== t.zone) return t.zone;
  if (t.focus === 'gallery' && t.safe >= 0) return 'climb';
  return t.focus ? 'tracking' : null;
}

export function windPrompt(t, zone, p, inside, persistent) {
  if (!zone) return null;
  const count = countRoutes(t);
  const badge = count+' / 2';
  const base = { sector:'水晶庭院 · 风车', count:badge, signal:'查验', distance:'', title:'停转的风车' };
  if (zone === 'map') {
    const here = t.zone;
    const done = t.done;
    const label = key => done[key] ? (key === 'ground' ? '✓ 河谷低飞' : '✓ 山口观测')
      : here === key && t.observed ? '开始校准' : routeTitle(key);
    const copy = !t.observed ? '到田边查验，或从基地二楼观察中间的风车'
      : !t.fixed ? '偏转 +24° · 任选一条路线恢复灌溉'
      : count === 2 ? '两条航线均已解锁，选一条带回驾驶台' : '水流已过第三座桥，另一条路线可以补做';
    return { ...base, title:t.fixed ? '风车已修复' : base.title, keys:[label('ground'),label('gallery')],
      distance: t.observed ? persistent ? '已记录' : '仅本次' : '田野手记',
      hint:(inside ? '选路离开中庭 · ' : '') + copy, action:'返回调查', signal:'合上书' };
  }
  if (zone === 'walking' || zone === 'tracking') {
    const goal = t.sites[t.focus];
    const walking = zone === 'walking';
    const meters = Math.round(Math.hypot(goal.x-p.x,goal.z-p.z));
    return { ...base, title:goal.name, distance:meters+' m', action:walking ? '停止引导' : '自动前往',
      hint:walking ? '沿外墙绕行 · 移动可接管，F 换路线' : '跟随路标，或绕过基地前往田边', signal:'换路线' };
  }
  if (zone === 'window' || !t.observed && (zone === 'ground' || zone === 'gallery' || zone === 'launch')) {
    const window = zone === 'window';
    return { ...base, title:window ? '二楼观景窗' : '风车传感器',
      hint:t.fixed ? '中间的叶片已转动，可查阅航线记录' : '旁边两座还在转，水只流到第二座桥',
      action:t.observed ? '打开手记' : window ? '观察农田' : '举书查验', distance:window ? '二楼' : '田边' };
  }
  if (zone === 'climb' || zone === 'launch' || zone.startsWith('pad')) {
    const fallen = zone === 'climb' && t.safe >= 0;
    return { ...base, sector:'检修浮台', title:'风向标', count:(t.safe+1)+' / 3', distance:'高处',
      action:'对准下一座', signal:fallen ? '回位' : '换路线',
      hint:fallen ? '落空可按 Q 回到上次落脚点' : '对准后向前起跳，松开前进落到光环内' };
  }
  if (t.done[zone]) return { ...base, title:'风车已修复', hint:routeTitle(zone)+'完成 · 驾驶台已接收航线',
    action:'查看记录', distance:'已校准' };
  if (!t.puzzle) return { ...base, title:routeTitle(zone), action:'开始校准', distance:zone === 'ground' ? '柜前' : '检修台',
    hint:zone === 'ground' ? '展开书页，按检修柜的三次灯光回应' : '把书页刻线对准风向标，再锁定偏转角' };
  if (zone === 'ground') {
    return { ...base, title:'复现三拍', count:t.match+' / 3', action:'重播', signal:'换路线',
      keys:['左','中','右'], light:t.light, score:BEATS.map((n,i)=>i<t.match ? '✓' : ['左','中','右'][n]).join('　›　'),
      hint:t.flash ? t.message : '按亮灯顺序操作，失误后可重新输入' };
  }
  return { ...base, title:'对齐风向标', action:'锁定刻线', signal:'换路线', keys:['−6°','锁定','+6°'],
    angle:t.angle, distance:(t.angle >= 0 ? '+' : '')+t.angle+'°',
    hint:t.flash ? t.message : '将蓝色刻线移到金色标记 +24°' };
}

const byId = id => document.getElementById(id);
function text(el,value) { if (el.textContent !== value) el.textContent = value; }
export function drawWindControls(prompt, available, reading, locked) {
  const toggle = byId('wind-open'), controls = byId('wind-controls');
  toggle.hidden = !available || Boolean(locked);
  if (!toggle.hidden) {
    toggle.disabled = !!reading;
    text(toggle.querySelector('span'),prompt ? (prompt.keys?.length === 2 ? '关闭' : '选路') : '风车');
  }
  controls.hidden = !prompt?.keys;
  if (controls.hidden) return;
  const { keys, score, light, angle } = prompt;
  const dial = byId('wind-dial'), tape = byId('wind-score');
  dial.hidden = angle == null;
  if (!dial.hidden) dial.style.setProperty('--reading', (50+angle*.92)+'%');
  tape.hidden = !score;
  if (score) text(tape,score);
  const buttons = byId('wind-keys').children;
  for (let i=0;i<buttons.length;i++) {
    const button = buttons[i];
    button.hidden = i >= keys.length;
    if (button.hidden) continue;
    text(button.querySelector('span'),keys[i]);
    button.disabled = !!reading;
    button.classList.toggle('lit',light === i);
    button.classList.toggle('earned',keys[i].startsWith('✓'));
  }
}
