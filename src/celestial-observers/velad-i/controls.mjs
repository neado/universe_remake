import { REMNANT_BANDS } from './model.mjs';

// An explicit activation boundary. Never binds document/window or global
// controls. Host owns the original route, suspension and exit action.
export function bindRemnantIControls({ root, observer, labels }={}){
  if(!root?.ownerDocument||!observer||observer.disposed) return ()=>{};
  const group=root.ownerDocument.createElement('div');
  group.className='remnant-i-modes';
  group.setAttribute('role','group');
  group.setAttribute('aria-label','Remnant I 模拟观测');
  const status=root.ownerDocument.createElement('p');
  status.setAttribute('role','status');
  status.setAttribute('aria-live','polite');
  const buttons=[];
  for(const band of REMNANT_BANDS){
    const b=root.ownerDocument.createElement('button');
    b.type='button'; b.textContent=labels?.[band.id]?.title??band.title;
    const onClick=()=>observer.setBand(band.id);
    b.addEventListener('click',onClick);group.append(b);
    buttons.push({b,band,onClick});
  }
  group.append(status);root.append(group);
  const sync=band=>{
    for(const row of buttons) row.b.setAttribute('aria-pressed',String(row.band.id===band.id));
    status.textContent=(labels?.[band.id]?.description??band.description)+' · 虚构卫星';
  };
  sync(observer.band);
  const off=observer.subscribe(sync);
  const onKey=e=>{
    if(observer.disposed||e.defaultPrevented||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||
       !group.contains(e.target)||e.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')||
       e.code!=='KeyM') return;
    if(observer.cycleBand())e.preventDefault();
  };
  group.addEventListener('keydown',onKey);
  let closed=false;
  return ()=>{
    if(closed)return;
    closed=true;off();group.removeEventListener('keydown',onKey);
    for(const row of buttons) row.b.removeEventListener('click',row.onClick);
    group.remove();
  };
}
