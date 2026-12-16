import {ID,SYSTEM,VIEWS,LEVELS,SOURCE,BOUNDARY,widthReading,exact} from './model.js';
const mounted=new WeakMap();
function el(d,tag,text){const n=d.createElement(tag);if(text)n.textContent=text;return n;}
function button(d,label,attr,value,fn){
 const b=el(d,'button',label);b.type='button';b.dataset[attr]=value;b.onclick=fn;return b;
}
function style(d){
 if(d.getElementById('carina-wedge-style'))return;
 const x=el(d,'style',`
  [data-carina-wedge]{box-sizing:border-box;position:fixed;z-index:27;left:50%;bottom:max(13px,env(safe-area-inset-bottom));width:min(760px,calc(100% - 18px));transform:translateX(-50%);padding:8px 12px;background:#121f2aee;color:#eff3f3;border:1px solid #86969c;border-radius:10px;font:13px/1.4 system-ui;box-shadow:0 5px 26px #060c15aa}
  [data-carina-wedge] header,[data-carina-wedge] section{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 6px}
  [data-carina-wedge] strong{flex:1;color:#eee4d9;font-size:14px}
  [data-carina-wedge] small{min-width:38px;color:#bacbd3}
  [data-carina-wedge] button{min-height:36px;padding:4px 8px;color:inherit;background:#203946;border:1px solid #7a909b;border-radius:7px;font:inherit;touch-action:manipulation}
  [data-carina-wedge] button[aria-pressed=true]{background:#4a5557;border-color:#ecd2ad}
  [data-carina-wedge] :focus-visible{outline:2px solid #f1d5ab;outline-offset:2px}
  [data-carina-wedge] label{display:flex;align-items:center;gap:10px;color:#e3c7a6;min-width:min(260px,100%);flex:1}
  [data-carina-wedge] input{flex:1;accent-color:#e0b386}
  [data-carina-wedge] output{display:block;color:#d2e1e6}
  [data-carina-wedge] details{margin-top:5px;color:#bad0d8}
  [data-carina-wedge] p{margin:5px 0} [data-carina-wedge] a{display:inline-block;color:#c6e5ec;margin-right:8px}
  [data-carina-wedge][data-quiet=true]{width:auto;left:auto;right:12px;bottom:12px;transform:none;border:0;box-shadow:none;background:none;padding:0}
  [data-carina-wedge][data-quiet=true] header{margin:0}
  [data-carina-wedge][data-quiet=true] :is(strong,section,output,details,[data-wedge-play],[data-wedge-exit]){display:none}
  body:has([data-carina-wedge]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
  body:has([data-carina-wedge][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint){visibility:hidden}
  body:has([data-carina-wedge][data-quiet=true]) #ribbon-settings{display:none!important}
  @media(max-width:540px){[data-carina-wedge]{width:calc(100% - 14px);padding:7px}
    [data-carina-wedge] button{min-height:42px;padding:4px 6px}}
 `);
 x.id='carina-wedge-style';d.head.append(x);
}
export function syncCarinaWedge(d,scene,reset){
 const old=mounted.get(d), dive=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&dive?.active&&dive.systemId===SYSTEM&&dive.bodyId===ID;
 if(!valid||old?.dive!==dive){
  if(old){old.live.set(1);old.panel.remove();mounted.delete(d);}
  if(!valid)return;
 }
 if(old?.dive===dive)return;
 const live=scene.wonderMeshes.find(o=>exact(SYSTEM,o.spec))?.mesh?.userData?.carinaWedge;
 if(live?.id!==ID)return;
 style(d);live.set(1);
 const panel=el(d,'aside');panel.dataset.carinaWedge=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','冰裂纹伴生卫星 · 原生楔带复原');
 const title=el(d,'header'), cameras=el(d,'section'), knobs=el(d,'section');
 const details=el(d,'details');details.append(el(d,'summary','虚构卫星 · Galileo 形态类比'),el(d,'p',BOUNDARY));
 for(const [name,url] of SOURCE){const a=el(d,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}
 const output=el(d,'output');output.dataset.wedgeReadout='1';output.setAttribute('aria-live','polite');
 const slider=el(d,'input');
 slider.type='range';slider.min='0';slider.max='1';slider.step='.01';slider.value='1';slider.dataset.wedgeSlider='1';
 const label=el(d,'label','模型开度');label.append(slider);
 let view='motion';
 const refresh=()=>{
  const v=Number(slider.value);panel.dataset.view=view;panel.dataset.gap=String(v);
  cameras.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.wedgeView===view)));
  knobs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(LEVELS[b.dataset.wedgePreset][0]===v)));
  play.textContent=dive.paused?'继续巡礼':'暂停巡礼';
  const status=v===0?'原有纹路在模型中对接':v===1?'旧冰纹被展开的楔带分隔':'继续调小开度，核对两侧的同一旧纹';
  output.textContent=status+' · 参照剖面宽度 '+widthReading(v)+'% R（无量纲）';
 };
 const apply=v=>{if(live.set(v)){slider.value=String(v);refresh();}};
 const play=button(d,'','wedgePlay','1',()=>{reset();dive.paused=!dive.paused;if(!dive.paused)view='motion';refresh();});
 const quiet=button(d,'清爽取景','wedgeQuiet','1',()=>{
  const q=panel.dataset.quiet!=='true';panel.dataset.quiet=String(q);dive.carinaWedgeQuiet=q;
  quiet.textContent=q?'显示楔带控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!q));
 });quiet.setAttribute('aria-expanded','true');
 const exit=button(d,'接管 [Esc]','wedgeExit','1',()=>{reset();scene.stopWonderDive();});
 title.append(el(d,'strong','船底座冰卫星 / 楔带复原'),play,exit,quiet);
 cameras.append(el(d,'small','镜头'));knobs.append(el(d,'small','几何'));
 for(const [k,[u,name]] of Object.entries(VIEWS)){
  cameras.append(button(d,name,'wedgeView',k,()=>{reset();dive.u=u;dive.paused=true;view=k;refresh();}));
 }
 for(const [k,[v,name]] of Object.entries(LEVELS))knobs.append(button(d,name,'wedgePreset',k,()=>apply(v)));
 knobs.append(label);slider.addEventListener('input',()=>apply(Number(slider.value)));
 panel.addEventListener('keydown',evt=>{if(evt.code!=='Escape')evt.stopPropagation();});
 panel.append(title,cameras,knobs,output,details);d.body.append(panel);mounted.set(d,{dive,panel,live});refresh();
}
