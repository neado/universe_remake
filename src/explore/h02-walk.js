// Same local metres as the B07 camera. The public threshold and viewing
// window positions constrain feet independently from head/camera rotation.
export const DOOR_START = 13.30;
export const ROOM_ENTRY = 13.70;
export const DOOR_END = 15.55;
export const WINDOW_X = -3.72;
export const SILL_D = ROOM_ENTRY + 12;
export const MAX_D = SILL_D + 11.3;
export const iceRack=Object.freeze({x:2.18,d:8.83,reach:1.42});
const L = .79, R = 1.88, MID = 1.34;
export const thresholds = Object.freeze({min:L,max:R});
export function limits(d) {
  return d > DOOR_START && d < DOOR_END ? [L,R]
    : d >= DOOR_END ? [-3.34,1.88] : d < 2 ? [-1.95,1.95] : [-2.16,(d>8.48&&d<9.18)?1.90:2.16];
}
export const feetAtSill = (x,d)=>({x:WINDOW_X-x,z:d-SILL_D});
export function withinSill(x,d) {
  const p=feetAtSill(x,d);return p.x<0 && Math.hypot(p.x,p.z)<=1.2;
}
export function routeStop(guide, x, d) {
  switch(guide) {
    case 1: return {x:.88,d:8.4,yaw:Math.PI/2,pitch:.11};
    case -1: return {x:0,d:0,yaw:Math.PI,pitch:0};
    case 2: return {x:MID,d:DOOR_END+.48,yaw:0,pitch:0};
    case 3: return {x:-2.94,d:SILL_D,yaw:-Math.PI/2,pitch:-.085};
    default: return {x,d,yaw:0,pitch:0};
  }
}
export function routeTarget(guide,x,d) {
  const stop=routeStop(guide,x,d), crossed=guide<2?d<=DOOR_START+.02:d>=DOOR_END-.02;
  if(!crossed) {
    if(d<DOOR_START && guide>=2) return {x:MID,d:DOOR_START+.04,yaw:0,pitch:0,stop:false};
    if(d>=DOOR_END && guide<2) return {x:MID,d:DOOR_END-.05,yaw:Math.PI,pitch:0,stop:false};
    return {x:MID,d:guide<2?DOOR_START-.08:DOOR_END+.10,yaw:guide<2?Math.PI:0,pitch:0,stop:false};
  }
  return {...stop,stop:true};
}
