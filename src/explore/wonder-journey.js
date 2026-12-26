import { CatmullRomCurve3, Euler, MathUtils, Vector3 } from 'three';
import { sampleWonderDive } from './cinematic-dives.js';
import { faceLandmark } from '../scene/helm-turn.js';

// Positions are local to the live wonder. Planet knots use longitude from
// the substellar meridian, latitude, then distance in planetary radii.
const routes = {
  'carina-pillars': {
    id:'car-gas', name:'铜环潮汐', duration:48, bank:.33,
    beats:['向冰月一侧下潜','掠过铜色环脊','穿越环隙','云带升起','背光回望'],
    planet:[[-1.1,.42,5.5],[-.9,.31,3.2],[-.55,.13,2.24],[-.1,.09,1.62],
      [.48,-.05,1.22],[1.17,-.18,1.19],[1.89,-.32,1.4],[2.53,-.26,2.21],[3,-.14,3.3],[3.55,.1,4.1]],
  },
  'arrakis-dune': {
    id:'arr-desert',name:'赤沙裂谷',duration:43,bank:-.4,
    beats:['进入赤岩卫星内侧','沙海晨线','环下横滚','极冠弧光','峡谷星全景'],
    planet:[[1.94,-.49,6],[1.54,-.32,3.4],[1.15,-.17,2.03],[.74,-.1,1.38],
      [.1,.05,1.26],[-.63,.24,1.32],[-1.31,.71,1.47],[-2,.99,2.2],[-2.85,.77,3.25],[-3.45,.41,4.5]],
  },
  'trappist-seven': {
    id:'tr1-e',name:'红日临界',duration:42,bank:.28,
    beats:['暮面入轨','踏入红日晨昏线','沿昼半球下潜','越过南纬','回望红矮星'],
    planet:[[-2.34,.22,5.65],[-2.04,.35,3.25],[-1.6,.45,1.84],[-1.04,.38,1.38],
      [-.52,.08,1.31],[.1,-.4,1.27],[1,-.74,1.49],[1.85,-.5,1.95],[2.67,-.12,3.18],[3.26,.3,4.63]],
  },
  'kepler-oceanica': {
    id:'kep-22b',name:'沧溟弧光',duration:49,bank:-.32,
    beats:['越过明亮云冠','掠海 · 艺术推演','沿海天线转向','绕过极区','沧溟落日'],
    planet:[[1.1,.93,5],[.69,.65,2.92],[.26,.31,1.73],[-.24,.06,1.19],
      [-.85,.02,1.17],[-1.43,.35,1.23],[-2.14,.94,1.48],[-3.4,1.1,2.23],[-4.27,.67,3.06],[-4.9,.27,4.5]],
  },
  'gargantua-bh': {
    id:'bh-core',name:'引力弯弓',duration:51,bank:.41,
    beats:['沿弯曲光弧入轨','俯冲至吸积盘','贴着盘缘加速','下穿尘流','引力回旋'],
    path:[[-680,416,685],[-576,237,323],[-445,68,125],[-370,29,-57],[-257,21,-207],
      [-46,17,-325],[181,-21,-318],[410,-101,-143],[494,-206,147],[395,-257,531],[68,-188,790]],
  },
  'dyson-horizon': {
    id:'dys-ring',name:'穿针引光',duration:45,bank:.37,
    beats:['锁定集光阵列','从外壳切入','飞越双层桁架','贴着光帆爬升','阵列远景'],
  },
  'cygnus-binary': {
    id:'bin-stars',name:'双星潮桥',duration:50,bank:-.31,
    beats:['从红巨星向阳侧进入','绕过红色光球','从物质桥上方掠过','切向蓝星盘面','回望双星'],
    path:[[-629,112,349],[-382,54,190],[-226,72,106],[-115,93,83],[-36,111,24],
      [47,105,-46],[168,54,-93],[285,10,-18],[310,12,159],[191,89,367],[-97,198,553]],
  },
  'ancient-gate': {
    id:'ori-gate',name:'白玉门回旋',duration:52,bank:.44,
    beats:['对准门轴','贴近内环','穿过门心','从背面绕行','二次进门'],
    path:[[-129,48,246],[-75,14,139],[-38,4,66],[-19,3,25],[-3,1,0],
      [21,-7,-41],[70,-14,-57],[91,7,-7],[65,34,56],[18,21,78],[-4,3,47],[2,-1,9],[9,-3,-51]],
  },
  'vela-pulsar': {
    id:'vela-ns',name:'灯塔螺旋',duration:47,bank:-.39,
    beats:['从南极喷流接近','螺旋上行','蓝白脉冲扫过','北极喷流','回落赤道'],
    path:[[-306,-346,385],[-151,-242,80],[-129,-125,-67],[-17,-81,-122],[97,-39,-56],
      [100,25,48],[-8,93,139],[-131,159,53],[-105,238,-113],[53,321,-273],[322,265,-347]],
  },
  'betelgeuse-supergiant': {
    id:'bet-star',name:'赤焰天际',duration:52,bank:.27,
    beats:['炽红天幕','靠近光球边缘','巨型对流斑','绕过高纬羽流','红超巨星全景'],
    path:[[-1070,352,712],[-810,81,416],[-642,-94,229],[-511,-196,162],[-367,-278,-84],
      [-118,-292,-335],[190,-149,-430],[428,113,-353],[548,320,-127],[569,464,256],[319,457,795]],
  },
};
export const journeySubject = systemId => routes[systemId]?.id;

