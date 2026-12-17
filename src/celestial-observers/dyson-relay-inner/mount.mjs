import {createDysonRelayObserver, DYSON_RELAY_SHOTS} from './index.js';

const descriptions = {
  arrival: ['初见', '从暗侧看，近处的熔岩裂谷挡住远端阵列。'],
  basalt: ['黑曜岩', '低角度光线照出断裂的两侧，亮度并不等于温度。'],
  transit: ['凌日', '拖动相位，观察采集翼从恒星前方经过，地表不会移动。'],
  nightside: ['夜面', '沿着暗侧找出仍在发亮的裂隙与孤立热点。'],
  thermal: ['合成热像', '无量纲相对辐射伪彩，并非实测温度。'],
  grazing: ['掠日', '从弧形边缘分辨掠射光与熔岩的自发光。'],
  polar: ['南极', '从极区斜看另一侧的断层与分叉。'],
  departure: ['远景', '视野拉远后，采集阵与岩质行星的前后关系更明显。'],
};

/** A modal plate instrument for the existing orbit, never a new body, camera or surface. */
export function mountDysonRelay(host, {route, onExit} = {}) {
  const doc = host.ownerDocument, win = doc.defaultView;
  const observer = createDysonRelayObserver();
  if (!observer.enter(route, doc.activeElement)) throw new Error('Unexpected Inner Relay orbit');
  const root = host.attachShadow({mode:'open'});
  const style = doc.createElement('style');
  style.textContent = `
    :host{display:block;color-scheme:dark;color:#edf4ff;background:#070b12;font:14px/1.4 system-ui,sans-serif}
    *{box-sizing:border-box}
    section{height:100%;min-height:285px;display:grid;grid-template-rows:minmax(180px,1fr) auto auto;background:#090e17}
    .plate{position:relative;min-height:0}
    canvas{display:block;width:100%;height:100%;position:absolute;inset:0}
    nav,.bar,label{display:flex;align-items:center;gap:8px}
    nav,.bar{padding:8px clamp(8px,2.4vw,28px)}
    nav{justify-content:center;background:#101722;border-block:1px solid #2c3541;gap:4px;flex-wrap:wrap}
    button{border-radius:5px;background:transparent;color:#bdcbe0;border:1px solid transparent;min-height:36px;padding:5px clamp(6px,1.4vw,22px);font:inherit;cursor:pointer}
    button:hover{background:#202939}
    button[aria-pressed=true]{background:#432a20;color:#ffdda7;border-color:#ab734d}
    button:focus-visible,input:focus-visible{outline:2px solid white;outline-offset:2px}
    output{display:block;font-size:13px;flex:1;color:#c7d4e8}
    b{font-variant-numeric:tabular-nums;color:#ffd196;min-width:3.8ch}
    label{font-size:13px;color:#ffcf9d}
    input{width:clamp(112px,17vw,234px);accent-color:#f39e5a}
    [hidden]{display:none}
    [data-relay-exit]{border-color:#425365;padding-inline:12px;white-space:nowrap}
    @media(max-width:720px){nav{display:grid;grid-template-columns:repeat(4,1fr)}button{font-size:13px;padding:4px}.bar{flex-wrap:wrap;justify-content:space-between}output{flex-basis:100%}label{gap:5px}input{width:min(35vw,160px)}}
    @media(max-height:500px){nav,.bar{padding-block:4px}button{min-height:30px}.bar{gap:4px}}
  `;
  const element = (tag, text) => {
    const el = doc.createElement(tag);
    if (text) el.textContent = text;
    return el;
  };
  const panel=element('section'), plate=element('div'), canvas=element('canvas'), nav=element('nav');
  plate.className='plate';plate.append(canvas);
  nav.setAttribute('aria-label','观测机位');
  const desc=element('output'), bar=element('div'), slider=element('label','采集翼相位');
  const phase=element('input'), value=element('b'), back=element('button','返回近轨');
  bar.className='bar';desc.setAttribute('aria-live','polite');
  phase.type='range';phase.min='0';phase.max='100';phase.step='1';phase.value='0';
  phase.dataset.relayPhase='';phase.setAttribute('aria-label','采集翼相位');
  slider.append(phase,value);
  back.type='button';back.dataset.relayExit='';
  bar.append(desc,slider,back);panel.append(plate,nav,bar);root.append(style,panel);
  const ctx=canvas.getContext('2d');
  if(!ctx){observer.exit();throw new Error('Inner Relay requires Canvas 2D');}
  const controls=new Map();
  let selected=DYSON_RELAY_SHOTS[0], pending, resizeTimer, closed=false;
  const draw=()=>{
    if(closed)return;
    const width=Math.max(200,canvas.clientWidth),height=Math.max(200,canvas.clientHeight);
    const ratio=Math.min(win.devicePixelRatio||1,1.5,1320/width,850/height);
    const w=Math.max(200,Math.round(width*ratio)),h=Math.max(200,Math.round(height*ratio));
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const p=selected.star ? Number(phase.value)/100 : 0;
    observer.observe(ctx,{view:selected.id,phase:p,clean:true,retained:true});
    canvas.dataset.plate=selected.id;
    canvas.dataset.phase=String(p);
    const [title,copy]=descriptions[selected.id];
    canvas.setAttribute('aria-label','虚构观测图 · '+title+'。'+copy);
    desc.textContent='虚构示意 · '+copy;
    value.textContent=Math.round(p*100)+'%';
    for(const [id,button] of controls)button.setAttribute('aria-pressed',String(id===selected.id));
  };
  const redraw=()=>{
    if(pending!==undefined||closed)return;
    pending=win.requestAnimationFrame(()=>{pending=undefined;draw();});
  };
  const select=view=>{
    selected=view;
    slider.hidden=!view.star;
    phase.disabled=!view.star;
    desc.textContent='正在绘制 · '+descriptions[view.id][0];
    redraw();
  };
  for(const view of DYSON_RELAY_SHOTS){
    const button=element('button',descriptions[view.id][0]);
    button.type='button';button.dataset.relayView=view.id;
    button.addEventListener('click',()=>select(view));
    nav.append(button);controls.set(view.id,button);
  }
  phase.addEventListener('input',redraw);
  const sizing=new win.ResizeObserver(()=>{
    win.clearTimeout(resizeTimer);
    resizeTimer=win.setTimeout(redraw,100);
  });
  function dispose(){
    if(closed)return;
    closed=true;sizing.disconnect();
    win.clearTimeout(resizeTimer);
    if(pending!==undefined)win.cancelAnimationFrame(pending);
    observer.exit();
    root.replaceChildren();
  }
  back.addEventListener('click',()=>{dispose();onExit?.();});
  sizing.observe(plate);
  select(selected);
  controls.get(selected.id).focus({preventScroll:true});
  return {dispose};
}
export default mountDysonRelay;
