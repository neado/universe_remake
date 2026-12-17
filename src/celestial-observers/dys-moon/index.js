import {BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,MODES,exact} from './model.js';

const activeByDoc=new WeakMap();
function element(doc,name,text){
 const n=doc.createElement(name);if(text)n.textContent=text;return n;
}
function css(doc){
 if(doc.getElementById('frost-rebound-theme'))return;
 const s=element(doc,'style',`
[data-frost-rebound]{position:fixed;z-index:26;box-sizing:border-box;left:50%;bottom:max(9px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(798px,calc(100% - 16px));background:#141a20f5;max-height:60vh;overflow-y:auto;border:1px solid #547386;border-radius:8px;padding:7px 12px;color:#e4ecec;font:13px/1.34 system-ui,sans-serif}
[data-frost-rebound] header,[data-frost-rebound] section{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:0 0 5px}
[data-frost-rebound] header strong{color:#e4e4d3;flex:1}[data-frost-rebound] section small{width:33px;color:#b6ccd4}
[data-frost-rebound] button{color:#edf5f3;background:#263845;min-height:35px;padding:4px 8px;font:inherit;border:1px solid #8097a0;border-radius:5px;touch-action:manipulation}
[data-frost-rebound] button[aria-pressed=true]{background:#195875;border-color:#99d8ea}
[data-frost-rebound] :focus-visible{outline:2px solid #e7dec4;outline-offset:2px}
[data-frost-rebound] output{color:#d8e8e8;display:block;margin:3px 0 4px}
[data-frost-rebound] figure{float:right;margin:1px 0 0 8px;font-size:11px;text-align:center;color:#cedeea}
[data-frost-rebound] svg{display:block;width:185px;height:57px;margin-top:2px;background:#07101a}
@media(max-width:740px){[data-frost-rebound] figure{display:none}}
[data-frost-rebound] details{clear:both;background:#172631;padding:4px 6px;margin-top:3px;color:#ccdedf;font-size:11.7px}
[data-frost-rebound] details p{margin:4px 0}
[data-frost-rebound] a{color:#bbe7dc;display:inline-block;margin-right:9px}
[data-frost-rebound][data-quiet=true]{bottom:10px;right:9px;left:auto;width:auto;padding:0;transform:none;border:0;background:none}
[data-frost-rebound][data-quiet=true] header{margin:0}
[data-frost-rebound][data-quiet=true] :is(strong,section,figure,output,details,[data-frost-exit],[data-frost-play]){display:none}
body:has([data-frost-rebound]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
body:has([data-frost-rebound][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
body:has([data-frost-rebound][data-quiet=true]) #ribbon-settings{display:none!important}
@media(max-width:610px){[data-frost-rebound]{padding:6px 8px}[data-frost-rebound] button{min-height:44px}[data-frost-rebound] section small{width:30px}}
 `);
 s.id='frost-rebound-theme';doc.head.append(s);
}
function btn(doc,key,value,txt,fn){
 const b=element(doc,'button',txt);b.type='button';b.dataset[key]=value;b.addEventListener('click',fn);return b;
}
function sectionPlot(doc){
 const figure=element(doc,'figure'),ns='http://www.w3.org/2000/svg';
 const svg=doc.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 185 57');
 const line=(col,attr)=>{
  const path=doc.createElementNS(ns,'polyline');
  path.setAttribute('fill','none');path.setAttribute('stroke',col);path.setAttribute('stroke-width','1.45');
  if(attr)path.setAttribute('stroke-dasharray',attr);svg.append(path);
  return arr=>path.setAttribute('points',arr.map((h,i)=>(3+179*i/(arr.length-1)).toFixed(1)+','+(13-290*h).toFixed(1)).join(' '));
 };
 const old=line('#e4a767','3 2'),surface=line('#b5e9fa');
 figure.append(element(doc,'figcaption','坑底剖面 · 虚线为初始坑形'),svg);
 return {figure,draw:optics=>{
  const [bed]=optics.profiles;
  old(bed);surface(optics.profiles[MODES[optics.mode][2]]);
 }};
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
export function syncFrostRebound(doc,scene,reset){
 const old=activeByDoc.get(doc),d=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(!valid||old?.d!==d){
  if(old){
   const focused=old.panel.contains(doc.activeElement);old.optics.setMode('uplift');
   old.panel.remove();activeByDoc.delete(doc);
   if(focused&&!valid)restoreGuide(doc,scene);
  }
  if(!valid)return;
 }
 if(old?.d===d)return;
 const target=scene.wonderMeshes.find(e=>exact(SYSTEM,e.spec));
 const optics=target?.mesh?.userData?.frostRebound;
 if(!optics)return;
 css(doc);optics.setMode('uplift');
 const panel=element(doc,'aside'), header=element(doc,'header'), lens=element(doc,'section'), stage=element(doc,'section');
 panel.dataset.frostRebound=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','霜岩采矿卫星 · 复杂撞击坑');
 const result=element(doc,'output');result.setAttribute('aria-live','polite');
 const plot=sectionPlot(doc);let frame='motion';
 function refresh(){
  panel.dataset.view=frame;panel.dataset.mode=optics.mode;
  result.dataset.frostReadout=optics.mode;result.textContent=MODES[optics.mode][1];plot.draw(optics);
  for(const b of lens.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.frostView===frame));
  for(const b of stage.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.frostMode===optics.mode));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
 }
 const play=btn(doc,'frostPlay','1','',()=>{
  reset();d.paused=!d.paused;if(!d.paused)frame='motion';refresh();
 });
 const quiet=btn(doc,'frostQuiet','1','净画面',()=>{
  const q=panel.dataset.quiet==='false';panel.dataset.quiet=String(q);d.frostReboundQuiet=q;
  quiet.textContent=q?'显示巡礼控制':'净画面';quiet.setAttribute('aria-expanded',String(!q));
 });
 quiet.setAttribute('aria-expanded','true');
 const exit=btn(doc,'frostExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 header.append(element(doc,'strong','霜岩采矿卫星 · 坑底为什么有山？'),play,quiet,exit);
 lens.append(element(doc,'small','镜头'));
 for(const [key,[u,name]] of Object.entries(VIEWS))lens.append(btn(doc,'frostView',key,name,()=>{
  reset();d.u=u;d.paused=true;frame=key;refresh();
 }));
 stage.append(element(doc,'small','对照'));
 for(const [key,[name]] of Object.entries(MODES))stage.append(btn(doc,'frostMode',key,name,()=>{if(optics.setMode(key)){if(!d.paused||frame==='motion'){reset();d.u=VIEWS.basin[0];d.paused=true;frame='basin';}refresh();}}));
 const paper=element(doc,'details');
 paper.append(element(doc,'summary','虚构卫星 · 月面类比与模型边界'),element(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){
  const a=element(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';paper.append(a);
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(header,plot.figure,lens,stage,result,paper);doc.body.append(panel);
 activeByDoc.set(doc,{d,panel,optics});refresh();
}
