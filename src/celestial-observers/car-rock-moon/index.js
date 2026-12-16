import {BOUNDARY,ID,SYSTEM,SOURCES,VIEWS,MODES,exact} from './model.js';

const activeByDoc=new WeakMap();
function element(doc,name,text){
 const n=doc.createElement(name);if(text)n.textContent=text;return n;
}
function css(doc){
 if(doc.getElementById('cassini-ash-theme'))return;
 const s=element(doc,'style',`
[data-cassini-ash]{position:fixed;z-index:26;box-sizing:border-box;left:50%;bottom:max(9px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(747px,calc(100% - 16px));background:#111b29ef;border:1px solid #8095a3;border-radius:8px;padding:7px 12px;color:#e4ecec;font:13px/1.34 system-ui,sans-serif}
[data-cassini-ash] header,[data-cassini-ash] section{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:0 0 5px}
[data-cassini-ash] header strong{color:#e4e4d3;flex:1}[data-cassini-ash] section small{width:48px;color:#b6ccd4}
[data-cassini-ash] button{color:#edf5f3;background:#263845;min-height:35px;padding:4px 8px;font:inherit;border:1px solid #8097a0;border-radius:5px;touch-action:manipulation}
[data-cassini-ash] button[aria-pressed=true]{background:#465b60;border-color:#cbdfd7}
[data-cassini-ash] :focus-visible{outline:2px solid #e7dec4;outline-offset:2px}
[data-cassini-ash] output{color:#d8e8e8;display:block;margin:3px 0 4px}
[data-cassini-ash] details{background:#172631;padding:4px 6px;margin-top:3px;color:#ccdedf;font-size:11.7px}
[data-cassini-ash] details p{margin:4px 0}
[data-cassini-ash] a{color:#bbe7dc;display:inline-block;margin-right:9px}
[data-cassini-ash][data-quiet=true]{bottom:10px;right:9px;left:auto;width:auto;padding:0;transform:none;border:0;background:none}
[data-cassini-ash][data-quiet=true] header{margin:0}
[data-cassini-ash][data-quiet=true] :is(strong,section,output,details,[data-ash-exit],[data-ash-play]){display:none}
body:has([data-cassini-ash]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
body:has([data-cassini-ash][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
body:has([data-cassini-ash][data-quiet=true]) #ribbon-settings{display:none!important}
@media(max-width:610px){[data-cassini-ash]{padding:6px 8px}[data-cassini-ash] button{min-height:44px}[data-cassini-ash] section small{width:30px}}
 `);
 s.id='cassini-ash-theme';doc.head.append(s);
}
function btn(doc,key,value,txt,fn){
 const b=element(doc,'button',txt);b.type='button';b.dataset[key]=value;b.addEventListener('click',fn);return b;
}
export function syncCassiniAsh(doc,scene,reset){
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
 const optics=target?.mesh?.userData?.cassiniAsh;
 if(!optics)return;
 css(doc);optics.setMode('natural');
 const panel=element(doc,'aside'), header=element(doc,'header'), lens=element(doc,'section'), light=element(doc,'section');
 panel.dataset.cassiniAsh=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','卡西尼灰岩外卫星 · 原生巡礼、凹坑链与折肩');
 const result=element(doc,'output');result.setAttribute('aria-live','polite');
 let frame='motion';
 function refresh(){
  panel.dataset.view=frame;panel.dataset.mode=optics.mode;
  result.dataset.ashReadout=optics.mode;result.textContent=MODES[optics.mode][1];
  for(const b of lens.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.ashView===frame));
  for(const b of light.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.ashMode===optics.mode));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
 }
 const play=btn(doc,'ashPlay','1','',()=>{
  reset();d.paused=!d.paused;if(!d.paused)frame='motion';refresh();
 });
 const quiet=btn(doc,'ashQuiet','1','净画面',()=>{
  const q=panel.dataset.quiet==='false';panel.dataset.quiet=String(q);d.cassiniAshQuiet=q;
  quiet.textContent=q?'显示巡礼控制':'净画面';quiet.setAttribute('aria-expanded',String(!q));
 });
 quiet.setAttribute('aria-expanded','true');
 const exit=btn(doc,'ashExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 header.append(element(doc,'strong','卡西尼灰岩外卫星 · 折肩凹坑'),play,quiet,exit);
 lens.append(element(doc,'small','镜头'));
 for(const [key,[u,name]] of Object.entries(VIEWS))lens.append(btn(doc,'ashView',key,name,()=>{
  reset();d.u=u;d.paused=true;frame=key;refresh();
 }));
 light.append(element(doc,'small','光照'));
 for(const [key,[name]] of Object.entries(MODES))light.append(btn(doc,'ashMode',key,name,()=>{if(optics.setMode(key)){if(key!=='natural'&&!d.paused){reset();d.u=VIEWS.chain[0];d.paused=true;frame='chain';}refresh();}}));
 const paper=element(doc,'details');
 paper.append(element(doc,'summary','虚构天体 · 实拍类比与模型边界'),element(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){
  const a=element(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';paper.append(a);
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(header,lens,light,result,paper);doc.body.append(panel);
 activeByDoc.set(doc,{d,panel,optics});refresh();
}
