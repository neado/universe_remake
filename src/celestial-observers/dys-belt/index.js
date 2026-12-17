import {ID,SYSTEM,BOUNDARY,MODE,SOURCES,VIEWS,exact} from './model.js';
const active=new WeakMap();
const el=(d,k,t)=>{const n=d.createElement(k);if(t)n.textContent=t;return n;};
function paintStyle(doc){
 if(doc.getElementById('dust-fan-style'))return;
 const s=el(doc,'style',`
 [data-dust-fan]{position:fixed;z-index:26;bottom:max(12px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);
  width:min(765px,calc(100% - 18px));box-sizing:border-box;padding:8px 11px;color:#edf0f2;background:#121c28ee;
  border:1px solid #728492;border-radius:10px;box-shadow:0 10px 25px #060a12aa;max-height:calc(100dvh - 24px);overflow:auto;font:12.5px/1.39 system-ui,sans-serif}
 [data-dust-fan] header,[data-dust-fan] section{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 5px}
 [data-dust-fan] header strong{color:#f5ddb7;font-size:14px;flex:1}
 [data-dust-fan] small{display:inline-block;width:48px;color:#b2c2cf}
 [data-dust-fan] button{font:inherit;min-height:34px;color:#eaf0f6;border:1px solid #778998;border-radius:5px;padding:3px 8px;background:#233345;touch-action:manipulation}
 [data-dust-fan] button[aria-pressed=true]{background:#3d5769;border-color:#bad6ea}
 [data-dust-fan] :focus-visible{outline:2px solid #f5c97d;outline-offset:2px}
 [data-dust-fan] output{display:block;color:#cce7fa;margin-top:3px}
 [data-dust-fan] details{color:#aebfcf;font-size:11.5px;margin-top:4px}
 [data-dust-fan] details p{margin:4px 0}
 [data-dust-fan] a{color:#b5d9ee;margin-right:9px;display:inline-block}
 [data-dust-fan][data-quiet=true]{left:auto;right:11px;width:auto;transform:none;background:none;border:0;box-shadow:none;padding:0}
 [data-dust-fan][data-quiet=true] header{margin:0}
 [data-dust-fan][data-quiet=true] :is(section,output,details,strong,[data-df-play],[data-df-reset],[data-df-exit]){display:none}
 [data-dust-fan][data-quiet=true] button{background:#151b23;opacity:.76}
 body:has([data-dust-fan]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
 body:has([data-dust-fan][data-quiet=true]) :is(.bridge-topbar,.bridge-topbar *,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings,#ribbon-settings > summary){visibility:hidden!important}
 @media(max-width:540px){[data-dust-fan] button{min-height:37px;padding:3px 6px}[data-dust-fan] small{width:35px}}
 `);
 s.id='dust-fan-style';doc.head.append(s);
}
function guideFocus(doc){
 const win=doc.defaultView, key=doc.getElementById('btn-colony');if(!win||!key)return;
 let tries=0;
 const next=()=>{
  if(active.has(doc)||![doc.body,key].includes(doc.activeElement))return;
  if(key.getClientRects().length&&win.getComputedStyle(key).visibility==='visible'){key.focus({preventScroll:true});return;}
  if(++tries<14)win.requestAnimationFrame(next);
 };
 win.requestAnimationFrame(next);
}
export function syncDustFan(doc,scene,reset){
 const cur=active.get(doc),d=scene.wonderDive,valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(cur&&(!valid||cur.d!==d)){
  const focused=cur.panel.contains(doc.activeElement);
  cur.art.frame.visible=false;cur.art.setMode('full');cur.panel.remove();active.delete(doc);
  if(focused&&scene.currentSystemId===SYSTEM&&!valid)guideFocus(doc);
 }
 if(!valid)return;
 if(active.has(doc))return;
 const obj=scene.wonderMeshes.find(q=>exact(SYSTEM,q.spec)),art=obj?.mesh?.userData.dustFan;if(!art)return;
 paintStyle(doc);art.ensure();art.setMode('full');art.frame.visible=true;
 const panel=el(doc,'aside'),head=el(doc,'header'),viewOptions=el(doc,'section'),modeOptions=el(doc,'section'),read=el(doc,'output');
 panel.dataset.dustFan=ID;panel.dataset.quiet='false';panel.setAttribute('aria-label','虚构主带 · 双羽尘幕');
 read.setAttribute('aria-live','polite');
 let view='motion';
 function btn(key,id,text,action){const b=el(doc,'button',text);b.type='button';b.dataset[key]=id;b.addEventListener('click',action);return b;}
 const play=btn('dfPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';refresh();});
 const quiet=btn('dfQuiet','1','清爽取景',()=>{
  d.dustFanQuiet=panel.dataset.quiet!=='true';panel.dataset.quiet=String(d.dustFanQuiet);
  quiet.textContent=d.dustFanQuiet?'显示观测':'清爽取景';quiet.setAttribute('aria-expanded',String(!d.dustFanQuiet));
 });
 quiet.setAttribute('aria-expanded','true');
 head.append(el(doc,'strong','戴森主带 / 双羽尘幕'),play,
  btn('dfReset','1','复位',()=>{reset();view='field';d.u=VIEWS.field[0];d.paused=true;art.setMode('full');refresh();}),
  btn('dfExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();}),quiet);
 viewOptions.append(el(doc,'small','镜头'));modeOptions.append(el(doc,'small','尘光'));
 for(const [k,[u,title]] of Object.entries(VIEWS))viewOptions.append(btn('dfView',k,title,()=>{reset();view=k;d.u=u;d.paused=true;art.setMode('full');refresh();}));
 for(const [k,[title]] of Object.entries(MODE))modeOptions.append(btn('dfMode',k,title,()=>{
   reset();
   if(view!=='plume'){view='plume';d.u=VIEWS.plume[0];}
   d.paused=true;art.setMode(k);refresh();
  }));
 const details=el(doc,'details');details.append(el(doc,'summary','虚构模型 · Swift 和哈勃看到了什么？'),el(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){const a=el(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}
 function refresh(){
  panel.dataset.view=view;panel.dataset.mode=art.mode;
  panel.querySelectorAll('[data-df-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.dfView===view)));
  panel.querySelectorAll('[data-df-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.dfMode===art.mode)));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  const hint={motion:'选「双羽全貌」，在同一机位调暗或移除尘光。',field:'从碎岩之间找出一对弯曲的尘羽。',crag:'掠过坑缘，分清岩面暗纹和后方尘幕。',side:'换个方向看，两翼在视线上靠近。',wake:'俯视，弯羽与细长直尾处在不同深度。'};
  read.textContent=view==='plume'?'同一机位 · '+MODE[art.mode][1]:'虚构主带 · '+hint[view];
 }
 panel.addEventListener('keydown',e=>{if(e.key!=='Escape'&&e.code!=='Escape')e.stopPropagation();});
 panel.append(head,viewOptions,modeOptions,read,details);doc.body.append(panel);active.set(doc,{panel,d,art});refresh();
}
