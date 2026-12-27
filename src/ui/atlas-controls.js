import { installHudPreference } from './hud-preference.js';
import './atlas-controls.css';

export function installAtlasControls({state, chase, refresh, changeCamera, inspect, redraw, ground, notify}) {
  const el = id => document.getElementById(id);
  const app = el('app'), bar = el('world-nav'), tools = el('map-scenes');
  const camera = el('field-camera'), menu = el('camera-choices');
  const profile = el('portrait-adjust'), indicator = el('camera-status');
  const prefs = installHudPreference({
    isHidden: () => chase.active ? chase.clean : state.hudHidden,
    setHidden: hidden => {
      if (chase.active) chase.setClean(hidden);
      else { state.hudHidden = hidden; refresh(); }
    },
  });
  function reveal(open) {
    app.classList.toggle('nav-open', open);
    tools.setAttribute('aria-expanded',String(open));
    if (open) prefs.wake();
  }
  tools.addEventListener('click',()=>reveal(!app.classList.contains('nav-open')));
  bar.addEventListener('click', e=>{
    if (e.target.closest('button,a') && !tools.contains(e.target)) reveal(false);
  });
  bar.addEventListener('change',()=>reveal(false));
  document.addEventListener('pointerdown',e=>{
    if (!bar.contains(e.target)) reveal(false);
  },true);
  const closeMenu=()=>{if(menu.matches(':popover-open')) menu.hidePopover();};
  window.addEventListener('keydown',e=>{
    if (e.key!=='Escape' || !app.classList.contains('nav-open') && !menu.matches(':popover-open')) return;
    e.preventDefault(); e.stopImmediatePropagation(); closeMenu(); reveal(false);
  }, true);
  // The on-foot camera opens all angles in one tap. During approach the
  // same button goes straight to the next flight camera.
  camera.addEventListener('click',()=>{
    if (state.approach || state.player.flying) { changeCamera(); return; }
    menu.togglePopover();
  });
  menu.addEventListener('toggle',()=>{
    const open=menu.matches(':popover-open');
    camera.setAttribute('aria-expanded',String(open));
    if (!open) return;
    sync();
    const rect=camera.getBoundingClientRect();
    menu.style.top=Math.max(8,Math.min(innerHeight-menu.offsetHeight-10,rect.bottom+10))+'px';
    menu.style.right=Math.max(10,Math.min(innerWidth-menu.offsetWidth-10, innerWidth-rect.right-20))+'px';
  });
  function setAngle(angle) {
    closeMenu();
    if (state.view!=='surface' || state.approach || state.player.flying || state.paused) return;
    if (angle==='free') {
      if(state.portrait) inspect();
      if(state.player.camera!=='third') changeCamera();
      state.groundLens.orbit={angle:'free',yaw:state.player.yaw,pitch:.16,zoom:1.12};
    } else if (['face','portrait','profile','arc'].includes(angle)) {
      if (!state.portrait) inspect();
      if (!state.portrait) return;
      Object.assign(state.portrait,{
        angle, pitch:angle==='face'?.03:.08, zoom:angle==='face'?.47:1,
        yaw:state.player.yaw + ({face:Math.PI-.16,portrait:Math.PI,profile:Math.PI*.5,arc:Math.PI-.46})[angle],
      });
    } else {
      if (state.portrait) inspect();
      state.followMode=angle==='first'?'rear':angle;
      state.groundLens={side:1, zoom:1};
      if ((angle==='first') !== (state.player.camera==='first')) changeCamera();
    }
    refresh();sync();redraw();
  }
  menu.addEventListener('click',e=>{
    const button=e.target.closest('[data-angle]');
    if(button)setAngle(button.dataset.angle);
  });
  profile.addEventListener('click',e=>{
    const step=e.target.closest('button')?.dataset.step;
    const v=state.portrait;
    if(!v || !step)return;
    if(step==='exit'){setAngle('rear');return;}
    v.zoom=Math.min(1.55,Math.max(.34,v.zoom*Number(step)));
    redraw();
  });
  const cast=el('traveller-cast'), mood=el('traveller-mood');
  function syncCast() {
    const rig=ground()?.crew;
    cast.parentElement.hidden=!rig;
    const gemini=cast.querySelector('option[value=gemini]');
    if (gemini) {
      gemini.disabled=Boolean(rig && !rig.withGemini);
      gemini.title=gemini.disabled ? 'Gemini 角色资源尚未就绪' : '切换到 Gemini 角色';
    }
    mood.parentElement.hidden=!rig;
    if (!rig) return;
    cast.value=rig.character || 'claude';
    mood.value=rig.expression || 'auto';
  }
  menu.addEventListener('beforetoggle',e=>{ if (e.newState==='open') syncCast(); });
  cast.addEventListener('change',async()=>{
    const rig=ground()?.crew;
    if (!rig) return;
    cast.disabled=true;
    try {
      const ok=await rig.choose(cast.value);
      if (ground()?.crew!==rig) return;
      syncCast();
      if (!ok) { notify('角色未能载入，已保留当前角色','warning');return; }
      if (state.view==='surface' && !state.portrait && menu.matches(':popover-open')) setAngle('portrait');
      else closeMenu();
    } finally { cast.disabled=false; }
  });
  mood.addEventListener('change',()=>{
    const rig=ground()?.crew;
    if (!rig) return;
    rig.expression=mood.value;
    setAngle(['dance','wave','auto'].includes(mood.value) ? 'portrait' : 'face');
  });
  function sync(){
    const onFoot=state.view==='surface' && !state.approach && !state.player.flying && !state.hudHidden && !state.paused;
    if(!onFoot) closeMenu();
    if(state.view==='surface'||state.hudHidden) reveal(false);
    profile.hidden=!onFoot || !state.portrait;
    if(!onFoot) {
      if(state.approach) {
        const name=({third:'第三人称',first:'第一人称',cockpit:'驾驶舱'})[state.player.camera];
        camera.title=name+' · V 切换，N 追尾';
        camera.setAttribute('aria-label',camera.title);
        camera.dataset.flightLens=name;
      } else delete camera.dataset.flightLens;
      return;
    }
    delete camera.dataset.flightLens;
    const mode=state.portrait?.angle ?? state.groundLens.orbit?.angle ?? (state.player.camera==='first'?'first':state.followMode);
    for(const button of menu.querySelectorAll('[data-angle]')){
      button.setAttribute('aria-pressed',String(mode===button.dataset.angle));
      if(mode===button.dataset.angle) {
        const name=button.textContent.trim();
        camera.title=name+' · 选择镜头';
        camera.setAttribute('aria-label','选择镜头，当前'+name);
        if(indicator.textContent!==name)indicator.textContent=name;
      }
    }
  }
  sync();
  return {sync,wake:prefs.wake};
}
