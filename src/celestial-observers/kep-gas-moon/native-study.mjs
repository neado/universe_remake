import { mountKepGasMoon, ID, SYSTEM, ROUTE } from './index.mjs';

const activeByDocument = new WeakMap();

function exactDive(scene) {
  const dive=scene?.wonderDive;
  if (scene?.currentSystemId!==SYSTEM || scene?.warpState!=='idle' || scene.telescopeTarget ||
    !dive?.active || dive.systemId!==SYSTEM || dive.bodyId!==ID || dive.mode!=='body:'+ID) return null;
  const item=scene.wonderMeshes?.find(({spec,mesh})=>mesh?.isObject3D &&
    spec?.id===ID && spec.parentId==='kep-gas' && spec.planetType==='ice');
  return item ? {dive,item} : null;
}

function canFocus(element) {
  return element?.isConnected && !element.closest?.('[hidden], [inert], [aria-hidden="true"]') &&
    !element.disabled && typeof element.focus==='function';
}

// This is a native in-game instrument opened from a specific active flight;
// it is deliberately NOT a flight scene enhancement or a new registered route.
export function openNativeStudy({doc,scene,trigger,onExit,workerFactory}={}, mount=mountKepGasMoon) {
  const win=doc?.defaultView;
  if (!win || !doc.body) return null;
  const scope=exactDive(scene);
  if (!scope) return null;
  const former=activeByDocument.get(doc);
  if (former && former.element.isConnected && former.sync() &&
      former.scene===scene && former.dive===scope.dive && former.item===scope.item) return former;
  if (former && !former.closed) former.destroy();

  const element=doc.createElement('dialog');
  if (typeof element.showModal!=='function') return null;
  const fallback=doc.activeElement;
  const events=new win.AbortController();
  const cursor=trigger ?? fallback;
  const {dive,item}=scope;
  const wasPaused=dive.paused;
  element.dataset.nativeStudy=ID;
  element.dataset.route=ROUTE;
  element.dataset.channel='instrument-renderer';
  element.setAttribute('aria-label','冰幕投影观测仪');
  element.style.cssText=
    'position:fixed;inset:0;margin:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;border:0;overflow:hidden;background:#03070d;--oceanica-height:100dvh';
  let view, closed=false;

  function finish(reason,detail,notify=true) {
    if (closed) return;
    closed=true;
    if (activeByDocument.get(doc)===study) activeByDocument.delete(doc);
    events.abort();
    const current=exactDive(scene);
    const sameFlight=current?.dive===dive && current?.item===item;
    if (scene.wonderDive===dive) dive.paused=wasPaused;
    try { view?.destroy(); } finally {
      try { if (element.open) element.close(); } finally {
        element.remove();
        const destination=sameFlight && [cursor,fallback].find(canFocus);
        const flightCanvas=doc.getElementById?.('explore-canvas');
        if (destination && destination!==doc.body) {
          destination.focus({preventScroll:true});
        } else if (canFocus(flightCanvas) && (doc.activeElement===doc.body ||
          doc.activeElement===cursor || doc.activeElement===fallback || !doc.activeElement?.isConnected)) {
          if (!flightCanvas.hasAttribute('tabindex')) flightCanvas.tabIndex=0;
          flightCanvas.focus({preventScroll:true});
        }
        if (notify) onExit?.({id:ID,system:SYSTEM,route:ROUTE,reason,lastStation:detail?.lastStation});
      }
    }
  }
  const study={
    scene,dive,item,element,
    get closed(){return closed;},
    close(){finish('closed');},
    destroy(){finish('destroyed',null,false);},
    sync(){
      if (closed) return false;
      const current=exactDive(scene);
      if (!element.isConnected || current?.dive!==dive || current?.item!==item) {
        finish('route-changed');
        return false;
      }
      return true;
    },
    handleKey(event) {
      if (closed) return false;
      // Keys inside the shadow tree are already handled at the target. Do
      // not prevent their default actions or send them into flight controls.
      if (event.key==='Escape' && !event.defaultPrevented) {
        event.preventDefault();
        finish('closed');
      }
      return true;
    }
  };

  element.addEventListener('cancel', event=>{
    event.preventDefault();
    finish('closed');
  }, {signal:events.signal});
  element.addEventListener('close',()=>finish('closed'),{signal:events.signal});
  try {
    doc.body.append(element);
    element.showModal();
    dive.paused=true;
    activeByDocument.set(doc,study);
    view=mount(element,{workerFactory,onExit:detail=>finish('closed',detail)});
    return study;
  } catch(error) {
    finish('failed',null,false);
    throw error;
  }
}
