import {BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,MODES,exact} from './model.js';

const activeByDoc=new WeakMap();
function element(doc,name,text){
 const n=doc.createElement(name);if(text)n.textContent=text;return n;
}
function css(doc){
 if(doc.getElementById('cryo-veil-theme'))return;
 const s=element(doc,'style',`
[data-cryo-veil]{position:fixed;z-index:26;box-sizing:border-box;left:50%;bottom:max(9px,env(safe-area-inset-bottom));transform:translateX(-50%);overflow-y:auto;max-height:58vh;width:min(762px,calc(100% - 16px));background:#101a23f4;border:1px solid #8095a3;border-radius:8px;padding:7px 12px;color:#e4ecec;font:13px/1.34 system-ui,sans-serif}
[data-cryo-veil] header,[data-cryo-veil] section{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:0 0 5px}
[data-cryo-veil] header strong{color:#e4e4d3;flex:1}[data-cryo-veil] section small{width:48px;color:#b6ccd4}
[data-cryo-veil] button{color:#edf5f3;background:#263845;min-height:35px;padding:4px 8px;font:inherit;border:1px solid #8097a0;border-radius:5px;touch-action:manipulation}
[data-cryo-veil] button[aria-pressed=true]{background:#184958;border-color:#90dced}
[data-cryo-veil] :focus-visible{outline:2px solid #e7dec4;outline-offset:2px}
[data-cryo-veil] output{color:#d8e8e8;display:block;margin:3px 0 4px}
[data-cryo-veil] details{background:#172631;padding:4px 6px;margin-top:3px;color:#ccdedf;font-size:11.7px}
[data-cryo-veil] details p{margin:4px 0}
[data-cryo-veil] a{color:#bbe7dc;display:inline-block;margin-right:9px}
[data-cryo-veil][data-quiet=true]{bottom:10px;right:9px;left:auto;width:auto;padding:0;transform:none;border:0;background:none}
[data-cryo-veil][data-quiet=true] header{margin:0}
[data-cryo-veil][data-quiet=true] :is(strong,section,output,details,[data-veil-exit],[data-veil-play]){display:none}
body:has([data-cryo-veil]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
body:has([data-cryo-veil][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
body:has([data-cryo-veil][data-quiet=true]) #ribbon-settings{display:none!important}
@media(max-width:610px){[data-cryo-veil]{padding:6px 8px}[data-cryo-veil] button{min-height:44px}[data-cryo-veil] section small{width:30px}}
 `);
 s.id='cryo-veil-theme';doc.head.append(s);
}
function btn(doc,key,value,txt,fn){
 const b=element(doc,'button',txt);b.type='button';b.dataset[key]=value;b.addEventListener('click',fn);return b;
}
function restoreGuide(doc,scene,retries=12){
 const win=doc.defaultView,guide=doc.getElementById('btn-colony');
 if(!win||!guide)return;
 win.requestAnimationFrame(()=>{
  if(doc.activeElement!==doc.body||scene.currentSystemId!==SYSTEM||scene.wonderDive?.active||activeByDoc.has(doc))return;
  if(!guide.hidden&&guide.getClientRects().length&&win.getComputedStyle(guide).visibility==='visible'){
   guide.focus({preventScroll:true});return;
  }
  if(retries>1)restoreGuide(doc,scene,retries-1);
 });
}
export function syncCryoVeil(doc,scene,reset){
 const old=activeByDoc.get(doc),d=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(!valid||old?.d!==d){
  if(old){
   const focused=old.panel.contains(doc.activeElement);old.optics.setMode('all');
   old.panel.remove();activeByDoc.delete(doc);
   if(focused&&!valid)restoreGuide(doc,scene);
  }
  if(!valid)return;
 }
 if(old?.d===d)return;
 const target=scene.wonderMeshes.find(e=>exact(SYSTEM,e.spec));
 const optics=target?.mesh?.userData?.cryoVeil;
 if(!optics)return;
 css(doc);optics.setMode('all');
 const panel=element(doc,'aside'), header=element(doc,'header'), lens=element(doc,'section'), stage=element(doc,'section');
 panel.dataset.cryoVeil=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','赫利俄斯冰霜卫星 · 冰幕投影对照');
 const result=element(doc,'output');result.setAttribute('aria-live','polite');
 let frame='motion';
 function refresh(){
  panel.dataset.view=frame;panel.dataset.mode=optics.mode;
  result.dataset.veilReadout=optics.mode;result.textContent=MODES[optics.mode][1];
  for(const b of lens.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.veilView===frame));
  for(const b of stage.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.veilMode===optics.mode));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
 }
 const play=btn(doc,'veilPlay','1','',()=>{
  reset();d.paused=!d.paused;if(!d.paused)frame='motion';refresh();
 });
 const quiet=btn(doc,'veilQuiet','1','净画面',()=>{
  const q=panel.dataset.quiet==='false';panel.dataset.quiet=String(q);d.cryoVeilQuiet=q;
  quiet.textContent=q?'显示巡礼控制':'净画面';quiet.setAttribute('aria-expanded',String(!q));
 });
 quiet.setAttribute('aria-expanded','true');
 const exit=btn(doc,'veilExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 header.append(element(doc,'strong','赫利俄斯冰霜卫星 · 一道亮柱就是一个喷口吗？'),play,quiet,exit);
 lens.append(element(doc,'small','镜头'));
 for(const [key,[u,name]] of Object.entries(VIEWS))lens.append(btn(doc,'veilView',key,name,()=>{
  reset();d.u=u;d.paused=true;frame=key;refresh();
 }));
 stage.append(element(doc,'small','喷发'));
 for(const [key,[name]] of Object.entries(MODES))stage.append(btn(doc,'veilMode',key,name,()=>{if(optics.setMode(key)){if(!d.paused||frame==='motion'){reset();d.u=VIEWS.fold[0];d.paused=true;frame='fold';}refresh();}}));
 const paper=element(doc,'details');
 paper.append(element(doc,'summary','虚构卫星 · 卡西尼类比及模型边界'),element(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){
  const a=element(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';paper.append(a);
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(header,lens,stage,result,paper);doc.body.append(panel);
 activeByDoc.set(doc,{d,panel,optics});refresh();
}

