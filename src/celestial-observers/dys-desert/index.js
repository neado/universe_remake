import {BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,MODES,exact} from './model.js';

const activeByDoc=new WeakMap();
function element(doc,name,text){
 const n=doc.createElement(name);if(text)n.textContent=text;return n;
}
function css(doc){
 if(doc.getElementById('slide-runout-theme'))return;
 const s=element(doc,'style',`
[data-slide-runout]{position:fixed;z-index:26;box-sizing:border-box;left:50%;bottom:max(9px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(798px,calc(100% - 16px));background:#1f1815f5;max-height:60vh;overflow-y:auto;border:1px solid #826445;border-radius:8px;padding:7px 12px;color:#e4ecec;font:13px/1.34 system-ui,sans-serif}
[data-slide-runout] header,[data-slide-runout] section{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:0 0 5px}
[data-slide-runout] header strong{color:#e4e4d3;flex:1}[data-slide-runout] section small{width:33px;color:#b6ccd4}
[data-slide-runout] button{color:#edf5f3;background:#403029;min-height:35px;padding:4px 8px;font:inherit;border:1px solid #a48d7b;border-radius:5px;touch-action:manipulation}
[data-slide-runout] button[aria-pressed=true]{background:#904424;border-color:#f9cb78}
[data-slide-runout] :focus-visible{outline:2px solid #e7dec4;outline-offset:2px}
[data-slide-runout] output{color:#d8e8e8;display:block;margin:3px 0 4px}
[data-slide-runout] figure{float:right;margin:1px 0 0 8px;font-size:11px;text-align:center;color:#cedeea}
[data-slide-runout] svg{display:block;width:185px;height:57px;margin-top:2px;background:#07101a}
@media(max-width:740px){[data-slide-runout] figure{display:none}}
[data-slide-runout] details{clear:both;background:#2b211e;padding:4px 6px;margin-top:3px;color:#ccdedf;font-size:11.7px}
[data-slide-runout] details p{margin:4px 0}
[data-slide-runout] a{color:#bbe7dc;display:inline-block;margin-right:9px}
[data-slide-runout][data-quiet=true]{bottom:10px;right:9px;left:auto;width:auto;padding:0;transform:none;border:0;background:none}
[data-slide-runout][data-quiet=true] header{margin:0}
[data-slide-runout][data-quiet=true] :is(strong,section,figure,output,details,[data-slide-exit],[data-slide-play]){display:none}
body:has([data-slide-runout]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
body:has([data-slide-runout][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
body:has([data-slide-runout][data-quiet=true]) #ribbon-settings{display:none!important}
@media(max-width:610px){[data-slide-runout]{padding:6px 8px}[data-slide-runout] button{min-height:44px}[data-slide-runout] section small{width:30px}}
 `);
 s.id='slide-runout-theme';doc.head.append(s);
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
  return arr=>path.setAttribute('points',arr.map((h,i)=>(3+179*i/(arr.length-1)).toFixed(1)+','+(17-335*h).toFixed(1)).join(' '));
 };
 const old=line('#e4a767','3 2'),surface=line('#b5e9fa');
 figure.append(element(doc,'figcaption','横切谷底 · 虚线为基底'),svg);
 return {figure,draw:optics=>{
  const [bed]=optics.profiles;
  old(bed);surface(optics.profiles[Math.min(2,MODES[optics.mode][2])]);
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
export function syncSlideRunout(doc,scene,reset){
 const old=activeByDoc.get(doc),d=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(!valid||old?.d!==d){
  if(old){
   const focused=old.panel.contains(doc.activeElement);old.optics.setMode('both');old.optics.lock(false);
   old.panel.remove();activeByDoc.delete(doc);
   if(focused&&!valid)restoreGuide(doc,scene);
  }
  if(!valid)return;
 }
 if(old?.d===d)return;
 const target=scene.wonderMeshes.find(e=>exact(SYSTEM,e.spec));
 const optics=target?.mesh?.userData?.slideRunout;
 if(!optics)return;
 css(doc);optics.setMode('both');optics.lock(true);
 const panel=element(doc,'aside'), header=element(doc,'header'), lens=element(doc,'section'), stage=element(doc,'section');
 panel.dataset.slideRunout=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','焦土峡谷 · 双滑坡剖面');
 const result=element(doc,'output');result.setAttribute('aria-live','polite');
 const plot=sectionPlot(doc);let frame='motion';
 function refresh(){
  panel.dataset.view=frame;panel.dataset.mode=optics.mode;
  result.dataset.slideReadout=optics.mode;result.textContent=MODES[optics.mode][1];
  if(optics.mode==='depth'){
   const depth=optics.profiles[2].reduce((m,h,i)=>Math.max(m,h-optics.profiles[0][i]),0);
   result.textContent+=' 横剖面峰值：'+(100*depth/optics.peak).toFixed(1)+'%。';
  }
  plot.draw(optics);
  for(const b of lens.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.slideView===frame));
  for(const b of stage.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.slideMode===optics.mode));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
 }
 const play=btn(doc,'slidePlay','1','',()=>{
  reset();d.paused=!d.paused;if(!d.paused)frame='motion';refresh();
 });
 const quiet=btn(doc,'slideQuiet','1','净画面',()=>{
  const q=panel.dataset.quiet==='false';panel.dataset.quiet=String(q);d.slideRunoutQuiet=q;
  quiet.textContent=q?'显示巡礼控制':'净画面';quiet.setAttribute('aria-expanded',String(!q));
 });
 quiet.setAttribute('aria-expanded','true');
 const exit=btn(doc,'slideExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 header.append(element(doc,'strong','焦土峡谷 · 碎屑如何分流？'),play,quiet,exit);
 lens.append(element(doc,'small','镜头'));
 for(const [key,[u,name]] of Object.entries(VIEWS))lens.append(btn(doc,'slideView',key,name,()=>{
  reset();d.u=u;d.paused=true;frame=key;refresh();
 }));
 stage.append(element(doc,'small','定光'));
 for(const [key,[name]] of Object.entries(MODES))stage.append(btn(doc,'slideMode',key,name,()=>{if(optics.setMode(key)){if(!d.paused||frame==='motion'){reset();d.u=VIEWS.trough[0];d.paused=true;frame='trough';}refresh();}}));
 const paper=element(doc,'details');
 paper.append(element(doc,'summary','虚构行星 · 火星滑坡与模型边界'),element(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){
  const a=element(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';paper.append(a);
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(header,plot.figure,lens,stage,result,paper);doc.body.append(panel);
 activeByDoc.set(doc,{d,panel,optics});refresh();
}
