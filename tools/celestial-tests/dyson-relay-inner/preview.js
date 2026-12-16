import { createDysonRelayObserver, DYSON_RELAY, DYSON_RELAY_SHOTS, isDysonRelayRoute } from '../../../src/celestial-observers/dyson-relay-inner/index.js';

/** Mount only this isolated preview. The production shell owns routing and restoration. */
export function mountDysonRelayPreview({doc, win}){
  const canvas=doc.querySelector('#plate'), scene=doc.querySelector('#scene'), closed=doc.querySelector('#closed');
  const enter=doc.querySelector('#enter'), exit=doc.querySelector('#exit'), bar=doc.querySelector('#views'), message=doc.querySelector('#message');
  const q=new URLSearchParams(win.location.search), target=q.get('target')??DYSON_RELAY.route;
  const plateOnly=q.get('plate')==='1', allowed=isDysonRelayRoute(target);
  const state=Object.freeze({kind:'preview-lobby',target});
  const observer=createDysonRelayObserver();
  let selected=DYSON_RELAY_SHOTS.some(v=>v.id===q.get('view'))?q.get('view'):'arrival';
  const buttons=new Map(), detach=[];
  if(plateOnly)doc.body.classList.add('plate-only');
  function paint(){
    if(!observer.isActive())return;
    const w=Math.min(1800,Math.max(280,win.innerWidth)), h=Math.min(1050,Math.max(340,win.innerHeight-(plateOnly?0:74)));
    if(canvas.width===w&&canvas.height===h&&canvas.dataset.view===selected)return;
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const v=observer.observe(canvas.getContext('2d'),{view:selected});
    canvas.dataset.view=selected;canvas.setAttribute('aria-label','Fictional Inner Relay: '+v.label);
    for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===selected));
  }
  function open(){
    if(!observer.enter(target,state))return false;
    scene.hidden=false;closed.hidden=true;
    paint(); if(!plateOnly)buttons.get(selected)?.focus();
    return true;
  }
  function close(){
    const previous=observer.exit();if(!previous)return null;
    delete canvas.dataset.view;
    closed.hidden=false;scene.hidden=true;enter.focus();
    return previous;
  }
  function key(e){if(e.key==='Escape'&&!plateOnly)close();}
  let timer;
  function resize(){if(timer!==undefined)win.clearTimeout(timer);timer=win.setTimeout(paint,95);}
  for(const v of DYSON_RELAY_SHOTS){
    const button=doc.createElement('button');button.type='button';button.textContent=v.label;
    const choose=()=>{selected=v.id;paint();};
    button.addEventListener('click',choose);detach.push(()=>button.removeEventListener('click',choose));
    bar.appendChild(button);buttons.set(v.id,button);
  }
  if(allowed){enter.addEventListener('click',open);exit.addEventListener('click',close);win.addEventListener('keydown',key);win.addEventListener('resize',resize);open();}
  else {enter.hidden=true;message.textContent='This component does not handle the requested route.';}
  function dispose(){
    observer.exit();for(const remove of detach)remove();
    scene.hidden=true;closed.hidden=false;delete canvas.dataset.view;enter.removeEventListener('click',open);exit.removeEventListener('click',close);
    win.removeEventListener('keydown',key);win.removeEventListener('resize',resize);
    if(timer!==undefined)win.clearTimeout(timer);
  }
  return Object.freeze({open,close,dispose,allowed,isActive:observer.isActive});
}
