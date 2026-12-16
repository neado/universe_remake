import {exact, ID, SYSTEM, BOUNDARY, SOURCES, MODES, VIEWS} from './model.js';

const active = new WeakMap();
const style = `
[data-dyson-comet] {
  position:fixed;z-index:26;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));
  box-sizing:border-box;width:min(800px,calc(100% - 22px));max-height:55vh;overflow:auto;
  background:linear-gradient(112deg,#0c1721f7,#151b25ed);border:1px solid #526572;
  color:#ecf2f5;border-radius:11px;padding:9px 14px;font:13px/1.5 system-ui,sans-serif
}
[data-dyson-comet] header,[data-dyson-comet] section,[data-dyson-comet] nav{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
[data-dyson-comet] header strong{color:#ffd594;flex:1;font-size:15px;letter-spacing:.035em}
[data-dyson-comet] section{justify-content:space-between;margin:6px 0}
[data-dyson-comet] button{font:inherit;color:#e0e8ef;touch-action:manipulation;background:#162431;border:1px solid #465969;border-radius:5px;min-height:32px;padding:3px 8px}
[data-dyson-comet] button:hover{border-color:#bdd2db}
[data-dyson-comet] button[aria-pressed=true]{color:#ffe1b3;background:#40342a;border-color:#bf9257}
[data-dyson-comet] :focus-visible{outline:2px solid #e7ba7a;outline-offset:1px}
[data-dyson-comet] output{display:block;color:#e1e7e9}
[data-dyson-comet] details{color:#a4bccb;font-size:12px}
[data-dyson-comet] summary{cursor:pointer}
[data-dyson-comet] p{margin:4px 0}
[data-dyson-comet] a{display:inline-block;color:#bbd9f1;margin-right:14px}
[data-dyson-comet][data-quiet=true]{left:auto;right:12px;transform:none;width:auto;border:none;padding:0;background:none}
[data-dyson-comet][data-quiet=true] :is(strong,section,details,output,[data-dys-play],[data-dys-exit]){display:none}
body:has([data-dyson-comet]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
body:has([data-dyson-comet][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings){visibility:hidden}
@media(max-width:610px){
  [data-dyson-comet]{padding:7px;width:calc(100% - 14px);font-size:12px}
  [data-dyson-comet] button{min-height:38px;padding:3px 5px}
  [data-dyson-comet] header strong{flex-basis:100%;font-size:13px}
}
`;
export function syncDysonComet(doc,scene,reset) {
  const d=scene.wonderDive, old=active.get(doc);
  const valid=d?.active && d.systemId===SYSTEM && scene.currentSystemId===SYSTEM && d.bodyId===ID;
  if (valid && old?.d===d) return;
  if (old) {
    const restore=old.panel.contains(doc.activeElement);
    old.optics.setMode('composite');
    old.panel.remove(); active.delete(doc);
    // The launcher is hidden during cinematic flight. Wait until the main
    // loop has cleared that CSS state, without overriding another choice.
    if (restore) doc.defaultView?.requestAnimationFrame(()=>{
      if (doc.activeElement===doc.body && !scene.wonderDive?.active && scene.currentSystemId===SYSTEM)
        doc.getElementById('btn-colony')?.focus({preventScroll:true});
    });
  }
  if (!valid) return;
  const optics=scene.wonderMeshes.find(w=>exact(scene.currentSystemId,w.spec))?.mesh?.userData.dysonComet;
  if (!optics) return;
  function el(tag,txt='') {
    const e=doc.createElement(tag); e.textContent=txt;return e;
  }
  function button(dataset,value,text,action) {
    const b=el('button',text);
    b.type='button';b.dataset[dataset]=value;b.onclick=action;return b;
  }
  if (!doc.getElementById('dyson-comet-style')) {
    const css=el('style',style);css.id='dyson-comet-style';doc.head.append(css);
  }
  const panel=el('aside'), header=el('header'), controls=el('section');
  panel.dataset.dysonComet=ID;panel.dataset.quiet='false';
  panel.setAttribute('aria-label','炽阳掠空冰彗星 · 虚构天体观测');
  const angles=el('nav'), exposure=el('nav'), out=el('output');
  angles.setAttribute('aria-label','固定机位'); exposure.setAttribute('aria-label','模拟曝光');
  out.setAttribute('aria-live','polite');
  let shot='motion';
  optics.setMode('composite');
  function refresh() {
    panel.dataset.view=shot;panel.dataset.mode=optics.mode;
    for (const b of angles.children) b.setAttribute('aria-pressed',String(b.dataset.dysView===shot));
    for (const b of exposure.children) b.setAttribute('aria-pressed',String(b.dataset.dysMode===optics.mode));
    play.textContent=d.paused?'继续飞越':'暂停飞越';
    out.textContent=(shot==='motion'?(d.paused?'已暂停':'飞越中'):VIEWS[shot][1])+' · '+MODES[optics.mode][3];
  }
  const play=button('dysPlay','1','',()=>{
    reset();d.paused=!d.paused;if (!d.paused) shot='motion';refresh();
  });
  const clean=button('dysQuiet','1','净景',()=>{
    const hide=panel.dataset.quiet!=='true';
    panel.dataset.quiet=String(hide); d.dysonCometQuiet=hide;
    clean.textContent=hide?'显示曝光控制':'净景';
    clean.setAttribute('aria-expanded',String(!hide));
  });
  clean.setAttribute('aria-expanded','true');
  const exit=button('dysExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
  header.append(el('strong','炽阳掠空冰彗星  /  双曝光'),play,clean,exit);
  for (const [key,[u,label]] of Object.entries(VIEWS)) {
    angles.append(button('dysView',key,label,()=>{
      reset();d.u=u;d.paused=true;shot=key;refresh();
    }));
  }
  for (const [key,[label]] of Object.entries(MODES)) {
    exposure.append(button('dysMode',key,label,()=>{
      if (optics.setMode(key)) refresh();
    }));
  }
  const sources=el('details');
  sources.append(el('summary','虚构天体 · 模拟曝光  /  Stardust 飞越 Wild 2 的依据'),el('p',BOUNDARY));
  for (const [name,url] of SOURCES) {
    const a=el('a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';sources.append(a);
  }
  controls.append(angles,exposure);
  panel.addEventListener('keydown',e=>{if (e.code!=='Escape') e.stopPropagation();});
  panel.append(header,controls,out,sources);
  doc.body.append(panel);active.set(doc,{d,panel,optics});refresh();
}
