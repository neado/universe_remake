import { initial, inspect, step } from './h02-state.js';

const receipt = Object.freeze({type:'receipt',from:'B07',to:'H02',cargo:'ice'});

// Personal sample custody lives with this whole native visit. A press, a
// board read, an old supply shipment, or an arbitrary caller cannot mint
// a receipt. Physical reach checks are arguments supplied by the controller.
export function createIceSample() {
  let state = initial, inHand = false, elapsed = Infinity;
  return {
    read(feet) {
      return {...inspect(state,feet),phase:state.phase,inHand,rainElapsed:elapsed};
    },
    collect(atRack) {
      if (!atRack || inHand || state!==initial) return false;
      inHand = true;
      return true;
    },
    deliver(feet,atSlot) {
      if (!atSlot || !inHand) return false;
      const next = step(state,receipt,feet);
      if (next.state===state) return false;
      inHand = false;
      state = next.state;
      return true;
    },
    divert(feet) {
      const next = step(state,{type:'divert'},feet);
      if (next.effect!=='rain-window-once') return false;
      state = next.state;
      elapsed = 0;
      return true;
    },
    returnSample() {inHand=false;},
    // The entire visit clocks the rain even after walking away or riding a
    // train. Ready to leave immediately; use physical elapsed time.
    tick(dt) {if (Number.isFinite(dt) && dt>0 && elapsed<6) elapsed=Math.min(6,elapsed+dt);}
  };
}
