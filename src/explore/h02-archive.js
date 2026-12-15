import { initial, merge, restore } from './h02-state.js';

// One monotone, episode-specific sidecar. No gameplay path writes to the
// expedition ledger, legacy keys, inventory, rewards or folders from here.
export function createRainArchive(slot, storage, locks) {
  if(typeof slot!=='string'||!slot||!storage||typeof locks?.request!=='function')return null;
  const key='atlas-drift/h02-rain-v1:'+slot;
  const decode=()=>{
    const payload=storage.getItem(key);
    return payload===null ? initial : restore(payload);
  };
  return {
    read(){try{return decode();}catch{return null;}},
    commit(change){
      return locks.request(key,{mode:'exclusive',ifAvailable:true},lock=>{
        if(!lock)return {busy:true};
        // Read the actual slot again, never a stale visit snapshot.
        const current=decode();
        const next=change(current);
        if(!next || next.state===current) return {state:current};
        if(merge(current,next.state).phase===current.phase)return {state:current};
        storage.setItem(key,JSON.stringify(next.state));
        return next;
      });
    }
  };
}
export function createBrowserRainArchive(ledger) {
  try {
    return createRainArchive(ledger?.key,ledger?.storage,globalThis.navigator?.locks);
  } catch { return null; }
}
