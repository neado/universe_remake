import {BOUNDARY,ID,SYSTEM,LAYERS,SOURCES,VIEWS,exact} from './model.js';
const live=new WeakMap();
const e=(doc,tag,text)=>{const n=doc.createElement(tag);if(text)n.textContent=text;return n;};
function control(doc,key,id,text,fire){
 const n=e(doc,'button',text);n.type='button';n.dataset[key]=id;n.addEventListener('click',fire);return n;
}
function style(doc){
 if(doc.getElementById('hephaistos-style'))return;
 const css=e(doc,'style',`
 [data-hephaistos]{position:fixed;z-index:26;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);
  width:min(735px,calc(100% - 18px));box-sizing:border-box;padding:8px 11px;color:#e6e8eb;background:#131b26f2;
  border:1px solid #826d62;border-radius:9px;box-shadow:0 10px 25px #080b15bb;font:12.5px/1.35 system-ui,sans-serif}
 [data-hephaistos] header,[data-hephaistos] section{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:4px}
 [data-hephaistos] strong{color:#f9d6b3;font-size:14px;flex:1}
 [data-hephaistos] small{color:#dbbea9;width:39px}
 [data-hephaistos] button{min-height:34px;border:1px solid #846b62;border-radius:5px;padding:3px 8px;background:#262632;color:#f7e7d9;font:inherit;touch-action:manipulation}
 [data-hephaistos] button[aria-pressed=true]{color:#fff6dd;background:#542f21;border-color:#e7ae80}
 [data-hephaistos] :focus-visible{outline:2px solid #ffe4a4;outline-offset:2px}
 [data-hephaistos] output{display:block;margin-top:4px;color:#e8dbc9}
 [data-hephaistos] details{margin-top:3px;color:#bdc2cd;font-size:11.5px}
 [data-hephaistos] details p{margin:5px 0;line-height:1.4}
 [data-hephaistos] details a{color:#bcd9ed;margin-right:11px;display:inline-block}
 [data-hephaistos][data-quiet=true]{width:auto;left:auto;right:11px;transform:none;background:none;border:0;box-shadow:none;padding:0}
 [data-hephaistos][data-quiet=true] header{margin:0}
 [data-hephaistos][data-quiet=true] [data-hep-quiet]{opacity:.65;background:#141722}
 [data-hephaistos][data-quiet=true] :is(section,output,details,strong,[data-hep-exit],[data-hep-play],[data-hep-reset]){display:none}
 body:has([data-hephaistos]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
 body:has([data-hephaistos][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings,#ribbon-settings > summary){visibility:hidden!important}
 @media(max-width:540px){[data-hephaistos]{padding:6px 7px}[data-hephaistos] button{min-height:42px;padding:3px 6px}[data-hephaistos] small{width:33px}}
 `);
 css.id='hephaistos-style';doc.head.append(css);
}
function restoreGuide(doc){
 const win=doc.defaultView,key=doc.getElementById('btn-colony');if(!win||!key)return;
 let frames=0;
 const retry=()=>{
  if(live.has(doc)||![doc.body,key].includes(doc.activeElement))return;
  if(key.getClientRects().length&&win.getComputedStyle(key).visibility==='visible'){key.focus({preventScroll:true});return;}
  if(++frames<12)win.requestAnimationFrame(retry);
 };
 win.requestAnimationFrame(retry);
}
export function syncHephaistos(doc,scene,reset){
 const prev=live.get(doc),d=scene.wonderDive;
 const active=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(prev&&(!active||prev.d!==d)){
  const hadFocus=prev.panel.contains(doc.activeElement);
  prev.model.setLayer('natural');prev.panel.remove();live.delete(doc);
  if(hadFocus&&scene.currentSystemId===SYSTEM&&!active)restoreGuide(doc);
 }
 if(!active||live.has(doc))return;
 const match=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec));
 const model=match?.mesh?.userData.hephaistosLava;if(!model)return;
 style(doc);model.setLayer('natural');
 let view='motion';
 const panel=e(doc,'aside'),head=e(doc,'header');
 panel.dataset.hephaistos=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','赫菲斯托斯内星 · 原生熔岩流观测');
 const optics=e(doc,'section'),cameras=e(doc,'section');
 optics.append(e(doc,'small','显示'));cameras.append(e(doc,'small','镜头'));
 const read=e(doc,'output');read.setAttribute('aria-live','polite');
 const info=e(doc,'details');info.append(e(doc,'summary','虚构天体 · 实测类比与模型边界'),e(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){const a=e(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';info.append(a);}
 const play=control(doc,'hepPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';refresh();});
 const quiet=control(doc,'hepQuiet','1','清爽取景',()=>{
  d.hephaistosQuiet=panel.dataset.quiet!=='true';panel.dataset.quiet=String(d.hephaistosQuiet);
  quiet.setAttribute('aria-expanded',String(!d.hephaistosQuiet));
  quiet.textContent=d.hephaistosQuiet?'显示观测':'清爽取景';
 });
 quiet.setAttribute('aria-expanded','true');
 head.append(e(doc,'strong','赫菲斯托斯 / 暗流瓣与热裂口'),play,
  control(doc,'hepReset','1','复位',()=>{reset();view='wide';d.u=VIEWS.wide[0];d.paused=true;model.setLayer('natural');refresh();}),
  control(doc,'hepExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();}),quiet);
 for(const [k,[u,title]] of Object.entries(VIEWS))cameras.append(control(doc,'hepView',k,title,()=>{reset();d.u=u;d.paused=true;view=k;refresh();}));
 for(const [k,[title]] of Object.entries(LAYERS))optics.append(control(doc,'hepLayer',k,title,()=>{model.setLayer(k);refresh();}));
 function refresh(){
  const layer=model.layer;panel.dataset.layer=layer;panel.dataset.view=view;
  panel.querySelectorAll('[data-hep-view]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.hepView===view)));
  panel.querySelectorAll('[data-hep-layer]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.hepLayer===layer)));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  read.dataset.hepReadout=layer;read.textContent=LAYERS[layer][1];
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(head,cameras,optics,read,info);doc.body.append(panel);live.set(doc,{d,panel,model});refresh();
}
