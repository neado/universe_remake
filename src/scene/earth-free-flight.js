// Powered local flight. Distances and velocities are SI; y is mapped to the
// renderer's local coordinate only when producing a pose.
import { shipProfile } from '../data/ship-catalog.js';
export const EARTH_FREE_MAX_HEIGHT = 1_000_000;
export const EARTH_FREE_MAX_OFFSET = 2_000_000;
const R = 6_371_000;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = v => (v = clamp(v, 0, 1), v*v*(3-2*v));
const local = d => d <= 4000 ? d : 4000 + 2000*Math.tanh((d-4000)/2000);

export function createEarthFreeFlight({height=0,x=0,z=7,yaw=0,pitch=0,seconds=0}={}) {
  return {height:clamp(height,0,EARTH_FREE_MAX_HEIGHT),x:clamp(x,-EARTH_FREE_MAX_OFFSET,EARTH_FREE_MAX_OFFSET),
    z:clamp(z,-EARTH_FREE_MAX_OFFSET,EARTH_FREE_MAX_OFFSET),yaw,pitch,time:seconds,
    vx:0,vy:0,vz:0,bank:0,brake:0,braking:false,held:false,turnRate:0,thrust:0,boost:0,cruise:0,
    turnLoad:0,energySpeed:0,boostLaunch:false,boostPressed:false};
}

