import { Vector3 } from 'three';
import { companionLabel } from './data/companion-label.js';
import { COSMIC_WONDERS_CATALOG } from './data/cosmic-wonders-catalog.js';
import { WORLDS } from './wild-flight.js';
import { REMNANT } from './remnant-flight.js';

// One signature per physical destination, even when two stories share it.
// Surface palette, local phenomenon and encounter geometry vary independently.
const signatures = {
  'sol-star': ['太阳','日珥长桥','star','arches','ff6524','fff4a4','日冕喷发','光球上空 日珥拱顶 磁环足点'],
  mercury: ['水星','钠尾曙光','rock','sodium','5a453a','d5bb9c','钠尾增亮','向阳面 坑缘高地 钠尾起点'],
  venus: ['金星','硫云漩涡','storm','veil','a55122','fff2aa','云顶闪电','云顶风带 极区双涡 黄昏云墙'],
  earth: ['地球','蓝色弧光','ocean','station','084a99','60c889','观测阵列','云海上空 晨昏轨道 双弧阵列'],
  mars: ['火星','赤色峡谷','rock','dust','852e19','ffab68','沙尘锋面','赤道峡谷 奥林匹斯 火星尘带'],
  jupiter: ['木星','风暴之眼','storm','lightning','73331a','ffe1b1','雷暴爆发','大红斑 高空急流 雷暴云团'],
  europa: ['木卫二','裂冰之泉','ice','geyser','5c7489','e3f5ee','冰泉喷发','裂谷上空 冰脊边缘 水汽羽流'],
  saturn: ['土星','卡西尼之隙','storm','rings','ac7953','ffedbd','环粒闪耀','内环冰屑 卡西尼缝 外环薄纱'],
  neptune: ['海王星','深蓝风眼','storm','lightning','0c238d','528fff','风眼闪电','大暗斑 甲烷云带 风暴边缘'],
  'proxima-b': ['比邻星 b','永恒晨线','ocean','twilight','063c63','bc964e','红矮星耀斑','暖海上空 永夜界线 向阳面'],
  'trappist-1e': ['TRAPPIST-1e','七星共振','ocean','moons','103349','87b89b','群星掩映','外轨前哨 内轨行星 共振视线'],
  'sirius-b-dwarf': ['天狼星 B','白矮余光','star','dwarf','6f91ff','f1fbff','伴星凌光','致密星冕 伴星方向 白热星缘'],
  'vega-c': ['织女星','碎屑盘','star','debris','5ba0ff','eeffff','碎屑流','内盘尘埃 碎屑间隙 外缘冰尘'],
  'carina-b': ['船底座内星','熔岩裂谷','lava','eruption','300e17','ff6518','岩浆喷发','熔岩海 裂谷交汇 火山喷流'],
  'gargantua-star': ['卡冈图雅','光子之环','black-hole','lens','de732b','ffe5ac','光弧增亮','透镜前沿 上方光弧 吸积盘缘'],
  'gargantua-miller': ['米勒星','潮汐冰洋','ocean','tide','193754','79d4ff','潮汐波峰','冰洋上空 白浪前锋 潮汐脊线'],
  'vela-pulsar-star': ['船帆座脉冲星','磁极灯塔','pulsar','beams','288cff','b4eaff','脉冲扫掠','磁层前沿 北极光束 星风环带'],
  'dyson-horizon-star': ['戴森阵列','逐日双弧','dyson-array','collector','ffc069','ffe9bb','阵列聚光','向阳港口 外环弧顶 集能阵列'],
  'dyson-ice-outpost': ['寒冰中继星','晶体中继','ice','station','314686','9ffbf3','中继闪光','结晶外壳 背光冰脊 中继双弧'],
  enceladus: ['土卫二','虎纹冰泉','ice','geyser','48718e','dcfbff','南极喷泉','南极高空 虎纹裂隙 冰晶喷流'],
  io: ['木卫一','硫火喷泉','lava','eruption','9b4210','ffd568','火山喷发','硫磺平原 熔岩边界 火山羽流'],
  titan: ['土卫六','橙雾之海','ocean','veil','42251c','d4923b','雾层散开','甲烷海 雾层顶端 湖岸云团'],
  uranus: ['天王星','竖立的星环','storm','vertical','2e919f','c9fff9','环粒闪耀','冰巨星上空 竖环北缘 暗环平面'],
  'crab-anvil': ['铁砧星','重元素熔炉','lava','eruption','361038','ff3478','熔炉迸发','余烬云 结晶地壳 熔融喷流'],
  'sanctum-mirror': ['水镜圣殿','群星倒影','ocean','station','082b75','b4ebff','圣殿回声','水镜上空 暗面边缘 双弧倒影'],
};
const v=(x,y,z)=>new Vector3(x,y,z);
const established = new Map([
  ['crab-nebula-star',REMNANT], ['elysian-sanctum-star',WORLDS.find(w=>w.id==='stargate')],
  ['cygnus-binary-star',WORLDS.find(w=>w.id==='binary')], ['trappist-1f',WORLDS.find(w=>w.id==='aurora')],
]);
const vent = new Set(['geyser','eruption']);
const compact = { 'black-hole':17, pulsar:7, 'dyson-array':20 };
function buildSite(targetId,signature) {
  const w=COSMIC_WONDERS_CATALOG.find(a=>a.targetId===targetId);
  const [name,title,surface,effect,low,high,moment,names]=signature;
  const center=v(10,-8,-122);
  const radius=compact[surface] ?? (effect==='dwarf'?21:effect==='debris'?29:effect==='rings'?41:46);
  const primary={center,radius};
  const points=[v(0,0,-52),v(-33,14,-81),v(38,19,-75)];
  if (vent.has(effect)) points[2]=v(31,29,-75);
  if (effect==='arches') points[1]=v(-30,34,-88);
  if (effect==='vertical') points[1]=v(18,55,-98);
  if (effect==='rings'||effect==='debris') points.splice(0,3,v(0,-5,-44),v(-47,6,-77),v(54,2,-53));
  if (effect==='beams') points[1]=v(-6,36,-105);
  if (effect==='station') points[2]=v(51,13,-85);
  const zones=names.split(' ').map((label,i)=>({name:label,at:points[i],radius:10,
    note:[w.subtitle,'已记录'+name+'的侧向视野。',moment+'观测点已定位。'][i]}));
  const feature = w.id === 'vega-debris-disk' ? 'Debris disk' : null;
  const en = feature ?? companionLabel(w.systemId, targetId)?.en
    ?? (surface==='black-hole'?'Black hole':w.isStar?'Star':w.isMoon?'Moon':'Planet');
  return {id:'fly-'+targetId,free:true,atlas:true,wonder:w.id,targetId,systemId:w.systemId,
    name,title,en,tint:'#'+high,detail:w.scienceNote,
    moment,zones,bodies:[primary],surface,effect,low,high};
}
export const FLYBYS=Object.entries(signatures).map(([id,signature])=>buildSite(id,signature));
const destinations=new Map([...established,...FLYBYS.map(s=>[s.targetId,s])]);
export const FLIGHT_SITES = [...WORLDS,...FLYBYS];
export function flybyFor(systemId,targetId) {
  const w=COSMIC_WONDERS_CATALOG.find(a=>a.systemId===systemId &&
    (targetId ? a.targetId===targetId : a.isStar));
  return w && destinations.get(w.targetId);
}
export function routeEntry(hash) {
  return FLIGHT_SITES.find(s=>'#'+s.id===hash);
}
