import assert from 'node:assert/strict';
import { Group } from 'three';
import { createEarthFreeFlight, stepEarthFreeFlight, earthFreePose } from '../src/scene/earth-free-flight.js';
import { createFlightMotion } from '../src/scene/earth-flight-motion.js';

const rows=[];
function pass(fps,boost,sign) {
  const dt=1/fps, state=createEarthFreeFlight({height:24});
  const pilot=new Group(), motion=createFlightMotion(new Group());
  pilot.userData.engines=[];
  function run(seconds,turn,controls={forward:1,boost,turn}) {
    for(let i=0;i<Math.round(seconds*fps);i++) {
      stepEarthFreeFlight(state,dt,controls);
      motion.update(pilot,earthFreePose(state),state,false,false);
    }
    return earthFreePose(state).horizontal;
  }
  const straight=run(3,0), low=motion.heave;
  const corner=run(2,sign), sway=motion.sway;
  assert(state.turnRate*sign>.7 && state.turnLoad>.85);
  assert(corner<straight*.95 && corner>straight*.86 && state.thrust>.99);
  const rise=motion.heave-low;
  assert(low<0 && rise>(boost?1:.24) && sway*sign<-.4,JSON.stringify({fps,boost,low,rise,sway}));
  const reversed={...state};
  let frames=0;
  while(reversed.turnRate*sign>=0 && frames<fps) {
    stepEarthFreeFlight(reversed,dt,{forward:1,turn:-sign,boost});
    frames++;
  }
  assert(frames*dt<=.17,'late steering reversal');
  const recovered=run(2,0);
  assert(Math.abs(straight-recovered)<.5 && Math.abs(motion.sway)<.005);
  run(.25,0,{forward:-1});
  assert(motion.heave>0 && motion.pull<0,'braking response');
  run(dt,0,{hold:true});
  assert.equal(motion.sway,0);
  assert.equal(motion.heave,0);
  assert.equal(state.turnLoad,0);
  return {fps,boost,straight,corner,recovered,sway,reversalMs:frames*dt*1000};
}
for(const boost of [false,true]) for(const fps of [20,60,120]) {
  const a=pass(fps,boost,1), b=pass(fps,boost,-1);
  assert(Math.abs(a.sway+b.sway)<1e-6 && Math.abs(a.corner-b.corner)<1e-6);
  const ref=rows.find(r=>r.boost===boost);
  if(ref) assert(Math.abs(a.corner-ref.corner)<.6 && Math.abs(a.sway-ref.sway)<.07);
  rows.push(a);
}
console.log(JSON.stringify({status:'PASS',rows},null,2));
