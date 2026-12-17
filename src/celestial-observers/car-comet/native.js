// The guide starts a real approach. While the telescope is up we suspend flight;
// this is an instrument, not a replacement for the flight renderer.
import { ID, NAME, ROUTE } from './model.js';
import { mountCarComet } from './index.js';

const SYSTEM='carina-pillars';
const active=new WeakMap();
export function isCarComet(systemId, specimen) {
  return systemId===SYSTEM && specimen?.id===ID && specimen.isComet===true &&
    !specimen.parentId && !specimen.procedural;
}
function exactBody(scene) {
  return scene.wonderMeshes?.some(w=>isCarComet(scene.currentSystemId,w.spec));
}
export function createCarCometAction(scene,item,reset,closeGuide) {
  if(item.id!==ID || !exactBody(scene)) return null;
  const button=document.createElement('button');
  button.type='button';
  button.className='colony-item';
  button.dataset.carCometEntry=ID;
  button.style.cssText='color:#b3edff;border:1px solid #53bacb97;background:#0c354f;align-items:center;font-weight:600;padding:11px';
  button.textContent='抵近并观测 · 双尾测角仪';
  button.setAttribute('aria-label',NAME+' · 抵近并观测 · 双尾测角仪');
  button.onclick=()=>{
    if(active.has(scene) || !exactBody(scene)) return;
    if(scene.warpState!=='idle' || scene.intraWarp?.active || scene.homeportArrival || scene.voyagerTour?.isActive()) {
      button.textContent='请等待当前航程结束后重试';
      return;
    }
    reset();
    if(scene.wonderDive?.active) scene.stopWonderDive();
    const approach=scene.approachWonder(ID);
    if(approach?.id!==ID || scene.lockedWonderId!==ID) {
      button.textContent='未锁定长尾冰彗星 · 点此重试';
      return;
    }
    button.textContent='抵近并观测 · 双尾测角仪';
    closeGuide();
    active.set(scene,{reset,frames:0});
  };
  return button;
}

// Allow two real flight frames. If a player cancels, do not reopen.
export function suspendCarCometFrame(scene) {
  const current=active.get(scene);
  if(!current) return false;
  const flight=scene.getFlightTelemetry();
  if(!exactBody(scene) || scene.warpState!=='idle' || scene.lockedWonderId!==ID ||
     !flight?.autopilotActive || flight.autopilotTargetId!==ID ||
     scene.wonderDive?.active || scene.intraWarp?.active) {
    active.delete(scene);
    current.instrument?.dispose();
    return false;
  }
  if(current.instrument) return true;
  if(current.frames++<2) return false;
  const dialog=document.createElement('dialog');
  dialog.dataset.carCometInstrument=ROUTE;
  dialog.setAttribute('aria-label',NAME+' · 原生观测仪');
  dialog.style.cssText='position:fixed;inset:0;margin:0;padding:0;border:0;width:100%;height:100%;max-width:none;max-height:none;overflow:hidden;background:#030613';
  document.body.appendChild(dialog);
  function restore() {
    active.delete(scene);
    dialog.close();
    dialog.remove();
    current.reset();
    if(scene.currentSystemId===SYSTEM && scene.lockedWonderId===ID) {
      if(scene.getFlightTelemetry()?.autopilotTargetId===ID) scene.stopApproach();
      document.getElementById('btn-colony')?.focus({preventScroll:true});
    }
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();current.instrument?.dispose();});
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  dialog.showModal();
  try {
    current.reset();
    current.instrument=mountCarComet(dialog,{id:ID,route:ROUTE,onExit:restore,native:true});
  } catch(error) {
    restore();
    throw error;
  }
  return true;
}

// Shift+J is a global capture listener; preserve ordinary browser shortcuts.
if(typeof window!=='undefined') window.addEventListener('keydown',event=>{
  if(event.shiftKey && event.code==='KeyJ' && document.querySelector('dialog[data-car-comet-instrument][open]')) {
    event.stopImmediatePropagation();
    event.preventDefault();
  }
},true);
