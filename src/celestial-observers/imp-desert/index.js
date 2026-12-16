import { BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,REGIMES,exact } from './model.mjs';
const active=new WeakMap();
function el(d,k,text){const n=d.createElement(k);if(text)n.textContent=text;return n;}
function button(doc,key,value,name,func){
 const n=el(doc,'button',name);n.type='button';n.dataset[key]=value;n.addEventListener('click',func);return n;
}
function style(doc){
 if(doc.getElementById('red-sand-optics-style'))return;
 const css=el(doc,'style',`
 [data-red-sand]{box-sizing:border-box;position:fixed;z-index:26;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(775px,calc(100vw - 20px));border:1px solid #9b766c;border-radius:10px;padding:8px 11px;color:#f3e4d3;background:#1d1821ed;box-shadow:0 8px 26px #06081199;font:12.5px/1.4 system-ui,sans-serif}
 [data-red-sand] header,[data-red-sand] section{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-bottom:5px}
 [data-red-sand] header strong{font-size:15px;color:#f2b78d;flex:1}
 [data-red-sand] section small{min-width:54px;color:#d8a883}
 [data-red-sand] button{background:#302934;color:#fbebde;border:1px solid #8c746e;border-radius:5px;padding:3px 8px;min-height:33px;touch-action:manipulation;font:inherit}
 [data-red-sand] button[aria-pressed=true]{background:#704f3e;border-color:#ffc89b}
 [data-red-sand] :focus-visible{outline:2px solid #fff1c5;outline-offset:2px}
 [data-red-sand] output{color:#f7c7a0;display:block;margin:3px 0}
 [data-red-sand] details{color:#d6b6ac;font-size:11.8px}
 [data-red-sand] p{margin:3px 0;max-width:86ch}
 [data-red-sand] a{color:#f0bf99;margin-right:14px;display:inline-block}
 [data-red-sand][data-quiet=true]{left:auto;right:12px;transform:none;background:none;border:0;width:auto;padding:0;box-shadow:none}
 [data-red-sand][data-quiet=true] :is(header strong,section,output,details,[data-red-play],[data-red-exit]){display:none}
 body:has([data-red-sand]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
 body:has([data-red-sand][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings){visibility:hidden}
 @media(max-width:540px){[data-red-sand] button{min-height:42px}[data-red-sand] section small{min-width:44px}}
 `);
 css.id='red-sand-optics-style';doc.head.append(css);
}
export function syncRedSand(doc,scene,reset){
 const d=scene.wonderDive, alive=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 const old=active.get(doc);
 if(old&&(!alive||old.d!==d)){
  const restore=old.panel.contains(doc.activeElement);
  old.optic.setRegime('native');old.panel.remove();active.delete(doc);
  if(restore)doc.getElementById('btn-colony')?.focus({preventScroll:true});
 }
 if(!alive)return;
 if(old?.d===d){const ready=String(old.optic.ready());if(old.panel.dataset.redReady!==ready)old.panel.dataset.redReady=ready;return;}
 const optic=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec))?.mesh?.userData?.redSand;
 if(!optic)return;
 style(doc);optic.setRegime('native');
 const panel=el(doc,'aside'),head=el(doc,'header'),details=el(doc,'details'),legend=el(doc,'output');
 panel.dataset.redSand=ID;panel.dataset.quiet='false';panel.dataset.redReady=String(optic.ready());
 panel.setAttribute('aria-label','赤沙边防行星 · 巡礼地貌观测');
 legend.setAttribute('aria-live','polite');legend.dataset.redReading='';
 const p=el(doc,'p',BOUNDARY);p.dataset.redBoundary='';
 details.append(el(doc,'summary','虚构地貌 · 火星实拍类比'),p);
 for(const [text,href] of SOURCES){const a=el(doc,'a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}
 let view='motion',mode='native';
 const update=()=>{
  panel.dataset.redView=view;panel.dataset.redMode=mode;
  for(const b of panel.querySelectorAll('[data-red-view-control]'))b.setAttribute('aria-pressed',String(b.dataset.redViewControl===view));
  for(const b of panel.querySelectorAll('[data-red-mode-control]'))b.setAttribute('aria-pressed',String(b.dataset.redModeControl===mode));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  legend.textContent=REGIMES[mode][1]+' · '+(view==='motion'?(d.paused?'暂停':'飞行中'):VIEWS[view][1]);
 };
 const play=button(doc,'redPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';update();});
 const exit=button(doc,'redExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 const quiet=button(doc,'redQuiet','1','清爽取景',()=>{
  const state=panel.dataset.quiet!=='true';panel.dataset.quiet=String(state);d.redSandQuiet=state;
  quiet.textContent=state?'显示地貌控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!state));
 });
 quiet.setAttribute('aria-expanded','true');
 head.append(el(doc,'strong','赤沙边防行星 / 风蚀实验'),play,exit,quiet);
 const lenses=el(doc,'section');lenses.append(el(doc,'small','镜头'));
 for(const [key,[u,text]] of Object.entries(VIEWS)){
  lenses.append(button(doc,'redViewControl',key,text,()=>{reset();d.u=u;d.paused=true;view=key;update();}));
 }
 const science=el(doc,'section');science.append(el(doc,'small','风蚀模型'));
 for(const [key,[text]] of Object.entries(REGIMES)){
  science.append(button(doc,'redModeControl',key,text,()=>{if(optic.setRegime(key)){mode=key;update();}}));
 }
 panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
 panel.append(head,lenses,science,legend,details);
 doc.body.append(panel);active.set(doc,{d,optic,panel});update();
}
