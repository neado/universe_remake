import {ID,SYSTEM,BOUNDARY,SOURCES,VIEWS,exact,sampleTracers,DEFAULT} from './model.js';
const mounted=new WeakMap();
const css=`
 [data-olympus-flow]{box-sizing:border-box;position:fixed;z-index:26;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(730px,calc(100% - 19px));padding:9px 12px;color:#e8f1f8;background:#111b28f4;border:1px solid #627d96;border-radius:9px;font:13px/1.37 system-ui,sans-serif}
 [data-olympus-flow] :is(header,section){display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:0 0 5px}
 [data-olympus-flow] header strong{color:#d9ebf6;font-size:14px;flex:1}
 [data-olympus-flow] section small{min-width:42px;color:#a9c1d1}
 [data-olympus-flow] button{min-height:40px;touch-action:manipulation;color:#e7f4fb;background:#203341;border:1px solid #637e94;border-radius:6px;padding:4px 8px;font:inherit}
 [data-olympus-flow] button[aria-pressed=true]{color:#102030;background:#b6dbe9;border-color:#c9e7f3}
 [data-olympus-flow] :focus-visible{outline:2px solid #f2c58f;outline-offset:2px}
 [data-olympus-flow] label{display:flex;align-items:center;gap:.55em}
 [data-olympus-flow] input{flex:1;min-width:140px;min-height:33px;accent-color:#8ad5e1}
 [data-olympus-flow] output{display:block;margin:4px 0;color:#cdeaf2}
 [data-olympus-flow] details{color:#bccada;font-size:12px}
 [data-olympus-flow] p{margin:5px 0}
 [data-olympus-flow] a{display:inline-block;margin-right:12px;color:#b0deea}
 [data-olympus-flow][data-quiet=true]{left:auto;right:11px;transform:none;width:auto;padding:0;background:none;border:0}
 [data-olympus-flow][data-quiet=true] :is(strong,section,label,output,details,[data-olympus-exit],[data-olympus-play]){display:none}
 [data-olympus-flow][data-quiet=true] header{margin:0}
 body:has([data-olympus-flow]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
 body:has([data-olympus-flow][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings){visibility:hidden}
 @media(max-width:540px){
  [data-olympus-flow]{width:calc(100% - 13px);padding:6px;max-height:47dvh;overflow:auto}
  [data-olympus-flow] button{min-height:44px;padding:4px 6px}
 }
`;
function make(doc,tag,text){
 const e=doc.createElement(tag);if(text)e.textContent=text;return e;
}
function b(doc,key,value,text,click){
 const t=make(doc,'button',text);t.type='button';t.dataset[key]=value;t.onclick=click;return t;
}
function installStyle(doc){
 if(doc.getElementById('olympus-flow-style'))return;
 const t=make(doc,'style',css);t.id='olympus-flow-style';doc.head.append(t);
}
const signed=x=>(x<-.015?'−':x>.015?'+':'')+Math.abs(x).toFixed(1)+'°';
export function syncOlympus(doc,scene,reset){
 const old=mounted.get(doc), d=scene.wonderDive;
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(!valid||old?.d!==d){
  if(old){old.control.reset();old.panel.remove();mounted.delete(doc);}
  if(!valid)return;
 }
 if(old?.d===d)return;
 const planet=scene.wonderMeshes.find(w=>exact(SYSTEM,w.spec))?.mesh;
 const control=planet?.userData.olympusFlow;
 if(!control)return;
 installStyle(doc);
 control.reset();
 const panel=make(doc,'aside');panel.dataset.olympusFlow=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','奥林匹斯 · 原生云团追踪');
 const heading=make(doc,'header'), cams=make(doc,'section'), ways=make(doc,'section'), steps=make(doc,'section');
 const slider=make(doc,'input');slider.type='range';slider.min=-100;slider.max=100;slider.step=1;slider.value=0;slider.dataset.olympusPhase='1';
 const label=make(doc,'label','模型采样相位');label.append(slider);
 const output=make(doc,'output');output.dataset.olympusReadout='1';output.setAttribute('aria-live','polite');
 const bounds=make(doc,'details');bounds.append(make(doc,'summary','虚构行星 · 实拍科学类比'),make(doc,'p',BOUNDARY));
 bounds.append(make(doc,'p','JunoCam / Cassini 追踪木星相邻纬度的云团，分辨急流方向。这里金色 A 与青色 B 是固定纬度的模型示踪；固定白经线不移动。角位移被放大，采样相位不是现实时间。整层同转仅为反例。'));
 for(const [text,href] of SOURCES){const a=make(doc,'a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';bounds.append(a);}
 let view='motion';
 const refresh=()=>{
  const s=control.settings(),v=sampleTracers(s);
  panel.dataset.view=view;panel.dataset.phase=String(s.phase);panel.dataset.reference=s.reference;
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  slider.value=Math.round(s.phase*100);slider.setAttribute('aria-valuetext','模型相位 '+s.phase.toFixed(2));
  output.textContent=(s.reference==='solid'?'整层同向反例':'分带相反急流')+' · 金 A '+signed(v.A)+' / 青 B '+signed(v.B)+' · 经度差 '+signed(v.separation);
  guide.setAttribute('aria-pressed',String(s.guides));
  for(const b of cams.querySelectorAll('[data-olympus-view]'))b.setAttribute('aria-pressed',String(b.dataset.olympusView===view));
  for(const b of ways.querySelectorAll('[data-olympus-reference]'))b.setAttribute('aria-pressed',String(b.dataset.olympusReference===s.reference));
  for(const b of steps.querySelectorAll('[data-olympus-step]'))b.setAttribute('aria-pressed',String(Number(b.dataset.olympusStep)===s.phase));
 };
 const set=o=>{control.set(o);refresh();};
 const play=b(doc,'olympusPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';refresh();});
 const takeover=b(doc,'olympusExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 const quiet=b(doc,'olympusQuiet','1','清爽取景',()=>{
  const next=panel.dataset.quiet==='false';panel.dataset.quiet=String(next);d.olympusQuiet=next;
  quiet.textContent=next?'显示追云控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!next));
 });
 quiet.setAttribute('aria-expanded','true');
 heading.append(make(doc,'strong','奥林匹斯 / 两条急流怎样分开'),play,takeover,quiet);
 cams.append(make(doc,'small','机位'));
 for(const [id,[u,text]] of Object.entries(VIEWS)){
  cams.append(b(doc,'olympusView',id,text,()=>{reset();d.u=u;d.paused=true;view=id;refresh();}));
 }
 ways.append(make(doc,'small','比较'),b(doc,'olympusReference','shear','相反急流',()=>set({reference:'shear'})),
  b(doc,'olympusReference','solid','整层同向',()=>set({reference:'solid'})));
 const guide=b(doc,'olympusGuides','1','显示示踪',()=>set({guides:!control.settings().guides}));
 ways.append(guide,b(doc,'olympusReset','1','重置',()=>{
  reset();d.paused=true;d.u=VIEWS.wide[0];view='wide';set(DEFAULT);
 }));
 steps.append(make(doc,'small','相位'));
 for(const [v,t] of [[-1,'回拨'],[0,'基准'],[1,'推进']])steps.append(b(doc,'olympusStep',String(v),t,()=>set({phase:v})));
 slider.addEventListener('input',()=>set({phase:+slider.value/100}));
 panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
 panel.append(heading,cams,ways,steps,label,output,bounds);doc.body.append(panel);
 mounted.set(doc,{d,panel,control});
 refresh();
}
