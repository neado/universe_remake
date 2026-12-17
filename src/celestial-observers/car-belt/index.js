import { BELT, FIELDS, transect, triangulate } from './model.js';
import { prepare } from './field.js';

export const targetId = 'car-belt';
export const route = 'deep-approach:car-belt';

const layout = `
<style>
:host{all:initial;display:block;position:relative;isolation:isolate;width:100%;height:100%;background:#070c14;color:#f6f7fb;font:15px/1.42 "Noto Sans CJK SC","Microsoft YaHei",sans-serif;container:scope / size}
*{box-sizing:border-box}
button,input{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
button{border:1px solid #afc6d73d;background:#0c1424aa;border-radius:5px;padding:8px 13px}
button:hover,button[aria-pressed=true]{border-color:#9ce9dc;background:#9ce9dc;color:#091e27}
button:disabled{cursor:not-allowed;opacity:.6;color:#cbd5dd;border-color:#afc6d73d;background:transparent}
button:focus-visible,input:focus-visible{outline:2px solid white;outline-offset:3px}
header,footer,.measure,.stations,.fields,.heading,.controls,.credits{display:flex;align-items:center}
header,footer,.credits{justify-content:space-between}
header,footer,.credits,.caption,.readouts,canvas,.veil,.guide{position:absolute}
canvas,.veil{width:100%;height:100%;inset:0}
canvas{touch-action:none;cursor:ew-resize}
.veil{background:linear-gradient(180deg,#030916dd, transparent 24%,transparent 65%,#030916ce 86%,#040815);pointer-events:none}
header,.credits,.caption,.readouts,footer{pointer-events:none}
header,footer,.credits{left:3.4%;right:3.4%}
header{top:4%}
button,input,.guide{pointer-events:auto}
.heading{gap:16px}
.icon{width:48px;color:#a2e9d8}
h1,h2,p{margin:0}
h1{font-size:clamp(19px,2.25cqw,33px);font-weight:600;letter-spacing:.06em}
h2{font-size:clamp(25px,3cqw,44px);font-weight:500;letter-spacing:.085em}
small,.mono,.fields button,.credits,output,b{font-family:"DejaVu Sans Mono",monospace;font-weight:400;font-variant-numeric:tabular-nums}
small,.mono{font-size:12px;letter-spacing:.13em;color:#a8eddf}
.controls,.fields,.stations{gap:8px}
#strip{margin-right:18px;display:grid;grid-template-columns:auto auto;align-items:center;gap:0 12px;pointer-events:none;color:#c3d9e3;font-size:12px}
#strip svg{grid-row:span 2;width:78px;height:36px;overflow:visible}
#strip output{font-size:14px;color:#a8eddf}
@container scope (width < 800px){#strip{display:none}}
.caption,.readouts{bottom:145px;text-shadow:0 1px 6px #060b16,0 1px 18px #09111a}
.caption{left:3.4%}
.readouts{right:3.4%;text-align:right}
.readouts b{font-size:clamp(26px,3cqw,46px);color:#ffdc9d}
.readouts div{line-height:1.2}
.readouts span{font-size:14px;color:#e8eff6}
footer{bottom:45px;padding:16px 20px;border:1px solid #aabfd540;border-radius:8px;background:#080f1bef;gap:20px}
.fields button{padding:10px 8px;min-width:34px;font-size:13px}
.fields{gap:5px}
.measure{gap:12px;flex:1;justify-content:center}
label{color:#c7cfdb;font-size:13px}
label output{color:#ffdfaa;white-space:nowrap}
.measure input{width:clamp(80px,11cqw,190px);accent-color:#ffd992}
.stations button{min-width:82px}
@container scope (width < 1050px){.stations button{min-width:68px;padding-inline:8px}}
.credits{bottom:15px;color:#adbfd3;font:13px/1.3 "Noto Sans CJK SC",sans-serif}
.guide{z-index:2;top:16%;right:3.4%;width:min(395px,93%);max-height:67%;overflow:auto;background:#08121bf7;border:1px solid #7292909e;padding:22px 25px;border-radius:10px}
.guide p{margin:12px 0;font-size:14px;color:#cadce8}
.guide strong{color:#9debdc}
.guide b{color:#ffdc9d}
@container scope (width < 940px){
  footer{flex-wrap:wrap;justify-content:center;gap:8px 25px;padding:12px}
  .fields{width:100%;justify-content:center;gap:8px}
  .fields button{flex:1;max-width:64px}
  .measure{flex:initial}
  .caption,.readouts{bottom:177px}
  .credits{font-size:12px}
}
@container scope (width < 630px){
  header{top:3%}
  .heading{gap:7px}
  h1{font-size:18px}
  small,.mono{font-size:10px;letter-spacing:.04em}
  svg,.extra{display:none}
  button{font-size:13px;padding:8px}
  footer{bottom:49px;gap:9px;padding:10px}
  .credits{bottom:8px;font-size:11px;flex-direction:column;gap:3px}
  .fields{gap:4px}
  .fields button{padding:8px 2px;min-width:24px}
  .measure,.stations{width:100%}
  .stations button,.measure input{flex:1}
  .caption,.readouts{bottom:195px}
  .readouts span{font-size:12px}
  .readouts b{font-size:24px}
  .readouts small{font-size:11px}
  h2{font-size:25px}
  .veil{background:linear-gradient(#050b18cc, transparent 24%,transparent 51%,#030916df 76%,#040815)}
}
@container scope (height < 530px){
  header{top:3%}
  h1{font-size:17px}
  .heading small,svg,.credits,.extra{display:none}
  footer{bottom:8px;flex-wrap:nowrap;gap:6px;padding:6px}
  .fields{width:auto;gap:3px}
  .fields button{font-size:11px;min-width:23px;padding:7px 3px}
  .measure{width:auto;gap:1px;flex-direction:column}
  .measure input{width:80px;margin:0}
  .stations{width:auto;gap:4px}
  button,.stations button{font-size:12px;min-width:0;padding:6px}
  .caption,.readouts{bottom:69px}
  h2,.readouts b{font-size:22px}
  .readouts span{font-size:11px}
  .guide{top:18%;max-height:76%}
}
</style>
<canvas tabindex="-1" aria-label="岩带双站视图，水平拖拽到左右两端采样，或使用下方双站按钮"></canvas>
<div class="veil"></div>
<header>
  <div class="heading">
    <svg class="icon" viewBox="0 0 54 54" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <circle cx="27" cy="27" r="17" stroke-dasharray="78 7 9 12"/>
      <ellipse cx="27" cy="27" rx="26" ry="7" transform="rotate(-32 27 27)"/>
      <circle cx="40" cy="11" r="3" fill="currentColor"/><circle cx="27" cy="27" r="1.8" fill="currentColor"/>
    </svg>
    <div><small>CARINA &nbsp; / &nbsp; STEREO SURVEY</small><h1>船底座主小行星带</h1></div>
  </div>
  <div class="controls">
    <div id="strip">
      <svg viewBox="-40 -20 80 40" fill="none" stroke="#718c9d" aria-hidden="true">
        <g transform="rotate(-12)">
          <ellipse rx="31.72" ry="12.68" stroke-dasharray="1 2"/>
          <ellipse rx="40" ry="16" stroke-dasharray="1 2"/>
          <circle r="3.1" fill="#ffe3a5" stroke="none"/>
          <ellipse id="track" rx="36" ry="14.4" stroke="#a8eddf" stroke-width="1.4"/>
          <circle id="probe" r="2.9" fill="#a8eddf" stroke="none"/>
        </g>
      </svg>
      <div>带内半径 · 游戏单位</div><output id="radius"></output>
    </div>
    <button id="help" aria-expanded="false" aria-controls="guide">原理</button>
    <button id="exit">退出<span class="extra"> &nbsp; Esc</span></button>
  </div>
</header>
<section id="guide" class="guide" hidden>
  <strong>沿基线移动，看近岩掠过远星</strong>
  <p>先选一片视场。切换左、右站，或水平拖动到两端。青色标记跟着岩心，金色空圈保留另一站的位置。拉长基线再试：偏移变大，距离应不变。按「差分」查看两站对应像素的颜色差绝对值，静止远景消失，近岩留下两道轮廓。</p>
  <p><strong>观测依据</strong>　太阳系小行星常有不规则轮廓和撞击坑。测距借用几何视差原理，并非对这条虚构岩带的观测。</p>
  <p><strong>推演</strong>　两台平行相机相距 B，焦距 f 以屏幕像素计。同一岩心的水平视差为 Δ，轴向距离 <b>D = Bf / Δ</b>。双站总夹角不是周年视差。</p>
  <p><strong>虚构</strong>　八个视场从内缘到外缘等分游戏半径 1380–1740。岩体、光照和距离为教学场景，图中大小、密度和千米数不对应原生游戏比例。</p>
  <button id="close">返回观测</button>
</section>
<div class="caption"><small id="number"></small><h2 id="name"></h2></div>
<div class="readouts" aria-live="polite">
  <small>岩心测距 &nbsp; / &nbsp; MODEL</small>
  <div><b id="distance"></b> km</div>
  <span id="details"></span>
</div>
<footer>
  <div class="fields" role="group" aria-label="切换视场"></div>
  <div class="measure">
    <label for="baseline">基线 &nbsp;<output id="span"></output></label>
    <input type="range" id="baseline" min="4" max="18" step="1" value="12">
  </div>
  <div class="stations" role="group" aria-label="切换观测站">
    <button id="left">A &nbsp; 左站</button>
    <button id="right">B &nbsp; 右站</button>
    <button id="diff" disabled aria-pressed="false" title="逐像素比较双站视图，静止背景变黑">差分</button>
  </div>
</footer>
<div class="credits"><span>虚构星域 · 双站视差推演</span><span>左右拖动切换视点，采集两端后测距</span></div>
`;

