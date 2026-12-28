// Shared by the atlas, the flight deck and combat. Keep each game's own
// visibility state so keyboard shortcuts, screenshots and recovery still work.
export function installHudPreference({isHidden, setHidden, host = document.body}) {
  const root = document.documentElement, key = 'atlas.hud.v1';
  let mode = 'auto', timer, lastEdge = 0, start;
  try { if (localStorage.getItem(key) === 'full') mode = 'full'; } catch {}
  const style = document.createElement('style');
  style.textContent = `
    /* The four entry points share this HUD, including both offline builds. */
    :root {
      --core-ink:#edf3f3; --core-muted:#acbec9; --core-gold:#dcc398; --core-ice:#8fe8ed;
      --core-panel:rgba(9,20,33,.93); --core-line:rgba(191,216,225,.23);
      --core-edge:rgba(220,195,152,.5); --core-pearl:#f1eee4; --core-on-pearl:#132636;
      --core-glass:linear-gradient(116deg,rgba(24,40,54,.94),rgba(7,17,29,.88) 78%);
      --core-shell:linear-gradient(148deg,#fffdf4,var(--core-pearl) 50%,#c4d3d8);
      --core-rim:inset 0 0 0 1px var(--core-line),inset 0 1px #fff3,0 5px 16px #03091140;
    }
    #hud-preference {
      position:fixed; z-index:130; top:var(--hud-top,max(12px,env(safe-area-inset-top)));
      right:var(--hud-right,max(12px,env(safe-area-inset-right)));
      bottom:var(--hud-bottom,auto); left:var(--hud-left,auto);
      color:var(--core-ink); font:550 14px/1.45 system-ui,"Microsoft YaHei",sans-serif;
      -webkit-tap-highlight-color:transparent; pointer-events:auto;
    }
    #hud-preference button { cursor:pointer; font:inherit; color:inherit; box-sizing:border-box;
      border:0; padding:0; margin:0; min-height:44px; touch-action:manipulation; text-align:left; }
    #hud-preference :focus-visible { outline:3px solid #85e9ff; outline-offset:2px; }
    #hud-preference #hud-switch { width:44px; height:44px; display:grid; place-items:center;
      border-radius:5px 13px; background:var(--core-glass); backdrop-filter:blur(18px); box-shadow:var(--core-rim);
      transition:opacity .18s,background .18s; }
    #hud-switch svg { width:22px; height:22px; fill:none; stroke:currentColor; stroke-width:1.65; stroke-linecap:round; }
    html[data-hud-quiet=true] #hud-preference:not(:hover,:focus-within) #hud-switch { opacity:.46; }
    #hud-switch circle { fill:var(--core-ice); stroke:none; }
    #hud-preference #hud-switch:hover,#hud-preference #hud-switch[aria-expanded=true] {background:#193344; color:var(--core-gold)}
    #hud-preference [hidden] { display:none!important; }
    #hud-preference #hud-options { position:fixed; width:min(225px,calc(100vw - 24px)); box-sizing:border-box;
      overflow:auto; max-height:calc(100dvh - 24px); background:var(--core-panel); padding:8px; margin:0; border:1px solid var(--core-line);
      border-top-color:var(--core-edge); border-radius:5px 14px; box-shadow:0 14px 55px #0006; backdrop-filter:blur(24px); }
    #hud-options strong { display:block; padding:7px 11px 5px; color:var(--core-gold); font-size:12px; letter-spacing:.12em; }
    #hud-options button { display:flex; align-items:center; width:100%; background:none; border-radius:3px; padding:0 12px; gap:8px; }
    #hud-options button:hover { background:#ffffff10; }
    #hud-options button[aria-pressed=true] { background:#8fe8ed15; color:var(--core-ice); box-shadow:inset 2px 0 var(--core-ice); }
    #hud-options button[aria-pressed=true]::after { content:''; margin-left:auto; width:6px; height:6px; transform:rotate(45deg); background:currentColor; }
    #hud-options kbd { margin-left:auto; font:12px system-ui; color:#bfd0e0; }
    @media(prefers-reduced-motion:reduce){#hud-preference #hud-switch{transition:none}}
  `;
  document.head.append(style);
  const box = document.createElement('div');
  box.id = 'hud-preference';
  box.innerHTML = `<button type="button" id="hud-switch" aria-controls="hud-options" aria-expanded="false" aria-label="界面显示" title="界面显示 · U 隐藏或恢复">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.5"/></svg>
  </button><div id="hud-options" hidden role="group" aria-label="界面显示">
    <strong>界面显示</strong><button type="button" data-level="auto">按需显示</button>
    <button type="button" data-level="full">常显</button><button type="button" data-level="off">隐藏界面<kbd>U</kbd></button>
  </div>`;
  host.append(box);
  const toggle=box.firstElementChild, panel=box.lastElementChild;
  const buttons=panel.querySelectorAll('button');
  function quiet() {
    if (mode !== 'auto' || !panel.hidden) return;
    if (document.querySelector('dialog[open], :popover-open, input:focus, select:focus, button:focus-visible, a:focus-visible')) {
      timer = setTimeout(quiet,1000);
      return;
    }
    root.dataset.hudQuiet='true';
  }
  function wake() {
    clearTimeout(timer);
    if (root.dataset.hudQuiet !== 'false') root.dataset.hudQuiet='false';
    if (mode==='auto') timer=setTimeout(quiet,4100);
  }
  function close(focus=false) {
    panel.hidden=true;
    toggle.setAttribute('aria-expanded','false');
    if (focus) toggle.focus({preventScroll:true});
    wake();
  }
  function select(next) {
    if (next!=='off') {
      mode=next;
      try { localStorage.setItem(key,mode); } catch {}
      root.dataset.hud=mode;
    }
    close();
    if (isHidden() !== (next==='off')) setHidden(next==='off');
  }
  toggle.addEventListener('click',()=>{
    if (isHidden()) { select(mode); return; }
    if (!panel.hidden) {close();return;}
    for (const b of buttons) b.setAttribute('aria-pressed',String(b.dataset.level===mode));
    panel.hidden=false;
    toggle.setAttribute('aria-expanded','true');
    const rect=toggle.getBoundingClientRect();
    panel.style.left=Math.max(12,Math.min(innerWidth-panel.offsetWidth-12,rect.right-panel.offsetWidth))+'px';
    const y=rect.bottom+9;
    panel.style.top=Math.max(12,y+panel.offsetHeight+12>innerHeight?rect.top-panel.offsetHeight-9:y)+'px';
    wake();
  });
  for (const b of buttons) b.addEventListener('click',()=>select(b.dataset.level));
  window.addEventListener('keydown',e=>{
    if (!panel.hidden && e.key==='Escape') {e.stopImmediatePropagation();e.preventDefault();close(true);}
    else if (!panel.hidden && e.code==='KeyU') close();
    if (!e.repeat) wake();
  },true);
  document.addEventListener('focusin',wake);
  window.addEventListener('resize',()=>close());
  document.addEventListener('pointermove',e=>{
    if (e.pointerType==='touch' || performance.now()-lastEdge<220 || e.buttons) return;
    if (Math.min(e.clientX,innerWidth-e.clientX,e.clientY,innerHeight-e.clientY)<76 || e.target.closest('button,a,select,nav,header')) {
      lastEdge=performance.now(); wake();
    }
  },{passive:true});
  document.addEventListener('pointerdown',e=>{
    if (!panel.hidden && !box.contains(e.target)) close();
    start=e.target.tagName==='CANVAS' && e.isPrimary && !e.button ?
      {x:e.clientX,y:e.clientY,id:e.pointerId,wasQuiet:root.dataset.hudQuiet==='true'} : null;
    wake();
  },true);
  document.addEventListener('pointerup',e=>{
    if (start && start.id===e.pointerId && Math.hypot(start.x-e.clientX,start.y-e.clientY)<5 && !start.wasQuiet && mode==='auto') {
      // The game retains the click (selection, fire, etc.). Give feedback
      // and any newly selected target time to appear before dimming.
      clearTimeout(timer);timer=setTimeout(quiet,1500);
    }
    start=null;
  },true);
  document.addEventListener('pointercancel',()=>{start=null;},true);
  root.dataset.hud=mode;
  wake();
  return {wake,close};
}
