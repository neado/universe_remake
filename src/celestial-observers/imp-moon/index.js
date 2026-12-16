import {BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,LIGHTS,exact} from './model.js';

const activeByDoc=new WeakMap();
function element(doc,name,text){
 const n=doc.createElement(name);if(text)n.textContent=text;return n;
}
function css(doc){
 if(doc.getElementById('pale-moon-theme'))return;
 const s=element(doc,'style',`
[data-pale-moon]{position:fixed;z-index:26;box-sizing:border-box;left:50%;bottom:max(9px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(747px,calc(100% - 16px));background:#111b29ef;border:1px solid #8095a3;border-radius:8px;padding:7px 12px;color:#e4ecec;font:13px/1.34 system-ui,sans-serif}
[data-pale-moon] header,[data-pale-moon] section{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:0 0 5px}
[data-pale-moon] header strong{color:#e4e4d3;flex:1}[data-pale-moon] section small{width:48px;color:#b6ccd4}
[data-pale-moon] button{color:#edf5f3;background:#263845;min-height:35px;padding:4px 8px;font:inherit;border:1px solid #8097a0;border-radius:5px;touch-action:manipulation}
[data-pale-moon] button[aria-pressed=true]{background:#465b60;border-color:#cbdfd7}
[data-pale-moon] :focus-visible{outline:2px solid #e7dec4;outline-offset:2px}
[data-pale-moon] output{color:#d8e8e8;display:block;margin:3px 0 4px}
[data-pale-moon] details{background:#172631;padding:4px 6px;margin-top:3px;color:#ccdedf;font-size:11.7px}
[data-pale-moon] details p{margin:4px 0}
[data-pale-moon] a{color:#bbe7dc;display:inline-block;margin-right:9px}
[data-pale-moon][data-quiet=true]{bottom:10px;right:9px;left:auto;width:auto;padding:0;transform:none;border:0;background:none}
[data-pale-moon][data-quiet=true] header{margin:0}
[data-pale-moon][data-quiet=true] :is(strong,section,output,details,[data-pale-exit],[data-pale-play]){display:none}
body:has([data-pale-moon]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
body:has([data-pale-moon][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
body:has([data-pale-moon][data-quiet=true]) #ribbon-settings{display:none!important}
@media(max-width:610px){[data-pale-moon]{padding:6px 8px}[data-pale-moon] button{min-height:44px}[data-pale-moon] section small{width:30px}}
 `);
 s.id='pale-moon-theme';doc.head.append(s);
}
function btn(doc,key,value,txt,fn){
 const b=element(doc,'button',txt);b.type='button';b.dataset[key]=value;b.addEventListener('click',fn);return b;
}
export function syncPaleMoon(doc,scene,reset){
 const old=activeByDoc.get(doc),d=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(!valid||old?.d!==d){
  if(old){
   const focused=old.panel.contains(doc.activeElement);old.optics.setMode('natural');
   old.panel.remove();activeByDoc.delete(doc);
   if(focused)doc.getElementById('btn-colony')?.focus({preventScroll:true});
  }
  if(!valid)return;
 }
 if(old?.d===d)return;
 const target=scene.wonderMeshes.find(e=>exact(SYSTEM,e.spec));
 const optics=target?.mesh?.userData?.paleMoon;
 if(!optics)return;
 css(doc);optics.setMode('natural');
 const panel=element(doc,'aside'), header=element(doc,'header'), lens=element(doc,'section'), light=element(doc,'section');
 panel.dataset.paleMoon=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','苍白要塞卫星 · 原生巡礼、射纹与照明对照');
 const result=element(doc,'output');result.setAttribute('aria-live','polite');
 let frame='motion';
 function refresh(){
  panel.dataset.view=frame;panel.dataset.mode=optics.mode;
  result.dataset.paleReadout=optics.mode;result.textContent=LIGHTS[optics.mode][1];
  for(const b of lens.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.paleView===frame));
  for(const b of light.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.paleMode===optics.mode));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
 }
 const play=btn(doc,'palePlay','1','',()=>{
  reset();d.paused=!d.paused;if(!d.paused)frame='motion';refresh();
 });
 const quiet=btn(doc,'paleQuiet','1','净画面',()=>{
  const q=panel.dataset.quiet==='false';panel.dataset.quiet=String(q);d.paleMoonQuiet=q;
  quiet.textContent=q?'显示巡礼控制':'净画面';quiet.setAttribute('aria-expanded',String(!q));
 });
 quiet.setAttribute('aria-expanded','true');
 const exit=btn(doc,'paleExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 header.append(element(doc,'strong','苍白要塞卫星 · 亮射纹'),play,quiet,exit);
 lens.append(element(doc,'small','镜头'));
 for(const [key,[u,name]] of Object.entries(VIEWS))lens.append(btn(doc,'paleView',key,name,()=>{
  reset();d.u=u;d.paused=true;frame=key;refresh();
 }));
 light.append(element(doc,'small','光照'));
 for(const [key,[name]] of Object.entries(LIGHTS))light.append(btn(doc,'paleMode',key,name,()=>{if(optics.setMode(key))refresh();}));
 const paper=element(doc,'details');
 paper.append(element(doc,'summary','虚构天体 · 实拍类比与模型边界'),element(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){
  const a=element(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';paper.append(a);
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(header,lens,light,result,paper);doc.body.append(panel);
 activeByDoc.set(doc,{d,panel,optics});refresh();
}
