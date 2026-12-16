import {exact,ID,SYSTEM,MODES,VIEWS,SOURCES,BOUNDARY} from './model.js';
const active=new WeakMap();
function el(doc,key,text){
  const node=doc.createElement(key);
  if(text)node.textContent=text;
  return node;
}
function button(doc,key,value,text,action){
  const b=el(doc,'button',text);
  b.type='button';b.dataset[key]=value;b.onclick=action;return b;
}
function style(doc){
  if(doc.getElementById('amber-clouds-style'))return;
  const css=el(doc,'style',`
  [data-amber-clouds]{position:fixed;z-index:29;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);box-sizing:border-box;width:min(695px,calc(100% - 16px));max-height:55dvh;overflow:auto;padding:9px 14px;color:#fff4dd;background:#191d23ef;border:1px solid #836b46;border-radius:13px;font:13px/1.45 system-ui,sans-serif}
  [data-amber-clouds] :is(header,section){display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:1px 0 4px}
  [data-amber-clouds] strong{font-size:15px;flex:1;color:#ffdfac}
  [data-amber-clouds] small{width:67px;color:#cfbfac;font-size:12px}
  [data-amber-clouds] button{font:inherit;padding:4px 11px;background:#282d37;border:1px solid #676a70;border-radius:7px;min-height:32px;color:#fff5e6;touch-action:manipulation}
  [data-amber-clouds] button[aria-pressed=true]{background:#72522c;border-color:#ffc573}
  [data-amber-clouds] :focus-visible{outline:2px solid #e6ce95;outline-offset:1px}
  [data-amber-clouds] output{display:block;margin:2px 0 4px}
  [data-amber-clouds] details{font-size:12px;color:#c6c0b5}
  [data-amber-clouds] p{margin:4px 0}
  [data-amber-clouds] a{display:inline-block;margin-right:13px;color:#e6cd99}
  [data-amber-clouds][data-quiet=true]{transform:none;left:auto;right:12px;width:auto;padding:0;background:none;border:none}
  [data-amber-clouds][data-quiet=true] :is(strong,section,output,details,[data-amber-play],[data-amber-exit]){display:none}
  body:has([data-amber-clouds]) :is(#cinematic-dive-hud,.scan-toast){display:none!important}
  body:has([data-amber-clouds][data-quiet=true]) :is(#ribbon-settings,.bridge-topbar,.bridge-controls,.overview-mode-chip,.space-markers,.colony-panel){display:none!important}
  @media(max-width:600px){[data-amber-clouds] button{min-height:40px;padding:3px 6px}}
  `);
  css.id='amber-clouds-style';doc.head.append(css);
}
function restoreGuide(doc,scene,attempt=0){
  const guide=doc.getElementById('btn-colony'),win=doc.defaultView;
  if(!guide||!win||scene.wonderDive?.active||doc.activeElement!==doc.body)return;
  if(!guide.hidden&&win.getComputedStyle(guide).visibility==='visible'&&guide.getClientRects().length){
    guide.focus({preventScroll:true});return;
  }
  if(attempt<12)win.requestAnimationFrame(()=>restoreGuide(doc,scene,attempt+1));
}
export function syncAmberClouds(doc,scene,reset){
  const d=scene.wonderDive,old=active.get(doc);
  const alive=d?.active&&scene.currentSystemId===SYSTEM&&d.systemId===SYSTEM&&d.bodyId===ID;
  if(old&&(!alive||old.d!==d)){
    const hadFocus=old.panel.contains(doc.activeElement);
    old.optic.setMode('amber');old.panel.remove();active.delete(doc);
    if(hadFocus)doc.defaultView?.requestAnimationFrame(()=>restoreGuide(doc,scene));
  }
  if(!alive||old?.d===d)return;
  const optic=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec))?.mesh?.userData?.amberClouds;
  if(!optic)return;
  style(doc);optic.setMode('amber');
  const panel=el(doc,'aside'),head=el(doc,'header'),lenses=el(doc,'section'),bands=el(doc,'section');
  const read=el(doc,'output'),note=el(doc,'details');
  panel.dataset.amberClouds=ID;panel.dataset.quiet='false';
  panel.setAttribute('aria-label','硫雾深渊伴星 · 分叉云带');
  read.setAttribute('aria-live','polite');read.dataset.amberReadout='';
  note.append(el(doc,'summary','虚构天体 · 金星参考与模拟边界'),el(doc,'p',BOUNDARY));
  for(const [text,href] of SOURCES){
    const a=el(doc,'a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a);
  }
  let view='motion';
  function sync(){
    panel.dataset.view=view;panel.dataset.mode=optic.mode;
    for(const b of lenses.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.amberView===view));
    for(const b of bands.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.amberMode===optic.mode));
    play.textContent=d.paused?'继续巡礼':'暂停巡礼';
    read.textContent=(d.paused?'机位锁定':'飞行中')+' · '+MODES[optic.mode][1];
  }
  const play=button(doc,'amberPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';sync();});
  const exit=button(doc,'amberExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
  const quiet=button(doc,'amberQuiet','1','清爽取景',()=>{
    d.amberQuiet=panel.dataset.quiet!=='true';panel.dataset.quiet=String(d.amberQuiet);
    quiet.textContent=d.amberQuiet?'显示观测':'清爽取景';quiet.setAttribute('aria-expanded',String(!d.amberQuiet));
  });
  quiet.setAttribute('aria-expanded','true');
  head.append(el(doc,'strong','硫雾深渊伴星 / 分叉云带'),play,exit,quiet);
  lenses.append(el(doc,'small','定点机位'));
  for(const [key,[u,text]] of Object.entries(VIEWS)){
    lenses.append(button(doc,'amberView',key,text,()=>{reset();d.u=u;d.paused=true;view=key;sync();}));
  }
  bands.append(el(doc,'small','模拟对照'));
  for(const [key,[text]] of Object.entries(MODES)){
    bands.append(button(doc,'amberMode',key,text,()=>{if(optic.setMode(key)){reset();d.paused=true;sync();}}));
  }
  panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
  panel.append(head,lenses,bands,read,note);doc.body.append(panel);
  active.set(doc,{d,panel,optic});sync();
}
