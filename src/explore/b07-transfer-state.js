import { createIceSample } from './h02-transfer.js';
import { DOOR_START, ROOM_ENTRY, DOOR_END, MAX_D, feetAtSill,
  withinSill, limits, routeTarget, thresholds, iceRack } from './h02-walk.js';

export const B07_DESK=8.4;
const angle=.068, desk=B07_DESK, limit=(v,a,b)=>Math.max(a,Math.min(b,v));
const moves = new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
export function createTransfer(reduced=false,archive=null){
  let station='a03',trip=null,armed=false,booked=false,seen=false,x=0,d=0,yaw=0,pitch=0,guide=0;
  const held=new Set(), hall=()=>station==='b07'&&!trip;
  const ice=createIceSample(archive), feet=()=>feetAtSill(x,d);
  const atDesk=()=>Math.abs(d-desk)<1.1 && Math.abs(x)<1.8;
  const atDoor=()=>d<1.05 && Math.abs(x)<1.15;
  const atRack=()=>hall()&&d<DOOR_START&&Math.hypot(x-iceRack.x,d-iceRack.d)<=iceRack.reach;
  const close=()=>hall()&&withinSill(x,d)&&!guide;
  const reset=()=>{held.clear();guide=0;};
  function move(a,b) {
    const nd=limit(d+b,0,MAX_D), [lo,hi]=limits(d), [nextLo,nextHi]=limits(nd);
    x=limit(x+a,lo,hi);
    // Cross the dark jamb only when centred in its opening. Diagonal
    // movement cannot tunnel from an adjacent bench into the threshold.
    const cross = Math.max(d,nd)>DOOR_START && Math.min(d,nd)<DOOR_END;
    if (x>=nextLo && x<=nextHi &&
        (!cross || (x>=thresholds.min && x<=thresholds.max))) d=nd;
  }
  return {
    hall, reset, dispose:()=>ice.dispose(),
    select(w){if(armed||trip||station!=='a03'||!w.atLookout||w.guide||w.rail.aboard||
      !['passing','arriving','ready'].includes(w.rail.phase))return false;armed=true;return true;},
    cancel(){armed=false;return true;},
    beginOut(){if(!armed||trip||station!=='a03')return false;armed=false;trip='out';return true;},
    beginBack(){if(!hall()||!booked||!atDoor()||guide)return false;trip='back';ice.returnSample();reset();return true;},
    alight(phase){if(!trip||phase!=='returned')return false;station=trip==='out'?'b07':'a03';
      trip=null;booked=false;x=d=yaw=pitch=0;reset();return true;},
    inspect(){if(!hall()||!atDesk()||guide||seen)return false;seen=true;return true;},
    reserve(){if(!hall()||(!atDoor()&&(!atDesk()||!seen))||guide||booked)return false;booked=true;return true;},
    collect(){return ice.collect(hall()&&atRack()&&!guide);},
    deliver(){return ice.deliver(feet(), close());},
    divert(){return close()&&ice.divert(feet());},
    walk(dir){if(!hall()||![1,-1,2,3].includes(dir))return false;reset();guide=dir;return true;},
    key(k,on){if(!on)held.delete(k);else if(hall()&&moves.has(k)){guide=0;held.add(k);}},
    look(dx,dy){if(hall()&&Number.isFinite(dx)&&Number.isFinite(dy)){
      yaw=Math.atan2(Math.sin(yaw+dx*.0045),Math.cos(yaw+dx*.0045));pitch=limit(pitch-dy*.0045,-.8,.65);}},
    step(dt){
      ice.tick(dt);
      if(!hall())return;const t=limit(Number.isFinite(dt)?dt:0,0,.25), v=2.6*t;
      if(guide){
        const stop=routeTarget(guide,x,d);
        const k=reduced?1:1-Math.exp(-7*t);
        yaw+=Math.atan2(Math.sin(stop.yaw-yaw),Math.cos(stop.yaw-yaw))*k;
        pitch+=(stop.pitch-pitch)*k;
        move(limit(stop.x-x,-v*.64,v*.64),limit(stop.d-d,-v*.8,v*.8));
        if(stop.stop&&Math.abs(d-stop.d)<.04&&Math.abs(x-stop.x)<.06&&Math.cos(stop.yaw-yaw)>.999){
          guide=0;d=stop.d;x=stop.x;yaw=stop.yaw;
        }
        return;
      }
      const k=(...codes)=>Number(codes.some(c=>held.has(c)));
      const f=k('KeyW','ArrowUp')-k('KeyS','ArrowDown'), l=k('KeyD')-k('KeyA');
      this.look(270*t*(k('ArrowRight')-k('ArrowLeft')),0);
      const p=v/Math.max(1,Math.hypot(f,l));
      move(p*(f*Math.sin(yaw)+l*Math.cos(yaw)),p*(f*Math.cos(yaw)-l*Math.sin(yaw)));
    },
    offset(progress){const p=limit(progress||0,0,1),e=p*p*(3-2*p);
      return trip==='out'?angle*e:trip==='back'?angle*(1-e):hall()?angle:0;},
    read(){return {station,trip,armed,booked,seen,x,d,yaw,pitch,guide,atDesk:atDesk(),atDoor:atDoor(),
      district:d>=ROOM_ENTRY?'h02':'b07',nearSill:close(),atRack:atRack(),rain:ice.read(feet())};}
  };
}
