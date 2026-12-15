import { createNativeGate, nativePayloadLocation, FRAME_SANDBOX } from './boundary.mjs';

export function bindNativeArrival(root,{isArrived,pause,resume}) {
  if(!root) return null;
  const open=root.querySelector('[data-native-open]');
  const panel=root.querySelector('[data-native-shell]');
  const slot=root.querySelector('[data-native-slot]');
  const back=root.querySelector('[data-native-back]');
  const status=root.querySelector('[data-native-status]');
  const source=nativePayloadLocation(location.href);
  const expected=root.dataset.nativeSha;
  const gate=createNativeGate(isArrived);
  let abort,frame;
  function sync(){ open.hidden=isArrived()!==true||!panel.hidden; }
  function close() {
    if(!gate.close()) return;
    abort?.abort();
    frame?.remove();
    frame=null;panel.hidden=true;
    resume();sync();open.focus();
  }
  async function begin() {
    const ticket=gate.open();
    if(ticket===null)return;
    panel.hidden=false;sync();pause();
    back.focus();
    status.textContent='正在打开隔离的原生探索页。还没有登车或发射。';
    abort=new AbortController();
    const signal=abort.signal;
    try{
      if(!source||!/^([a-f0-9]{64})$/.test(expected)||!globalThis.crypto?.subtle)
        throw Error('local-development-only');
      const reply=await fetch(source,{credentials:'omit',redirect:'error',cache:'no-store',signal});
      if(!reply.ok)throw Error('native bundle not found');
      const bytes=await reply.arrayBuffer();
      if(bytes.byteLength<10000||bytes.byteLength>30000000)throw Error('size');
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
      if(hash!==expected)throw Error('bundle does not match');
      if(!gate.current(ticket))return;
      const doc=new TextDecoder().decode(bytes);
      frame=document.createElement('iframe');
      frame.title='独立原生探索 · 帝国生态母港环轨选择';
      frame.setAttribute('sandbox',FRAME_SANDBOX);
      frame.referrerPolicy='no-referrer';
      frame.addEventListener('load',()=>{
        if(gate.current(ticket))status.textContent='原生界面已打开。请自行选择「环轨观光」；没有自动登车或升空。';
      },{once:true});
      frame.srcdoc=doc;
      slot.replaceChildren(frame);
    }catch(e){
      if(gate.current(ticket))status.textContent='原生预览未打开。可返回前厅；未改动存档。';
    }
  }
  open.addEventListener('click',begin);
  back.addEventListener('click',close);
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();close();}});
  sync();
  return {sync,close};
}
