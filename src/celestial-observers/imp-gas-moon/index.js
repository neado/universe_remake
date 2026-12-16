import {BOUNDARY,FILTERS,ID,SYSTEM,SOURCE,VIEWS,exact} from './model.js';
const lifetime=new WeakMap();
function el(doc,tag,text){const n=doc.createElement(tag);if(text)n.textContent=text;return n;}
function makeBtn(doc,key,value,label,fn){
 const n=el(doc,'button',label);n.type='button';n.dataset[key]=value;n.onclick=fn;return n;
}
function styles(doc){
 if(doc.getElementById('olympus-terraces-style'))return;
 const node=el(doc,'style',`
  [data-olympus-terraces]{box-sizing:border-box;position:fixed;z-index:27;left:50%;bottom:max(14px,env(safe-area-inset-bottom));width:min(750px,calc(100% - 18px));transform:translateX(-50%);padding:8px 12px;background:#101c27ee;color:#e6f0f2;border:1px solid #688b98;border-radius:10px;font:13px/1.4 system-ui;box-shadow:0 7px 29px #060c17aa}
  [data-olympus-terraces] header,[data-olympus-terraces] section{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 5px}
  [data-olympus-terraces] strong{color:#e1f4f5;font-size:14px;flex:1}
  [data-olympus-terraces] small{min-width:34px;color:#acccd7}
  [data-olympus-terraces] button{min-height:35px;padding:4px 8px;color:inherit;background:#183444;border:1px solid #6d909d;border-radius:7px;font:inherit;touch-action:manipulation}
  [data-olympus-terraces] button[aria-pressed=true]{background:#30616e;border-color:#b8e3e4}
  [data-olympus-terraces] :focus-visible{outline:2px solid #d7f9ff;outline-offset:2px}
  [data-olympus-terraces] output{display:block;color:#bbdce7}
  [data-olympus-terraces] details{margin-top:4px;color:#b1c8d1}
  [data-olympus-terraces] p{margin:5px 0}
  [data-olympus-terraces] a{display:inline-block;margin-right:11px;color:#b7e7f5}
  [data-olympus-terraces][data-quiet=true]{width:auto;left:auto;right:12px;bottom:12px;transform:none;border:0;box-shadow:none;background:none;padding:0}
  [data-olympus-terraces][data-quiet=true] header{margin:0}
  [data-olympus-terraces][data-quiet=true] :is(strong,section,output,details,[data-olympus-play],[data-olympus-exit]){display:none}
  body:has([data-olympus-terraces]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
  body:has([data-olympus-terraces][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
  body:has([data-olympus-terraces][data-quiet=true]) #ribbon-settings{display:none!important}
  @media(max-width:540px){[data-olympus-terraces]{width:calc(100% - 14px);padding:7px}
   [data-olympus-terraces] button{min-height:42px;padding:4px 6px}}
 `);
 node.id='olympus-terraces-style';doc.head.append(node);
}
export function syncOlympusTerraces(doc,scene,reset){
 const old=lifetime.get(doc), d=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(!valid||old?.d!==d){
  if(old){
   const focused=old.panel.contains(doc.activeElement);
   old.filters.setMode('natural');old.panel.remove();lifetime.delete(doc);
   if(focused)doc.getElementById('btn-colony')?.focus({preventScroll:true});
  }
  if(!valid)return;
 }
 if(old?.d===d)return;
 const entry=scene.wonderMeshes.find(it=>exact(SYSTEM,it.spec));
 const filters=entry?.mesh?.userData?.olympusTerraces;
 if(filters?.id!==ID)return;
 styles(doc);filters.setMode('natural');
 const panel=el(doc,'aside'), header=el(doc,'header');
 panel.dataset.olympusTerraces=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','奥林匹斯冰霜卫星 · 原生折湾地貌');
 const note=el(doc,'output');note.dataset.olympusReadout='natural';note.setAttribute('aria-live','polite');
 const proof=el(doc,'details');
 proof.append(el(doc,'summary','虚构卫星 · Voyager 2 形态类比'),el(doc,'p',BOUNDARY));
 for(const [label,url] of SOURCE){const a=el(doc,'a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';proof.append(a);}
 let view='motion',mode='natural';
 const read=()=>{
  panel.dataset.view=view;panel.dataset.mode=mode;
  panel.querySelectorAll('[data-olympus-view]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.olympusView===view)));
  panel.querySelectorAll('[data-olympus-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.olympusFilter===mode)));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  note.dataset.olympusReadout=mode;
  note.textContent=FILTERS[mode][1]+' · '+(view==='motion'?(d.paused?'暂停':'飞行中'):VIEWS[view][1]);
 };
 const play=makeBtn(doc,'olympusPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';read();});
 const quiet=makeBtn(doc,'olympusQuiet','1','清爽取景',()=>{
  const q=panel.dataset.quiet!=='true';panel.dataset.quiet=String(q);d.olympusQuiet=q;
  quiet.textContent=q?'显示观测控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!q));
 });
 quiet.setAttribute('aria-expanded','true');
 const exit=makeBtn(doc,'olympusExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 header.append(el(doc,'strong','奥林匹斯冰霜卫星 / 折湾阶地'),play,exit,quiet);
 const cameras=el(doc,'section');cameras.append(el(doc,'small','镜头'));
 for(const [name,[u,label]] of Object.entries(VIEWS))cameras.append(makeBtn(doc,'olympusView',name,label,()=>{
  reset();d.u=u;d.paused=true;view=name;read();
 }));
 const layers=el(doc,'section');layers.append(el(doc,'small','测绘'));
 for(const [name,[label]] of Object.entries(FILTERS))layers.append(makeBtn(doc,'olympusFilter',name,label,()=>{
  if(filters.setMode(name)){mode=name;read();}
 }));
 panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
 panel.append(header,cameras,layers,note,proof);doc.body.append(panel);
 lifetime.set(doc,{d,panel,filters});read();
}
