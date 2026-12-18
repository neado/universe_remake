import {createObservationShell} from '../_shared/shell.js';
import {atlas6Orbit} from './identity.mjs';

// Hold Esc must not become a second command when focus returns to the HUD.
function fenceRepeat(win) {
  const key=new win.AbortController(), opts={capture:true,signal:key.signal};
  win.addEventListener('keyup',e=>{if(e.code==='Escape')key.abort();},opts);
  win.addEventListener('blur',()=>key.abort(),{signal:key.signal});
  win.addEventListener('keydown',e=>{
    if(e.code!=='Escape')return;
    if(!e.repeat){key.abort();return;}
    e.preventDefault();e.stopImmediatePropagation();
  },opts);
}
// Lazy-load each heavy observation module on demand so initial app.js stays lean.
const flights = [
  ['dyson-ice-outpost','寒冰中继星 · 脉冲测距仪',()=>import('../dyson-ice-outpost/index.js').then(m=>m.mountIceOutpost),'双程测距','https://science.nasa.gov/learn/basics-of-space-flight/chapter13-1/'],
  ['vegad-i','Vega-D1 · 相角与陨坑',()=>import('../vegad-i/index.js').then(m=>m.mountObserver),'月面撞击坑','https://science.nasa.gov/moon/lunar-craters/'],
  ['vegad-ii','Vega-D2 · 双弦断带',()=>import('../vegad-ii/station.js').then(m=>m.mountVegaD2),'木卫三沟槽','https://science.nasa.gov/photojournal/ganymede-groove-lanes/'],
  ['carc-i','Keel I · 撞击环阴影',()=>import('../carc-i/index.mjs').then(m=>m.mountObserver),'月面撞击坑','https://science.nasa.gov/moon/lunar-craters/'],
  ['card-i','Argos I · 赤道脊与掠照',()=>import('../card-i/index.js').then(m=>m.mountArgosI),'土卫十八赤道脊','https://science.nasa.gov/saturn/moons/pan/'],
  ['card-ii','Argos II · 环影透射',()=>import('../card-ii/index.js').then(m=>m.mountObserver),'卡西尼环影','https://science.nasa.gov/resource/me-and-my-shadow/'],
  ['card-iii','Argos III · 晨昏线与射纹',()=>import('../card-iii/index.mjs').then(m=>m.mountObserver),'月面撞击坑','https://science.nasa.gov/moon/lunar-craters/'],
  ['sir3-iii','Canis III · 放射纹',()=>import('../sir3-iii/index.js').then(m=>m.mountCanisIII),'月面撞击坑','https://science.nasa.gov/moon/lunar-craters/'],
  ['sir4-i','Frostbite · 冰脊',()=>import('../sir4-i/index.mjs').then(m=>m.mountFrostbite),'木卫二冰脊','https://science.nasa.gov/missions/spacecraft/europas-crisscrossed-ridges-and-fractures/'],
  ['vegab-i','Lyra I · 熔岩湖',()=>import('../vegab-i/index.mjs').then(m=>m.mountLyraI),'木卫一热像','https://www.jpl.nasa.gov/images/pia26371-juno-captures-lava-lake-chors-patera-on-io/'],
  ['vegac-i','Vega-M1 · 射纹',()=>import('../vegac-i/index.mjs').then(m=>m.mountVegaM1),'木卫三射纹','https://www.jpl.nasa.gov/images/pia00334-crater-rays-on-ganymede/'],
  ['vegac-ii','Vega-M2 · 冰环测光',()=>import('../vegac-ii/index.js').then(m=>m.mountVegaM2),'土星环掩星','https://science.nasa.gov/resource/a-helpful-star/'],
  ['vega-d','Vega d · 环影',()=>import('../vega-d/index.mjs').then(m=>m.mountObserver),'土星环影','https://science.nasa.gov/resource/crescent-at-equinox/'],
  ['cygd-ii','Cygnus M2 · 外环掩星台',()=>import('../cygd-ii/index.mjs').then(m=>m.mountCygnusM2),'卡西尼恒星掩星','https://science.nasa.gov/resource/flickering-aldebaran-1/'],
  ['ghalo-ii','Horizon II · 外环掠影',()=>import('../ghalo-ii/observer.mjs').then(m=>m.mountGhaloIiObserver),'吸积盘可视化','https://science.nasa.gov/svs/black-hole-with-accretion-disk-visualization/'],
  ['dyson-relay-inner','Inner Relay · 热像图示',()=>import('../dyson-relay-inner/mount.mjs').then(m=>m.mountDysonRelay),'技术迹象概念','https://science.nasa.gov/universe/search-for-life/searching-for-signs-of-intelligent-life-technosignatures/'],
  ['t1e-i','Eos · 盆地观测',()=>import('../t1e-i/atlas-bridge.mjs').then(m=>m.mountEosAtlas),'月面撞击盆地','https://science.nasa.gov/moon/facts/'],
  ['t1g-i','Glacies · 裂隙观测',()=>import('../t1g-i/atlas-bridge.mjs').then(m=>m.mountGlaciesAtlas),'木卫二交叉冰脊','https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/'],
  ['sirius-2','Sirius II · 风成峡谷',()=>import('../sirius-2/index.mjs').then(m=>m.mountSiriusII),'火星风成地形','https://science.nasa.gov/photojournal/wind-at-work/'],
  ['sirius-3','Sirius III · 星芒与环影',()=>import('../sirius-3/index.mjs').then(m=>m.mountObserver),'卡西尼环影','https://science.nasa.gov/resource/me-and-my-shadow/'],
  ['sir3-i','Canis I · 冰盆地',()=>import('../sir3-i/observer.js').then(m=>m.mountCanisObserver),'土卫四撞击盆地','https://science.nasa.gov/resource/odysseus-crater-on-tethys-moon-of-saturn/'],
  ['sir3-ii','Canis II · 冰脊扫描',()=>import('../sir3-ii/index.mjs').then(m=>m.mountCanisII),'卡西尼土卫四断崖','https://science.nasa.gov/resource/chasms-on-dione/'],
];
let session=null;
export function activeAtlas6() {
  if (!session) return false;
  if (session.live() && session.dialog.open) return true;
  session.finish();
  return false;
}

