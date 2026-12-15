import * as THREE from 'three';
import { createA03Station, A03_ANCHOR, CABIN_Z, STATION_METRE, STATION_ORIENT } from './a03-station.js';
import { createB07Hall } from './b07-concourse.js';
import { createTransfer, B07_DESK } from './b07-transfer-state.js';

export function createHomeportVisit(reduced=false,archive=null) {
  const base = createA03Station(reduced);
  const route=createTransfer(reduced,archive),axis=new THREE.Vector3(0,1,0);
  const inv=new THREE.Matrix4(),direction=new THREE.Vector3();
  let room=null,disposed=false;
  const walker={
    key(k,on){if(on&&route.read().trip)return;return route.hall()?route.key(k,on):base.walker.key(k,on);},
    guide(k){if(route.read().trip)return;return route.hall()?route.walk(k):base.walker.guide(k);},
    reset(){route.reset();base.walker.reset();},
    read(){return route.hall()?route.read():base.walker.read();}
  };
  function board(){if(!route.read().armed||route.hall()||route.read().trip||!base.boardTrain())return false;route.beginOut();return true;}
  function off(){
    const s=route.read(),phase=base.read().rail.phase;
    if(!s.trip)return false;
    if(phase!=='returned'||!base.getOffTrain()||!route.alight(phase))return false;
    if(route.hall()&&!room)room=createB07Hall();
    return true;
  }
  return {
    walker,
    look(x,y){return route.hall()?route.look(x,y):base.look(x,y);},
    read(){const w=base.read(), s=route.read();
      return route.hall()?{...w,atGate:false,atLookout:false,guide:s.guide,progress:s.d/12.5,
        toLookout:Math.abs(s.d-B07_DESK),toGate:Math.hypot(s.x,s.d),transfer:s}:{...w,transfer:s};},
    pose(dt,aspect,world,frame){
      base.pose(dt,aspect,world,frame);
      route.step(dt);
      const {rail}=base.read();const s=route.read();
      if(s.armed&&(!base.read().atLookout||['passing','departing'].includes(rail.phase)))route.cancel();
      const yawOffset=route.offset(rail.progress);
      if(route.hall()){
        room.pose(route.read(),aspect,frame.fov,dt);const cam=room.camera;
        direction.copy(cam.position);
        direction.z += CABIN_Z;
        frame.worldEye.copy(A03_ANCHOR).add(direction.applyMatrix4(STATION_ORIENT).multiplyScalar(STATION_METRE));
        frame.worldAim.copy(frame.worldEye).addScaledVector(cam.getWorldDirection(direction).transformDirection(STATION_ORIENT),80);
        for(const v of [frame.worldEye,frame.worldAim])v.applyMatrix4(world);
        frame.worldUp.set(-1,0,0).transformDirection(world);
      }
      if(yawOffset){
        inv.copy(world).invert();
        for(const v of [frame.worldEye,frame.worldAim])v.applyMatrix4(inv).applyAxisAngle(axis,yawOffset).applyMatrix4(world);
        frame.worldUp.transformDirection(inv).applyAxisAngle(axis,yawOffset).transformDirection(world);
      }
    },
    draw(r){return route.hall()?room.draw(r):base.draw(r);},
    dispose(){if(disposed)return;disposed=true;route.dispose();room?.dispose();base.dispose();},
    transferCommand(action){
      if(disposed)return false;
      const w=base.read(),s=route.read();
      switch(action){
      case 'select':
        if(!route.select(w))return false;
        if(w.rail.phase==='ready')return true;
        if(w.rail.phase==='arriving')return true;
        if(base.callTrain())return true;
        route.cancel();return false;
      case 'cancel':return s.armed&&route.cancel();
      case 'board':return s.armed&&board();
      case 'off':return off();
      case 'lookout':return route.walk(1);
      case 'door':return route.walk(-1);
      case 'inspect':return route.inspect();
      case 'reserve':return route.reserve();
      case 'corridor':return route.walk(2);
      case 'sill':return route.walk(3);
      case 'collect':return route.collect();
      case 'deliver':return route.deliver();
      case 'divert':return route.divert();
      case 'return':
        return route.hall()&&s.booked&&s.atDoor&&!s.guide&&base.boardTrain()&&route.beginBack();
      default:return false;
      }
    }
  };
}
