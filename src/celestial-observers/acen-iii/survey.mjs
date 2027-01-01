// The central coordinator passes its exact authored-moon match. Do not infer
// identity from a visible label, a neighbor, the selected system, or a URL.
const active = new WeakMap();
const bands = [
  ['natural','主星光','暖色日照 · 坑缘与新鲜射纹'],
  ['rake','反向掠光','冷色模拟侧光 · 比较阴影方向'],
  ['profile','高程伪彩','青低、金高、白色为新鲜喷出物'],
];
const css = `
[data-toliman-iii-surface] {
  position:absolute; z-index:7; left:max(72px,env(safe-area-inset-left)); top:182px;
  max-width:calc(100% - 24px); padding:7px 9px; background:#0c1823ed;
  color:#dce8eb; border:1px solid #627a88; border-radius:9px;
  pointer-events:auto; font:12px/1.4 system-ui;
}
[data-toliman-iii-surface] button {
  min-height:40px; padding:4px 8px; border:1px solid #546b7b; border-radius:6px;
  margin:4px 3px 4px 0; background:#152d40; color:inherit; touch-action:manipulation;
}
[data-toliman-iii-surface] button[aria-pressed=true] {
  background:#49351e; border-color:#e6ba7c; color:#fff0d5;
}
[data-toliman-iii-surface] button:focus-visible { outline:2px solid white; }
[data-toliman-iii-surface] output { display:block; color:#bbd3e0; }
#app:is(.hud-hidden,.clean-view,.warp-active) [data-toliman-iii-surface] { display:none; }
@media(max-width:820px) {
  [data-toliman-iii-surface] { top:246px; left:10px; }
}
@media(max-height:520px) {
  [data-toliman-iii-surface] { top:109px; left:clamp(165px,33vw,215px); }
}
`;
export function syncTolimanIIIWeathering(app,stage,match,reset,wake) {
  const old=active.get(app);
  const primary=stage?.primary;
  const uniform=match && stage?.tolimanIIIComposition && primary?.userData?.tolimanIIIRock===true
    ? primary.material?.uniforms?.uTolimanBand : null;
  if(old && old.stage===stage && old.uniform===uniform && old.panel.isConnected) {
    old.reset=reset; old.wake=wake;
    return;
  }
  if(old) {
    old.panel.remove();
    active.delete(app);
  }
  if(!uniform) return;
  const doc=app.ownerDocument;
  const el=(tag,label)=>{
    const e=doc.createElement(tag);
    if(label) e.textContent=label;
    return e;
  };
  const panel=el('aside'), row=el('div'), out=el('output');
  const state={stage,uniform,panel,reset,wake};
  panel.dataset.tolimanIiiSurface='1';
  panel.setAttribute('aria-label','Toliman III · 虚构地貌光照');
  out.setAttribute('aria-live','polite');
  panel.append(el('style',css),el('strong','双坑与环崖 · 虚构地貌'),row,out);
  function select(i) {
    uniform.value=i;
    out.textContent=bands[i][2];
    for(const [k,b] of Array.from(row.children).entries()) {
      b.setAttribute('aria-pressed',String(k===i));
    }
  }
  bands.forEach(([id,label],i)=>{
    const b=el('button',label);
    b.type='button'; b.dataset.tolimanIiiBand=id;
    b.addEventListener('keydown',e=>{
      if(e.key===' '||e.key==='Enter') e.stopPropagation();
    });
    b.addEventListener('click',()=>{
      if(active.get(app)!==state || !panel.isConnected || uniform.value===i) return;
      state.reset?.(); select(i); state.wake?.();
    });
    row.append(b);
  });
  // A temporary menu can hide a live stage. Preserve its band in that case.
  // A new globe owns a new default uniform; nothing carries over after X/G.
  select(Number.isInteger(uniform.value) && bands[uniform.value] ? uniform.value : 0);
  active.set(app,state);
  app.append(panel);
}
