// Target-scoped HUD, native <dialog> focus trap. No app-wide styles or shortcuts.
export const style = `
#ori-belt-launch {
  z-index:26;position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));
  transform:translateX(-50%);font:600 14px/1.4 system-ui,sans-serif;
  color:#ffe4ba;padding:11px 18px;background:#081322ed;border:1px solid #eeae68;
  border-radius:5px;cursor:pointer;white-space:nowrap;
}
#ori-belt-view {
  position:fixed;inset:0;padding:0;margin:0;border:none;
  width:100%;height:100%;max-width:none;max-height:none;overflow:hidden;
  font:14px/1.55 system-ui,"Noto Sans CJK SC",sans-serif;
  color:#eaf7ff;background:#040911;text-shadow:0 2px 7px #02040b;
  --amber:#ffbf77;--mute:#b8ccdf;--edge:clamp(18px,3.2vw,64px);
}
#ori-belt-view *{box-sizing:border-box}
#ori-belt-view canvas{
  width:100%;height:100%;touch-action:none;cursor:grab;display:block;outline:none;
}
#ori-belt-view canvas:active{cursor:grabbing}
#ori-belt-view canvas:focus-visible{outline:1px solid #d3fffc55;outline-offset:-2px}
#ori-belt-view button{
  font:inherit;color:inherit;border:1px solid transparent;background:transparent;
  padding:7px 12px;border-radius:3px;cursor:pointer;min-height:36px;white-space:nowrap;
}
#ori-belt-view button:hover,#ori-belt-view button:focus-visible{
  background:#7bbad92a;outline:1px solid #def6ff98;
}
#ori-belt-view button[aria-pressed=true] {
  color:#ffd299;background:#bd7b392c;border-color:#ffaa616c;
}
#ori-belt-view header,#ori-belt-view footer{
  position:absolute;left:0;right:0;display:flex;flex-wrap:wrap;align-items:center;
  justify-content:space-between;pointer-events:none;padding:0 var(--edge);gap:12px;
}
#ori-belt-view button,#ori-belt-view input,#ori-belt-view aside{pointer-events:auto}
#ori-belt-view header{
  top:0;padding-top:max(23px,env(safe-area-inset-top));padding-bottom:65px;
  background:linear-gradient(#030c1bd9,transparent);
}
#ori-belt-view .mark{font:600 14px/1.5 ui-monospace,monospace;letter-spacing:.16em;color:var(--amber)}
#ori-belt-view .mark::before{
  content:'◈';font:24px/1 serif;margin-right:13px;vertical-align:-2px;
}
#ori-belt-view .mark small{margin-left:17px;color:var(--mute);font-size:11px;letter-spacing:.18em}
#ori-belt-view .group{display:flex;gap:4px;align-items:center}
#ori-belt-view .group.outline{
  border:1px solid #90bad340;background:#07121ec9;padding:3px;border-radius:5px;
}
#ori-belt-view footer{
  bottom:0;padding-top:86px;padding-bottom:max(32px,env(safe-area-inset-bottom));
  background:linear-gradient(transparent,#030a16b5 32%,#030912ef 90%);
}
#ori-belt-view .copy{display:flex;justify-content:space-between;align-items:flex-end;width:100%;gap:14px}
#ori-belt-view .title{font-size:clamp(23px,2vw,36px);font-weight:550;letter-spacing:.1em}
#ori-belt-view .cue{color:var(--amber);font-size:13px;letter-spacing:.11em}
#ori-belt-view .hint{font-size:13px;color:var(--mute)}
#ori-belt-view .stats{text-align:right;color:#c6e7f5;font:13px/1.8 ui-monospace,monospace}
#ori-belt-view .bar{display:flex;justify-content:space-between;gap:10px;align-items:center;
  width:100%;border-top:1px solid #a3cfe337;padding-top:14px}
#ori-belt-view .bar .group:last-child button{padding:6px 9px}
#ori-belt-view input{accent-color:var(--amber);width:100px;cursor:ew-resize}
#ori-belt-view aside{
  position:absolute;top:92px;right:var(--edge);max-height:calc(100% - 120px);
  overflow:auto;width:min(385px,100% - 2 * var(--edge));border:1px solid #9fcdde4a;
  border-radius:6px;color:#d3e8f6;background:#07121ff7;padding:20px;
}
#ori-belt-view aside p{margin:0 0 12px}
#ori-belt-view aside p:last-child{margin-bottom:0}
#ori-belt-view aside strong{font-weight:550;color:var(--amber)}
@media(max-width:1050px){
  #ori-belt-view button{padding:6px 9px;font-size:13px}
  #ori-belt-view .bar{flex-wrap:wrap}
  #ori-belt-view .mark small{display:none}
  #ori-belt-view footer{gap:9px;padding-bottom:max(16px,env(safe-area-inset-bottom))}
}
@media(max-width:640px){
  #ori-belt-view header{padding-top:max(12px,env(safe-area-inset-top))}
  #ori-belt-view footer{gap:8px;padding-top:55px}
  #ori-belt-view .bar{gap:6px;padding-top:7px}
  #ori-belt-view .copy{flex-direction:column;gap:4px;align-items:flex-start}
  #ori-belt-view .stats{text-align:left;font-size:11px}
  #ori-belt-view .stats .hint{font-size:12px}
  #ori-belt-view .title{font-size:21px}
  #ori-belt-view .cue{font-size:11px}
  #ori-belt-view .group{gap:0}
  #ori-belt-view .group.outline{width:100%;justify-content:space-around;padding:0}
  #ori-belt-view .group.outline button{padding:4px 3px}
  #ori-belt-view .mark{font-size:11px}
  #ori-belt-view .mark::before{margin-right:6px}
  #ori-belt-view input{width:80px}
  #ori-belt-view .bar>.group:last-child{width:100%;justify-content:center}
}
@media(max-height:600px){
  #ori-belt-view header{padding:6px var(--edge) 24px}
  #ori-belt-view footer{gap:4px;padding:22px var(--edge) 5px}
  #ori-belt-view .title{font-size:17px}
  #ori-belt-view .hint{font-size:11px}
  #ori-belt-view .bar{gap:3px;padding-top:3px}
  #ori-belt-view button{font-size:12px;min-height:30px;padding:4px}
  #ori-belt-view .bar .group:last-child button{padding:3px}
  #ori-belt-view input{width:59px}
  #ori-belt-view .stats{font-size:10px}
  #ori-belt-view .cue{font-size:10px}
  #ori-belt-view aside{top:50px;max-height:calc(100% - 56px)}
}
`;

