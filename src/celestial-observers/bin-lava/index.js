import {BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,STAGES,exact} from './model.js';

const activeByDoc=new WeakMap();
function element(doc,name,text){
 const n=doc.createElement(name);if(text)n.textContent=text;return n;
}
function css(doc){
 if(doc.getElementById('ash-island-theme'))return;
 const s=element(doc,'style',`
[data-ash-island]{position:fixed;z-index:26;box-sizing:border-box;left:50%;bottom:max(9px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(747px,calc(100% - 16px));background:#151823f5;max-height:57vh;overflow-y:auto;border:1px solid #967667;border-radius:8px;padding:7px 12px;color:#e4ecec;font:13px/1.34 system-ui,sans-serif}
[data-ash-island] header,[data-ash-island] section{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:0 0 5px}
[data-ash-island] header strong{color:#ffd9ab;flex:1}[data-ash-island] section small{width:40px;color:#b6ccd4}
[data-ash-island] button{color:#edf5f3;background:#2c2d37;min-height:35px;padding:4px 8px;font:inherit;border:1px solid #8097a0;border-radius:5px;touch-action:manipulation}
[data-ash-island] button[aria-pressed=true]{background:#5a4130;border-color:#f2c188}
[data-ash-island] :focus-visible{outline:2px solid #e7dec4;outline-offset:2px}
[data-ash-island] output{color:#d8e8e8;display:block;margin:3px 0 4px}
[data-ash-island] details{background:#172631;padding:4px 6px;margin-top:3px;color:#ccdedf;font-size:11.7px}
[data-ash-island] details p{margin:4px 0}
[data-ash-island] a{color:#bbe7dc;display:inline-block;margin-right:9px}
[data-ash-island][data-quiet=true]{bottom:10px;right:9px;left:auto;width:auto;padding:0;transform:none;border:0;background:none}
[data-ash-island][data-quiet=true] header{margin:0}
[data-ash-island][data-quiet=true] :is(strong,section,output,details,[data-front-exit],[data-front-play]){display:none}
[data-ash-island] input{accent-color:#f9b278;min-width:120px;flex:1}[data-ash-island] summary{cursor:pointer}
body:has([data-ash-island]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
body:has([data-ash-island][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
body:has([data-ash-island][data-quiet=true]) #ribbon-settings{display:none!important}
@media(max-width:610px){[data-ash-island]{padding:6px 8px}[data-ash-island] button{min-height:44px}[data-ash-island] section small{width:30px}}
 `);
 s.id='ash-island-theme';doc.head.append(s);
}
function btn(doc,key,value,txt,fn){
 const b=element(doc,'button',txt);b.type='button';b.dataset[key]=value;b.addEventListener('click',fn);return b;
}
function focusGuide(doc,scene,n=12){
 const w=doc.defaultView,b=doc.getElementById('btn-colony');
 if(!w||!b)return;
 w.requestAnimationFrame(()=>{
  if(activeByDoc.has(doc)||scene.currentSystemId!==SYSTEM||scene.wonderDive?.active||doc.activeElement!==doc.body)return;
  if(b.getClientRects().length&&w.getComputedStyle(b).visibility==='visible'){b.focus({preventScroll:true});return;}
  if(n>1)focusGuide(doc,scene,n-1);
 });
}
export function syncAshIsland(doc,scene,reset){
 const old=activeByDoc.get(doc),d=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID&&!scene.skyPass;
 if(old&&(!valid||old.d!==d)){
  const focused=old.panel.contains(doc.activeElement);
  old.optics.setObservation(false);old.panel.remove();activeByDoc.delete(doc);
  if(focused&&!valid)focusGuide(doc,scene);
 }
 if(!valid||old?.d===d)return;
 const optics=scene.wonderMeshes.find(e=>exact(SYSTEM,e.spec))?.mesh?.userData?.ashIsland;
 if(!optics)return;
 css(doc);optics.setObservation(true);d.ashIslandQuiet=false;
 const panel=element(doc,'aside'),header=element(doc,'header'),lens=element(doc,'section'),stage=element(doc,'section');
 panel.dataset.ashIsland=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','灼热潮汐火山星 · 洼地更新实验');
 const result=element(doc,'output');result.setAttribute('aria-live','polite');
 const slider=element(doc,'input');slider.type='range';slider.min='0';slider.max='100';slider.step='1';
 slider.setAttribute('aria-label','更新进程（示意百分比）');slider.dataset.frontScrub='';
 let frame='motion',mode='split',t=STAGES.split[0];
 function refresh(){
  panel.dataset.view=frame;panel.dataset.mode=mode;
  optics.setTime(t);
  if(t>=0)slider.value=String(Math.round(t*100));
  slider.setAttribute('aria-valuetext',t>=0?slider.value+'%':'热信号关闭');
  result.dataset.frontReadout=mode;
  result.textContent=(t>=0?'模型进程 '+slider.value+'% · ':'')+(STAGES[mode]?.[2]??'拉动进程：最亮的部分刚更新，先前经过的地方渐暗。');
  for(const b of lens.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.frontView===frame));
  for(const b of stage.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.frontMode===mode));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
 }
 function inspect(time,key){
  reset();
  if(!d.paused||frame==='motion'){d.u=VIEWS.basin[0];frame='basin';}
  d.paused=true;t=time;mode=key;refresh();
 }
 const play=btn(doc,'frontPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)frame='motion';refresh();});
 const quiet=btn(doc,'frontQuiet','1','净画面',()=>{
  const q=panel.dataset.quiet==='false';panel.dataset.quiet=String(q);d.ashIslandQuiet=q;
  quiet.textContent=q?'显示巡礼控制':'净画面';quiet.setAttribute('aria-expanded',String(!q));
 });
 quiet.setAttribute('aria-expanded','true');
 const exit=btn(doc,'frontExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 header.append(element(doc,'strong','灼热潮汐火山星 · 两道火线在哪相遇？'),play,quiet,exit);
 lens.append(element(doc,'small','镜头'));
 for(const [key,[u,name]] of Object.entries(VIEWS))lens.append(btn(doc,'frontView',key,name,()=>{
  reset();d.u=u;d.paused=true;frame=key;refresh();
 }));
 stage.append(element(doc,'small','更新'));
 for(const [key,[time,name]] of Object.entries(STAGES))stage.append(btn(doc,'frontMode',key,name,()=>inspect(time,key)));
 slider.addEventListener('input',()=>inspect(Number(slider.value)/100,'scrub'));stage.append(slider);
 const paper=element(doc,'details');
 paper.append(element(doc,'summary','虚构火山星 · 木卫一的掩星观测与模型边界'),element(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){
  const a=element(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';paper.append(a);
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(header,lens,stage,result,paper);doc.body.append(panel);
 activeByDoc.set(doc,{d,panel,optics});refresh();
}

