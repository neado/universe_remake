// A closed, local presentation boundary. No messages, URLs from user input,
// save metadata, redirects, or iframe-ready claims from the parent side.
export const NATIVE_PATH = './native-explore.html';
export const FRAME_RESTRICTIONS = 'allow-scripts';
const loopback=new Set(['localhost','127.0.0.1','[::1]']);
export function nativeFrameURL(href) {
  let page;
  try {page=new URL(href);}catch{return null;}
  if(page.protocol!=='http:'||!loopback.has(page.hostname)||page.username||page.password)return null;
  const target=new URL(NATIVE_PATH,page);
  return target.origin===page.origin?target.href:null;
}
export function atConfirmedDesk(state,layout) {
  return state?.complete===true && state.passed===true && state.door==='open' &&
    Number.isFinite(state.x)&&Number.isFinite(state.z)&&state.z>layout.gate+layout.avatar &&
    Math.hypot(state.x-layout.lobby.x,state.z-layout.lobby.z)<=1.68;
}

export function bindCityOrigin(root,{href,doc,events,canOpen,freeze,thaw,inertNodes=[]}) {
  if(!root)throw Error('City origin shell missing');
  const open=root.querySelector('[data-city-open]'), panel=root.querySelector('[data-city-panel]'),
    out=root.querySelector('[data-city-back]'),slot=root.querySelector('[data-city-slot]'),
    note=root.querySelector('[data-city-note]');
  if(!open||!panel||!out||!slot||!note)throw Error('City origin shell incomplete');
  const source=nativeFrameURL(href);
  let frame=null,active=false,prior=[];
  const sync=()=>{
    const hidden=active||!canOpen();
    if(open.hidden!==hidden)open.hidden=hidden;
    if(hidden&&!note.hidden)note.hidden=true;
  };
  function close(){
    if(!active)return false;
    frame?.remove();
    frame=null;panel.hidden=true;
    for(let i=0;i<inertNodes.length;i++)inertNodes[i].inert=prior[i];
    active=false;thaw();sync();
    if(!open.hidden)open.focus({preventScroll:true});
    return true;
  }
  function begin(evt){
    if(evt?.isTrusted!==true||active||!canOpen())return false;
    if(!source){
      note.hidden=false;note.textContent='此开发接驳仅在本机静态包运行；未打开原生探索。';return false;
    }
    const next=doc.createElement('iframe');
    // Do not fall back to a credential-bearing request in older browsers.
    if(!('credentialless' in next)){
      note.hidden=false;note.textContent='这个浏览器不支持无凭据隔离预览；未打开原生探索。';return false;
    }
    next.title='本机隔离探索 · 帝国生态母港环轨选择';
    next.setAttribute('sandbox',FRAME_RESTRICTIONS);
    next.referrerPolicy='no-referrer';
    next.credentialless=true;
    next.src=source;
    frame=next;active=true;
    prior=inertNodes.map(n=>n.inert);for(const n of inertNodes)n.inert=true;
    freeze();note.hidden=true;panel.hidden=false;sync();
    // Let the *child* report its own state. load is deliberately not listened to.
    slot.replaceChildren(next);out.focus({preventScroll:true});
    return true;
  }
  open.addEventListener('click',begin);
  out.addEventListener('click',e=>{if(e.isTrusted===true)close();});
  events.addEventListener('keydown',e=>{
    if(!active||e.key!=='Escape'||e.isTrusted!==true)return;
    e.preventDefault();e.stopImmediatePropagation();close();
  },true);
  // City keys must not mutate walking/reset/input while the parent has focus.
  events.addEventListener('keydown',e=>{
    if(active&&!['Tab','Shift','Enter',' '].includes(e.key))e.stopImmediatePropagation();
  },true);
  sync();
  return {get active(){return active;},sync};
}
