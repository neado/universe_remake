import assert from 'node:assert/strict';
import { Group } from 'three';
import { SHIP_IDS } from '../src/data/ship-catalog.js';
import { createEarthFreeFlight, stepEarthFreeFlight, earthFreePose } from '../src/scene/earth-free-flight.js';
import { createFlightMotion } from '../src/scene/earth-flight-motion.js';

function sample(ship,fps,pitch) {
  const m=createEarthFreeFlight({height:7200,pitch});
  const pilot=new Group(), view=createFlightMotion(new Group());
  pilot.userData.engines=[];
  const run=(seconds,input={})=>{
    for(let i=0;i<Math.round(fps*seconds);i++){
      stepEarthFreeFlight(m,1/fps,{ship,forward:1,...input});
      view.update(pilot,earthFreePose(m),m,false,false);
    }
  };
  run(3);
  const {speed}=earthFreePose(m);
  const initial=m.energySpeed, pull=view.pull;
  assert(Math.abs(initial)<64);
  m.pitch=0;
  run(.32);
  if(pitch<0){
    assert(initial>17 && m.energySpeed>10 && m.energySpeed<initial);
    assert(pull>view.pull+.3,'missing pull-out response');
  }
  if(pitch>0)assert(initial< -16);
  if(!pitch)assert.equal(initial,0);
  run(1,{forward:-1});
  assert(Math.abs(m.energySpeed)<.12);
  run(.2,{hold:true});
  assert.equal(m.energySpeed,0);
  assert.equal(view.pull,0);
  return speed;
}
const speeds={};
for(const ship of SHIP_IDS){
  const rates=[30,60,120].map(fps=>[-.51,0,.51].map(pitch=>sample(ship,fps,pitch)));
  for(const [dive,level,climb] of rates)assert(dive>level+15 && level>climb+15);
  for(let i=0;i<3;i++)assert(Math.abs(rates[0][i]-rates[2][i])<1);
  speeds[ship]=rates[1].map(Math.round);
}
for(const params of [{height:32000,pitch:-.55},{height:600,pitch:.45,pullUp:true},{height:600,pitch:-.6,forward:0,climb:-1}]){
  const m=createEarthFreeFlight(params);
  delete m.energySpeed;
  m.pullUp=params.pullUp;
  stepEarthFreeFlight(m,1,{forward:1,...params});
  assert.equal(m.energySpeed,0);
  assert(Number.isFinite(m.height));
}
for(const fps of [15,30,60]){
  const m=createEarthFreeFlight({height:32000});
  const pilot=new Group(),view=createFlightMotion(new Group());
  pilot.userData.engines=[];
  view.update(pilot,earthFreePose(m),m,false,false);
  for(let i=0;i<fps;i++){
    stepEarthFreeFlight(m,1/fps,{climb:-1});
    view.update(pilot,earthFreePose(m),m,false,false);
    assert(Math.abs(view.pitch)<.004 && view.fov<.34);
  }
  assert(m.height<31000);
}
console.log(JSON.stringify({status:'PASS',diveLevelClimbMps:speeds}));
