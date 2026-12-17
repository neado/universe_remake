import {BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,MODES,exact} from './model.js';

const activeByDoc=new WeakMap();
function element(doc,name,text){
 const n=doc.createElement(name);if(text)n.textContent=text;return n;
}
function css(doc){
 if(doc.getElementById('cloud-relief-theme'))return;
 const s=element(doc,'style',`
[data-cloud-relief]{position:fixed;z-index:26;box-sizing:border-box;left:50%;bottom:max(9px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(798px,calc(100% - 16px));background:#141a20f5;max-height:60vh;overflow-y:auto;border:1px solid #547386;border-radius:8px;padding:7px 12px;color:#e4ecec;font:13px/1.34 system-ui,sans-serif}
[data-cloud-relief] header,[data-cloud-relief] section{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:0 0 5px}
[data-cloud-relief] header strong{color:#e4e4d3;flex:1}[data-cloud-relief] section small{width:33px;color:#b6ccd4}
[data-cloud-relief] button{color:#edf5f3;background:#263845;min-height:35px;padding:4px 8px;font:inherit;border:1px solid #8097a0;border-radius:5px;touch-action:manipulation}
[data-cloud-relief] button[aria-pressed=true]{background:#195875;border-color:#99d8ea}
[data-cloud-relief] :focus-visible{outline:2px solid #e7dec4;outline-offset:2px}
[data-cloud-relief] output{color:#d8e8e8;display:block;margin:3px 0 4px}
[data-cloud-relief] details{clear:both;background:#172631;padding:4px 6px;margin-top:3px;color:#ccdedf;font-size:11.7px}
[data-cloud-relief] details p{margin:4px 0}
[data-cloud-relief] a{color:#bbe7dc;display:inline-block;margin-right:9px}
[data-cloud-relief][data-quiet=true]{bottom:10px;right:9px;left:auto;width:auto;padding:0;transform:none;border:0;background:none}
[data-cloud-relief][data-quiet=true] header{margin:0}
[data-cloud-relief][data-quiet=true] :is(strong,section,output,details,[data-relief-exit],[data-relief-play]){display:none}
body:has([data-cloud-relief]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
body:has([data-cloud-relief][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
body:has([data-cloud-relief][data-quiet=true]) #ribbon-settings{display:none!important}
@media(max-width:610px){[data-cloud-relief]{padding:6px 8px}[data-cloud-relief] button{min-height:44px}[data-cloud-relief] section small{width:30px}}
 `);
 s.id='cloud-relief-theme';doc.head.append(s);
}
function btn(doc,key,value,txt,fn){
 const b=element(doc,'button',txt);b.type='button';b.dataset[key]=value;b.addEventListener('click',fn);return b;
}
// Cinema CSS can hide the launcher in the frame when dive controls leave.
// Never override another focus change or another active dive.
function restoreGuide(doc,scene,tries=12){
 const win=doc.defaultView,guide=doc.getElementById('btn-colony');
 if(!win||!guide)return;
 win.requestAnimationFrame(()=>{
  if(doc.activeElement!==doc.body||scene.currentSystemId!==SYSTEM||scene.wonderDive?.active||activeByDoc.has(doc))return;
  if(!guide.hidden&&guide.getClientRects().length&&win.getComputedStyle(guide).visibility==='visible'){
   guide.focus({preventScroll:true});return;
  }
  if(tries>1)restoreGuide(doc,scene,tries-1);
 });
}
export function syncCloudRelief(doc,scene,reset){
 const old=activeByDoc.get(doc),d=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(!valid||old?.d!==d){
  if(old){
   const focused=old.panel.contains(doc.activeElement);old.optics.natural();
   old.panel.remove();activeByDoc.delete(doc);
   if(focused&&!valid)restoreGuide(doc,scene);
  }
  if(!valid)return;
 }
 if(old?.d===d)return;
 const target=scene.wonderMeshes.find(e=>exact(SYSTEM,e.spec));
 const optics=target?.mesh?.userData?.cloudRelief;
 if(!optics)return;
 css(doc);optics.setMode('low');
 const panel=element(doc,'aside'), header=element(doc,'header'), lens=element(doc,'section'), stage=element(doc,'section');
 panel.dataset.cloudRelief=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','蔚蓝外缘冰巨星 · 薄云投影');
 const result=element(doc,'output');result.setAttribute('aria-live','polite');
 let frame='motion';
 function refresh(){
  panel.dataset.view=frame;panel.dataset.mode=optics.mode;
  result.dataset.reliefReadout=optics.mode;result.textContent=optics.readout;
  panel.dataset.shadow=String(optics.shadow);
  toggle.setAttribute('aria-pressed',String(!optics.shadow));
  toggle.textContent=optics.shadow?'只关云影':'恢复云影';
  for(const b of lens.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.reliefView===frame));
  for(const b of stage.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.reliefMode===optics.mode));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
 }
 const play=btn(doc,'reliefPlay','1','',()=>{
  reset();d.paused=!d.paused;if(!d.paused)frame='motion';refresh();
 });
 const quiet=btn(doc,'reliefQuiet','1','净画面',()=>{
  const q=panel.dataset.quiet==='false';panel.dataset.quiet=String(q);d.cloudReliefQuiet=q;
  quiet.textContent=q?'显示巡礼控制':'净画面';quiet.setAttribute('aria-expanded',String(!q));
 });
 quiet.setAttribute('aria-expanded','true');
 const exit=btn(doc,'reliefExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 header.append(element(doc,'strong','蔚蓝外缘 · 薄云离云海有多远？'),play,quiet,exit);
 lens.append(element(doc,'small','镜头'));
 for(const [key,[u,name]] of Object.entries(VIEWS))lens.append(btn(doc,'reliefView',key,name,()=>{
  reset();d.u=u;d.paused=true;frame=key;refresh();
 }));
 stage.append(element(doc,'small','对照'));
 for(const [key,[name]] of Object.entries(MODES))stage.append(btn(doc,'reliefMode',key,name,()=>{
  if(optics.setMode(key,optics.shadow))observe();
 }));
 function observe(){
  reset();
  if(!d.paused||frame==='motion'){
   d.u=VIEWS.cloud[0];d.paused=true;frame='cloud';
  }
  refresh();
 }
 const toggle=btn(doc,'reliefShadow','1','',()=>{optics.setMode(optics.mode,!optics.shadow);observe();});
 stage.append(toggle);
 const paper=element(doc,'details');
 paper.append(element(doc,'summary','虚构行星 · 海王星的云影与模型边界'),element(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){
  const a=element(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';paper.append(a);
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(header,lens,stage,result,paper);doc.body.append(panel);
 activeByDoc.set(doc,{d,panel,optics});refresh();
}