// Yaw zero points toward -Z. Without forward thrust the skiff hovers and
// translates laterally. Under thrust it flies along its nose and banks into
// coordinated turns. Keep the orbital controls above the atmosphere.
export function stepEarthFreeFlight(state, dt, {forward=0,strafe=0,climb=0,boost=false,hold=false,
  groundHeight=0,turn=0,elevator=0,look=0,tilt=0,brakeKey=forward<0,ship='elysanthem'}={}) {
  if (!Number.isFinite(dt) || dt<=0) return state;
  const tuning=shipProfile(ship);
  const floor=clamp(groundHeight,0,EARTH_FREE_MAX_HEIGHT);
  // Keep braking until key-up. A fresh S from hover still backs away.
  state.braking=brakeKey && !hold && (state.braking || state.cruise>.05);
  const f=state.braking?0:clamp(forward,-1,1), s=clamp(strafe,-1,1), c=clamp(climb,-1,1);
  const atmosphere=1-smooth((state.height-12500)/14000);
  const flying=Math.max(0,f)*atmosphere;
  // Lateral thrusters do not yaw the nose. A/D and the arrow keys own the
  // coordinated turn so a pilot can slide past a cloud bank without losing
  // the intended heading.
  const steer=clamp(turn,-1,1);
  state.held=Boolean(hold);
  if (hold) {
    state.energySpeed=0;
    state.vx=state.vy=state.vz=state.bank=state.turnRate=state.turnLoad=state.thrust=state.boost=state.cruise=0;
    state.yaw+=look+turn*tuning.turn*dt;
    state.pitch=clamp(state.pitch+tilt+elevator*dt,-1.35,1.35);
    state.brake=1;
    state.time+=dt;
    return state;
  }
  // Fixed upper step bound keeps acceleration and boundary handling stable
  // across frame rates. High-altitude thrust scales with altitude.
  const count=Math.ceil(dt/.025), h=dt/count;
  for(let i=0;i<count;i++) {
    const accelerate=1-Math.exp(-h*3.7);
    state.cruise+=(flying-state.cruise)*accelerate;
    const burn=boost && f>0;
    state.thrust+=(Math.max(0,f)-state.thrust)*(1-Math.exp(-h*(burn?6.8:2.3)));
    state.boost+=((burn?1:0)-state.boost)*(1-Math.exp(-h*(burn?11:4.6)));
    const agl=Math.max(0,state.height-floor);
    // Faster roll-in under power. Keep the bank limiter on the apron.
    const bankLimit=(1.12+.085*state.boost)*smooth(agl/13)*flying;
    const bankTarget=bankLimit*clamp(steer+look/Math.max(.01,dt)*.65,-1,1)
      -.22*s*(1-flying);
    // Roll through level promptly on reversal, then ease into the new bank.
    // Leave the hover and orbital thrusters on their original response.
    const rollResponse=state.bank*bankTarget<0 ? 13.5 : Math.abs(bankTarget)<Math.abs(state.bank) ? 10.5 : 8.2;
    const rollRate=6.9+2.4*state.boost+flying*(rollResponse-6.9);
    state.bank+=(bankTarget-state.bank)*(1-Math.exp(-h*rollRate));
    const rate=(.92+.055*state.boost)*Math.sin(state.bank)*flying*tuning.turn;
    const rateResponse=8+3*state.boost+flying*(state.turnRate*rate<0?8:3);
    state.turnRate+=(rate-state.turnRate)*(1-Math.exp(-h*rateResponse));
    state.yaw+=look/count+h*(state.turnRate+turn*tuning.turn*(1-flying));
    state.pitch=clamp(state.pitch+tilt/count+h*clamp(elevator+flying*c,-1,1)
      *(.98-.29*state.boost),-1.35,1.35);
    const horizontal=Math.min(45_000, 65+state.height*.10)*(boost?3:1);
    const vertical=Math.min(55_000, 18+state.height*.065)*tuning.climb*(boost?2:1);
    // Q/E lateral input remains available during thrust. A/D is reserved for
    // coordinated turning, which makes the skiff feel like an aircraft.
    const slide=s*(flying?.48:1);
    const norm=Math.max(1,Math.hypot(f,slide));
    const sin=Math.sin(state.yaw), cos=Math.cos(state.yaw);
    // Load builds under sustained steering. Isolate drag from engine spool
    // so feathering a turn never chops the exhaust or the commanded thrust.
    const load=smooth((Math.abs(state.turnRate)/tuning.turn-.20)/.68)*flying;
    state.turnLoad+=(load-state.turnLoad)*(1-Math.exp(-h*(load>state.turnLoad?3.5:5.2)));
    const drag=state.turnLoad*(.105-.036*state.boost);
    const pitch=state.pitch*atmosphere;
    // Preserve a little of the speed gained in a dive through the pull-out.
    // Only exchange energy on a commanded climb/dive that is actually moving
    // vertically. A ridge assist or powered hover must not bank free speed.
    const verticalSpeed=state.pullUp?0:Math.sign(pitch)*Math.max(0,Math.sign(pitch)*state.vy);
    const baseSpeed=(162+65*smooth(state.height/3500)+184*state.boost)*state.thrust*tuning.speed;
    const gradient=clamp(verticalSpeed/Math.max(60,baseSpeed),-.85,.85);
    const active=flying*state.thrust;
    const exchange=-gradient*(gradient<0?56:65)*active*tuning.speed;
    const settle=state.braking || !flying ? 6.5 : Math.abs(exchange)>.2 ? 1.45 : .90;
    const energy=state.energySpeed??0;
    state.energySpeed=energy+(exchange-energy)*(1-Math.exp(-h*settle));
    const speed=(baseSpeed+state.energySpeed*active)*(1-drag);
    const along=f*horizontal*tuning.speed*(1-flying)/norm+speed*Math.cos(pitch)*flying;
    const side=slide*horizontal*tuning.strafe/norm;
    const tx=-sin*along+side*cos, tz=-cos*along-side*sin;
    const a=1-Math.exp(-h/(state.braking?.15:flying>.5?.145:f<0?.18:boost?.55:.32));
    state.vx+=(tx-state.vx)*a;
    state.vz+=(tz-state.vz)*a;
    const lift=Math.max(speed*Math.sin(pitch),(17-agl)*2.9);
    state.vy+=(c*vertical*(1-flying)+lift*flying-state.vy)*a;
    state.x=clamp(state.x+state.vx*h,-EARTH_FREE_MAX_OFFSET,EARTH_FREE_MAX_OFFSET);
    state.z=clamp(state.z+state.vz*h,-EARTH_FREE_MAX_OFFSET,EARTH_FREE_MAX_OFFSET);
    if(Math.abs(state.x)===EARTH_FREE_MAX_OFFSET) state.vx=0;
    if(Math.abs(state.z)===EARTH_FREE_MAX_OFFSET) state.vz=0;
    state.height+=state.vy*h;
    if(state.height<=floor) {state.height=floor;state.vy=Math.max(0,state.vy);}
    if(state.height>=EARTH_FREE_MAX_HEIGHT) {state.height=EARTH_FREE_MAX_HEIGHT;state.vy=Math.min(0,state.vy);}
    state.brake+=((Math.hypot(f,s,c)===0?1:0)-state.brake)*a;
  }
  state.time+=dt;
  return state;
}

export function earthFreePose(state) {
  const {height,x,z,yaw,pitch,time,bank,brake}=state;
  const horizontal=Math.hypot(state.vx,state.vz), sink=-state.vy;
  const speed=Math.hypot(horizontal,sink);
  const rho=1.225*Math.exp(-height/7500);
  const arc=0;
  return {s:time,time,height,arc,x,y:local(height),z,yaw,heading:yaw,pitch,bank,brake,
    dip:Math.acos(R/(R+height)),rotation:arc/R,upper:smooth((height-1200)/15000),
    heat:Math.min(1,Math.sqrt(rho/.00041)*(speed/6010)**3),q:.5*rho*speed**2,
    horizontal,sink,speed,free:true,held:state.held,cruise:state.cruise,
    turnRate:state.turnRate,boost:state.boost,clearance:height-(state.groundHeight??0)};
}