export function interfaceFor(doc, poses, channels) {
  function make(type, parent, cls, t) {
    const e = doc.createElement(type);
    if (cls) e.className = cls;
    if (t) e.textContent = t;
    parent.append(e);
    return e;
  }
  const panel = make('dialog', doc.body);
  panel.id = 'ori-belt-view';
  panel.setAttribute('aria-label', '猎户座冰岩主带 · 局部虚构重建');
  const canvas = make('canvas', panel);
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '拖动或方向键横移相机，滚轮缩放，数字键 1 到 7 选取机位');
  const head = make('header', panel);
  const mark = make('div', head, 'mark', 'ATLAS DRIFT');
  make('small', mark, '', 'ORION   /   04');
  const actions = make('div', head, 'group');
  const info = make('button', actions, '', '模型说明');
  const exit = make('button', actions, '', '退出 ×');
  const foot = make('footer', panel);
  const copy = make('div', foot, 'copy');
  const left = make('div', copy);
  const cue = make('div', left, 'cue');
  make('div', left, 'title', '猎户座冰岩主带');
  const hint = make('div', left, 'hint');
  const stats = make('div', copy, 'stats');
  const numbers = make('div', stats);
  const readout = make('div', stats, 'hint');
  readout.setAttribute('aria-live', 'polite');
  const bar = make('div', foot, 'bar');
  function buttons(data, label) {
    const group = make('div', bar, 'group outline');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    return data.map(([name]) => make('button', group, '', name));
  }
  const views = buttons(poses, '机位');
  const bands = buttons(channels, '观测通道');
  const lens = make('div', bar, 'group');
  const minus = make('button', lens, '', '−');
  minus.setAttribute('aria-label', '缩小');
  const zoom = make('input', lens);
  Object.assign(zoom, { type: 'range', min: '85', max: '208', step: '1', value: '100' });
  zoom.setAttribute('aria-label', '缩放');
  const plus = make('button', lens, '', '＋');
  plus.setAttribute('aria-label', '放大');
  const reset = make('button', lens, '', '复位');
  const notes = make('aside', panel);
  notes.hidden = true;
  for (const [key, value] of [
    [
      '观测参照',
      '卡西尼号观测的土星环包含大小不一的冰粒；罗塞塔号在 67P 暗色表面发现了露冰亮斑。它们不是这里的实拍。',
    ],
    [
      '模型推演',
      '分段抽取半径分布 dN/dr ∝ r⁻³·⁵ 的示意碎块。拖动改变视差；小块筛除后，仅投影变疏，空间本身没有变化。',
    ],
    [
      '虚构设定',
      '猎户座冰岩主带、带内残舰、蓝超巨星和舱灯来自游戏或本次创作。尺度已压缩，不推断真实冰存留、距离或密度。',
    ],
    [
      '操作',
      '拖动或方向键横移，滚轮调焦，1–7 切换机位，C 切换通道。复位还原当前机位。Esc 先收起说明，再返回进近。',
    ],
  ]) {
    const row = make('p', notes);
    make('strong', row, '', key + '　');
    row.append(value);
  }
  return {
    panel,
    canvas,
    cue,
    hint,
    numbers,
    readout,
    views,
    bands,
    zoom,
    plus,
    minus,
    reset,
    notes,
    info,
    exit,
  };
}
