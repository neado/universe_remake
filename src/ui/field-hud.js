import './field-hud.css';
import './field-touch.css';

const byId = id=>document.getElementById(id);
const art = {
  'survey-lift':'M6 11l6-7 6 7M12 4v13M5 20h14',
  'survey-dash':'M4 7h5l4 5-4 5H4l4-5z M14 6l5 6-5 6',
  'survey-slide':'M3 20h18M4 16l6-1 4-4 6 1M14 11l-3-5M6 12l4-3 M16 5a2 2 0 1 0 .01 0',
  'survey-gear':'M12 15 9 10 2 7l2 6 5 2 3 4 3-4 5-2 2-6-7 3z M12 15v4',
  climb:'M5 14l7-7 7 7M5 19l7-7 7 7',descend:'M5 5l7 7 7-7M5 10l7 7 7-7',
  boost:'m14 2-10 12h7l-1 8 10-13h-7z',
};
function icon(button,path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('field-glyph');
  const line=document.createElementNS(svg.namespaceURI,'path');
  line.setAttribute('d',path);
  svg.append(line);
  button.prepend(svg);
}

// Preserve the native button, select and key handlers. Only their presentation
// changes. A single sheet can be open and never traps scene input underneath it.
export function createFieldHUD(state,held,invalidate) {
  const app=byId('app'),head=byId('field-head'),panel=byId('survey-panel'),stick=byId('field-stick');
  const tools=byId('field-tools'),brief=byId('field-brief'),nav=byId('field-nav'),metrics=byId('field-metrics');
  const toggles={tools,nav,brief};
  const touchKeys=new Set(),combined=new Set();
  let opened='',last='',finger=null,origin;
  for (const [name,path] of Object.entries(art)) {
    const button=byId(name) ?? document.querySelector('#earth-helm-touch [data-touch="'+name+'"]');
    icon(button,path);
  }
  const switchPanel=(key='',returnFocus=false)=>{
    const previous=opened;
    opened=key;
    if(key) app.dataset.fieldSheet=key;
    else delete app.dataset.fieldSheet;
    for(const [id,toggle] of Object.entries(toggles))toggle.setAttribute('aria-expanded',String(key===id));
    if (returnFocus && previous) toggles[previous].focus({preventScroll:true});
    if(key==='tools') byId('field-toolbox').scrollTop=0;
  };
  const flip=k=>switchPanel(opened===k ? '' : k);
  for(const [key,btn] of Object.entries(toggles))btn.addEventListener('click',()=>flip(key));
  byId('field-done').addEventListener('click',()=>switchPanel('',true));
  document.addEventListener('pointerdown',event=>{
    if (!opened || event.target.closest('#field-tools,#field-nav,#field-brief')) return;
    const area={nav:'#world-nav',tools:'#field-toolbox',brief:'#survey-panel'}[opened];
    if (!event.target.closest(area)) switchPanel();
  },true);
  document.addEventListener('click',event=>{
    if (!opened) return;
    const target=event.target;
    if(target.closest('#world-nav button,#world-nav a,.survey-options button,#survey-actions button,#survey-course,#expedition-portrait,#expedition-earth-helm')){
      switchPanel();
    }
  });
  byId('flight-scene').addEventListener('change',()=>switchPanel());
  function release(event) {
    if(finger===null || (event?.pointerId!=null && event.pointerId!==finger)) return;
    finger=null; touchKeys.clear();
    stick.classList.remove('engaged');
    stick.firstElementChild.style.transform='';
    invalidate();
  }
  function move(event) {
    if(event.pointerId!==finger)return;
    const x=event.clientX-origin.x,y=event.clientY-origin.y;
    const length=Math.hypot(x,y), scale=Math.min(1,35/Math.max(length,.1));
    touchKeys.clear();
    if(length>7){
      if(Math.abs(x)>.38*length)touchKeys.add(x>0?'KeyD':'KeyA');
      if(Math.abs(y)>.38*length)touchKeys.add(y>0?'KeyS':'KeyW');
      if(length>46 && !state.approach) touchKeys.add('ShiftLeft');
    }
    stick.firstElementChild.style.transform='translate('+x*scale+'px,'+y*scale+'px)';
    invalidate();
  }
  stick.addEventListener('pointerdown',event=>{
    if(state.paused || finger!==null)return;
    event.preventDefault();
    finger=event.pointerId;
    const rect=stick.getBoundingClientRect();
    origin={x:rect.left+rect.width*.5,y:rect.top+rect.height*.5};
    stick.setPointerCapture(finger);
    stick.classList.add('engaged');
    move(event);
  });
  stick.addEventListener('pointermove',move);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,release);
  window.addEventListener('blur',()=>{release();switchPanel();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  return {
    get moving(){return !!touchKeys.size;},
    keys(extra){
      if (!touchKeys.size && !extra?.size) return held;
      combined.clear();
      for (const k of held) combined.add(k);
      for (const k of touchKeys) combined.add(k);
      if (extra) for (const k of extra) combined.add(k);
      return combined;
    },
    key(event) {
      if (state.view!=='surface' || state.paused || state.hudHidden || event.isComposing) return false;
      if (event.code==='Escape' && opened) {
        event.preventDefault(); switchPanel('',true);return true;
      }
      if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && event.code==='Backquote' && !tools.hidden){
        event.preventDefault(); flip('tools');return true;
      }
      if(opened && ['KeyW','KeyA','KeyS','KeyD','Space','KeyE','KeyF','KeyQ','KeyX','KeyK'].includes(event.code)
        && !event.target.closest('select,input'))switchPanel();
      return false;
    },
    motion(m,course){
      const moving = m.speed>.25 || m.airborne || m.slideLeft>0 || m.rollLeft>0;
      metrics.classList.toggle('in-motion',!!moving);
      panel.classList.toggle('field-running',!!moving && !course);
      for(const name of ['survey-slide','survey-gear']){
        const el=byId(name), label=el.querySelector('span').textContent;
        if(el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);
      }
    },
    sync(){
      const surface=state.view==='surface', route=surface && state.approach;
      const mode=!surface || state.hudHidden || state.paused ? 'off' : route?.manual ? 'helm' :
        // Leaving a close-up on the first movement keeps the same touch capture.
        route ? 'route' : 'ground';
      if(mode!==last){
        if(opened)switchPanel();
        release();
        head.hidden=mode==='off';
        tools.hidden=!!route;
        stick.hidden=mode!=='ground' && mode!=='helm';
        last=mode;
      }
      if(!surface)return;
      const label=state.surfaceTarget?.name ?? '地表';
      const world=nav.querySelector('span');
      if(world.textContent!==label) world.textContent=label;
      const wind=byId('field-wind');
      const hidden=byId('wind-open').hidden || !!state.course;
      if(wind.hidden!==hidden)wind.hidden=hidden;
      const target=state.player.camera;
      const camera=byId('field-camera');
      if(camera.dataset.mode!==target){
        camera.dataset.mode=target;
        camera.title=({third:'跟随',first:'第一人称',cockpit:'驾驶位'})[target]+' · V 切换';
      }
    },
  };
}
