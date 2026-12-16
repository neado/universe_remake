import {BOUNDARY,ID,SYSTEM,LAYERS,SOURCES,VIEWS,exact} from './model.js';
const mounted=new WeakMap();
function element(doc,name,text){
 const el=doc.createElement(name);if(text)el.textContent=text;return el;
}
function button(doc,key,value,caption,push){
 const b=element(doc,'button',caption);b.type='button';b.dataset[key]=value;b.onclick=push;return b;
}
function themed(doc){
 if(doc.getElementById('pilgrim-comet-style'))return;
 const css=element(doc,'style',`
  [data-pilgrim-comet]{box-sizing:border-box;position:fixed;z-index:26;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(790px,calc(100% - 20px));padding:8px 12px;color:#e8ebed;background:#101a26ee;border:1px solid #677889;border-radius:10px;box-shadow:0 8px 32px #070c17aa;font:12.8px/1.38 system-ui,sans-serif}
  [data-pilgrim-comet] header,[data-pilgrim-comet] section{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 5px}
  [data-pilgrim-comet] header strong{color:#f0d7b0;font-size:14px;flex:1}[data-pilgrim-comet] header{gap:5px}
  [data-pilgrim-comet] section small{width:53px;color:#adbac7}
  [data-pilgrim-comet] button{border:1px solid #6c8496;border-radius:6px;padding:4px 8px;min-height:32px;background:#1a2d3f;color:#edf3fa;touch-action:manipulation;font:inherit}
  [data-pilgrim-comet] button[aria-pressed=true]{background:#3b556a;border-color:#a5e2f4}
  [data-pilgrim-comet] :focus-visible{outline:2px solid #e0b47b;outline-offset:2px}
  [data-pilgrim-comet] output{display:block;margin-top:6px;color:#cfe2e8}
  [data-pilgrim-comet] details{color:#afbac5;font-size:11.5px;margin-top:4px;line-height:1.35}
  [data-pilgrim-comet] p{margin:5px 0;max-width:76ch}
  [data-pilgrim-comet] a{color:#abcde4;margin-right:12px;display:inline-block}
  [data-pilgrim-comet][data-quiet=true]{transform:none;left:auto;right:12px;width:auto;bottom:12px;padding:0;background:none;border:0;box-shadow:none}
  [data-pilgrim-comet][data-quiet=true] header{margin:0}
  [data-pilgrim-comet][data-quiet=true] :is(strong,section,output,details,[data-impcomet-exit],[data-impcomet-play]){display:none}
  body:has([data-pilgrim-comet]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
  body:has([data-pilgrim-comet][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings){visibility:hidden}
  @media(max-width:540px){
   [data-pilgrim-comet]{width:calc(100% - 14px);padding:7px}
   [data-pilgrim-comet] section small{width:36px}
   [data-pilgrim-comet] button{min-height:42px;padding:4px 6px}
  }
 `);
 css.id='pilgrim-comet-style'; doc.head.append(css);
}
export function syncPilgrimComet(doc,scene,reset){
 const old=mounted.get(doc);
 const d=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(!valid || old?.d!==d){
  if(old){
   const restore=old.panel.contains(doc.activeElement);
   old.optics.setLayer('both');old.panel.remove();mounted.delete(doc);
   if(restore)doc.getElementById('btn-colony')?.focus({preventScroll:true});
  }
  if(!valid)return;
 }
 if(old?.d===d)return;
 const entry=scene.wonderMeshes.find(it=>exact(SYSTEM,it.spec));
 const optics=entry?.mesh?.userData.pilgrimComet;
 if(!optics)return;
 themed(doc);
 optics.setLayer('both');
 const panel=element(doc,'aside'), header=element(doc,'header');
 panel.dataset.pilgrimComet='imp-comet';panel.dataset.quiet='false';
 panel.setAttribute('aria-label','帝国巡礼长尾彗星 · 原生飞行观测');
 const readout=element(doc,'output');readout.dataset.impcometReadout='both';readout.setAttribute('aria-live','polite');
 const details=element(doc,'details');
 const summary=element(doc,'summary','虚构天体 · 实拍类比与模型边界');
 const desc=element(doc,'p',BOUNDARY);details.append(summary,desc);
 for(const [label,url] of SOURCES){
  const a=element(doc,'a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';details.append(a);
 }
 let view='motion';
 let layer='both';
 const refresh=()=>{
  panel.dataset.view=view;
  panel.dataset.layer=layer;
  for(const b of panel.querySelectorAll('[data-impcomet-view]'))b.setAttribute('aria-pressed',String(b.dataset.impcometView===view));
  for(const b of panel.querySelectorAll('[data-impcomet-layer]'))b.setAttribute('aria-pressed',String(b.dataset.impcometLayer===layer));
  playback.textContent=d.paused?'继续巡礼':'暂停巡礼';
  readout.dataset.impcometReadout=layer;readout.textContent=LAYERS[layer][1]+' · '+(view==='motion'?(d.paused?'暂停':'飞行中'):VIEWS[view][1]);
 };
 const playback=button(doc,'impcometPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';refresh();});
 const quiet=button(doc,'impcometQuiet','1','清爽取景',()=>{
  const minimal=panel.dataset.quiet!=='true';
  panel.dataset.quiet=String(minimal);d.pilgrimCometQuiet=minimal;
  quiet.textContent=minimal?'显示双尾控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!minimal));
 });
 quiet.setAttribute('aria-expanded','true');
 const exit=button(doc,'impcometExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 header.append(element(doc,'strong','巡礼彗星 / 双尾观测'),playback,exit,quiet);
 const control=element(doc,'section');
 control.append(element(doc,'small','镜头'));
 for(const [key,[u,name]] of Object.entries(VIEWS))control.append(button(doc,'impcometView',key,name,()=>{
  reset();d.u=u;d.paused=true;view=key;refresh();
 }));
 const filters=element(doc,'section');
 filters.append(element(doc,'small','分层'));
 for(const [key,[name]] of Object.entries(LAYERS))filters.append(button(doc,'impcometLayer',key,name,()=>{
  if(optics.setLayer(key)){layer=key;refresh();}
 }));
 panel.addEventListener('keydown',event=>{
  if(event.code!=='Escape')event.stopPropagation();
 });
 panel.append(header,control,filters,readout,details);doc.body.append(panel);
 mounted.set(doc,{d,panel,optics});
 refresh();
}
