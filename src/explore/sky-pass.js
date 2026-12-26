import {exact as isRiftLake} from '../celestial-observers/dys-lava/model.js';
import {exact as isCarinaWedge} from '../celestial-observers/car-ice-moon/model.js';
import { exact as isOlympusTerraces } from '../celestial-observers/imp-gas-moon/model.js';
import { Vector3, Quaternion, Euler, MathUtils } from 'three';

const vec = (x,y,z) => new Vector3(x,y,z);
const families = {
  ring: ['星环破晓', '外环冰屑 主环间隙 风暴云顶'],
  polar: ['磁极长夜', '外环微粒 环面横渡 极光之幕'],
  terraces: ['岩冰折湾', '迎光阶肩 折湾转角 旧坑原'],
  'wedge-terrain': ['楔带辨形', '楔带外肩 展宽断口 收尖旧纹'],
  ice: ['冰泉之森', '冰原南缘 羽流前锋 冰晶喷口'],
  'rift-lake': ['双湾碎岸', '崖肩上空 暗壳侧缘 双湾交界'],
  lava: ['熔火之雨', '炽热地平线 火山羽冠 熔岩喷口'],
  desert: ['沙海潮汐', '沙海上空 尘墙前锋 风蚀高地'],
  ocean: ['极光之海', '暮色云海 晨昏交界 磁极光帘'],
  cloud: ['风暴之眼', '外层云带 闪电锋面 巨涡核心'],
  debris: ['星尘回落', '岩石外壳 抛射物前沿 撞击盆地'],
  star: ['日珥长桥', '炽热星缘 磁环拱顶 日冕足点'],
  comet: ['双尾追逐', '蓝色离子尾 尘埃扇面 彗核前沿'],
  pulse: ['脉冲回声', '磁层前缘 极区束流 星风环带'],
  lens: ['引力弧光', '吸积盘外缘 透镜弧顶 赤道光环'],
  pair: ['双星潮桥', '红巨星外沿 星风迎面 吸积桥上空'],
  dyson: ['采光之弧', '集能器远端 北弧上空 内环切线'],
};
export function skyFamily(s) {
  if (!s) return null;
  if (isRiftLake('dyson-horizon',s)) return 'rift-lake';
  if (isOlympusTerraces('imperial-core',s)) return 'terraces';
  if (isCarinaWedge('carina-pillars',s)) return 'wedge-terrain';
  if (s.id === 'bh-core') return 'lens';
  if (s.isDysonAnchor) return 'dyson';
  if (s.isPulsar) return 'pulse';
  if (s.id === 'bin-stars') return 'pair';
  if (s.isStarAnchor) return 'star';
  if (s.isComet) return 'comet';
  if (s.planetType === 'desert') return 'desert';
  if (s.ring) return s.planetType === 'iceGiant' ? 'polar' : 'ring';
  switch (s.planetType) {
    case 'ocean': case 'eyeball': case 'ecumenopolis': return 'ocean';
    case 'gas': case 'iceGiant': case 'toxic': return 'cloud';
    case 'moon': case 'obsidian': return 'debris';
    case 'lava': case 'ice': return s.planetType;
    default: return null;
  }
}
export function skyLabel(spec) { return families[skyFamily(spec)]?.[0]; }
export function skyStops(spec) { return families[skyFamily(spec)]?.[1].split(' ') ?? []; }

// The same frame drives the actual encounter geometry, the projected cue and
// the moving approach points. Coordinates are multiples of the body's radius.
export function skyFrame(item, star) {
  const {mesh,spec} = item;
  const q = new Quaternion();
  const kind = skyFamily(spec);
  if (['star','lens','dyson','pair','pulse'].includes(kind)) return q;
  if (spec.ring) {
    const tilt = spec.ringTilt ?? [Math.PI*.42,.18,0];
    q.setFromEuler(new Euler(...tilt)).multiply(new Quaternion().setFromAxisAngle(vec(1,0,0), Math.PI/2));
    // Keep the northern pole above the horizon even for reversed ring normals.
    if (vec(0,1,0).applyQuaternion(q).y < 0) q.multiply(new Quaternion().setFromAxisAngle(vec(1,0,0),Math.PI));
  }
  const localSun = vec(...(spec.planetStarPos ?? star)).sub(mesh.position).applyQuaternion(q.clone().invert());
  const offset = kind === 'comet' ? -Math.PI/2 : (kind === 'ocean' ? 1.08 : .62);
  return q.multiply(new Quaternion().setFromAxisAngle(vec(0,1,0),Math.atan2(localSun.x,localSun.z)+offset));
}

