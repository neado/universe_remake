import { createDysonRelayObserver, DYSON_RELAY, DYSON_RELAY_SHOTS, isDysonRelayRoute } from '../../../src/celestial-observers/dyson-relay-inner/index.js';

/** Local component preview. No game globals, credentials or native routing. */
export function mountDysonRelayPreview({doc, win}){
  const el=id=>doc.querySelector('#'+id);
  const canvas=el('plate'), scene=el('scene'), closed=el('closed');
  const enter=el('enter'), exit=el('exit'), bar=el('views'), message=el('message');
  const phase=el('phase'), label=el('phaseLabel'), clean=el('clean');
  const q=new URLSearchParams(win.location.search), target=q.get('target')??DYSON_RELAY.route;
  const plateOnly=q.get('plate')==='1', allowed=isDysonRelayRoute(target);
  const state=Object.freeze({kind:'preview-lobby',target});
  const observer=createDysonRelayObserver();
  let selected=DYSON_RELAY_SHOTS.some(v=>v.id===q.get('view'))?q.get('view'):'arrival';
  let minimal=false, disposed=false, timer, raf;
  const buttons=new Map(),detach=[];
  function listen(element,type,fn){
    if(!element)return;
    element.addEventListener(type,fn);detach.push(()=>element.removeEventListener(type,fn));
  }
  if(plateOnly)doc.body.classList.add('plate-only');
  // Coalesce input events into a single paint; unchanged regions are cached
  // by the observer. No recurring timer runs while the scene is still.
  function request(){
    if(raf!==undefined||!observer.isActive())return;
    if(!win.requestAnimationFrame)return paint();
    raf=win.requestAnimationFrame(()=>{raf=undefined;paint();});
  }
  function paint(){
    if(disposed||!observer.isActive())return;
    const view=DYSON_RELAY_SHOTS.find(v=>v.id===selected);
    if(label)label.hidden=!view.star;
    if(clean)clean.hidden=view.mode==='thermal';
    const p=view.star&&phase?Number(phase.value)/100:0;
    const w=Math.min(1800,Math.max(200,canvas.clientWidth||win.innerWidth));
    const h=Math.min(1050,Math.max(200,canvas.clientHeight||win.innerHeight-(plateOnly?0:74)));
    const hideLabels=minimal&&view.mode!=='thermal';
    const key=[selected,p,hideLabels,w,h].join(':');
    if(canvas.dataset.key===key)return;
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const v=observer.observe(canvas.getContext('2d'),{view:selected,phase:p,clean:hideLabels,retained:true});
    canvas.dataset.key=key;canvas.dataset.view=selected;
    canvas.setAttribute('aria-label','Fictional Inner Relay: '+v.label+'. '+v.copy);
    for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===selected));
    if(clean){
      clean.setAttribute('aria-pressed',String(minimal));clean.textContent=minimal?'Show labels':'Hide labels';
    }
  }
  function open(){
    if(disposed||!observer.enter(target,state))return false;
    scene.hidden=false;closed.hidden=true;
    paint();if(!plateOnly)buttons.get(selected)?.focus();
    return true;
  }
  function cancel(){
    if(timer!==undefined){win.clearTimeout(timer);timer=undefined;}
    if(raf!==undefined){win.cancelAnimationFrame(raf);raf=undefined;}
    delete canvas.dataset.key;delete canvas.dataset.view;
  }
  function close(){
    const previous=observer.exit();if(!previous)return null;
    cancel();closed.hidden=false;scene.hidden=true;enter.focus();
    return previous;
  }
  function key(e){if(e.key==='Escape'&&!plateOnly)close();}
  function resize(){if(timer!==undefined)win.clearTimeout(timer);timer=win.setTimeout(paint,95);}
  for(const v of DYSON_RELAY_SHOTS){
    const button=doc.createElement('button');button.type='button';button.textContent=v.label;
    listen(button,'click',()=>{selected=v.id;paint();});
    bar.appendChild(button);buttons.set(v.id,button);
  }
  if(allowed){
    listen(enter,'click',open);listen(exit,'click',close);listen(win,'keydown',key);listen(win,'resize',resize);
    listen(phase,'input',request);listen(clean,'click',()=>{minimal=!minimal;paint();});open();
  }else{enter.hidden=true;message.textContent='This component does not handle the requested route.';}
  function dispose(){
    disposed=true;observer.exit();cancel();
    for(const remove of detach)remove();
    for(const b of buttons.values())b.remove?.();
    buttons.clear();scene.hidden=true;closed.hidden=false;
    if(plateOnly)doc.body.classList.remove?.('plate-only');
  }
  return Object.freeze({open,close,dispose,allowed,isActive:observer.isActive});
}
