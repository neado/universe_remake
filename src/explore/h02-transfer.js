import { initial, inspect, merge, step } from './h02-state.js';

const receipt = Object.freeze({type:'receipt',from:'B07',to:'H02',cargo:'ice'});

// Only this controller can present a B07 sample to the installed rain slot.
// A route-board read, an unrelated supply shipment, or a raw HUD command
// outside the real game-world coordinates cannot mint a receipt.
export function createIceSample(archive=null) {
  let state = archive?.read() ?? initial, inHand = false, elapsed = Infinity;
  let pending=false, status='', pulse=0, live=true, generation=0;
  const adopt=next=>{
    if(!next)return;
    const before=state.phase;
    state=merge(state,next);
    if(state.phase!==before) status='';
    if(state.phase!=='waiting')inHand=false;
  };
  function action(event, available, feet) {
    if (!live || !available || pending) return false;
    // An actual local custody/geometry check is mandatory before requesting
    // a change. The archive is a transport, never generates receipts itself.
    if (step(state,event,feet).state===state) return false;
    if (!archive) {
      const next=step(state,event,feet);
      adopt(next.state);
      if(next.effect)elapsed=0;
      return true;
    }
    const requestedGeneration=generation;
    pending=true;status='';
    Promise.resolve().then(()=>archive.commit(current=>{
      if (!live||requestedGeneration!==generation) return null;
      return step(current,event,feet);
    })).then(result=>{
      if(!live)return;
      if(result?.busy){status='另一标签正在更新，当前可先离开或再试。';return;}
      adopt(result?.state);
      if(result?.effect && requestedGeneration===generation)elapsed=0;
    }).catch(()=>{
      if(live)status='未能保存雨廊记录，当前可离开或再试。';
    }).finally(()=>{pending=false;});
    return true;
  }
  return {
    read(feet) {
      return {...inspect(state,feet),phase:state.phase,inHand,rainElapsed:elapsed,pending,
        storageStatus:pending?'正在保存雨廊记录…':status || (!archive ? '仅本次访问' : '')};
    },
    collect(atRack) {
      // Pull a completed phase from another tab without replaying its rain.
      if(archive&&!pending)adopt(archive.read());
      if (!atRack || pending || inHand || state.phase!=='waiting') return false;
      inHand = true;
      return true;
    },
    deliver(feet,atSlot) {return action(receipt,atSlot&&inHand,feet);},
    divert(feet) {return action({type:'divert'},true,feet);},
    returnSample(){inHand=false;generation++;},
    dispose(){live=false;generation++;},
    tick(dt) {
      if(!Number.isFinite(dt)||dt<=0)return;
      if(elapsed<6)elapsed=Math.min(6,elapsed+dt);
      pulse+=dt;
      if(archive&&!pending&&pulse>=1){pulse=0;adopt(archive.read());}
    }
  };
}
