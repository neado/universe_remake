import {mountBhBelt} from './index.js';

export function isTidalSurveyTarget(system,id) {
  return system==='gargantua-bh' && id==='bh-belt';
}

// Only a live, locked dive can host this instrument. G's title, quick warp
// and any sky-passage links continue to take the original paths.
export function bindTidalSurvey({scene,resetFlight}) {
  let launcher=null, dialog=null, view=null;
  // session-input also listens during capture. Register *before* it and
  // suppress its session switch while the instrument owns the keyboard.
  window.addEventListener('keydown',e=>{
    if(dialog && e.shiftKey && e.code==='KeyJ'){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  const current=()=>{
    if(!scene.wonderDive?.active)return false;
    const st=scene.getStatus();
    return st.wonderDiveActive && st.lockedWonderId===st.wonderDiveBodyId &&
      isTidalSurveyTarget(st.systemId,st.wonderDiveBodyId);
  };
  const close=()=>{
    if(!dialog)return;
    view?.dispose();
    view=null;
    dialog.close();
    dialog.remove();
    dialog=null;
    resetFlight();
    if(current())launcher?.focus({preventScroll:true});
  };
  const open=()=>{
    if(dialog || !current())return;
    resetFlight();
    if(document.pointerLockElement)document.exitPointerLock();
    sync();
    dialog=document.createElement('dialog');
    dialog.dataset.bhSurvey='bh-belt';
    dialog.setAttribute('aria-label','洛希碎岩陨石带 · 潮差观测仪');
    dialog.style.cssText='position:fixed;inset:0;padding:0;margin:0;border:none;background:#03050a;max-width:none;max-height:none;width:100%;height:100%;overflow:hidden';
    // Bubble only: instrument buttons and range keyboard controls run first.
    for(const type of ['keydown','keyup','keypress','pointerdown','pointerup','wheel']){
      dialog.addEventListener(type,e=>e.stopPropagation());
    }
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    document.body.appendChild(dialog);
    try{
      dialog.showModal();
      view=mountBhBelt(dialog,{native:true,onExit:close});
    }catch(error){
      close();throw error;
    }
  };
  function sync(){
    if(!current()){
      if(dialog)close();
      if(launcher){
        const restore=document.activeElement===launcher;
        launcher.remove();
        launcher=null;
        if(restore)document.getElementById('btn-colony')?.focus({preventScroll:true});
      }
      return false;
    }
    if(!launcher){
      launcher=document.createElement('button');
      launcher.type='button';
      launcher.dataset.bhTidal='flight';
      launcher.textContent='观测洛希带 · 碎岩潮差';
      launcher.style.cssText='position:fixed;left:max(14px,env(safe-area-inset-left));z-index:29;pointer-events:auto;cursor:pointer;border:1px solid #e5bd83;border-radius:20px;color:#ffdfaa;background:#0b172be6;font:600 14px/1.5 sans-serif;padding:10px 21px';
      launcher.addEventListener('click',open);
      document.body.appendChild(launcher);
    }
    // Keep the stock guide, ribbon settings and HUD toggles usable.
    const narrow=window.innerWidth<=700;
    if(launcher.dataset.narrow!==String(narrow)){
      launcher.style.top=narrow?'calc(154px + env(safe-area-inset-top))':'max(76px, calc(env(safe-area-inset-top) + 64px))';
      launcher.dataset.narrow=String(narrow);
    }
    const busy=!!document.querySelector('.colony-panel:not([hidden]), #ribbon-settings[open], body.hud-hidden');
    if(launcher.hidden!==busy)launcher.hidden=busy;
    return !!dialog;
  }
  function guideButton(start){
    const action=document.createElement('button');
    action.type='button';
    action.className='colony-item';
    action.dataset.bhTidal='guide';
    action.style.cssText='border-color:#cfac72;color:#fcd091;background:#27242c;cursor:pointer';
    action.innerHTML='<strong>抵近并观测 · 碎岩潮差</strong><small>洛希带 · 切换机位、掠飞或对比内外缘</small>';
    action.addEventListener('click',()=>{start();open();});
    return action;
  }
  return {sync,guideButton};
}