const Y = new Vector3(0,1,0);
const smooth = MathUtils.smoothstep;
const pulse = (u,a,b,c,d) => smooth(u,a,b)*(1-smooth(u,c,d));

export function createWonderJourney(ctx) {
  const route = routes[ctx.systemId];
  const body = route && ctx.wonders.find(w => w.id === route.id);
  if (!body) return null;
  const center = body.mesh?.position ?? new Vector3(...body.pos);
  const path = route.path ?? route.planet;
  const curve = path && new CatmullRomCurve3(path.map(p => new Vector3(...p)));
  const pole = body.ringTilt
    ? new Vector3(0,0,1).applyEuler(new Euler(...body.ringTilt)) : Y;
  const star = new Vector3(...ctx.starPos);
  const gate = route.id === 'ori-gate';
  const axis = gate ? new Euler(.16,.34,.08) : new Euler(.32,.15,-.42);
  function local(t) {
    const v = curve.getPoint(t);
    if (gate || route.id === 'vela-ns') return v.applyEuler(axis);
    if (!route.planet) return v;
    const sun = star.clone().sub(center).projectOnPlane(pole).normalize();
    const side = pole.clone().cross(sun);
    return sun.multiplyScalar(Math.cos(v.x)*Math.cos(v.y))
      .addScaledVector(side, Math.sin(v.x)*Math.cos(v.y))
      .addScaledVector(pole,Math.sin(v.y)).multiplyScalar(body.radius*v.z);
  }
  return {
    ...route,
    sample(time,aspect,dysonYaw) {
      // Leave room after the second crossing to turn back towards the gate.
      const tick = Math.min(1,gate ? time*1.125 : time);
      const brake = Math.max(0,(tick-.79)/.21);
      const u = Math.min(1,tick+.21*brake*brake*(1-brake));
      // Reuse the tested gap clearance and the live precession of the four
      // moving collectors. The other routes are independent local splines.
      const weave = !curve && sampleWonderDive(ctx.systemId,'dyson-weave',u,{...ctx,aspect,dysonYaw});
      const pos = weave ? weave.shipWorld.clone().sub(center) : local(u);
      const fwd = weave ? weave.fwdWorld.clone() :
        local(Math.min(1,u+.001)).sub(local(Math.max(0,u-.001))).normalize();
      const ship = pos.clone().add(center);
      const turn = MathUtils.smootherstep(time,gate ? .854 : .758,1);
      faceLandmark(fwd,pos,turn,gate ? 0 : .095*Math.sign(route.bank));
      const detail = pulse(u,.06,.235,.29,.405);
      const fly = pulse(u,.29,.4,.55,.69);
      const reverse = pulse(u,.53,.695,.74,.88);
      const wide = pulse(u,.7,.856,.88,1);
      const settle = smooth(u,.87,1);
      const entry = 1-smooth(u,0,.23);
      const radial = pos.clone().normalize();
      if (route.id === 'bin-stars') {
        // Pick up the blue star as it comes over the bridge. A shot aimed
        // at the barycentre here would have to flip over the camera pole.
        radial.copy(pos).sub(new Vector3(142,-16,48).multiplyScalar(pulse(u,.28,.42,.59,.77))).normalize();
      }
      if (gate) {
        // Keep looking through the aperture during both crossings, including
        // exactly at the portal centre where the radial has no direction.
        radial.set(0,0,1).applyEuler(axis);
        if (u>.41 && u<.79) radial.lerp(pos.clone().normalize(),pulse(u,.41,.51,.66,.79)).normalize();
      }
      const bank = route.bank * (Math.sin(2*Math.PI*u)*.72 + Math.sin(5*Math.PI*u)*.53
        + .55*Math.sin(turn*Math.PI));
      const back = fwd.clone().negate();
      const right = fwd.clone().cross(Y).normalize();
      const up = right.clone().cross(fwd);
      const distance = (15.2 + 8*entry + 6*detail - 4.6*fly + 4*reverse + 12*wide + 1.3*settle)
        * MathUtils.clamp(.91/aspect,1,1.84);
      const shoulder = gate ? .11 : .44;
      const side = Math.sign(route.bank)*(.24*detail - .075*fly + .21*wide);
      const central = !gate && !route.planet && route.id !== 'dys-ring';
      const aimWeight = shoulder + .24*entry + .26*detail + .58*reverse + .34*wide + (central ? .19 : -.24)*fly;
      back.lerp(radial,Math.min(1,aimWeight)*(1-settle))
        .addScaledVector(right,side).addScaledVector(up,.16-.13*reverse+.09*fly).normalize();
      const eye = ship.clone().addScaledVector(back,distance);
      const camUp = Y.clone().applyAxisAngle(back,-bank*.57);
      const screenRight = camUp.clone().cross(back).normalize();
      const screenUp = back.clone().cross(screenRight);
      const fov = 55 - 21*detail + 14*fly - 9*reverse + 10*wide + 3*settle;
      const framing = distance*Math.tan(fov*Math.PI/360);
      const look = ship.clone().addScaledVector(screenUp,framing*(.19+.1*fly-.085*reverse))
        .addScaledVector(screenRight,framing*Math.min(1,aspect)*Math.sign(route.bank)*(.21*detail-.26*reverse));
      return {shipWorld:ship, fwdWorld:fwd, camWorld:eye, lookWorld:look, camUpWorld:camUp,
        fov,bank,thrustBoost:(.32+.22*entry+.64*fly+.39*wide)*(1-turn*.8),
        subtitle:turn>.72 ? '回望 · 自由接近' : route.beats[u<.16?0:u<.34?1:u<.55?2:u<.77?3:4]};
    },
  };
}
