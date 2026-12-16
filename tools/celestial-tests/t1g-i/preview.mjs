import { GLACIES, mountGlaciesObserver } from '../../../src/celestial-observers/t1g-i/glacies.mjs';
const trigger=document.getElementById('enter');
const gate=document.getElementById('gate');
const host=document.getElementById('host');
const status=document.getElementById('status');
const route=new URLSearchParams(location.search).get('route')??GLACIES.route;
if(route!==GLACIES.route) {
  status.textContent='Route unavailable in this component harness.';
  trigger.disabled=true;
}
trigger.addEventListener('click',()=>{
  gate.hidden=true;
  const workerFactory=()=>{
    const url=URL.createObjectURL(new Blob([__GLACIES_WORKER__],{type:'text/javascript'}));
    try{return new Worker(url);}finally{URL.revokeObjectURL(url);}
  };
  mountGlaciesObserver(host,{trigger,workerFactory,onExit:()=>{
    gate.hidden=false;
    status.textContent='Observer closed. Returned to route selection.';
  }});
});
