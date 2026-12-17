import {ID,SYSTEM,exact,MODES,VIEWS,SOURCES,BOUNDARY} from './model.js';
const active=new WeakMap();
function el(d,tag,text){
 const node=d.createElement(tag);
 if(text)node.textContent=text;
 return node;
}
function button(d,label,key,value,run){
 const b=el(d,'button',label);b.type='button';b.dataset[key]=value;b.onclick=run;return b;
}
function style(d){
 if(d.getElementById('mesa-lights-style'))return;
 const css=el(d,'style',`
  [data-mesa-lights]{position:fixed;z-index:28;box-sizing:border-box;bottom:max(11px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(735px,calc(100% - 18px));max-height:85vh;overflow:auto;background:#101b24ee;color:#f2ece2;border:1px solid #756860;border-radius:10px;box-shadow:0 7px 24px #0308109c;padding:8px 12px;font:13px/1.45 system-ui}
  [data-mesa-lights] :is(section,header){display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin-bottom:5px}
  [data-mesa-lights] strong{flex:1;color:#fdd8a5;font-size:14px}
  [data-mesa-lights] small{min-width:37px;color:#a9c3d9}
  [data-mesa-lights] button{color:inherit;background:#203441;border:1px solid #798892;padding:4px 9px;border-radius:7px;font:inherit;min-height:34px;touch-action:manipulation}
  [data-mesa-lights] button[aria-pressed=true]{background:#623a23;border-color:#edb578}
  [data-mesa-lights] :focus-visible{outline:2px solid #ffa66e;outline-offset:1px}
  [data-mesa-lights] output{color:#f6ce9f}
  [data-mesa-lights] details{margin-top:4px;color:#c0d6e6}
  [data-mesa-lights] p{margin:3px 0} [data-mesa-lights] a{color:#d6e8ef}
  [data-mesa-lights][data-quiet=true]{width:auto;left:auto;right:12px;bottom:12px;transform:none;box-shadow:none;background:none;border:none;padding:0}
  [data-mesa-lights][data-quiet=true] header{margin:0}
  [data-mesa-lights][data-quiet=true] :is(strong,section,output,details,[data-mesa-play],[data-mesa-exit]){display:none}
  body:has([data-mesa-lights]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
  body:has([data-mesa-lights][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
  body:has([data-mesa-lights][data-quiet=true]) #ribbon-settings{display:none!important}
  @media(max-width:540px){[data-mesa-lights]{padding:7px;width:calc(100% - 12px)}
   [data-mesa-lights] button{padding:4px 6px;min-height:42px}}
 `);
 css.id='mesa-lights-style';d.head.append(css);
}
function restore(d,scene,n=12){
 const guide=d.getElementById('btn-colony'),win=d.defaultView;
 if(!guide||!win)return;
 win.requestAnimationFrame(()=>{
  if(scene.currentSystemId!==SYSTEM||d.activeElement!==d.body||scene.wonderDive?.active||active.has(d))return;
  if(guide.getClientRects().length&&win.getComputedStyle(guide).visibility==='visible'){
   guide.focus({preventScroll:true});return;
  }
  if(n>1)restore(d,scene,n-1);
 });
}
export function syncMesaLights(d,scene,reset){
 const old=active.get(d),dive=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM && dive?.active && dive.systemId===SYSTEM && dive.bodyId===ID;
 if(!valid||old?.dive!==dive){
  if(old){const focus=old.panel.contains(d.activeElement);old.panel.remove();old.live.observe(false);old.live.set('both');old.dive.mesaLightsQuiet=false;active.delete(d);if(focus&&!valid)restore(d,scene);}
  if(!valid)return;
 }
 if(old?.dive===dive)return;
 const live=scene.wonderMeshes.find(o=>exact(SYSTEM,o.spec))?.mesh?.userData?.mesaLights;
 if(live?.id!==ID)return;
 live.observe(true);live.set('both');style(d);
 const panel=el(d,'aside');panel.dataset.mesaLights=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','双影红沙行星 · 一岩两影');
 const header=el(d,'header'),cameras=el(d,'section'),layers=el(d,'section');
 const output=el(d,'output');output.dataset.mesaReadout='1';output.setAttribute('aria-live','polite');
 const details=el(d,'details');
 details.append(el(d,'summary','虚构地貌 · 火星峡谷类比与模拟光照'),el(d,'p',BOUNDARY));
 for(const [label,link] of SOURCES){
  const a=el(d,'a',label);a.href=link;a.target='_blank';a.rel='noopener noreferrer';
  const row=el(d,'p');row.append(a);details.append(row);
 }
 let view='motion',mode='both';
 const refresh=()=>{
  panel.dataset.mode=mode;panel.dataset.view=view;
  cameras.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mesaView===view)));
  layers.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mesaMode===mode)));
  play.textContent=dive.paused?'继续巡礼':'暂停巡礼';
  output.textContent='固定夹角 '+live.angle.toFixed(1)+'° · '+MODES[mode][2];
 };
 const play=button(d,'','mesaPlay','1',()=>{reset();dive.paused=!dive.paused;if(!dive.paused)view='motion';refresh();});
 const exit=button(d,'接管 [Esc]','mesaExit','1',()=>{reset();scene.stopWonderDive();});
 const quiet=button(d,'清爽取景','mesaQuiet','1',()=>{
  const q=panel.dataset.quiet!=='true';panel.dataset.quiet=String(q);dive.mesaLightsQuiet=q;
  quiet.textContent=q?'显示双影控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!q));
 });quiet.setAttribute('aria-expanded','true');
 header.append(el(d,'strong','双影红沙行星 / 一岩两影'),play,exit,quiet);
 cameras.append(el(d,'small','镜头'));layers.append(el(d,'small','显示'));
 for(const [key,[u,label]] of Object.entries(VIEWS)){
  cameras.append(button(d,label,'mesaView',key,()=>{reset();dive.u=u;dive.paused=true;view=key;refresh();}));
 }
 for(const [key,[,label]] of Object.entries(MODES)){
  layers.append(button(d,label,'mesaMode',key,()=>{if(live.set(key)){if(!dive.paused||view==='motion'){reset();view='tip';dive.paused=true;dive.u=VIEWS.tip[0];}mode=key;refresh();}}));
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(header,cameras,layers,output,details);d.body.append(panel);active.set(d,{panel,live,dive});refresh();
}

