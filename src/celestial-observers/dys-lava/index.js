import {ID,SYSTEM,exact,MODES,VIEWS,SOURCE,BOUNDARY} from './model.js';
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
 if(d.getElementById('dyson-lake-style'))return;
 const css=el(d,'style',`
  [data-rift-lake]{position:fixed;z-index:28;box-sizing:border-box;bottom:max(11px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(735px,calc(100% - 18px));max-height:85vh;overflow:auto;background:#101b24ee;color:#f2ece2;border:1px solid #756860;border-radius:10px;box-shadow:0 7px 24px #0308109c;padding:8px 12px;font:13px/1.45 system-ui}
  [data-rift-lake] :is(section,header){display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin-bottom:5px}
  [data-rift-lake] strong{flex:1;color:#fdd8a5;font-size:14px}
  [data-rift-lake] small{min-width:37px;color:#a9c3d9}
  [data-rift-lake] button{color:inherit;background:#203441;border:1px solid #798892;padding:4px 9px;border-radius:7px;font:inherit;min-height:34px;touch-action:manipulation}
  [data-rift-lake] button[aria-pressed=true]{background:#623a23;border-color:#edb578}
  [data-rift-lake] :focus-visible{outline:2px solid #ffa66e;outline-offset:1px}
  [data-rift-lake] output{color:#f6ce9f}
  [data-rift-lake] details{margin-top:4px;color:#c0d6e6}
  [data-rift-lake] p{margin:3px 0} [data-rift-lake] a{color:#d6e8ef}
  [data-rift-lake][data-quiet=true]{width:auto;left:auto;right:12px;bottom:12px;transform:none;box-shadow:none;background:none;border:none;padding:0}
  [data-rift-lake][data-quiet=true] header{margin:0}
  [data-rift-lake][data-quiet=true] :is(strong,section,output,details,[data-lake-play],[data-lake-exit]){display:none}
  body:has([data-rift-lake]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
  body:has([data-rift-lake][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
  body:has([data-rift-lake][data-quiet=true]) #ribbon-settings{display:none!important}
  @media(max-width:540px){[data-rift-lake]{padding:7px;width:calc(100% - 12px)}
   [data-rift-lake] button{padding:4px 6px;min-height:42px}}
 `);
 css.id='dyson-lake-style';d.head.append(css);
}
export function syncRiftLake(d,scene,reset){
 const old=active.get(d),dive=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM && dive?.active && dive.systemId===SYSTEM && dive.bodyId===ID;
 if(!valid||old?.dive!==dive){
  if(old){old.panel.remove();old.live.set('natural');old.dive.riftLakeQuiet=false;active.delete(d);}
  if(!valid)return;
 }
 if(old?.dive===dive)return;
 const live=scene.wonderMeshes.find(o=>exact(SYSTEM,o.spec))?.mesh?.userData?.riftLake;
 if(live?.id!==ID)return;
 live.set('natural');style(d);
 const panel=el(d,'aside');panel.dataset.riftLake=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','炽壳熔岩伴星 · 双湾碎岸');
 const header=el(d,'header'),cameras=el(d,'section'),layers=el(d,'section');
 const output=el(d,'output');output.dataset.lakeReadout='1';output.setAttribute('aria-live','polite');
 const details=el(d,'details'),a=el(d,'a','NASA / Juno · 木卫一 Chors Patera 红外图 PIA26371');
 a.href=SOURCE;a.target='_blank';a.rel='noopener noreferrer';
 details.append(el(d,'summary','虚构行星 · 木卫一红外观测类比'),el(d,'p',BOUNDARY),a);
 let view='motion',mode='natural';
 const refresh=()=>{
  panel.dataset.mode=mode;panel.dataset.view=view;
  cameras.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lakeView===view)));
  layers.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lakeMode===mode)));
  play.textContent=dive.paused?'继续巡礼':'暂停巡礼';
  const sample=live[mode];
  output.textContent=MODES[mode][2]+(sample?' · 西湾北岸剖面　峰值 '+sample.peak.toFixed(2)+'　半高全宽 '+sample.width+' 格（同一色标）':'');
 };
 const play=button(d,'','lakePlay','1',()=>{reset();dive.paused=!dive.paused;if(!dive.paused)view='motion';refresh();});
 const exit=button(d,'接管 [Esc]','lakeExit','1',()=>{reset();scene.stopWonderDive();});
 const quiet=button(d,'清爽取景','lakeQuiet','1',()=>{
  const q=panel.dataset.quiet!=='true';panel.dataset.quiet=String(q);dive.riftLakeQuiet=q;
  quiet.textContent=q?'显示碎岸控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!q));
 });quiet.setAttribute('aria-expanded','true');
 header.append(el(d,'strong','炽壳熔岩伴星 / 双湾碎岸'),play,exit,quiet);
 cameras.append(el(d,'small','镜头'));layers.append(el(d,'small','显示'));
 for(const [key,[u,label]] of Object.entries(VIEWS)){
  cameras.append(button(d,label,'lakeView',key,()=>{reset();dive.u=u;dive.paused=true;view=key;refresh();}));
 }
 for(const [key,[,label]] of Object.entries(MODES)){
  layers.append(button(d,label,'lakeMode',key,()=>{if(live.set(key)){mode=key;refresh();}}));
 }
 panel.addEventListener('keydown',ev=>{if(ev.code!=='Escape')ev.stopPropagation();});
 panel.append(header,cameras,layers,output,details);d.body.append(panel);active.set(d,{panel,live,dive});refresh();
}