export function mountCarBelt(host, { onExit } = {}) {
  const prior = document.activeElement;
  const panel = document.createElement('div');
  const root = panel.attachShadow({mode:'open'});
  root.innerHTML = layout;
  host.append(panel);
  const $ = s => root.querySelector(s);
  const canvas = $('canvas'), ctx = canvas.getContext('2d', {alpha:false});
  let index = 0, side = -1, baseline = 12, frame, scale, pointer;
  let cacheKey, stopped = false, raf = 0;
  const samples = new Map();
  const other = document.createElement('canvas');
  let difference = false;
  const buttons = FIELDS.map(({name},i) => {
    const btn = document.createElement('button');
    btn.textContent = String(i+1).padStart(2,'0');
    btn.title = name;
    btn.setAttribute('aria-label', btn.textContent+' '+name);
    btn.onclick = () => {
      if (index === i) return;
      index = i;
      samples.clear();
      redraw();
    };
    $('.fields').append(btn);
    return btn;
  });
  function draw() {
    if (stopped || !panel.clientWidth || !panel.clientHeight) return;
    const field = FIELDS[index];
    scale = Math.min(devicePixelRatio||1, 2, 2048/panel.clientWidth, 1400/panel.clientHeight);
    const w = Math.max(1,Math.round(scale*panel.clientWidth));
    const h = Math.max(1,Math.round(scale*panel.clientHeight));
    const key = [index,w,h,scale].join(':');
    if (cacheKey !== key) {
      canvas.width = w; canvas.height = h;
      frame = prepare(field,w,h);
      cacheKey = key;
    }
    // Use the very centre projected by drawImage. Store disparity in focal
    // units, so resizing reprojects acquired endpoints without a second capture.
    const x = frame.draw(ctx,side,baseline), y = frame.mid;
    if (Math.abs(side)===1 && Number.isFinite(x)) samples.set(side,(x-w*.5)/frame.focal);
    const px = station => w*.5+samples.get(station)*frame.focal;
    const measured = samples.size===2;
    const reading = measured && triangulate(px(-1)/scale,px(1)/scale,baseline,frame.focal/scale);
    const available = measured && Math.abs(side)===1;
    if (!available) difference = false;
    $('#diff').disabled = !available;
    $('#diff').setAttribute('aria-pressed',String(difference));
    if (difference) {
      // Subtract only the two rendered fields; reticles and readouts follow.
      if (other.width!==w || other.height!==h) { other.width=w; other.height=h; }
      frame.draw(other.getContext('2d',{alpha:false}),-side,baseline);
      ctx.save();
      ctx.globalCompositeOperation = 'difference';
      ctx.drawImage(other,0,0);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.shadowColor = '#051622'; ctx.shadowBlur = 4*scale;
    ctx.lineWidth = 1.6;
    for (const key of samples.keys()) {
      if (key === side) continue;
      const target = (px(key)-x)/scale;
      ctx.strokeStyle = '#ffcf86';
      ctx.beginPath(); ctx.arc(target,0,6,0,Math.PI*2); ctx.stroke();
      ctx.setLineDash([3,5]);
      ctx.beginPath(); ctx.moveTo(target,0); ctx.lineTo(0,0); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = ctx.fillStyle = '#a3ffea';
    ctx.beginPath(); ctx.arc(0,0,2.1,0,Math.PI*2); ctx.fill();
    for(let j=0; j<4; j++) {
      ctx.rotate(Math.PI/2);
      ctx.beginPath(); ctx.arc(0,0,14,-.43,.43); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(17,0); ctx.lineTo(21,0); ctx.stroke();
    }
    ctx.restore();
    $('#distance').textContent = measured ? reading.km.toFixed(1) : '···';
    $('#details').textContent = measured
      ? '视差 '+reading.gap.toFixed(1)+' px · '+reading.degrees.toFixed(2)+'°'
      : samples.size===0 ? '移到任一端采样' : samples.has(-1) ? '切到 B 站完成测距' : '切到 A 站完成测距';
    $('#span').textContent = baseline+' km';
    $('#number').textContent = buttons[index].textContent+' / '+field.label;
    $('#name').textContent = field.name;
    const [inner,outer] = transect(index);
    const rx = 40*(inner+outer)/2/BELT.outer;
    $('#radius').textContent = inner+' – '+outer;
    $('#track').setAttribute('rx',rx);
    $('#track').setAttribute('ry',rx*.4);
    $('#probe').setAttribute('cx',rx);
    buttons.forEach((button,i) => button.setAttribute('aria-pressed', String(index===i)));
    $('#left').setAttribute('aria-pressed', String(side===-1));
    $('#right').setAttribute('aria-pressed', String(side===1));
  }
  function redraw() {
    if (!raf && !stopped) raf = requestAnimationFrame(() => { raf=0; draw(); });
  }
  function move(v) { difference = false; side = v; redraw(); }
  $('#diff').onclick = () => { difference = !difference; redraw(); };
  $('#left').onclick = () => move(-1);
  $('#right').onclick = () => move(1);
  $('#baseline').oninput = e => {
    baseline = Number(e.target.value);
    samples.clear();
    redraw();
  };
  function drag(e) {
    if (pointer !== e.pointerId) return;
    const box = canvas.getBoundingClientRect();
    move(Math.min(1,Math.max(-1,(e.clientX-box.left-box.width*.5)/(.425*box.width))));
  }
  canvas.onpointerdown = e => {
    if (pointer !== undefined || e.button !== 0) return;
    canvas.focus({preventScroll:true});
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    drag(e);
  };
  canvas.onpointermove = drag;
  canvas.onpointerup = e => { drag(e); if (e.pointerId===pointer) pointer=undefined; };
  canvas.onlostpointercapture = () => { pointer=undefined; };
  function explain(open) {
    $('#guide').hidden = !open;
    $('#help').setAttribute('aria-expanded',String(open));
    (open ? $('#close') : $('#help')).focus({preventScroll:true});
  }
  $('#help').onclick = () => explain($('#guide').hidden);
  $('#close').onclick = () => explain(false);
  const observer = new ResizeObserver(redraw);
  observer.observe(panel);
  function dispose() {
    if (stopped) return;
    stopped = true;
    observer.disconnect();
    cancelAnimationFrame(raf);
    frame = null;
    panel.remove();
    if (prior?.isConnected) prior.focus({preventScroll:true});
  }
  function exit() {
    if (stopped) return;
    dispose();
    onExit?.();
  }
  $('#exit').onclick = exit;
  root.addEventListener('keydown',e => {
    e.stopPropagation();
    if (e.key==='Escape') {
      e.preventDefault();
      if (!e.repeat) $('#guide').hidden ? exit() : explain(false);
    }
  });
  root.addEventListener('keyup', e => e.stopPropagation());
  draw();
  buttons[0].focus({preventScroll:true});
  return { dispose };
}
