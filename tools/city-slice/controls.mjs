// Journey physics take world X/Z. View input is screen-relative.
export const LEVEL_VIEW=Object.freeze({yaw:0,pitch:0.021});
export const MAX_PITCH=1.03;
const TURN=Math.PI*2;
const finite=n=>Number.isFinite(n)?n:0;
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));

export function updateLook(view,dyaw,dpitch) {
  return {yaw:((view.yaw+finite(dyaw)+Math.PI)%TURN+TURN)%TURN-Math.PI,
    pitch:clamp(view.pitch+finite(dpitch),-MAX_PITCH,MAX_PITCH)};
}
export const dragView=(view,dx,dy)=>updateLook(view,-finite(dx)*.006,-finite(dy)*.006);
export function viewFacing({yaw,pitch}) {
  const c=Math.cos(pitch);
  return {x:Math.sin(yaw)*c,y:Math.sin(pitch),z:Math.cos(yaw)*c};
}
export function worldMove(yaw,side,forward) {
  return {x:Math.sin(yaw)*forward-Math.cos(yaw)*side,
    z:Math.cos(yaw)*forward+Math.sin(yaw)*side};
}
export const MOVE_KEYS=Object.freeze({KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',
  ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'});
export const NUDGE_SECONDS=.045;
export function createDirectionInput(){
  const keys=new Map(),pointers=new Map();
  return {
    keyboard(code,down){
      if(!Object.hasOwn(MOVE_KEYS,code))return false;
      if(down)keys.set(code,MOVE_KEYS[code]);
      else keys.delete(code);
      return true;
    },
    touchStart(id,dir){pointers.set(id,{dir,held:false});},
    touchEnd(id,commit){
      const press=pointers.get(id);
      pointers.delete(id);
      return commit&&press&&!press.held?press.dir:null;
    },
    read(dt){
      const dirs=new Set(keys.values());
      for(const press of pointers.values()){dirs.add(press.dir);if(dt>0)press.held=true;}
      return {side:Number(dirs.has('d'))-Number(dirs.has('a')),
        forward:Number(dirs.has('w'))-Number(dirs.has('s'))};
    },
    reset(){keys.clear();pointers.clear();},
  };
}

// Hard shortening, never a glide through a wall. Fall back to eye if a
// backed-up camera does not have clearance to keep the avatar in view.
export function cameraClearance(desired,hits,skin=.19,minThird=.77) {
  const first=Math.min(desired,...hits.filter(h=>Number.isFinite(h)&&h>=0));
  const distance=first===desired?desired:Math.max(0,first-skin);
  return distance<minThird?0:distance;
}
