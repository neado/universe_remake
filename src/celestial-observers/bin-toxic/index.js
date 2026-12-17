import {exact,ID,SYSTEM,MODES,VIEWS,SOURCES,BOUNDARY,reading} from './model.js';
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
  if(doc.getElementById('binary-front-style'))return;
  const css=el(doc,'style',`
  [data-binary-front]{position:fixed;z-index:29;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);box-sizing:border-box;width:min(748px,calc(100% - 16px));max-height:55dvh;overflow:auto;padding:9px 14px;color:#fff4dd;background:#191d23ef;border:1px solid #836b46;border-radius:13px;font:13px/1.45 system-ui,sans-serif}
  [data-binary-front] :is(header,section){display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:1px 0 4px}
  [data-binary-front] strong{font-size:15px;flex:1;color:#ffdfac}
  [data-binary-front] small{width:67px;color:#cfbfac;font-size:12px}
  [data-binary-front] button{font:inherit;padding:4px 11px;background:#282d37;border:1px solid #676a70;border-radius:7px;min-height:32px;color:#fff5e6;touch-action:manipulation;transition:none}
  [data-binary-front] button[aria-pressed=true]{background:#72522c;border-color:#ffc573}
  [data-binary-front] :focus-visible{outline:2px solid #e6ce95;outline-offset:1px}
  [data-binary-front] output{display:block;margin:2px 0 4px}
  [data-binary-front] details{font-size:12px;color:#c6c0b5}
  [data-binary-front] p{margin:4px 0}
  [data-binary-front] a{display:inline-block;margin-right:13px;color:#e6cd99}
  [data-binary-front][data-quiet=true]{transform:none;left:auto;right:12px;width:auto;padding:0;background:none;border:none}
  [data-binary-front][data-quiet=true] :is(strong,section,output,details,[data-bf-play],[data-bf-exit]){display:none}
  body:has([data-binary-front]) :is(#cinematic-dive-hud,#scan-toast,.cinema-exit-hint){display:none!important}
  body:has([data-binary-front][data-quiet=true]) :is(#ribbon-settings,.bridge-topbar,.bridge-controls,.overview-mode-chip,.space-markers,.colony-panel){display:none!important}
  @media(max-width:600px){[data-binary-front] button{min-height:40px;padding:3px 6px}}
  `);
  css.id='binary-front-style';doc.head.append(css);
}
function restoreGuide(doc,scene,attempt=0){
  const guide=doc.getElementById('btn-colony'),win=doc.defaultView;
  if(!guide||!win||scene.currentSystemId!==SYSTEM||scene.wonderDive?.active||doc.activeElement!==doc.body)return;
  if(!guide.hidden&&win.getComputedStyle(guide).visibility==='visible'&&guide.getClientRects().length){
    guide.focus({preventScroll:true});return;
  }
  if(attempt<12)win.requestAnimationFrame(()=>restoreGuide(doc,scene,attempt+1));
}
export function syncBinaryFront(doc,scene,reset){
  const d=scene.wonderDive,old=active.get(doc);
  const alive=d?.active&&scene.currentSystemId===SYSTEM&&d.systemId===SYSTEM&&d.bodyId===ID;
  if(old&&(!alive||old.d!==d)){
    const hadFocus=old.panel.contains(doc.activeElement);
    old.optic.setMode('eye');old.panel.remove();active.delete(doc);
    if(!alive&&(hadFocus||doc.activeElement===doc.body))doc.defaultView?.requestAnimationFrame(()=>restoreGuide(doc,scene));
  }
  if(!alive)return;
  if(old?.d===d){
    // An uninterrupted tour must not finish on an unlit hemisphere.
    // Never replace a player's parked exposure.
    if(!d.paused && d.u>=VIEWS.arc[0] && old.optic.mode==='eye'){
      old.optic.setMode('full');old.sync();
    }
    return;
  }
  const optic=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec))?.mesh?.userData?.binaryFront;
  if(!optic)return;
  style(doc);optic.setMode('eye');
  const panel=el(doc,'aside'),head=el(doc,'header'),lenses=el(doc,'section'),bands=el(doc,'section');
  const read=el(doc,'output'),note=el(doc,'details');
  d.binaryFrontQuiet=false;panel.dataset.binaryFront=ID;panel.dataset.quiet='false';
  panel.setAttribute('aria-label','硫云温室巨星 · 夜面的暗锋');
  read.setAttribute('aria-live','polite');read.dataset.bfReadout='';
  note.append(el(doc,'summary','虚构天体 · 金星参考与模拟边界'),el(doc,'p',BOUNDARY));
  for(const [text,href] of SOURCES){
    const a=el(doc,'a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';note.append(a);
  }
  let view='motion';
  function sync(){
    panel.dataset.view=view;panel.dataset.mode=optic.mode;
    for(const b of lenses.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.bfView===view));
    for(const b of bands.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.bfMode===optic.mode));
    play.textContent=d.paused?'继续巡礼':'暂停巡礼';
    read.textContent=(!d.paused&&optic.mode==='eye')?'飞行中 · 绕过晨昏线后，夜面将自动切换至模拟红外。':
      (d.paused?'定点':'飞行中')+' · '+reading(optic.mode);
  }
  const play=button(doc,'bfPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';sync();});
  const exit=button(doc,'bfExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
  const quiet=button(doc,'bfQuiet','1','净画面',()=>{
    d.binaryFrontQuiet=panel.dataset.quiet!=='true';panel.dataset.quiet=String(d.binaryFrontQuiet);
    quiet.textContent=d.binaryFrontQuiet?'显示观测':'净画面';quiet.setAttribute('aria-expanded',String(!d.binaryFrontQuiet));
  });
  quiet.setAttribute('aria-expanded','true');
  head.append(el(doc,'strong','硫云温室巨星 / 夜面的暗锋'),play,exit,quiet);
  lenses.append(el(doc,'small','定点机位'));
  for(const [key,[u,text]] of Object.entries(VIEWS)){
    lenses.append(button(doc,'bfView',key,text,()=>{reset();d.u=u;d.paused=true;view=key;
      if(key==='gold'||key==='stream')optic.setMode('eye');
      else if((key==='pole'||key==='edge')&&optic.mode==='eye')optic.setMode('full');
      sync();}));
  }
  bands.append(el(doc,'small','模拟对照'));
  for(const [key,[text]] of Object.entries(MODES)){
    bands.append(button(doc,'bfMode',key,text,()=>{if(!optic.setMode(key))return;
      if(key!=='eye'&&['motion','gold','stream'].includes(view)){d.u=VIEWS.night[0];view='night';}
      reset();d.paused=true;sync();}));
  }
  panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
  panel.append(head,lenses,bands,read,note);doc.body.append(panel);
  active.set(doc,{d,panel,optic,sync});sync();
}