// The entry vector intersects the first sample so hand flying starts with
// a straight thrust. Later legs curve across the limb rather than the core.
function tracks(kind) {
  switch (kind) {
    case 'ring': return [[-.56,.99,3.43],[-.34,.53,2.38],[.03,.015,1.96],[.41,.32,1.15]];
    case 'polar': return [[-.74,.84,3.55],[-.38,.41,2.4],[.03,.018,1.86],[.5,.95,.74]];
    case 'wedge-terrain': return [[-1.48,.58,3.31],[-.94,.34,2.24],[-.48,.35,1.71],[.31,.58,1.24]];
    case 'terraces': return [[-1.62,.8,3.21],[-1.05,.55,2.23],[-.54,.36,1.66],[.28,.23,1.38]];
    case 'ice': return [[-.75,-.49,3.22],[-.6,-.74,2.1],[-.26,-1.34,.9],[.24,-1.3,.29]];
    case 'rift-lake': return [[-1.47,.62,3.43],[-.93,.38,2.4],[-.34,.19,1.89],[.28,.09,1.44]];
    case 'lava': case 'debris': case 'desert':
      return [[-.66,.34,3.46],[-.19,.32,2.19],[.59,.48,1.29],[1.03,.44,.76]];
    case 'star': return [[-.36,.57,3.65],[-.04,.34,2.51],[.84,.68,1.36],[1.12,.41,.72]];
    case 'ocean': return [[-.69,.75,3.25],[-.45,.65,2.16],[.08,.71,1.39],[.46,.99,.66]];
    case 'comet': return [[-2,.58,3.91],[-1.58,.32,2.34],[-1.25,.05,.81],[-.71,.31,.58]];
    case 'pulse': return [[-1.05,.22,3.59],[-.73,.33,2.21],[.08,.84,1.36],[.65,.34,.99]];
    case 'lens': case 'pair': case 'dyson':
      return [[-1.1,.61,4.05],[-.75,.52,3.14],[.12,.96,2.42],[1.33,.42,1.9]];
    default: return [[-.71,.62,3.3],[-.44,.46,2.26],[.04,.16,1.51],[.35,.23,1.17]];
  }
}

export function createPass(item, star, visited = 0) {
  const kind = skyFamily(item.spec);
  if (!kind) return null;
  const [title, labels] = families[kind];
  const radius = item.mesh.userData.skyRadius ?? item.spec.radius;
  const frame = skyFrame(item,star);
  const points = tracks(kind).map(p => vec(...p).multiplyScalar(radius).applyQuaternion(frame));
  const center = item.mesh.position;
  const names = labels.split(' ');
  const at = i => points[i+1].clone().add(center);
  const startedAt = points[0].clone().add(center);
  const aim = at(0).sub(startedAt).normalize();
  const tolerance = radius*.17;
  const pass = {
    id:item.spec.id, item, kind, radius, title, names, frame, at, startedAt, aim,
    mask:visited & 7, seen:0, index:0, assist:false, burst:0, done:false,
    // Move along the outside of a sphere even if the player has flown around
    // to its back. Angular motion is limited by the tangential speed.
    guide(position, dt) {
      const here = position.clone().sub(center);
      const dest = points[pass.index+1];
      const distance = here.distanceTo(dest);
      const step = Math.min(1, radius*.35*dt/Math.max(.0001,distance));
      const size = MathUtils.lerp(here.length(), dest.length(), step);
      const arc = new Quaternion().setFromUnitVectors(here.normalize(),dest.clone().normalize());
      const rotation = new Quaternion().slerp(arc,step);
      return here.applyQuaternion(rotation).multiplyScalar(size).add(center);
    },
    sample(position, dt) {
      pass.burst = Math.max(0,pass.burst-dt);
      if (pass.done || position.distanceTo(at(pass.index)) > tolerance) return false;
      pass.mask |= 1 << pass.index;
      pass.seen |= 1 << pass.index;
      pass.burst = 2.7;
      if (pass.index < 2) pass.index++;
      else { pass.done = true; pass.assist = false; }
      return true;
    },
    status(position) {
      return { id:pass.id, title, names, index:pass.index, assist:pass.assist, mask:pass.mask, seen:pass.seen,
        done:pass.done, distance:Math.round(10*position.distanceTo(at(pass.index))), burst:pass.burst > 0 };
    },
  };
  return pass;
}