// Only one native Atlas document exists. Every modal session owns and
// aborts its capture hooks. The shell still owns launch, focus and dialog.
let context=null;
const shells=flights.map(([id,label,loadMount,reference,url]) => createObservationShell({
  id,label,matches:(_systemId,key)=>key===id,
  render({doc, dialog, body, heading, eyebrow, close}) {
    const ctx=context, win=doc.defaultView, listeners=new win.AbortController();
    const host=doc.createElement('div');
    host.dataset.atlas6Host=id;
    if (id==='sir3-ii') host.style.setProperty('--canis-height','100%');
    dialog.dataset.atlas6=id;
    Object.assign(dialog.style,{inset:'0',margin:'0',padding:'0',border:'none',borderRadius:'0',
      width:'100%',height:'100%',maxWidth:'none',maxHeight:'none',background:'#071421'});
    const header=dialog.querySelector('header');
    Object.assign(header.style,{alignItems:'center',gap:'8px',height:'36px',padding:'0 10px',boxSizing:'border-box'});
    heading.textContent=label+' · 虚构';heading.style.cssText='font:12px system-ui;margin:0';
    eyebrow.hidden=true;
    const link=doc.createElement('a');
    link.href=url;link.target='_blank';link.rel='noopener noreferrer';
    link.textContent='NASA 类比：'+reference;link.style.fontSize='12px';
    close.textContent='返回近轨';close.style.cssText='min-height:28px;font-size:12px;padding:2px 8px';
    header.insertBefore(link,close);
    body.style.height='calc(100% - 36px)';host.style.height='100%';body.append(host);
    dialog.addEventListener('keyup',event=>event.stopPropagation());
    const live=()=>context?.id===id && context.ready() && ctx.state.view==='orbit'
      && atlas6Orbit(ctx.state,ctx.primary)?.id===id;
    let view, closed=false;
    const finish=()=>{
      if(closed)return;
      closed=true;
      if(session?.dialog===dialog)session=null;
      listeners.abort();
      try{
        if(typeof view==='function')view();
        else if(typeof view?.dispose==='function')view.dispose();
        else if(typeof view?.destroy==='function')view.destroy();
        else view?.close?.();
      }finally{
        if(dialog.open)dialog.close();
        ctx.reset();ctx.wake();
      }
    };
    dialog.addEventListener('close',finish,{once:true});
    return ()=>{
      if(!live() || session){dialog.close();return;}
      session={dialog,live,finish};
      // voyage.js uses document capture, before shadow-root handlers.
      // Trap only its reserved shortcuts; do not steal local cursor or Esc.
      win.addEventListener('keydown',e=>{
        if(!dialog.open || e.isComposing)return;
        if(e.code==='Escape' && !e.repeat)fenceRepeat(win);
        if((e.code==='Slash'&&!e.shiftKey)||(e.code==='KeyK'&&(e.ctrlKey||e.metaKey))){
          e.preventDefault();e.stopImmediatePropagation();
        }else if(!e.composedPath().includes(dialog)){
          e.stopImmediatePropagation();
          if(e.key==='Escape'){e.preventDefault();finish();}
        }
      },{capture:true,signal:listeners.signal});
      const loading = doc.createElement('div');
      loading.textContent = `正在载入 ${label}…`;
      loading.style.cssText = 'display:grid;place-items:center;height:100%;color:#bfe8f5;font:13px/1.4 system-ui,sans-serif;letter-spacing:.04em';
      host.append(loading);
      Promise.resolve().then(() => loadMount()).then(mount => {
        if (closed) return;
        loading.remove();
        // Native observation mounts dispose before reporting a user exit.
        view = mount(host, {id, route:'atlas-orbit:'+id, onExit:()=>{view=null;finish();}});
        if(view?.ready && typeof view.ready.then==='function'){
          view.ready.then(ready=>{
            if(!closed && ready===false){finish();ctx.fail?.();}
          },error=>{
            if(!closed){finish();ctx.fail?.(error);}
          });
        }
      }, error => {
        if (!closed) { finish(); ctx.fail?.(error); }
      });
    };
  },
}));
export function syncAtlas6(app,state,primary,reset,wake,ready,fail) {
  const found = primary && state.view==='orbit' && ready() ?
    atlas6Orbit(state,primary) : null;
  if(found && !app.ownerDocument.getElementById('atlas6-slot-css')){
    const style=app.ownerDocument.createElement('style');
    const scoped='#app button:is('+flights.map(([id])=>'[data-atlas-observation="'+id+'"]').join(',')+')';
    style.id='atlas6-slot-css';
    style.textContent=scoped+'{top:125px;bottom:auto;left:max(72px,env(safe-area-inset-left))}'
      +'@media(max-width:820px){'+scoped+'{top:194px;left:10px}}'
      +'@media(max-height:520px){'+scoped+'{top:109px;left:max(10px,env(safe-area-inset-left))}}';
    app.ownerDocument.head.append(style);
  }
  if(session && (!found || found.id!==context.id))session.finish();
  context=found ? {state,primary,reset,wake,ready,fail,id:found.id} : null;
  for(const sync of shells)sync(app,found?.systemId,found?.id,reset);
}
