import * as THREE from 'three';
import { faceLandmark } from './helm-turn.js';

// Signed sweeps, latitudes and standoff distances (in primary radii).
// Latitude knots are relative to the initial orbital plane at the two ends.
const routes = {
  sol:['土星 · 冰环晨线',-2.47,[.31,.22,-.05,-.17,.16],1.26,2.22],
  'alpha-centauri':['比邻星 b · 晨昏线',-2.32,[.24,.35,.06,-.29,-.16],1.12,1.5],
  'trappist-1':['七星 · 暮色航道',-2.13,[.36,.27,-.18,-.44,-.28],1.1,1.65],
  sirius:['天狼星 B · 白色弧光',-2.38,[-.18,-.41,-.12,.38,.61],1.25,1.97],
  vega:['织女星 · 高纬回旋',-2.72,[.43,.85,.71,.28,-.13],1.16,1.68],
  carina:['船底座 · 光脊',-2.66,[-.14,-.26,.15,.55,.37],1.17,1.81],
  gargantua:['黑洞 · 掠过盘缘',3.55,[.36,.16,.028,-.12,-.37],1.55,2.4],
  'vela-pulsar':['船帆座 · 越过喷流',-3.43,[-.42,-.8,-.21,.67,.93],1.38,2.25],
  'cygnus-binary':['天鹅座 · 双星剪影',-2.08,[.14,.29,.4,.14,-.26],1.81,2.56],
  'dyson-horizon':['戴森阵列 · 弧面飞行',3.2,[.51,.31,-.15,-.48,-.25],1.47,2.13],
  'crab-nebula':['蟹状星云 · 穿越光丝',2.56,[-.24,.08,.57,.83,.3],1.32,2.33],
  'elysian-sanctum':['圣域 · 门环侧影',-1.51,[.32,.41,.16,-.29,-.14],1.44,2.47],
};
const {clamp,smoothstep:s,lerp} = THREE.MathUtils;
const Y = new THREE.Vector3(0,1,0);

export function createOrbitFlyby(systemId, center, radius, player, aspect) {
  const [name,turn,lats,low,exit] = routes[systemId];
  const origin = new THREE.Vector3(player.x,player.orbitY,player.z).sub(center);
  const start = new THREE.Spherical().setFromVector3(origin);
  const bearing = Math.sign(turn);
  const initial = new THREE.Vector3(0,0,-1).applyEuler(new THREE.Euler(player.pitch,player.yaw,0,'YXZ'));
  const duration = 42;
  // Scaled spherical path: interpolate angles independently of radius. A
  // world-space chord would intersect the primary between low passes.
  const lat = new THREE.CatmullRomCurve3([Math.PI/2-start.phi,...lats].map((a,i)=>new THREE.Vector3(i,a,0)));
  function at(u) {
    const height = lerp(start.radius,low*radius,s(u,0,.36)) + (exit-low)*radius*THREE.MathUtils.smootherstep(u,.54,1);
    const angle = start.theta + turn*(.16*u+.84*s(u,.065,.99));
    return new THREE.Vector3().setFromSphericalCoords(height,Math.PI/2-lat.getPoint(s(u,0,1)).y,angle);
  }
  function sample(u,viewport=aspect) {
    const t = clamp(u,0,1);
    const pos = at(t), shipWorld = pos.clone().add(center);
    // Look through the next bend, so pitch and bank anticipate a crest.
    const fwdWorld = at(Math.min(1,t+.037)).sub(at(Math.max(0,t-.03))).normalize();
    fwdWorld.lerp(initial,1-s(t,0,.16)).normalize();
    faceLandmark(fwdWorld,pos,THREE.MathUtils.smootherstep(t,.735,1),-.14*bearing);
    const right = fwdWorld.clone().cross(Y).normalize(), up = right.clone().cross(fwdWorld);
    const detail=s(t,.02,.18)*(1-s(t,.24,.38));
    const skim=s(t,.25,.43)*(1-s(t,.53,.68));
    const returnShot=s(t,.53,.7)*(1-s(t,.79,.99));
    const distance = (viewport<.8 ? 20.5:14.2)*(1 + .68*detail - .21*skim + .89*returnShot);
    const bank = bearing*(.37*skim-.28*returnShot);
    const radial = pos.normalize();
    const back = fwdWorld.clone().negate().lerp(radial,.49*detail+.37*skim+.96*returnShot)
      .addScaledVector(right,bearing*(.2*detail-.14*returnShot)).normalize();
    const camWorld=shipWorld.clone().addScaledVector(back,distance).addScaledVector(up,3.6-2.4*skim);
    const lookWorld=shipWorld.clone().addScaledVector(back,-32);
    lookWorld.y += -1.6 + 1.4*skim - 1.2*detail;
    const subtitle=t<.24?'近轨特写':t<.56?'沿弧面掠行':t<.84?'侧舷回望':'回到舰尾';
    return {shipWorld,camWorld,lookWorld,fwdWorld,bank,fov:58-21*detail+13*skim-9*returnShot,subtitle};
  }
  return {duration,name,sample};
}
