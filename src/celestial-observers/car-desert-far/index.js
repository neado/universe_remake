import { BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,MODES,exact } from './model.mjs';
const active=new WeakMap();
function el(d,k,text){const n=d.createElement(k);if(text)n.textContent=text;return n;}
function button(doc,key,value,name,func){
 const n=el(doc,'button',name);n.type='button';n.dataset[key]=value;n.addEventListener('click',func);return n;
}
function style(doc){
 if(doc.getElementById('iron-basin-optics-style'))return;
 const css=el(doc,'style',`
 [data-iron-basin]{box-sizing:border-box;position:fixed;z-index:26;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(775px,calc(100vw - 20px));border:1px solid #9b766c;border-radius:10px;padding:8px 11px;color:#f3e4d3;background:#1d1821ed;box-shadow:0 8px 26px #06081199;font:12.5px/1.4 system-ui,sans-serif}
 [data-iron-basin] header,[data-iron-basin] section{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-bottom:5px}
 [data-iron-basin] header strong{font-size:15px;color:#f2b78d;flex:1}
 [data-iron-basin] section small{min-width:54px;color:#d8a883}
 [data-iron-basin] button{background:#302934;color:#fbebde;border:1px solid #8c746e;border-radius:5px;padding:3px 8px;min-height:33px;touch-action:manipulation;font:inherit}
 [data-iron-basin] button[aria-pressed=true]{background:#704f3e;border-color:#ffc89b}
 [data-iron-basin] :focus-visible{outline:2px solid #fff1c5;outline-offset:2px}
 [data-iron-basin] output{color:#f7c7a0;display:block;margin:3px 0}
 [data-iron-basin] details{color:#d6b6ac;font-size:11.8px}
 [data-iron-basin] p{margin:3px 0;max-width:86ch}
 [data-iron-basin] a{color:#f0bf99;margin-right:14px;display:inline-block}
 [data-iron-basin][data-quiet=true]{left:auto;right:12px;transform:none;background:none;border:0;width:auto;padding:0;box-shadow:none}
 [data-iron-basin][data-quiet=true] :is(header strong,section,output,details,[data-iron-play],[data-iron-exit]){display:none}
 body:has([data-iron-basin]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
 body:has([data-iron-basin][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings){visibility:hidden}
 @media(max-width:540px){[data-iron-basin] button{min-height:42px}[data-iron-basin] section small{min-width:44px}}
 `);
 css.id='iron-basin-optics-style';doc.head.append(css);
}
export function syncIronBasin(doc,scene,reset){
 const d=scene.wonderDive, alive=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 const old=active.get(doc);
 if(old&&(!alive||old.d!==d)){
  const restore=old.panel.contains(doc.activeElement);
  old.optic.setMode('natural');old.panel.remove();active.delete(doc);
  // The native cinematic keeps the guide hidden until its return frame.
  // Do not steal focus after the player has already moved it elsewhere.
  if(restore){
   let attempts=0;
   const settle=()=>{
    const guide=doc.getElementById('btn-colony'),win=doc.defaultView;
    if(!guide||!win||scene.wonderDive?.active||doc.activeElement!==doc.body)return;
    if(!guide.hidden&&win.getComputedStyle(guide).visibility==='visible'&&guide.getClientRects().length){
      guide.focus({preventScroll:true});return;
    }
    if(++attempts<10)win.requestAnimationFrame(settle);
   };
   doc.defaultView?.requestAnimationFrame(settle);
  }
 }
 if(!alive)return;
 if(old?.d===d){const ready=String(old.optic.ready());if(old.panel.dataset.ironReady!==ready)old.panel.dataset.ironReady=ready;return;}
 const optic=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec))?.mesh?.userData?.ironBasin;
 if(!optic)return;
 style(doc);optic.setMode('natural');
 const panel=el(doc,'aside'),head=el(doc,'header'),details=el(doc,'details'),legend=el(doc,'output');
 panel.dataset.ironBasin=ID;panel.dataset.quiet='false';panel.dataset.ironReady=String(optic.ready());
 panel.setAttribute('aria-label','赤铁荒漠行星 · 盆地观测');
 legend.setAttribute('aria-live','polite');legend.dataset.ironReading='';
 const p=el(doc,'p',BOUNDARY);p.dataset.ironBoundary='';
 details.append(el(doc,'summary','虚构地貌 · 火星实拍类比'),p);
 for(const [text,href] of SOURCES){const a=el(doc,'a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}
 let view='motion',mode='natural';
 const update=()=>{
  panel.dataset.ironView=view;panel.dataset.ironMode=mode;
  for(const b of panel.querySelectorAll('[data-iron-view-control]'))b.setAttribute('aria-pressed',String(b.dataset.ironViewControl===view));
  for(const b of panel.querySelectorAll('[data-iron-mode-control]'))b.setAttribute('aria-pressed',String(b.dataset.ironModeControl===mode));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  legend.textContent=MODES[mode][1]+' · '+(view==='motion'?(d.paused?'暂停':'飞行中'):VIEWS[view][1]);
 };
 const play=button(doc,'ironPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';update();});
 const exit=button(doc,'ironExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 const quiet=button(doc,'ironQuiet','1','清爽取景',()=>{
  const state=panel.dataset.quiet!=='true';panel.dataset.quiet=String(state);d.ironBasinQuiet=state;
  quiet.textContent=state?'显示地貌控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!state));
 });
 quiet.setAttribute('aria-expanded','true');
 head.append(el(doc,'strong','赤铁荒漠行星 / 分汊判读'),play,exit,quiet);
 const lenses=el(doc,'section');lenses.append(el(doc,'small','镜头'));
 for(const [key,[u,text]] of Object.entries(VIEWS)){
  lenses.append(button(doc,'ironViewControl',key,text,()=>{reset();d.u=u;d.paused=true;view=key;update();}));
 }
 const science=el(doc,'section');science.append(el(doc,'small','地形对照'));
 for(const [key,[text]] of Object.entries(MODES)){
  science.append(button(doc,'ironModeControl',key,text,()=>{if(optic.setMode(key)){mode=key;update();}}));
 }
 panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
 panel.append(head,lenses,science,legend,details);
 doc.body.append(panel);active.set(doc,{d,optic,panel});update();
}
