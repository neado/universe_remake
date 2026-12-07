import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  createSciFiFacadeAtlas,
  createOrbitalSpaceEnv,
  createFresnelGlazingMaterial,
  populateOrbitalPortCity,
} from './orbital-port-city.js';
import { StarshipInteriorBridge } from './starship-interior-bridge.js';
import { FlightController } from './flight-controller.js';
import {
  DIVE_MODES,
  getSystemDefaultDive,
  listSystemDiveModes,
  sampleWonderDive,
  getBodyShowcaseMeta,
  sampleBodyShowcase,
} from './cinematic-dives.js';
import { WarpCosmosField } from './warp-cosmos.js';
import {
  attachExploreCelestialPhenomena,
  applyMathematicalMoonRelief,
  enhanceOutpostElysanthemCrown,
  getCelestialPhenomenonTag,
} from './celestial-phenomena.js';
import { RESONANCE_BEACON_SPECS, buildHomeportResonanceBeacons, ExploreArchiveStore } from './resonance-beacons.js';
import { ORBITAL_STATES, STATE_LABELS, OrbitalMechanicsController } from './orbital-mechanics.js';
import { SpacetimeGridVisual } from './spacetime-grid.js';
import {
  createDynamicCloudShell,
  createAtmosphereLimbShell,
  createPolarAuroraShell,
  PLANET_DYNAMIC_CLOUD_SHADOW_GLSL,
  getAnimatedPlanetUniformsPatch,
} from './planetary-atmosphere.js';
import { createHarmonicInnerWallMaterial } from './ring-biosphere-layout.js';

let _sharedGltfLoader = null;
function getSharedGLTFLoader() {
  if (_sharedGltfLoader) return _sharedGltfLoader;
  const manager = new THREE.LoadingManager();
  const inlineDraco = typeof window !== 'undefined' ? window.__ATLAS_DRACO_DECODER__ : null;
  if (inlineDraco) {
    manager.setURLModifier((url) => {
      if (url.endsWith('draco_wasm_wrapper.js')) return inlineDraco.wrapperUrl;
      if (url.endsWith('draco_decoder.wasm')) return inlineDraco.wasmUrl;
      return url;
    });
  }
  const dracoLoader = new DRACOLoader(manager);
  dracoLoader.setDecoderPath(inlineDraco ? 'draco-inline/' : './node_modules/three/examples/jsm/libs/draco/gltf/');
  const gltfLoader = new GLTFLoader(manager);
  gltfLoader.setDRACOLoader(dracoLoader);
  _sharedGltfLoader = gltfLoader;
  return _sharedGltfLoader;
}

export const STAR_SYSTEMS = [
  {
    id: 'imperial-core',
    name: '帝国核心 · Coruscant Sector',
    spectral: 'G2V 暖白恒星 · 轨道殖民城市与多行星核心星系',
    distanceLy: '0.0 LY',
    starPos: [-980, 140, -1080],
    starRadius: 192,
    keyLightPos: [-960, 180, -820],
    starColor: 0xfff2dc,
    coronaColor: 0xd9822b,
    opticalStar: true,
    summary: '暖白主星统领广域核心星系：近轨灼热熔岩星、宜居带新科洛桑都市星与五悬臂神堡、宽阔主小行星带、远轨带环气态巨星与蔚蓝冰巨星按拟真比例错落公转。',
    wonders: [
      { id: 'imp-star', name: '帝国主序恒星', kind: 'G2V 暖白主序星', pos: [-980, 140, -1080], radius: 192, color: 0xfff2dc, isStarAnchor: true, desc: '为帝国核心星系提供稳定光热的 G2V 主序恒星。' },
      { id: 'imp-ecum', name: '新科洛桑都市星', kind: '轨道都市行星', planetType: 'ecumenopolis', pos: [365.3, -142.0, -461.6], radius: 420, systemScale: 0.038, planetStarPos: [-980, 140, -1080], color: 0x1e3a5f, hasOrbitalRing: false, desc: '严格按真实太阳光切割的温柔晨昏线，暗面铺满紧随晨昏线展开的 Voronoi 蛛网城市主干道与星点枢纽。', encounter: { title: '帝国轨道空管频道', prompt: '轨道殖民城市主控塔向探索旗舰发送深空出港许可，是否同步全港航道交通遥测？', choices: ['接入殖民港交通遥测 (+150 数据)', '维持静默出港观察'] } },
      { id: 'imp-station', name: '阿特拉斯神堡星港', kind: '五悬臂神堡轨道都市与自转离心环', pos: [-12, 5, -152], radius: 62, color: 0xeef3f9, isStation: true, warmStation: true, showHoloGates: false, desc: '中央碧蓝水景环托起高耸白金双峰议会主塔，向外舒展五条摩天楼灯海城市悬臂并环绕 360° 封闭自转离心重力居住环。' },
      { id: 'imp-elysanthem', name: 'Elysanthem · 准晶环城圣殿', kind: '三叶测地线数学环城与黄金分割星核', pos: [-245, 28, -95], radius: 64, color: 0xfde68a, isElysanthem: true, showHoloGates: false, desc: '由三条零穿模交替互锁的三叶测地线环带与中央 L1–L4 黄金分割 φ≈1.618 多层开放式准晶发光星核构筑的数学环城奇观。', encounter: { title: 'Elysanthem 准晶共振信标', prompt: '测地线环带探测到中心四层星形多面体核心正以 φ 黄金比率谐波脉动，是否同步采集准晶光谱与拓扑曲率数据？', choices: ['采集准晶光谱谐波 (+220 数据)', '校准环带测地线航向'] } },
      { id: 'imp-inner-lava', name: '赫菲斯托斯内星', kind: '近轨熔岩岩石行星', planetType: 'lava', planetVariant: 0, pos: [-1490, 118, -740], radius: 11.5, color: 0xea580c, desc: '紧邻主星内轨的高温熔岩世界，表面裂谷喷涌橘红岩浆。' },
      { id: 'imp-desert', name: '赤沙边防行星', kind: '荒漠大峡谷行星', planetType: 'desert', pos: [-1840, 82, -1620], radius: 14.0, color: 0xc96b38, desc: '帝国中轨干燥沙海行星，遍布风蚀峡谷与采矿基地。' },
      { id: 'imp-moon', name: '苍白要塞卫星', kind: '环形山灰岩伴生卫星', planetType: 'moon', parentId: 'imp-desert', pos: [-1792, 92, -1586], radius: 3.1, color: 0x9aa3b2, desc: '布满古老撞击环形山与放射状溅射纹的帝国高轨天然卫星。' },
      { id: 'imp-belt', name: '核心外缘小行星带', kind: '3D 硅酸盐小行星环带', isAsteroidBelt: true, pos: [-980, 132, -1080], innerR: 1520, outerR: 1880, count: 440, tilt: [0.06, 0.04, -0.05], color: 0x7a7670, desc: '环绕核心星系中远轨的宽阔小行星采矿带。' },
      { id: 'imp-gas', name: '奥林匹斯带环巨星', kind: '多涡旋带环气态巨星', planetType: 'gas', ring: true, pos: [-2940, 96, -120], radius: 32.0, color: 0x4b638f, ringTilt: [-Math.PI * 0.41, 0.14, 0.28, 'ZXY'], ringShadowStrength: 0.25, desc: '镇守核心星系西侧外轨的庞大带环气态巨行星。' },
      { id: 'imp-gas-moon', name: '奥林匹斯冰霜卫星', kind: '裂纹冰壳伴生卫星', planetType: 'ice', parentId: 'imp-gas', pos: [-2842, 108, -44], radius: 4.2, color: 0x93c5fd, desc: '在奥林匹斯带环巨星光环外侧稳定公转的冰壳卫星。' },
      { id: 'imp-icegiant', name: '外缘蔚蓝冰巨星', kind: '带环海王星式冰巨星', planetType: 'iceGiant', ring: true, pos: [1120, 185, -3420], radius: 28.5, color: 0x38bdf8, ringTilt: [-Math.PI * 0.36, 0.25, 0.18, 'ZXY'], ringShadowStrength: 0.26, desc: '位于帝国核心外圈轨道的深蓝冰巨星，表面高速甲烷急流清晰可辨。' },
      { id: 'imp-comet', name: '帝国巡礼长尾彗星', kind: '双尾活跃周期彗星', isComet: true, pos: [-2420, 320, -1480], radius: 5.5, tailLen: 185, color: 0x7dd3fc, desc: '周期掠过核心星系上空的明亮冰蓝双尾彗星。' },
    ],
  },
  {
    id: 'carina-pillars',
    name: '船底座星域 · Carina Giant',
    spectral: 'B2IV 蓝白亚巨星 · 多环气态巨星与丰富行星系',
    distanceLy: '118.4 LY',
    starPos: [0, 16, -260],
    starRadius: 196,
    keyLightPos: [0, 48, -180],
    starColor: 0xfff0d6,
    coronaColor: 0xd9822b,
    hasDustLane: true,
    summary: '炽亮 B2IV 主星统领广域行星系与宽阔主小行星带：气态巨星携环外双卫星巡行外轨，近轨熔岩、荒漠行星、毒气外星与掠空双尾彗星层层展开。',
    wonders: [
      { id: 'car-star', name: '船底座主星', kind: 'B2IV 炽白亚巨星', pos: [0, 16, -260], radius: 196, color: 0xfff0d6, isStarAnchor: true, desc: '光度惊人的船底座星域中心恒星，驱动庞大行星系统。' },
      { id: 'car-lava', name: '炽核焦岩内星', kind: '近轨构造熔岩行星', planetType: 'lava', planetVariant: 1, pos: [-540, 8, 120], radius: 12.0, color: 0xea580c, desc: '距主星最近的高温裂壳行星，昼面遍布炽热岩浆河。' },
      { id: 'car-desert-far', name: '赤铁荒漠行星', kind: '荒漠大峡谷行星', planetType: 'desert', pos: [880, -14, 240], radius: 14.5, color: 0xc2592c, desc: '赭红沙海与深切构造峡谷交错的干燥荒漠世界。' },
      { id: 'car-belt', name: '船底座主小行星带', kind: '3D 碎岩小行星环带', isAsteroidBelt: true, pos: [0, 14, -260], innerR: 1380, outerR: 1740, count: 460, tilt: [0.05, -0.04, 0.04], color: 0x7a756c, desc: '横亘内外行星带之间的宽阔 3D 碎岩小行星带。' },
      { id: 'car-gas', name: '船底座带环气态巨星', kind: '多涡旋带环气态巨星', planetType: 'gas', pos: [1760, 22, -1580], radius: 34.0, color: 0x3b4d7a, ring: true, ringTilt: [-Math.PI * 0.435, 0.04, 0.42, 'ZXY'], ringShadowStrength: 0.22, desc: '广域纬向云带与大型反气旋风暴交织，外环呈现宽窄不一的丝绸纹理并被球体本影利落切断。', encounter: { title: '卡西尼环缝本影扫描', prompt: '在光环暗影区内侧检测到高纯度冰晶折射波，是否深入扫描环缝密度？', choices: ['发射 1px 高频扫描波束', '维持长焦观测姿态'] } },
      { id: 'car-ice-moon', name: '冰裂纹伴生卫星', kind: '潮汐冻结水冰卫星', planetType: 'ice', parentId: 'car-gas', pos: [1666, 8, -1502], radius: 4.8, color: 0x9bbbd4, desc: '环绕带环气态巨星光环外侧公转的冰裂卫星，表面布满蓝色张裂冰沟。', encounter: { title: '冰壳应力脉冲测绘', prompt: '冰卫星背光侧存在微弱羽流喷发，是否同步测绘次表层雷达剖面？', choices: ['扫描断裂冰原', '继续巡航观测'] } },
      { id: 'car-rock-moon', name: '卡西尼灰岩外卫星', kind: '环形山灰岩卫星', planetType: 'moon', parentId: 'car-gas', pos: [1882, 34, -1668], radius: 3.8, color: 0x9aa4b2, desc: '在气态巨星光环外缘稳定公转的粗糙陨坑外卫星。' },
      { id: 'car-outpost', name: '环带科研前哨站', kind: '深空射电科研前哨站', pos: [-1120, 48, -1180], radius: 14, color: 0x94a3b8, isStation: true, isOutpost: true, showHoloGates: false, desc: '部署在星域北侧外轨的高增益射电监测站。' },
      { id: 'car-icegiant', name: '湛蓝远轨冰巨星', kind: '带环海王星式冰巨星', planetType: 'iceGiant', ring: true, pos: [-2680, -28, 620], radius: 29.0, color: 0x2563eb, ringTilt: [-Math.PI * 0.38, 0.22, -0.26, 'ZXY'], ringShadowStrength: 0.28, desc: '位于外圈深寒轨道的宝石蓝带环冰巨星。' },
      { id: 'car-toxic', name: '琥珀毒雾外行星', kind: '浓雾毒气行星', planetType: 'toxic', pos: [1180, 32, 2940], radius: 15.5, color: 0xa3a832, desc: '远轨道翻涌着厚重金黄硫磺风暴的温室行星。' },
      { id: 'car-comet', name: '船底座长尾冰彗星', kind: '双尾活跃周期彗星', isComet: true, pos: [-1480, 260, 820], radius: 5.6, tailLen: 190, color: 0x7dd3fc, desc: '受蓝巨星太阳风吹拂出笔直冰蓝离子尾与柔和暖白尘埃尾的深空彗星。' },
    ],
  },
  {
    id: 'gargantua-bh',
    name: '克尔黑洞奇点 · Gargantua',
    spectral: '旋转黑洞 · 多普勒增亮吸积盘与深渊行星系',
    distanceLy: '842.0 LY',
    starPos: [0, 12, -260],
    keyLightPos: [-40, 48, -190],
    starColor: 0xffedd5,
    coronaColor: 0xf97316,
    isBlackHole: true,
    summary: '旋转黑洞视界与炽烈吸积盘主宰辽阔引力深渊，洛希碎岩带、裂壳熔岩星、冰洋时间膨胀星、硫雾外星与外轨观测哨站共同构成极端相对论星系。',
    wonders: [
      { id: 'bh-core', name: '卡冈图雅奇点', kind: '克尔旋转黑洞', pos: [0, 12, -260], radius: 255, color: 0xf97316, isDysonAnchor: true, desc: '事件视界吞噬一切光线，弯曲光子环在吸积盘衬托下极其锐利。', encounter: { title: '事件视界时间膨胀', prompt: '吸积盘内缘传出规律量子回波，是否记录引力透镜光谱？', choices: ['记录引力透镜光谱', '保持安全轨道距离'] } },
      { id: 'bh-belt', name: '洛希碎岩陨石带', kind: '3D 引力潮汐碎岩环带', isAsteroidBelt: true, pos: [0, 10, -260], innerR: 680, outerR: 920, count: 420, tilt: [0.14, 0.08, -0.09], color: 0x6b645c, desc: '在洛希极限边缘公转的数百块不规则暗岩碎块。' },
      { id: 'bh-lava', name: '穆斯塔法裂壳星', kind: '构造破碎玄武岩熔岩星', planetType: 'lava', planetVariant: 0, pos: [1180, -18, 220], radius: 14.5, color: 0xea580c, desc: '黑洞引力潮汐撕裂冷硬黑曜玄武岩地壳，构造板块接缝透出深渊级橘红岩浆火脉。' },
      { id: 'bh-moon', name: '潮汐灰岩卫星', kind: '环形山陨坑卫星', planetType: 'moon', parentId: 'bh-lava', pos: [1126, -24, 256], radius: 3.1, color: 0x8e95a3, desc: '受黑洞与熔岩星双重潮汐拉扯的灰岩陨坑卫星。' },
      { id: 'bh-ice', name: '米勒潮汐冰洋星', kind: '裂纹冰洋行星', planetType: 'ice', planetVariant: 2, pos: [-1460, 28, -1160], radius: 14.0, color: 0x7cb6e8, desc: '处在强时间膨胀轨道上的冰洋世界，表面潮汐冰裂缝纵横交错。' },
      { id: 'bh-toxic-far', name: '硫雾深渊伴星', kind: '浓雾毒气伴生行星', planetType: 'toxic', pos: [-2140, -26, 580], radius: 16.0, color: 0xb4a428, desc: '笼罩在浓厚琥珀硫磺毒雾云带中的极端温室气态外层行星。' },
      { id: 'bh-gas', name: '深渊带环气态巨星', kind: '暗金带环气态巨星', planetType: 'gas', ring: true, pos: [2120, 38, -2140], radius: 32.5, color: 0x5c4d6e, ringTilt: [-Math.PI * 0.42, -0.18, 0.30, 'ZXY'], ringShadowStrength: 0.24, desc: '在黑洞外围稳定公转的大型带环气态巨星。' },
      { id: 'bh-outpost', name: '视界引力波哨站', kind: '相对论科研前哨站', pos: [520, 62, 1340], radius: 14, color: 0x94a3b8, isStation: true, isOutpost: true, showHoloGates: false, desc: '悬浮在安全引力井外缘的引力波干涉监测哨站。' },
      { id: 'bh-outer-belt', name: '暗物质外缘碎石带', kind: '外圈残骸陨石带', isAsteroidBelt: true, pos: [0, 12, -260], innerR: 2560, outerR: 2920, count: 380, tilt: [-0.07, 0.11, 0.05], color: 0x57534e, desc: '黑洞引力捕获的外层远古星体碎屑环带。' },
    ],
  },
  {
    id: 'dyson-horizon',
    name: '卡尔达肖夫 II · 戴森阵列',
    spectral: 'F2V 炽焰恒星 · 巨型戴森采集架构与完整行星系',
    distanceLy: '64.2 LY',
    starPos: [0, 16, -260],
    starRadius: 178,
    keyLightPos: [0, 48, -180],
    starColor: 0xffe4b5,
    coronaColor: 0xd9621a,
    hasDyson: true,
    summary: '巨型四环戴森采集集群包络中心炽焰恒星，向外数千单位依次展开焦土峡谷星、熔岩内星、宽阔采矿小行星带、寒冰结晶星、带环赫利俄斯巨星与能源中继前哨。',
    wonders: [
      { id: 'dys-ring', name: '戴森采集集群', kind: 'II 型文明恒星巨构', pos: [0, 16, -260], radius: 295, color: 0x38bdf8, isDysonAnchor: true, desc: '四道百公里级非重子合金巨环包络中心恒星，源源不断抽取恒星能源。' },
      { id: 'dys-desert', name: '焦土峡谷内行星', kind: '荒漠大峡谷行星', planetType: 'desert', pos: [660, 8, 180], radius: 13.0, color: 0xc86432, desc: '紧邻戴森内轨的高温赭红沙丘行星，纵贯赤道的巨型构造大峡谷深不见底。' },
      { id: 'dys-lava', name: '炽壳熔岩伴星', kind: '构造破碎熔岩行星', planetType: 'lava', planetVariant: 0, pos: [-960, -16, -780], radius: 11.8, color: 0xea580c, desc: '受内轨高热辐射炙烤的火山裂谷岩石行星。' },
      { id: 'dys-belt', name: '戴森采矿碎岩主带', kind: '3D 金属小行星环带', isAsteroidBelt: true, pos: [0, 14, -260], innerR: 1380, outerR: 1740, count: 480, tilt: [0.08, -0.05, 0.04], color: 0x857d72, desc: '为戴森工程提供海量重金属原料的宽阔 3D 金属小行星带。' },
      { id: 'dys-ice', name: '寒冰前哨结晶星', kind: '欧罗巴裂纹冰晶行星', planetType: 'ice', planetVariant: 1, pos: [1760, -14, -1420], radius: 14.5, color: 0x7cb6e8, desc: '多层纵横交错的木卫二式张裂冰沟与晶莹冻结高原，薄大气顺着恒星侧光照沿自然溶入真空。' },
      { id: 'dys-moon', name: '霜岩采矿卫星', kind: '环形山灰岩卫星', planetType: 'moon', parentId: 'dys-ice', pos: [1710, 6, -1374], radius: 3.1, color: 0x9ca7b8, desc: '环绕寒冰前哨结晶星公转的高轨重金属采矿卫星。' },
      { id: 'dys-gas', name: '赫利俄斯带环巨星', kind: '琥珀带环气态巨星', planetType: 'gas', ring: true, pos: [-2340, 28, 720], radius: 33.0, color: 0x8c5a3c, ringTilt: [-Math.PI * 0.40, 0.18, -0.22, 'ZXY'], ringShadowStrength: 0.25, desc: '盘踞戴森星系外轨的巨型气态行星，作为星际燃料补给枢纽。' },
      { id: 'dys-gas-moon', name: '赫利俄斯冰霜卫星', kind: '裂纹冰壳伴生卫星', planetType: 'ice', parentId: 'dys-gas', pos: [-2232, 38, 796], radius: 4.4, color: 0x93c5fd, desc: '环绕赫利俄斯带环巨星光环外侧公转的冰壳燃料采集卫星。' },
      { id: 'dys-icegiant', name: '蔚蓝外缘冰巨星', kind: '海王星式带环冰巨星', planetType: 'iceGiant', ring: true, pos: [1080, -24, 2940], radius: 28.5, color: 0x0284c7, ringTilt: [-Math.PI * 0.36, -0.22, 0.24, 'ZXY'], ringShadowStrength: 0.28, desc: '位于星系最外层的深蓝高速甲烷风暴冰巨星。' },
      { id: 'dys-outpost', name: '能源中继前哨站', kind: '戴森能量传输中继站', pos: [-620, 48, 860], radius: 14, color: 0x94a3b8, isStation: true, isOutpost: true, showHoloGates: false, desc: '负责接收戴森阵列定向微波束并向星际航道中继能源的轨道站。' },
      { id: 'dys-comet', name: '炽阳掠空冰彗星', kind: '双尾活跃冰彗星', isComet: true, pos: [1680, 260, 1120], radius: 5.5, tailLen: 185, color: 0xbae6fd, desc: '冲向内星系时拖出绚丽双尾的深空周期彗星。' },
    ],
  },
  {
    id: 'cygnus-binary',
    name: '密近双星吸积 · Cygnus X-1',
    spectral: 'M1III 红巨星 + O9V 蓝巨星 · 双星吸积行星系',
    distanceLy: '42.6 LY',
    starPos: [0, 18, -260],
    keyLightPos: [0, 56, -160],
    starColor: 0x93c5fd,
    coronaColor: 0x0284c7,
    isBinaryAccretion: true,
    summary: '红蓝密近双星撕扯出磁约束吸积流，广域外围公转着灼热潮汐火山星、双星观测前哨、硫云温室巨星、荒漠伴星、深蓝冰巨星与掠日双尾彗星。',
    wonders: [
      { id: 'bin-stars', name: '天鹅座密近双星', kind: '红巨星 + 蓝巨星吸积双星', pos: [0, 18, -260], radius: 228, color: 0x93c5fd, isStarAnchor: true, desc: '红巨星外层等离子体源源不断向蓝巨星倾泻形成炽烈吸积桥。' },
      { id: 'bin-station', name: '双星观测前哨', kind: '硬表面射电科研前哨站', pos: [-680, 42, 340], radius: 16, color: 0x94a3b8, isStation: true, isOutpost: true, showHoloGates: false, desc: '耐热隔热罩、三具高增益抛物面射电天线与超几何尖碑组成的深空科研观测哨站。' },
      { id: 'bin-lava', name: '灼热潮汐火山星', kind: '火山灰覆壳熔岩行星', planetType: 'lava', planetVariant: 1, pos: [920, -14, 380], radius: 14.0, color: 0xf97316, desc: '浓厚火山灰带覆盖玄武岩丘陵，在红蓝双星照耀下显露集中熔岩湖与炽烈边界。' },
      { id: 'bin-moon', name: '焦岩潮汐卫星', kind: '环形山灰岩卫星', planetType: 'moon', parentId: 'bin-lava', pos: [972, 2, 418], radius: 3.0, color: 0x94a3b8, desc: '在双星复杂引力场中公转的焦黑环形山卫星。' },
      { id: 'bin-belt', name: '双星潮汐碎岩带', kind: '3D 碎岩小行星环带', isAsteroidBelt: true, pos: [0, 16, -260], innerR: 1460, outerR: 1820, count: 440, tilt: [-0.09, 0.07, 0.05], color: 0x71717a, desc: '在双星共振轨道外缘形成的宽阔碎岩小行星带。' },
      { id: 'bin-toxic', name: '硫云温室巨星', kind: '浓雾毒气行星', planetType: 'toxic', pos: [-1840, 22, -1420], radius: 16.0, color: 0xa3b838, desc: '高空翻涌着厚重金黄与硫磺绿毒气风暴带的极端行星。' },
      { id: 'bin-desert', name: '双影红沙行星', kind: '荒漠大峡谷行星', planetType: 'desert', pos: [2180, -20, -1380], radius: 14.2, color: 0xc96432, desc: '地表投射出红蓝双色阴影的壮观荒漠世界。' },
      { id: 'bin-icegiant', name: '天鹅座带环冰巨星', kind: '海王星式带环冰巨星', planetType: 'iceGiant', ring: true, pos: [-1380, -28, 2580], radius: 31.0, color: 0x2563eb, ringTilt: [-Math.PI * 0.41, 0.20, 0.24, 'ZXY'], ringShadowStrength: 0.26, desc: '吸收蓝巨星高能冷光而泛着电光蔚蓝的带环冰巨星。' },
      { id: 'bin-comet', name: '双星掠日长尾彗星', kind: '双尾冰尘彗星', isComet: true, pos: [1120, 280, -1980], radius: 5.5, tailLen: 185, color: 0x93c5fd, desc: '在蓝巨星强辐射压下绽放出长长青蓝离子尾的周期彗星。' },
    ],
  },
  {
    id: 'ancient-gate',
    name: '猎户座远古星门 · Orion Gate',
    spectral: 'B1Ia 蓝超巨星 · 远古超空间星门与多行星枢纽',
    distanceLy: '256.0 LY',
    starPos: [0, 16, -260],
    starRadius: 204,
    keyLightPos: [0, 56, -160],
    starColor: 0xe0f2fe,
    coronaColor: 0x38bdf8,
    hasSupernova: true,
    summary: '璀璨蓝超巨星照耀猎户座辽阔枢纽：24 分节远古超空间星门扼守内轨咽喉，外围分布古沙遗迹星、宽阔碎冰带、欧罗巴 II 冰洋星与深蓝带环巨星。',
    wonders: [
      { id: 'ori-star', name: '猎户座蓝超巨星', kind: 'B1Ia 蓝白超巨星', pos: [0, 16, -260], radius: 204, color: 0xe0f2fe, isStarAnchor: true, desc: '释放刺目蓝白星光的古老超巨星。' },
      { id: 'ori-gate', name: '远古超空间星门', kind: '百公里级超级巨构', pos: [-780, 18, 360], radius: 34, color: 0x38bdf8, isGate: true, desc: '24 段非重子合金旋转巨环维持着稳定虫洞奇点。', encounter: { title: '远古星门频率共鸣', prompt: '星门节点依次亮起，是否向虫洞门面发送低功率亚空间握手信号？', choices: ['发送亚空间握手信号', '记录星门拓扑坐标'] } },
      { id: 'ori-desert', name: '古沙遗迹内星', kind: '荒漠大峡谷伴生行星', planetType: 'desert', pos: [880, -18, -680], radius: 13.5, color: 0xb85d34, desc: '布满红色沙海与古老风蚀岩层的干涸荒漠行星。' },
      { id: 'ori-belt', name: '猎户座冰岩主带', kind: '3D 冰岩小行星环带', isAsteroidBelt: true, pos: [0, 14, -260], innerR: 1360, outerR: 1720, count: 460, tilt: [0.06, 0.05, -0.05], color: 0x7c8ca3, desc: '散布着远古舰船残骸与晶化碎冰的宽阔小行星带。' },
      { id: 'ori-ice', name: '欧罗巴 II · 冰洋巨星', kind: '覆冰深海极光行星', planetType: 'ice', planetVariant: 2, pos: [1920, -10, 620], radius: 15.2, color: 0x94d2f6, desc: '开阔深幽冻海与破裂冰盖交织，极地带微泛冷青极光。' },
      { id: 'ori-moon', name: '霜晶伴行卫星', kind: '环形山灰岩卫星', planetType: 'moon', parentId: 'ori-ice', pos: [1864, 12, 668], radius: 3.2, color: 0x9fb2c7, desc: '环绕欧罗巴 II 公转的古老陨坑卫星。' },
      { id: 'ori-gas', name: '星门守望气态巨星', kind: '带环蓝紫气态巨星', planetType: 'gas', ring: true, pos: [-2260, 28, -1580], radius: 34.0, color: 0x3b4d7a, ringTilt: [-Math.PI * 0.42, 0.14, -0.26, 'ZXY'], ringShadowStrength: 0.24, desc: '庞大冰环在蓝超巨星照射下闪烁银辉的气态巨行星。' },
      { id: 'ori-icegiant', name: '深蓝带环冰巨星', kind: '海王星式带环冰巨星', planetType: 'iceGiant', ring: true, pos: [820, 26, 2980], radius: 30.0, color: 0x2563eb, ringTilt: [-Math.PI * 0.38, -0.22, 0.28, 'ZXY'], ringShadowStrength: 0.28, desc: '泛着宝石蓝高速纬向云带与纤细冰晶外环的远轨冰巨星。' },
      { id: 'ori-comet', name: '星门掠空冰彗星', kind: '双尾活跃彗星', isComet: true, pos: [-1680, 280, 1480], radius: 5.6, tailLen: 190, color: 0x7dd3fc, desc: '划过远古星门外侧的明亮双尾周期彗星。' },
    ],
  },
  {
    id: 'arrakis-dune',
    name: '沙丘荒漠星域 · Arrakis Rift',
    spectral: 'K1V 暖橙恒星 · 带环沙丘星与多行星荒漠星系',
    distanceLy: '174.5 LY',
    starPos: [0, 16, -260],
    starRadius: 180,
    keyLightPos: [0, 48, -180],
    starColor: 0xffd7a8,
    coronaColor: 0xea580c,
    summary: '炽热暖橙恒星照耀广域荒漠星系：近轨焦熔行星、带环阿拉基斯大峡谷星携赤岩卫星、赭石主小行星带、翡翠毒雾外星、沙暴巨星与掠空彗星交相辉映。',
    wonders: [
      { id: 'arr-star', name: '卡诺珀斯暖橙恒星', kind: 'K1V 暖橙主序星', pos: [0, 16, -260], radius: 180, color: 0xffd7a8, isStarAnchor: true, desc: '将整片荒漠星域染上琥珀金光的暖橙恒星。' },
      { id: 'arr-lava', name: '炽沙熔岩内星', kind: '近轨熔岩行星', planetType: 'lava', planetVariant: 0, pos: [-620, 8, 160], radius: 11.5, color: 0xea580c, desc: '紧邻暖橙恒星的炽热硅酸盐熔岩行星。' },
      { id: 'arr-desert', name: '阿拉基斯大峡谷星', kind: '带环荒漠大峡谷行星', planetType: 'desert', ring: true, pos: [1080, -12, 340], radius: 15.0, color: 0xd96b38, ringTilt: [-Math.PI * 0.40, 0.16, -0.26, 'ZXY'], ringShadowStrength: 0.26, desc: '无垠赭红沙海、深邃赤铁大裂谷、极地干冰白冠与细碎岩尘环带构成的沙丘奇观。', encounter: { title: '大峡谷低空测绘', prompt: '在赤道万公里大峡谷底部监测到周期性沙暴电磁脉冲，是否启动高频穿透雷达？', choices: ['测绘大峡谷地貌 (+180 数据)', '维持高轨巡航'] } },
      { id: 'arr-moon', name: '赤岩陨坑卫星', kind: '环形山灰岩卫星', planetType: 'moon', parentId: 'arr-desert', pos: [1018, 6, 392], radius: 3.1, color: 0x9c8c7e, desc: '环绕阿拉基斯大峡谷星光环外侧公转的干爽粗糙撞击环形山卫星。' },
      { id: 'arr-belt', name: '赭石小行星采矿带', kind: '3D 碎岩小行星环带', isAsteroidBelt: true, pos: [0, 14, -260], innerR: 1520, outerR: 1880, count: 460, tilt: [0.07, -0.05, 0.05], color: 0x8a735e, desc: '环绕荒漠星系中轨的数百块旋转硅酸盐碎岩。' },
      { id: 'arr-toxic', name: '翡翠毒雾外巨星', kind: '浓雾毒气行星', planetType: 'toxic', pos: [-2160, 22, -1380], radius: 16.0, color: 0x8ea832, desc: '厚重琥珀金与硫磺绿浓雾层层翻卷的高压温室世界。' },
      { id: 'arr-gas', name: '沙暴带环气态巨星', kind: '金褐带环气态巨星', planetType: 'gas', ring: true, pos: [2280, 26, -1680], radius: 33.0, color: 0x9a6438, ringTilt: [-Math.PI * 0.43, -0.15, 0.24, 'ZXY'], ringShadowStrength: 0.24, desc: '拥有宽大尘埃环带与巨型反气旋风暴的气态行星。' },
      { id: 'arr-ice', name: '远轨冰原结晶星', kind: '欧罗巴裂纹冰晶行星', planetType: 'ice', planetVariant: 1, pos: [-1120, -20, 2860], radius: 14.0, color: 0x7cb6e8, desc: '位于暖橙星系雪线之外的静谧冰裂行星。' },
      { id: 'arr-comet', name: '沙海掠空冰彗星', kind: '双尾活跃彗星', isComet: true, pos: [1220, 260, 1780], radius: 5.5, tailLen: 190, color: 0xbae6fd, desc: '划过荒漠星域上空的明亮双尾冰彗星。' },
    ],
  },
  {
    id: 'vela-pulsar',
    name: '船帆座脉冲星遗迹 · Vela Pulsar',
    spectral: '高速中子脉冲星 · 相对论喷流与残骸行星系',
    distanceLy: '936.0 LY',
    starPos: [0, 16, -260],
    keyLightPos: [0, 56, -160],
    starColor: 0xcffafe,
    coronaColor: 0x06b6d4,
    isPulsarSystem: true,
    summary: '超致密中子脉冲星高速旋转并喷射双极相对论蓝白喷流，外围数千单位环绕超新星残骸碎岩带、焦壳熔岩星、翡翠浓雾星、深渊海王冰巨星与脉冲监测前哨。',
    wonders: [
      { id: 'vela-ns', name: '船帆座脉冲中子星', kind: '相对论双极喷流脉冲星', isPulsar: true, pos: [0, 16, -260], radius: 155, color: 0x38bdf8, desc: '超致密磁星每秒高速自转，沿磁极喷射贯穿星云的炽烈电光蓝白相对论喷流。', encounter: { title: '脉冲星周期校时', prompt: '接收到极其稳定的 89 毫秒电磁脉冲信标，是否同步全舰星际导航原子钟？', choices: ['校准跃迁导航时钟 (+200 数据)', '保持静默观测'] } },
      { id: 'vela-belt', name: '超新星残骸内带', kind: '3D 碎岩小行星环带', isAsteroidBelt: true, pos: [0, 14, -260], innerR: 720, outerR: 980, count: 440, tilt: [-0.12, 0.08, 0.08], color: 0x64748b, desc: '古超新星爆发遗留的高速公转碎岩环带。' },
      { id: 'vela-lava', name: '脉冲炙烤熔岩星', kind: '裂壳熔岩行星', planetType: 'lava', planetVariant: 1, pos: [-1180, -14, 320], radius: 12.8, color: 0xf97316, desc: '在脉冲星高能辐射风暴下地壳持续熔融的焦黑行星。' },
      { id: 'vela-toxic', name: '泰坦翡翠浓雾星', kind: '浓雾毒气行星', planetType: 'toxic', pos: [1680, -14, 240], radius: 15.2, color: 0x65a338, desc: '被超厚翡翠硫磺与琥珀浓云严密包裹的高压毒气行星，厚重的大气散射出幽绿金辉。' },
      { id: 'vela-moon', name: '辐射霜裂卫星', kind: '环形山灰岩卫星', planetType: 'moon', parentId: 'vela-toxic', pos: [1626, 8, 286], radius: 3.1, color: 0x8ca0b3, desc: '在脉冲星高能辐射下伤痕累累的灰岩陨坑小卫星。' },
      { id: 'vela-icegiant', name: '深渊海王冰巨星', kind: '带环海王星式冰巨星', planetType: 'iceGiant', ring: true, pos: [1120, 26, -2680], radius: 31.0, color: 0x0284c7, ringTilt: [-Math.PI * 0.42, 0.24, -0.20, 'ZXY'], ringShadowStrength: 0.28, desc: '远景呈现深邃孔雀蓝纬向急流与大暗斑风暴的带环冰巨星。' },
      { id: 'vela-ice', name: '遗迹冻海冰晶星', kind: '欧罗巴裂纹冰晶行星', planetType: 'ice', planetVariant: 0, pos: [-2280, 18, -1520], radius: 14.0, color: 0x7dd3fc, desc: '在超新星残骸冷光下晶莹透蓝的冰封外行星。' },
      { id: 'vela-outpost', name: '脉冲校时科研前哨', kind: '深空原子钟校时哨站', pos: [-540, 48, 1280], radius: 14, color: 0x94a3b8, isStation: true, isOutpost: true, showHoloGates: false, desc: '依托脉冲星毫秒信号为全星域提供基准校时的深空哨站。' },
      { id: 'vela-comet', name: '残骸带掠空彗星', kind: '双尾活跃冰彗星', isComet: true, pos: [1640, 260, 1520], radius: 5.6, tailLen: 190, color: 0x67e8f9, desc: '被脉冲星强风吹出笔直青蓝离子尾的深空彗星。' },
    ],
  },
];

export class ExploreScene {
  constructor(canvas, { starshipUrl = null, shuttleUrl = null, stationUrl = null, stargateUrl = null, frigateUrl = null, colonyFleetUrl = null, outpostUrl = null, colonyComplexUrl = null, portDockArmUrl = null, portBearingHubUrl = null, elysanthemUrl = null, biosphereTerrain = null, onStateChange = null } = {}) {
    this.canvas = canvas;
    this.starshipUrl = starshipUrl;
    this.shuttleUrl = shuttleUrl;
    this.stationUrl = stationUrl;
    this.stargateUrl = stargateUrl;
    this.frigateUrl = frigateUrl;
    this.colonyFleetUrl = colonyFleetUrl;
    this.outpostUrl = outpostUrl;
    this.colonyComplexUrl = colonyComplexUrl;
    this.portDockArmUrl = portDockArmUrl;
    this.portBearingHubUrl = portBearingHubUrl;
    this.elysanthemUrl = elysanthemUrl;
    this.biosphereTerrain = biosphereTerrain;
    this.onStateChange = onStateChange;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this._webglContextLost = false;
    this._diveExitTransition = null;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this._webglContextLost = true;
    }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      this._webglContextLost = false;
      this.resize();
    }, false);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000103);

    // Camera modes: 'cruise' (40 deg telephoto), 'flyby' (low lateral close-up), 'scenic' (hide fleet)
    this.cameraMode = 'cruise';
    this.scenicDist = 4.6;
    this.scenicYaw = 0.52;
    this.scenicPitch = 0.22;
    this.scenicAutoPhase = 0;
    this.qualityMode = (window.innerWidth <= 720) ? 'perf' : 'high';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.qualityMode === 'perf' ? 1.0 : 1.5));

    this.baseFov = 40;
    this.focusMode = false;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, window.innerWidth / window.innerHeight, 0.35, 55000);
    this.clock = new THREE.Clock();

    // 严格线性 HDR 管线：RenderPass -> 半分辨率 UnrealBloomPass（杜绝显存尖峰与大黑块）-> OutputPass
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(window.innerWidth * 0.5)),
        Math.max(1, Math.floor(window.innerHeight * 0.5)),
      ),
      0.24, // 电影级柔和辉光，点亮准晶星核、金丝电路与珍珠金边
      0.42, // 柔顺光晕半径，避免发白过曝
      1.15, // 精准 HDR 阈值，仅高光/星芒与万家灯火触发泛光
    );
    this.composer.addPass(this.bloomPass);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // 旗舰与轨道殖民地交通体系
    this.shipGroup = new THREE.Group();
    this.shipScale = 0.46;
    this.shipGroup.scale.setScalar(this.shipScale);
    this.backWasHeld = false;
    this.keyboardYawRate = 0;
    this.keyboardPitchRate = 0;
    this.keyboardRollRate = 0;
    this.brakeUntilBackRelease = false;
    this.escortShips = [];
    this.colonyFleetTemplates = null;
    this.patrolTemplate = null;
    this.colonyStationSpinGroup = null;
    this.trafficGroup = null;
    this.trafficAgents = [];
    this.trafficTime = 0;
    this.colonyShotOverride = null;
    this.undockState = {
      active: false,
      t: 0,
      dur: 10.5,
      berthOrigin: new THREE.Vector3(-24, -11, -118),
      berthFwd: new THREE.Vector3(-0.33, 0.22, 0.92).normalize(),
      berthRight: new THREE.Vector3(0.94, 0.05, 0.33).normalize(),
      berthUp: new THREE.Vector3(-0.02, 0.97, -0.22).normalize(),
      endPos: new THREE.Vector3(-8.0, -2.5, 16.0),
      endYaw: -0.20,
    };
    this.exhaustMotes = null;
    this.exhaustMoteData = [];
    this.parallaxDust = null;
    this.parallaxDustBase = null;
    this.shipPos = new THREE.Vector3(0, 0, 22);
    this.shipYaw = 0;
    this.shipPitch = 0;
    this.flightEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.flightAttitude = new THREE.Quaternion();
    this.flightVelocity = new THREE.Vector3();
    this.flightCommand = new THREE.Vector3();
    this.flightRemainder = 0;
    this.previousFlightPos = new THREE.Vector3();
    this.flightRenderOffset = new THREE.Vector3();
    this.worldUp = new THREE.Vector3(0, 1, 0);
    this.shipForward = new THREE.Vector3(0, 0, -1);
    this.flightSpeed = 0;
    this.dockedAtPort = false;
    this.shipRoll = 0;
    this.shipManualRoll = 0;
    this.impulseLevel = 0;
    this.impulseSpeeds = [0, 8, 18, 34];
    this.flightController = new FlightController({ baseImpulseSpeeds: this.impulseSpeeds });
    this.lastFlightResult = null;
    this.interiorBridge = null;
    this.orbitalController = new OrbitalMechanicsController();
    this.spacetimeGrid = new SpacetimeGridVisual(THREE);
    this.scene.add(this.spacetimeGrid.group);
    this.lastOrbitalTelemetry = null;
    this.onOrbitalEvent = null;
    this._orbitalThrustBoost = 0;
    this.planetAtmoUpdaters = [];
    this.planetAtmoDisposables = [];
    this.harmonicInnerWall = null;
    this.ringBearingMeshes = [];
    this.ringLodState = { tier: 'micro', camDist: 0, mesoVisible: true, microVisible: true, bearingVisible: true, bearingOpacity: 0.24 };
    this.celestialAssetReport = {
      atlasStation: { loaded: false, meshes: 0, hasCentrifugeRing: false },
      ancientStargate: { loaded: false, meshes: 0, hasInnerGoldRing: false, hasOuterGoldRing: false },
      researchOutpost: { loaded: false, meshes: 0 },
      colonyFleet: { loaded: false, meshes: 0, parts: [] },
      escortFrigate: { loaded: false, meshes: 0 },
      elysanthemShuttle: { loaded: false, meshes: 0, hasOuterRing: false },
    };

    this.camYawOffset = 0;
    this.camPitch = 0.16;
    this.camDist = 16.5;
    this.flybyTime = 0;
    this.flybyManual = false;
    this._camLookTarget = new THREE.Vector3(0, 0.6, 14);

    // 靠近 6,000 km 母港巨环时的电影级「入环震撼视角」可开关选项
    this.ringEntryAssist = true;
    this.ringEntryBlend = 0;
    this.ringEntryManualHold = 0;
    this.ringEntryInAir = false;
    this.ringEntryCrossFlash = 0;
    this.ringEntryNotice = null;
    this._prevShipRingY = null;
    this.ringShieldUniforms = null;
    this.ringAirUniforms = null;
    this.starshipRingPivot = null;
    this.starshipRibbons = [];
    this.ringDive = { active: false, u: 0, dur: 28.0, paused: false };
    this.wonderDive = { active: false, systemId: null, mode: null, name: '', u: 0, dur: 17.0, paused: false, fov: 56 };

    this.warpState = 'idle';
    this.warpTimer = 0;
    this.warpTargetId = null;

    this.scanTimer = 0;
    this.archiveStore = new ExploreArchiveStore();
    this.discoveredIds = new Set(this.archiveStore.getDiscoveredWonders());
    this.resonanceController = null;
    this.onResonanceTrigger = null;
    this.lastResonanceEvent = null;
    this.stargateAlignment = { gateRotXDeg: 90, portalRotXDeg: 0, ringSpinAxis: 'Y', portalRadius: 35.4, alignedCoplanar: true };
    this.shieldActive = false;
    this.shieldPulseTimer = 0;
    this.shieldMesh = null;
    this.phaserBeam = null;
    this.phaserTimer = 0;

    this.systemGroup = new THREE.Group();
    this.scene.add(this.systemGroup);
    this.scene.add(this.shipGroup);

    // 三尺度宏观漫游状态（星系全景 system + 3D 四旋臂银河河系 galaxy）
    this.orbitGuideGroup = null;
    this.sysOrbitCenter = new THREE.Vector3(0, 0, -240);
    this.sysOrbitYaw = 0.36;
    this.sysOrbitPitch = 0.56;
    this.sysOrbitDist = 560;
    this.sysIntro = { active: false, t: 0, dur: 2.2, fromYaw: 0, fromPitch: 0.5, fromDist: 860, toYaw: 0, toPitch: 0.5, toDist: 700 };
    this.diveState = null;
    this.cruiseRigIndex = 0;
    this.cruiseSideBias = 2.6;
    this.galaxyGroup = new THREE.Group();
    this.galaxyGroup.visible = false;
    this.galaxyNodes = [];
    this.galaxySpinGroup = null;
    this.galOrbitYaw = 0.42;
    this.galOrbitPitch = 0.62;
    this.galOrbitDist = 295;
    this.scene.add(this.galaxyGroup);

    // 真实开普勒轨道公转、时间流速、动态天文现象与可观测深空宇宙
    this.timeScale = 1;
    this.orbitBodies = [];
    this.lockedWonderId = null;
    this.meteorTracks = [];
    this.deepUniverseGroup = new THREE.Group();
    this.deepSpaceObjects = [];
    this.showDeepSpace = false;
    this.telescopeTarget = null;
    this.scene.add(this.deepUniverseGroup);

    this.currentSystemId = STAR_SYSTEMS[0].id;
    this.wonderMeshes = [];
    this.animatedObjects = [];
    this.shuttleTracks = [];
    this.distanceUniforms = [];
    this.warpGlowMats = [];
    this.plumeUniforms = null;
    this.plumeMeshes = [];
    this.navStrobes = [];
    this.warpFlashTimer = 0;

    // 第 2 期：3D 真实舰桥内部第一人称视角 + 双武器星球轨道打击
    this.bridgeGroup = null;
    this.bridgeYawOffset = 0;
    this.bridgePitchOffset = 0.02;
    this.bridgeHoloSpin = null;
    this.bridgeConsoleUniforms = null;
    this.weaponMode = 'beam'; // 'beam' (高能轨道光束) | 'kinetic' (动能投射弹头)
    this.weaponEffectGroup = new THREE.Group();
    this.scene.add(this.weaponEffectGroup);
    this.orbitalBeams = [];
    this.kineticProjectiles = [];
    this.impactEffects = [];
    this.planetCraters = [];
    this.craterCount = 0;
    this.lastStrikeInfo = null;

    // 第 3 期：帝国核心巨型复合太空殖民地（6 大功能区 + 直连都市星太空电梯与往返轿厢）
    this.colonyDistricts = [];
    this.elevatorCars = [];
    this.colonyStationGroup = null;

    this.#setupLights();
    this.#setupSpaceIBL();
    this.#setupHullAtlas();
    this.#setupDeepSpace();
    this.#setupDeepUniverse();
    this.#setupGalaxyMap();
    this.#setupShipTools();
    this.#setupBridgeInterior();
    this.#loadFleetAssets();
    this.loadSystem(this.currentSystemId);

    window.addEventListener('resize', () => this.resize());
  }

  #setupLights() {
    // True Hard Vacuum Two-Tone Film Lighting: Warm Amber Sun Key + Grazing Rim vs Deep Cold Planet Bounce
    this.ambientLight = new THREE.AmbientLight(0xdbeafe, 0.03);
    this.scene.add(this.ambientLight);
    this.hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x060b14, 0.05);
    this.scene.add(this.hemiLight);

    this.sunKeyLight = new THREE.DirectionalLight(0xffdfb0, 2.05);
    this.sunKeyLight.position.set(-190, 98, -230);
    this.scene.add(this.sunKeyLight);

    this.grazingRimLight = new THREE.DirectionalLight(0xffc978, 2.25);
    this.grazingRimLight.position.set(-240, 130, -350);
    this.scene.add(this.grazingRimLight);

    this.planetBounceLight = new THREE.DirectionalLight(0x3b82f6, 0.24);
    this.planetBounceLight.position.set(262, -26, -295);
    this.scene.add(this.planetBounceLight);
  }

  #setupSpaceIBL() {
    // 电影级双调色软箱太空环境光场（Softbox Strip + 行星散射冷弧 + 暖金恒星高光），彻底摆脱无反射塑料感
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x02050c);

    // 半球冷蓝渐变深空微天幕，确保金属倒角处处有柔和天光扫过
    const skyShell = new THREE.Mesh(
      new THREE.SphereGeometry(42, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          varying vec3 vDir;
          void main(){
            float up = vDir.y * 0.5 + 0.5;
            float side = vDir.x * 0.5 + 0.5;
            vec3 zenith = vec3(0.06, 0.12, 0.24);
            vec3 nadir = vec3(0.015, 0.025, 0.05);
            vec3 bounce = vec3(0.08, 0.22, 0.45) * smoothstep(0.35, 0.95, side) * (1.0 - abs(vDir.y));
            vec3 warmGlow = vec3(0.45, 0.28, 0.12) * pow(max(0.0, dot(vDir, normalize(vec3(-0.7, 0.45, -0.55)))), 4.0);
            gl_FragColor = vec4(mix(nadir, zenith, up) + bounce + warmGlow, 1.0);
          }
        `,
      }),
    );
    envScene.add(skyShell);

    // 电影感细长柔和矩形灯带（Anamorphic Strip Softbox），在舰体弧面与钛金属边缘扫出长条丝滑高光
    const stripGeo = new THREE.PlaneGeometry(26, 2.2);
    const stripWarm = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.85, 1.25), side: THREE.DoubleSide }));
    stripWarm.position.set(-22, 16, -20);
    stripWarm.lookAt(0, 0, 0);
    stripWarm.rotateZ(0.38);
    envScene.add(stripWarm);

    const stripCool = new THREE.Mesh(new THREE.PlaneGeometry(28, 3.0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.92, 1.65), side: THREE.DoubleSide }));
    stripCool.position.set(24, -8, -14);
    stripCool.lookAt(0, 0, 0);
    stripCool.rotateZ(-0.28);
    envScene.add(stripCool);

    const keyPin = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 12, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.55, 1.75) }),
    );
    keyPin.position.set(-26, 15, -24);
    envScene.add(keyPin);

    const rt = pmrem.fromScene(envScene, 0.032);
    this.scene.environment = rt.texture;
    pmrem.dispose();
  }

  #setupHullAtlas() {
    // 精密工业服役微纹理图集：细密拉丝金属颗粒 + 精细1px接缝倒角 + 检修盖板/铆钉 + 局部氧化做旧（告别粗方格塑料感）
    const size = 1024;
    const cCol = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    const cRgh = document.createElement('canvas');
    cCol.width = cBmp.width = cRgh.width = size;
    cCol.height = cBmp.height = cRgh.height = size;
    const xCol = cCol.getContext('2d');
    const xBmp = cBmp.getContext('2d');
    const xRgh = cRgh.getContext('2d');

    xCol.fillStyle = '#d0d5dd';
    xCol.fillRect(0, 0, size, size);
    xBmp.fillStyle = '#808080';
    xBmp.fillRect(0, 0, size, size);
    xRgh.fillStyle = '#a8a8a8';
    xRgh.fillRect(0, 0, size, size);

    let seed = 1337;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 1) 微米级横向/纵向各向异性金属拉丝刷纹（真实钛合金与喷涂装甲基底质感）
    for (let i = 0; i < 6500; i++) {
      const lx = Math.floor(rnd() * size);
      const ly = Math.floor(rnd() * size);
      const lw = 12 + Math.floor(rnd() * 88);
      const bright = rnd() > 0.5;
      xCol.fillStyle = bright ? 'rgba(255,255,255,0.035)' : 'rgba(18,24,36,0.042)';
      xCol.fillRect(lx, ly, lw, 1);
      xRgh.fillStyle = bright ? 'rgba(220,220,220,0.09)' : 'rgba(95,95,95,0.09)';
      xRgh.fillRect(lx, ly, lw, 1);
      xBmp.fillStyle = bright ? 'rgba(146,146,146,0.12)' : 'rgba(110,110,110,0.12)';
      xBmp.fillRect(lx, ly, lw, 1);
    }

    // 2) 多尺度精密装配面板（细腻灰阶层次 210..234，清晰 1px 刻缝与高光倒角）
    for (const step of [64, 128, 256]) {
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          if (rnd() > 0.55) continue;
          const pw = step * (rnd() > 0.45 ? 1 : 0.5);
          const ph = step * (rnd() > 0.45 ? 1 : 0.5);
          const vCol = Math.floor(206 + rnd() * 24);
          const vRgh = Math.floor(118 + rnd() * 78);
          const vBmp = Math.floor(122 + rnd() * 14);
          xCol.fillStyle = `rgba(${vCol},${vCol + 1},${Math.min(238, vCol + 4)},0.78)`;
          xCol.fillRect(x + 1, y + 1, pw - 2, ph - 2);
          xRgh.fillStyle = `rgb(${vRgh},${vRgh},${vRgh})`;
          xRgh.fillRect(x + 1, y + 1, pw - 2, ph - 2);
          xBmp.fillStyle = `rgb(${vBmp},${vBmp},${vBmp})`;
          xBmp.fillRect(x + 1, y + 1, pw - 2, ph - 2);

          // 边缘服役风化积灰过渡（只沿着边缘 4px 轻扫）
          const grime = xCol.createLinearGradient(x, y, x, y + Math.min(8, ph));
          grime.addColorStop(0, 'rgba(26, 32, 44, 0.12)');
          grime.addColorStop(1, 'rgba(26, 32, 44, 0)');
          xCol.fillStyle = grime;
          xCol.fillRect(x + 1, y + 1, pw - 2, Math.min(8, ph - 2));

          xCol.strokeStyle = 'rgba(20, 26, 36, 0.34)';
          xCol.lineWidth = 1.0;
          xCol.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);
          xCol.strokeStyle = 'rgba(246, 250, 255, 0.25)';
          xCol.lineWidth = 0.6;
          xCol.strokeRect(x + 1.8, y + 1.8, pw - 3.6, ph - 3.6);

          xBmp.strokeStyle = '#525252';
          xBmp.lineWidth = 1.0;
          xBmp.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);

          // 柔化铆钉凹凸与微百叶孔（只作用于细微高度与粗糙度，避免远距缩成杂黑斑点）
          if (pw >= 64 && ph >= 64 && rnd() > 0.72) {
            xBmp.fillStyle = '#686868';
            xRgh.fillStyle = '#d4d4d4';
            for (let rx = x + 6; rx < x + pw - 4; rx += 10) {
              xBmp.fillRect(rx, y + 4, 1.5, 1.5);
              xBmp.fillRect(rx, y + ph - 5.5, 1.5, 1.5);
            }
            if (rnd() > 0.45) {
              for (let ly = y + 10; ly < y + ph - 10; ly += 5) {
                xBmp.fillRect(x + 9, ly, pw - 18, 1.6);
                xRgh.fillRect(x + 9, ly, pw - 18, 1.6);
              }
            }
          }
        }
      }
    }

    // 3) 独立生态林冠景观贴图（BioPark / BioDome，消除大块纯绿塑料盘）
    const cBio = document.createElement('canvas');
    const cBioB = document.createElement('canvas');
    cBio.width = cBioB.width = 512;
    cBio.height = cBioB.height = 512;
    const xBio = cBio.getContext('2d');
    const xBioB = cBioB.getContext('2d');
    xBio.fillStyle = '#2d4b2d';
    xBio.fillRect(0, 0, 512, 512);
    xBioB.fillStyle = '#686868';
    xBioB.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2200; i++) {
      const bx = rnd() * 512;
      const by = rnd() * 512;
      const br = 2 + rnd() * 7;
      const pal = ['#254126', '#335931', '#3f6a37', '#4e7741', '#5a7048', '#203620'];
      xBio.fillStyle = pal[Math.floor(rnd() * pal.length)];
      xBio.beginPath();
      xBio.arc(bx, by, br, 0, Math.PI * 2);
      xBio.fill();
      const bLum = Math.floor(95 + rnd() * 110);
      xBioB.fillStyle = `rgb(${bLum},${bLum},${bLum})`;
      xBioB.beginPath();
      xBioB.arc(bx, by, br * 0.9, 0, Math.PI * 2);
      xBioB.fill();
    }
    // 园林碎石步径纹
    xBio.strokeStyle = 'rgba(178, 182, 174, 0.35)';
    xBio.lineWidth = 2.0;
    for (let p = 0; p < 12; p++) {
      xBio.beginPath();
      xBio.moveTo(0, p * 44);
      xBio.quadraticCurveTo(256, p * 44 + (rnd() - 0.5) * 40, 512, p * 44);
      xBio.stroke();
    }

    const makeTex = (c, isColor, rep = 4.2) => {
      const t = new THREE.CanvasTexture(c);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rep, rep);
      if (isColor) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    this.hullAtlas = {
      map: makeTex(cCol, true, 4.2),
      bumpMap: makeTex(cBmp, false, 4.2),
      roughnessMap: makeTex(cRgh, false, 4.2),
      stationMap: makeTex(cCol, true, 10.5),
      stationBump: makeTex(cBmp, false, 10.5),
      stationRgh: makeTex(cRgh, false, 10.5),
      bioMap: makeTex(cBio, true, 3.0),
      bioBump: makeTex(cBioB, false, 3.0),
    };
  }

  /**
   * 统一为 ELYSANTHEM 体系的新人造天体/舰队 GLB 注入白玉金丝运行时 Shader 与 PBR 材质方言。
   * 不再覆盖旧暗灰铁壳图集，严格按 PearlSilk / GoldFrame / CoreGlow / AzureGlass / EcoWater / EcoFoliage 增强。
   * @param {THREE.Object3D} root
   * @param {object} [opts]
   */
  #applyElysanthemDialect(root, { pearlEmissive = 1.15, pearlEnv = 1.50 } = {}) {
    let meshCount = 0;
    const matchedMaterials = new Set();
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      meshCount += 1;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        const mName = m.name || '';
        if (mName.includes('PearlSilk')) {
          matchedMaterials.add('PearlSilk');
          if (m.color) m.color.lerp(new THREE.Color(0xfcf7eb), 0.25);
          if ('roughness' in m) m.roughness = 0.22;
          if ('metalness' in m) m.metalness = 0.14;
          if ('envMapIntensity' in m) m.envMapIntensity = pearlEnv;
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0xffe1a8);
            m.emissiveIntensity = pearlEmissive;
          }
          if (!m.userData?._elysanthemPearlInjected) {
            m.userData = { ...(m.userData || {}), _elysanthemPearlInjected: true };
            m.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <dithering_fragment>',
                `
                  vec3 elN = normalize(vNormal);
                  vec3 elV = normalize(vViewPosition);
                  float elRim = pow(1.0 - clamp(abs(dot(elN, elV)), 0.0, 1.0), 2.1);
                  float elTri = 0.5 + 0.5 * (abs(elN.x) * 0.34 + abs(elN.y) * 0.42 + abs(elN.z) * 0.24);
                  gl_FragColor.rgb += vec3(1.0, 0.91, 0.70) * elRim * elTri * 0.44;
                  #include <dithering_fragment>
                `,
              );
            };
            m.customProgramCacheKey = () => 'Elysanthem_PearlSilk_Rim_v1';
            m.needsUpdate = true;
          }
        } else if (mName.includes('GoldFrame')) {
          matchedMaterials.add('GoldFrame');
          if (m.color) m.color.lerp(new THREE.Color(0xf5cf7a), 0.35);
          if ('metalness' in m) m.metalness = 0.88;
          if ('roughness' in m) m.roughness = 0.18;
          if ('envMapIntensity' in m) m.envMapIntensity = 1.38;
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0xf5c869);
            m.emissiveIntensity = 0.92;
          }
        } else if (mName.includes('CoreGlow')) {
          matchedMaterials.add('CoreGlow');
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0xffe29a);
            m.emissiveIntensity = 2.18;
          }
        } else if (mName.includes('AzureGlass')) {
          matchedMaterials.add('AzureGlass');
          if ('metalness' in m) m.metalness = 0.24;
          if ('roughness' in m) m.roughness = 0.08;
          if ('envMapIntensity' in m) m.envMapIntensity = 1.65;
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0x0ea5e9);
            m.emissiveIntensity = 0.24;
          }
        } else if (mName.includes('EcoWater')) {
          matchedMaterials.add('EcoWater');
          if ('metalness' in m) m.metalness = 0.18;
          if ('roughness' in m) m.roughness = 0.06;
          if ('envMapIntensity' in m) m.envMapIntensity = 1.75;
          if (m.emissive) {
            if (m.emissive.getHex() === 0x000000) m.emissive.setHex(0x0284c7);
            m.emissiveIntensity = 0.28;
          }
        } else if (mName.includes('EcoFoliage')) {
          matchedMaterials.add('EcoFoliage');
          if ('metalness' in m) m.metalness = 0.0;
          if ('roughness' in m) m.roughness = 0.82;
          if ('envMapIntensity' in m) m.envMapIntensity = 0.22;
        }
      }
    });
    return { meshCount, materials: [...matchedMaterials] };
  }

  #applyHullAtlas(root, { envIntensity = 0.54, bumpScale = 0.022, ceramicFleet = false, largeStation = false } = {}) {
    const texMap = largeStation ? this.hullAtlas?.stationMap : this.hullAtlas?.map;
    const texBmp = largeStation ? this.hullAtlas?.stationBump : this.hullAtlas?.bumpMap;
    const texRgh = largeStation ? this.hullAtlas?.stationRgh : this.hullAtlas?.roughnessMap;
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const m = o.material;
      const name = m.name || '';
      const isGlowing = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > 0.08) && (m.emissiveIntensity ?? 1) > 0.5;
      if (name.includes('BioPark') || name.includes('BioDome')) {
        // 真实植冠林荫纹理 + 高漫射微凸质感，绝不发塑料绿光
        m.map = this.hullAtlas?.bioMap || null;
        m.bumpMap = this.hullAtlas?.bioBump || null;
        m.bumpScale = 0.055;
        m.color?.setHex(0xffffff);
        if ('metalness' in m) m.metalness = 0.0;
        if ('roughness' in m) m.roughness = 0.88;
        if (m.emissive) {
          m.emissive.setHex(0x0b160d);
          m.emissiveIntensity = 0.14;
        }
        m.needsUpdate = true;
      } else if (name.includes('BioWater')) {
        m.color?.setHex(0x0ea5e9);
        if ('metalness' in m) m.metalness = 0.22;
        if ('roughness' in m) m.roughness = 0.10;
        if (m.emissive) {
          m.emissive.setHex(0x0284c7);
          m.emissiveIntensity = 0.65;
        }
        if ('envMapIntensity' in m) m.envMapIntensity = 0.90;
        m.needsUpdate = true;
      } else if (name.includes('Solar')) {
        m.color?.setHex(0x102a52);
        if ('metalness' in m) m.metalness = 0.88;
        if ('roughness' in m) m.roughness = 0.18;
        if ('envMapIntensity' in m) m.envMapIntensity = 0.90;
        m.needsUpdate = true;
      } else if (name.includes('Gold') || name.includes('Amber')) {
        m.color?.setHex(0xe8be68);
        if ('metalness' in m) m.metalness = 0.86;
        if ('roughness' in m) m.roughness = 0.24;
        if ('envMapIntensity' in m) m.envMapIntensity = 0.88;
        m.needsUpdate = true;
      } else if (!isGlowing && this.hullAtlas) {
        m.bumpMap = texBmp;
        m.bumpScale = bumpScale;
        m.roughnessMap = texRgh;
        if (ceramicFleet) {
          if (name.includes('Charcoal') || name.includes('Truss') || name.includes('InnerTruss') || name.includes('Obsidian')) {
            m.color?.setHex(0x121621);
            if ('metalness' in m) m.metalness = 0.84;
            if ('roughness' in m) m.roughness = 0.28;
          } else if (name.includes('Slate') || name.includes('Trim')) {
            m.map = texMap;
            m.color?.setHex(0x9aa6b8);
            if ('metalness' in m) m.metalness = 0.56;
            if ('roughness' in m) m.roughness = 0.30;
          } else {
            // 纯净神堡陶瓷钛白主装甲，半哑光温润漫散防镜面白斑
            m.map = texMap;
            m.color?.setHex(0xeef3f9);
            if ('metalness' in m) m.metalness = 0.14;
            if ('roughness' in m) m.roughness = 0.44;
          }
        } else {
          m.map = texMap;
          if ('metalness' in m) m.metalness = Math.max(0.45, m.metalness ?? 0.55);
          if ('roughness' in m) m.roughness = Math.max(0.32, Math.min(0.55, m.roughness ?? 0.38));
        }
        m.needsUpdate = true;
      }
      if ('envMapIntensity' in m && !name.includes('Solar') && !name.includes('Gold') && !name.includes('BioWater')) {
        if (name.includes('BioPark') || name.includes('BioDome')) m.envMapIntensity = 0.16;
        else if (name.includes('Charcoal') || name.includes('Truss')) m.envMapIntensity = 0.50;
        else if (name.includes('Slate') || name.includes('Trim')) m.envMapIntensity = 0.72;
        else m.envMapIntensity = envIntensity;
      }
    });
  }

  #setupDeepSpace() {
    // 1. 高饱和太空歌剧双色体积星云天幕（约 68% 丝绒流光星云覆盖 + 32% 深邃暗蓝夜空衬托纯白舰体与神堡剪影）
    this.skyUniforms = {
      uColorA: { value: new THREE.Color(0.035, 0.20, 0.72) },   // 主星云色（如皇家钴蓝）
      uColorB: { value: new THREE.Color(0.045, 0.68, 0.76) },   // 副星云色（如流金青）
      uAccent: { value: new THREE.Color(0.88, 0.58, 0.16) },    // 星尘边缘金辉
      uAxis: { value: new THREE.Vector3(0.32, 0.74, -0.58).normalize() },
      uIntensity: { value: 1.0 },
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(26000, 56, 40),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform vec3 uColorA; uniform vec3 uColorB; uniform vec3 uAccent; uniform vec3 uAxis; uniform float uIntensity;
          varying vec3 vDir;
          float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
          float noise(vec3 p){
            vec3 i = floor(p); vec3 f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
          }
          float fbm(vec3 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.12;a*=0.5;} return v; }
          void main(){
            vec3 d = normalize(vDir);
            // 轻量化 3 阶域扭曲体积星云（大幅降低全屏像素开销，防 Windows TDR 卡死）
            float qx = fbm(d * 2.3);
            float qy = fbm(d * 2.3 + vec3(3.1, 1.7, 5.2));
            vec3 q = vec3(qx, qy, 0.5 * (qx + qy));
            float cloudMacro = fbm(d * 3.2 + q * 1.65);
            float cloudFine = fbm(d * 7.2 + q * 2.1);
            float planeDist = abs(dot(d, uAxis) + (q.x - 0.5) * 0.55);
            float ribbon = smoothstep(0.92, 0.06, planeDist);
            float cloudMask = smoothstep(0.30, 0.78, cloudMacro * 0.76 + ribbon * 0.42);
            float darkDust = smoothstep(0.52, 0.86, fbm(d * 8.6 - q * 1.4));

            vec3 deepNight = mix(vec3(0.0012, 0.0028, 0.0095), uColorA * 0.045, 0.55);
            vec3 nebCol = mix(uColorA * 0.24, uColorB * 0.34, smoothstep(0.28, 0.74, cloudFine + (q.y - 0.5) * 0.4));
            float goldRim = smoothstep(0.54, 0.82, cloudFine) * smoothstep(0.35, 0.72, cloudMacro) * (1.0 - darkDust * 0.6);
            nebCol += uAccent * goldRim * 0.26;
            nebCol *= (1.0 - darkDust * 0.68);

            // 电离发光星团亮核
            float coreGlow = pow(max(0.0, cloudMacro * ribbon), 3.2) * (1.0 - darkDust * 0.5) * 0.22;
            vec3 finalSky = deepNight + (nebCol * cloudMask + (uColorB + uAccent * 0.4) * coreGlow) * uIntensity;
            gl_FragColor = vec4(finalSky, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.skyDome = skyDome;
    this.scene.add(skyDome);

    // 2. Pinpoint High-Contrast Magnitude Starfield (1200 crisp stars, 92% tiny 1.0-1.8px pinpoints)
    const count = 1200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const palette = [[0.72, 0.86, 1.0], [0.96, 0.98, 1.0], [1.0, 0.92, 0.78], [1.0, 0.78, 0.62]];
    for (let i = 0; i < count; i += 1) {
      const r = 14000 + Math.random() * 7500;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(ph) * Math.cos(th);
      positions[i * 3 + 1] = r * Math.cos(ph);
      positions[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const c = palette[Math.floor(Math.random() * palette.length)];
      const isBright = i % 13 === 0;
      const br = isBright ? (0.85 + Math.random() * 0.15) : (0.28 + Math.random() * 0.42);
      colors[i * 3] = c[0] * br; colors[i * 3 + 1] = c[1] * br; colors[i * 3 + 2] = c[2] * br;
      sizes[i] = isBright ? (2.2 + Math.random() * 1.4) : (1.0 + Math.random() * 0.8);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.starfield = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: `attribute float aSize; varying vec3 vColor; void main(){ vColor = color; gl_PointSize = aSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vColor;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if(d > 1.0) discard;
          gl_FragColor = vec4(vColor, exp(-d * d * 5.2));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }));
    this.scene.add(this.starfield);

    // 3. 克制低曝光银灰折射跃迁场：稀疏细银线流束 + 折叠银灰空间折射隧道 + 通透折射清屏出场波纹
    const boltCount = 160;
    const boltGeo = new THREE.CylinderGeometry(0.014, 0.042, 16, 6, 1, true);
    boltGeo.rotateX(Math.PI / 2);
    this.warpBoltUniforms = { uOpacity: { value: 0 } };
    const boltMat = new THREE.ShaderMaterial({
      uniforms: this.warpBoltUniforms,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv; varying vec3 vCol;
        void main(){
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vCol = instanceColor;
          #else
            vCol = vec3(0.55, 0.62, 0.72);
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity; varying vec2 vUv; varying vec3 vCol;
        void main(){
          float head = smoothstep(0.0, 0.20, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
          float core = pow(head, 1.7);
          vec3 col = mix(vCol * 0.42, vec3(0.78, 0.85, 0.96), pow(head, 2.8));
          gl_FragColor = vec4(col, clamp(core * uOpacity * 0.52, 0.0, 0.58));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.warpBolts = new THREE.InstancedMesh(boltGeo, boltMat, boltCount);
    this.warpBoltData = [];
    const boltDummy = new THREE.Object3D();
    const boltPalette = [
      new THREE.Color(0.52, 0.58, 0.68),
      new THREE.Color(0.68, 0.74, 0.82),
      new THREE.Color(0.45, 0.56, 0.72),
      new THREE.Color(0.72, 0.68, 0.62),
    ];
    for (let i = 0; i < boltCount; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 5.5 + Math.pow(Math.random(), 0.78) * 34;
      const z = -150 + Math.random() * 210;
      const lenScale = 0.7 + Math.random() * 1.6;
      const speed = 165 + Math.random() * 135;
      this.warpBoltData.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, z, lenScale, speed });
      boltDummy.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, z);
      boltDummy.scale.set(1, 1, lenScale);
      boltDummy.updateMatrix();
      this.warpBolts.setMatrixAt(i, boltDummy.matrix);
      this.warpBolts.setColorAt(i, boltPalette[i % boltPalette.length]);
    }
    this.warpBolts.instanceMatrix.needsUpdate = true;
    if (this.warpBolts.instanceColor) this.warpBolts.instanceColor.needsUpdate = true;
    this.warpBolts.visible = false;
    this.scene.add(this.warpBolts);

    // 银灰空间折叠折射波隧道（暗底银灰纹理，杜绝炫光白雾）
    this.hyperspaceUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 } };
    this.hyperspaceTunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(44, 5.5, 250, 64, 1, true),
      new THREE.ShaderMaterial({
        uniforms: this.hyperspaceUniforms,
        transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uOpacity; varying vec2 vUv;
          float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          float noise(vec3 p){
            vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
          }
          float fbm(vec3 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){v+=a*noise(p);p*=2.05;a*=0.5;} return v; }
          void main(){
            float ang = vUv.x * 6.2831853 + uTime * 0.28;
            vec3 c1 = vec3(cos(ang) * 2.2, sin(ang) * 2.2, vUv.y * 10.0 - uTime * 6.0);
            float w = fbm(c1);
            float clouds = fbm(c1 * 1.5 + vec3(w * 2.0, -w * 1.4, -uTime * 2.8));
            float silk = smoothstep(0.42, 0.86, clouds);
            float ribbons = pow(smoothstep(0.60, 0.92, fbm(c1 * 2.8 + vec3(clouds * 2.2, 0.0, -uTime * 4.5))), 2.0);
            float depthFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
            vec3 shadowSlate = vec3(0.035, 0.045, 0.068);
            vec3 silverMist = vec3(0.24, 0.30, 0.38);
            vec3 silverEdge = vec3(0.72, 0.78, 0.88);
            vec3 col = mix(shadowSlate, silverMist, silk);
            col = mix(col, silverEdge, ribbons * 0.65);
            float alpha = clamp((0.14 + silk * 0.28 + ribbons * 0.42) * depthFade * uOpacity, 0.0, 0.62);
            gl_FragColor = vec4(col, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.hyperspaceTunnel.rotation.x = Math.PI / 2;
    this.hyperspaceTunnel.visible = false;
    this.scene.add(this.hyperspaceTunnel);

    // 远端温和银灰折射孔径（无死白爆闪）
    this.warpHorizonUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 } };
    this.warpHorizonCore = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.ShaderMaterial({
        uniforms: this.warpHorizonUniforms,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uOpacity; varying vec2 vUv;
          void main(){
            float r = length(vUv);
            float ang = atan(vUv.y, vUv.x) - uTime * 1.4;
            float ripples = 0.78 + 0.22 * sin(r * 22.0 - uTime * 6.0 + sin(ang * 4.0));
            float ring = exp(-abs(r - 0.22) * 16.0) * 0.72;
            float core = exp(-r * 6.5) * 0.48;
            float edge = smoothstep(1.0, 0.35, r);
            vec3 col = mix(vec3(0.28, 0.34, 0.44), vec3(0.84, 0.88, 0.94), clamp(core + ring, 0.0, 1.0));
            gl_FragColor = vec4(col, clamp((core + ring * ripples) * edge * uOpacity * 0.72, 0.0, 0.68));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.warpHorizonCore.visible = false;
    this.scene.add(this.warpHorizonCore);

    // 舰首银灰微折射激波壳
    this.warpBowUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 } };
    this.warpBowShock = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.ShaderMaterial({
        uniforms: this.warpBowUniforms,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec3 vN; varying vec2 vUv; void main(){ vN=normalize(normalMatrix*normal); vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uOpacity; varying vec3 vN; varying vec2 vUv;
          void main(){
            float vd = abs(dot(vN, vec3(0.0, 0.0, 1.0)));
            float rim = pow(1.0 - vd, 3.2);
            float ripple = 0.75 + 0.25 * sin(vUv.y * 24.0 - uTime * 14.0);
            float fadeTail = smoothstep(0.0, 0.45, vUv.y);
            vec3 col = mix(vec3(0.32, 0.44, 0.58), vec3(0.82, 0.88, 0.95), rim);
            gl_FragColor = vec4(col, clamp(rim * ripple * fadeTail * uOpacity * 0.42, 0.0, 0.48));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.warpBowShock.rotation.x = -Math.PI / 2;
    this.warpBowShock.scale.set(3.5, 4.6, 1.65);
    this.warpBowShock.position.set(0, 0.22, -0.4);
    this.warpBowShock.visible = false;
    this.shipGroup.add(this.warpBowShock);

    this.warpRimLight = new THREE.PointLight(0x94a3b8, 0, 48);
    this.warpRimLight.position.set(0, 3.5, -5.5);
    this.shipGroup.add(this.warpRimLight);

    this.warpRiftUniforms = { uTime: { value: 0 }, uCharge: { value: 0 } };
    this.warpRift = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 22),
      new THREE.ShaderMaterial({
        uniforms: this.warpRiftUniforms,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uCharge; varying vec2 vUv;
          void main(){
            float r = length(vUv);
            float ang = atan(vUv.y, vUv.x) + uTime * 3.0;
            float targetR = mix(0.65, 0.16, uCharge);
            float ring = exp(-abs(r - targetR) * 30.0) * (0.72 + 0.28 * sin(ang * 5.0));
            float subRing = exp(-abs(r - targetR * 1.38) * 38.0) * 0.45;
            float core = exp(-r * 16.0) * uCharge * 0.55;
            vec3 col = mix(vec3(0.32, 0.42, 0.56), vec3(0.86, 0.90, 0.96), clamp(ring + core, 0.0, 1.0));
            gl_FragColor = vec4(col, clamp((ring + subRing + core) * uCharge * 0.72, 0.0, 0.76));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.warpRift.visible = false;
    this.scene.add(this.warpRift);

    // 跃迁退出：向外扩散的银灰折射波纹面（中央率先通透露出受光巨星边缘与星环，外圈保留克制折射棱）
    this.warpExitUniforms = { uProgress: { value: 0 }, uTime: { value: 0 } };
    this.warpExitRing = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 46),
      new THREE.ShaderMaterial({
        uniforms: this.warpExitUniforms,
        transparent: true, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uProgress; uniform float uTime; varying vec2 vUv;
          void main(){
            float r = length(vUv);
            float ang = atan(vUv.y, vUv.x);
            float front = 0.08 + smoothstep(0.0, 1.0, uProgress) * 1.15;
            float rippleWave = sin((r - front) * 48.0 - uTime * 8.0 + sin(ang * 6.0) * 0.45);
            // 中央随 wave front 扩张瞬间清澈透出目的天体，波纹本身保持纤细低曝光银灰
            float clearedCenter = smoothstep(front - 0.06, front + 0.02, r);
            float veil = clearedCenter * smoothstep(1.0, 0.28, r) * (1.0 - smoothstep(0.55, 1.0, uProgress)) * 0.18;
            float mainRidge = exp(-abs(r - front) * 62.0) * (1.0 - smoothstep(0.68, 1.0, uProgress));
            float wakeRidge = exp(-abs(r - (front - 0.07)) * 70.0) * (0.65 + 0.35 * rippleWave) * (1.0 - smoothstep(0.55, 1.0, uProgress));
            vec3 darkVeil = vec3(0.05, 0.065, 0.085);
            vec3 silverPrism = mix(vec3(0.38, 0.46, 0.56), vec3(0.76, 0.82, 0.88), mainRidge);
            vec3 col = mix(darkVeil, silverPrism, clamp(mainRidge + wakeRidge * 0.65, 0.0, 1.0));
            float alpha = clamp(veil + mainRidge * 0.42 + wakeRidge * 0.20, 0.0, 0.52) * smoothstep(1.0, 0.84, r);
            gl_FragColor = vec4(col, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.warpExitRing.visible = false;
    this.scene.add(this.warpExitRing);

    // 宏观外界宇宙超高速视差窗景场（高铁窗外大尺度河外星系 / 星云 / 恒星系平稳掠过）
    this.warpCosmos = new WarpCosmosField(THREE);
    this.scene.add(this.warpCosmos.group);
  }

  #setupShipTools() {
    // 1px Razor-Sharp Pulse Ring for Scientific Sensor Scan (no solid cyan pizza wedge!)
    const segs = 96;
    const pts = [];
    for (let i = 0; i < segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    this.scanRing = new THREE.LineLoop(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 }),
    );
    this.scanRing.visible = false;
    this.scene.add(this.scanRing);

    // Conformal Deflector Shield Ripple (invisible unless triggered; thin rim only)
    this.shieldUniforms = { uPulse: { value: 0 }, uAmbientRim: { value: 0 }, uTime: { value: 0 } };
    this.shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 44, 32),
      new THREE.ShaderMaterial({
        uniforms: this.shieldUniforms,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
        vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(normalMatrix*normal); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uPulse; uniform float uAmbientRim; uniform float uTime; varying vec3 vN; varying vec3 vP;
          void main(){
            float vd = max(0.0, dot(vN, vec3(0.0, 0.0, 1.0)));
            float rim = pow(1.0 - vd, 4.5);
            float wave = exp(-abs(vP.z + 1.0 - (1.0 - uPulse) * 2.2) * 6.0) * step(0.01, uPulse);
            float hex = smoothstep(0.86, 0.98, abs(sin(vP.x*14.0) * sin(vP.y*14.0) * sin(vP.z*14.0 + uTime*2.0)));
            float a = rim * uAmbientRim * 0.08 + (wave * (0.4 + hex * 0.6) + rim * uPulse * 0.3) * uPulse;
            gl_FragColor = vec4(vec3(1.20, 0.59, 0.22), clamp(a, 0.0, 0.5));
          }
        `,
      }),
    );
    this.shieldMesh.scale.set(3.2, 1.35, 4.4);
    this.shieldMesh.position.set(0, 0.15, 0.35);
    this.shieldMesh.visible = false;
    this.shipGroup.add(this.shieldMesh);

    // 淡冰蓝短尾焰（外层羽流 + 紧凑高亮核，加入统一色调映射与色彩空间）
    this.plumeUniforms = { uPower: { value: 0.42 }, uTime: { value: 0 } };
    const outerPlumeMat = new THREE.ShaderMaterial({
      uniforms: this.plumeUniforms,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uPower; uniform float uTime; varying vec2 vUv;
        void main(){
          float along = vUv.y;
          float radial = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159), 1.8);
          float pulse = 0.88 + 0.12 * sin(uTime * 28.0 - along * 16.0);
          float lenFade = pow(max(0.0, 1.0 - along), 2.1);
          float a = lenFade * radial * uPower * pulse * 0.44;
          vec3 col = mix(vec3(0.24, 0.60, 0.92), vec3(0.70, 0.88, 1.08), 1.0 - along);
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.52));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const corePlumeMat = new THREE.ShaderMaterial({
      uniforms: this.plumeUniforms,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uPower; uniform float uTime; varying vec2 vUv;
        void main(){
          float along = vUv.y;
          float flicker = 0.90 + 0.10 * cos(uTime * 36.0 - along * 20.0);
          float core = exp(-abs(vUv.x - 0.5) * 7.2);
          float a = pow(max(0.0, 1.0 - along), 2.4) * core * uPower * flicker * 0.85;
          gl_FragColor = vec4(vec3(1.45, 0.91, 0.46), clamp(a, 0.0, 0.86));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const outerGeo = new THREE.ConeGeometry(0.24, 2.35, 16, 1, true);
    outerGeo.rotateX(Math.PI / 2);
    outerGeo.scale(1.38, 0.52, 1.0);
    outerGeo.translate(0, 0, 1.18);
    const coreGeo = new THREE.ConeGeometry(0.11, 1.65, 12, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.scale(1.42, 0.48, 1.0);
    coreGeo.translate(0, 0, 0.82);
    // 对齐新旗舰：左右翼尖上下双层四联扁平磁流体推进舱 + 舰尾中央双联主推进喷口（共 6 束向后喷射尾焰）
    const nozzleCoords = [
      [-1.748, 0.115, 4.18, 1.0],
      [1.748, 0.115, 4.18, 1.0],
    ];
    for (const [nx, ny, nz, nScale] of nozzleCoords) {
      const pOuter = new THREE.Mesh(outerGeo, outerPlumeMat);
      pOuter.position.set(nx, ny, nz);
      pOuter.scale.set(nScale, nScale, nScale);
      const pCore = new THREE.Mesh(coreGeo, corePlumeMat);
      pCore.position.set(nx, ny, nz);
      pCore.scale.set(nScale, nScale, nScale);
      this.shipGroup.add(pOuter, pCore);
      this.plumeMeshes.push(pOuter, pCore);
    }

    // 尾焰向后逸散等离子微粒（对齐翼尖四联与中央双喷口）
    const moteCount = 48;
    const motePos = new Float32Array(moteCount * 3);
    const moteAlpha = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i += 1) {
      const nSpec = nozzleCoords[i % nozzleCoords.length];
      const phase = (i / moteCount);
      motePos[i * 3] = nSpec[0] + (Math.random() - 0.5) * 0.22;
      motePos[i * 3 + 1] = nSpec[1] + (Math.random() - 0.5) * 0.12;
      motePos[i * 3 + 2] = nSpec[2] + 0.15 + phase * 4.4;
      moteAlpha[i] = 1 - phase;
      this.exhaustMoteData.push({
        side: nSpec[0],
        baseY: nSpec[1],
        baseZ: nSpec[2] + 0.15,
        phase,
        jitterX: (Math.random() - 0.5) * 0.20,
        jitterY: (Math.random() - 0.5) * 0.12,
        speed: 0.65 + Math.random() * 0.65,
      });
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    moteGeo.setAttribute('aLife', new THREE.BufferAttribute(moteAlpha, 1));
    this.exhaustMotes = new THREE.Points(
      moteGeo,
      new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: `attribute float aLife; varying float vLife; void main(){ vLife=aLife; gl_PointSize=mix(1.0, 2.5, aLife); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          varying float vLife;
          void main(){
            float d = length(gl_PointCoord - 0.5) * 2.0;
            if (d > 1.0) discard;
            gl_FragColor = vec4(0.55, 0.94, 1.35, exp(-d * d * 4.5) * vLife * 0.58);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.shipGroup.add(this.exhaustMotes);

    // 稀疏有组织的微缩航行灯：对齐分叉剑尖、翼端折翼与尾喷管上方
    const strobeSpecs = [
      { pos: [-3.08, -0.36, 2.75], color: new THREE.Color(1.55, 0.36, 0.28), phase: 0.0, size: 0.034 },
      { pos: [3.08, -0.36, 2.75], color: new THREE.Color(0.45, 1.45, 0.82), phase: 0.0, size: 0.034 },
      { pos: [-0.22, 0.05, -5.55], color: new THREE.Color(0.65, 1.38, 1.65), phase: 1.5, size: 0.026 },
      { pos: [0.22, 0.05, -5.55], color: new THREE.Color(0.65, 1.38, 1.65), phase: 1.5, size: 0.026 },
      { pos: [0.0, 1.02, 1.12], color: new THREE.Color(1.45, 1.50, 1.60), phase: 3.14, size: 0.032 },
      { pos: [-2.85, 0.34, 2.90], color: new THREE.Color(1.05, 1.28, 1.55), phase: 0.8, size: 0.024 },
      { pos: [2.85, 0.34, 2.90], color: new THREE.Color(1.05, 1.28, 1.55), phase: 0.8, size: 0.024 },
    ];
    for (const st of strobeSpecs) {
      const mat = new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.78 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(st.size, 8, 8), mat);
      bulb.position.set(...st.pos);
      this.shipGroup.add(bulb);
      this.navStrobes.push({ mat, phase: st.phase, steady: st.size < 0.03 });
    }

    // 近景与中景视差微尘（极其克制稀疏，为移动镜头提供空间深浅参考）
    const pDustCount = 110;
    const pDustPos = new Float32Array(pDustCount * 3);
    const pDustSizes = new Float32Array(pDustCount);
    this.parallaxDustBase = [];
    for (let i = 0; i < pDustCount; i += 1) {
      const x = (Math.random() - 0.5) * 140;
      const y = (Math.random() - 0.5) * 76;
      const z = -120 + Math.random() * 170;
      pDustPos[i * 3] = x;
      pDustPos[i * 3 + 1] = y;
      pDustPos[i * 3 + 2] = z;
      pDustSizes[i] = 0.9 + Math.random() * 1.4;
      this.parallaxDustBase.push({ x, y, z, drift: 0.15 + Math.random() * 0.35 });
    }
    const pDustGeo = new THREE.BufferGeometry();
    pDustGeo.setAttribute('position', new THREE.BufferAttribute(pDustPos, 3));
    pDustGeo.setAttribute('aSize', new THREE.BufferAttribute(pDustSizes, 1));
    this.parallaxDust = new THREE.Points(
      pDustGeo,
      new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: `attribute float aSize; void main(){ gl_PointSize = aSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          void main(){
            float d = length(gl_PointCoord - 0.5) * 2.0;
            if (d > 1.0) discard;
            gl_FragColor = vec4(0.58, 0.66, 0.78, exp(-d * d * 5.2) * 0.24);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    this.scene.add(this.parallaxDust);

    // Phaser Beam
    const pGeo = new THREE.CylinderGeometry(0.07, 0.12, 140, 12);
    pGeo.rotateX(Math.PI / 2);
    pGeo.translate(0, 0, -72);
    this.phaserBeam = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.85, 0.25), transparent: true, opacity: 0 }));
    this.phaserBeam.visible = false;
    this.shipGroup.add(this.phaserBeam);
  }

  #loadFleetAssets() {
    const loader = getSharedGLTFLoader();
    if (this.starshipUrl) {
      loader.load(this.starshipUrl, (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(1.22);
        this.quasicrystalCoreParts = {};
        this.starshipCoreGlowMats = [];
        this.starshipRibbonMats = [];
        this.starshipRibbons = [];
        const ribbonPivot = new THREE.Group();
        ribbonPivot.name = 'Starship_RibbonPivot';
        model.add(ribbonPivot);
        this.starshipRingPivot = ribbonPivot;
        model.traverse((o) => {
          if (o.name && o.name.startsWith('Starship_Ribbon_')) {
            this.starshipRibbons.push(o);
          } else if (o.name === 'Core_Shell_Outer') this.quasicrystalCoreParts.outer = o;
          else if (o.name === 'Core_Star_Mid') this.quasicrystalCoreParts.mid = o;
          else if (o.name === 'Core_Star_Inner') this.quasicrystalCoreParts.inner = o;
          else if (o.name === 'Core_Singularity') this.quasicrystalCoreParts.singularity = o;
          else if (o.name === 'Core_Rays') this.quasicrystalCoreParts.rays = o;
          else if (o.name === 'Core_IonGimbal_A') this.quasicrystalCoreParts.gimbalA = o;
          else if (o.name === 'Core_IonGimbal_B') this.quasicrystalCoreParts.gimbalB = o;

          if (o.isMesh && o.material) {
            const mName = o.material.name || '';
            const isRibbonMesh = Boolean(o.name && o.name.startsWith('Starship_Ribbon_'));
            if (isRibbonMesh || mName.includes('Starship_PearlSilk')) {
              // 终极雕塑版：拉丝香槟铂金白玉 + 局部 3 处渐隐发光测地线花簇 + 锐利香槟金逆光切边
              const mat = o.material.clone();
              mat.color = new THREE.Color(0xebe3d7);
              mat.metalness = 0.46;
              mat.roughness = 0.24;
              mat.envMapIntensity = 1.75;
              // 清除满圈均匀自发光贴图，全权交由局部 3 处花簇 Shader 控制 75-80% 干净留白
              mat.emissiveMap = null;
              mat.emissive = new THREE.Color(0x000000);
              mat.emissiveIntensity = 0.0;
              mat.onBeforeCompile = (shader) => {
                shader.vertexShader = shader.vertexShader
                  .replace(
                    '#include <common>',
                    `#include <common>
                    varying vec2 vRibbonUv;`,
                  )
                  .replace(
                    '#include <uv_vertex>',
                    `#include <uv_vertex>
                    vRibbonUv = uv;`,
                  );
                shader.fragmentShader = shader.fragmentShader
                  .replace(
                    '#include <common>',
                    `#include <common>
                    varying vec2 vRibbonUv;`,
                  )
                  .replace(
                    '#include <dithering_fragment>',
                    `
                    // 1) 沿环向极细腻金属拉丝微纹（告别塑料陶瓷感）
                    float brushCoarse = sin(vRibbonUv.y * 260.0 + sin(vRibbonUv.x * 42.0) * 1.4) * 0.5 + 0.5;
                    float brushFine = sin(vRibbonUv.y * 620.0) * 0.5 + 0.5;
                    float brushFactor = mix(0.955, 1.045, brushCoarse * 0.65 + brushFine * 0.35);
                    gl_FragColor.rgb *= brushFactor;

                    // 2) 局部 3 处对称渐隐发光测地线花簇（Controlled Density Gradient，75-80% 保持纯净拉丝铂金留白）
                    float u3 = fract(vRibbonUv.x * 3.0 + 0.5) - 0.5;
                    float distU = abs(u3);
                    float edgeV = 1.0 - abs(vRibbonUv.y - 0.5) * 2.0;
                    float clusterMask = exp(-pow(distU / 0.065, 2.0)) * smoothstep(0.08, 0.45, edgeV);

                    vec2 gUv = vec2(vRibbonUv.x * 78.0, vRibbonUv.y * 12.0);
                    float d1 = abs(fract(gUv.x + gUv.y) - 0.5);
                    float d2 = abs(fract(gUv.x - gUv.y) - 0.5);
                    float lineMain = smoothstep(0.052, 0.010, min(d1, d2));
                    float d1s = abs(fract((gUv.x + gUv.y) * 2.0) - 0.5);
                    float d2s = abs(fract((gUv.x - gUv.y) * 2.0) - 0.5);
                    float lineSub = smoothstep(0.042, 0.008, min(d1s, d2s)) * 0.52;
                    float nodeSpark = exp(-pow(length(vec2(d1, d2)) / 0.085, 2.0)) * 0.82;
                    float centerGlow = exp(-pow(distU / 0.022, 2.0)) * exp(-pow((vRibbonUv.y - 0.5) / 0.16, 2.0)) * 0.68;
                    vec3 latticeCol = vec3(1.0, 0.88, 0.62) * (lineMain * 1.38 + lineSub + nodeSpark)
                                    + vec3(1.0, 0.96, 0.84) * centerGlow;
                    gl_FragColor.rgb += latticeCol * clusterMask * 1.15;

                    // 3) 暗部深空冷蓝金属反射 + 锐利温暖香槟金逆光边缘高光
                    vec3 ribN = normalize(vNormal);
                    vec3 ribV = normalize(vViewPosition);
                    float ndv = clamp(abs(dot(ribN, ribV)), 0.0, 1.0);
                    float warmRim = pow(1.0 - ndv, 3.6);
                    float razorRim = pow(1.0 - ndv, 7.2);
                    vec3 coolMetalRefl = vec3(0.11, 0.21, 0.35) * pow(1.0 - ndv, 1.8) * 0.24;
                    vec3 warmGoldRim = vec3(1.0, 0.86, 0.58) * (warmRim * 0.66 + razorRim * 0.92);
                    gl_FragColor.rgb += coolMetalRefl + warmGoldRim;
                    #include <dithering_fragment>
                    `,
                  );
              };
              mat.customProgramCacheKey = () => 'Starship_BrushedPlatinum_Cluster_v2';
              o.material = mat;
              this.starshipRibbonMats.push(mat);
              this.warpGlowMats.push(mat);
            } else if (mName.includes('CoreGlow') || mName.includes('RayGlow') || mName.includes('IonGlow')) {
              const isSingularity = o.name === 'Core_Singularity';
              o.material.emissiveIntensity = isSingularity ? 1.95 : 2.25;
              this.starshipCoreGlowMats.push(o.material);
              this.warpGlowMats.push(o.material);
            } else if (mName.includes('GoldFrame') || o.name === 'Core_Shell_Outer' || o.name === 'Core_Star_Mid' || o.name === 'Core_Star_Inner') {
              o.material.color = new THREE.Color(0xffe5ae);
              o.material.emissive = new THREE.Color(0xffcf72);
              o.material.emissiveIntensity = 1.55;
              o.material.metalness = 0.72;
              o.material.roughness = 0.18;
              this.starshipCoreGlowMats.push(o.material);
            }
          }
        });
        for (const rib of this.starshipRibbons) {
          ribbonPivot.add(rib);
        }

        // Radiant 8-point golden starflare at the center of the quasicrystal starship (matches reference 7)
        const sfCanv = document.createElement('canvas');
        sfCanv.width = 256;
        sfCanv.height = 256;
        const sctx = sfCanv.getContext('2d');
        const sg = sctx.createRadialGradient(128, 128, 2, 128, 128, 92);
        sg.addColorStop(0.0, 'rgba(255,255,248,1.0)');
        sg.addColorStop(0.16, 'rgba(255,232,168,0.86)');
        sg.addColorStop(0.44, 'rgba(255,190,92,0.22)');
        sg.addColorStop(0.76, 'rgba(255,160,50,0.03)');
        sg.addColorStop(1.0, 'rgba(255,160,50,0.0)');
        sctx.fillStyle = sg;
        sctx.fillRect(0, 0, 256, 256);
        sctx.save();
        sctx.translate(128, 128);
        for (let k = 0; k < 4; k += 1) {
          sctx.rotate(Math.PI / 4);
          const lg = sctx.createLinearGradient(-104, 0, 104, 0);
          lg.addColorStop(0.0, 'rgba(255,220,140,0)');
          lg.addColorStop(0.46, 'rgba(255,242,195,0.68)');
          lg.addColorStop(0.5, 'rgba(255,255,250,0.98)');
          lg.addColorStop(0.54, 'rgba(255,242,195,0.68)');
          lg.addColorStop(1.0, 'rgba(255,220,140,0)');
          sctx.fillStyle = lg;
          sctx.fillRect(-104, k % 2 === 0 ? -2.2 : -1.1, 208, k % 2 === 0 ? 4.4 : 2.2);
        }
        sctx.restore();
        const sfTex = new THREE.CanvasTexture(sfCanv);
        sfTex.colorSpace = THREE.SRGBColorSpace;
        const coreFlare = new THREE.Sprite(new THREE.SpriteMaterial({
          map: sfTex,
          color: 0xffe8b2,
          transparent: true,
          opacity: 0.76,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }));
        coreFlare.scale.set(1.18, 1.18, 1);
        model.add(coreFlare);
        this.starshipCoreFlare = coreFlare;

        // 12颗极细准晶星核尖角顶点璀璨微星芒（静止核心上做柔和星辰微闪呼吸）
        this.starshipVertexFlares = [];
        const phiG = (1 + Math.sqrt(5)) / 2;
        const rawIcoVerts = [
          [-1, phiG, 0], [1, phiG, 0], [-1, -phiG, 0], [1, -phiG, 0],
          [0, -1, phiG], [0, 1, phiG], [0, -1, -phiG], [0, 1, -phiG],
          [phiG, 0, -1], [phiG, 0, 1], [-phiG, 0, -1], [-phiG, 0, 1],
        ];
        const normFactor = Math.hypot(1, phiG);
        for (let vi = 0; vi < rawIcoVerts.length; vi += 1) {
          const [vx, vy, vz] = rawIcoVerts[vi];
          const vFlare = new THREE.Sprite(new THREE.SpriteMaterial({
            map: sfTex,
            color: 0xffe9b5,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }));
          vFlare.position.set((vx / normFactor) * 0.68, (vy / normFactor) * 0.68, (vz / normFactor) * 0.68);
          vFlare.scale.set(0.28, 0.28, 1);
          model.add(vFlare);
          this.starshipVertexFlares.push({ sprite: vFlare, phase: vi * 0.55 });
        }

        // 细腻金色星尘流光尾迹（替代生硬锥刺，静止/低速自动隐去，保持三叶对称完美轮廓）
        const wakeCount = 36;
        const wakePos = new Float32Array(wakeCount * 3);
        const wakeData = [];
        for (let wi = 0; wi < wakeCount; wi += 1) {
          const ph = wi / wakeCount;
          wakeData.push({ phase: ph, rad: 0.25 + (wi % 3) * 0.35, ang: (wi * 2.39996) });
          wakePos[wi * 3] = Math.cos(wi * 2.4) * 0.25;
          wakePos[wi * 3 + 1] = Math.sin(wi * 2.4) * 0.25;
          wakePos[wi * 3 + 2] = 1.0 + ph * 3.4;
        }
        const wakeGeo = new THREE.BufferGeometry();
        wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3));
        const wakeMat = new THREE.PointsMaterial({
          size: 0.16,
          map: sfTex,
          color: 0xffe09a,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        this.starshipDustWake = new THREE.Points(wakeGeo, wakeMat);
        this.starshipDustWakeData = wakeData;
        model.add(this.starshipDustWake);
        this.starshipWakeCone = null;

        this.carrierModel = model;
        this.shipGroup.add(model);
      });
    }
    if (this.colonyFleetUrl) {
      loader.load(this.colonyFleetUrl, (gltf) => {
        const sceneRoot = gltf.scene;
        const info = this.#applyElysanthemDialect(sceneRoot, { pearlEmissive: 1.12, pearlEnv: 1.48 });
        this.colonyFleetTemplates = {
          shuttle: sceneRoot.getObjectByName('Fleet_Shuttle'),
          cargo: sceneRoot.getObjectByName('Fleet_Cargo'),
          tug: sceneRoot.getObjectByName('Fleet_Tug'),
        };
        this.celestialAssetReport.colonyFleet = {
          loaded: true,
          meshes: info.meshCount,
          materials: info.materials,
          parts: Object.entries(this.colonyFleetTemplates).filter(([, v]) => Boolean(v)).map(([k]) => k),
        };
        this.#populateColonyTraffic();
      });
    }
    if (this.frigateUrl) {
      loader.load(this.frigateUrl, (gltf) => {
        const patrol = gltf.scene;
        const info = this.#applyElysanthemDialect(patrol, { pearlEmissive: 1.14, pearlEnv: 1.50 });
        this.celestialAssetReport.escortFrigate = {
          loaded: true,
          meshes: info.meshCount,
          materials: info.materials,
        };
        this.patrolTemplate = patrol;
        this.#populateColonyTraffic();
      });
    }
  }

  #createRestrainedNebula(pos, tintA, tintB, scale = [340, 210]) {
    const uTime = { value: 0 };
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(scale[0], scale[1]),
      new THREE.ShaderMaterial({
        uniforms: { uTime, uA: { value: new THREE.Color(tintA) }, uB: { value: new THREE.Color(tintB) } },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
          float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.08;a*=0.5;} return v; }
          void main(){
            vec2 p = (vUv - 0.5) * 3.6;
            vec2 q = vec2(fbm(p + uTime * 0.01), fbm(p + vec2(5.2, 1.3)));
            vec2 r = vec2(fbm(p + 2.8 * q + vec2(1.7, 9.2)), q.y);
            float f = fbm(p + 2.4 * r);
            float edgeFade = smoothstep(1.0, 0.28, length(vUv - 0.5) * 2.0);
            float ridge = smoothstep(0.42, 0.86, f) * (1.0 - smoothstep(0.55, 0.90, q.x) * 0.65);
            vec3 col = mix(uA, uB, clamp(r.x * 1.1, 0.0, 1.0));
            gl_FragColor = vec4(col * 0.45, clamp(ridge * edgeFade * 0.42, 0.0, 0.45));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    mesh.position.set(...pos);
    this.systemGroup.add(mesh);
    this.animatedObjects.push({ uniformTime: uTime });
  }

  #createSubtleDustLane() {
    // 极低对比斜向深空星尘带（仅作氛围衬托，保留纯黑空域，绝不发灰洗白）
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 145),
      new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
          float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.08;a*=0.5;} return v; }
          void main(){
            vec2 p = (vUv - 0.5) * vec2(4.2, 1.6);
            float coreBand = exp(-pow((vUv.y - 0.5) * 4.2, 2.0));
            float dust = fbm(p * 1.8 + vec2(fbm(p * 0.9) * 1.4, 0.0));
            float rift = 1.0 - smoothstep(0.42, 0.68, fbm(p * 3.1 + vec2(2.4, 1.1))) * 0.65;
            float fadeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
            float lum = coreBand * fadeX * smoothstep(0.28, 0.82, dust) * rift;
            vec3 col = mix(vec3(0.032, 0.044, 0.072), vec3(0.11, 0.14, 0.20), lum);
            gl_FragColor = vec4(col * 0.28, clamp(lum * 0.30, 0.0, 0.26));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    mesh.position.set(-45, 22, -410);
    mesh.rotation.z = 0.34;
    this.systemGroup.add(mesh);
  }

  #buildStarMesh(radius, starColorHex, coronaColorHex, pos, opticalOnly = false) {
    if (opticalOnly) {
      // 克制局部恒星光学眩光（极小炽白核 + 紧致暖琥珀晕，绝不漫射遮盖环影与船体对比）
      const glare = new THREE.Mesh(
        new THREE.PlaneGeometry(110, 110),
        new THREE.ShaderMaterial({
          uniforms: { uWarm: { value: new THREE.Color(coronaColorHex) }, uCore: { value: new THREE.Color(starColorHex) } },
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform vec3 uWarm; uniform vec3 uCore; varying vec2 vUv;
            void main(){
              float d = length(vUv);
              float core = exp(-d * 18.0) * 2.15;
              float halo = exp(-d * 6.5) * 0.52;
              float diag = exp(-abs(vUv.y + vUv.x * 0.42) * 20.0) * exp(-d * 4.2) * 0.16;
              float veil = exp(-d * 3.8) * 0.008;
              float fade = smoothstep(1.0, 0.22, d);
              vec3 warmGold = pow(uWarm, vec3(1.35)) * vec3(1.18, 0.88, 0.52);
              vec3 coreCol = pow(uCore, vec3(1.15)) * 1.65;
              vec3 col = warmGold * (halo + diag + veil) + coreCol * core;
              gl_FragColor = vec4(col * fade, clamp((core + halo + diag + veil) * fade, 0.0, 0.96));
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      glare.position.copy(pos);
      this.systemGroup.add(glare);
      this.animatedObjects.push({ obj: glare, billboard: true });
      if (!this.primaryStarCoronas) this.primaryStarCoronas = [];
      this.primaryStarCoronas.push({ mesh: glare, pos: pos.clone(), baseSize: 110, isOptical: true });
      return;
    }

    // 对流米粒与黑子细节 + 物理级临边昏暗（补齐统一 ToneMapping 与 sRGB，彻底告别死白塑料大球）
    const starU = { uTime: { value: 0 }, uColorA: { value: new THREE.Color(starColorHex) }, uColorB: { value: new THREE.Color(coronaColorHex) } };
    const starMesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 64, 48),
      new THREE.ShaderMaterial({
        uniforms: starU,
        vertexShader: `varying vec3 vN; varying vec3 vPos; void main(){ vN=normalize(normalMatrix*normal); vPos=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; varying vec3 vN; varying vec3 vPos;
          float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
          float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
          float fbm(vec3 p){ float v=0.0,a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.22;a*=0.5;} return v; }
          void main(){
            vec3 qPos = vPos * 7.2 + vec3(fbm(vPos * 10.5 + uTime * 0.03) * 1.25);
            float plasma = fbm(qPos) * 0.68 + noise(vPos * 34.0 - uTime * 0.06) * 0.32;
            float spots = smoothstep(0.60, 0.80, fbm(vPos * 4.8 - uTime * 0.015));
            float vd = max(0.0, dot(vN, vec3(0, 0, 1)));
            vec3 cA = pow(max(uColorA, vec3(0.0)), vec3(1.5));
            vec3 cB = pow(max(uColorB, vec3(0.0)), vec3(1.65));
            vec3 hdrCore = mix(cA, vec3(1.0, 0.94, 0.80), 0.38) * 1.38;
            vec3 midFlame = mix(cB * 1.15, cA * 0.92, 0.52);
            vec3 limb = cB * 0.42;
            float centerWeight = pow(vd, 1.35);
            vec3 baseSolar = mix(limb, midFlame, smoothstep(0.0, 0.45, vd));
            baseSolar = mix(baseSolar, hdrCore, centerWeight);
            vec3 col = baseSolar * (0.58 + 0.72 * plasma) * (1.0 - spots * 0.68);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    starMesh.position.copy(pos);
    this.systemGroup.add(starMesh);
    this.animatedObjects.push({ uniformTime: starU.uTime });

    // 动态太阳耀斑磁拱（3 道贴近恒星临边缓慢脉动的等离子日珥拱环）
    const flareU = { uTime: { value: 0 }, uColor: { value: new THREE.Color(coronaColorHex) } };
    const flareMat = new THREE.ShaderMaterial({
      uniforms: flareU,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
        void main(){
          float archFade = sin(vUv.x * 3.1415926);
          float pulse = 0.58 + 0.42 * sin(uTime * 1.45 + vUv.x * 9.0);
          float core = smoothstep(0.0, 0.5, 1.0 - abs(vUv.y - 0.5) * 2.0);
          vec3 col = mix(uColor, vec3(1.0, 0.92, 0.72), core * 0.65) * 1.35;
          gl_FragColor = vec4(col, clamp(archFade * core * pulse * 0.58, 0.0, 0.75));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const flarePivot = new THREE.Group();
    flarePivot.position.copy(pos);
    const flareAngles = [
      { az: 0.4, el: 0.25, tilt: 0.3, scale: 0.36 },
      { az: 2.55, el: -0.35, tilt: -0.4, scale: 0.42 },
      { az: 4.5, el: 0.18, tilt: 0.55, scale: 0.32 },
    ];
    for (const fa of flareAngles) {
      const loopMesh = new THREE.Mesh(
        new THREE.TorusGeometry(radius * fa.scale, radius * 0.026, 8, 36, Math.PI),
        flareMat,
      );
      const holder = new THREE.Group();
      holder.rotation.set(fa.el, fa.az, fa.tilt);
      loopMesh.position.set(radius * 0.94, 0, 0);
      loopMesh.rotation.z = -Math.PI * 0.5;
      holder.add(loopMesh);
      flarePivot.add(holder);
    }
    this.systemGroup.add(flarePivot);
    this.animatedObjects.push({ obj: flarePivot, rotY: 0.045, uniformTime: flareU.uTime });

    // 柔顺日冕耀晕与细锐光学衍射条纹（统一 ToneMapping，防强光剪裁硬圆边）
    const coronaSize = radius * 6.0;
    const corona = new THREE.Mesh(
      new THREE.PlaneGeometry(coronaSize, coronaSize),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(coronaColorHex) }, uCore: { value: new THREE.Color(starColorHex) } },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 uColor; uniform vec3 uCore; varying vec2 vUv;
          void main(){
            float d = length(vUv);
            float radial = exp(-d * 4.2) * 0.58 + 0.28 / (1.0 + d * d * 36.0);
            float spikeH = exp(-abs(vUv.y) * 95.0) * exp(-abs(vUv.x) * 4.2) * 0.85;
            float spikeV = exp(-abs(vUv.x) * 110.0) * exp(-abs(vUv.y) * 5.8) * 0.45;
            float fade = smoothstep(1.0, 0.28, d);
            vec3 cWarm = pow(max(uColor, vec3(0.0)), vec3(1.4));
            vec3 cCore = pow(max(uCore, vec3(0.0)), vec3(1.2));
            vec3 col = mix(cWarm, cCore, exp(-d * 5.2));
            gl_FragColor = vec4(col * 0.92, clamp((radial * 0.72 + spikeH + spikeV) * fade, 0.0, 0.88));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    corona.position.copy(pos);
    this.systemGroup.add(corona);
    if (!this.primaryStarCoronas) this.primaryStarCoronas = [];
    this.primaryStarCoronas.push({ mesh: corona, pos: pos.clone(), baseSize: coronaSize });
  }

  #buildMegaStation(spec) {
    const group = new THREE.Group();
    const spinGroup = new THREE.Group();
    const isColonyCity = spec.id === 'imp-station';
    const isOutpost = Boolean(spec.isOutpost);
    if (isColonyCity) {
      // 俯仰立体倾角：一眼完整俯瞰中央碧蓝水景环、高耸白金双峰主塔、五条摩天楼灯海悬臂与外圈悬浮分节护盾环
      spinGroup.rotation.set(0.32, -0.22, 0.03);
      this.colonyStationSpinGroup = spinGroup;
    } else if (isOutpost) {
      spinGroup.rotation.set(0.18, 0.42, -0.14);
    } else {
      spinGroup.rotation.set(0.14, 0.16, -0.04);
    }
    group.add(spinGroup);

    const cityScale = isColonyCity ? 3.2 : (isOutpost ? 2.55 : 2.8);
    const assetUrl = isOutpost && this.outpostUrl ? this.outpostUrl : this.stationUrl;

    if (assetUrl) {
      getSharedGLTFLoader().load(assetUrl, (gltf) => {
        gltf.scene.scale.setScalar(cityScale);
        const info = this.#applyElysanthemDialect(gltf.scene, {
          pearlEmissive: isColonyCity ? 1.08 : 1.16,
          pearlEnv: 1.52,
        });
        spinGroup.add(gltf.scene);
        // 若存在封闭式离心重力居住外环，接入缓慢稳定自转动画（中心五悬臂与船坞泊位保持静止不动）
        const centrifugeRing = gltf.scene.getObjectByName('Centrifuge_Habitat_Ring');
        if (centrifugeRing) {
          this.animatedObjects.push({ obj: centrifugeRing, rotY: 0.045 });
        }
        if (isOutpost) {
          this.celestialAssetReport.researchOutpost = {
            loaded: true,
            meshes: info.meshCount,
            materials: info.materials,
          };
        } else {
          this.celestialAssetReport.atlasStation = {
            loaded: true,
            meshes: info.meshCount,
            materials: info.materials,
            hasCentrifugeRing: Boolean(centrifugeRing),
          };
        }
      });
    }

    if (isColonyCity) {
      // 局部工作照明灯（不洗白深空，仅按功能照亮深空泊位内部结构、外缘货港作业台与中心广场暗侧）
      const berthWorkLight = new THREE.PointLight(0xffedd5, 2.8, 125, 1.4);
      berthWorkLight.position.set(0, -14.5, 42.0);
      spinGroup.add(berthWorkLight);

      const cargoWorkLight = new THREE.PointLight(0xfef3c7, 2.4, 105, 1.4);
      cargoWorkLight.position.set(48.0, 14.0, -8.0);
      spinGroup.add(cargoWorkLight);

      const plazaRimLight = new THREE.PointLight(0x38bdf8, 2.2, 150, 1.3);
      plazaRimLight.position.set(0.0, 22.0, 18.0);
      spinGroup.add(plazaRimLight);

      // Mass Relay 风格发光六边形几何引导门框阵列（部署于深空主出港航道与左翼客运进港走廊）
      const hexPts = [];
      for (let hi = 0; hi < 6; hi += 1) {
        const ha = (hi / 6) * Math.PI * 2;
        hexPts.push(new THREE.Vector3(Math.cos(ha) * 12.5, Math.sin(ha) * 5.8, 0));
      }
      const relayHexGeo = new THREE.BufferGeometry().setFromPoints(hexPts);
      for (let g = 0; g < 4; g += 1) {
        const gMat = new THREE.LineBasicMaterial({
          color: g % 2 === 0 ? 0x38bdf8 : 0x7dd3fc,
          transparent: true,
          opacity: 0.72 - g * 0.11,
        });
        const gateLoop = new THREE.LineLoop(relayHexGeo, gMat);
        gateLoop.position.set(0, -6.4 * cityScale, (17.8 + g * 5.2) * cityScale);
        spinGroup.add(gateLoop);
      }
      const paxHexPts = hexPts.map((p) => new THREE.Vector3(p.x * 0.36, p.y * 0.42, 0));
      const paxHexGeo = new THREE.BufferGeometry().setFromPoints(paxHexPts);
      for (let pg = 0; pg < 3; pg += 1) {
        const pLoop = new THREE.LineLoop(paxHexGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 - pg * 0.14 }));
        pLoop.position.set((-12.5 - pg * 2.4) * cityScale, 2.0 * cityScale, (5.8 + pg * 3.2) * cityScale);
        pLoop.lookAt((-22.0) * cityScale, 2.0 * cityScale, 16.0 * cityScale);
        spinGroup.add(pLoop);
      }

      // 五悬臂峡谷高密度双向穿梭光流（60 艘冷青×暖金高速流光艇沿 5 条放射状城市天际线往返）
      const skyCarGeo = new THREE.BoxGeometry(0.18, 0.12, 0.95);
      const carMatCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.55, 2.25) });
      const carMatGold = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.20, 1.55, 0.55) });
      const wardDegs = [18, 90, 162, 234, 306];
      const pitchRad = (27 * Math.PI) / 180;
      for (let i = 0; i < 60; i += 1) {
        const inbound = i % 2 === 0;
        const car = new THREE.Mesh(skyCarGeo, inbound ? carMatCyan : carMatGold);
        const wIdx = i % 5;
        const az = (wardDegs[wIdx] * Math.PI) / 180;
        // Blender (x, y, z) -> Three.js (x, z, -y)
        const dirX = Math.cos(az) * Math.cos(pitchRad);
        const dirY = Math.sin(pitchRad);
        const dirZ = -Math.sin(az) * Math.cos(pitchRad);
        const tanX = -Math.sin(az);
        const tanZ = -Math.cos(az);
        spinGroup.add(car);
        this.shuttleTracks.push({
          mesh: car,
          citadelWard: true,
          phase: (i / 60 + wIdx * 0.17) % 1.0,
          speed: (inbound ? -1 : 1) * (0.16 + (i % 4) * 0.035),
          laneOffset: (inbound ? 0.85 : -0.85) * cityScale,
          originX: Math.cos(az) * 4.5 * cityScale,
          originY: -1.6 * cityScale,
          originZ: -Math.sin(az) * 4.5 * cityScale,
          dirX: dirX * 13.2 * cityScale,
          dirY: dirY * 13.2 * cityScale,
          dirZ: dirZ * 13.2 * cityScale,
          tanX,
          tanZ,
        });
      }

      // 交通群组直接挂载到 spinGroup 下（缩放为 cityScale，保证航线坐标与各接口开口 100% 精准咬合）
      this.trafficGroup = new THREE.Group();
      this.trafficGroup.scale.setScalar(cityScale);
      spinGroup.add(this.trafficGroup);

      // 根据城市实际世界变换矩阵计算旗舰深空泊位坐标与出港净空矢量
      group.position.set(...spec.pos);
      group.updateMatrixWorld(true);
      const localBerthOrigin = new THREE.Vector3(0, -6.4 * cityScale, 12.6 * cityScale);
      const localBerthFwd = new THREE.Vector3(0, 0, 1);
      const localBerthUp = new THREE.Vector3(0, 1, 0);
      const localBerthRight = new THREE.Vector3(1, 0, 0);
      spinGroup.updateMatrixWorld(true);
      const worldMat = spinGroup.matrixWorld;
      const normalMat = new THREE.Matrix3().getNormalMatrix(worldMat);

      this.undockState.berthOrigin.copy(localBerthOrigin).applyMatrix4(worldMat);
      this.undockState.berthFwd.copy(localBerthFwd).applyMatrix3(normalMat).normalize();
      this.undockState.berthUp.copy(localBerthUp).applyMatrix3(normalMat).normalize();
      this.undockState.berthRight.copy(localBerthRight).applyMatrix3(normalMat).normalize();

      this.#populateColonyTraffic();
    } else if (spec.showHoloGates !== false) {
      // Holographic Docking Approach Gates flanking Station Drydock Bays
      const gateFramePts = [
        new THREE.Vector3(-1.4, -0.75, 0),
        new THREE.Vector3(1.4, -0.75, 0),
        new THREE.Vector3(1.4, 0.75, 0),
        new THREE.Vector3(-1.4, 0.75, 0),
      ];
      const holoGeo = new THREE.BufferGeometry().setFromPoints(gateFramePts);
      for (let g = 0; g < 6; g += 1) {
        const holoMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 - g * 0.05 });
        const gateL = new THREE.LineLoop(holoGeo, holoMat);
        gateL.position.set(16 + g * 5.8, -1.5, 16 + g * 4.2);
        gateL.lookAt(36, -5, 34);
        spinGroup.add(gateL);
      }

      // Dual-Lane High-Density Shuttle Traffic Streamlights (36 inbound Cyan + outbound Warm Gold crafts)
      const shuttleGeo = new THREE.SphereGeometry(0.14, 6, 6);
      const matOut = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.45, 0.65) });
      const matIn = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 1.6, 2.1) });
      for (let i = 0; i < 36; i += 1) {
        const inbound = i % 2 === 0;
        const s = new THREE.Mesh(shuttleGeo, inbound ? matIn : matOut);
        spinGroup.add(s);
        this.shuttleTracks.push({
          mesh: s,
          phase: i / 36,
          speed: (inbound ? -1 : 1) * (0.14 + (i % 5) * 0.025),
          laneOffset: (inbound ? 1.05 : -1.05) + ((i % 3) - 1) * 0.35,
        });
      }
    }

    if (isOutpost) {
      const outpostCrown = enhanceOutpostElysanthemCrown(THREE, spinGroup, spec.radius || 14);
      this.animatedObjects.push(outpostCrown);
    }

    group.position.set(...spec.pos);
    if (isColonyCity) {
      this.colonyStationGroup = group;
      this.#attachColonyComplex(group);
    }
    return group;
  }

  // 电影级超巨构专属 2048px 程序化暗钛装甲 + 微米暖金灯海 PBR 图集（1:40 世界尺度，彻底告别过密糊噪点）
  #getMegastructureAtlas() {
    if (this._megaAtlas) return this._megaAtlas;
    const size = 2048;
    const cMap = document.createElement('canvas');
    const cBmp = document.createElement('canvas');
    const cEmi = document.createElement('canvas');
    cMap.width = cBmp.width = cEmi.width = size;
    cMap.height = cBmp.height = cEmi.height = size;
    const mCtx = cMap.getContext('2d');
    const bCtx = cBmp.getContext('2d');
    const eCtx = cEmi.getContext('2d');

    // 1. 电影冷峻钛银×暗钛底色与凹凸基准
    mCtx.fillStyle = '#384454';
    mCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);

    let seed = 4099;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 2. 多尺度钛金属装甲镶嵌板块（大→中→小层次，清冷金属质感+锐利接缝）
    for (let i = 0; i < 680; i += 1) {
      const w = 24 + Math.floor(rnd() * 140);
      const h = 16 + Math.floor(rnd() * 88);
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      const lum = 44 + Math.floor(rnd() * 48);
      const bVal = 92 + Math.floor(rnd() * 96);
      mCtx.fillStyle = `rgb(${lum}, ${lum + 8}, ${lum + 18})`;
      mCtx.fillRect(x, y, w, h);
      mCtx.strokeStyle = '#141a24';
      mCtx.lineWidth = 2;
      mCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bCtx.fillRect(x, y, w, h);
      bCtx.strokeStyle = '#242424';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(x, y, w, h);
    }

    // 3. 精细工程甲板分隔线与散热百叶格栅带
    mCtx.strokeStyle = 'rgba(12, 18, 28, 0.78)';
    bCtx.strokeStyle = '#1a1a1a';
    for (let y = 0; y < size; y += 32) {
      const major = y % 128 === 0;
      mCtx.lineWidth = major ? 3.5 : 1.2;
      mCtx.beginPath(); mCtx.moveTo(0, y); mCtx.lineTo(size, y); mCtx.stroke();
      bCtx.lineWidth = major ? 4 : 1.5;
      bCtx.beginPath(); bCtx.moveTo(0, y); bCtx.lineTo(size, y); bCtx.stroke();
    }

    // 4. 像素级微米暖金/冷白城市灯窗集群（按建筑群疏密节奏成行闪烁，真正在远近景建立 50km 尺度感！）
    for (let row = 8; row < size; row += 32) {
      if (rnd() < 0.28) continue;
      let x = Math.floor(rnd() * 32);
      while (x < size - 24) {
        const clusterW = 24 + Math.floor(rnd() * 110);
        if (rnd() < 0.62) {
          for (let px = x; px < Math.min(size - 4, x + clusterW); px += 6) {
            if (rnd() < 0.25) continue;
            const cPick = rnd();
            eCtx.fillStyle = cPick < 0.78
              ? '#ffd68a'
              : (cPick < 0.94 ? '#dbeeff' : '#ff8c42');
            eCtx.fillRect(px, row + 6, 3, 2);
            if (rnd() < 0.55) eCtx.fillRect(px, row + 13, 3, 2);
            if (rnd() < 0.30) eCtx.fillRect(px, row + 20, 2, 2);
          }
        }
        x += clusterW + 24 + Math.floor(rnd() * 90);
      }
    }

    const wrap = (canvas, isSRGB) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 1); // 配合 Blender uv_scale=0.025 -> 每 40 世界单位精准平铺 1 次！
      tex.anisotropy = 8;
      if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    this._megaAtlas = {
      map: wrap(cMap, true),
      bumpMap: wrap(cBmp, false),
      emissiveMap: wrap(cEmi, true),
    };
    return this._megaAtlas;
  }

  // 28,000 x 700 km (Width:Diameter = 1:40, D:L = 40:1) 珍珠象牙白旋转母港（世界尺度 1 单位 = 10 km -> D=2800, R=1400, L=70）
  #attachColonyComplex(stationGroup) {
    this.colonyDistricts = [];
    this.elevatorCars = [];

    const complex = new THREE.Group();
    stationGroup.add(complex);
    this.portComplex = complex;

    if (!this._orbitalSpaceEnv && this.renderer) {
      this._orbitalSpaceEnv = createOrbitalSpaceEnv(THREE, this.renderer);
    }
    if (this._orbitalSpaceEnv) {
      this.scene.environment = this._orbitalSpaceEnv;
    }
    if (!this._sciFiFacadeAtlas) {
      this._sciFiFacadeAtlas = createSciFiFacadeAtlas(THREE);
    }

    // 母港中心与轴向（与都市星 (260,-23,-163), R=195 保持 >820 单位净空）
    const oc = new THREE.Vector3(-2150, 140, -320);
    const axThree = new THREE.Vector3(0.38, 0.16, -0.91).normalize();
    const ringQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axThree);
    const ringRoot = new THREE.Group();
    ringRoot.position.copy(oc);
    ringRoot.quaternion.copy(ringQuat);
    complex.add(ringRoot);
    this.homeportRingRoot = ringRoot;
    this.homeportCenterLocal = oc.clone();
    this.homeportAxisLocal = axThree.clone();
    this.resonanceController = buildHomeportResonanceBeacons(THREE, ringRoot, {
      archive: this.archiveStore,
      onResonate: (beacon, newlyDiscovered) => {
        this.lastResonanceEvent = { id: beacon.id, name: beacon.name, desc: beacon.desc, newlyDiscovered, ts: Date.now() };
        this.onResonanceTrigger?.(beacon, newlyDiscovered);
        this.onStateChange?.(this.getStatus());
      },
    });

    const planetLocalC = new THREE.Vector3(260, -23, -163);
    const megaKeyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    megaKeyLight.position.set(-2200, 900, 1200);
    complex.add(megaKeyLight);

    const megaPlanetBounce = new THREE.DirectionalLight(0x4b94e0, 0.52);
    megaPlanetBounce.position.copy(planetLocalC);
    complex.add(megaPlanetBounce);

    const megaWarmRim = new THREE.DirectionalLight(0xffcb78, 0.92);
    megaWarmRim.position.set(800, 600, 900);
    complex.add(megaWarmRim);

    if (this.colonyComplexUrl) {
      getSharedGLTFLoader().load(this.colonyComplexUrl, (gltf) => {
        const model = gltf.scene;
        model.traverse((o) => {
          if (!o.isMesh || !o.material) return;
          const mName = o.material.name || o.name || '';
          if (mName.includes('Ring_PearlShell')) {
            o.material.metalness = 0.14;
            o.material.roughness = 0.22;
            o.material.emissiveIntensity = 1.32;
            o.material.envMapIntensity = 1.55;
            for (const tex of [o.material.map, o.material.emissiveMap]) {
              if (tex) {
                tex.wrapS = THREE.RepeatWrapping;
                tex.anisotropy = 16;
                tex.repeat.set(3, 1);
                tex.needsUpdate = true;
              }
            }
            // 注入视角菲涅尔暖金边缘辉光 + 珍珠丝绸光泽，还原参考图 1 温润发光边缘
            o.material.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <dithering_fragment>',
                `
                  vec3 pearlN = normalize(vNormal);
                  vec3 pearlV = normalize(vViewPosition);
                  float pearlFresnel = pow(1.0 - clamp(abs(dot(pearlN, pearlV)), 0.0, 1.0), 2.35);
                  vec3 warmRimCol = vec3(1.0, 0.86, 0.56);
                  gl_FragColor.rgb += warmRimCol * pearlFresnel * 0.62;
                  #include <dithering_fragment>
                `,
              );
            };
            o.material.customProgramCacheKey = () => 'Ring_PearlShell_FresnelRim_v1';
            o.material.needsUpdate = true;
          } else if (mName.includes('Ring_InnerMasterplan')) {
            if (!this.harmonicInnerWall) {
              this.harmonicInnerWall = createHarmonicInnerWallMaterial(THREE);
            }
            o.material = this.harmonicInnerWall.material;
            o.material.needsUpdate = true;
          } else if (mName.includes('Port_Glazing')) {
            if (o.name === 'Ring_Fresnel_Shield') {
              // 移除冗余的内壁整圈毛玻璃遮罩，确保环内空气腔体视野完全清澈
              o.visible = false;
            } else {
              if (!this._fresnelGlazingMat) {
                this._fresnelGlazingMat = createFresnelGlazingMaterial(THREE);
              }
              o.material = this._fresnelGlazingMat;
            }
          } else if (mName.includes('Port_BearingField')) {
            o.material.color.setHex(0x88dcff);
            o.material.emissive.setHex(0x4bc0ff);
            o.material.transparent = true;
            o.material.opacity = 0.24;
            o.material.blending = THREE.AdditiveBlending;
            o.material.side = THREE.DoubleSide;
            o.material.depthWrite = false;
            o.material.emissiveIntensity = 0.92;
            o.material.needsUpdate = true;
            this.ringBearingMeshes.push({ mesh: o, mat: o.material, baseOpacity: 0.24 });
            // Golden-ratio harmonic counter-rotation for coaxial bearing rings
            if (o.name.includes('Ring_Bearing_Coax')) {
              const tier = o.name.endsWith('_0') ? 0 : (o.name.endsWith('_1') ? 1 : 2);
              const omega = [0.06, -0.06 / 1.618, 0.06 / (1.618 * 1.618)][tier];
              this.animatedObjects.push({ update(dt) { o.rotation.y += omega * dt; } });
            }
          } else if (mName.includes('Port_HangarWarm')) {
            o.material.emissiveIntensity = 1.95;
            o.material.needsUpdate = true;
          }
        });

        this.cityStats = populateOrbitalPortCity({
          THREE,
          ringRoot,
          model,
          facadeAtlas: this._sciFiFacadeAtlas,
          animatedObjects: this.animatedObjects,
        });
        ringRoot.add(model);
      });
    }

    // 1. 双圆形切面透明防护罩（y = +35 与 y = -35 两个直径 28,000 km 端面切口，留出中心同轴轴承通道）
    this.ringShieldUniforms = {
      uTime: { value: 0 },
      uShipLocalPos: { value: new THREE.Vector3(0, 9999, 0) },
      uCrossFlash: { value: 0 },
    };
    const endShieldMat = new THREE.ShaderMaterial({
      uniforms: this.ringShieldUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vLocalPos;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uShipLocalPos;
        uniform float uCrossFlash;
        varying vec3 vLocalPos;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        void main() {
          // 双圆形切面防护罩：100% 透明不反光，仅极细外缘边界和飞船贴近穿盾瞬间产生微弱能量涟漪
          float r = length(vLocalPos.xy);
          float rNorm = clamp(r / 1390.0, 0.0, 1.0);
          float outerSeal = exp(-pow((1.0 - rNorm) / 0.0018, 2.0));
          float innerSeal = exp(-pow(rNorm / 0.0035, 2.0));

          vec2 shipXZ = vec2(uShipLocalPos.x, -uShipLocalPos.z);
          float planeDist = abs(abs(uShipLocalPos.y) - 140.0);
          float prox = exp(-planeDist / 4.8);
          float dShip = length(vLocalPos.xy - shipXZ);
          float ripple = sin(dShip * 0.25 - uTime * 6.5) * 0.5 + 0.5;
          float shipGlow = (prox * 0.35 + uCrossFlash) * exp(-dShip / 36.0) * (0.4 + 0.6 * ripple);

          vec3 iceBlue = vec3(0.55, 0.85, 1.0);
          vec3 warmGold = vec3(1.0, 0.88, 0.62);
          vec3 col = mix(iceBlue, warmGold, outerSeal * 0.65 + shipGlow * 0.35);

          float alpha = clamp(outerSeal * 0.10 + innerSeal * 0.08 + shipGlow * 0.38, 0.0, 0.38);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const shieldGeo = new THREE.RingGeometry(5.8, 1390.2, 144, 6);
    for (const [sName, yPos] of [['Ring_EndShield_Pos', 140.0], ['Ring_EndShield_Neg', -140.0]]) {
      const shieldMesh = new THREE.Mesh(shieldGeo, endShieldMat);
      shieldMesh.name = sName;
      shieldMesh.rotation.x = -Math.PI / 2;
      shieldMesh.position.y = yPos;
      shieldMesh.renderOrder = 6;
      ringRoot.add(shieldMesh);
    }

    // 1.5 低空微气候丝绸薄云带（悬浮于内壁 R=1384.8，覆盖 y ∈ [-130, +130]，远景 d>1400 自动隐退，绝不发白遮挡）
    this.ringLowCloudUniforms = {
      uTime: { value: 0 },
      uLodAlpha: { value: 1.0 },
    };
    const lowCloudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: this.ringLowCloudUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uLodAlpha;
        varying vec2 vUv;
        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }
        float fbm3(vec2 p) {
          float v = 0.0;
          float amp = 0.55;
          for (int i = 0; i < 3; i++) {
            v += amp * vnoise(p);
            p = p * 2.07 + vec2(11.3, 7.1);
            amp *= 0.5;
          }
          return v;
        }
        void main() {
          if (uLodAlpha < 0.004) discard;
          // 周期绕环 UV，沿切向极缓慢飘移
          vec2 p = vec2(vUv.x * 48.0 + uTime * 0.008, vUv.y * 10.0);
          float n1 = fbm3(p);
          float n2 = fbm3(p * 1.9 + vec2(-uTime * 0.012, 3.7));
          float wisps = smoothstep(0.54, 0.84, n1 * 0.68 + n2 * 0.32);
          float edgeFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
          float alpha = wisps * edgeFade * 0.24 * uLodAlpha;
          if (alpha < 0.004) discard;
          vec3 cloudCol = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.97, 0.92), n2);
          gl_FragColor = vec4(cloudCol, alpha);
        }
      `,
    });
    const lowCloudGeo = new THREE.CylinderGeometry(1384.8, 1384.8, 260.0, 128, 1, true);
    const lowCloudMesh = new THREE.Mesh(lowCloudGeo, lowCloudMat);
    lowCloudMesh.name = 'Ring_LowClimate_SilkClouds';
    lowCloudMesh.renderOrder = 5;
    ringRoot.add(lowCloudMesh);
    this.ringLowCloudMesh = lowCloudMesh;

    // 2. 全空间悬浮空气星尘（零雾墙、零反光、深空透亮，覆盖 2,800 km 全腔体空气）
    this.ringAirUniforms = {
      uTime: { value: 0 },
      uInAirBoost: { value: 0 },
    };
    const airMoteCount = 3500;
    const airMotePos = new Float32Array(airMoteCount * 3);
    const airMoteCol = new Float32Array(airMoteCount * 3);
    let mSeed = 42071;
    const mRand = () => {
      mSeed = (mSeed * 16807) % 2147483647;
      return (mSeed - 1) / 2147483646;
    };
    for (let i = 0; i < airMoteCount; i += 1) {
      const a = mRand() * Math.PI * 2;
      const r = Math.sqrt(mRand()) * 1370.0 + 10.0;
      const y = (mRand() - 0.5) * 268.0;
      airMotePos[i * 3] = Math.cos(a) * r;
      airMotePos[i * 3 + 1] = y;
      airMotePos[i * 3 + 2] = Math.sin(a) * r;
      const nearWall = r > 1080;
      airMoteCol[i * 3] = nearWall ? 0.98 : 0.62;
      airMoteCol[i * 3 + 1] = nearWall ? 0.88 : 0.86;
      airMoteCol[i * 3 + 2] = nearWall ? 0.68 : 1.0;
    }
    const airMoteGeo = new THREE.BufferGeometry();
    airMoteGeo.setAttribute('position', new THREE.BufferAttribute(airMotePos, 3));
    airMoteGeo.setAttribute('color', new THREE.BufferAttribute(airMoteCol, 3));
    // 柔和圆形径向辉光贴图，彻底杜绝默认 WebGL 方形点像素块
    const moteCanv = document.createElement('canvas');
    moteCanv.width = 64;
    moteCanv.height = 64;
    const mctx = moteCanv.getContext('2d');
    const mg = mctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    mg.addColorStop(0.0, 'rgba(255,255,255,0.95)');
    mg.addColorStop(0.32, 'rgba(220,242,255,0.45)');
    mg.addColorStop(0.72, 'rgba(160,215,255,0.08)');
    mg.addColorStop(1.0, 'rgba(160,215,255,0.0)');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 64, 64);
    const moteTex = new THREE.CanvasTexture(moteCanv);
    moteTex.colorSpace = THREE.SRGBColorSpace;
    const airMotePts = new THREE.Points(airMoteGeo, new THREE.PointsMaterial({
      size: 2.6,
      map: moteTex,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    airMotePts.name = 'Ring_VolumeAir_Motes';
    ringRoot.add(airMotePts);
    this.animatedObjects.push({
      update(dt) {
        airMotePts.rotation.y += dt * 0.0025;
      },
    });

    // 3. 环内专属亚空间跃迁信标（位于环内低空观景航道侧方，r ≈ 1340，紧邻 700 km 辽阔都市天际线）
    const warpBeaconLocal = new THREE.Vector3(1342.0, -14.0, -92.0);
    const beaconGrp = new THREE.Group();
    beaconGrp.name = 'Ring_InnerWarpBeacon';
    beaconGrp.position.copy(warpBeaconLocal);
    const beaconRingMat1 = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beaconRingMat2 = new THREE.MeshBasicMaterial({
      color: 0xffd782,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bRing1 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.09, 12, 64), beaconRingMat1);
    const bRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.07, 10, 56), beaconRingMat2);
    const bRing3 = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.06, 10, 48), beaconRingMat1);
    const bCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshBasicMaterial({ color: 0xfff6dc, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }),
    );
    beaconGrp.add(bRing1, bRing2, bRing3, bCore);
    ringRoot.add(beaconGrp);
    this.ringInnerWarpBeacon = beaconGrp;
    this.animatedObjects.push({
      update(dt) {
        bRing1.rotation.y += dt * 0.45;
        bRing2.rotation.x += dt * 0.68;
        bRing2.rotation.z -= dt * 0.35;
        bRing3.rotation.y -= dt * 0.92;
        bCore.rotation.y += dt * 1.25;
      },
    });

    const toLocalWorld = (localVec) => localVec.clone().applyQuaternion(ringQuat).add(oc);
    const localDirToWorld = (dirVec) => dirVec.clone().applyQuaternion(ringQuat).normalize();

    const landmarkPos = toLocalWorld(new THREE.Vector3(1388.0, -12.41, 0.0));
    const landmarkInward = localDirToWorld(new THREE.Vector3(-1, 0, 0));
    const landmarkTangent = localDirToWorld(new THREE.Vector3(0, 0, 1));
    const berthPos = toLocalWorld(new THREE.Vector3(1386.5, -21.05, 0.0));
    this.drydockBerth = berthPos.clone();

    const overviewCamDir = localDirToWorld(new THREE.Vector3(0.45, 0.28, 0.85)).normalize();
    const overviewUp = axThree.clone();

    const entryStartLocal = new THREE.Vector3(1245.0, -165.0, -130.0);
    const entryStartWorld = toLocalWorld(entryStartLocal);

    this.colonyDistricts = [
      {
        id: 'col-high-to-low-dive',
        name: '✦ 天穹俯冲 2.0 · 环内黄金螺线航线',
        kind: '导演航线 [1/4]（环心俯瞰 → 黄金螺线俯冲 → 掠过主地标与碧蓝生态环）',
        localPos: toLocalWorld(new THREE.Vector3(240.0, -4.0, -100.0)),
        diveMode: 'high-to-low',
        desc: '19 秒电影级环内天穹俯冲：从 28,000 km 环心高空启幕，沿黄金螺线加速俯冲扑向 700 km 阔幅都市大地，低空压坡拉平后掠过 225.9 km 中央准晶主地标与 6 座碧蓝生态湖泊圆环。',
      },
      {
        id: 'col-portal-entry-dive',
        name: '✦ 穿盾破界 · 外空滑行穿越端面护盾',
        kind: '导演航线 [2/4]（珍珠外壁 → 穿盾实时涟漪 → 700 km 倒悬天桥）',
        localPos: entryStartWorld.clone(),
        diveMode: 'portal-entry',
        desc: '16 秒震撼穿盾入环：贴近珍珠象牙白谐波外壁滑行，切入透明圆形端面护盾瞬间激起冰蓝暖金光波涟漪，广角抬升迎面展现 700 km 倒悬黄金都市天桥与圣殿。',
      },
      {
        id: 'col-canyon-skim-dive',
        name: '✦ 峡谷掠影 · 超低空蛇形压坡穿塔',
        kind: '导演航线 [3/4]（130 km 超低空 · ±22° S形压坡 · 三翼摩天塔林）',
        localPos: toLocalWorld(new THREE.Vector3(1375.0, -12.4, -80.0)),
        diveMode: 'canyon-skim',
        desc: '16 秒超低空贴地疾驰：以 ±22° S 形蛇形压坡高速穿行在 4.5:1 修长三翼流体摩天塔林、三层流光交通与碧蓝生态湖环之间，最后绕圣殿优雅拉起。',
      },
      {
        id: 'col-spire-ascent-dive',
        name: '✦ 圣殿升空 · 反向螺旋回望 28,000 km 巨环',
        kind: '导演航线 [4/4]（低空圣殿 → 螺旋爬升穿盾 → 回望新科洛桑与巨环）',
        localPos: landmarkPos.clone(),
        diveMode: 'spire-ascent',
        desc: '16 秒反向尺度震撼：从 225.9 km 圣殿低空螺旋爬升穿出母港端面，镜头缓缓抬头回望整座 28,000 km 珍珠巨环与蔚蓝新科洛桑都市星。',
      },
      {
        id: 'col-inner-warp',
        name: '✦ 跃迁直达 · 母港环内跃迁信标',
        kind: '环内空域超空间锚点（出曲速直抵 28,000 km 环形天穹）',
        localPos: toLocalWorld(new THREE.Vector3(1080.0, -8.0, -150.0)),
        isInnerWarp: true,
        desc: '启动超空间跃迁并直接空降在母港 28,000 × 700 km 环内空气空域的跃迁信标旁，迎面仰望拔地而起的黄金都市巨环天桥。',
      },
      {
        id: 'col-cinematic-entry',
        name: '入环震撼体验 · 初入 28,000 km 人造巨环',
        kind: '电影级广角入环 · 穿盾入气 · 700 km 倒悬黄金都市',
        localPos: entryStartWorld.clone(),
        isCinematicEntry: true,
        desc: '从母港圆形切面防护罩外侧切入最佳电影广角机位，驾驶星舰穿过透明能量端面、滑入漫天稀薄空气的 28,000 × 700 km 宏伟人造世界。',
      },
      {
        id: 'col-biosphere',
        name: '28,000 × 2,800 km 人类活体世界环母港',
        kind: '宽径比 1:10 珍珠象牙白数学谐波巨环 · 透明同轴轴承',
        localPos: oc.clone(),
        standOff: 4850,
        viewOffset: overviewCamDir.clone().multiplyScalar(4850),
        overview: {
          cameraOffset: overviewCamDir.clone().multiplyScalar(4850).toArray(),
          aimOffset: [0, 0, 0],
          shipOffset: overviewCamDir.clone().multiplyScalar(4940).addScaledVector(landmarkTangent, -50).toArray(),
          up: overviewUp,
        },
        desc: '严格按 D=28,000 km、L=2,800 km（宽径比 1:10）尺度构筑的奥尼尔人类活体世界环母港：光滑连续珍珠象牙白数学谐波外壁、两端 ±140 透明端面护盾、环内呈现真实大洋海岸线、南北雪顶山脉、多色森林、陶土田园村舍、阳台滨海都市与跨海悬索大桥。',
      },
      {
        id: 'col-city-closeup',
        name: '内壁 225.9 km 中央主地标与港站',
        kind: '三拱准晶主地标 + 139.5 km 内壁飞船港站',
        localPos: landmarkPos.clone(),
        standOff: 15,
        viewOffset: landmarkInward.clone().multiplyScalar(6.5).addScaledVector(axThree, -11.5).addScaledVector(landmarkTangent, 8.5),
        overview: {
          cameraOffset: landmarkInward.clone().multiplyScalar(6.5).addScaledVector(axThree, -11.5).addScaledVector(landmarkTangent, 8.5).toArray(),
          aimOffset: landmarkInward.clone().multiplyScalar(1.6).toArray(),
          shipOffset: landmarkInward.clone().multiplyScalar(14.0).addScaledVector(axThree, -16.0).toArray(),
          up: landmarkInward,
        },
        desc: '近距离审视 225.9 km 处的中央公共/能量主地标（三条互锁珍珠白环拱 + 开放式黄金准晶核心）及相邻 139.5 km 内壁飞船港站，两侧保留低矮着陆缓冲带与有边界生态公园。',
      },
      {
        id: 'col-tunnel',
        name: '飞船入港 · 中央净空腔与内壁泊位',
        kind: '无辐条中央净空腔（可直飞靠泊 139.5 km 港站）',
        localPos: berthPos.clone(),
        viewOffset: landmarkInward.clone().multiplyScalar(2.5),
        desc: '中央空腔完全净空，飞船可自由穿行环内并低速靠近 139.5 km 内壁飞船港站（按 [H] 锁定对接）。',
      },
      {
        id: 'col-city',
        name: '阿特拉斯神堡议会主塔',
        kind: '五悬臂摩天灯海城市与自转离心环',
        localPos: new THREE.Vector3(0, 12, 0),
        viewOffset: new THREE.Vector3(-42, 20, 56),
        desc: '阿特拉斯神堡核心中枢：高耸白金双峰议会主塔环抱碧蓝水景环，遥望远方 28,000 km 珍珠白旋转母港。',
      },
    ];
  }

  // 平滑俯冲飞近帝国核心复合太空殖民地的指定功能分区进行近景参观
  focusColonyDistrict(districtId, { instant = false } = {}) {
    if (this.currentSystemId !== 'imperial-core' || !this.colonyStationGroup) return null;
    if (this.carrierAtBerth) return null;
    const d = this.colonyDistricts.find((x) => x.id === districtId);
    if (!d) return null;

    if (d.diveMode) {
      this.startRingDive(d.diveMode);
      return d;
    }
    if (d.isInnerWarp) {
      this.warpToHomeportInterior();
      return d;
    }
    if (d.isCinematicEntry) {
      this.enterRingCinematicEntry();
      return d;
    }

    this.colonyStationGroup.updateMatrixWorld(true);
    const targetWorld = d.localPos.clone().applyMatrix4(this.colonyStationGroup.matrixWorld);
    const endShipPos = targetWorld.clone().add(d.overview ? new THREE.Vector3(...d.overview.shipOffset) : d.viewOffset);
    const heading = targetWorld.clone().sub(endShipPos);
    const endShipYaw = Math.atan2(-heading.x, -heading.z);
    const endShipPitch = Math.atan2(heading.y, Math.hypot(heading.x, heading.z));
    // 电影级超巨物构图：旗舰退至左下极精致配角位，让 85%+ 银幕留给遮天蔽日的暗钛巨构与生态巨筒！
    const rig = { yaw: 0.14, pitch: 0.08, dist: 26.5, side: 5.2 };
    const totalYaw = endShipYaw + rig.yaw;
    const fwdX = -Math.sin(totalYaw);
    const fwdZ = -Math.cos(totalYaw);
    const rightX = Math.cos(totalYaw);
    const rightZ = -Math.sin(totalYaw);
    const endCamPos = new THREE.Vector3(
      endShipPos.x - fwdX * Math.cos(rig.pitch) * rig.dist + rightX * rig.side,
      endShipPos.y + Math.sin(rig.pitch) * rig.dist + 1.6,
      endShipPos.z - fwdZ * Math.cos(rig.pitch) * rig.dist + rightZ * rig.side,
    );
    const endLook = targetWorld.clone();
    this.colonyView = null;
    this.dockedAtPort = false;
    if (d.overview) {
      endCamPos.copy(targetWorld).add(new THREE.Vector3(...d.overview.cameraOffset));
      endLook.add(new THREE.Vector3(...d.overview.aimOffset));
    }

    this.sysIntro.active = false;
    this.telescopeTarget = null;
    this.undockState.active = false;
    this.lockedWonderId = 'imp-station';
    this.setImpulse(0);
    this.shipGroup.visible = true;
    if (this.orbitGuideGroup) this.orbitGuideGroup.visible = false;

    if (instant) {
      this.diveState = null;
      this.shipPos.copy(endShipPos);
      this.shipYaw = endShipYaw;
      this.shipPitch = endShipPitch;
      this.shipRoll = 0;
      this.flightVelocity.set(0, 0, 0);
      this.flightSpeed = 0;
      this.camera.position.copy(endCamPos);
      this._camLookTarget.copy(endLook);
      this.colonyView = d.overview ? { position: endCamPos, target: endLook, up: d.overview.up } : null;
      this.camera.up.copy(d.overview?.up || this.worldUp);
      this.camera.lookAt(this._camLookTarget);
      this.#updateRingSurfaceLod(this.clock.elapsedTime || 0);
    } else {
      this.diveState = {
        active: true,
        t: 0,
        dur: 1.25,
        startShipPos: this.shipPos.clone(),
        endShipPos,
        startShipYaw: this.shipYaw,
        endShipYaw,
        startCamPos: this.camera.position.clone(),
        endCamPos,
        startLook: this._camLookTarget.clone(),
        endLook,
        endShipPitch,
        colonyView: d.overview ? { position: endCamPos, target: endLook, up: d.overview.up } : null,
        rig,
        sideSign: 1,
      };
    }
    this.#syncSystemScaleVisuals();
    return d;
  }

  #populateColonyTraffic() {
    if (!this.trafficGroup || !this.colonyFleetTemplates || !this.patrolTemplate) return;
    while (this.trafficGroup.children.length > 0) {
      this.trafficGroup.remove(this.trafficGroup.children[0]);
    }
    this.trafficAgents = [];

    // 确定性分段路径采样器（进场减速 -> 对正泊位 -> 停泊装卸/上下客 -> 平滑倒离后加速）
    const makeDockRoute = ({ approachPts, dockPos, dockLookTarget, backoutPos, departPts, waitFrac = 0.22 }) => {
      const appCurve = new THREE.CatmullRomCurve3([...approachPts, dockPos], false, 'catmullrom', 0.4);
      const depCurve = new THREE.CatmullRomCurve3([backoutPos, ...departPts], false, 'catmullrom', 0.4);
      const tAppEnd = 0.44;
      const tDockEnd = tAppEnd + waitFrac;
      const tBackEnd = tDockEnd + 0.08;
      return {
        appCurve,
        depCurve,
        dockPos: dockPos.clone(),
        dockLook: dockLookTarget.clone(),
        backoutPos: backoutPos.clone(),
        tAppEnd,
        tDockEnd,
        tBackEnd,
      };
    };

    // 1. 客运航线（左侧客运枢纽指廊 <-> 行星外侧客运通道，近处核心靠泊看点）
    const shuttleRoute1 = makeDockRoute({
      approachPts: [
        new THREE.Vector3(-28.0, -4.5, 19.5),
        new THREE.Vector3(-21.0, -0.5, 13.0),
        new THREE.Vector3(-15.4, 1.5, 8.8),
      ],
      dockPos: new THREE.Vector3(-13.2, 2.0, 5.2),
      dockLookTarget: new THREE.Vector3(-13.2, 2.0, 2.0),
      backoutPos: new THREE.Vector3(-14.6, 2.1, 7.8),
      departPts: [
        new THREE.Vector3(-19.5, 4.4, 12.6),
        new THREE.Vector3(-26.5, 6.8, 17.5),
        new THREE.Vector3(-31.0, 0.5, 21.0),
        new THREE.Vector3(-28.0, -4.5, 19.5),
      ],
      waitFrac: 0.20,
    });
    const shuttleRoute2 = makeDockRoute({
      approachPts: [
        new THREE.Vector3(-24.5, 7.2, 16.5),
        new THREE.Vector3(-18.2, 3.8, 10.5),
        new THREE.Vector3(-13.2, 2.2, 7.6),
      ],
      dockPos: new THREE.Vector3(-11.9, 2.0, 5.0),
      dockLookTarget: new THREE.Vector3(-11.9, 2.0, 2.0),
      backoutPos: new THREE.Vector3(-12.6, 2.0, 7.4),
      departPts: [
        new THREE.Vector3(-16.5, -1.8, 11.8),
        new THREE.Vector3(-23.0, -5.2, 16.5),
        new THREE.Vector3(-27.0, 1.2, 19.2),
        new THREE.Vector3(-24.5, 7.2, 16.5),
      ],
      waitFrac: 0.20,
    });

    // 2. 工业货运航线（右后方外缘航道 <-> 工业物流外缘货港龙门，与客运方向/速度不同）
    const cargoRoute1 = makeDockRoute({
      approachPts: [
        new THREE.Vector3(29.0, 10.5, -13.5),
        new THREE.Vector3(24.2, 6.2, -7.8),
        new THREE.Vector3(20.2, 4.2, -3.5),
      ],
      dockPos: new THREE.Vector3(16.2, 4.0, -2.8),
      dockLookTarget: new THREE.Vector3(12.0, 4.0, -2.8),
      backoutPos: new THREE.Vector3(19.6, 4.0, -2.8),
      departPts: [
        new THREE.Vector3(24.5, 1.2, 4.2),
        new THREE.Vector3(29.5, -3.8, 12.8),
        new THREE.Vector3(31.5, 5.5, -5.5),
        new THREE.Vector3(29.0, 10.5, -13.5),
      ],
      waitFrac: 0.22,
    });
    const cargoRoute2 = makeDockRoute({
      approachPts: [
        new THREE.Vector3(31.0, -2.5, 11.5),
        new THREE.Vector3(25.0, 1.5, 4.5),
        new THREE.Vector3(20.5, 3.8, -1.0),
      ],
      dockPos: new THREE.Vector3(16.8, 3.6, -2.0),
      dockLookTarget: new THREE.Vector3(12.0, 3.6, -2.0),
      backoutPos: new THREE.Vector3(20.2, 3.6, -2.0),
      departPts: [
        new THREE.Vector3(25.2, 7.4, -7.5),
        new THREE.Vector3(29.5, 11.2, -13.5),
        new THREE.Vector3(32.5, 3.2, 1.5),
        new THREE.Vector3(31.0, -2.5, 11.5),
      ],
      waitFrac: 0.22,
    });

    // 3. 工程拖船港内作业路线（工业外缘货港 <-> 旗舰深空泊位导臂外维修区，穿梭开放负空间并停留作业）
    const tugRoute1 = makeDockRoute({
      approachPts: [
        new THREE.Vector3(11.4, 2.2, 1.8),
        new THREE.Vector3(12.2, -2.5, 7.6),
        new THREE.Vector3(8.5, -5.8, 10.4),
      ],
      dockPos: new THREE.Vector3(5.6, -6.4, 11.2),
      dockLookTarget: new THREE.Vector3(4.5, -6.4, 11.2),
      backoutPos: new THREE.Vector3(7.6, -6.2, 11.8),
      departPts: [
        new THREE.Vector3(12.8, -2.2, 8.8),
        new THREE.Vector3(13.5, 2.4, 2.8),
        new THREE.Vector3(11.4, 2.2, 1.8),
      ],
      waitFrac: 0.26,
    });
    const tugRoute2 = makeDockRoute({
      approachPts: [
        new THREE.Vector3(-4.8, -6.6, 13.8),
        new THREE.Vector3(-9.5, -2.5, 11.4),
        new THREE.Vector3(-11.2, 0.8, 7.6),
      ],
      dockPos: new THREE.Vector3(-11.8, 2.0, 5.2),
      dockLookTarget: new THREE.Vector3(-12.2, 2.0, 2.8),
      backoutPos: new THREE.Vector3(-11.0, 1.2, 7.4),
      departPts: [
        new THREE.Vector3(-8.2, -3.5, 11.8),
        new THREE.Vector3(-4.2, -6.8, 14.5),
        new THREE.Vector3(-4.8, -6.6, 13.8),
      ],
      waitFrac: 0.24,
    });

    // 4. 外圈巡逻舰闭环椭圆航线
    const makeOrbitCurve = (rx, ry, rz, tiltX, tiltZ) => {
      const pts = [];
      const rot = new THREE.Euler(tiltX, 0, tiltZ);
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, Math.sin(a * 2) * rz).applyEuler(rot));
      }
      return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    };
    const patrolCurve1 = makeOrbitCurve(22.5, 16.5, 6.0, 0.42, 0.25);
    const patrolCurve2 = makeOrbitCurve(25.0, 17.5, 5.0, -0.35, -0.30);

    const specs = [
      { id: 'shuttle-1', role: '客运穿梭艇', berth: '客运枢纽 1 号廊桥', kind: 'shuttle', tpl: this.colonyFleetTemplates.shuttle, scale: 0.62, route: shuttleRoute1, cycleSec: 26, phase: 0.36, primary: true },
      { id: 'shuttle-2', role: '客运穿梭艇', berth: '客运枢纽 2 号廊桥', kind: 'shuttle', tpl: this.colonyFleetTemplates.shuttle, scale: 0.62, route: shuttleRoute2, cycleSec: 28, phase: 0.88, primary: false },
      { id: 'cargo-1', role: '模块货船', berth: '外缘货港 A 龙门泊位', kind: 'cargo', tpl: this.colonyFleetTemplates.cargo, scale: 0.68, route: cargoRoute1, cycleSec: 38, phase: 0.26, primary: true },
      { id: 'cargo-2', role: '模块货船', berth: '外缘货港 B 龙门泊位', kind: 'cargo', tpl: this.colonyFleetTemplates.cargo, scale: 0.68, route: cargoRoute2, cycleSec: 42, phase: 0.78, primary: false },
      { id: 'tug-1', role: '工程拖船', berth: '深空泊位外修区', kind: 'tug', tpl: this.colonyFleetTemplates.tug, scale: 0.72, route: tugRoute1, cycleSec: 32, phase: 0.45, primary: true },
      { id: 'tug-2', role: '工程拖船', berth: '客运廊桥维护位', kind: 'tug', tpl: this.colonyFleetTemplates.tug, scale: 0.72, route: tugRoute2, cycleSec: 34, phase: 0.05, primary: false },
      { id: 'patrol-1', role: '巡逻舰', berth: '外圈护航轨道', kind: 'patrol', tpl: this.patrolTemplate, scale: 0.68, orbitCurve: patrolCurve1, cycleSec: 36, phase: 0.14, primary: true },
      { id: 'patrol-2', role: '巡逻舰', berth: '外圈高空航道', kind: 'patrol', tpl: this.patrolTemplate, scale: 0.68, orbitCurve: patrolCurve2, cycleSec: 40, phase: 0.64, primary: false },
    ];

    for (const s of specs) {
      if (!s.tpl) continue;
      const mesh = s.tpl.clone(true);
      mesh.scale.setScalar(s.scale);
      // 统一校准各模型内局部朝向：Blender +Y 船头导出 glTF 后指向局部 -Z，所以 Three lookAt 需先绕 Y 转 PI 或用 -Z 对齐目标
      this.trafficGroup.add(mesh);
      this.trafficAgents.push({
        ...s,
        mesh,
        state: 'inbound',
        worldPos: new THREE.Vector3(),
      });
    }
    this.#updateColonyTraffic(0);
  }

  #evalAgentTransform(agent, uRaw) {
    const u = ((uRaw % 1.0) + 1.0) % 1.0;
    const pos = new THREE.Vector3();
    const lookDir = new THREE.Vector3(0, 0, -1);

    if (agent.orbitCurve) {
      agent.orbitCurve.getPointAt(u, pos);
      const tangent = agent.orbitCurve.getTangentAt(u).normalize();
      lookDir.copy(tangent);
      return { pos, lookDir, state: 'patrol' };
    }

    const r = agent.route;
    // 缓动函数实现真实的进站减速停靠与平稳离港加速
    const easeInOut = (x) => x * x * (3 - 2 * x);
    const easeOut = (x) => 1 - Math.pow(1 - x, 2.2);
    const easeIn = (x) => Math.pow(x, 2.0);
    const dockDir = r.dockLook.clone().sub(r.dockPos).normalize();

    if (u < r.tAppEnd) {
      const k = u / r.tAppEnd;
      const ks = easeOut(k); // 进场逐渐减速对正！
      r.appCurve.getPointAt(ks, pos);
      const tan = r.appCurve.getTangentAt(Math.min(0.999, ks)).normalize();
      const blendDock = THREE.MathUtils.smoothstep(k, 0.72, 1.0);
      lookDir.copy(tan).lerp(dockDir, blendDock).normalize();
      return { pos, lookDir, state: k > 0.70 ? 'docking' : 'inbound' };
    }
    if (u < r.tDockEnd) {
      pos.copy(r.dockPos);
      lookDir.copy(dockDir);
      return { pos, lookDir, state: agent.kind === 'tug' ? 'working' : 'docked' };
    }
    if (u < r.tBackEnd) {
      const k = easeInOut((u - r.tDockEnd) / (r.tBackEnd - r.tDockEnd));
      pos.lerpVectors(r.dockPos, r.backoutPos, k);
      lookDir.copy(dockDir); // 倒退出泊位时保持车头对准泊位，绝不原地甩尾穿模！
      return { pos, lookDir, state: 'undocking' };
    }
    const kDep = easeIn((u - r.tBackEnd) / (1.0 - r.tBackEnd));
    r.depCurve.getPointAt(kDep, pos);
    const tan = r.depCurve.getTangentAt(Math.min(0.999, kDep)).normalize();
    const blendTurn = THREE.MathUtils.smoothstep(kDep, 0.0, 0.25);
    lookDir.copy(dockDir).lerp(tan, blendTurn).normalize();
    return { pos, lookDir, state: 'outbound' };
  }

  #updateColonyTraffic(dt) {
    if (!this.trafficAgents || this.trafficAgents.length === 0) return;
    this.trafficTime += dt;
    const isPerf = this.qualityMode === 'perf';
    const up = new THREE.Vector3(0, 1, 0);
    const targetMat = new THREE.Matrix4();

    for (const a of this.trafficAgents) {
      a.mesh.visible = this.currentSystemId === 'imperial-core' && (!isPerf || a.primary);
      if (!a.mesh.visible) continue;
      const u = a.phase + this.trafficTime / a.cycleSec;
      const res = this.#evalAgentTransform(a, u);
      a.state = res.state;
      a.mesh.position.copy(res.pos);

      // 注意所有舰船 GLB 本地船首指向 -Z，所以 Three.Matrix4.lookAt(eye, eye - lookDir, up) 使 -Z 指向 +lookDir
      const lookDest = res.pos.clone().sub(res.lookDir);
      targetMat.lookAt(res.pos, lookDest, up);
      a.mesh.quaternion.setFromRotationMatrix(targetMat);
      a.mesh.getWorldPosition(a.worldPos);
    }
  }

  getTrafficProbe() {
    const proj = (v) => {
      const p = v.clone().project(this.camera);
      return {
        x: Number(((p.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)),
        y: Number(((-p.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)),
        inView: p.z > -1 && p.z < 1 && Math.abs(p.x) <= 1.05 && Math.abs(p.y) <= 1.05,
      };
    };
    return {
      systemId: this.currentSystemId,
      cameraMode: this.cameraMode,
      shotOverride: this.colonyShotOverride,
      undock: { active: this.undockState.active, t: Number(this.undockState.t.toFixed(2)), dur: this.undockState.dur },
      trafficTime: Number(this.trafficTime.toFixed(2)),
      agents: this.trafficAgents.map((a) => ({
        id: a.id,
        role: a.role,
        kind: a.kind,
        berth: a.berth,
        state: a.state,
        visible: a.mesh.visible,
        screen: proj(a.worldPos),
      })),
    };
  }

  setColonyShot(shot, { time = null, trafficTime = null } = {}) {
    if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
    if (typeof trafficTime === 'number') {
      this.trafficTime = trafficTime;
      this.#updateColonyTraffic(0);
    }
    this.flybyManual = false;
    this.focusMode = false;
    this.camYawOffset = 0;
    if (shot === 'auto') {
      this.colonyShotOverride = null;
      return true;
    }
    if (shot === 'wide') {
      this.colonyShotOverride = 'wide';
      this.cameraMode = 'cruise';
      this.undockState.active = false;
      this.undockState.t = this.undockState.dur;
      this.shipPos.set(-22.0, -3.2, -16.0);
      this.shipYaw = -0.28;
      this.shipRoll = 0.05;
      this.camera.position.set(-52, 26, 54);
      this._camLookTarget.set(12, 16, -152);
      this.camera.lookAt(this._camLookTarget);
      this.onStateChange?.(this.getStatus());
      return true;
    }
    if (shot === 'flyby') {
      this.colonyShotOverride = null;
      this.cameraMode = 'flyby';
      this.flybyTime = typeof time === 'number' ? time : 1.2;
      this.undockState.active = false;
      const pT = Math.min(this.flybyTime, 8.0) / 8.0;
      this.camera.position.set(-90 + pT * 46, 22 + pT * 5, -72 - pT * 10);
      this._camLookTarget.set(-42 + pT * 34, 18 - pT * 1.0, -148);
      this.camera.lookAt(this._camLookTarget);
      this.onStateChange?.(this.getStatus());
      return true;
    }
    if (shot === 'undock-start' || shot === 'undock-mid' || shot === 'undock-exit') {
      this.colonyShotOverride = null;
      this.cameraMode = 'cruise';
      this.undockState.active = true;
      this.undockState.t = shot === 'undock-start' ? 1.2 : (shot === 'undock-mid' ? 5.2 : 9.0);
      if (typeof time === 'number') this.undockState.t = time;
      this.#applyUndockPose(0, true);
      this.onStateChange?.(this.getStatus());
      return true;
    }
    return false;
  }

  loadSystem(systemId) {
    const spec = STAR_SYSTEMS.find((s) => s.id === systemId) ?? STAR_SYSTEMS[0];
    this.currentSystemId = spec.id;

    for (const esc of this.escortShips) {
      esc.visible = spec.id !== 'carina-pillars';
    }

    const disposeSubtree = (root) => {
      const disposedGeos = new Set();
      const disposedMats = new Set();
      const disposedTex = new Set();
      const texKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'bumpMap', 'alphaMap', 'aoMap'];
      root.traverse((obj) => {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose?.();
        }
        const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
        for (const m of mats) {
          if (!m || disposedMats.has(m)) continue;
          disposedMats.add(m);
          for (const k of texKeys) {
            const tex = m[k];
            if (tex && !disposedTex.has(tex) && tex !== this.envTex) {
              disposedTex.add(tex);
              tex.dispose?.();
            }
          }
          m.dispose?.();
        }
      });
    };
    while (this.systemGroup.children.length > 0) {
      const child = this.systemGroup.children[0];
      this.systemGroup.remove(child);
      disposeSubtree(child);
    }
    this.#disposePlanetAtmospheres();
    if (this.harmonicInnerWall) {
      this.harmonicInnerWall.dispose?.();
      this.harmonicInnerWall = null;
    }
    this.ringBearingMeshes = [];
    this.orbitalController?.disengage();
    this.#clearWeaponEffects();
    this.wonderMeshes = [];
    this.animatedObjects = [];
    this.shuttleTracks = [];
    this.distanceUniforms = [];
    this.primaryStarCoronas = [];

    const starPos = new THREE.Vector3(...(spec.starPos ?? [-225, 82, -320]));
    this.primaryStarPos = starPos.clone();

    // 电影级双调色均衡光源（压低尖峰防止白瓷材质泛白塑料化，赋予不同星系契合的环境回光）
    this.sunKeyLight.position.set(...(spec.keyLightPos ?? starPos));
    this.sunKeyLight.color.setHex(spec.starColor);
    this.sunKeyLight.intensity = spec.isBlackHole ? 1.38 : (spec.id === 'carina-pillars' ? 1.82 : 1.92);
    if (this.grazingRimLight) {
      const kp = this.sunKeyLight.position;
      this.grazingRimLight.position.set(kp.x - 30, kp.y + 24, spec.id === 'carina-pillars' ? -60 : kp.z - 110);
      this.grazingRimLight.intensity = spec.isBlackHole ? 0.65 : (spec.id === 'carina-pillars' ? 0.88 : 0.96);
    }
    if (this.ambientLight) this.ambientLight.intensity = spec.id === 'carina-pillars' ? 0.052 : (spec.id === 'imperial-core' ? 0.068 : 0.058);
    if (this.hemiLight) this.hemiLight.intensity = spec.id === 'carina-pillars' ? 0.088 : (spec.id === 'imperial-core' ? 0.115 : 0.095);

    const primaryPlanet = spec.wonders.find((w) => w.planetType);
    if (primaryPlanet) {
      this.planetBounceLight.position.set(...primaryPlanet.pos);
      const isLavaBounce = primaryPlanet.planetType === 'lava';
      const bounceColor = isLavaBounce ? 0xd97742 : (spec.id === 'carina-pillars' ? 0x7aa2e0 : (spec.id === 'imperial-core' ? 0x60a5fa : 0x5292d8));
      this.planetBounceLight.color.setHex(bounceColor);
      this.planetBounceLight.intensity = isLavaBounce ? 0.44 : (spec.id === 'carina-pillars' ? 0.52 : (spec.id === 'imperial-core' ? 0.62 : 0.40));
    }

    // 按星系实时注入专属高饱和太空歌剧双色体积星云（约 68% 覆盖度 + 保留局部深邃夜空）
    if (this.skyUniforms) {
      const nebMap = {
        'imperial-core': { a: [0.035, 0.22, 0.78], b: [0.04, 0.72, 0.78], acc: [0.92, 0.62, 0.18], ax: [0.34, 0.72, -0.58], int: 0.06 },
        'carina-pillars': { a: [0.58, 0.06, 0.34], b: [0.04, 0.46, 0.68], acc: [0.82, 0.44, 0.16], ax: [-0.42, 0.68, -0.58], int: 0.62 },
        'gargantua-bh': { a: [0.68, 0.22, 0.04], b: [0.28, 0.06, 0.52], acc: [0.95, 0.58, 0.14], ax: [0.48, 0.56, -0.66], int: 0.96 },
        'dyson-horizon': { a: [0.04, 0.58, 0.52], b: [0.76, 0.46, 0.08], acc: [0.38, 0.88, 0.92], ax: [-0.36, 0.64, -0.68], int: 1.02 },
        'cygnus-binary': { a: [0.72, 0.08, 0.18], b: [0.06, 0.40, 0.88], acc: [0.94, 0.48, 0.22], ax: [0.38, -0.58, -0.72], int: 1.04 },
        'ancient-gate': { a: [0.44, 0.10, 0.76], b: [0.06, 0.72, 0.82], acc: [0.88, 0.56, 0.96], ax: [-0.46, 0.62, -0.64], int: 1.06 },
        'arrakis-dune': { a: [0.74, 0.32, 0.06], b: [0.08, 0.34, 0.72], acc: [0.96, 0.68, 0.24], ax: [0.44, 0.58, -0.68], int: 1.04 },
        'vela-pulsar': { a: [0.06, 0.62, 0.58], b: [0.34, 0.08, 0.78], acc: [0.42, 0.92, 0.98], ax: [-0.38, 0.66, -0.64], int: 1.08 },
      };
      const nb = nebMap[spec.id] ?? nebMap['imperial-core'];
      this.skyUniforms.uColorA.value.setRGB(...nb.a);
      this.skyUniforms.uColorB.value.setRGB(...nb.b);
      this.skyUniforms.uAccent.value.setRGB(...nb.acc);
      this.skyUniforms.uAxis.value.set(...nb.ax).normalize();
      this.skyUniforms.uIntensity.value = nb.int;
    }

    if (spec.hasNebula) {
      this.#createRestrainedNebula([-70, 28, -360], 0x7c1c46, 0x1e5c8a, [360, 220]);
    } else if (spec.hasSupernova) {
      this.#createRestrainedNebula([-40, 24, -360], 0x8a1834, 0x1e5c8a, [360, 220]);
    } else if (spec.hasBottomNebula) {
      this.#createRestrainedNebula([-140, -110, -290], 0x062c54, 0x0c4a6e, [280, 110]);
      this.#createRestrainedNebula([140, -110, -290], 0x0c4a6e, 0x062c54, [280, 110]);
    } else if (spec.hasDustLane) {
      this.#createSubtleDustLane();
    }

    if (spec.isBlackHole) {
      const bhU = { uTime: { value: 0 } };
      const gargantua = new THREE.Mesh(
        new THREE.PlaneGeometry(960, 960),
        new THREE.ShaderMaterial({
          uniforms: bhU,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform float uTime;
            varying vec2 vUv;
            float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p){
              vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
            }
            float fbm2(vec2 p){ float v = 0.0, a = 0.5; for(int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.15; a *= 0.5; } return v; }
            float diskFilaments(float r, float ang, float dir) {
              float spin = ang + dir * uTime * (1.25 / (0.25 + r)) - r * 5.2;
              vec2 pRot = vec2(cos(spin), sin(spin)) * r;
              float shear = fbm2(pRot * 14.0 + vec2(r * 18.0, -uTime * 0.25));
              float fineStream = 0.5 + 0.5 * sin(r * 64.0 + shear * 7.5 - ang * 3.0 - uTime * 1.4);
              float dustStreak = smoothstep(0.28, 0.88, fbm2(pRot * 28.0 + vec2(shear * 2.2)));
              return clamp(fineStream * (0.45 + 0.55 * dustStreak) + shear * 0.25, 0.0, 1.0);
            }
            void main() {
              float ca = cos(-0.11), sa = sin(-0.11);
              vec2 p = vec2(vUv.x * ca - vUv.y * sa, vUv.x * sa + vUv.y * ca);
              float R_s = 0.225;
              float r = length(p);
              float doppler = clamp(1.0 - p.x * 1.45, 0.24, 1.95);

              vec2 dp = vec2(p.x, p.y * 5.2);
              float rd = length(dp);
              float angD = atan(dp.y, dp.x);
              float diskMask = smoothstep(R_s * 0.96, R_s * 1.18, rd) * smoothstep(0.92, 0.28, rd);
              float frontCross = smoothstep(0.06, -0.04, p.y) + smoothstep(R_s * 0.94, R_s * 1.08, r);
              float dTex = diskFilaments(rd, angD, 1.0);
              float mainDisk = diskMask * clamp(frontCross, 0.0, 1.0) * dTex * (0.65 + 0.35 * exp(-abs(rd - 0.38) * 6.0));

              vec2 lp = vec2(p.x * 0.94, (abs(p.y) - 0.015) * 1.08);
              float rl = length(lp);
              float lensedMask = smoothstep(R_s * 0.96, R_s * 1.04, rl) * exp(-max(0.0, rl - R_s * 1.02) * 10.5);
              float archWeight = smoothstep(0.04, 0.22, abs(p.y)) * smoothstep(0.75, 0.18, abs(p.x));
              float lTex = diskFilaments(rl * 1.35, atan(lp.y, lp.x), -1.0);
              float lensedArch = lensedMask * archWeight * (0.45 + 0.55 * lTex) * 0.95;

              float photonRing = exp(-abs(r - R_s) * 95.0) * 1.25;
              float totalLight = (mainDisk + lensedArch) * doppler + photonRing * mix(0.65, 1.35, clamp(-p.x * 1.2 + 0.5, 0.0, 1.0));
              vec3 hotCore = vec3(1.18, 0.98, 0.76);
              vec3 warmOrange = vec3(0.82, 0.18, 0.02);
              vec3 darkCrimson = vec3(0.18, 0.014, 0.003);
              vec3 col = mix(darkCrimson, warmOrange, smoothstep(0.05, 0.55, totalLight));
              col = mix(col, hotCore, smoothstep(0.55, 1.45, totalLight));
              if (p.x < 0.0) col = mix(col, vec3(0.82, 1.05, 1.42), clamp(-p.x * 0.35, 0.0, 0.28) * smoothstep(0.4, 1.4, totalLight));

              float frontCrossMask = smoothstep(0.015, -0.035, p.y) * diskMask;
              float insideShadow = smoothstep(R_s + 0.012, R_s - 0.008, r) * (1.0 - clamp(frontCrossMask * (0.4 + 0.8 * mainDisk), 0.0, 1.0));
              float lumAlpha = clamp(totalLight * 1.15, 0.0, 0.98);
              float finalAlpha = clamp(max(insideShadow, lumAlpha), 0.0, 1.0);
              vec3 crossGlow = col * (mainDisk * doppler) * frontCrossMask * 1.08;
              vec3 outCol = col * totalLight * (1.0 - insideShadow * 0.98) + crossGlow;

              gl_FragColor = vec4(outCol, finalAlpha);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      gargantua.position.copy(starPos);
      gargantua.renderOrder = 2;
      this.systemGroup.add(gargantua);
      this.animatedObjects.push({ obj: gargantua, billboard: true, uniformTime: bhU.uTime });
    } else if (spec.isBinaryAccretion) {
      const bluePos = starPos.clone().add(new THREE.Vector3(118, -18, 56));
      const redPos = starPos.clone().add(new THREE.Vector3(-174, 30, -74));
      this.#buildStarMesh(95, 0xdbeafe, 0x0284c7, bluePos);
      this.#buildStarMesh(145, 0xfdba74, 0xdc2626, redPos);

      // 连续动态磁约束等离子体吸积流束 + 围绕蓝巨星的薄气态吸积盘（相对 starPos 居中）
      const streamU = { uTime: { value: 0 } };
      const curve = new THREE.CatmullRomCurve3([
        redPos.clone().lerp(bluePos, 0.22),
        redPos.clone().lerp(bluePos, 0.48).add(new THREE.Vector3(0, 18, 24)),
        redPos.clone().lerp(bluePos, 0.74).add(new THREE.Vector3(0, 6, 12)),
        bluePos.clone(),
      ]);
      const bridge = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 64, 17.0, 18, false),
        new THREE.ShaderMaterial({
          uniforms: streamU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: `varying vec2 vUv; varying vec3 vN; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `
            uniform float uTime; varying vec2 vUv; varying vec3 vN;
            float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
            void main(){
              float swirl = noise(vec2(vUv.x * 10.0 - uTime * 1.8, vUv.y * 12.0 + vUv.x * 6.0));
              float fil = smoothstep(0.28, 0.86, swirl) * (0.62 + 0.38 * sin(vUv.y * 18.85 + vUv.x * 22.0 - uTime * 3.5));
              float endFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.80, vUv.x);
              float coreFocus = pow(abs(vN.z), 0.75);
              vec3 hotOrange = vec3(1.15, 0.38, 0.08);
              vec3 hotBlue = vec3(0.45, 0.92, 1.38);
              vec3 col = mix(hotOrange, hotBlue, smoothstep(0.18, 0.92, vUv.x));
              float alpha = clamp(fil * endFade * coreFocus * 0.78, 0.0, 0.86);
              gl_FragColor = vec4(col * (0.75 + fil * 0.65), alpha);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      this.systemGroup.add(bridge);

      const diskMesh = new THREE.Mesh(
        new THREE.RingGeometry(114, 245, 96),
        new THREE.ShaderMaterial({
          uniforms: streamU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `
            uniform float uTime; varying vec2 vP;
            float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
            void main(){
              float r = (length(vP) - 114.0) / 131.0;
              float ang = atan(vP.y, vP.x);
              float sp = noise(vec2(r * 14.0, ang * 3.0 + r * 8.0 - uTime * 1.4));
              float edge = smoothstep(0.0, 0.22, r) * smoothstep(1.0, 0.18, r);
              vec3 col = mix(vec3(0.85, 1.25, 1.65), vec3(0.28, 0.56, 1.15), r);
              gl_FragColor = vec4(col * (0.55 + sp * 0.7), clamp(edge * (0.28 + sp * 0.55), 0.0, 0.75));
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      diskMesh.position.copy(bluePos);
      diskMesh.rotation.set(Math.PI * 0.42, -0.24, 0.15);
      this.systemGroup.add(diskMesh);
      this.animatedObjects.push({ uniformTime: streamU.uTime });
    } else if (!spec.isPulsarSystem) {
      const starR = spec.starRadius ?? (spec.hasDyson ? 56 : 54);
      this.#buildStarMesh(starR, spec.starColor, spec.coronaColor, starPos, Boolean(spec.opticalStar));

      // 卡尔达肖夫 II 型戴森巨构：4 道 ELYSANTHEM 珍珠白玉丝绸外壁 + 碎钻级黄金采能网格纹 + 炽金内侧熔金光带
      if (spec.hasDyson) {
        const dysonGroup = new THREE.Group();
        dysonGroup.position.copy(starPos);

        const ringConfigs = [
          { r: 230, tilt: [0.42, 0.25, 0.14], spin: 0.045, col: 0xffd573, arcSpan: Math.PI * 1.48 },
          { r: 262, tilt: [-0.68, 0.52, 0.55], spin: -0.032, col: 0xffe49c, arcSpan: Math.PI * 1.66 },
          { r: 294, tilt: [1.08, -0.35, -0.45], spin: 0.024, col: 0xfbbf24, arcSpan: Math.PI * 1.38 },
          { r: 326, tilt: [0.18, -0.82, 0.88], spin: -0.018, col: 0xffebb8, arcSpan: Math.PI * 1.28 },
        ];

        // 珍珠白玉丝绸主环材质 + 碎钻级黄金采能网格纹 + 炽金菲涅尔受光边缘
        const dysonPearlMat = new THREE.MeshStandardMaterial({
          color: 0xfbf6ea,
          emissive: 0xffd584,
          emissiveIntensity: 0.52,
          roughness: 0.22,
          metalness: 0.16,
          envMapIntensity: 1.50,
        });
        dysonPearlMat.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vDysonUv;')
            .replace('#include <uv_vertex>', '#include <uv_vertex>\nvDysonUv = uv;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vDysonUv;')
            .replace(
              '#include <dithering_fragment>',
              `
                vec3 dN = normalize(vNormal);
                vec3 dV = normalize(vViewPosition);
                float dRim = pow(1.0 - clamp(abs(dot(dN, dV)), 0.0, 1.0), 1.9);
                // 碎钻级斜交黄金采能网格纹
                float g1 = abs(sin((vDysonUv.x * 160.0 + vDysonUv.y * 16.0) * 3.14159));
                float g2 = abs(sin((vDysonUv.x * 160.0 - vDysonUv.y * 16.0) * 3.14159));
                float goldMesh = smoothstep(0.92, 0.995, max(g1, g2));
                float diamondSpark = pow(max(0.0, sin(vDysonUv.x * 420.0) * cos(vDysonUv.y * 42.0)), 6.0);
                // 内侧面向恒星的一面（vDysonUv.y 近 0.5）泛出高反差熔金采能光带
                float innerBand = exp(-pow((vDysonUv.y - 0.5) * 7.5, 2.0));
                gl_FragColor.rgb += vec3(1.0, 0.84, 0.42) * (dRim * 0.68 + goldMesh * 0.42 + diamondSpark * 0.55);
                gl_FragColor.rgb += vec3(1.0, 0.76, 0.28) * innerBand * 0.72;
                #include <dithering_fragment>
              `,
            );
        };
        dysonPearlMat.customProgramCacheKey = () => 'Dyson_PearlJade_GoldMesh_v1';

        const segNodeGeo = new THREE.BoxGeometry(11.8, 5.2, 3.2);
        const segNodeMat = new THREE.MeshStandardMaterial({
          color: 0xfcf6e8,
          emissive: 0xffd78a,
          emissiveIntensity: 0.46,
          metalness: 0.20,
          roughness: 0.22,
        });
        const shieldFinGeo = new THREE.BoxGeometry(8.6, 13.0, 0.72);
        const shieldFinMat = new THREE.MeshStandardMaterial({
          color: 0xf4c96b,
          emissive: 0xffbf47,
          emissiveIntensity: 0.95,
          metalness: 0.88,
          roughness: 0.18,
        });

        for (const rc of ringConfigs) {
          const rObj = new THREE.Group();
          const frame = new THREE.Mesh(
            new THREE.TorusGeometry(rc.r, 2.85, 12, 128, rc.arcSpan),
            dysonPearlMat,
          );
          // 内侧面向恒星的高反差熔金采能光带
          const energyLine = new THREE.Mesh(
            new THREE.TorusGeometry(rc.r - 3.05, 0.72, 8, 128, rc.arcSpan),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(rc.col).multiplyScalar(1.32) }),
          );
          rObj.add(frame, energyLine);
          // 沿弧线安装白玉金丝采能分节节点与黄金聚光翼片
          const nodeN = 16;
          for (let ni = 0; ni < nodeN; ni += 1) {
            const ang = (ni / nodeN) * rc.arcSpan;
            const node = new THREE.Mesh(segNodeGeo, segNodeMat);
            node.position.set(Math.cos(ang) * rc.r, Math.sin(ang) * rc.r, 0);
            node.rotation.z = ang + Math.PI * 0.5;
            rObj.add(node);
            if (ni % 2 === 0) {
              const fin = new THREE.Mesh(shieldFinGeo, shieldFinMat);
              fin.position.set(Math.cos(ang) * (rc.r + 5.2), Math.sin(ang) * (rc.r + 5.2), 0);
              fin.rotation.z = ang + Math.PI * 0.5;
              rObj.add(fin);
            }
          }
          rObj.rotation.set(...rc.tilt);
          dysonGroup.add(rObj);
          this.animatedObjects.push({ obj: rObj, rotZ: rc.spin });
        }

        // 柔和发散极向太阳风能量羽流（在上下两端彻底柔散消融，不再形成死硬长柱）
        const beamU = { uTime: { value: 0 } };
        const beamGeo = new THREE.CylinderGeometry(18.0, 4.4, 680, 28, 1, true);
        const beamMesh = new THREE.Mesh(
          beamGeo,
          new THREE.ShaderMaterial({
            uniforms: beamU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: `varying vec2 vUv; varying vec3 vN; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
            fragmentShader: `
              uniform float uTime; varying vec2 vUv; varying vec3 vN;
              void main(){
                float helix = 0.5 + 0.5 * sin(vUv.x * 12.56 + vUv.y * 22.0 - uTime * 3.8);
                float endFade = smoothstep(0.0, 0.34, vUv.y) * smoothstep(1.0, 0.58, vUv.y);
                float coreMask = abs(vUv.y - 0.5) * 2.0;
                float edgeSoft = pow(abs(vN.z), 1.6);
                vec3 col = mix(vec3(0.22, 0.65, 1.18), vec3(0.95, 0.72, 0.38), smoothstep(0.0, 0.85, coreMask));
                gl_FragColor = vec4(col, clamp((0.18 + helix * 0.55) * endFade * edgeSoft * 0.52, 0.0, 0.68));
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
              }
            `,
          }),
        );
        dysonGroup.add(beamMesh);
        this.systemGroup.add(dysonGroup);
        this.animatedObjects.push({ obj: dysonGroup, rotY: 0.025, uniformTime: beamU.uTime });
      }
    }

    // Wonders
    for (const w of spec.wonders) {
      let mesh;
      if (w.isDysonAnchor || w.isStarAnchor) {
        mesh = new THREE.Object3D();
        mesh.position.set(...w.pos);
        this.systemGroup.add(mesh);
      } else if (w.isGate) {
        const group = new THREE.Group();
        const portalU = { uTime: { value: 0 } };
        const portalRadius = 35.4;
        const portal = new THREE.Mesh(
          new THREE.CircleGeometry(portalRadius, 80),
          new THREE.ShaderMaterial({
            uniforms: portalU, transparent: true, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
            vertexShader: `
              varying vec2 vUv;
              varying vec3 vViewLocal;
              void main(){
                vUv = uv * 2.0 - 1.0;
                vec3 wPos = (modelMatrix * vec4(position, 1.0)).xyz;
                vec3 wDir = normalize(wPos - cameraPosition);
                vViewLocal = normalize(vec3(
                  dot(wDir, modelMatrix[0].xyz),
                  dot(wDir, modelMatrix[1].xyz),
                  dot(wDir, modelMatrix[2].xyz)
                ));
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              uniform float uTime; varying vec2 vUv; varying vec3 vViewLocal;
              float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
              float noise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
              float fbm(vec3 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){v+=a*noise(p);p*=2.12;a*=0.5;} return v; }
              void main(){
                float r = length(vUv);
                if (r > 1.0) discard;

                // 1) 液态量子视界同心水波涟漪解析梯度（形成真实液态水银/时空膜表面反射质感！）
                float ang = atan(vUv.y, vUv.x);
                float wSurf = sin(r * 26.0 - uTime * 3.2 + sin(ang * 3.0 + uTime * 0.8) * 1.4) * 0.5
                            + sin(r * 44.0 - uTime * 5.0 + cos(ang * 5.0) * 0.9) * 0.28
                            + fbm(vec3(vUv * 4.5, uTime * 0.45)) * 0.85;
                vec2 ripOffset = vec2(cos(ang), sin(ang)) * (wSurf * 0.045 * (1.0 - r * 0.35));

                // 2) 跨维度引力透镜视窗：透过门面折射观测宇宙彼端另一片“暖金×紫红异域星系”
                // 越靠外圈引力弯曲越强烈，视角斜偏时随 vViewLocal 产生深度视差推移！
                float lensBend = 1.0 + pow(r, 2.2) * 1.65;
                vec2 farCoord = vUv * lensBend + vViewLocal.xy * 0.48 + ripOffset * 2.4;

                vec3 nebPos = vec3(farCoord * 2.1, 0.35 + uTime * 0.04);
                float nWarp = fbm(nebPos + vec3(fbm(nebPos * 1.7) * 1.4));
                float nClouds = fbm(nebPos * 1.85 + vec3(nWarp * 2.1, -nWarp * 1.4, 1.2));
                float nLane = smoothstep(0.45, 0.82, fbm(nebPos * 3.2 + vec3(nClouds * 1.6)));

                vec3 farSpace = vec3(0.004, 0.006, 0.018);
                vec3 farViolet = vec3(0.14, 0.04, 0.24);
                vec3 farAmber = vec3(0.58, 0.26, 0.06);
                vec3 farGoldCore = vec3(1.18, 0.78, 0.32);

                vec3 farSky = mix(farSpace, farViolet, smoothstep(0.28, 0.72, nClouds));
                farSky = mix(farSky, farAmber, smoothstep(0.44, 0.82, nWarp) * 0.88);
                farSky = mix(farSky, farGoldCore, pow(nLane, 2.2) * 0.65);

                // 彼端宇宙中的遥远尖锐繁星与一颗悬停在彼岸深空的暗影伴星
                float starField = pow(max(0.0, noise(vec3(farCoord * 28.0, 2.1))), 14.0) * 2.8
                                + pow(max(0.0, noise(vec3(farCoord * 56.0, 7.3))), 18.0) * 4.5;
                farSky += vec3(1.0, 0.90, 0.72) * starField;

                // 彼端暗影巨星剪切轮廓 + 彼岸太阳微弧边光
                vec2 pCenter = vec2(-0.18, 0.06);
                float dp = length(farCoord - pCenter);
                float pRadius = 0.24;
                float planetOcclude = 1.0 - smoothstep(pRadius - 0.012, pRadius + 0.012, dp);
                float crescent = exp(-abs(dp - pRadius) * 58.0) * smoothstep(-0.1, 0.35, dot(normalize(farCoord - pCenter), normalize(vec2(0.75, 0.65))));
                farSky = mix(farSky, vec3(0.008, 0.005, 0.012), planetOcclude * 0.94);
                farSky += vec3(1.25, 0.82, 0.38) * crescent * 1.35;

                // 3) 门内水银涟漪表面菲涅耳高光 + 贴近合金内壁的量子电磁柔晕（无僵硬白框）
                float rippleCrest = smoothstep(0.35, 0.92, wSurf);
                float fresnel = pow(r, 2.8) * 0.72;
                vec3 liquidSpec = vec3(0.38, 0.82, 1.25) * rippleCrest * (0.14 + fresnel * 0.38);
                float gatePlasmaRim = exp(-pow((r - 0.94) / 0.045, 2.0)) * (0.55 + 0.45 * sin(ang * 12.0 + uTime * 2.5));
                vec3 rimGlow = vec3(0.18, 0.68, 1.15) * gatePlasmaRim * 0.95;

                // 外圈暗缩引力暗影过渡入金属框，避免刺眼白边
                float edgeMask = 1.0 - smoothstep(0.95, 1.0, r);
                vec3 col = farSky * (0.78 + 0.22 * (1.0 - r)) + liquidSpec + rimGlow;
                gl_FragColor = vec4(col, clamp(0.96 * edgeMask, 0.0, 0.98));
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
              }
            `,
          }),
        );
        group.add(portal);

        if (this.stargateUrl) {
          getSharedGLTFLoader().load(this.stargateUrl, (gltf) => {
            gltf.scene.scale.setScalar(2.64);
            // ancient-stargate.glb 门环建模在 XZ 平面（法线 +Y），绕 X 轴旋转 90° 使其严格落入 XY 平面与虫洞圆盘完全共面同轴！
            gltf.scene.rotation.x = Math.PI * 0.5;
            const info = this.#applyElysanthemDialect(gltf.scene, { pearlEmissive: 1.18, pearlEnv: 1.54 });
            // 为双同心金环注入黄金比例 φ 差速反旋动画（节点自身局部法线为 Y 轴）
            const innerRing = gltf.scene.getObjectByName('Gate_InnerGoldRing');
            const outerRing = gltf.scene.getObjectByName('Gate_OuterGoldRing');
            const phiRate = 1.61803398875;
            if (innerRing) {
              this.animatedObjects.push({ obj: innerRing, rotY: 0.24 * phiRate });
            }
            if (outerRing) {
              this.animatedObjects.push({ obj: outerRing, rotY: -0.24 });
            }
            this.celestialAssetReport.ancientStargate = {
              loaded: true,
              meshes: info.meshCount,
              materials: info.materials,
              hasInnerGoldRing: Boolean(innerRing),
              hasOuterGoldRing: Boolean(outerRing),
              alignedCoplanar: true,
            };
            group.add(gltf.scene);
          });
        }
        group.position.set(...w.pos);
        // 雄伟三维倾角展示星门机械结构厚度与跨星系透视窗口（绝非扁平正面贴纸！）
        group.rotation.set(0.16, 0.34, 0.08);
        mesh = group;
        this.animatedObjects.push({ uniformTime: portalU.uTime });
        this.systemGroup.add(mesh);
      } else if (w.isElysanthem) {
        const group = new THREE.Group();
        const nucGlowU = { uTime: { value: 0 } };
        // 中心柔光星核散射板（防硬白圆边，烘托 L1-L4 金丝准晶核心）
        const haloMat = new THREE.ShaderMaterial({
          uniforms: nucGlowU,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform float uTime; varying vec2 vUv;
            void main(){
              float r = length(vUv);
              if (r > 1.0) discard;
              float ang = atan(vUv.y, vUv.x);
              float core = exp(-r * r * 14.0) * 0.95;
              float mid = exp(-r * 4.5) * 0.34 * (1.0 - smoothstep(0.65, 1.0, r));
              float rays = pow(abs(cos(ang * 3.0 + uTime * 0.08)), 16.0) * exp(-r * 3.2) * 0.38;
              float alpha = clamp(core + mid + rays, 0.0, 0.96);
              vec3 col = mix(vec3(1.0, 0.68, 0.24), vec3(1.0, 0.96, 0.84), clamp(core * 1.1, 0.0, 1.0));
              gl_FragColor = vec4(col, alpha);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        });
        const haloBillboard = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), haloMat);
        group.add(haloBillboard);
        this.animatedObjects.push({ obj: haloBillboard, billboard: true, uniformTime: nucGlowU.uTime });

        const coreLight = new THREE.PointLight(0xffb85c, 2.2, 180, 1.4);
        group.add(coreLight);

        if (this.elysanthemUrl) {
          getSharedGLTFLoader().load(this.elysanthemUrl, (gltf) => {
            const habitat = gltf.scene;
            habitat.scale.setScalar(8.4);
            // 将 Blender Z-up 轻微倾角旋转至深空最佳俯仰视角展示三叶互锁层次
            habitat.rotation.set(-Math.PI * 0.36, 0.28, 0.14);
            habitat.traverse((o) => {
              if (!o.isMesh) return;
              const name = o.name || '';
              if (name.startsWith('Elysanthem_GeodesicLoop')) {
                if (!this._elysanthemLatticeMap) {
                  const lc = document.createElement('canvas');
                  lc.width = 256;
                  lc.height = 256;
                  const ctx = lc.getContext('2d');
                  if (ctx) {
                    ctx.fillStyle = '#000000';
                    ctx.fillRect(0, 0, 256, 256);
                    ctx.strokeStyle = '#ffbe55';
                    ctx.lineWidth = 4;
                    for (let offset = -256; offset <= 512; offset += 32) {
                      ctx.beginPath();
                      ctx.moveTo(offset, 0);
                      ctx.lineTo(offset + 256, 256);
                      ctx.stroke();
                      ctx.beginPath();
                      ctx.moveTo(offset, 256);
                      ctx.lineTo(offset + 256, 0);
                      ctx.stroke();
                    }
                  }
                  const tex = new THREE.CanvasTexture(lc);
                  tex.wrapS = THREE.RepeatWrapping;
                  tex.wrapT = THREE.RepeatWrapping;
                  tex.repeat.set(14, 1);
                  tex.colorSpace = THREE.SRGBColorSpace;
                  this._elysanthemLatticeMap = tex;
                }
                o.material = new THREE.MeshStandardMaterial({
                  color: 0xe6dfd4,
                  metalness: 0.56,
                  roughness: 0.25,
                  emissive: 0xffb347,
                  emissiveMap: this._elysanthemLatticeMap,
                  emissiveIntensity: 0.95,
                });
              } else if (name.startsWith('Elysanthem_Core_L1') || name === 'Elysanthem_Nucleus_Orb' || name.startsWith('Elysanthem_Starburst_Rays')) {
                o.material = new THREE.MeshStandardMaterial({
                  color: 0xfff3d4,
                  metalness: 0.25,
                  roughness: 0.16,
                  emissive: 0xffd27a,
                  emissiveIntensity: 2.2,
                });
              } else if (name.startsWith('Elysanthem_Core_')) {
                o.material = new THREE.MeshStandardMaterial({
                  color: 0xf7cf86,
                  metalness: 0.72,
                  roughness: 0.18,
                  emissive: 0xf59e0b,
                  emissiveIntensity: 1.25,
                });
              }
              if (name.startsWith('Elysanthem_Core_L4')) {
                this.animatedObjects.push({ obj: o, rotZ: 0.045 });
              } else if (name.startsWith('Elysanthem_Core_L3')) {
                this.animatedObjects.push({ obj: o, rotZ: -0.068 });
              } else if (name.startsWith('Elysanthem_Core_L2')) {
                this.animatedObjects.push({ obj: o, rotZ: 0.095 });
              } else if (name.startsWith('Elysanthem_Core_L1')) {
                this.animatedObjects.push({ obj: o, rotZ: -0.14 });
              }
            });
            group.add(habitat);
          });
        }
        group.position.set(...w.pos);
        mesh = group;
        this.systemGroup.add(mesh);
      } else if (w.isStation) {
        mesh = this.#buildMegaStation(w);
        this.systemGroup.add(mesh);
      } else if (w.isAsteroidBelt) {
        mesh = this.#buildAsteroidBelt(w);
        this.systemGroup.add(mesh);
      } else if (w.isComet) {
        mesh = this.#buildComet(w, starPos);
        this.systemGroup.add(mesh);
      } else if (w.isPulsar) {
        mesh = this.#buildPulsar(w);
        this.systemGroup.add(mesh);
      } else {
        const pStarPos = w.planetStarPos ? new THREE.Vector3(...w.planetStarPos) : starPos;
        mesh = this.#buildPhysicalPlanet(w, pStarPos);
        this.systemGroup.add(mesh);
      }
      this.wonderMeshes.push({ spec: w, mesh });
    }

    this.colonyShotOverride = null;

    // 真实开普勒椭圆轨道引擎（行星绕恒星 + 伴生卫星绕母行星，按真实椭圆倾角绘制轨道环）
    this.orbitGuideGroup = new THREE.Group();
    this.orbitGuideGroup.visible = this.cameraMode === 'system';
    this.orbitBodies = [];
    this.lockedWonderId = null;
    this.meteorTracks = [];
    const sysCenter = starPos.clone();
    const byId = new Map(this.wonderMeshes.map((it) => [it.spec.id, it]));

    const keplerLocalPos = (a, e, inc, node, M) => {
      // 两步牛顿迭代解开普勒方程 E - e*sin(E) = M
      let E = M + e * Math.sin(M);
      E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      const xOrb = a * (Math.cos(E) - e);
      const zOrb = a * Math.sqrt(Math.max(0.05, 1 - e * e)) * Math.sin(E);
      const ci = Math.cos(inc);
      const si = Math.sin(inc);
      const cn = Math.cos(node);
      const sn = Math.sin(node);
      return new THREE.Vector3(
        xOrb * cn - zOrb * ci * sn,
        zOrb * si,
        xOrb * sn + zOrb * ci * cn,
      );
    };

    for (const item of this.wonderMeshes) {
      if (item.spec.isAsteroidBelt || item.spec.isDysonAnchor || item.spec.isStarAnchor || item.spec.isPulsar) continue;
      const wp = item.mesh.position;
      const parentItem = item.spec.parentId ? byId.get(item.spec.parentId) : null;
      const center = parentItem ? parentItem.mesh.position : sysCenter;
      const rel = wp.clone().sub(center);
      const r0 = rel.length();
      if (r0 < 16) continue;
      const e = item.spec.isComet ? 0.36 : (parentItem ? 0.035 : (item.spec.isStation || item.spec.isGate || item.spec.isElysanthem ? 0.015 : 0.048));
      const a = r0 / (1 - e * 0.25);
      const horiz = Math.max(1, Math.hypot(rel.x, rel.z));
      const inc = THREE.MathUtils.clamp(Math.atan2(rel.y, horiz), -0.26, 0.26);
      const node = Math.atan2(rel.z, rel.x);
      const M0 = 0;
      // 开普勒第三定律：内轨快、外轨慢，卫星绕母行星更快（适配广域压缩轨道跨度）
      const omega = parentItem
        ? (140 / Math.pow(Math.max(36, a), 1.5))
        : (1080 / Math.pow(Math.max(380, a), 1.5));

      // 构建精确开普勒椭圆轨道参考线
      const pts = [];
      const segs = parentItem ? 64 : 128;
      for (let i = 0; i <= segs; i += 1) {
        const ang = (i / segs) * Math.PI * 2;
        const pLocal = keplerLocalPos(a, e, inc, node, ang);
        if (parentItem) {
          pts.push(pLocal);
        } else {
          pts.push(pLocal.add(sysCenter));
        }
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const isKey = item.spec.isStation || item.spec.isGate || item.spec.isElysanthem;
      const lineMat = new THREE.LineBasicMaterial({
        color: isKey ? 0xfbbf24 : (item.spec.isComet ? 0x7dd3fc : (parentItem ? 0x94a3b8 : 0x38bdf8)),
        transparent: true,
        opacity: isKey ? 0.42 : (parentItem ? 0.30 : 0.23),
      });
      const orbitLine = new THREE.Line(lineGeo, lineMat);
      if (parentItem) {
        orbitLine.position.copy(parentItem.mesh.position);
      }
      this.orbitGuideGroup.add(orbitLine);

      // 保持初始位置与椭圆相位精准吻合
      const initPos = keplerLocalPos(a, e, inc, node, M0).add(center);
      const holdStart = spec.id === 'imperial-core' && (item.spec.id === 'imp-station' || item.spec.id === 'imp-ecum');
      if (!holdStart) {
        item.mesh.position.copy(initPos);
      }
      this.orbitBodies.push({
        item,
        parentItem,
        center: sysCenter.clone(),
        a,
        e,
        inc,
        node,
        M: M0,
        omega,
        orbitLine: parentItem ? orbitLine : null,
        holdStart,
      });
    }

    // 动态天文现象：14 条深空流星雨 / 掠星火球尾迹（适配广域星系尺度）
    const meteorGeo = new THREE.CylinderGeometry(0.32, 3.4, 96, 6, 1, true);
    meteorGeo.rotateX(Math.PI * 0.5);
    for (let mi = 0; mi < 14; mi += 1) {
      const mMat = new THREE.MeshBasicMaterial({
        color: mi % 3 === 0 ? 0xfef3c7 : 0xbae6fd,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mMesh = new THREE.Mesh(meteorGeo, mMat);
      const dir = new THREE.Vector3(
        Math.cos(mi * 1.9) * 0.8 + 0.25,
        -0.25 - (mi % 4) * 0.12,
        Math.sin(mi * 2.3) * 0.8,
      ).normalize();
      const origin = sysCenter.clone().add(new THREE.Vector3(
        (Math.sin(mi * 7.3) * 0.5) * 2800,
        360 + (mi % 5) * 165,
        (Math.cos(mi * 5.1) * 0.5) * 2800,
      ));
      mMesh.position.copy(origin);
      mMesh.lookAt(origin.clone().add(dir));
      this.systemGroup.add(mMesh);
      this.meteorTracks.push({
        mesh: mMesh,
        mat: mMat,
        origin,
        dir,
        phase: (mi / 14),
        speed: 0.16 + (mi % 4) * 0.045,
        travel: 1550 + (mi % 3) * 420,
      });
    }

    this.sysOrbitCenter.copy(sysCenter);
    this.systemGroup.add(this.orbitGuideGroup);
    this.#syncOrbitalBodies(spec, starPos);
    this.#updateGalaxyCurrentHighlight();
    this.#syncSystemScaleVisuals();

    if (spec.id === 'imperial-core') {
      this.undockState.active = true;
      this.undockState.t = 0;
      this.camDist = 24.0;
      this.camPitch = 0.14;
      this.camYawOffset = 0.36;
      this.#applyUndockPose(0, true);
    } else if (spec.id === 'carina-pillars') {
      this.undockState.active = false;
      this.shipPos.set(-6.2, -3.4, 24.0);
      this.shipYaw = -0.34;
      this.shipRoll = -0.08;
      this.camDist = 23.0;
      this.camPitch = 0.12;
      this.camYawOffset = 0.0;
      this.camera.position.set(-3.4, -1.2, 47.0);
      this._camLookTarget.set(20.3, 0.8, -81.0);
    } else {
      // 默认巡航采用左下黄金分割位偏轴电影跟拍（飞船完整悬于左下 HUD 上方，左右双奇观与星云完整同框不切边）
      this.undockState.active = false;
      this.shipPos.set(-4.8, -1.35, 25.5);
      this.shipYaw = 0.08;
      this.shipRoll = -0.05;
      this.camYawOffset = 0;
      this.camPitch = 0.11;
      this.camDist = 19.5;
      this.camera.position.set(-3.7, 2.4, 45.0);
      this._camLookTarget.set(-6.1, 2.5, -20.2);
    }
    this.flybyTime = 0;
    this.flybyManual = false;
    this.focusMode = false;
    this.camera.fov = spec.id === 'carina-pillars' ? 38 : this.baseFov;
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
  }

  #buildPhysicalPlanet(w, starPos) {
    const group = new THREE.Group();
    const planetPos = new THREE.Vector3(...w.pos);
    // True Physical Sun Direction from planet center to actual star position!
    const sunDir = starPos.clone().sub(planetPos).normalize();
    const typeMap = {
      terrestrial: 0,
      ice: 1,
      lava: 2,
      desert: 3,
      gas: 4,
      ecumenopolis: 5,
      toxic: 6,
      iceGiant: 7,
      moon: 8,
    };
    const pType = typeMap[w.planetType ?? (w.ring ? 'gas' : 'terrestrial')] ?? 0;

    const uCamDist = { value: 260.0 };
    this.distanceUniforms.push({ uniform: uCamDist, pos: planetPos, radius: w.radius });

    const ringTilt = Array.isArray(w.ringTilt)
      ? new THREE.Euler(w.ringTilt[0], w.ringTilt[1], w.ringTilt[2], w.ringTilt[3] || 'XYZ')
      : new THREE.Euler(Math.PI * 0.42, 0.18, 0.0);
    const ringNormal = new THREE.Vector3(0, 0, 1).applyEuler(ringTilt).normalize();

    // 按星体半径自动分档球体细分，兼顾大行星轮廓平滑与远景小卫星高性能渲染
    const segW = w.radius < 20 ? 32 : (w.radius < 60 ? 48 : 64);
    const segH = w.radius < 20 ? 24 : (w.radius < 60 ? 36 : 48);
    const atmoPatch = getAnimatedPlanetUniformsPatch(THREE, sunDir);
    const bodyGeo = new THREE.SphereGeometry(w.radius, segW, segH);
    if (w.planetType === 'moon') {
      let seedHash = 0;
      const idStr = String(w.id || w.name || 'moon');
      for (let ci = 0; ci < idStr.length; ci += 1) seedHash = ((seedHash * 31) + idStr.charCodeAt(ci)) % 997;
      applyMathematicalMoonRelief(THREE, bodyGeo, w.radius, (seedHash % 19) * 0.37 + 0.5);
    }
    const body = new THREE.Mesh(
      bodyGeo,
      new THREE.ShaderMaterial({
        uniforms: {
          uBase: { value: new THREE.Color(w.color) },
          uType: { value: pType },
          uVariant: { value: w.planetVariant ?? 0 },
          uSunDir: { value: sunDir },
          uCamDist,
          uHasRing: { value: w.ring ? 1.0 : 0.0 },
          uRingNormal: { value: ringNormal },
          uInnerR: { value: 1.32 },
          uOuterR: { value: 2.38 },
          uRingShadowStrength: { value: w.ringShadowStrength ?? 0.85 },
          ...atmoPatch.uniforms,
        },
        vertexShader: `
          varying vec3 vWorldN; varying vec3 vViewN; varying vec3 vPos; varying vec3 vWorldRel; varying vec3 vViewDir;
          void main(){
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldN = normalize(mat3(modelMatrix) * normal);
            vViewN = normalize(normalMatrix * normal);
            vPos = normalize(position);
            vWorldRel = normalize(wp.xyz - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uBase; uniform int uType; uniform int uVariant; uniform vec3 uSunDir; uniform float uCamDist;
          uniform float uHasRing; uniform vec3 uRingNormal; uniform float uInnerR; uniform float uOuterR; uniform float uRingShadowStrength;
          uniform float uAtmoTime; uniform vec3 uAtmoSunDir; uniform float uCloudShadowStrength;
          varying vec3 vWorldN; varying vec3 vViewN; varying vec3 vPos; varying vec3 vWorldRel; varying vec3 vViewDir;
          ${PLANET_DYNAMIC_CLOUD_SHADOW_GLSL}

          // 物理级高粗糙天体 Oren-Nayar 干爽哑光漫反射（消除固体冰岩星球的塑料光泽感）
          float orenNayar(vec3 n, vec3 l, vec3 v, float rough) {
            float nl = max(0.0, dot(n, l));
            float nv = max(0.0, dot(n, v));
            float s2 = rough * rough;
            float A = 1.0 - 0.5 * (s2 / (s2 + 0.33));
            float B = 0.45 * (s2 / (s2 + 0.09));
            vec3 lp = l - n * dot(n, l);
            vec3 vp = v - n * dot(n, v);
            float lpLen = length(lp);
            float vpLen = length(vp);
            float cosPhi = (lpLen > 0.001 && vpLen > 0.001) ? max(0.0, dot(lp / lpLen, vp / vpLen)) : 0.0;
            float minN = min(nl, nv);
            float maxN = max(nl, nv);
            float sinA = sqrt(max(0.0, 1.0 - minN * minN));
            float tanB = sqrt(max(0.0, 1.0 - maxN * maxN)) / max(0.08, maxN);
            return nl * (A + B * cosPhi * sinA * tanB);
          }

          float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
          float noise(vec3 p){
            vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
          }
          // 5-octave Ridged Multifractal for sharp tectonic ridges & crater rims
          float ridgedFbm(vec3 p){
            float sum = 0.0, amp = 0.5, prev = 1.0;
            for(int i=0; i<5; i++){
              float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
              n = n * n;
              sum += n * amp * prev;
              prev = n;
              p *= 2.06;
              amp *= 0.5;
            }
            return sum;
          }
          float fbm5(vec3 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){v+=a*noise(p);p*=2.12;a*=0.5;} return v; }
          vec3 hash33(vec3 p){
            p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6)));
            return fract(sin(p)*43758.5453);
          }
          // 3D Cellular Voronoi (returns x = F1 distance to hub center, y = F2-F1 edge groove)
          vec2 voronoi3(vec3 x){
            vec3 n = floor(x), f = fract(x);
            float d1 = 8.0, d2 = 8.0;
            for(int k=0;k<=1;k++) for(int j=0;j<=1;j++) for(int i=0;i<=1;i++){
              vec3 g = vec3(float(i),float(j),float(k)) - 0.5;
              vec3 o = hash33(n + g);
              vec3 r = g - f + (0.5 + 0.45 * o);
              float d = dot(r, r);
              if(d < d1){ d2 = d1; d1 = d; } else if(d < d2){ d2 = d; }
            }
            return vec2(sqrt(d1), sqrt(d2) - sqrt(d1));
          }

          void main(){
            float closeBoost = smoothstep(140.0, 32.0, uCamDist);
            float ndl = dot(vWorldN, uSunDir);
            float vd = max(0.0, dot(vViewN, vec3(0.0, 0.0, 1.0)));

            // 真实三维切线投影凹凸：气态巨星/浓雾毒气星/冰巨星无固态硬凹凸，跳过 3D 有限差分显著提速
            float freq = (uType == 1) ? 3.9 : ((uType == 2) ? 3.8 : ((uType == 3) ? 4.6 : 3.2));
            bool isSolidBody = (uType != 4 && uType != 6 && uType != 7);
            float e0 = isSolidBody ? ridgedFbm(vPos * freq) : 0.5;
            float micro = isSolidBody ? noise(vPos * 18.0) * 0.08 * closeBoost : 0.0;
            vec3 surfN = vWorldN;
            if (isSolidBody) {
              float eps = 0.008;
              float microW = 0.055 * closeBoost;
              float h0 = e0 + noise(vPos * 18.0) * microW;
              float hx = ridgedFbm((vPos + vec3(eps, 0.0, 0.0)) * freq) + noise((vPos + vec3(eps, 0.0, 0.0)) * 18.0) * microW;
              float hy = ridgedFbm((vPos + vec3(0.0, eps, 0.0)) * freq) + noise((vPos + vec3(0.0, eps, 0.0)) * 18.0) * microW;
              float hz = ridgedFbm((vPos + vec3(0.0, 0.0, eps)) * freq) + noise((vPos + vec3(0.0, 0.0, eps)) * 18.0) * microW;
              vec3 rawGrad = vec3(h0 - hx, h0 - hy, h0 - hz) / eps;
              vec3 tangentGrad = rawGrad - vWorldN * dot(rawGrad, vWorldN);
              float baseBump = (uType == 1)
                ? ((uVariant == 0) ? 0.032 : 0.016)
                : ((uType == 2) ? 0.026 : ((uType == 3) ? 0.024 : 0.014));
              // 大气越厚（临边 vd 越低、太阳掠射 ndl 越低），地形凹凸被大气散射柔和削弱，避免晨昏线锯齿黑坑
              float atmoSmooth = (uType == 1 && uVariant == 0)
                ? smoothstep(-0.08, 0.25, ndl)
                : smoothstep(0.08, 0.52, vd) * smoothstep(-0.04, 0.34, ndl);
              surfN = normalize(vWorldN + tangentGrad * baseBump * atmoSmooth);
            }

            float bumpNdl = dot(surfN, uSunDir);
            float macroDiff = smoothstep(-0.13, 0.38, ndl);
            float reliefShade = mix(0.62, 1.0, smoothstep(-0.18, 0.42, bumpNdl));
            float diff = macroDiff * reliefShade;

            float ringShadow = 1.0;
            if (uHasRing > 0.5) {
              float denom = dot(uSunDir, uRingNormal);
              if (abs(denom) > 0.001) {
                float t = -dot(vWorldRel, uRingNormal) / denom;
                if (t > 0.0) {
                  vec3 hit = vWorldRel + uSunDir * t;
                  float rDist = length(hit);
                  if (rDist > uInnerR && rDist < uOuterR) {
                    float rr = (rDist - uInnerR) / (uOuterR - uInnerR);
                    float bands = 0.45 + 0.35 * sin(rr * 36.0);
                    float cassini = smoothstep(0.025, 0.065, abs(rr - 0.59));
                    ringShadow = 1.0 - bands * cassini * uRingShadowStrength;
                  }
                }
              }
            }

            vec3 surf = pow(max(uBase, vec3(0.0)), vec3(2.2));
            float spec = 0.0;
            vec3 emissive = vec3(0.0);
            vec3 atmoTint = vec3(0.06, 0.22, 0.68);
            float cloudShadow = 1.0;

            if (uType == 4) {
              // 带环气态巨星：两级低频域扭曲厚重云带 + 大风暴涡旋
              float warpLow = fbm5(vec3(vPos.x * 1.35, vPos.y * 2.4, vPos.z * 1.35));
              vec3 pSwirl = vPos * 3.4 + vec3(warpLow * 2.1, -warpLow * 0.92, warpLow * 1.65);
              float swirlChain = fbm5(pSwirl + vec3(fbm5(pSwirl * 2.35) * 1.75));
              float fineStrata = fbm5(vPos * (12.5 + closeBoost * 4.5) + vec3(swirlChain * 2.6, -warpLow * 0.85, swirlChain * 1.9));

              float lat = vPos.y * 4.8 + warpLow * 1.28 + swirlChain * 0.42;
              float zoneWarm = smoothstep(-0.24, 0.26, sin(lat * 2.15 + 0.5));
              float rustBelt = exp(-pow(abs(sin(lat * 2.95 - 0.7)), 2.2) * 4.6);
              float deepBlueBand = smoothstep(0.32, 0.82, cos(lat * 1.55 - 0.35));

              vec3 stormPos1 = (vPos - normalize(vec3(-0.32, 0.06, 0.93))) * vec3(1.12, 2.20, 1.0);
              float dStorm1 = length(stormPos1);
              float stormMask1 = exp(-dStorm1 * dStorm1 * 24.0);
              float stormSwirl1 = 0.5 + 0.5 * sin(dStorm1 * 34.0 - atan(stormPos1.y, stormPos1.x) * 2.0 + fineStrata * 3.8);
              vec3 stormPos2 = (vPos - normalize(vec3(-0.16, -0.24, 0.95))) * vec3(1.22, 2.4, 1.0);
              float dStorm2 = length(stormPos2);
              float stormMask2 = exp(-dStorm2 * dStorm2 * 44.0);
              float stormSwirl2 = 0.5 + 0.5 * sin(dStorm2 * 28.0 + atan(stormPos2.y, stormPos2.x) * 2.0 + fineStrata * 2.8);

              vec3 sapphireBlue = vec3(0.032, 0.072, 0.158);
              vec3 darkViolet = vec3(0.068, 0.044, 0.122);
              vec3 caramelGold = vec3(0.34, 0.205, 0.098);
              vec3 ironRust = vec3(0.26, 0.095, 0.058);
              vec3 paleShear = vec3(0.44, 0.40, 0.37);

              surf = mix(darkViolet, sapphireBlue, deepBlueBand);
              surf = mix(surf, caramelGold, zoneWarm * (0.58 + 0.42 * swirlChain));
              surf = mix(surf, ironRust, clamp(rustBelt * 0.76 + fineStrata * 0.26, 0.0, 0.88));
              surf = mix(surf, paleShear, smoothstep(0.58, 0.88, fineStrata) * (0.34 + 0.28 * zoneWarm));
              vec3 stormCol1 = mix(ironRust * 1.15, paleShear * 0.92, stormSwirl1 * 0.72);
              vec3 stormCol2 = mix(sapphireBlue * 1.35, caramelGold, stormSwirl2 * 0.65);
              surf = mix(surf, stormCol1, clamp(stormMask1 * 0.90, 0.0, 0.92));
              surf = mix(surf, stormCol2, clamp(stormMask2 * 0.72, 0.0, 0.82));
              atmoTint = mix(vec3(0.14, 0.24, 0.48), vec3(0.42, 0.32, 0.28), 0.35);
            } else if (uType == 1) {
              // 冰壳世界：用板块雪原遮罩打断均质蛇皮裂纹，区分极地冰盖、深蓝裂隙与薄大气冰雾
              vec3 pWarp = vPos + vec3(fbm5(vPos * 2.6) - 0.5) * 0.44;
              vec2 tv1 = voronoi3(pWarp * 5.2);
              vec2 tv2 = voronoi3(pWarp * 12.8 + vec3(1.7));
              float frost = fbm5(vPos * 5.5);
              float snowSheet = smoothstep(0.42, 0.72, fbm5(vPos * 2.4 + vec3(4.1)));
              float deepFault = (1.0 - smoothstep(0.012, 0.085, tv1.y)) * (1.0 - snowSheet * 0.65);
              float fineStrike = (1.0 - smoothstep(0.008, 0.052, tv2.y)) * (1.0 - snowSheet * 0.50);

              float dryGrain = 0.90 + 0.16 * noise(vPos * 46.0);
              vec3 viewW = normalize(vViewDir);
              vec3 realHalfV = normalize(uSunDir + viewW);

              if (uVariant == 1) {
                // dys-ice：干爽哑光晶体古冰原（Oren-Nayar 粗糙冰霜漫反射，零塑料圆斑高光）
                vec3 slateIce = vec3(0.10, 0.17, 0.27);
                vec3 glacierTop = vec3(0.34, 0.46, 0.60);
                vec3 snowCap = vec3(0.48, 0.58, 0.69);
                vec3 crevice = vec3(0.022, 0.058, 0.125);
                float basin = smoothstep(0.32, 0.74, frost * 0.62 + e0 * 0.38);
                surf = mix(slateIce, glacierTop, basin);
                surf = mix(surf, snowCap, snowSheet * 0.58);
                surf = mix(surf, crevice, clamp(deepFault * 0.62 + fineStrike * 0.28, 0.0, 0.78));
                float ridgeRim = smoothstep(0.04, 0.09, tv1.y) * (1.0 - smoothstep(0.09, 0.17, tv1.y)) * (1.0 - snowSheet * 0.6);
                surf = (surf + vec3(0.06, 0.10, 0.14) * ridgeRim) * dryGrain;
                diff = mix(diff, orenNayar(surfN, uSunDir, viewW, 0.92), 0.75) * smoothstep(-0.14, 0.24, ndl);
                spec = 0.0;
                atmoTint = vec3(0.22, 0.48, 0.84);
              } else if (uVariant == 2) {
                // ori-ice：欧罗巴 II 覆冰深海极光行星（冰原干爽哑光，仅液态冻海保留真实视线克制太阳波光）
                float seaMask = smoothstep(0.46, 0.56, frost * 0.68 + e0 * 0.32);
                vec3 darkOcean = mix(vec3(0.008, 0.028, 0.078), vec3(0.024, 0.068, 0.155), e0);
                vec3 iceShelf = mix(vec3(0.24, 0.34, 0.46), vec3(0.50, 0.60, 0.70), smoothstep(0.48, 0.84, frost)) * dryGrain;
                surf = mix(darkOcean, iceShelf, seaMask);
                surf = mix(surf, vec3(0.11, 0.21, 0.34), fineStrike * seaMask * 0.32);
                diff = mix(diff, orenNayar(surfN, uSunDir, viewW, 0.88), seaMask * 0.70) * smoothstep(-0.14, 0.24, ndl);
                spec = pow(max(0.0, dot(surfN, realHalfV)), 96.0) * diff * (1.0 - seaMask) * 0.26;
                float auroraBand = exp(-pow(abs(vPos.y) - 0.74, 2.0) * 32.0);
                float auroraCurtain = 0.5 + 0.5 * sin(atan(vPos.z, vPos.x) * 8.0 + frost * 6.0);
                emissive = vec3(0.08, 0.52, 0.42) * auroraBand * auroraCurtain * smoothstep(0.15, -0.35, ndl) * 0.75;
                atmoTint = vec3(0.20, 0.54, 0.86);
              } else {
                // 0 (car-ice-moon)：干爽哑光张裂冰痕卫星（零塑料高光）
                vec3 moonBase = mix(vec3(0.13, 0.18, 0.26), vec3(0.40, 0.48, 0.56), frost * 0.62 + e0 * 0.38);
                surf = mix(moonBase, vec3(0.028, 0.062, 0.115), clamp(deepFault * 0.70 + fineStrike * 0.32, 0.0, 0.84)) * dryGrain;
                diff = mix(diff, orenNayar(surfN, uSunDir, viewW, 0.94), 0.80) * smoothstep(-0.10, 0.22, ndl);
                spec = 0.0;
                atmoTint = vec3(0.16, 0.42, 0.78);
              }
            } else if (uType == 2) {
              // 熔岩行星：干爽粗糙暗黑玄武岩（零塑料镜面反光）+ 板块撕裂橘红岩浆火脉
              vec3 pFault = vPos + vec3(fbm5(vPos * 3.8) - 0.5) * 0.42;
              vec2 plate1 = voronoi3(pFault * 5.2);
              vec2 plate2 = voronoi3(pFault * 13.5 + vec3(2.4));
              float riftMask = 1.0 - smoothstep(0.008, 0.052, plate1.y);
              float riftHalo = 1.0 - smoothstep(0.02, 0.16, plate1.y);
              float subRift = 1.0 - smoothstep(0.005, 0.026, plate2.y);
              float ashZone = smoothstep(0.44, 0.78, fbm5(vPos * 6.2 + vec3(3.1)));
              float magmaHeat = clamp(riftMask * (0.45 + 0.55 * ashZone) + subRift * 0.36, 0.0, 1.0);
              float rockGrain = 0.88 + 0.20 * noise(vPos * 48.0);
              vec3 viewW = normalize(vViewDir);

              if (uVariant == 1) {
                vec3 basalt = mix(vec3(0.016, 0.012, 0.012), vec3(0.072, 0.046, 0.036), smoothstep(0.25, 0.85, e0 + micro));
                surf = mix(basalt, vec3(0.032, 0.024, 0.022), ashZone * 0.55) * rockGrain;
                float calderaPool = smoothstep(0.58, 0.92, magmaHeat) * (1.0 - ashZone * 0.35);
                vec3 magmaCol = mix(vec3(0.55, 0.06, 0.008), vec3(1.15, 0.38, 0.03), smoothstep(0.58, 0.82, calderaPool));
                magmaCol = mix(magmaCol, vec3(1.45, 0.92, 0.32), smoothstep(0.84, 0.98, calderaPool));
                emissive = magmaCol * smoothstep(0.26, 0.78, calderaPool) * 0.85 + vec3(0.18, 0.025, 0.004) * riftHalo * (1.0 - ashZone * 0.6);
                atmoTint = vec3(0.14, 0.035, 0.015);
              } else {
                vec3 obsidian = mix(vec3(0.008, 0.007, 0.009), vec3(0.048, 0.028, 0.022), smoothstep(0.22, 0.82, e0 + micro));
                surf = obsidian * rockGrain;
                float crustBreak = smoothstep(0.32, 0.92, magmaHeat);
                vec3 lavaGlow = mix(vec3(0.42, 0.035, 0.004), vec3(1.05, 0.26, 0.015), smoothstep(0.32, 0.70, crustBreak));
                lavaGlow = mix(lavaGlow, vec3(1.48, 0.88, 0.28), smoothstep(0.76, 0.98, crustBreak));
                emissive = lavaGlow * crustBreak * 0.95 + vec3(0.28, 0.045, 0.008) * riftHalo * (0.45 + 0.55 * ashZone);
                atmoTint = vec3(0.13, 0.028, 0.010);
              }
              diff = mix(diff, orenNayar(surfN, uSunDir, viewW, 0.95), 0.80) * smoothstep(-0.12, 0.26, ndl);
              spec = 0.0;
            } else if (uType == 3) {
              // 荒漠大峡谷行星（火星/阿拉基斯沙丘风）：赭红沙海 + 风蚀沙丘波纹 + Voronoi 赤铁深大裂谷 + 极地干冰冠
              vec3 viewW = normalize(vViewDir);
              vec3 dWarp = vPos + vec3(fbm5(vPos * 2.8) - 0.5) * 0.48;
              vec2 rift1 = voronoi3(dWarp * 4.4);
              float canyonMask = (1.0 - smoothstep(0.012, 0.088, rift1.y)) * smoothstep(0.55, 0.08, abs(vPos.y));
              float dunes = 0.5 + 0.5 * sin((vPos.x * 26.0 + vPos.z * 18.0) + fbm5(vPos * 9.0) * 5.2);
              float dustGrain = 0.88 + 0.20 * noise(vPos * 46.0);
              float polar = smoothstep(0.84, 0.94, abs(vPos.y) + (e0 - 0.5) * 0.10);
              vec3 deepCanyon = vec3(0.065, 0.020, 0.008);
              vec3 rustSand = vec3(0.32, 0.115, 0.042);
              vec3 ochreDune = vec3(0.56, 0.27, 0.11);
              vec3 paleMesa = vec3(0.66, 0.42, 0.24);
              surf = mix(rustSand, ochreDune, smoothstep(0.24, 0.78, e0 * 0.72 + dunes * 0.28));
              surf = mix(surf, paleMesa, smoothstep(0.62, 0.88, fbm5(vPos * 5.4 + vec3(2.3))) * 0.55);
              surf = mix(surf, deepCanyon, clamp(canyonMask * 0.86, 0.0, 0.88));
              surf = mix(surf * dustGrain, vec3(0.76, 0.74, 0.70), polar);
              diff = mix(diff, orenNayar(surfN, uSunDir, viewW, 0.93), 0.82) * smoothstep(-0.14, 0.28, ndl);
              spec = 0.0;
              atmoTint = vec3(0.58, 0.24, 0.08);
            } else if (uType == 6) {
              // 浓雾毒气行星（金星/泰坦风）：琥珀金 × 硫磺绿 × 橄榄黄多层域扭曲厚重旋转气旋云海 + 强瑞利散射厚大气
              vec3 viewW = normalize(vViewDir);
              float tWarp = fbm5(vec3(vPos.x * 1.6, vPos.y * 2.8, vPos.z * 1.6));
              vec3 pSwirl = vPos * 3.8 + vec3(tWarp * 2.4, -tWarp * 0.8, tWarp * 1.9);
              float swirl = fbm5(pSwirl + vec3(fbm5(pSwirl * 2.2) * 1.6));
              float hazeBand = 0.5 + 0.5 * sin(vPos.y * 7.5 + tWarp * 2.6 + swirl * 1.4);
              vec3 deepOlive = vec3(0.08, 0.13, 0.04);
              vec3 sulfurGreen = vec3(0.26, 0.36, 0.09);
              vec3 amberCloud = vec3(0.58, 0.44, 0.12);
              vec3 toxicCream = vec3(0.74, 0.68, 0.34);
              surf = mix(deepOlive, sulfurGreen, smoothstep(0.22, 0.76, swirl));
              surf = mix(surf, amberCloud, hazeBand * (0.55 + 0.45 * swirl));
              surf = mix(surf, toxicCream, smoothstep(0.62, 0.90, fbm5(pSwirl * 2.8)) * 0.48);
              diff = mix(diff, orenNayar(surfN, uSunDir, viewW, 0.86), 0.75) * smoothstep(-0.18, 0.32, ndl);
              spec = 0.0;
              // 厚云深处偶发微弱闪电化学暗辉
              float stormSpark = smoothstep(0.84, 0.96, noise(vPos * 18.0 + vec3(tWarp * 4.0))) * smoothstep(0.10, -0.35, ndl);
              emissive = vec3(0.45, 0.78, 0.24) * stormSpark * 0.32;
              atmoTint = vec3(0.44, 0.56, 0.16);
            } else if (uType == 7) {
              // 海王星/天王星式冷青蓝冰巨星：丝绸孔雀蓝纬向急流带 + 深蓝大暗斑风暴 + 白色甲烷高空卷云条
              vec3 viewW = normalize(vViewDir);
              float jWarp = fbm5(vec3(vPos.x * 1.5, vPos.y * 3.0, vPos.z * 1.5));
              float lat = vPos.y * 6.2 + jWarp * 0.85;
              float bandA = 0.5 + 0.5 * sin(lat * 2.4);
              float bandB = smoothstep(0.35, 0.85, cos(lat * 1.6 - 0.5));
              float cirrus = smoothstep(0.68, 0.90, fbm5(vec3(vPos.x * 9.0, vPos.y * 22.0, vPos.z * 9.0) + vec3(jWarp * 2.2)));
              vec3 darkSpotPos = (vPos - normalize(vec3(-0.24, -0.18, 0.95))) * vec3(1.15, 2.35, 1.0);
              float darkSpot = exp(-dot(darkSpotPos, darkSpotPos) * 32.0);
              vec3 abyssBlue = vec3(0.025, 0.08, 0.26);
              vec3 neptuneBlue = vec3(0.06, 0.22, 0.56);
              vec3 tealJet = vec3(0.10, 0.44, 0.68);
              surf = mix(abyssBlue, neptuneBlue, bandB);
              surf = mix(surf, tealJet, bandA * 0.62);
              surf = mix(surf, vec3(0.015, 0.045, 0.16), darkSpot * 0.78);
              surf = mix(surf, vec3(0.62, 0.82, 0.94), cirrus * 0.42);
              diff = mix(diff, orenNayar(surfN, uSunDir, viewW, 0.80), 0.65) * smoothstep(-0.16, 0.34, ndl);
              spec = 0.0;
              atmoTint = vec3(0.18, 0.56, 0.92);
            } else if (uType == 8) {
              // 真实环形山灰岩卫星（月球/火卫风）：多尺度 Voronoi 撞击坑（坑底阴影 + 坑缘亮脊）+ 高粗糙干爽月壤
              vec3 viewW = normalize(vViewDir);
              vec2 cr1 = voronoi3(vPos * 6.5);
              vec2 cr2 = voronoi3(vPos * 15.0 + vec3(3.2));
              float bowl1 = smoothstep(0.32, 0.08, cr1.x);
              float rim1 = exp(-pow((cr1.x - 0.30) / 0.055, 2.0));
              float bowl2 = smoothstep(0.28, 0.06, cr2.x);
              float rim2 = exp(-pow((cr2.x - 0.26) / 0.05, 2.0));
              float maria = smoothstep(0.35, 0.68, fbm5(vPos * 3.2));
              float regolith = 0.88 + 0.22 * noise(vPos * 56.0);
              vec3 darkMaria = vec3(0.085, 0.090, 0.102);
              vec3 highland = vec3(0.28, 0.285, 0.295);
              surf = mix(darkMaria, highland, maria);
              surf *= (1.0 - bowl1 * 0.34 - bowl2 * 0.22);
              surf += vec3(0.14, 0.14, 0.145) * (rim1 * 0.55 + rim2 * 0.32);
              surf *= regolith;
              diff = mix(diff, orenNayar(surfN, uSunDir, viewW, 0.96), 0.88) * smoothstep(-0.08, 0.24, ndl);
              spec = 0.0;
              atmoTint = vec3(0.14, 0.16, 0.20);
            } else {
              // Terrestrial (0) & Ecumenopolis (5)：陆地干爽哑光，仅液态海洋保留真实视线克制太阳耀斑
              vec3 viewW = normalize(vViewDir);
              vec3 realHalfV = normalize(uSunDir + viewW);
              float elev = fbm5(vPos * 3.4) + micro * 0.35;
              float isLand = smoothstep(0.47, 0.505, elev);
              vec3 ocean = mix(vec3(0.003, 0.014, 0.042), vec3(0.008, 0.032, 0.085), noise(vPos * 22.0));
              vec3 land = mix(vec3(0.018, 0.032, 0.020), vec3(0.068, 0.048, 0.034), smoothstep(0.50, 0.72, elev));
              land = mix(land, vec3(0.16, 0.14, 0.12), smoothstep(0.70, 0.85, elev));
              if (uType == 5) land = mix(land, vec3(0.024, 0.032, 0.052), 0.78);
              surf = mix(ocean, land, isLand);
              cloudShadow = paSampleCloudShadow(vPos, uAtmoSunDir, uAtmoTime, uCloudShadowStrength * 1.35);
              spec = pow(max(0.0, dot(surfN, realHalfV)), 92.0) * (1.0 - isLand) * diff * cloudShadow * 0.28;
              vec2 v1 = voronoi3(vPos * 38.0 + vec3(noise(vPos * 14.0) * 0.28));
              vec2 v2 = voronoi3(vPos * 82.0 + vec3(noise(vPos * 28.0) * 0.20));
              float spiderRoads = smoothstep(0.044, 0.005, v1.y) * 0.55 + smoothstep(0.042, 0.006, v2.y) * 0.35;
              float cityHubs = exp(-v1.x * 24.0) * 0.95 + exp(-v2.x * 32.0) * 0.72;
              float metroRegion = smoothstep(0.42, 0.72, noise(vPos * 14.5));
              float nightMask = smoothstep(-0.04, 0.16, -ndl);
              emissive = vec3(1.25, 0.78, 0.26) * metroRegion * (spiderRoads * 0.65 + cityHubs * 0.85) * nightMask * (uType == 5 ? 0.92 : 0.45);
            }

            if (uType == 4 || uType == 7) {
              vec3 shearedP = paApplyZonalShear(vPos, uAtmoTime, 1.15);
              float eddy = paSurfNoise(shearedP * 7.5 + vec3(uAtmoTime * 0.08, 0.0, 0.0)) - 0.5;
              surf *= (1.0 + eddy * 0.16);
            }
            float litFactor = (0.0008 + 0.92 * diff * ringShadow * cloudShadow);
            float hasDenseAtmo = (uType == 8)
              ? 0.03
              : ((uType == 1 && uVariant == 0) ? 0.14 : ((uType == 6) ? 0.96 : ((uType == 2) ? 0.42 : ((uType == 4 || uType == 7) ? 0.55 : 0.78))));
            float sunGate = smoothstep(-0.14, 0.46, ndl);
            float twilightBand = exp(-pow((ndl - 0.02) / 0.16, 2.0)) * (0.35 + 0.65 * (1.0 - vd));
            vec3 twilightCol = (uType == 2 || uType == 3)
              ? vec3(0.50, 0.18, 0.06)
              : ((uType == 6) ? vec3(0.56, 0.62, 0.18) : atmoTint * 0.72);
            float rim = pow(1.0 - vd, 3.6) * sunGate;
            float aerial = pow(1.0 - vd, 2.2) * (0.16 + 0.44 * hasDenseAtmo) * sunGate;
            float darkSide = smoothstep(0.06, -0.36, ndl);
            vec3 nightCue = (uType == 4)
              ? (surf * 0.032 + vec3(0.010, 0.014, 0.028) * pow(1.0 - vd, 3.2)) * darkSide
              : vec3(0.0);
            vec3 hazeLight = atmoTint * (0.28 + 0.52 * sunGate);
            vec3 finalCol = mix(surf * litFactor, hazeLight, aerial) + vec3(spec) + atmoTint * rim * (0.38 + 0.34 * hasDenseAtmo) + twilightCol * twilightBand * hasDenseAtmo * 0.36 + nightCue + emissive;
            gl_FragColor = vec4(finalCol, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    group.add(body);
    group.userData.planetBody = body;
    this.animatedObjects.push({ obj: body, rotY: 0.008 });

    // Layer 2 & 3: Phase D 活体动态大气（差速纬向急流动态云层 + 瑞利/米氏地平线薄纱散射晕 + 磁极流动极光）
    const pTypeName = w.planetType || (w.ring ? 'gas' : 'terrestrial');
    const hasLivingClouds = ['terrestrial', 'ecumenopolis', 'gas', 'iceGiant', 'toxic', 'ice'].includes(pTypeName) && !(pType === 1 && (w.planetVariant ?? 0) === 0);
    const hasLivingLimb = ['terrestrial', 'ecumenopolis', 'gas', 'iceGiant', 'toxic', 'ice'].includes(pTypeName);
    const hasPolarAurora = ['terrestrial', 'ecumenopolis', 'gas', 'iceGiant'].includes(pTypeName);

    const updaters = [(elapsed, nextSun) => atmoPatch.update(elapsed, nextSun)];
    if (hasLivingClouds) {
      const cloudShell = createDynamicCloudShell(THREE, {
        radius: w.radius,
        sunDir,
        planetType: pTypeName,
        variant: w.planetVariant ?? 0,
        baseColor: w.color,
      });
      group.add(cloudShell.mesh);
      this.planetAtmoDisposables.push(cloudShell.mesh.geometry, cloudShell.material);
      updaters.push((elapsed, nextSun) => cloudShell.update(elapsed, nextSun));
    }
    if (hasLivingLimb) {
      const limbShell = createAtmosphereLimbShell(THREE, {
        radius: w.radius,
        sunDir,
        planetType: pTypeName,
        baseColor: w.color,
      });
      group.add(limbShell.mesh);
      this.planetAtmoDisposables.push(limbShell.mesh.geometry, limbShell.material);
      updaters.push((elapsed, nextSun) => limbShell.update(elapsed, nextSun));
    }
    if (hasPolarAurora) {
      const auroraShell = createPolarAuroraShell(THREE, {
        radius: w.radius,
        sunDir,
        planetType: pTypeName,
      });
      group.add(auroraShell.mesh);
      this.planetAtmoDisposables.push(auroraShell.mesh.geometry, auroraShell.material);
      updaters.push((elapsed, nextSun) => auroraShell.update(elapsed, nextSun));
    }
    // Solar-Atlas 数学天文现象层（活火山硫磺喷羽 / 冰火山南极喷流 / 气态巨星等离子环与 E 环 / 偏心磁极极光 / 瑞利黄昏红移 / 泰坦光化学霾）
    const phenom = attachExploreCelestialPhenomena(THREE, group, body, w, sunDir);
    if (phenom.disposables?.length) this.planetAtmoDisposables.push(...phenom.disposables);
    if (phenom.updaters?.length) updaters.push(...phenom.updaters);
    this.planetAtmoUpdaters.push({ group, starPos: starPos.clone(), updaters });

    // 第四层：多尺度宽窄丝绸颗粒星环（fwidth 频域抗闪烁过滤 + 精确球体阴影本影 + 清晰前后遮挡）
    if (w.ring) {
      const pRing = new THREE.Mesh(
        new THREE.RingGeometry(w.radius * 1.32, w.radius * 2.42, 160),
        new THREE.ShaderMaterial({
          uniforms: {
            uInner: { value: w.radius * 1.32 },
            uOuter: { value: w.radius * 2.42 },
            uPlanetR: { value: w.radius },
            uSunDir: { value: sunDir },
          },
          transparent: true, side: THREE.DoubleSide, depthWrite: false,
          vertexShader: `
            varying vec3 vLocal; varying vec3 vWorldRel;
            void main(){
              vLocal = position;
              vWorldRel = (modelMatrix * vec4(position, 1.0)).xyz - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uInner; uniform float uOuter; uniform float uPlanetR; uniform vec3 uSunDir;
            varying vec3 vLocal; varying vec3 vWorldRel;
            float hash1(float p){ return fract(sin(p * 127.1) * 43758.5453); }
            float noise1(float p){ float i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(hash1(i), hash1(i+1.0), f); }
            float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x), f.y); }
            void main(){
              float r = (length(vLocal.xy) - uInner) / (uOuter - uInner);
              float ang = atan(vLocal.y, vLocal.x);
              float dr = max(fwidth(r), 0.0004);
              // 屏幕空间导数自适应抗闪烁过滤：保留细腻径向环纹与切向碎冰微粒肌理
              float aaMid = smoothstep(0.065, 0.003, dr * 16.0);
              float aaFine = smoothstep(0.032, 0.002, dr * 40.0);
              float macroZones = 0.34 + 0.66 * noise1(r * 22.0 + 0.7);
              float subZones = 0.5 + 0.5 * noise1(r * 52.0 + 3.1);
              float midRinglets = (0.5 + 0.5 * sin(r * 135.0 + noise1(r * 15.0) * 2.8)) * aaMid + 0.5 * (1.0 - aaMid);
              float microGrain = (noise2(vec2(r * 240.0, cos(ang) * 14.0 + sin(ang) * 14.0)) * 0.6 + noise1(r * 320.0) * 0.4) * aaFine + 0.5 * (1.0 - aaFine);
              float bands = clamp(0.18 + 0.82 * (macroZones * 0.38 + subZones * 0.24 + midRinglets * 0.24 + microGrain * 0.14), 0.0, 1.0);

              // 多层级宽窄间隙（暗淡 C 内纱、B 主环精细暗纹、卡西尼主缝、恩克窄缝）
              float innerCRing = mix(0.24, 1.0, smoothstep(0.04, 0.22, r));
              float innerDivision = smoothstep(0.005, 0.014, abs(r - 0.19));
              float secondaryGap = smoothstep(0.007, 0.017, abs(r - 0.36));
              float cassiniMain = smoothstep(0.018, 0.042, abs(r - 0.58));
              float outerDivision = smoothstep(0.004, 0.012, abs(r - 0.73));
              float enckeGap = smoothstep(0.006, 0.016, abs(r - 0.86));
              float edge = smoothstep(0.0, 0.06, r) * smoothstep(1.0, 0.88, r);

              // 解析射线-球体本影相交
              float b = dot(vWorldRel, uSunDir);
              float c = dot(vWorldRel, vWorldRel) - uPlanetR * uPlanetR;
              float disc = b * b - c;
              float shadow = 1.0;
              if (b < 0.0 && disc > 0.0) {
                float penumbra = 1.0 - smoothstep(0.0, uPlanetR * uPlanetR * 0.09, disc);
                shadow = mix(0.018, 1.0, penumbra);
              }

              vec3 dustShadowTone = vec3(0.09, 0.095, 0.13);
              vec3 icyAmberTone = mix(vec3(0.40, 0.34, 0.32), vec3(0.64, 0.56, 0.50), macroZones);
              icyAmberTone = mix(icyAmberTone, vec3(0.48, 0.52, 0.58), smoothstep(0.60, 0.90, r) * 0.42);
              // Solar-Atlas 冰环微粒结晶闪耀（近距离掠过冰环时呈现细腻碎冰高光）
              float iceSparkle = pow(noise2(vec2(r * 420.0, ang * 92.0)), 6.0) * aaFine * 0.55;
              vec3 col = (mix(dustShadowTone, icyAmberTone, bands) + vec3(0.88, 0.94, 1.0) * iceSparkle) * shadow;
              float gaps = innerCRing * innerDivision * secondaryGap * cassiniMain * outerDivision * enckeGap;
              float alpha = bands * gaps * edge * mix(0.92, 0.80, 1.0 - shadow);
              gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `,
        }),
      );
      pRing.rotation.copy(ringTilt);
      group.add(pRing);
    }

    // Self-Illuminated Orbital Ring with Pinpoint Beacons (refined slim tether, zero edge clipping)
    if (w.hasOrbitalRing) {
      const rHolder = new THREE.Group();
      const ringRad = w.radius * 1.13;
      const oRing = new THREE.Mesh(
        new THREE.TorusGeometry(ringRad, 0.42, 8, 128),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.30, emissive: 0x0f172a, emissiveIntensity: 0.7 }),
      );
      const oGlowGold = new THREE.Mesh(
        new THREE.TorusGeometry(ringRad - 0.42, 0.14, 6, 128),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 1.0, 0.35) }),
      );
      const navCount = 120;
      const navInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.3, 0.65) }), navCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < navCount; i += 1) {
        const a = (i / navCount) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * ringRad, Math.sin(a) * ringRad, 0.6);
        dummy.updateMatrix();
        navInst.setMatrixAt(i, dummy.matrix);
      }
      rHolder.add(oRing, oGlowGold, navInst);
      rHolder.rotation.set(Math.PI * 0.41, 0.22, -0.18);
      group.add(rHolder);
      this.animatedObjects.push({ obj: rHolder, rotZ: 0.02 });
    }

    // 挂载实时太阳光方向向量，供开普勒公转时每帧更新真实昼夜晨昏线与环影
    group.userData.sunDir = sunDir;
    group.userData.fixedSun = Boolean(w.planetStarPos);

    group.position.copy(planetPos);
    return group;
  }

  // 3D 小行星/碎岩环带（InstancedMesh 真实受光不规则碎岩，整环缓慢公转）
  #buildAsteroidBelt(w) {
    const group = new THREE.Group();
    const count = w.count ?? 220;
    const innerR = w.innerR ?? 95;
    const outerR = w.outerR ?? 145;
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const posAttr = rockGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i += 1) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const n = 0.78 + 0.36 * Math.sin(vx * 5.2 + vy * 3.7) * Math.cos(vz * 4.3);
      posAttr.setXYZ(i, vx * n, vy * (n * 0.86), vz * n);
    }
    rockGeo.computeVertexNormals();
    const rockMat = new THREE.MeshStandardMaterial({
      color: w.color ?? 0x767068,
      roughness: 0.94,
      metalness: 0.08,
      flatShading: true,
    });
    const inst = new THREE.InstancedMesh(rockGeo, rockMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      // 确定性伪随机分布，画面稳定可复现
      const s1 = Math.abs(Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
      const s2 = Math.abs(Math.sin(i * 78.233 + 1.7182) * 24634.6345) % 1;
      const s3 = Math.abs(Math.sin(i * 39.425 + 9.2131) * 19532.3123) % 1;
      const ang = (i / count) * Math.PI * 2 + (s1 - 0.5) * 0.25;
      const r = innerR + s2 * (outerR - innerR);
      const isWideBelt = innerR > 600;
      const yOff = (s3 - 0.5) * (isWideBelt ? Math.max(28, (outerR - innerR) * 0.16) : 12.0);
      const scale = isWideBelt
        ? (2.1 + Math.pow(s1, 2.2) * 8.2)
        : (0.55 + Math.pow(s1, 2.2) * 2.4);
      dummy.position.set(Math.cos(ang) * r, yOff, Math.sin(ang) * r);
      dummy.rotation.set(s1 * 6.28, s2 * 6.28, s3 * 6.28);
      dummy.scale.set(scale * (0.8 + s2 * 0.5), scale * (0.7 + s3 * 0.4), scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
    group.position.set(...w.pos);
    if (Array.isArray(w.tilt)) {
      group.rotation.set(w.tilt[0], w.tilt[1], w.tilt[2]);
    }
    this.animatedObjects.push({ obj: group, rotY: 0.014 });
    return group;
  }

  // 双尾活跃冰彗星（明亮冰晶彗核 + 笔直冰蓝离子尾 + 微弯暖白尘埃尾）
  #buildComet(w, starPos) {
    const group = new THREE.Group();
    const pos = new THREE.Vector3(...w.pos);
    const awayDir = pos.clone().sub(starPos).normalize();
    const tailLen = w.tailLen ?? 46;

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(w.radius * 0.36, 16, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.72, 1.95) }),
    );
    const coma = new THREE.Mesh(
      new THREE.PlaneGeometry(w.radius * 3.8, w.radius * 3.8),
      new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          varying vec2 vUv;
          void main(){
            float r = length(vUv);
            float g = exp(-r * r * 5.8) * 0.85 + exp(-r * 2.8) * 0.25;
            gl_FragColor = vec4(0.62, 0.88, 1.15, clamp(g * smoothstep(1.0, 0.15, r), 0.0, 0.92));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    group.add(core, coma);

    const makeTail = (len, width, colRGB, alphaScale) => {
      const geo = new THREE.ConeGeometry(width, len, 18, 1, true);
      geo.rotateX(Math.PI / 2);
      geo.translate(0, 0, len * 0.5);
      const mat = new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          varying vec2 vUv;
          void main(){
            float along = vUv.y;
            float radial = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159), 1.6);
            float fade = pow(max(0.0, 1.0 - along), 1.85) * smoothstep(0.0, 0.06, along);
            gl_FragColor = vec4(${colRGB}, clamp(fade * radial * ${alphaScale}, 0.0, 0.72));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      return new THREE.Mesh(geo, mat);
    };

    // 1) 笔直纤长的电光冰蓝离子尾（严格背离恒星方向）
    const ionTail = makeTail(tailLen, w.radius * 0.85, 'vec3(0.32, 0.78, 1.25)', '0.58');
    ionTail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), awayDir);
    // 2) 微偏角度的暖白尘埃尾
    const dustDir = awayDir.clone().add(new THREE.Vector3(0.16, -0.14, 0.05)).normalize();
    const dustTail = makeTail(tailLen * 0.78, w.radius * 1.45, 'vec3(0.95, 0.84, 0.65)', '0.36');
    dustTail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dustDir);

    group.add(ionTail, dustTail);
    group.position.copy(pos);
    return group;
  }

  // 高速旋转脉冲中子星（致密蓝白磁星核 + 双极相对论等离子喷流 + 偶极磁力线光环）
  #buildPulsar(w) {
    const group = new THREE.Group();
    const spinPivot = new THREE.Group();
    const uTime = { value: 0 };

    // 致密高能蓝白中子星核与柔和电离晕
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(w.radius * 0.24, 32, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.95, 2.35) }),
    );
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(w.radius * 2.6, w.radius * 2.6),
      new THREE.ShaderMaterial({
        uniforms: { uTime },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; varying vec2 vUv;
          void main(){
            float r = length(vUv);
            float pulse = 0.88 + 0.12 * sin(uTime * 10.0);
            float g = (exp(-r * r * 7.5) * 0.95 + exp(-r * 2.6) * 0.34) * pulse;
            gl_FragColor = vec4(vec3(0.32, 0.88, 1.28) * g, clamp(g * smoothstep(1.0, 0.12, r), 0.0, 0.95));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    group.add(core, halo);

    // 双极相对论等离子喷流锥（基于视角法线柔化边缘，消除硬圆锥轮廓线）
    const jetLen = w.radius * 4.6;
    const jetMat = new THREE.ShaderMaterial({
      uniforms: { uTime },
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv; varying vec3 vVN;
        void main(){
          vUv = uv;
          vVN = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime; varying vec2 vUv; varying vec3 vVN;
        void main(){
          float along = vUv.y;
          float wave = 0.78 + 0.22 * sin(along * 28.0 - uTime * 14.0);
          float edgeSoft = pow(abs(dot(normalize(vVN), vec3(0.0, 0.0, 1.0))), 2.6);
          float coreBeam = pow(abs(dot(normalize(vVN), vec3(0.0, 0.0, 1.0))), 6.5);
          float fade = pow(max(0.0, 1.0 - along), 1.55) * smoothstep(0.0, 0.06, along);
          vec3 col = mix(vec3(0.18, 0.72, 1.25), vec3(0.88, 1.02, 1.38), coreBeam * 0.75 + (1.0 - along) * 0.35);
          float a = fade * (edgeSoft * 0.52 + coreBeam * 0.65) * wave;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    for (const dir of [1, -1]) {
      const jGeo = new THREE.ConeGeometry(w.radius * 0.44, jetLen, 28, 1, true);
      if (dir < 0) jGeo.rotateX(Math.PI);
      jGeo.translate(0, dir * jetLen * 0.5, 0);
      const jMesh = new THREE.Mesh(jGeo, jetMat);
      spinPivot.add(jMesh);
    }

    // 柔和电离磁力线微晕环（纤细半透明，不做硬原子符号线条）
    for (let mi = 0; mi < 2; mi += 1) {
      const mRing = new THREE.Mesh(
        new THREE.TorusGeometry(w.radius * (0.78 + mi * 0.32), 0.14, 8, 56),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 0.82, 1.18), transparent: true, opacity: 0.18 - mi * 0.05 }),
      );
      mRing.rotation.set(Math.PI * 0.5, mi * (Math.PI * 0.5), 0.18);
      spinPivot.add(mRing);
    }
    spinPivot.rotation.set(0.32, 0.15, -0.42);
    group.add(spinPivot);
    group.position.set(...w.pos);

    this.animatedObjects.push({ uniformTime: uTime });
    this.animatedObjects.push({ obj: spinPivot, rotY: 0.85 });
    return group;
  }

  startWarp(targetSystemId) {
    if (this.carrierAtBerth) return false;
    if (this.warpState !== 'idle' || targetSystemId === this.currentSystemId) return false;
    const target = STAR_SYSTEMS.find((s) => s.id === targetSystemId);
    if (!target) return false;
    // 若在星系全景或河系宏观中点击跃迁，自动切回星舰巡航视角体验超空间穿越
    if (this.cameraMode === 'galaxy' || this.cameraMode === 'system') {
      this.cameraMode = 'cruise';
      this.galaxyGroup.visible = false;
      if (this.orbitGuideGroup) this.orbitGuideGroup.visible = false;
      this.systemGroup.visible = true;
    }
    this.warpTargetId = targetSystemId;
    this.warpCosmos?.setDestinationTint(target.starColor || 0xf5e2bc);
    this.warpState = 'charging';
    this.warpTimer = 0;
    this.onStateChange?.(this.getStatus());
    return true;
  }

  // 一键超空间跃迁直达 28,000 x 700 km 母港环内空气跃迁信标
  warpToHomeportInterior() {
    if (this.carrierAtBerth || this.warpState !== 'idle') return false;
    if (this.cameraMode === 'galaxy' || this.cameraMode === 'system') {
      this.cameraMode = 'cruise';
      this.galaxyGroup.visible = false;
      if (this.orbitGuideGroup) this.orbitGuideGroup.visible = false;
      this.systemGroup.visible = true;
    }
    this.warpTargetId = 'homeport-interior';
    this.warpCosmos?.setDestinationTint(0xfff2dc);
    this.warpState = 'charging';
    this.warpTimer = 0;
    this.onStateChange?.(this.getStatus());
    return true;
  }

  #placeShipAtRingInteriorWarp({ instantCam = false } = {}) {
    if (this.currentSystemId !== 'imperial-core' || !this.homeportRingRoot) return false;
    this.colonyStationGroup?.updateMatrixWorld(true);
    this.homeportRingRoot.updateMatrixWorld(true);
    // 空降在距地面仅 38 单位（~380 km）的低空观景航道，700 km 宽阔都市铺满左右视野，正前方主地标巍峨耸立！
    const spawnLocal = new THREE.Vector3(1352.0, -10.0, -68.0);
    const lookLocal = new THREE.Vector3(1366.0, -12.0, 75.0);
    const spawnWorld = spawnLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);
    const lookWorld = lookLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);

    this.ringEntryAssist = true;
    this.ringEntryManualHold = 0;
    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.lockedWonderId = 'imp-station';

    this.shipPos.copy(spawnWorld);
    this.shipGroup.position.copy(spawnWorld);
    const dir = lookWorld.clone().sub(spawnWorld).normalize();
    this.shipYaw = Math.atan2(-dir.x, -dir.z);
    this.shipPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.85, 0.85));
    this.shipRoll = 0;
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
    this.setCameraMode('cruise');
    this.camYawOffset = 0;
    this.camPitch = 0.08;
    this.camDist = 14.5;
    this.setImpulse(1);
    this.ringEntryBlend = 1.0;
    this.ringEntryInAir = true;
    if (instantCam) {
      this._camLookTarget.copy(lookWorld);
    }
    this.onStateChange?.(this.getStatus());
    return true;
  }

  triggerScan() {
    this.scanTimer = 0.001;
    this.scanRing.visible = true;
    this.scanRing.position.copy(this.shipPos);
    this.scanRing.scale.setScalar(1);

    // 若位于母港环内，优先检测扫描命中的准晶共鸣信标
    if (this.currentSystemId === 'imperial-core' && this.homeportRingRoot && this.resonanceController) {
      this.homeportRingRoot.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(this.homeportRingRoot.matrixWorld).invert();
      const localShip = this.shipPos.clone().applyMatrix4(inv);
      let nearBeacon = null;
      let nearBeaconDist = Infinity;
      for (const b of this.resonanceController.beacons) {
        const d = localShip.distanceTo(b.localPos);
        if (d < nearBeaconDist) { nearBeaconDist = d; nearBeacon = b; }
      }
      if (nearBeacon && nearBeaconDist <= Math.max(48, nearBeacon.triggerRadius * 2.0)) {
        const res = this.resonanceController.triggerResonance(nearBeacon.id);
        return {
          hit: true,
          distance: Math.round(nearBeaconDist),
          wonder: { id: nearBeacon.id, name: nearBeacon.name, kind: '准晶共鸣信标', desc: nearBeacon.desc },
          resonance: res,
        };
      }
    }

    let closest = null;
    let minD = Infinity;
    for (const item of this.wonderMeshes) {
      const d = Math.max(1, this.shipPos.distanceTo(item.mesh.position) - (item.spec.radius || 0));
      if (d < minD) { minD = d; closest = item.spec; }
    }
    if (closest && minD < 260) {
      this.discoveredIds.add(closest.id);
      this.archiveStore?.markWonderDiscovered(closest.id);
      this.onStateChange?.(this.getStatus());
      return { hit: true, distance: Math.round(minD), wonder: closest };
    }
    return { hit: false, distance: null, wonder: null };
  }

  toggleShield() {
    this.shieldActive = !this.shieldActive;
    if (this.shieldActive) this.shieldPulseTimer = 0.85;
    this.onStateChange?.(this.getStatus());
    return this.shieldActive;
  }

  // ELYSANTHEM 准晶星核内部 360° 全景控制舱（珍珠白玉流线弧形操控台 + 发丝级暖金测地线全息星盘仪）
  #setupBridgeInterior() {
    this.interiorBridge = new StarshipInteriorBridge({
      starFlareTexture: this.starshipCoreFlare?.material?.map ?? null,
    });
    this.bridgeGroup = this.interiorBridge.group;
    this.bridgeConsoleUniforms = this.interiorBridge.uniforms;
    this.bridgeHoloSpin = this.interiorBridge.astrolabeGimbal;
    this.shipGroup.add(this.bridgeGroup);
  }

  #clearWeaponEffects() {
    while (this.weaponEffectGroup.children.length > 0) {
      this.weaponEffectGroup.remove(this.weaponEffectGroup.children[0]);
    }
    this.orbitalBeams = [];
    this.kineticProjectiles = [];
    this.impactEffects = [];
    for (const c of this.planetCraters) {
      c.mesh.parent?.remove(c.mesh);
    }
    this.planetCraters = [];
    this.craterCount = 0;
    this.lastStrikeInfo = null;
  }

  setWeaponMode(mode) {
    this.weaponMode = mode === 'kinetic' ? 'kinetic' : 'beam';
    if (this.bridgeConsoleUniforms) {
      this.bridgeConsoleUniforms.uWeaponMode.value = this.weaponMode === 'kinetic' ? 1.0 : 0.0;
    }
    this.onStateChange?.(this.getStatus());
    return this.weaponMode;
  }

  toggleWeaponMode() {
    return this.setWeaponMode(this.weaponMode === 'beam' ? 'kinetic' : 'beam');
  }

  repairPlanets() {
    for (const c of this.planetCraters) {
      c.mesh.parent?.remove(c.mesh);
    }
    this.planetCraters = [];
    this.craterCount = 0;
    this.lastStrikeInfo = null;
    this.onStateChange?.(this.getStatus());
    return true;
  }

  // 解析计算当前视野正前方最近可打击行星/卫星球面交点（精确射线求交 + 30° 锥角智能锁定）
  getAimTarget() {
    if (this.cameraMode === 'galaxy' || this.warpState !== 'idle') return null;
    const rayOrigin = this.camera.position.clone();
    const rayDir = new THREE.Vector3();
    this.camera.getWorldDirection(rayDir).normalize();

    let exactBest = null;
    let assistBest = null;
    const center = new THREE.Vector3();

    for (const item of this.wonderMeshes) {
      if (!item.spec.planetType) continue;
      item.mesh.getWorldPosition(center);
      const effScale = item.mesh.scale?.x ?? 1;
      const r = (item.spec.radius || 14) * effScale;
      const oc = center.clone().sub(rayOrigin);
      const proj = oc.dot(rayDir);
      if (proj <= 0) continue;

      const distSq = oc.lengthSq();
      const perpSq = distSq - proj * proj;
      if (perpSq <= r * r) {
        const thc = Math.sqrt(Math.max(0, r * r - perpSq));
        const tHit = proj - thc;
        if (tHit > 1.0 && (!exactBest || tHit < exactBest.dist)) {
          const hitPoint = rayOrigin.clone().addScaledVector(rayDir, tHit);
          const hitNormal = hitPoint.clone().sub(center).normalize();
          exactBest = { item, hitPoint, hitNormal, dist: tHit, radius: r, name: item.spec.name };
        }
      } else {
        const dist = Math.sqrt(distSq);
        const cosAng = proj / Math.max(0.001, dist);
        // 视场前方 30° 锥角内智能辅助锁定（优先已锁定天体）
        if (cosAng > 0.866) {
          const score = (item.spec.id === this.lockedWonderId ? 0.45 : 1.0) * (1 - cosAng) * dist;
          if (!assistBest || score < assistBest.score) {
            // 取面向舰船/相机的球面正面交点并附加轻微随机散布
            const toCam = rayOrigin.clone().sub(center).normalize();
            const hitPoint = center.clone().addScaledVector(toCam, r);
            assistBest = {
              item,
              hitPoint,
              hitNormal: toCam,
              dist: Math.max(1, dist - r),
              radius: r,
              name: item.spec.name,
              score,
            };
          }
        }
      }
    }
    return exactBest ?? assistBest;
  }

  #getMuzzlePositions() {
    this.shipGroup.updateMatrixWorld(true);
    const leftLocal = this.cameraMode === 'bridge'
      ? new THREE.Vector3(-1.95, 0.18, -5.8)
      : new THREE.Vector3(-1.75, -0.05, -4.6);
    const rightLocal = this.cameraMode === 'bridge'
      ? new THREE.Vector3(1.95, 0.18, -5.8)
      : new THREE.Vector3(1.75, -0.05, -4.6);
    return [
      leftLocal.applyMatrix4(this.shipGroup.matrixWorld),
      rightLocal.applyMatrix4(this.shipGroup.matrixWorld),
    ];
  }

  #spawnOrbitalBeam(startPos, endPos, isRight) {
    const dir = endPos.clone().sub(startPos);
    const len = Math.max(4, dir.length());
    const uTime = { value: isRight ? 0.5 : 0.0 };
    const uAlpha = { value: 1.0 };
    const geo = new THREE.CylinderGeometry(0.055, 0.13, len, 12, 1, true);
    geo.translate(0, len * 0.5, 0);
    geo.rotateX(Math.PI * 0.5);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime, uAlpha },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform float uAlpha; varying vec2 vUv;
        void main(){
          float pulse = 0.72 + 0.28 * sin(vUv.y * 42.0 - uTime * 36.0);
          float edge = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159), 1.8);
          float endFade = smoothstep(0.0, 0.03, vUv.y);
          vec3 col = mix(vec3(0.12, 0.72, 1.45), vec3(1.45, 1.08, 0.65), pow(edge, 2.4));
          gl_FragColor = vec4(col * (0.85 + pulse * 0.75), clamp(edge * endFade * uAlpha * 0.92, 0.0, 0.96));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(startPos);
    mesh.lookAt(endPos);
    this.weaponEffectGroup.add(mesh);
    this.orbitalBeams.push({ mesh, uTime, uAlpha, age: 0, dur: 0.78 });
  }

  #spawnKineticRound(startPos, targetInfo, fallbackEnd) {
    const endPos = targetInfo ? targetInfo.hitPoint.clone() : fallbackEnd.clone();
    const totalDist = Math.max(10, startPos.distanceTo(endPos));
    const speed = Math.max(140, totalDist / 0.42);
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.45, 0.85) }),
    );
    const trailGeo = new THREE.ConeGeometry(0.38, 10.5, 10, 1, true);
    trailGeo.rotateX(-Math.PI * 0.5);
    trailGeo.translate(0, 0, -5.25);
    const trail = new THREE.Mesh(
      trailGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.45, 0.72, 0.22),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    group.add(core, trail);
    group.position.copy(startPos);
    group.lookAt(endPos);
    this.weaponEffectGroup.add(group);
    this.kineticProjectiles.push({
      mesh: group,
      startPos: startPos.clone(),
      endPos,
      dir: endPos.clone().sub(startPos).normalize(),
      speed,
      traveled: 0,
      totalDist,
      targetInfo,
    });
  }

  // 命中星球表面：大气电离炽白爆闪 + 贴合球面扩散冲击波环 + 等离子碎屑火花 + 持久灼热发光弹坑（随行星自转）
  #triggerPlanetImpact(targetInfo, mode = 'beam') {
    const { item, hitPoint, hitNormal, radius } = targetInfo;
    const isKinetic = mode === 'kinetic';
    const scaleFactor = Math.max(0.65, Math.min(3.2, radius / 15.0)) * (isKinetic ? 1.38 : 1.0);

    // 1. 大气电离炽白爆闪球
    const flashMat = new THREE.MeshBasicMaterial({
      color: isKinetic ? new THREE.Color(1.85, 1.15, 0.45) : new THREE.Color(0.65, 1.45, 1.85),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flash = new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 14), flashMat);
    flash.position.copy(hitPoint).addScaledVector(hitNormal, 0.22 * scaleFactor);
    flash.scale.setScalar(1.1 * scaleFactor);
    this.weaponEffectGroup.add(flash);

    // 2. 贴合球面法线的扩散冲击波光环
    const ringMat = new THREE.MeshBasicMaterial({
      color: isKinetic ? new THREE.Color(1.65, 0.72, 0.24) : new THREE.Color(0.38, 0.92, 1.55),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.68, 1.0, 40), ringMat);
    shockRing.position.copy(hitPoint).addScaledVector(hitNormal, 0.28 * scaleFactor);
    const up = new THREE.Vector3(0, 0, 1);
    shockRing.quaternion.setFromUnitVectors(up, hitNormal);
    shockRing.scale.setScalar(0.9 * scaleFactor);
    this.weaponEffectGroup.add(shockRing);

    // 3. 18 颗高速飞溅等离子火花
    const sparkCount = 18;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkVel = [];
    const tangentA = new THREE.Vector3(1, 0, 0);
    if (Math.abs(hitNormal.dot(tangentA)) > 0.9) tangentA.set(0, 1, 0);
    tangentA.crossVectors(hitNormal, tangentA).normalize();
    const tangentB = new THREE.Vector3().crossVectors(hitNormal, tangentA).normalize();
    for (let i = 0; i < sparkCount; i += 1) {
      const ang = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.35;
      const spd = (5.5 + Math.random() * 9.5) * scaleFactor;
      const elev = 0.35 + Math.random() * 0.75;
      const v = hitNormal.clone().multiplyScalar(elev)
        .addScaledVector(tangentA, Math.cos(ang))
        .addScaledVector(tangentB, Math.sin(ang))
        .normalize()
        .multiplyScalar(spd);
      sparkVel.push(v);
      sparkPos[i * 3] = hitPoint.x;
      sparkPos[i * 3 + 1] = hitPoint.y;
      sparkPos[i * 3 + 2] = hitPoint.z;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkU = {
      uOpacity: { value: 0.95 },
      uSize: { value: 11.5 * scaleFactor },
      uColor: { value: new THREE.Color(isKinetic ? 0xfdba74 : 0x7dd3fc) },
    };
    const sparkMat = new THREE.ShaderMaterial({
      uniforms: sparkU,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `uniform float uSize; void main(){ gl_PointSize = uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uOpacity; uniform vec3 uColor;
        void main(){
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          if (r2 > 0.25) discard;
          float glow = exp(-r2 * 22.0);
          gl_FragColor = vec4(uColor * (0.9 + glow * 0.9), glow * uOpacity);
        }
      `,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    this.weaponEffectGroup.add(sparks);

    this.impactEffects.push({
      flash,
      flashMat,
      shockRing,
      ringMat,
      sparks,
      sparkGeo,
      sparkMat,
      sparkU,
      sparkVel,
      scaleFactor,
      age: 0,
      dur: isKinetic ? 1.45 : 1.15,
    });

    // 4. 在星球自转球体 planetBody 上烙印持久炽热发光弹坑（自动随行星自转！）
    const planetBody = item.mesh.userData?.planetBody ?? item.mesh;
    planetBody.updateMatrixWorld(true);
    const localPos = planetBody.worldToLocal(hitPoint.clone());
    const localNormal = localPos.clone().normalize();
    const craterR = Math.max(0.95, Math.min(radius * 0.24, (isKinetic ? 2.5 : 1.75) * scaleFactor));
    // 微凸球冠面片贴合球面曲率，零 Z-fighting
    const craterGeo = new THREE.CircleGeometry(craterR, 28);
    const posAttr = craterGeo.attributes.position;
    const baseR = item.spec.radius || radius;
    for (let i = 0; i < posAttr.count; i += 1) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const d2 = vx * vx + vy * vy;
      const sag = Math.sqrt(Math.max(0.01, baseR * baseR - d2)) - baseR;
      posAttr.setZ(i, sag + Math.max(0.08, baseR * 0.008));
    }
    craterGeo.computeVertexNormals();

    const craterU = { uTime: { value: 0 }, uSeed: { value: Math.random() * 100 } };
    const craterMat = new THREE.ShaderMaterial({
      uniforms: craterU,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform float uSeed; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        void main(){
          float r = length(vUv);
          if (r > 1.0) discard;
          float ang = atan(vUv.y, vUv.x);
          float rays = noise(vec2(ang * 5.0, r * 4.0));
          float n = noise(vUv * 6.5) * 0.65 + noise(vUv * 14.0) * 0.35;
          float scorch = smoothstep(1.0, 0.32, r + (rays - 0.5) * 0.24);
          float pulse = 0.84 + 0.16 * sin(uTime * 3.2 + uSeed);
          float magmaCore = smoothstep(0.54, 0.05, r + (n - 0.5) * 0.22);
          float cracks = smoothstep(0.62, 0.86, noise(vec2(ang * 8.0 + n * 2.0, r * 6.0))) * smoothstep(0.78, 0.22, r);
          vec3 darkAsh = vec3(0.03, 0.025, 0.028);
          vec3 hotLava = mix(vec3(1.15, 0.26, 0.04), vec3(1.55, 0.88, 0.32), magmaCore) * pulse;
          vec3 col = mix(darkAsh, hotLava, clamp(magmaCore * 0.92 + cracks * 0.78, 0.0, 1.0));
          float alpha = clamp(scorch * 0.94 + magmaCore * 0.5, 0.0, 0.96);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const craterMesh = new THREE.Mesh(craterGeo, craterMat);
    craterMesh.position.copy(localNormal).multiplyScalar(baseR);
    craterMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), localNormal);
    planetBody.add(craterMesh);

    this.planetCraters.push({ mesh: craterMesh, uTime: craterU.uTime });
    // 上限 36 枚弹坑防无限堆积
    if (this.planetCraters.length > 36) {
      const oldest = this.planetCraters.shift();
      oldest.mesh.parent?.remove(oldest.mesh);
    }
    this.craterCount = this.planetCraters.length;
    this.lastStrikeInfo = {
      targetName: item.spec.name,
      mode,
      craterCount: this.craterCount,
    };
    this.onStateChange?.(this.getStatus());
  }

  #updateWeaponEffects(dt) {
    // 1. 高能轨道光束淡出与能量流动
    for (let i = this.orbitalBeams.length - 1; i >= 0; i -= 1) {
      const b = this.orbitalBeams[i];
      b.age += dt;
      b.uTime.value += dt;
      const p = b.age / b.dur;
      b.uAlpha.value = p < 0.14 ? (p / 0.14) : Math.max(0, 1 - (p - 0.14) / 0.86);
      if (b.age >= b.dur) {
        this.weaponEffectGroup.remove(b.mesh);
        this.orbitalBeams.splice(i, 1);
      }
    }

    // 2. 动能投射弹头飞行与命中引爆
    for (let i = this.kineticProjectiles.length - 1; i >= 0; i -= 1) {
      const k = this.kineticProjectiles[i];
      const step = k.speed * dt;
      k.traveled += step;
      if (k.traveled >= k.totalDist) {
        this.weaponEffectGroup.remove(k.mesh);
        this.kineticProjectiles.splice(i, 1);
        if (k.targetInfo) {
          this.#triggerPlanetImpact(k.targetInfo, 'kinetic');
        }
      } else {
        k.mesh.position.copy(k.startPos).addScaledVector(k.dir, k.traveled);
      }
    }

    // 3. 大气电离爆闪、冲击波扩散环与等离子火花
    for (let i = this.impactEffects.length - 1; i >= 0; i -= 1) {
      const ef = this.impactEffects[i];
      ef.age += dt;
      const p = Math.min(1, ef.age / ef.dur);
      ef.flash.scale.setScalar(ef.scaleFactor * (1.2 + p * 3.8));
      ef.flashMat.opacity = Math.pow(1 - p, 2.2) * 0.95;

      ef.shockRing.scale.setScalar(ef.scaleFactor * (0.9 + p * 6.8));
      ef.ringMat.opacity = Math.pow(1 - p, 1.5) * 0.92;

      const posAttr = ef.sparkGeo.getAttribute('position');
      for (let si = 0; si < ef.sparkVel.length; si += 1) {
        const v = ef.sparkVel[si];
        posAttr.setXYZ(
          si,
          posAttr.getX(si) + v.x * dt,
          posAttr.getY(si) + v.y * dt,
          posAttr.getZ(si) + v.z * dt,
        );
      }
      posAttr.needsUpdate = true;
      if (ef.sparkU) ef.sparkU.uOpacity.value = Math.max(0, 1 - p * 1.15);

      if (ef.age >= ef.dur) {
        this.weaponEffectGroup.remove(ef.flash, ef.shockRing, ef.sparks);
        this.impactEffects.splice(i, 1);
      }
    }

    // 4. 持久灼热弹坑岩浆呼吸脉动
    for (const c of this.planetCraters) {
      c.uTime.value += dt;
    }
  }

  firePhaser() {
    if (this.cameraMode === 'galaxy' || this.warpState !== 'idle') return null;
    const target = this.getAimTarget();
    const [leftMuzzle, rightMuzzle] = this.#getMuzzlePositions();
    const rayDir = new THREE.Vector3();
    this.camera.getWorldDirection(rayDir).normalize();
    const fallbackEnd = this.camera.position.clone().addScaledVector(rayDir, 220);

    // 稍微为连射加入随机球面落点偏移，避免多次打击完全叠死在同一点
    let strikeTarget = target;
    if (target) {
      const center = new THREE.Vector3();
      target.item.mesh.getWorldPosition(center);
      const jitter = new THREE.Vector3(
        (Math.random() - 0.5) * 0.14,
        (Math.random() - 0.5) * 0.14,
        (Math.random() - 0.5) * 0.14,
      );
      const nrm = target.hitNormal.clone().add(jitter).normalize();
      const pt = center.clone().addScaledVector(nrm, target.radius);
      strikeTarget = { ...target, hitPoint: pt, hitNormal: nrm };
    }

    if (this.weaponMode === 'kinetic') {
      const centerMuzzle = leftMuzzle.clone().add(rightMuzzle).multiplyScalar(0.5);
      this.#spawnKineticRound(centerMuzzle, strikeTarget, fallbackEnd);
    } else {
      const endPos = strikeTarget ? strikeTarget.hitPoint : fallbackEnd;
      this.#spawnOrbitalBeam(leftMuzzle, endPos, false);
      this.#spawnOrbitalBeam(rightMuzzle, endPos, true);
      if (strikeTarget) {
        this.#triggerPlanetImpact(strikeTarget, 'beam');
      }
    }

    // 兼容旧相位束瞬闪计时
    this.phaserTimer = 0.22;
    return {
      mode: this.weaponMode,
      hit: Boolean(strikeTarget),
      targetName: strikeTarget?.name ?? null,
    };
  }

  setImpulse(level) {
    this.impulseLevel = THREE.MathUtils.clamp(level, 0, 3);
    this.flightController?.setImpulseLevel(this.impulseLevel);
    if (this.impulseLevel > 0 && this.warpState === 'idle') this.beginManualFlight();
    this.onStateChange?.(this.getStatus());
  }

  setTimeScale(scale) {
    const allowed = [0, 1, 10, 50];
    this.timeScale = allowed.includes(scale) ? scale : 1;
    this.onStateChange?.(this.getStatus());
    return this.timeScale;
  }

  cycleTimeScale() {
    const order = [1, 10, 50, 0];
    const next = order[(order.indexOf(this.timeScale) + 1) % order.length];
    return this.setTimeScale(next);
  }

  toggleDeepSpace(force) {
    this.showDeepSpace = typeof force === 'boolean' ? force : !this.showDeepSpace;
    if (!this.showDeepSpace && this.telescopeTarget) {
      this.telescopeTarget = null;
    }
    this.onStateChange?.(this.getStatus());
    return this.showDeepSpace;
  }

  focusDeepSpace(objId) {
    const obj = this.deepSpaceObjects.find((d) => d.id === objId);
    if (!obj) return null;
    this.showDeepSpace = true;
    this.telescopeTarget = obj;
    this.sysIntro.active = false;
    this.diveState = null;
    // 立即将望远镜主轴对准目标河外天体，确保天体稳稳居中视场
    this._camLookTarget.copy(this.camera.position).addScaledVector(obj.dir, 1200);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return obj;
  }

  exitTelescope() {
    if (!this.telescopeTarget) return false;
    this.telescopeTarget = null;
    this.onStateChange?.(this.getStatus());
    return true;
  }

  setFocusMode(enabled) {
    this.focusMode = Boolean(enabled);
  }

  // 可观测深空宇宙（无限远天球上的 5 大河外星系/球状星团/类星体/星云柱，支持肉眼观测与望远镜凝视）
  #setupDeepUniverse() {
    const specs = [
      {
        id: 'obs-m31',
        name: '仙女座大星系 · M31',
        kind: 'Sb 巨型旋涡星系',
        distance: '254 万光年',
        dir: new THREE.Vector3(-0.52, 0.36, -0.77).normalize(),
        size: 310,
        shaderKind: 0,
        desc: '本星系群中最大的旋涡星系，拥有约 1 万亿颗恒星、炽热金白核球与倾斜旋臂暗尘带，正以 110 km/s 向银河系靠近。',
      },
      {
        id: 'obs-m104',
        name: '草帽星系 · M104',
        kind: 'Sa 侧视尘埃环星系',
        distance: '2,930 万光年',
        dir: new THREE.Vector3(0.58, 0.32, -0.75).normalize(),
        size: 270,
        shaderKind: 1,
        desc: '几乎侧向地球的经典无棒旋涡星系，以明亮巨大的银核核球与腰部锐利对称的暗尘埃盘闻名深空。',
      },
      {
        id: 'obs-m13',
        name: '武仙座球状星团 · M13',
        kind: '致密古老球状星团',
        distance: '2.5 万光年',
        dir: new THREE.Vector3(0.18, 0.62, -0.76).normalize(),
        size: 220,
        shaderKind: 2,
        desc: '由超过 30 万颗古老蓝白与金黄恒星在 145 光年直径内极高密度聚集而成的璀璨星团，年龄约 116 亿年。',
      },
      {
        id: 'obs-3c273',
        name: '类星体 · 3C 273',
        kind: '超亮活动星系核 (AGN)',
        distance: '24.4 亿光年',
        dir: new THREE.Vector3(-0.74, 0.24, 0.62).normalize(),
        size: 240,
        shaderKind: 3,
        desc: '人类最早确认的光学明亮类星体，中心超大质量黑洞驱动着长达 20 万光年的单侧相对论高能蓝色喷流。',
      },
      {
        id: 'obs-m16',
        name: '创生之柱 · 鹰状星云 M16',
        kind: '电离氢恒星诞生区',
        distance: '6,500 光年',
        dir: new THREE.Vector3(0.72, 0.22, 0.66).normalize(),
        size: 290,
        shaderKind: 4,
        desc: '由星际冷氢分子与宇宙尘埃雕琢出的数光年高巍峨星云柱，柱顶在新生蓝巨星强紫外风吹拂下闪烁金青电离辉光。',
      },
    ];

    const distR = 22000;
    const sizeScale = 1.55 * (distR / 2350);
    for (const sp of specs) {
      sp.size = Math.round(sp.size * sizeScale);
      const mat = new THREE.ShaderMaterial({
        uniforms: { uKind: { value: sp.shaderKind } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform int uKind; varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
          float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<4;i++){v+=a*noise(p);p*=2.1;a*=0.5;} return v; }
          void main(){
            vec2 p = vUv;
            float r = length(p);
            if (r > 1.0) discard;
            vec3 col = vec3(0.0);
            float alpha = 0.0;
            if (uKind == 0) {
              // M31 仙女座斜倾旋涡星系
              float ca = 0.84, sa = 0.54;
              vec2 q = vec2(p.x * ca - p.y * sa, (p.x * sa + p.y * ca) * 2.75);
              float rq = length(q);
              float ang = atan(q.y, q.x);
              float arm = 0.5 + 0.5 * sin(ang * 2.0 - rq * 12.5 + fbm(q * 6.0) * 2.4);
              float disk = exp(-rq * 3.1) * (0.38 + 0.62 * pow(arm, 1.8));
              float dust = smoothstep(0.32, 0.72, fbm(q * 9.0 + vec2(1.7, 0.4))) * smoothstep(0.12, 0.45, rq);
              float core = exp(-rq * 9.5) * 1.65;
              vec3 diskCol = mix(vec3(1.0, 0.84, 0.58), vec3(0.45, 0.74, 1.15), smoothstep(0.08, 0.65, rq));
              col = diskCol * disk * (1.0 - dust * 0.45) + vec3(1.15, 0.96, 0.78) * core;
              alpha = clamp((disk * 0.85 + core) * smoothstep(1.0, 0.2, r), 0.0, 0.95);
            } else if (uKind == 1) {
              // M104 草帽星系：明亮核球 + 锐利侧视暗尘埃带
              float ca = 0.94, sa = -0.34;
              vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
              float bulge = exp(-length(vec2(q.x * 1.45, q.y * 2.6)) * 5.2) * 1.45;
              float ring = exp(-abs(q.y) * 18.0) * exp(-abs(q.x) * 2.3) * 0.95;
              float dustLane = exp(-pow((q.y + 0.035) * 34.0, 2.0)) * smoothstep(0.85, 0.1, abs(q.x));
              col = (vec3(1.08, 0.88, 0.62) * bulge + vec3(0.82, 0.88, 1.05) * ring) * (1.0 - dustLane * 0.82);
              alpha = clamp((bulge + ring) * smoothstep(1.0, 0.25, r), 0.0, 0.94);
            } else if (uKind == 2) {
              // M13 武仙座球状星团：致密发光星核 + 细碎星点群
              float core = exp(-r * 6.2) * 1.45;
              float grain = pow(noise(p * 42.0), 3.6) * exp(-r * 3.0) * 1.8;
              float grain2 = pow(noise(p * 86.0 + 3.1), 5.0) * exp(-r * 2.2) * 2.4;
              col = vec3(1.05, 0.92, 0.72) * core + vec3(0.75, 0.88, 1.18) * (grain + grain2);
              alpha = clamp((core * 0.78 + grain + grain2) * smoothstep(1.0, 0.18, r), 0.0, 0.95);
            } else if (uKind == 3) {
              // 3C 273 类星体：炽亮星芒核心 + 单侧相对论蓝色高能喷流
              float core = exp(-r * 13.0) * 2.1;
              float spike = (exp(-abs(p.x) * 42.0) + exp(-abs(p.y) * 42.0)) * exp(-r * 4.5) * 0.75;
              float jetAxis = dot(p, normalize(vec2(0.76, 0.65)));
              float jetPerp = abs(dot(p, normalize(vec2(-0.65, 0.76))));
              float jet = smoothstep(0.02, 0.14, jetAxis) * smoothstep(0.88, 0.18, jetAxis) * exp(-jetPerp * (26.0 - jetAxis * 12.0));
              col = vec3(1.0, 0.96, 0.90) * (core + spike) + vec3(0.35, 0.78, 1.45) * jet * 1.35;
              alpha = clamp((core + spike + jet * 0.85) * smoothstep(1.0, 0.2, r), 0.0, 0.96);
            } else {
              // M16 创生之柱发射星云
              float n = fbm(p * 4.2 + vec2(0.6, 1.2));
              float pillars = smoothstep(0.28, 0.75, sin((p.x + n * 0.22) * 9.5) * 0.5 + 0.5) * smoothstep(-0.7, 0.45, -p.y + n * 0.35);
              float glow = exp(-r * 2.4) * (0.45 + 0.55 * n);
              col = mix(vec3(0.12, 0.62, 0.76), vec3(0.95, 0.56, 0.22), pillars) * glow * 1.28;
              alpha = clamp(glow * (0.55 + pillars * 0.55) * smoothstep(1.0, 0.15, r), 0.0, 0.90);
            }
            gl_FragColor = vec4(col, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sp.size, sp.size), mat);
      mesh.position.copy(sp.dir).multiplyScalar(distR);
      mesh.lookAt(0, 0, 0);
      this.deepUniverseGroup.add(mesh);
      this.deepSpaceObjects.push({ ...sp, mesh });
    }
  }

  // 瑰丽 3D 四旋臂银河系（温暖明亮银核 + 蓝青/品红电离星云旋臂 + 24,000 恒星点云 + 8 大星系发光航标与超空间航道网）
  #setupGalaxyMap() {
    const spinGroup = new THREE.Group();
    this.galaxySpinGroup = spinGroup;
    this.galaxyGroup.add(spinGroup);

    // 1. 温暖璀璨银核核球（双层体积 Shader 辉光）
    const bulgeGeo = new THREE.PlaneGeometry(118, 118);
    const bulgeMat = new THREE.ShaderMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main(){
          float r = length(vUv);
          float core = exp(-r * r * 14.0) * 1.15;
          float halo = exp(-r * 3.4) * 0.52;
          vec3 col = mix(vec3(0.95, 0.58, 0.24), vec3(1.0, 0.94, 0.80), smoothstep(0.55, 0.0, r));
          gl_FragColor = vec4(col, clamp((core + halo) * smoothstep(1.0, 0.15, r), 0.0, 0.95));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const bulgeH = new THREE.Mesh(bulgeGeo, bulgeMat);
    bulgeH.rotation.x = -Math.PI / 2;
    const bulgeV = new THREE.Mesh(new THREE.PlaneGeometry(92, 54), bulgeMat);
    spinGroup.add(bulgeH, bulgeV);

    // 2. 24,000 颗四旋臂恒星 + 蓝青/洋红电离星云粒子云
    const starCount = 24000;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const armCount = 4;
    const maxR = 148;
    const cCore = new THREE.Color(1.0, 0.86, 0.62);
    const cArmCyan = new THREE.Color(0.28, 0.78, 1.0);
    const cArmRose = new THREE.Color(0.92, 0.34, 0.68);
    const cOuter = new THREE.Color(0.32, 0.48, 0.95);
    const tmpC = new THREE.Color();

    for (let i = 0; i < starCount; i += 1) {
      // 确定性伪随机保证每次启动一致
      const s1 = Math.abs(Math.sin(i * 12.9898 + 1.23) * 43758.5453) % 1;
      const s2 = Math.abs(Math.sin(i * 78.233 + 4.56) * 24634.6345) % 1;
      const s3 = Math.abs(Math.sin(i * 39.425 + 7.89) * 19532.3123) % 1;
      const s4 = Math.abs(Math.sin(i * 93.117 + 2.34) * 31415.9265) % 1;

      const isBulge = i < 4200;
      const isNebulaKnot = i >= 21000;
      let x = 0;
      let y = 0;
      let z = 0;
      if (isBulge) {
        const r = Math.pow(s1, 1.65) * 34;
        const th = s2 * Math.PI * 2;
        const ph = (s3 - 0.5) * Math.PI;
        x = Math.cos(th) * Math.cos(ph) * r;
        y = Math.sin(ph) * r * 0.42;
        z = Math.sin(th) * Math.cos(ph) * r;
        tmpC.copy(cCore).lerp(new THREE.Color(1.0, 0.96, 0.88), 1 - r / 34);
        sizes[i] = 1.4 + s4 * 2.2;
      } else {
        const arm = i % armCount;
        const t = Math.pow(s1, 0.86);
        const r = 14 + t * (maxR - 14);
        const spiralAng = (arm / armCount) * Math.PI * 2 + Math.log(r * 0.14 + 1.0) * 2.85;
        const scatter = (s2 - 0.5) * (isNebulaKnot ? 0.36 : 0.62) * (0.45 + t * 0.9);
        const ang = spiralAng + scatter;
        const thickness = (1.0 - t * 0.68) * (isNebulaKnot ? 4.5 : 8.5);
        x = Math.cos(ang) * r;
        y = (s3 - 0.5) * thickness;
        z = Math.sin(ang) * r;
        if (isNebulaKnot) {
          tmpC.copy(s4 > 0.45 ? cArmCyan : cArmRose);
          sizes[i] = 5.5 + s4 * 7.5;
        } else {
          tmpC.copy(cCore).lerp(s4 > 0.35 ? cArmCyan : cArmRose, Math.min(1, t * 1.15));
          if (t > 0.65) tmpC.lerp(cOuter, (t - 0.65) * 1.4);
          sizes[i] = 1.0 + Math.pow(s4, 3.0) * 2.8;
        }
      }
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      colors[i * 3] = tmpC.r;
      colors[i * 3 + 1] = tmpC.g;
      colors[i * 3 + 2] = tmpC.b;
    }

    const galGeo = new THREE.BufferGeometry();
    galGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    galGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    galGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    const galPoints = new THREE.Points(
      galGeo,
      new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: `
          attribute vec3 aColor; attribute float aSize;
          varying vec3 vColor; varying float vSize;
          void main(){
            vColor = aColor; vSize = aSize;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(aSize * (240.0 / max(40.0, -mv.z)), 1.0, 26.0);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          varying vec3 vColor; varying float vSize;
          void main(){
            float d = length(gl_PointCoord - 0.5) * 2.0;
            if (d > 1.0) discard;
            float isCloud = smoothstep(3.8, 5.5, vSize);
            float alpha = mix(exp(-d * d * 5.2) * 0.85, exp(-d * d * 2.4) * 0.16, isCloud);
            gl_FragColor = vec4(vColor, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    );
    spinGroup.add(galPoints);

    // 3. 8 大星系 3D 发光航标节点与超空间跃迁航道网络（嵌于 4 条旋臂真实坐标上）
    const layoutCoords = {
      'imperial-core': [24, 2.5, 16],
      'cygnus-binary': [56, 4.0, -24],
      'dyson-horizon': [-42, 3.0, 44],
      'carina-pillars': [72, -3.5, 58],
      'arrakis-dune': [-78, 2.0, -28],
      'ancient-gate': [-18, 6.0, -96],
      'gargantua-bh': [98, -5.0, -68],
      'vela-pulsar': [-104, -4.0, 62],
    };
    const nodePosMap = new Map();
    for (const sys of STAR_SYSTEMS) {
      const p = new THREE.Vector3(...(layoutCoords[sys.id] ?? [40, 0, 40]));
      nodePosMap.set(sys.id, p);
      const beacon = new THREE.Group();
      beacon.position.copy(p);
      const coreOrb = new THREE.Mesh(
        new THREE.SphereGeometry(2.2, 16, 12),
        new THREE.MeshBasicMaterial({ color: sys.starColor ?? 0x7dd3fc }),
      );
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      const beaconRing = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.3, 28), ringMat);
      beaconRing.rotation.x = -Math.PI / 2;
      beacon.add(coreOrb, beaconRing);
      spinGroup.add(beacon);
      this.galaxyNodes.push({ id: sys.id, spec: sys, group: beacon, ringMat, coreOrb });
    }

    // 超空间航道连线网
    const lanes = [
      ['imperial-core', 'cygnus-binary'],
      ['imperial-core', 'dyson-horizon'],
      ['imperial-core', 'carina-pillars'],
      ['cygnus-binary', 'gargantua-bh'],
      ['cygnus-binary', 'ancient-gate'],
      ['dyson-horizon', 'arrakis-dune'],
      ['dyson-horizon', 'vela-pulsar'],
      ['arrakis-dune', 'ancient-gate'],
      ['carina-pillars', 'vela-pulsar'],
      ['ancient-gate', 'gargantua-bh'],
    ];
    for (const [a, b] of lanes) {
      const pa = nodePosMap.get(a);
      const pb = nodePosMap.get(b);
      if (!pa || !pb) continue;
      const mid = pa.clone().add(pb).multiplyScalar(0.5);
      mid.y += 4.5;
      const curve = new THREE.QuadraticBezierCurve3(pa, mid, pb);
      const lGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
      const lMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.36 });
      spinGroup.add(new THREE.Line(lGeo, lMat));
    }
  }

  #updateGalaxyCurrentHighlight() {
    for (const n of this.galaxyNodes) {
      const isCur = n.id === this.currentSystemId;
      n.ringMat.color.setHex(isCur ? 0xfbbf24 : 0x38bdf8);
      n.ringMat.opacity = isCur ? 0.96 : 0.62;
      n.group.scale.setScalar(isCur ? 1.42 : 1.0);
    }
  }

  #getSystemViewPreset(systemId) {
    const presets = {
      'imperial-core': { yaw: 0.46, pitch: 0.54, dist: 4650, introYaw: -0.22, introDist: 680 },
      'carina-pillars': { yaw: -0.52, pitch: 0.50, dist: 4250, introYaw: 0.24, introDist: 640 },
      'gargantua-bh': { yaw: 0.86, pitch: 0.45, dist: 4350, introYaw: -0.26, introDist: 660 },
      'dyson-horizon': { yaw: -0.34, pitch: 0.54, dist: 4250, introYaw: 0.22, introDist: 640 },
      'cygnus-binary': { yaw: 1.14, pitch: 0.50, dist: 4250, introYaw: -0.25, introDist: 640 },
      'ancient-gate': { yaw: -1.02, pitch: 0.48, dist: 4250, introYaw: 0.24, introDist: 640 },
      'arrakis-dune': { yaw: 0.64, pitch: 0.52, dist: 4300, introYaw: -0.24, introDist: 650 },
      'vela-pulsar': { yaw: -0.82, pitch: 0.46, dist: 4250, introYaw: 0.26, introDist: 640 },
    };
    return presets[systemId] ?? presets['dyson-horizon'];
  }

  // 全景模式下人造物（空间站/前哨/星门）按真实渺小尺度微缩，近景/俯冲时恢复 1:1 宏伟实体
  #syncSystemScaleVisuals() {
    const inSystem = this.cameraMode === 'system' && !this.diveState?.active;
    for (const item of this.wonderMeshes) {
      if (item.spec.isStation) {
        item.mesh.scale.setScalar(inSystem ? 0.08 : 1.0);
      } else if (item.spec.isGate) {
        item.mesh.scale.setScalar(inSystem ? 0.36 : 1.0);
      } else if (typeof item.spec.systemScale === 'number') {
        item.mesh.scale.setScalar(inSystem ? item.spec.systemScale : 1.0);
      }
    }
  }

  #getNextCruiseRig(advance = true) {
    const rigs = [
      { yaw: 0.22, pitch: 0.13, dist: 19.5, side: 2.6 },
      { yaw: -0.36, pitch: 0.08, dist: 17.5, side: -2.8 },
      { yaw: 0.48, pitch: 0.19, dist: 21.5, side: 3.1 },
      { yaw: -0.20, pitch: 0.23, dist: 20.5, side: -2.2 },
    ];
    if (advance) this.cruiseRigIndex = (this.cruiseRigIndex + 1) % rigs.length;
    return rigs[this.cruiseRigIndex % rigs.length];
  }

  setCameraMode(mode, opts = {}) {
    if (!['cruise', 'bridge', 'flyby', 'system', 'galaxy', 'scenic'].includes(mode)) return this.cameraMode;
    this.cameraMode = mode;
    this.colonyShotOverride = null;
    this.flybyTime = 0;
    this.flybyManual = false;
    this.diveState = null;
    this.sysIntro.active = false;
    this.telescopeTarget = null;
    if (this.bridgeGroup) {
      this.bridgeGroup.visible = mode === 'bridge' && !this.carrierAtBerth;
    }
    if (this.carrierModel) {
      this.carrierModel.visible = mode !== 'bridge' && !this.carrierAtBerth;
    }
    if (mode === 'bridge') {
      this.bridgeYawOffset = 0;
      this.bridgePitchOffset = this.orbitalController?.state === ORBITAL_STATES.PARKING_ORBIT ? -0.22 : 0.02;
    }
    if (mode !== 'cruise' && mode !== 'bridge' && this.undockState?.active) {
      this.undockState.active = false;
    }
    if (this.orbitGuideGroup) {
      this.orbitGuideGroup.visible = mode === 'system';
    }
    this.galaxyGroup.visible = mode === 'galaxy';
    if (this.warpState === 'idle') {
      this.systemGroup.visible = mode !== 'galaxy';
    }
    if (mode === 'flyby') {
      this.camYawOffset = 0.62;
      this.camPitch = 0.12;
      this.camDist = 13.5;
    } else if (mode === 'system') {
      const preset = this.#getSystemViewPreset(this.currentSystemId);
      const useIntro = opts.withIntro !== false;
      this.sysOrbitPitch = preset.pitch;
      if (useIntro) {
        this.sysOrbitYaw = preset.yaw + preset.introYaw;
        this.sysOrbitDist = preset.dist + preset.introDist;
        this.sysIntro = {
          active: true,
          t: 0,
          dur: 2.15,
          fromYaw: this.sysOrbitYaw,
          fromPitch: preset.pitch + 0.06,
          fromDist: this.sysOrbitDist,
          toYaw: preset.yaw,
          toPitch: preset.pitch,
          toDist: preset.dist,
        };
      } else {
        this.sysOrbitYaw = preset.yaw;
        this.sysOrbitDist = preset.dist;
      }
      if (!opts.smoothFromCurrent) {
        const c = this.sysOrbitCenter;
        const cp = Math.cos(this.sysOrbitPitch);
        this.camera.position.set(
          c.x + Math.sin(this.sysOrbitYaw) * cp * this.sysOrbitDist,
          c.y + Math.sin(this.sysOrbitPitch) * this.sysOrbitDist,
          c.z + Math.cos(this.sysOrbitYaw) * cp * this.sysOrbitDist,
        );
        this._camLookTarget.copy(c);
        this.camera.lookAt(this._camLookTarget);
      }
    } else if (mode === 'galaxy') {
      this.galOrbitYaw = 0.38;
      this.galOrbitPitch = 0.64;
      this.galOrbitDist = 330;
      this.#updateGalaxyCurrentHighlight();
      const cp = Math.cos(this.galOrbitPitch);
      this.camera.position.set(
        Math.sin(this.galOrbitYaw) * cp * this.galOrbitDist,
        Math.sin(this.galOrbitPitch) * this.galOrbitDist,
        Math.cos(this.galOrbitYaw) * cp * this.galOrbitDist,
      );
      this._camLookTarget.set(0, 0, 0);
      this.camera.lookAt(this._camLookTarget);
    } else if (mode === 'cruise') {
      if (opts.rig) {
        this.camYawOffset = opts.rig.yaw;
        this.camPitch = opts.rig.pitch;
        this.camDist = opts.rig.dist;
        this.cruiseSideBias = opts.rig.side;
      } else if (this.currentSystemId === 'imperial-core' && this.undockState?.active) {
        this.camYawOffset = 0.36;
        this.camPitch = 0.14;
        this.camDist = 24.0;
        this.cruiseSideBias = 2.6;
      } else {
        // 每次切回星舰巡航自动轮换不同电影机位（右后黄金位 / 左后低角仰拍 / 右翼斜掠 / 左翼高角护航）
        const rig = this.#getNextCruiseRig(true);
        this.camYawOffset = rig.yaw;
        this.camPitch = rig.pitch;
        this.camDist = rig.dist;
        this.cruiseSideBias = rig.side;
      }
    } else if (mode === 'scenic') {
      // 清除 colonyView / ringDive 避免远景视角抢占，立即贴近至白玉金丝星舰纯享摄影机位 (默认 dist=4.6, FOV=38°)
      this.colonyView = null;
      this.ringDive = null;
      this.scenicDist = THREE.MathUtils.clamp(this.scenicDist || 4.6, 2.8, 18.0);
      const orbitA = this.shipYaw + this.scenicYaw + this.scenicAutoPhase;
      const dist = this.scenicDist;
      const cp = Math.cos(this.scenicPitch);
      this.camera.position.set(
        this.shipPos.x + Math.sin(orbitA) * cp * dist,
        this.shipPos.y + Math.sin(this.scenicPitch) * dist,
        this.shipPos.z + Math.cos(orbitA) * cp * dist,
      );
      this._camLookTarget.set(
        this.shipPos.x - Math.sin(orbitA) * 0.22,
        this.shipPos.y + 0.12,
        this.shipPos.z - Math.cos(orbitA) * 0.22,
      );
      this.camera.up.copy(this.worldUp);
      this.camera.lookAt(this._camLookTarget);
      this.camera.fov = 38;
      this.camera.updateProjectionMatrix();
    }
    this.#syncSystemScaleVisuals();
    this.onStateChange?.(this.getStatus());
    return this.cameraMode;
  }

  cycleCameraMode() {
    const order = ['cruise', 'bridge', 'flyby', 'system', 'galaxy', 'scenic'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    return this.setCameraMode(next);
  }

  // 三尺度统一鼠标拖拽环绕（舰桥内部自由环顾 / 星舰自由环绕 / 星系全景俯瞰 / 河系 360° 旋转）
  handleOrbitDrag(dx, dy) {
    if (this.telescopeTarget) this.exitTelescope();
    if (this.diveState?.active) this.diveState = null;
    if (this.cameraMode === 'bridge') {
      this.bridgeYawOffset = THREE.MathUtils.clamp(this.bridgeYawOffset - dx * 0.0045, -2.2, 2.2);
      this.bridgePitchOffset = THREE.MathUtils.clamp(this.bridgePitchOffset - dy * 0.0038, -0.52, 0.92);
      return;
    }
    if (this.cameraMode === 'system') {
      this.sysIntro.active = false;
      this.sysOrbitYaw -= dx * 0.0055;
      this.sysOrbitPitch = THREE.MathUtils.clamp(this.sysOrbitPitch + dy * 0.0045, 0.12, 1.38);
      return;
    }
    if (this.cameraMode === 'galaxy') {
      this.galOrbitYaw -= dx * 0.0055;
      this.galOrbitPitch = THREE.MathUtils.clamp(this.galOrbitPitch + dy * 0.0045, 0.15, 1.42);
      return;
    }
    if (this.cameraMode === 'scenic') {
      this.scenicYaw -= dx * 0.006;
      this.scenicPitch = THREE.MathUtils.clamp(this.scenicPitch + dy * 0.005, -0.55, 1.15);
      return;
    }
    this.handoffManualOrbit?.();
    this.camYawOffset -= dx * 0.005;
    this.camPitch = Math.max(-0.35, Math.min(0.85, this.camPitch + dy * 0.004));
    this.ringEntryManualHold = 5.5;
    if (this.ringDive?.active) this.stopRingDive();
    if (this.wonderDive?.active) this.stopWonderDive();
  }

  toggleRingEntryView(force) {
    this.ringEntryAssist = typeof force === 'boolean' ? force : !this.ringEntryAssist;
    if (!this.ringEntryAssist) {
      this.ringEntryBlend = 0;
    } else {
      this.ringEntryManualHold = 0;
    }
    this.onStateChange?.(this.getStatus());
    return this.ringEntryAssist;
  }

  // 一键切入「外界飞船初入 28,000 × 700 km 宏伟人造巨环」的最佳电影震撼航道
  enterRingCinematicEntry() {
    if (this.currentSystemId !== 'imperial-core' || !this.homeportRingRoot) return false;
    this.colonyStationGroup?.updateMatrixWorld(true);
    this.homeportRingRoot.updateMatrixWorld(true);
    const startLocal = new THREE.Vector3(1265.0, -128.0, -115.0);
    const aimLocal = new THREE.Vector3(1388.0, -12.41, 20.0);
    const startWorld = startLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);
    const aimWorld = aimLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);

    this.ringEntryAssist = true;
    this.ringEntryManualHold = 0;
    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.lockedWonderId = 'imp-station';

    this.shipPos.copy(startWorld);
    this.shipGroup.position.copy(startWorld);
    const dir = aimWorld.clone().sub(startWorld).normalize();
    this.shipYaw = Math.atan2(-dir.x, -dir.z);
    this.shipPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.85, 0.85));
    this.shipRoll = 0;
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, 0, 'YXZ');
    this.setCameraMode('cruise');
    this.camYawOffset = 0;
    this.camPitch = 0.14;
    this.camDist = 14.5;
    this.setImpulse(2); // 优雅中速巡航穿越圆形切面防护罩并进入满腔空气
    this.ringEntryBlend = 0.88;
    this.onStateChange?.(this.getStatus());
    return true;
  }

  #getRingDiveSpec(mode = 'high-to-low') {
    const valid = ['high-to-low', 'portal-entry', 'canyon-skim', 'spire-ascent'];
    const id = valid.includes(mode) ? mode : 'high-to-low';
    this._ringDiveCurves = this._ringDiveCurves || {};
    const polar = (r, y, th) => new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r);

    const specs = {
      'high-to-low': {
        id: 'high-to-low',
        name: '天穹俯冲 2.0',
        dur: 24.0,
        pts: [
          polar(240, -4.0, -0.44),
          polar(390, -6.2, -0.39),
          polar(560, -8.2, -0.32),
          polar(880, -9.8, -0.21),
          polar(1180, -11.2, -0.11),
          polar(1330, -12.1, -0.045),
          polar(1372, -12.4, 0.005),
          polar(1372, -12.4, 0.075),
          polar(1372, -12.2, 0.145),
          polar(1372, -12.0, 0.215),
        ],
        evalCam: (u, shipLocal, fwdLocal, r, theta) => {
          const diveBell = Math.exp(-Math.pow((u - 0.36) / 0.22, 2.0));
          const fov = 56.0 + 14.0 * diveBell + 5.0 * THREE.MathUtils.smoothstep(u, 0.42, 0.88);
          const bank = 0.24 * Math.exp(-Math.pow((u - 0.52) / 0.18, 2.0));
          const thrustBoost = 0.42 + 0.52 * Math.exp(-Math.pow((u - 0.42) / 0.28, 2.0));
          const inwardLocal = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta)).normalize();
          const axialLocal = new THREE.Vector3(0, 1, 0);
          // 拉长上方向过渡区间 [0.22, 0.86]，彻底消除中段 90° 猛翻感
          const lowBlend = THREE.MathUtils.smoothstep(u, 0.22, 0.86);
          const camUpLocal = axialLocal.clone().lerp(inwardLocal, lowBlend).normalize();
          const sideLocal = new THREE.Vector3().crossVectors(fwdLocal, camUpLocal).normalize();
          const camLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, -THREE.MathUtils.lerp(13.2, 11.2, lowBlend))
            .addScaledVector(camUpLocal, THREE.MathUtils.lerp(3.0, 1.35, lowBlend))
            .addScaledVector(sideLocal, THREE.MathUtils.lerp(1.5, 2.1, lowBlend));
          // 全程极柔和前瞻曲线：稳稳望向飞船前上方天穹与 2,800 km 环带自然山海，绝不生硬甩头盯死固定点
          const skyLift = THREE.MathUtils.lerp(2.0, 12.5, lowBlend);
          const lookLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, 165.0)
            .addScaledVector(camUpLocal, skyLift);
          return { fov, bank, thrustBoost, camUpLocal, camLocal, lookLocal };
        },
      },
      'portal-entry': {
        id: 'portal-entry',
        name: '穿盾破界',
        dur: 16.0,
        pts: [
          polar(1560, -168.0, -0.16),
          polar(1465, -96.0, -0.115),
          polar(1388, -42.0, -0.072),
          polar(1352, -26.0, -0.042),
          polar(1344, -14.5, -0.014),
          polar(1366, -12.4, 0.025),
          polar(1372, -12.4, 0.080),
        ],
        evalCam: (u, shipLocal, fwdLocal, r, theta) => {
          const fov = THREE.MathUtils.lerp(52.0, 68.0, THREE.MathUtils.smoothstep(u, 0.28, 0.75));
          const bank = -0.22 * Math.sin(u * Math.PI * 1.4);
          const thrustBoost = 0.55 + 0.45 * Math.sin(u * Math.PI);
          const inwardLocal = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta)).normalize();
          const axialLocal = new THREE.Vector3(0, 1, 0);
          const inBlend = THREE.MathUtils.smoothstep(u, 0.35, 0.75);
          const camUpLocal = axialLocal.clone().lerp(inwardLocal, inBlend).normalize();
          const sideLocal = new THREE.Vector3().crossVectors(fwdLocal, camUpLocal).normalize();
          const camLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, -11.5)
            .addScaledVector(camUpLocal, THREE.MathUtils.lerp(2.2, 0.6, inBlend))
            .addScaledVector(sideLocal, 1.8);
          const landmarkLocal = new THREE.Vector3(1386.0, -12.41, 0.0);
          const lookFwd = shipLocal.clone().addScaledVector(fwdLocal, 165.0);
          const lookLocal = lookFwd.lerp(landmarkLocal, THREE.MathUtils.smoothstep(u, 0.48, 0.82) * 0.52);
          return { fov, bank, thrustBoost, camUpLocal, camLocal, lookLocal };
        },
      },
      'canyon-skim': {
        id: 'canyon-skim',
        name: '峡谷蛇形掠影',
        dur: 16.0,
        pts: [
          polar(1376, -18.5, -0.095),
          polar(1375, -6.2, -0.055),
          polar(1377, -17.2, -0.020),
          polar(1374, -12.4, 0.012),
          polar(1376, -7.8, 0.048),
          polar(1374, -16.2, 0.088),
          polar(1356, -12.0, 0.132),
        ],
        evalCam: (u, shipLocal, fwdLocal, r, theta) => {
          const fov = 66.0 + 4.0 * Math.sin(u * Math.PI);
          const bank = 0.385 * Math.sin(u * Math.PI * 3.0); // ±22 deg serpentine bank
          const thrustBoost = 0.78 + 0.22 * Math.sin(u * Math.PI * 2.0);
          const inwardLocal = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta)).normalize();
          const sideLocal = new THREE.Vector3().crossVectors(fwdLocal, inwardLocal).normalize();
          const camLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, -9.8)
            .addScaledVector(inwardLocal, 1.45)
            .addScaledVector(sideLocal, -Math.sin(u * Math.PI * 3.0) * 1.4);
          const lookLocal = shipLocal.clone().addScaledVector(fwdLocal, 130.0).addScaledVector(inwardLocal, 2.0);
          return { fov, bank, thrustBoost, camUpLocal: inwardLocal, camLocal, lookLocal };
        },
      },
      'spire-ascent': {
        id: 'spire-ascent',
        name: '圣殿螺旋升空',
        dur: 16.0,
        pts: [
          polar(1376, -12.4, -0.022),
          polar(1240, -6.0, 0.065),
          polar(980, 14.0, 0.22),
          polar(740, 48.0, 0.45),
          polar(560, 96.0, 0.70),
          polar(520, 145.0, 0.92),
        ],
        evalCam: (u, shipLocal, fwdLocal, r, theta) => {
          const fov = THREE.MathUtils.lerp(58.0, 46.0, THREE.MathUtils.smoothstep(u, 0.25, 0.90));
          const bank = -0.26 * Math.sin(u * Math.PI);
          const thrustBoost = 0.65;
          const inwardLocal = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta)).normalize();
          const axialLocal = new THREE.Vector3(0, 1, 0);
          const outBlend = THREE.MathUtils.smoothstep(u, 0.25, 0.72);
          const camUpLocal = inwardLocal.clone().lerp(axialLocal, outBlend).normalize();
          const sideLocal = new THREE.Vector3().crossVectors(fwdLocal, camUpLocal).normalize();
          const camLocal = shipLocal.clone()
            .addScaledVector(fwdLocal, -11.8)
            .addScaledVector(camUpLocal, 2.6)
            .addScaledVector(sideLocal, 2.0);
          const landmarkLocal = new THREE.Vector3(1386.0, -12.41, 0.0);
          const ringCenterLocal = new THREE.Vector3(0, 0, 0);
          const lookBack = landmarkLocal.clone().lerp(ringCenterLocal, THREE.MathUtils.smoothstep(u, 0.45, 0.95));
          const lookFwd = shipLocal.clone().addScaledVector(fwdLocal, 140.0);
          const lookLocal = lookFwd.lerp(lookBack, THREE.MathUtils.smoothstep(u, 0.18, 0.78) * 0.82);
          return { fov, bank, thrustBoost, camUpLocal, camLocal, lookLocal };
        },
      },
    };

    const spec = specs[id];
    if (!this._ringDiveCurves[id]) {
      this._ringDiveCurves[id] = new THREE.CatmullRomCurve3(spec.pts, false, 'centripetal', 0.5);
    }
    return { ...spec, curve: this._ringDiveCurves[id] };
  }

  #evalRingDive(mode, uRaw) {
    const u = THREE.MathUtils.clamp(uRaw, 0, 1);
    const spec = this.#getRingDiveSpec(mode);
    const shipLocal = spec.curve.getPointAt(u);
    const fwdLocal = spec.curve.getTangentAt(u).normalize();
    const theta = Math.atan2(shipLocal.z, shipLocal.x);
    const r = Math.hypot(shipLocal.x, shipLocal.z);

    const camEval = spec.evalCam(u, shipLocal, fwdLocal, r, theta);

    this.colonyStationGroup?.updateMatrixWorld(true);
    this.homeportRingRoot.updateMatrixWorld(true);
    const mW = this.homeportRingRoot.matrixWorld;

    const shipWorld = shipLocal.clone().applyMatrix4(mW);
    const fwdWorld = fwdLocal.clone().transformDirection(mW).normalize();
    const camUpWorld = camEval.camUpLocal.clone().transformDirection(mW).normalize();
    const camWorld = camEval.camLocal.clone().applyMatrix4(mW);
    const lookWorld = camEval.lookLocal.clone().applyMatrix4(mW);

    return {
      mode: spec.id,
      name: spec.name,
      u,
      fov: camEval.fov,
      bank: camEval.bank,
      thrustBoost: camEval.thrustBoost,
      shipWorld,
      fwdWorld,
      camWorld,
      lookWorld,
      camUpWorld,
      r,
      y: shipLocal.y,
      theta,
    };
  }

  #applyRingDivePose(pose) {
    this.shipPos.copy(pose.shipWorld);
    this.shipGroup.position.copy(pose.shipWorld);
    this.shipYaw = Math.atan2(-pose.fwdWorld.x, -pose.fwdWorld.z);
    this.shipPitch = Math.asin(THREE.MathUtils.clamp(pose.fwdWorld.y, -0.85, 0.85));
    this.shipRoll = pose.bank;
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    this.camera.fov = pose.fov;
    this.camera.updateProjectionMatrix();
    if (pose.mode === 'portal-entry' && pose.u >= 0.30 && pose.u <= 0.62) {
      const flashEnv = Math.sin(((pose.u - 0.30) / 0.32) * Math.PI);
      if (flashEnv > 0.35 && !this._portalAudioPlayed) {
        this._portalAudioPlayed = true;
        this.onPortalCross?.();
      }
      this.ringEntryCrossFlash = Math.max(this.ringEntryCrossFlash || 0, flashEnv);
    } else if (pose.u < 0.25) {
      this._portalAudioPlayed = false;
    }
  }

  startRingDive(mode = 'high-to-low') {
    if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
    if (!this.homeportRingRoot) return false;
    const spec = this.#getRingDiveSpec(mode);
    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this._portalAudioPlayed = false;
    this.lockedWonderId = 'imp-station';
    this.setCameraMode('cruise');
    this.setImpulse(0);
    this.ringDive = { active: true, mode: spec.id, name: spec.name, u: 0, dur: spec.dur, paused: false, r: 240 };
    const pose = this.#evalRingDive(spec.id, 0);
    this.ringDive.r = pose.r;
    this.#applyRingDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  cycleRingDiveMode() {
    const order = ['high-to-low', 'portal-entry', 'canyon-skim', 'spire-ascent'];
    const cur = this.ringDive?.active ? this.ringDive.mode : null;
    const next = cur ? order[(order.indexOf(cur) + 1) % order.length] : order[0];
    return this.startRingDive(next);
  }

  #beginDiveExitTransition(dur = 2.2) {
    this._diveExitTransition = {
      active: true,
      elapsed: 0,
      dur,
      startCamPos: this.camera.position.clone(),
      startLook: this._camLookTarget.clone(),
      startUp: this.camera.up.clone().normalize(),
      startFov: this.camera.fov,
    };
  }

  stopRingDive() {
    if (!this.ringDive?.active) return false;
    this.ringDive.active = false;
    this.ringDive.paused = false;
    this.shipRoll = 0;
    this.#beginDiveExitTransition(2.2);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  seekRingDive(mode, u) {
    if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
    if (!this.homeportRingRoot) return null;
    const spec = this.#getRingDiveSpec(mode);
    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.setCameraMode('cruise');
    this.setImpulse(0);
    const clamped = THREE.MathUtils.clamp(Number(u) || 0, 0, 1);
    const pose = this.#evalRingDive(spec.id, clamped);
    this.ringDive = { active: true, mode: spec.id, name: spec.name, u: clamped, dur: spec.dur, paused: true, r: pose.r };
    this.#applyRingDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return {
      mode: pose.mode,
      name: pose.name,
      u: pose.u,
      r: Number(pose.r.toFixed(1)),
      altKm: Math.max(0, Math.round((1390 - pose.r) * 10)),
      y: Number(pose.y.toFixed(2)),
      theta: Number(pose.theta.toFixed(3)),
      fov: Number(pose.fov.toFixed(1)),
      bankDeg: Number(THREE.MathUtils.radToDeg(pose.bank).toFixed(1)),
    };
  }

  startRingHighToLowDive() { return this.startRingDive('high-to-low'); }
  stopRingHighToLowDive() { return this.stopRingDive(); }
  seekRingHighToLowDive(u) { return this.seekRingDive('high-to-low', u); }

  #getWonderDiveContext() {
    const sys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) ?? STAR_SYSTEMS[0];
    return {
      THREE,
      systemId: this.currentSystemId,
      starPos: sys?.starPos || [0, 16, -260],
      wonders: this.wonderMeshes.map((w) => ({
        ...w.spec,
        mesh: w.mesh,
      })),
    };
  }

  /**
   * 返回当前星系全部可探索天体的环式视角导览目录（覆盖 8 大星系每一颗天体）。
   */
  getExplorationCatalog() {
    const sys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) ?? STAR_SYSTEMS[0];
    return (sys?.wonders || []).map((w) => {
      const isHomeportRing = this.currentSystemId === 'imperial-core' && w.id === 'imp-station';
      const meta = isHomeportRing
        ? { name: '阿特拉斯巨环 · 天穹俯冲 2.0', subtitle: '28,000 km 环城天际线 · 立体未来交通网' }
        : getBodyShowcaseMeta(w);
      return {
        id: w.id,
        name: w.name,
        kind: w.kind || '',
        phenomenonTag: isHomeportRing ? '人造巨环城 · 立体交通' : getCelestialPhenomenonTag(w),
        showcaseName: meta?.name || `${w.name} · 环式探索视角`,
        subtitle: meta?.subtitle || w.kind || '',
        desc: w.desc || '',
        isHomeportRing,
      };
    });
  }

  #applyWonderDivePose(pose) {
    if (!pose) return;
    this.shipPos.copy(pose.shipWorld);
    this.shipGroup.position.copy(this.shipPos);
    const fwd = pose.fwdWorld;
    this.shipYaw = Math.atan2(-fwd.x, -fwd.z);
    this.shipPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(fwd.y, -0.95, 0.95)), -1.25, 1.25);
    this.shipRoll = pose.bank || 0;
    this.shipManualRoll = 0;
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    this.shipForward.copy(fwd);
    this.camera.fov = pose.fov || 58;
    this.camera.updateProjectionMatrix();
  }

  /**
   * 为任意天体启动「环式电影探索视角」：贴近其代表性天文奇观进行 16 秒平滑轨道巡礼。
   */
  startBodyShowcase(wonderId) {
    if (!wonderId) return null;
    if (this.currentSystemId === 'imperial-core' && wonderId === 'imp-station') {
      this.startRingDive('high-to-low');
      return {
        id: 'imp-station',
        name: '阿特拉斯巨环 · 天穹俯冲 2.0',
        subtitle: '28,000 km 环城天际线 · 立体未来交通网',
        desc: '正在穿越 28,000 × 700 km 超级生态环天穹、磁浮环脊与空中立体交通航道。',
      };
    }
    const sys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) ?? STAR_SYSTEMS[0];
    const spec = sys?.wonders?.find((w) => w.id === wonderId);
    if (!spec) return null;

    const ctx = this.#getWonderDiveContext();
    const meta = getBodyShowcaseMeta(spec);
    const pose = sampleBodyShowcase(spec, 0, ctx);
    if (!meta || !pose) return null;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.ringDive.active = false;
    this.lockedWonderId = spec.id;
    this.discoveredIds.add(spec.id);
    this.flightController?.disengageApproach();
    this.setCameraMode('cruise');
    this.setImpulse(0);

    this.wonderDive = {
      active: true,
      systemId: this.currentSystemId,
      mode: meta.id,
      bodyId: spec.id,
      name: meta.name,
      subtitle: meta.subtitle,
      u: 0,
      dur: meta.dur || 16.5,
      paused: false,
      fov: pose.fov || 54,
    };
    this.#applyWonderDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld || this.worldUp);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return {
      id: spec.id,
      name: meta.name,
      subtitle: meta.subtitle,
      phenomenonTag: getCelestialPhenomenonTag(spec),
      desc: spec.desc || '',
    };
  }

  startWonderDive(mode = null) {
    if (this.currentSystemId === 'imperial-core') {
      return this.startRingDive(mode || 'high-to-low');
    }
    const resolved = mode && DIVE_MODES[mode]?.systemId === this.currentSystemId
      ? mode
      : getSystemDefaultDive(this.currentSystemId);
    if (!resolved) return false;
    const meta = DIVE_MODES[resolved];
    const pose = sampleWonderDive(this.currentSystemId, resolved, 0, this.#getWonderDiveContext());
    if (!pose) return false;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.ringDive.active = false;
    this.flightController?.disengageApproach();
    this.setCameraMode('cruise');
    this.setImpulse(0);

    this.wonderDive = {
      active: true,
      systemId: this.currentSystemId,
      mode: meta.id,
      bodyId: null,
      name: meta.name,
      subtitle: '',
      u: 0,
      dur: meta.dur || 17.0,
      paused: false,
      fov: pose.fov || 56,
    };
    this.#applyWonderDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld || this.worldUp);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  stopWonderDive() {
    const stoppedRing = this.stopRingDive();
    if (!this.wonderDive?.active) return stoppedRing;
    this.wonderDive.active = false;
    this.wonderDive.paused = false;
    this.wonderDive.bodyId = null;
    this.shipRoll = 0;
    this.#beginDiveExitTransition(2.2);
    this.onStateChange?.(this.getStatus());
    return true;
  }

  seekWonderDive(systemId, mode, u) {
    const targetSys = systemId || this.currentSystemId;
    if (targetSys === 'imperial-core') {
      return this.seekRingDive(mode || 'high-to-low', u);
    }
    if (this.currentSystemId !== targetSys) {
      this.loadSystem(targetSys);
    }
    const resolved = mode && DIVE_MODES[mode]?.systemId === targetSys
      ? mode
      : getSystemDefaultDive(targetSys);
    if (!resolved) return null;
    const meta = DIVE_MODES[resolved];
    const clamped = THREE.MathUtils.clamp(Number(u) || 0, 0, 1);
    const pose = sampleWonderDive(targetSys, resolved, clamped, this.#getWonderDiveContext());
    if (!pose) return null;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.telescopeTarget = null;
    this.sysIntro.active = false;
    this.ringDive.active = false;
    this.flightController?.disengageApproach();
    this.setCameraMode('cruise');
    this.setImpulse(0);

    this.wonderDive = {
      active: true,
      systemId: targetSys,
      mode: meta.id,
      name: meta.name,
      u: clamped,
      dur: meta.dur || 17.0,
      paused: true,
      fov: pose.fov || 58,
    };
    this.#applyWonderDivePose(pose);
    this.camera.position.copy(pose.camWorld);
    this._camLookTarget.copy(pose.lookWorld);
    this.camera.up.copy(pose.camUpWorld || this.worldUp);
    this.camera.lookAt(this._camLookTarget);
    this.onStateChange?.(this.getStatus());
    return {
      systemId: targetSys,
      mode: meta.id,
      name: meta.name,
      u: clamped,
      fov: Number((pose.fov || 58).toFixed(1)),
      bankDeg: Number(THREE.MathUtils.radToDeg(pose.bank || 0).toFixed(1)),
    };
  }

  triggerResonanceBeacon(id = null) {
    if (!this.resonanceController) return null;
    const targetId = id || RESONANCE_BEACON_SPECS[0]?.id;
    return this.resonanceController.triggerResonance(targetId);
  }

  // 跨尺度滚轮无缝升降维（星舰巡航 <-> 整个星系全景 <-> 3D 四旋臂银河河系）
  handleWheel(deltaY) {
    if (this.warpState !== 'idle') return;
    if (this.cameraMode === 'scenic') {
      const factor = deltaY > 0 ? 1.10 : 0.90;
      this.scenicDist = THREE.MathUtils.clamp((this.scenicDist || 4.6) * factor, 2.8, 18.0);
      return;
    }
    if (this.diveState?.active) this.diveState = null;
    if (this.cameraMode === 'bridge') {
      if (deltaY > 0) {
        this.setCameraMode('cruise');
        this.camDist = 18.5;
      }
      return;
    }
    const zoomFactor = deltaY > 0 ? 1.12 : 0.89;
    if (this.cameraMode === 'galaxy') {
      this.galOrbitDist *= zoomFactor;
      if (this.galOrbitDist < 138) {
        this.setCameraMode('system', { withIntro: false });
        this.sysOrbitDist = 4450;
      } else {
        this.galOrbitDist = Math.min(540, this.galOrbitDist);
      }
      return;
    }
    if (this.cameraMode === 'system') {
      this.sysIntro.active = false;
      this.sysOrbitDist *= zoomFactor;
      if (this.sysOrbitDist > 6400) {
        this.setCameraMode('galaxy');
        this.galOrbitDist = 215;
      } else if (this.sysOrbitDist < 520) {
        this.setCameraMode('cruise');
        this.camDist = 34;
      }
      return;
    }
    this.handoffManualOrbit?.();
    this.camDist *= zoomFactor;
    if (this.camDist > 48) {
      this.setCameraMode('system', { withIntro: false, smoothFromCurrent: true });
      this.sysOrbitDist = 1150;
    } else {
      this.camDist = Math.max(9.5, this.camDist);
    }
  }

  // 在星系全景中点击任意天体：星舰与镜头同步平滑俯冲至该天体旁，并自动切入轮换后的星舰近景机位
  focusWonder(wonderId) {
    const item = this.wonderMeshes.find((w) => w.spec.id === wonderId);
    if (!item) return false;
    const p = item.mesh.position.clone();
    const r = item.spec.radius || 18;
    const isGiant = item.spec.planetType === 'gas' || item.spec.planetType === 'iceGiant';
    const isMoon = Boolean(item.spec.parentId);
    const standOff = item.spec.isStation
      ? (item.spec.isOutpost ? 34 : 62)
      : (item.spec.isElysanthem
        ? 142
        : (item.spec.isGate
          ? 82
          : (item.spec.isStarAnchor || item.spec.isDysonAnchor || item.spec.isPulsar
            ? r * 2.15 + 95
            : (isGiant
              ? r * 2.35 + 14
              : (isMoon ? Math.max(16, r * 3.1 + 7) : Math.max(26, r * 2.15 + 6))))));
    // 按天体方位与当前机位轮换选择不遮挡天体的最佳侧翼停泊点
    const rig = this.#getNextCruiseRig(true);
    const sideSign = rig.side >= 0 ? 1 : -1;
    const approachAng = Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z) + sideSign * 0.28;
    const endShipPos = new THREE.Vector3(
      p.x + Math.sin(approachAng) * standOff,
      p.y + (rig.pitch - 0.14) * standOff * 0.32,
      p.z + Math.cos(approachAng) * standOff,
    );
    const endShipYaw = Math.atan2(endShipPos.x - p.x, endShipPos.z - p.z) - sideSign * 0.14;
    const totalYaw = endShipYaw + rig.yaw;
    const fwdX = -Math.sin(totalYaw);
    const fwdZ = -Math.cos(totalYaw);
    const rightX = Math.cos(totalYaw);
    const rightZ = -Math.sin(totalYaw);
    const endCamPos = new THREE.Vector3(
      endShipPos.x - fwdX * Math.cos(rig.pitch) * rig.dist + rightX * rig.side,
      endShipPos.y + Math.sin(rig.pitch) * rig.dist + 1.65,
      endShipPos.z - fwdZ * Math.cos(rig.pitch) * rig.dist + rightZ * rig.side,
    );
    const endLook = new THREE.Vector3(
      endShipPos.x + fwdX * 46.0 + rightX * (rig.side * 0.9),
      endShipPos.y + 3.6,
      endShipPos.z + fwdZ * 46.0 + rightZ * (rig.side * 0.9),
    );
    const startShipPos = endShipPos.clone().add(new THREE.Vector3(-fwdX * 145, 34, -fwdZ * 145));

    this.sysIntro.active = false;
    this.telescopeTarget = null;
    this.undockState.active = false;
    this.lockedWonderId = wonderId;
    this.setImpulse(0);
    this.shipPos.copy(startShipPos);
    this.shipYaw = endShipYaw;
    this.shipPitch = 0;
    this.shipRoll = sideSign * 0.22;
    this.shipGroup.visible = true;
    if (this.orbitGuideGroup) this.orbitGuideGroup.visible = false;

    this.diveState = {
      active: true,
      t: 0,
      dur: 1.42,
      startShipPos,
      endShipPos,
      startShipYaw: endShipYaw,
      endShipYaw,
      startCamPos: this.camera.position.clone(),
      endCamPos,
      startLook: this._camLookTarget.clone(),
      endLook,
      rig,
      sideSign,
    };
    this.#syncSystemScaleVisuals();
    return true;
  }

  // 返回当前视角下需在屏幕上叠加渲染的 3D 天体/星系交互标牌坐标（含真实锚点与避让优先级）
  getOverlayMarkers() {
    if (this.warpState !== 'idle' || this.diveState?.active) return [];
    const w = window.innerWidth;
    const h = window.innerHeight;
    const out = [];
    const tmp = new THREE.Vector3();

    if (this.cameraMode === 'galaxy') {
      this.galaxyGroup.updateMatrixWorld(true);
      for (const n of this.galaxyNodes) {
        n.group.getWorldPosition(tmp);
        tmp.project(this.camera);
        if (tmp.z > 1 || tmp.z < -1) continue;
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        if (sx < -40 || sx > w + 40 || sy < 52 || sy > h - 48) continue;
        out.push({
          type: 'galaxy',
          id: n.id,
          name: n.spec.name.split('·')[0].trim(),
          sub: n.spec.distanceLy,
          current: n.id === this.currentSystemId,
          priority: n.id === this.currentSystemId ? 3 : 2,
          ax: sx,
          ay: sy,
          x: sx,
          y: sy,
        });
      }
      return out;
    }

    if (this.cameraMode === 'system') {
      this.systemGroup.updateMatrixWorld(true);
      for (const item of this.wonderMeshes) {
        if (item.spec.isAsteroidBelt) continue;
        item.mesh.getWorldPosition(tmp);
        const effR = item.spec.isStation
          ? 2
          : (typeof item.spec.systemScale === 'number' ? (item.spec.radius || 16) * item.spec.systemScale : (item.spec.radius || 16));
        tmp.y += effR * 0.45;
        tmp.project(this.camera);
        if (tmp.z > 1 || tmp.z < -1) continue;
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        if (sx < -40 || sx > w + 40 || sy < 56 || sy > h - 56) continue;
        const isPrimary = Boolean(item.spec.isStarAnchor || item.spec.isDysonAnchor || item.spec.isPulsar || item.spec.isStation || item.spec.isGate || item.spec.isElysanthem);
        const isGiant = item.spec.planetType === 'gas' || item.spec.planetType === 'iceGiant' || item.spec.planetType === 'ecumenopolis';
        const isBeacon = Boolean(item.spec.isStation || item.spec.isGate || item.spec.isElysanthem);
        const beaconKind = (item.spec.isGate || item.spec.isElysanthem) ? 'gate' : (item.spec.isStation ? 'station' : '');
        out.push({
          type: 'system',
          id: item.spec.id,
          name: item.spec.name,
          sub: item.spec.kind,
          current: isPrimary,
          isBeacon,
          beaconKind,
          priority: isPrimary ? 3 : (isGiant ? 2 : 1),
          ax: sx,
          ay: sy,
          x: sx,
          y: sy,
        });
      }
      // 玩家探索旗舰在星系全景中按真实比例极渺小，改以青金菱形战术信标标识，点击可一键切回星舰视角
      tmp.copy(this.shipPos).project(this.camera);
      if (tmp.z <= 1 && tmp.z >= -1) {
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        if (sx >= 24 && sx <= w - 24 && sy >= 56 && sy <= h - 56) {
          out.push({
            type: 'ship-beacon',
            id: 'flagship',
            name: '阿特拉斯旗舰 · 所在坐标',
            sub: '点击切回星舰视角',
            current: false,
            isBeacon: true,
            beaconKind: 'ship',
            priority: 2,
            ax: sx,
            ay: sy,
            x: sx,
            y: sy,
          });
        }
      }
    }

    // 开启「可观测深空宇宙」后，在任何视角下均叠加河外星系/星团/类星体观测标牌
    if (this.showDeepSpace && this.cameraMode !== 'scenic') {
      this.deepUniverseGroup.updateMatrixWorld(true);
      for (const ds of this.deepSpaceObjects) {
        ds.mesh.getWorldPosition(tmp);
        tmp.project(this.camera);
        if (tmp.z > 1 || tmp.z < -1) continue;
        const sx = (tmp.x * 0.5 + 0.5) * w;
        const sy = (-tmp.y * 0.5 + 0.5) * h;
        if (sx < 18 || sx > w - 18 || sy < 60 || sy > h - 60) continue;
        out.push({
          type: 'deep',
          id: ds.id,
          name: ds.name,
          sub: `${ds.kind} · ${ds.distance}`,
          current: this.telescopeTarget?.id === ds.id,
          isDeep: true,
          priority: this.telescopeTarget?.id === ds.id ? 3 : 1,
          ax: sx,
          ay: sy,
          x: sx,
          y: sy,
        });
      }
    }
    return out;
  }

  #applyUndockPose(dt, snapCam = false) {
    const u = this.undockState;
    u.t = Math.min(u.dur, u.t + dt);
    const t = u.t;
    const smooth = (a, b, x) => {
      const k = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
      return k * k * (3 - 2 * k);
    };

    const pStart = u.berthOrigin.clone().addScaledVector(u.berthFwd, -3.5);
    const pClear = u.berthOrigin.clone().addScaledVector(u.berthFwd, 24.0);
    const pMid = u.berthOrigin.clone()
      .addScaledVector(u.berthFwd, 52.0)
      .addScaledVector(u.berthRight, -11.0)
      .addScaledVector(u.berthUp, 2.5);
    const pEnd = u.endPos;
    const dockYaw = Math.atan2(-u.berthFwd.x, -u.berthFwd.z);

    let camGoalPos;
    let camGoalLook;
    if (t < 3.6) {
      // 阶段 1：缓慢离泊，同框交待神堡磁轨深空泊位导臂、出港诺曼底旗舰与外侧六边形引导门框
      const k = smooth(0, 3.6, t);
      this.shipPos.lerpVectors(pStart, pClear, k);
      this.shipYaw = dockYaw;
      this.shipRoll = 0.02;
      camGoalPos = u.berthOrigin.clone()
        .addScaledVector(u.berthFwd, 42.0 + k * 6.0)
        .addScaledVector(u.berthRight, 24.0)
        .addScaledVector(u.berthUp, 10.5);
      camGoalLook = this.shipPos.clone().add(new THREE.Vector3(6.0, 5.5, -22.0));
    } else if (t < 7.6) {
      // 阶段 2：清空泊位后偏转加速，相机置于外侧开阔净空（彻底避开船坞右导臂不穿模）回望旗舰与五悬臂神堡全景
      const k = smooth(3.6, 7.6, t);
      const laneCurve = new THREE.CatmullRomCurve3([pClear, pMid, pEnd]);
      laneCurve.getPointAt(k * 0.72, this.shipPos);
      const tan = laneCurve.getTangentAt(Math.min(0.99, k * 0.72)).normalize();
      this.shipYaw = Math.atan2(-tan.x, -tan.z);
      this.shipRoll = -0.14 * Math.sin(k * Math.PI);
      camGoalPos = this.shipPos.clone().add(new THREE.Vector3(-15.5 - k * 2.0, 4.2 + k * 1.2, 22.5 + k * 3.5));
      camGoalLook = this.shipPos.clone().add(new THREE.Vector3(8.5, 9.5, -48.0));
    } else {
      // 阶段 3：拉远稳入外侧巡航航道并平滑交还玩家操控（整舰稳居左下暗空不贴边，完整仰观五悬臂神堡与白金主塔）
      const k = smooth(7.6, 10.5, t);
      const laneCurve = new THREE.CatmullRomCurve3([pClear, pMid, pEnd]);
      laneCurve.getPointAt(0.72 + k * 0.28, this.shipPos);
      const tan = laneCurve.getTangentAt(Math.min(0.999, 0.72 + k * 0.28)).normalize();
      const targetYaw = Math.atan2(-tan.x, -tan.z);
      this.shipYaw = THREE.MathUtils.lerp(targetYaw, u.endYaw, k);
      this.shipRoll = THREE.MathUtils.lerp(-0.04, 0.04, k);
      camGoalPos = this.shipPos.clone().add(new THREE.Vector3(6.8, 3.8, 24.5));
      camGoalLook = this.shipPos.clone().add(new THREE.Vector3(8.5, 10.5, -68.0));
    }

    if (snapCam) {
      this.camera.position.copy(camGoalPos);
      this._camLookTarget.copy(camGoalLook);
      this.shipGroup.position.copy(this.shipPos);
      this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    }
    if (t >= u.dur) {
      u.active = false;
      this.camYawOffset = 0.36;
      this.shipYaw = u.endYaw;
    }
    return { camGoalPos, camGoalLook };
  }

  togglePortDock() {
    if (this.currentSystemId !== 'imperial-core' || this.warpState !== 'idle' || !this.colonyStationGroup) return '';
    if (this.dockedAtPort) {
      this.dockedAtPort = false;
      return '已释放对接锁';
    }
    const shuttle = Boolean(this.carrierAtBerth);
    const radius = shuttle ? 1.6 : 5;
    const maxSpeed = shuttle ? 1.1 : 2;
    let berth = this.getServiceBerth(shuttle);
    if (shuttle && this.drydockBerth) {
      const drydock = this.drydockBerth.clone().applyMatrix4(this.colonyStationGroup.matrixWorld);
      if (this.shipPos.distanceToSquared(drydock) < this.shipPos.distanceToSquared(berth)) berth = drydock;
    }
    const distance = this.shipPos.distanceTo(berth);
    if (distance > radius || this.flightSpeed > maxSpeed) {
      return `对接需距泊位 ${radius} 单位以内、速度低于 ${maxSpeed}。当前距离 ${distance.toFixed(1)}`;
    }
    this.setImpulse(0);
    this.flightVelocity.set(0, 0, 0);
    this.shipPos.copy(berth);
    this.flightRemainder = 0;
    this.flightRenderOffset.set(0, 0, 0);
    this.dockedAtPort = true;
    return '对接锁定 · [H] 释放';
  }

  getServiceBerth(shuttle = false) {
    if (this.homeportRingRoot) {
      this.homeportRingRoot.updateWorldMatrix(true, false);
      const localBerth = new THREE.Vector3(shuttle ? 1386.8 : 1383.5, -21.05, 0.0);
      return localBerth.applyMatrix4(this.homeportRingRoot.matrixWorld);
    }
    const axis = new THREE.Vector3(0.38, 0.16, -0.91).normalize();
    const berth = new THREE.Vector3(-2150, 140, -320).addScaledVector(axis, -21.05);
    this.colonyStationGroup.updateWorldMatrix(true, false);
    return berth.applyMatrix4(this.colonyStationGroup.matrixWorld);
  }

  toggleLandingShuttle() {
    if (this.currentSystemId !== 'imperial-core' || this.warpState !== 'idle' || !this.carrierModel) {
      return '登陆艇可在帝国核心的主舰上放飞';
    }
    if (this.carrierAtBerth) {
      const distance = this.shipPos.distanceTo(this.carrierAtBerth.position);
      if (distance > 14 || this.flightSpeed > 2) return `回收需距主舰 14 单位以内、速度低于 2。距离 ${distance.toFixed(1)}`;
      this.shipPos.copy(this.carrierAtBerth.position);
      this.shipYaw = this.carrierAtBerth.rotation.y;
      this.shipPitch = this.carrierAtBerth.rotation.x;
      this.shipRoll = this.carrierAtBerth.rotation.z;
      this.scene.remove(this.carrierAtBerth);
      this.carrierAtBerth = null;
      this.setShuttleGuides(false);
      this.landingShuttle.visible = false;
      this.carrierModel.visible = true;
      this.setCameraMode('cruise', { rig: { yaw: 0.14, pitch: 0.12, dist: 12, side: 1.5 } });
      this.flightVelocity.set(0, 0, 0);
      this.flightSpeed = 0;
      this.setImpulse(0);
      return '登陆艇已回收 · 主舰接管';
    }
    if (this.flightSpeed > 2 || this.impulseLevel > 0) return '先刹停主舰，再放飞登陆艇';
    this.beginManualFlight();
    if (this.shieldActive) this.toggleShield();
    const parked = new THREE.Group();
    parked.position.copy(this.shipPos);
    parked.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    parked.scale.setScalar(this.shipScale);
    parked.add(this.carrierModel.clone(true));
    this.scene.add(parked);
    this.carrierAtBerth = parked;
    this.carrierModel.visible = false;
    if (!this.landingShuttle) this.createLandingShuttle();
    this.landingShuttle.visible = true;
    this.setShuttleGuides(true);
    this.flightVelocity.set(0, 0, 0);
    this.shipPos.add(new THREE.Vector3(0, -1.6, -4.0).applyQuaternion(parked.quaternion));
    this.setCameraMode('cruise', { rig: { yaw: 0.10, pitch: 0.10, dist: 6.0, side: 0.66 } });
    this.onStateChange?.(this.getStatus());
    return '登陆艇已放飞 · 航道右侧金标泊位 [H] 对接 · 靠近主舰 [L] 回收';
  }

  setShuttleGuides(visible) {
    for (const object of this.portComplex?.children ?? []) {
      if (object.userData.shuttleGuide) object.visible = visible;
    }
  }

  createLandingShuttle() {
    const shuttle = new THREE.Group();
    const armor = new THREE.MeshStandardMaterial({ color: 0xacafb0, roughness: 0.48, metalness: 0.38 });
    const cabin = new THREE.MeshStandardMaterial({ color: 0x112333, roughness: 0.24, metalness: 0.44 });
    const engines = new THREE.MeshBasicMaterial({ color: 0xffb160 });
    const outline = new THREE.Shape();
    outline.moveTo(-0.45, -0.95);
    outline.lineTo(0.45, -0.95);
    outline.lineTo(0.83, -0.28);
    outline.lineTo(0.66, 0.68);
    outline.lineTo(0.35, 1.0);
    outline.lineTo(-0.35, 1.0);
    outline.lineTo(-0.66, 0.68);
    outline.lineTo(-0.83, -0.28);
    outline.closePath();
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.32, bevelThickness: 0.095, bevelSize: 0.11, bevelSegments: 2 }), armor);
    hull.rotation.x = -Math.PI / 2;
    shuttle.add(hull);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), cabin);
    canopy.scale.set(0.94, 0.45, 1.2);
    canopy.position.set(0, 0.33, -0.43);
    shuttle.add(canopy);
    const bells = [];
    for (const x of [-0.46, 0.46]) {
      const bell = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.06), engines);
      bell.position.set(x, 0.14, 1.04);
      shuttle.add(bell);
      bells.push(bell);
    }
    this.landingShuttle = shuttle;
    this.shipGroup.add(shuttle);
    if (this.shuttleUrl) getSharedGLTFLoader().load(this.shuttleUrl, ({ scene: detail }) => {
      const info = this.#applyElysanthemDialect(detail, { pearlEmissive: 1.18, pearlEnv: 1.55 });
      const bounds = new THREE.Box3().setFromObject(detail);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      if (!Number.isFinite(maxDim) || maxDim <= 0) return;
      const scale = 2.45 / maxDim;
      detail.scale.multiplyScalar(scale);
      detail.position.addScaledVector(center, -scale);
      shuttle.clear();
      shuttle.add(detail);
      shuttle.userData.detailed = true;

      // 为白玉水滴登陆梭独立旋转外环添加优雅自转动画
      const outerRing = detail.getObjectByName('Shuttle_OuterRing');
      if (outerRing) {
        let phase = 0;
        this.animatedObjects.push({
          update(dt) {
            phase += dt;
            outerRing.rotation.y += dt * 0.95;
            outerRing.rotation.x = Math.sin(phase * 1.1) * 0.09;
          },
        });
      }
      this.celestialAssetReport.elysanthemShuttle = {
        loaded: true,
        meshes: info.meshCount,
        materials: info.materials,
        hasOuterRing: Boolean(outerRing),
      };

      hull.geometry.dispose();
      canopy.geometry.dispose();
      armor.dispose();
      cabin.dispose();
      engines.dispose();
      for (const bell of bells) bell.geometry.dispose();
    }, undefined, () => {
      // Keep the procedural shuttle available when a GLB cannot be loaded.
    });
  }

  clearSteeringRates() {
    this.keyboardYawRate = 0;
    this.keyboardPitchRate = 0;
    this.keyboardRollRate = 0;
    this.flightController?.clearSteeringRates();
  }

  steerShip(dx, dy) {
    if (this.warpState !== 'idle' || !['cruise', 'bridge', 'flyby'].includes(this.cameraMode)) return false;
    this.beginManualFlight();
    this.clearSteeringRates();
    const att = { yaw: this.shipYaw, pitch: this.shipPitch };
    if (this.flightController) {
      this.flightController.applyPointerSteer(dx, dy, att, 0.004);
      this.shipYaw = att.yaw;
      this.shipPitch = att.pitch;
    } else {
      this.shipYaw -= dx * 0.004;
      this.shipPitch = THREE.MathUtils.clamp(this.shipPitch - dy * 0.004, -1.55, 1.55);
    }
    return true;
  }

  /**
   * 启动全星系目标自动对齐与平滑巡航飞近（Autopilot / Approach Assist）。
   * 支持在外部巡航视角（cruise）与内部全景控制视角（bridge）下无缝运行。
   * @param {string} [wonderId] 若省略，自动选取当前锁定目标或最近的下一个奇观
   */
  approachWonder(wonderId = null) {
    if (this.warpState !== 'idle' || !this.wonderMeshes.length) return null;
    let item = wonderId ? this.wonderMeshes.find((w) => w.spec.id === wonderId) : null;
    if (!item && this.lockedWonderId) {
      item = this.wonderMeshes.find((w) => w.spec.id === this.lockedWonderId);
    }
    if (!item) {
      // 选取视野前方或距离适中的下一个星系奇观
      let best = null;
      let bestScore = Infinity;
      const wp = new THREE.Vector3();
      for (const w of this.wonderMeshes) {
        w.mesh.getWorldPosition(wp);
        const d = wp.distanceTo(this.shipPos);
        if (d < 28) continue;
        if (d < bestScore) {
          bestScore = d;
          best = w;
        }
      }
      item = best ?? this.wonderMeshes[0];
    }
    if (!item) return null;
    const wp = new THREE.Vector3();
    item.mesh.getWorldPosition(wp);
    const r = item.spec.radius || 18;
    const standOff = item.spec.isStation
      ? (item.spec.isOutpost ? 34 : 62)
      : (item.spec.isElysanthem ? 142 : Math.max(28, r * 2.35 + 16));

    this.dockedAtPort = false;
    this.colonyView = null;
    this.diveState = null;
    this.undockState.active = false;
    if (this.ringDive?.active) this.ringDive.active = false;
    if (this.telescopeTarget) this.exitTelescope();
    if (!['cruise', 'bridge', 'flyby'].includes(this.cameraMode)) this.setCameraMode('cruise');

    this.lockedWonderId = item.spec.id;
    this.flightController.engageApproach({
      id: item.spec.id,
      name: item.spec.name,
      position: { x: wp.x, y: wp.y, z: wp.z },
      radius: r,
      standOff,
    });
    this.onStateChange?.(this.getStatus());
    return { id: item.spec.id, name: item.spec.name, standOff };
  }

  stopApproach() {
    const stopped = Boolean(this.flightController?.disengageApproach());
    if (stopped) this.onStateChange?.(this.getStatus());
    return stopped;
  }

  getFlightTelemetry() {
    return this.flightController?.getTelemetry() ?? null;
  }

  #disposePlanetAtmospheres() {
    for (const d of this.planetAtmoDisposables || []) {
      d?.dispose?.();
    }
    this.planetAtmoDisposables = [];
    this.planetAtmoUpdaters = [];
  }

  #syncOrbitalBodies(spec, starPos) {
    const bodies = [];
    const seen = new Set();
    const wp = new THREE.Vector3();

    for (const item of this.wonderMeshes) {
      const s = item.spec;
      if (!s || s.isAsteroidBelt || s.isComet || seen.has(s.id)) continue;
      seen.add(s.id);
      item.mesh.getWorldPosition(wp);
      const effScale = item.mesh.scale?.x ?? 1;
      const effRadius = Math.max(4, (s.radius || 14) * effScale);
      bodies.push({
        id: s.id,
        name: s.name || s.id,
        pos: { x: wp.x, y: wp.y, z: wp.z },
        radius: effRadius,
        planetType: s.planetType || null,
        isBlackHole: Boolean(s.isBlackHole || spec.isBlackHole && s.id === 'bh-core'),
        isStarAnchor: Boolean(s.isStarAnchor || s.isDysonAnchor),
        isPulsar: Boolean(s.isPulsar),
        isStation: Boolean(s.isStation),
        isElysanthem: Boolean(s.isElysanthem),
        mesh: item.mesh,
      });
    }

    // 确保中心主恒星/黑洞在重力井列表中
    if (!bodies.some((b) => b.isStarAnchor || b.isBlackHole)) {
      bodies.unshift({
        id: `${spec.id}-star`,
        name: spec.name,
        pos: { x: starPos.x, y: starPos.y, z: starPos.z },
        radius: spec.starRadius || 54,
        isStarAnchor: !spec.isBlackHole,
        isBlackHole: Boolean(spec.isBlackHole),
      });
    }

    this.orbitalController.setBodies(bodies);
    this.spacetimeGrid.configureSystem(bodies, starPos);
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
  }

  #findNearestOrbitBody(preferNonHost = false) {
    const bodies = this.orbitalController?.bodies || [];
    if (!bodies.length) return null;
    const hostId = this.orbitalController.hostBody?.id;
    let best = null;
    let bestScore = Infinity;
    for (const b of bodies) {
      if (preferNonHost && b.id === hostId) continue;
      if (!b.planetType && !b.isBlackHole && !b.isStarAnchor && !b.isElysanthem && !b.isStation) continue;
      const d = Math.hypot(this.shipPos.x - b.pos.x, this.shipPos.y - b.pos.y, this.shipPos.z - b.pos.z) - b.radius;
      const bias = b.planetType ? 0.65 : 1.0;
      const score = Math.max(1, d) * bias;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    return best || bodies[0];
  }

  enterOrbit(bodyId = null, options = {}) {
    if (this.warpState !== 'idle') return null;
    const target = bodyId
      ? (this.orbitalController.bodies.find((b) => b.id === bodyId) || this.#findNearestOrbitBody(false))
      : this.#findNearestOrbitBody(false);
    if (!target) return null;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.ringDive.active = false;
    this.wonderDive.active = false;
    this.ringEntryAssist = false;
    this.ringEntryBlend = 0;
    this.flightController?.disengageApproach();
    if (this.telescopeTarget) this.exitTelescope();
    if (!['cruise', 'bridge'].includes(this.cameraMode)) this.setCameraMode('cruise');

    const targetPos = new THREE.Vector3(target.pos.x, target.pos.y, target.pos.z);
    // 将默认入轨点置于行星晨昏线略偏夜侧 3/4 侧后方，使行星晨昏大气弧面与远方主星自然同框
    if (!options.preservePosition) {
      const starAnchor = this.primaryStarPos || this.sunKeyLight.position;
      const sunDir = starAnchor.clone().sub(targetPos).normalize();
      const upRef = new THREE.Vector3(0, 1, 0);
      const sideDir = new THREE.Vector3().crossVectors(sunDir, upRef);
      if (sideDir.lengthSq() < 1e-4) sideDir.set(1, 0, 0);
      sideDir.normalize();
      const preferredDir = sunDir.clone().multiplyScalar(0.10).addScaledVector(sideDir, 0.94).addScaledVector(upRef, 0.32).normalize();
      const rInit = target.radius * (options.altitudeRatio ?? 1.28);
      this.shipPos.copy(targetPos).addScaledVector(preferredDir, rInit);
      this.camYawOffset = 0;
      this.camPitch = 0.06;
      this._snapOrbitCamFrames = 2;
    }

    const shipState = {
      position: this.shipPos,
      velocity: this.flightVelocity,
      yaw: this.shipYaw,
      pitch: this.shipPitch,
      roll: this.shipRoll,
    };
    const ok = this.orbitalController.enterParkingOrbit(target.id, shipState, {
      altitudeRatio: options.altitudeRatio ?? 1.28,
      ...options,
    });
    if (!ok) return null;
    this.shipYaw = shipState.yaw;
    this.shipPitch = shipState.pitch;
    this.shipRoll = shipState.roll;
    this.shipGroup.position.copy(this.shipPos);
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
    this.lockedWonderId = target.id;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry(shipState);
    this.onOrbitalEvent?.({ type: 'enter-orbit', body: target, telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  launchFromPlanet(bodyId = null) {
    if (this.warpState !== 'idle') return null;
    const target = bodyId
      ? (this.orbitalController.bodies.find((b) => b.id === bodyId) || this.#findNearestOrbitBody(false))
      : this.#findNearestOrbitBody(false);
    if (!target) return null;

    this.colonyView = null;
    this.dockedAtPort = false;
    this.diveState = null;
    this.undockState.active = false;
    this.ringDive.active = false;
    this.wonderDive.active = false;
    this.ringEntryAssist = false;
    this.ringEntryBlend = 0;
    this.flightController?.disengageApproach();
    if (!['cruise', 'bridge'].includes(this.cameraMode)) this.setCameraMode('cruise');

    const shipState = {
      position: this.shipPos,
      velocity: this.flightVelocity,
      yaw: this.shipYaw,
      pitch: this.shipPitch,
      roll: this.shipRoll,
    };
    const ok = this.orbitalController.launchFromPlanet(target.id, shipState);
    if (!ok) return null;
    this.shipYaw = shipState.yaw;
    this.shipPitch = shipState.pitch;
    this.shipRoll = shipState.roll;
    this.lockedWonderId = target.id;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry(shipState);
    this.onOrbitalEvent?.({ type: 'launch', body: target, telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  startEscapeBurn(targetId = null) {
    if (this.warpState !== 'idle') return null;
    const shipState = {
      position: this.shipPos,
      velocity: this.flightVelocity,
      yaw: this.shipYaw,
      pitch: this.shipPitch,
      roll: this.shipRoll,
    };
    if (this.orbitalController.state === ORBITAL_STATES.FREE) {
      this.enterOrbit(null);
    }
    const target = targetId
      ? this.orbitalController.bodies.find((b) => b.id === targetId)
      : this.#findNearestOrbitBody(true);
    if (!target) return null;

    const ok = this.orbitalController.startEscapeBurn(target.id, shipState);
    if (!ok) return null;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry(shipState);
    this.onOrbitalEvent?.({ type: 'escape-burn', body: target, telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  triggerGravitySlingshot() {
    if (this.warpState !== 'idle') return null;
    const ok = this.orbitalController.triggerGravitySlingshot();
    if (!ok) return null;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
    this.onOrbitalEvent?.({ type: 'slingshot', telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  triggerMetricSurf() {
    if (this.warpState !== 'idle') return null;
    const ok = this.orbitalController.triggerMetricSurf();
    if (!ok) return null;
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
    this.onOrbitalEvent?.({ type: 'metric-surf', telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return this.lastOrbitalTelemetry;
  }

  disengageOrbit() {
    if (this.orbitalController.state === ORBITAL_STATES.FREE) return false;
    this.orbitalController.disengage();
    this.lastOrbitalTelemetry = this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
    this.onOrbitalEvent?.({ type: 'disengage', telemetry: this.lastOrbitalTelemetry });
    this.onStateChange?.(this.getStatus());
    return true;
  }

  setSpacetimeGridMode(mode) {
    this.spacetimeGrid.setVisibilityMode(mode);
    this.onStateChange?.(this.getStatus());
    return this.spacetimeGrid.visibilityMode;
  }

  cycleSpacetimeGridMode() {
    const order = ['off', 'on', 'auto'];
    const idx = order.indexOf(this.spacetimeGrid.visibilityMode);
    return this.setSpacetimeGridMode(order[(idx + 1) % order.length]);
  }

  getOrbitalTelemetry() {
    return this.lastOrbitalTelemetry || this.orbitalController.getTelemetry({
      position: this.shipPos,
      velocity: this.flightVelocity,
    });
  }

  getBridgeMetrics() {
    return this.interiorBridge?.getMetrics() ?? null;
  }

  beginManualFlight() {
    this.dockedAtPort = false;
    if (this.ringDive?.active) this.ringDive.active = false;
    if (this.wonderDive?.active) this.wonderDive.active = false;
    this.flightController?.disengageApproach();
    this.handoffManualOrbit();
    this.diveState = null;
    this.lockedWonderId = null;
    if (this.telescopeTarget) this.exitTelescope();
    if (!['cruise', 'bridge', 'flyby'].includes(this.cameraMode)) this.setCameraMode('cruise');
  }

  handoffManualOrbit() {
    this.colonyShotOverride = null;
    if (this.colonyView) {
      // Keep the current camera position as the smoothing origin on handoff.
      const offset = this.camera.position.clone().sub(this.shipPos);
      this.camYawOffset = Math.atan2(offset.x, offset.z) - this.shipYaw;
      this.camPitch = Math.atan2(offset.y - 1.65, Math.hypot(offset.x, offset.z));
      this.camDist = Math.min(42, offset.length());
    }
    this.colonyView = null;
    if (this.undockState?.active) {
      this.undockState.active = false;
      const dx = this.camera.position.x - this.shipPos.x;
      const dy = this.camera.position.y - (this.shipPos.y + 1.6);
      const dz = this.camera.position.z - this.shipPos.z;
      const dist = Math.max(8, Math.hypot(dx, dy, dz));
      this.camYawOffset = Math.atan2(dx, dz) - this.shipYaw;
      this.camPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dy / dist, -0.95, 0.95)), -0.35, 0.85);
      this.camDist = Math.min(34, dist);
    }
    if (this.cameraMode === 'flyby' && !this.flybyManual) {
      const dx = this.camera.position.x - this.shipPos.x;
      const dy = this.camera.position.y - (this.shipPos.y + 1.6);
      const dz = this.camera.position.z - this.shipPos.z;
      const dist = Math.max(4, Math.hypot(dx, dy, dz));
      const totalYaw = Math.atan2(dx, dz);
      this.camYawOffset = totalYaw - this.shipYaw;
      this.camPitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dy / dist, -0.95, 0.95)), -0.35, 0.85);
      this.camDist = dist;
      this.flybyManual = true;
    }
  }

  setQualityMode(mode) {
    this.qualityMode = mode === 'perf' ? 'perf' : 'high';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.qualityMode === 'perf' ? 1.0 : 1.5));
    this.resize();
    this.onStateChange?.(this.getStatus());
    return this.qualityMode;
  }

  toggleQualityMode() {
    return this.setQualityMode(this.qualityMode === 'high' ? 'perf' : 'high');
  }

  #updateRingSurfaceLod(elapsed = 0) {
    if (this.currentSystemId !== 'imperial-core' || !this.homeportRingRoot || !this.systemGroup.visible) return;
    this.homeportRingRoot.updateMatrixWorld(true);
    const invMat = this._tmpRingInvMat || (this._tmpRingInvMat = new THREE.Matrix4());
    invMat.copy(this.homeportRingRoot.matrixWorld).invert();
    const camInRing = (this._tmpCamInRing || (this._tmpCamInRing = new THREE.Vector3()))
      .copy(this.camera.position)
      .applyMatrix4(invMat);
    const rCam = Math.hypot(camInRing.x, camInRing.z);
    const dRad = Math.abs(rCam - 1390.0);
    const dAx = Math.max(0, Math.abs(camInRing.y) - 140.0);
    const camDistToRingSurface = Math.hypot(dRad, dAx);

    if (this.harmonicInnerWall) {
      this.harmonicInnerWall.update(elapsed, camDistToRingSurface);
    }
    const lodRes = this.cityStats?.updateLod?.(camDistToRingSurface) ?? null;

    // 低空微气候丝绸薄云带按视距平滑衰减（d <= 850 完整显现，850..1400 渐隐，d > 1400 彻底隐藏）
    const cloudAlphaFactor = camDistToRingSurface >= 1400
      ? 0.0
      : (camDistToRingSurface <= 850 ? 1.0 : (1400 - camDistToRingSurface) / 550.0);
    const cloudsVisible = cloudAlphaFactor > 0.005;
    if (this.ringLowCloudMesh && this.ringLowCloudUniforms) {
      this.ringLowCloudMesh.visible = cloudsVisible;
      this.ringLowCloudUniforms.uTime.value = elapsed;
      this.ringLowCloudUniforms.uLodAlpha.value = cloudAlphaFactor;
    }

    // 环中心悬空同轴蓝色轴承环按视距平滑衰减（d > 900 渐隐，d > 1400 彻底隐藏，消除极远景悬浮机械蓝线）
    const bearingAlphaFactor = camDistToRingSurface >= 1400
      ? 0.0
      : (camDistToRingSurface <= 900 ? 1.0 : (1400 - camDistToRingSurface) / 500.0);
    const bearingVisible = bearingAlphaFactor > 0.005;
    for (let bi = 0; bi < this.ringBearingMeshes.length; bi += 1) {
      const bm = this.ringBearingMeshes[bi];
      bm.mesh.visible = bearingVisible;
      if (bearingVisible) {
        bm.mat.opacity = bm.baseOpacity * bearingAlphaFactor;
      }
    }
    this.ringLodState = {
      tier: lodRes?.tier ?? (camDistToRingSurface > 1400 ? 'macro' : (camDistToRingSurface > 320 ? 'meso' : 'micro')),
      camDist: Number(camDistToRingSurface.toFixed(1)),
      mesoVisible: lodRes?.mesoVisible ?? (camDistToRingSurface <= 1400),
      microVisible: lodRes?.microVisible ?? (camDistToRingSurface <= 320),
      bearingVisible,
      bearingOpacity: Number((0.24 * bearingAlphaFactor).toFixed(3)),
      cloudsVisible,
      cloudAlpha: Number(cloudAlphaFactor.toFixed(3)),
    };
  }

  getStatus() {
    const sys = STAR_SYSTEMS.find((s) => s.id === this.currentSystemId) ?? STAR_SYSTEMS[0];
    return {
      systemId: sys.id,
      systemName: sys.name,
      spectral: sys.spectral,
      impulseLevel: this.impulseLevel,
      speed: Math.round(this.flightSpeed * 10) / 10,
      dockedAtPort: this.dockedAtPort,
      shuttleActive: Boolean(this.carrierAtBerth),
      shuttleDetailed: Boolean(this.landingShuttle?.userData.detailed),
      carrierDistance: this.carrierAtBerth ? Number(this.shipPos.distanceTo(this.carrierAtBerth.position).toFixed(1)) : null,
      attitude: { yaw: this.shipYaw, pitch: this.shipPitch, roll: this.shipRoll },
      warpState: this.warpState,
      shieldActive: this.shieldActive,
      cameraMode: this.cameraMode,
      qualityMode: this.qualityMode,
      ringEntryAssist: this.ringEntryAssist,
      ringEntryBlend: Number(this.ringEntryBlend.toFixed(2)),
      ringEntryInAir: this.ringEntryInAir,
      ringDiveActive: Boolean(this.ringDive?.active),
      ringDiveMode: this.ringDive?.mode || 'high-to-low',
      ringDiveName: this.ringDive?.name || '天穹俯冲 2.0',
      ringDivePhase: Number((this.ringDive?.u || 0).toFixed(3)),
      ringDiveAltitudeKm: Math.max(0, Math.round((1390 - (this.ringDive?.r ?? 1390)) * 10)),
      wonderDiveActive: Boolean(this.wonderDive?.active),
      wonderDiveMode: this.wonderDive?.mode || null,
      wonderDiveBodyId: this.wonderDive?.bodyId || null,
      wonderDiveName: this.wonderDive?.name || '',
      wonderDiveSubtitle: this.wonderDive?.subtitle || '',
      lockedWonderId: this.lockedWonderId || null,
      hasSystemDive: Boolean(getSystemDefaultDive(this.currentSystemId)),
      activeDiveActive: Boolean(this.ringDive?.active || this.wonderDive?.active),
      activeDiveName: this.wonderDive?.active ? this.wonderDive.name : (this.ringDive?.name || '天穹俯冲 2.0'),
      timeScale: this.timeScale,
      showDeepSpace: this.showDeepSpace,
      telescopeTargetId: this.telescopeTarget?.id ?? null,
      orbitCount: this.orbitBodies.length,
      discoveredCount: this.discoveredIds.size,
      archiveSummary: this.archiveStore?.getSummary() ?? { discoveredWonders: this.discoveredIds.size, resonatedBeacons: 0, totalBeacons: 5 },
      weaponMode: this.weaponMode,
      craterCount: this.craterCount,
      lastStrikeTarget: this.lastStrikeInfo?.targetName ?? null,
      flightTelemetry: this.flightController?.getTelemetry() ?? null,
      bridgeMetrics: this.interiorBridge?.getMetrics() ?? null,
      orbitalState: this.orbitalController?.state ?? ORBITAL_STATES.FREE,
      orbitalTelemetry: this.getOrbitalTelemetry(),
      spacetimeGridMode: this.spacetimeGrid?.visibilityMode ?? 'off',
      ringLodState: this.ringLodState,
      ringCitySummary: this.cityStats ? {
        buildings: this.cityStats.buildings,
        alpineRidges: this.cityStats.alpineRidges ?? 0,
        forestClusters: this.cityStats.forestClusters ?? 0,
        floatingSanctuaries: this.cityStats.floatingSanctuaries ?? 0,
        monolithSpires: this.cityStats.monolithSpires ?? 0,
        suspensionBridges: this.cityStats.suspensionBridges ?? 0,
        pastoralVillages: this.cityStats.pastoralVillages ?? 0,
        terracedFarms: this.cityStats.terracedFarms ?? 0,
        balconyResidences: this.cityStats.balconyResidences ?? 0,
        oceanCruisers: this.cityStats.oceanCruisers ?? 0,
        condensationTowers: this.cityStats.condensationTowers ?? 0,
        thermalFinArrays: this.cityStats.thermalFinArrays ?? 0,
        botanicalTerraces: this.cityStats.botanicalTerraces ?? 0,
        hydroCanalGates: this.cityStats.hydroCanalGates ?? 0,
        waterOverlapCount: this.cityStats.waterOverlapCount ?? 0,
      } : null,
      pos: { x: Number(this.shipPos.x.toFixed(1)), y: Number(this.shipPos.y.toFixed(1)), z: Number(this.shipPos.z.toFixed(1)) },
    };
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
  }

  #sampleFlightEnvironment() {
    const bodies = [];
    const wp = new THREE.Vector3();
    for (let i = 0; i < this.wonderMeshes.length; i += 1) {
      const item = this.wonderMeshes[i];
      if (!item?.mesh) continue;
      item.mesh.getWorldPosition(wp);
      const effScale = item.mesh.scale?.x ?? 1;
      bodies.push({
        name: item.spec?.name || item.spec?.id || null,
        x: wp.x,
        y: wp.y,
        z: wp.z,
        radius: (item.spec?.radius || 14) * effScale,
      });
    }

    let homeportWallDist = null;
    let homeportLabel = null;
    if (this.currentSystemId === 'imperial-core' && this.homeportRingRoot && this.systemGroup.visible) {
      this.homeportRingRoot.updateMatrixWorld(true);
      const invMat = this._tmpInvRingMat || (this._tmpInvRingMat = new THREE.Matrix4());
      invMat.copy(this.homeportRingRoot.matrixWorld).invert();
      const localShip = this._tmpLocalShip || (this._tmpLocalShip = new THREE.Vector3());
      localShip.copy(this.shipPos).applyMatrix4(invMat);
      const rShip = Math.hypot(localShip.x, localShip.z);
      const absY = Math.abs(localShip.y);
      if (rShip < 1450 && absY < 195) {
        homeportWallDist = Math.max(0, 1390 - rShip);
        homeportLabel = '28,000 × 2,800 km 巨环内壁';
      } else if (rShip < 1850 && absY < 420) {
        const dr = Math.max(0, rShip - 1400);
        const dy = Math.max(0, absY - 140);
        homeportWallDist = Math.hypot(dr, dy);
        homeportLabel = '28,000 × 2,800 km 巨环端面';
      }
    }
    return { bodies, homeportWallDist, homeportLabel };
  }

  advanceFlight(elapsed, input, { yaw, pitch, roll, forward, right, up, braking }) {
    // 若正在自动对齐飞近，动态同步目标天体最新公转坐标
    if (this.flightController.autopilot.active && this.flightController.autopilot.targetId) {
      const apItem = this.wonderMeshes.find((w) => w.spec.id === this.flightController.autopilot.targetId);
      if (apItem?.mesh) {
        const wp = new THREE.Vector3();
        apItem.mesh.getWorldPosition(wp);
        this.flightController.updateApproachTargetPosition({ x: wp.x, y: wp.y, z: wp.z });
      }
    }

    const env = this.#sampleFlightEnvironment();
    const state = {
      position: this.shipPos,
      velocity: this.flightVelocity,
      yaw: this.shipYaw,
      pitch: this.shipPitch,
      roll: this.shipManualRoll,
    };
    const res = this.flightController.step(elapsed, state, {
      yaw,
      pitch,
      roll,
      forward,
      right,
      up,
      braking,
      fine: Boolean(input.fine),
      shuttleMode: Boolean(this.carrierAtBerth),
    }, env);

    this.shipYaw = state.yaw;
    this.shipPitch = state.pitch;
    this.shipManualRoll = state.roll;
    this.shipRoll = res.visualRoll;
    this.impulseLevel = this.flightController.impulseLevel;
    this.keyboardYawRate = this.flightController.yawRate;
    this.keyboardPitchRate = this.flightController.pitchRate;
    this.keyboardRollRate = this.flightController.rollRate;
    this.flightEuler.set(this.shipPitch, this.shipYaw, this.shipRoll);
    this.flightAttitude.setFromEuler(this.flightEuler);
    this.shipForward.set(res.forward.x, res.forward.y, res.forward.z);
    this.previousFlightPos.set(res.prevPosition.x, res.prevPosition.y, res.prevPosition.z);
    this.flightRenderOffset.copy(this.previousFlightPos).sub(this.shipPos).multiplyScalar(res.alpha);
    this.lastFlightResult = res;

    if (res.autopilotArrived) {
      this.onStateChange?.(this.getStatus());
    }
  }

  update(input = {}) {
    if (this._webglContextLost) return;
    const rawDt = this.clock.getDelta();
    this.flightRenderOffset.set(0, 0, 0);
    if (this.warpState !== 'idle' || this.diveState?.active || this.undockState?.active || this.dockedAtPort) {
      this.flightRemainder = 0;
    }
    const dt = Math.min(0.05, rawDt);
    const warpDt = Math.min(0.25, rawDt);

    let undockCam = null;
    if (this.warpState === 'idle') {
      const axis = (positive, negative) => Number(Boolean(input[positive])) - Number(Boolean(input[negative]));
      const yaw = axis('yawLeft', 'yawRight');
      const pitch = axis('pitchUp', 'pitchDown');
      const roll = axis('rollRight', 'rollLeft');
      const forward = axis('forward', 'back');
      const right = axis('right', 'left');
      const up = axis('up', 'down');
      if (yaw || pitch || roll || forward || right || up || input.brake) this.beginManualFlight();
      if (this.diveState?.active || this.undockState?.active || this.dockedAtPort) this.clearSteeringRates();
      const backDown = Boolean(input.back);
      if (!backDown) this.brakeUntilBackRelease = false;
      if (backDown && !this.backWasHeld && this.impulseLevel > 0 && !input.forward) {
        this.brakeUntilBackRelease = true;
        this.setImpulse(0);
      }
      if (input.brake && this.impulseLevel > 0) this.setImpulse(0);
      this.backWasHeld = backDown;
      const braking = input.brake || this.brakeUntilBackRelease;
      const inOrbitalMode = this.orbitalController.state !== ORBITAL_STATES.FREE
        && !this.ringDive?.active
        && !this.wonderDive?.active
        && !this.diveState?.active
        && !this.undockState?.active
        && !this.dockedAtPort;

      if (braking && inOrbitalMode) {
        this.disengageOrbit();
      }

      if (this.currentSystemId === 'imperial-core' && this.undockState?.active && this.cameraMode === 'cruise') {
        this.flightVelocity.set(0, 0, 0);
        this.shipPitch = 0;
        undockCam = this.#applyUndockPose(dt, false);
      } else if (this.diveState?.active || this.dockedAtPort) {
        this.flightVelocity.set(0, 0, 0);
        this.flightSpeed = 0;
      } else if (this.orbitalController.state !== ORBITAL_STATES.FREE && !this.ringDive?.active && !this.wonderDive?.active) {
        // 同步动态公转星体坐标至轨道力学引擎
        for (const b of this.orbitalController.bodies) {
          if (b.mesh) {
            b.pos.x = b.mesh.position.x;
            b.pos.y = b.mesh.position.y;
            b.pos.z = b.mesh.position.z;
          }
        }
        const shipState = {
          position: this.shipPos,
          velocity: this.flightVelocity,
          yaw: this.shipYaw,
          pitch: this.shipPitch,
          roll: this.shipRoll,
        };
        const orbTel = this.orbitalController.step(dt, shipState, { forward, right, up, yaw, pitch, roll });
        this.shipYaw = shipState.yaw;
        this.shipPitch = shipState.pitch;
        this.shipRoll = shipState.roll;
        this.shipManualRoll = shipState.roll;
        this.flightSpeed = this.flightVelocity.length();
        this.flightEuler.set(this.shipPitch, this.shipYaw, this.shipRoll);
        this.flightAttitude.setFromEuler(this.flightEuler);
        this.shipForward.set(0, 0, -1).applyQuaternion(this.flightAttitude);
        this.lastOrbitalTelemetry = orbTel;
        this._orbitalThrustBoost = (orbTel.state === ORBITAL_STATES.ESCAPE_BURN || orbTel.state === ORBITAL_STATES.LAUNCH_ASCENT)
          ? 0.92
          : ((orbTel.state === ORBITAL_STATES.GRAVITY_SLINGSHOT || orbTel.state === ORBITAL_STATES.METRIC_SURF) ? 1.0 : 0.25);
        if (orbTel.arrivedEvent) {
          this.onOrbitalEvent?.({ type: 'arrived', event: orbTel.arrivedEvent, telemetry: orbTel });
          this.onStateChange?.(this.getStatus());
        }
      } else {
        this._orbitalThrustBoost = 0;
        this.advanceFlight(rawDt, input, { yaw, pitch, roll, forward, right, up, braking });
        this.flightSpeed = this.flightVelocity.length();
        this.lastOrbitalTelemetry = this.orbitalController.step(dt, {
          position: this.shipPos,
          velocity: this.flightVelocity,
          yaw: this.shipYaw,
          pitch: this.shipPitch,
          roll: this.shipRoll,
        }, {});
      }
    }

    if (this.plumeUniforms) {
      this.plumeUniforms.uTime.value += dt;
      const undockBoost = this.undockState?.active ? (this.undockState.t > 3.6 ? 0.92 : 0.52)
        : THREE.MathUtils.clamp(this.flightVelocity.dot(this.shipForward) / 34, 0, 1.0);
      const targetP = this.carrierAtBerth ? 0 : this.warpState === 'streaking' ? 1.35 : undockBoost;
      this.plumeUniforms.uPower.value = THREE.MathUtils.lerp(this.plumeUniforms.uPower.value, targetP, 1 - Math.exp(-dt * 6));
      const stretch = this.warpState === 'streaking' ? 2.25 : (this.undockState?.active && this.undockState.t > 3.6 ? 1.38 : (0.68 + this.impulseLevel * 0.38));
      for (const pm of this.plumeMeshes) {
        pm.scale.z = THREE.MathUtils.lerp(pm.scale.z, stretch, 1 - Math.exp(-dt * 7));
      }
    }

    if (this.exhaustMotes) this.exhaustMotes.visible = this.plumeUniforms.uPower.value > 0.05;
    if (this.exhaustMotes && this.exhaustMoteData.length > 0) {
      const posAttr = this.exhaustMotes.geometry.getAttribute('position');
      const lifeAttr = this.exhaustMotes.geometry.getAttribute('aLife');
      const spdMul = this.warpState === 'streaking' ? 2.8 : (0.70 + this.impulseLevel * 0.55);
      for (let i = 0; i < this.exhaustMoteData.length; i += 1) {
        const md = this.exhaustMoteData[i];
        md.phase = (md.phase + md.speed * spdMul * dt) % 1.0;
        posAttr.setXYZ(
          i,
          md.side + md.jitterX * (0.4 + md.phase * 1.4),
          (md.baseY ?? 0.12) + md.jitterY * (0.4 + md.phase * 1.4),
          (md.baseZ ?? 4.0) + md.phase * 4.5,
        );
        lifeAttr.setX(i, (1 - md.phase) * (this.cameraMode === 'scenic' ? 0 : 1));
      }
      posAttr.needsUpdate = true;
      lifeAttr.needsUpdate = true;
    }

    if (this.parallaxDust && this.parallaxDustBase) {
      const posAttr = this.parallaxDust.geometry.getAttribute('position');
      const cx = this.camera.position.x;
      const cy = this.camera.position.y;
      const cz = this.camera.position.z;
      const t = this.clock.elapsedTime;
      for (let i = 0; i < this.parallaxDustBase.length; i += 1) {
        const b = this.parallaxDustBase[i];
        const rx = cx + (((b.x - cx + t * b.drift) % 140 + 210) % 140 - 70);
        const ry = cy + (((b.y - cy) % 76 + 114) % 76 - 38);
        const rz = cz - 14 - (((cz - 14 - b.z) % 150 + 150) % 150);
        posAttr.setXYZ(i, rx, ry, rz);
      }
      posAttr.needsUpdate = true;
    }

    if (this.navStrobes.length > 0) {
      const nowT = this.clock.elapsedTime;
      for (const st of this.navStrobes) {
        if (st.steady) {
          st.mat.opacity = 0.62 + 0.14 * Math.sin(nowT * 1.8 + st.phase);
        } else {
          const pulse = Math.pow(Math.max(0, Math.sin(nowT * 2.8 + st.phase)), 12);
          st.mat.opacity = 0.18 + pulse * 0.72;
        }
      }
    }

    this.shipGroup.visible = (
      this.cameraMode !== 'galaxy'
      && (this.cameraMode !== 'system' || Boolean(this.diveState?.active))
    ) || this.warpState !== 'idle';
    const overviewBlend = this.lastOrbitalTelemetry?.overviewFactor ?? 0;
    const cruiseBaseFov = this.currentSystemId === 'carina-pillars'
      ? 38
      : THREE.MathUtils.lerp(this.baseFov, 60.5, overviewBlend);
    const cruiseFov = THREE.MathUtils.lerp(cruiseBaseFov, 68, this.ringEntryBlend || 0);
    const modeFov = this.cameraMode === 'bridge'
      ? 68
      : (this.cameraMode === 'flyby'
        ? 36
        : (this.cameraMode === 'scenic' ? 38 : (this.cameraMode === 'system' ? 46 : (this.cameraMode === 'galaxy' ? 45 : cruiseFov))));
    const targetFov = this.telescopeTarget ? 15 : (this.focusMode ? 34 : modeFov);

    if (this.warpState === 'charging') {
      this.warpTimer += warpDt;
      const chargeP = Math.min(1, this.warpTimer / 0.65);
      for (const m of this.warpGlowMats) m.emissiveIntensity = 1.45 + chargeP * 2.2;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 37, 1 - Math.exp(-dt * 6));
      this.shipGroup.position.set(this.shipPos.x + (Math.random() - 0.5) * 0.03, this.shipPos.y + (Math.random() - 0.5) * 0.03, this.shipPos.z);

      this.warpRift.visible = true;
      this.warpRift.position.set(this.shipPos.x - Math.sin(this.shipYaw) * 18, this.shipPos.y + 0.4, this.shipPos.z - Math.cos(this.shipYaw) * 18);
      this.warpRift.lookAt(this.camera.position);
      this.warpRiftUniforms.uTime.value += dt;
      this.warpRiftUniforms.uCharge.value = chargeP;

      this.warpBowShock.visible = chargeP > 0.28;
      this.warpBowUniforms.uTime.value += dt;
      this.warpBowUniforms.uOpacity.value = Math.max(0, (chargeP - 0.28) * 0.72);
      this.warpRimLight.intensity = chargeP * 2.1;

      this.warpBolts.visible = chargeP > 0.55;
      this.warpBoltUniforms.uOpacity.value = Math.max(0, (chargeP - 0.55) * 0.65);
      this.warpBolts.position.copy(this.shipPos);
      this.warpBolts.rotation.y = this.shipYaw;

      // 充能阶段开始浮现外界宏观宇宙景深层，随着提速平稳向前流动
      this.warpCosmos?.update(warpDt, this.shipPos, this.shipYaw, 0.14 + chargeP * 0.86, chargeP * 0.90, this.camera);

      if (this.warpTimer >= 0.65) {
        this.warpRift.visible = false;
        this.warpState = 'streaking';
        this.warpTimer = 0;
        this.onStateChange?.(this.getStatus());
      }
    } else if (this.warpState === 'streaking') {
      this.warpTimer += warpDt;
      const streakDur = 2.35;
      const sp = Math.min(1, this.warpTimer / streakDur);
      const envOp = Math.sin(sp * Math.PI);
      const peakBoost = Math.pow(envOp, 0.65);
      this.warpRift.visible = false;
      this.systemGroup.visible = false;
      for (const m of this.warpGlowMats) m.emissiveIntensity = 2.4 + peakBoost * 2.0;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 54, 1 - Math.exp(-dt * 8));
      const shakeX = (Math.random() - 0.5) * 0.032 * peakBoost;
      const shakeY = (Math.random() - 0.5) * 0.024 * peakBoost;
      this.shipGroup.position.set(this.shipPos.x + shakeX, this.shipPos.y + shakeY, this.shipPos.z);

      this.warpBowShock.visible = true;
      this.warpBowUniforms.uTime.value += dt;
      this.warpBowUniforms.uOpacity.value = 0.44 * peakBoost;
      this.warpRimLight.intensity = 2.6 * peakBoost;

      // 保留克制透明的边缘相对论折射膜（不再用灰白隧道遮死外界宇宙！）
      this.hyperspaceTunnel.visible = true;
      this.hyperspaceUniforms.uTime.value += dt * 1.15;
      this.hyperspaceUniforms.uOpacity.value = 0.04 + 0.15 * peakBoost;
      this.hyperspaceTunnel.position.set(
        this.shipPos.x - Math.sin(this.shipYaw) * 85,
        this.shipPos.y,
        this.shipPos.z - Math.cos(this.shipYaw) * 85,
      );
      this.hyperspaceTunnel.rotation.set(Math.PI / 2, 0, -this.shipYaw);

      this.warpHorizonCore.visible = true;
      this.warpHorizonCore.position.set(
        this.shipPos.x - Math.sin(this.shipYaw) * 145,
        this.shipPos.y + 0.6,
        this.shipPos.z - Math.cos(this.shipYaw) * 145,
      );
      this.warpHorizonCore.lookAt(this.camera.position);
      this.warpHorizonUniforms.uTime.value += dt;
      this.warpHorizonUniforms.uOpacity.value = 0.14 + 0.28 * peakBoost;

      // 主角视觉：大尺度外界宇宙（河外旋涡星系、丝状星云、恒星系、深空多普勒星幕）如高铁窗外高速平稳掠过！
      this.warpCosmos?.update(
        warpDt,
        this.shipPos,
        this.shipYaw,
        0.92 + 0.18 * peakBoost,
        0.42 + 0.58 * Math.pow(envOp, 0.32),
        this.camera,
      );

      this.warpBolts.visible = true;
      this.warpBoltUniforms.uOpacity.value = 0.22 + 0.30 * peakBoost;
      this.warpBolts.position.copy(this.shipPos);
      this.warpBolts.rotation.y = this.shipYaw;
      if (!this._boltDummy) this._boltDummy = new THREE.Object3D();
      for (let i = 0; i < this.warpBoltData.length; i += 1) {
        const b = this.warpBoltData[i];
        b.z += b.speed * dt;
        if (b.z > 60) b.z -= 210;
        this._boltDummy.position.set(b.x, b.y, b.z);
        this._boltDummy.scale.set(1, 1, b.lenScale);
        this._boltDummy.updateMatrix();
        this.warpBolts.setMatrixAt(i, this._boltDummy.matrix);
      }
      this.warpBolts.instanceMatrix.needsUpdate = true;

      if (this.warpTimer >= streakDur) {
        this.warpBolts.visible = false;
        this.warpBoltUniforms.uOpacity.value = 0;
        this.hyperspaceTunnel.visible = false;
        this.hyperspaceUniforms.uOpacity.value = 0;
        this.warpHorizonCore.visible = false;
        this.warpBowShock.visible = false;
        this.warpRimLight.intensity = 0;
        this.systemGroup.visible = true;
        if (this.warpTargetId === 'homeport-interior') {
          if (this.currentSystemId !== 'imperial-core') this.loadSystem('imperial-core');
          this.#placeShipAtRingInteriorWarp({ instantCam: true });
        } else {
          this.loadSystem(this.warpTargetId);
        }
        this.warpState = 'exit';
        this.warpTimer = 0;
        this.camera.fov = this.warpTargetId === 'carina-pillars' ? 44 : (this.warpTargetId === 'homeport-interior' ? 62 : 50);
        this.onStateChange?.(this.getStatus());
      }
    } else if (this.warpState === 'exit') {
      this.warpTimer += warpDt;
      const ep = Math.min(1, this.warpTimer / 1.15);
      const slide = Math.pow(1 - ep, 2.8) * 9.0;
      this.shipGroup.position.set(
        this.shipPos.x + Math.sin(this.shipYaw) * slide,
        this.shipPos.y,
        this.shipPos.z + Math.cos(this.shipYaw) * slide,
      );
      for (const m of this.warpGlowMats) m.emissiveIntensity = 1.45 + (1 - ep) * 1.6;
      this.warpRimLight.intensity = (1 - ep) * 1.4;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-dt * 8));

      // 减速退出阶段：窗外大尺度深空星幕平滑降速淡出，自然过渡到目标星系实景
      this.warpCosmos?.update(
        warpDt,
        this.shipPos,
        this.shipYaw,
        Math.max(0.06, (1 - ep) * 0.88),
        (1 - ep) * 0.65,
        this.camera,
      );

      // 银灰折射退出波纹：放在相机前方景深中段，中心先清出并率先揭示巨星受光边缘与前环
      this.warpExitRing.visible = true;
      const camFwd = new THREE.Vector3();
      this.camera.getWorldDirection(camFwd);
      this.warpExitRing.position.copy(this.camera.position).addScaledVector(camFwd, 34);
      this.warpExitRing.lookAt(this.camera.position);
      this.warpExitUniforms.uProgress.value = ep;
      this.warpExitUniforms.uTime.value += dt;

      if (ep >= 1) {
        this.warpExitRing.visible = false;
        this.warpCosmos?.hide();
        this.warpRimLight.intensity = 0;
        const wasHomeportInterior = this.warpTargetId === 'homeport-interior';
        this.warpState = 'idle';
        for (const m of this.warpGlowMats) m.emissiveIntensity = 0.72;
        this.shipGroup.position.copy(this.shipPos);
        if (wasHomeportInterior) {
          this.setCameraMode('cruise');
          this.ringEntryBlend = 1.0;
        } else {
          // 跃迁抵达新星系后自动平滑拉开到该星系专属全景构图 + 开场缓推镜头
          this.setCameraMode('system', { smoothFromCurrent: true, withIntro: true });
        }
      }
    } else {
      this.systemGroup.visible = this.cameraMode !== 'galaxy';
      this.warpRift.visible = false;
      this.warpExitRing.visible = false;
      this.warpBolts.visible = false;
      this.hyperspaceTunnel.visible = false;
      this.warpHorizonCore.visible = false;
      this.warpBowShock.visible = false;
      this.warpCosmos?.hide();
      this.warpRimLight.intensity = 0;
      for (const m of this.warpGlowMats) m.emissiveIntensity = 0.72;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-dt * 6));
      this.shipGroup.position.copy(this.shipPos).add(this.flightRenderOffset);
    }

    this.camera.updateProjectionMatrix();
    this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');

    if (this.shieldUniforms) {
      this.shieldUniforms.uTime.value += dt;
      if (this.shieldPulseTimer > 0) {
        this.shieldPulseTimer = Math.max(0, this.shieldPulseTimer - dt);
        this.shieldUniforms.uPulse.value = this.shieldPulseTimer / 0.85;
      } else {
        this.shieldUniforms.uPulse.value = 0;
      }
      this.shieldUniforms.uAmbientRim.value = THREE.MathUtils.lerp(this.shieldUniforms.uAmbientRim.value, this.shieldActive ? 1.0 : 0.0, 1 - Math.exp(-dt * 8));
      this.shieldMesh.visible = this.shieldUniforms.uAmbientRim.value > 0.01 || this.shieldUniforms.uPulse.value > 0.01;
    }

    this.#updateWeaponEffects(dt);
    if (this.carrierModel) {
      this.carrierModel.visible = this.cameraMode !== 'bridge' && !this.carrierAtBerth;
    }
    if (this.interiorBridge) {
      const bridgeActive = this.cameraMode === 'bridge' && !this.carrierAtBerth;
      this.interiorBridge.setVisible(bridgeActive);
      if (bridgeActive) {
        const tel = this.flightController?.getTelemetry();
        const altKm = this.ringDive?.active
          ? Math.max(0, Math.round((1390 - (this.ringDive.r ?? 1390)) * 10))
          : (tel?.nearestClearance != null ? Math.round(tel.nearestClearance * 10) : null);
        this.interiorBridge.update(dt, {
          time: this.clock.elapsedTime || 0,
          speed: this.flightSpeed,
          maxSpeed: this.lastFlightResult?.maxSpeed ?? 34,
          adaptiveScale: tel?.adaptiveScale ?? 1.0,
          impulseLevel: this.impulseLevel,
          yawRate: this.keyboardYawRate || 0,
          pitchRate: this.keyboardPitchRate || 0,
          roll: this.shipRoll || 0,
          pitch: this.shipPitch || 0,
          lookYaw: this.bridgeYawOffset || 0,
          lookPitch: this.bridgePitchOffset || 0,
          weaponMode: this.weaponMode,
          altitudeKm: altKm,
          targetLocked: Boolean(this.lockedWonderId || this.flightController?.autopilot?.active),
          ringDiveActive: Boolean(this.ringDive?.active),
          ringDiveBoost: this._ringDiveThrustBoost ?? 0,
          orbitalState: this.orbitalController?.state ?? ORBITAL_STATES.FREE,
          timeDilation: this.lastOrbitalTelemetry?.timeDilation ?? 1.0,
          burnProgress: this.lastOrbitalTelemetry?.burnProgress ?? 0,
          overviewFactor: this.lastOrbitalTelemetry?.overviewFactor ?? 0,
        });
      }
    }

    if (this.phaserBeam) {
      if (this.phaserTimer > 0) {
        this.phaserTimer = Math.max(0, this.phaserTimer - dt);
        this.phaserBeam.material.opacity = (this.phaserTimer / 0.38) * 0.92;
      } else {
        this.phaserBeam.visible = false;
        this.phaserBeam.material.opacity = 0;
      }
    }

    if (this.scanTimer > 0) {
      this.scanTimer += dt;
      const p = this.scanTimer / 1.1;
      if (p >= 1) {
        this.scanTimer = 0;
        this.scanRing.visible = false;
        this.scanRing.material.opacity = 0;
      } else {
        this.scanRing.scale.setScalar(1 + p * 56);
        this.scanRing.material.opacity = (1 - p) * 0.85;
      }
    }

    // 驱动三叶准晶星舰：外围三条互锁珍珠白环带优雅动态旋转，中间黄金准晶星核保持静止不动！
    if (this.carrierModel?.visible) {
      const diveThrust = this.ringDive?.active ? (this._ringDiveThrustBoost ?? 0.65) : 0;
      const thrustNorm = Math.min(1.0, Math.max(diveThrust, this._orbitalThrustBoost || 0, (Math.abs(this.flightSpeed) / 14.0) + (this.impulseLevel || 0) * 0.15));
      const tNow = this.clock.elapsedTime || 0;
      if (this.starshipRingPivot) {
        const ringSpin = 0.68 + thrustNorm * 1.85;
        this.starshipRingPivot.rotation.y += dt * ringSpin;
        // Dynamic 3D gyroscopic precession wave (zero clipping, center quasicrystal core stays poised)
        this.starshipRingPivot.rotation.x = Math.sin(tNow * 1.15) * 0.14;
        this.starshipRingPivot.rotation.z = Math.cos(tNow * 1.15) * 0.14;
      }
      if (this.quasicrystalCoreParts?.gimbalA) {
        this.quasicrystalCoreParts.gimbalA.rotation.x += dt * (1.05 + thrustNorm * 2.1);
        this.quasicrystalCoreParts.gimbalA.rotation.z -= dt * (0.72 + thrustNorm * 1.4);
      }
      if (this.quasicrystalCoreParts?.gimbalB) {
        this.quasicrystalCoreParts.gimbalB.rotation.y -= dt * (0.95 + thrustNorm * 1.85);
        this.quasicrystalCoreParts.gimbalB.rotation.x += dt * (0.62 + thrustNorm * 1.25);
      }
      if (this.quasicrystalCoreParts?.singularity) {
        const sPulse = 1.0 + 0.16 * Math.sin(tNow * (3.5 + thrustNorm * 4.5));
        this.quasicrystalCoreParts.singularity.scale.setScalar(sPulse);
      }
      if (this.starshipRibbonMats) {
        for (const m of this.starshipRibbonMats) {
          m.emissiveIntensity = 1.12 + thrustNorm * 0.65 + 0.10 * Math.sin(tNow * 2.4);
        }
      }
      if (this.starshipCoreGlowMats) {
        for (const m of this.starshipCoreGlowMats) {
          m.emissiveIntensity = 1.85 + thrustNorm * 0.95;
        }
      }
      if (this.starshipVertexFlares) {
        for (const vf of this.starshipVertexFlares) {
          const twinkle = 0.55 + 0.45 * Math.sin(tNow * 2.6 + vf.phase);
          vf.sprite.material.opacity = 0.42 + twinkle * 0.46;
          const sc = 0.24 + twinkle * 0.10;
          vf.sprite.scale.set(sc, sc, 1);
        }
      }
      if (this.starshipDustWake && this.starshipDustWakeData) {
        const posAttr = this.starshipDustWake.geometry.attributes.position;
        const speedMul = 0.55 + thrustNorm * 2.2;
        for (let wi = 0; wi < this.starshipDustWakeData.length; wi += 1) {
          const wd = this.starshipDustWakeData[wi];
          wd.phase = (wd.phase + dt * speedMul * 0.65) % 1.0;
          const fadeR = wd.rad * (1.0 - wd.phase * 0.55);
          const a = wd.ang + wd.phase * 1.8;
          posAttr.setXYZ(wi, Math.cos(a) * fadeR, Math.sin(a) * fadeR, 0.9 + wd.phase * (1.6 + thrustNorm * 2.8));
        }
        posAttr.needsUpdate = true;
        // 静止与极低速时完全隐去尾迹，还原纯净对称三叶神圣几何轮廓
        this.starshipDustWake.material.opacity = thrustNorm < 0.08 ? 0 : Math.min(0.68, (thrustNorm - 0.08) * 0.85);
      }
    }

    // 更新母港双圆形切面防护罩与全腔体空气散射状态 + 计算「靠近母港入环震撼视角」权重
    let ringEntryAimWorld = null;
    let ringEntryUpWorld = null;
    if (this.currentSystemId === 'imperial-core' && this.homeportRingRoot && this.systemGroup.visible) {
      this.homeportRingRoot.updateMatrixWorld(true);
      const invMat = this._tmpRingInvMat || (this._tmpRingInvMat = new THREE.Matrix4());
      invMat.copy(this.homeportRingRoot.matrixWorld).invert();
      const shipInRing = (this._tmpShipInRing || (this._tmpShipInRing = new THREE.Vector3())).copy(this.shipPos).applyMatrix4(invMat);
      const rShip = Math.hypot(shipInRing.x, shipInRing.z);
      const absY = Math.abs(shipInRing.y);
      this.#updateRingSurfaceLod(this.clock.elapsedTime || 0);
      if (this.resonanceController) {
        this.resonanceController.update(dt);
        if (this.warpState === 'idle') {
          this.resonanceController.checkProximity(shipInRing);
        }
      }

      // 检测飞船穿越 y = +/-140 圆形切面防护罩，触发能量涟漪闪光
      if (this._prevShipRingY !== null && rShip < 1390) {
        const crossedPos = (this._prevShipRingY - 140) * (shipInRing.y - 140) <= 0 && Math.abs(this._prevShipRingY - shipInRing.y) < 180;
        const crossedNeg = (this._prevShipRingY + 140) * (shipInRing.y + 140) <= 0 && Math.abs(this._prevShipRingY - shipInRing.y) < 180;
        if (crossedPos || crossedNeg) {
          this.ringEntryCrossFlash = 1.0;
          this.onPortalCross?.();
        }
      }
      this._prevShipRingY = shipInRing.y;
      this.ringEntryCrossFlash = Math.max(0, this.ringEntryCrossFlash - dt * 1.1);

      const inAirNow = rShip < 1390 && absY <= 140.0;
      if (inAirNow !== this.ringEntryInAir) {
        this.ringEntryInAir = inAirNow;
        this.onStateChange?.(this.getStatus());
      }

      if (this.ringShieldUniforms) {
        this.ringShieldUniforms.uTime.value += dt;
        this.ringShieldUniforms.uShipLocalPos.value.copy(shipInRing);
        this.ringShieldUniforms.uCrossFlash.value = this.ringEntryCrossFlash;
      }
      if (this.ringAirUniforms) {
        this.ringAirUniforms.uTime.value += dt;
        const targetAirBoost = inAirNow ? 1.0 : 0.0;
        this.ringAirUniforms.uInAirBoost.value = THREE.MathUtils.lerp(this.ringAirUniforms.uInAirBoost.value, targetAirBoost, 1 - Math.exp(-dt * 3.0));
      }

      if (this.ringEntryManualHold > 0) this.ringEntryManualHold = Math.max(0, this.ringEntryManualHold - dt);
      const allowEntryCam = this.ringEntryAssist
        && this.ringEntryManualHold <= 0
        && this.cameraMode === 'cruise'
        && !this.colonyView
        && !this.diveState?.active
        && !this.dockedAtPort
        && !this.undockState?.active
        && this.warpState === 'idle';
      let targetEntryBlend = 0;
      if (allowEntryCam && rShip < 2050 && absY < 760) {
        const axialFactor = THREE.MathUtils.smoothstep(760, 155, absY);
        const radialFactor = THREE.MathUtils.smoothstep(2050, 1480, rShip);
        targetEntryBlend = Math.min(1, axialFactor * radialFactor);
        // 环外逼近时聚焦 225.9 km 主地标；进入环内后沿圆周切线抬高视点，仰望拔地而起的 28,000 km 巨环天桥与对岸弧墙！
        const landmarkLocal = new THREE.Vector3(1388.0, -12.41, 0.0);
        let inwardLookLocal = landmarkLocal;
        if (inAirNow) {
          const theta = Math.atan2(shipInRing.z, shipInRing.x);
          const lookTheta = theta + 0.16;
          inwardLookLocal = new THREE.Vector3(
            Math.cos(lookTheta) * 1368.0,
            -8.0,
            Math.sin(lookTheta) * 1368.0,
          );
        }
        ringEntryAimWorld = inwardLookLocal.applyMatrix4(this.homeportRingRoot.matrixWorld);
        ringEntryUpWorld = new THREE.Vector3(0, 1, 0).transformDirection(this.homeportRingRoot.matrixWorld).normalize();
      }
      this.ringEntryBlend = THREE.MathUtils.lerp(this.ringEntryBlend, targetEntryBlend, 1 - Math.exp(-dt * 2.4));
    } else {
      this.ringEntryBlend = THREE.MathUtils.lerp(this.ringEntryBlend, 0, 1 - Math.exp(-dt * 3.5));
      this._prevShipRingY = null;
    }

    for (const item of this.animatedObjects) {
      if (item.rotY) item.obj.rotation.y += item.rotY * dt;
      if (item.rotZ) item.obj.rotation.z += item.rotZ * dt;
      if (item.billboard) item.obj.quaternion.copy(this.camera.quaternion);
      if (item.uniformTime) item.uniformTime.value += dt;
      if (item.update) item.update(dt);
    }

    // 帝国核心太空电梯 6 台高速穿梭轿厢往返升降
    if (this.systemGroup.visible && this.elevatorCars.length > 0) {
      for (const ec of this.elevatorCars) {
        ec.phase = (ec.phase + ec.speed * dt + 1.0) % 1.0;
        ec.mesh.position.lerpVectors(ec.start, ec.end, ec.phase);
      }
    }

    // 真实开普勒椭圆公转（行星绕恒星 + 伴生卫星绕母行星 + 动态昼夜光照 + 旗舰同步伴飞）
    if (this.systemGroup.visible && this.orbitBodies.length > 0 && this.timeScale > 0) {
      const orbitDt = dt * this.timeScale;
      const lockedDelta = new THREE.Vector3();
      const solveKepler = (ob) => {
        let E = ob.M + ob.e * Math.sin(ob.M);
        E -= (E - ob.e * Math.sin(E) - ob.M) / (1 - ob.e * Math.cos(E));
        E -= (E - ob.e * Math.sin(E) - ob.M) / (1 - ob.e * Math.cos(E));
        const xOrb = ob.a * (Math.cos(E) - ob.e);
        const zOrb = ob.a * Math.sqrt(Math.max(0.05, 1 - ob.e * ob.e)) * Math.sin(E);
        const ci = Math.cos(ob.inc);
        const si = Math.sin(ob.inc);
        const cn = Math.cos(ob.node);
        const sn = Math.sin(ob.node);
        const base = ob.parentItem ? ob.parentItem.mesh.position : ob.center;
        return new THREE.Vector3(
          base.x + xOrb * cn - zOrb * ci * sn,
          base.y + zOrb * si,
          base.z + xOrb * sn + zOrb * ci * cn,
        );
      };
      // 第一遍更新绕恒星公转的主行星/巨构，第二遍更新绕母行星公转的伴生卫星
      for (let pass = 0; pass < 2; pass += 1) {
        for (const ob of this.orbitBodies) {
          const isMoon = Boolean(ob.parentItem);
          if ((pass === 0 && isMoon) || (pass === 1 && !isMoon)) continue;
          if (ob.holdStart && this.cameraMode !== 'system' && this.timeScale <= 1) continue;
          const prevPos = ob.item.mesh.position.clone();
          ob.M = (ob.M + ob.omega * orbitDt) % (Math.PI * 2);
          const nextPos = solveKepler(ob);
          ob.item.mesh.position.copy(nextPos);
          if (ob.orbitLine && ob.parentItem) {
            ob.orbitLine.position.copy(ob.parentItem.mesh.position);
          }
          // 实时更新行星太阳光方向向量，公转时自然呈现真实昼夜晨昏线流转
          if (ob.item.mesh.userData?.sunDir && !ob.item.mesh.userData.fixedSun) {
            ob.item.mesh.userData.sunDir.copy(ob.center).sub(nextPos).normalize();
          }
          if (this.lockedWonderId === ob.item.spec.id && this.warpState === 'idle' && !this.diveState?.active) {
            lockedDelta.copy(nextPos).sub(prevPos);
          }
        }
      }
      if (lockedDelta.lengthSq() > 0 && this.cameraMode !== 'system' && this.cameraMode !== 'galaxy') {
        this.shipPos.add(lockedDelta);
        this.shipGroup.position.copy(this.shipPos);
        this.camera.position.add(lockedDelta);
        this._camLookTarget.add(lockedDelta);
      }
    }

    // 动态天文现象：深空流星雨 / 掠星火球尾迹
    if (this.systemGroup.visible && this.meteorTracks.length > 0) {
      const mScale = Math.max(0.4, Math.min(4.0, this.timeScale || 1));
      for (const mt of this.meteorTracks) {
        mt.phase = (mt.phase + mt.speed * dt * mScale) % 1.0;
        const active = mt.phase < 0.24 ? (mt.phase / 0.24) : -1;
        if (active >= 0) {
          mt.mesh.visible = true;
          mt.mesh.position.copy(mt.origin).addScaledVector(mt.dir, active * mt.travel);
          mt.mat.opacity = Math.sin(active * Math.PI) * 0.72;
        } else {
          mt.mesh.visible = false;
        }
      }
    }

    for (const sh of this.shuttleTracks) {
      sh.phase = (((sh.phase + sh.speed * dt) % 1.0) + 1.0) % 1.0;
      const t = sh.phase;
      if (sh.citadelWard) {
        sh.mesh.position.set(
          sh.originX + sh.dirX * t + sh.tanX * sh.laneOffset,
          sh.originY + sh.dirY * t + 1.6,
          sh.originZ + sh.dirZ * t + sh.tanZ * sh.laneOffset,
        );
        sh.mesh.lookAt(
          sh.originX + sh.dirX * (t + (sh.speed > 0 ? 0.08 : -0.08)) + sh.tanX * sh.laneOffset,
          sh.originY + sh.dirY * (t + (sh.speed > 0 ? 0.08 : -0.08)) + 1.6,
          sh.originZ + sh.dirZ * (t + (sh.speed > 0 ? 0.08 : -0.08)) + sh.tanZ * sh.laneOffset,
        );
      } else {
        sh.mesh.position.set(14 + t * 44, -1.5 - t * 3.5 + sh.laneOffset * 0.25, 14 + t * 32 + sh.laneOffset);
      }
    }

    if (this.currentSystemId === 'imperial-core' && this.systemGroup.visible) {
      this.#updateColonyTraffic(dt);
    }

    for (const dItem of this.distanceUniforms) {
      dItem.uniform.value = Math.max(1, this.camera.position.distanceTo(dItem.pos) - (dItem.radius || 0));
    }

    // Phase D：每帧驱动活体动态大气（云层、地平线散射晕、磁极极光、地表云影）与时空凹陷网格
    const elapsedNow = this.clock.elapsedTime || 0;
    if (this.systemGroup.visible && this.planetAtmoUpdaters?.length > 0) {
      const tmpSunDir = this._tmpAtmoSun || (this._tmpAtmoSun = new THREE.Vector3());
      for (let i = 0; i < this.planetAtmoUpdaters.length; i += 1) {
        const pa = this.planetAtmoUpdaters[i];
        tmpSunDir.copy(pa.starPos).sub(pa.group.position).normalize();
        for (let u = 0; u < pa.updaters.length; u += 1) {
          pa.updaters[u](elapsedNow, tmpSunDir);
        }
      }
    }
    if (this.spacetimeGrid) {
      this.spacetimeGrid.group.visible = this.systemGroup.visible && this.cameraMode !== 'galaxy';
      if (this.spacetimeGrid.group.visible) {
        this.spacetimeGrid.update(elapsedNow, this.shipPos, this.lastOrbitalTelemetry);
      }
    }

    if (this.galaxyGroup.visible && this.galaxySpinGroup) {
      this.galaxySpinGroup.rotation.y += dt * 0.016;
    }

    let desiredCamPos;
    let desiredLook;
    let snapDive = false;
    let ringDiveUp = null;
    if (this.telescopeTarget && this.warpState === 'idle') {
      // 深空望远镜凝视观测：保持当前相机位置，平滑转向选中的河外深空天体并拉近焦距
      desiredCamPos = this.camera.position.clone();
      desiredLook = this.camera.position.clone().addScaledVector(this.telescopeTarget.dir, 1200);
    } else if (this.ringDive?.active && this.homeportRingRoot && this.warpState === 'idle') {
      if (!this.ringDive.paused) {
        this.ringDive.u = Math.min(1.0, this.ringDive.u + Math.min(0.12, rawDt) / this.ringDive.dur);
      }
      const pose = this.#evalRingDive(this.ringDive.mode || 'high-to-low', this.ringDive.u);
      this.ringDive.r = pose.r;
      this._ringDiveThrustBoost = pose.thrustBoost;
      this.#applyRingDivePose(pose);
      if (this.cameraMode === 'bridge') {
        // 支持在内部准晶星核全景控制视角下直接亲历电影俯冲！
        this.shipGroup.updateMatrixWorld(true);
        const eyeLocal = (this.interiorBridge?.eyeLocal ?? new THREE.Vector3(0, 0.06, 0)).clone();
        const lookYaw = this.bridgeYawOffset;
        const lookPitch = this.bridgePitchOffset;
        const lookLocal = new THREE.Vector3(
          eyeLocal.x - Math.sin(lookYaw) * Math.cos(lookPitch) * 60,
          eyeLocal.y + Math.sin(lookPitch) * 60,
          eyeLocal.z - Math.cos(lookYaw) * Math.cos(lookPitch) * 60,
        );
        desiredCamPos = eyeLocal.applyMatrix4(this.shipGroup.matrixWorld);
        desiredLook = lookLocal.applyMatrix4(this.shipGroup.matrixWorld);
        ringDiveUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.shipGroup.quaternion).normalize();
        snapDive = true;
      } else {
        desiredCamPos = pose.camWorld;
        desiredLook = pose.lookWorld;
        ringDiveUp = pose.camUpWorld;
        snapDive = Boolean(this.ringDive.paused);
      }
      if (!this.ringDive.paused && this.ringDive.u >= 1.0) {
        // 无感接管退出：保留飞船当前世界位置与切向巡航速度，绝不硬重置相机角度或 camera.up，启动 2.2s 平滑过渡！
        this.ringDive.active = false;
        this.shipRoll = 0;
        this.shipManualRoll = 0;
        const cruiseSpd = this.impulseSpeeds?.[2] ?? 18;
        this.impulseLevel = 2;
        this.flightController?.setImpulseLevel(2);
        this.flightSpeed = cruiseSpd;
        this.flightVelocity.copy(pose.fwdWorld).multiplyScalar(cruiseSpd);
        this.#beginDiveExitTransition(2.2);
        this.onStateChange?.(this.getStatus());
      }
    } else if (this.wonderDive?.active && this.warpState === 'idle') {
      if (!this.wonderDive.paused) {
        this.wonderDive.u = Math.min(1.0, this.wonderDive.u + Math.min(0.12, rawDt) / (this.wonderDive.dur || 17.0));
      }
      const diveCtx = this.#getWonderDiveContext();
      let pose = null;
      if (this.wonderDive.bodyId) {
        const bodySpec = diveCtx.wonders.find((w) => w.id === this.wonderDive.bodyId);
        if (bodySpec) pose = sampleBodyShowcase(bodySpec, this.wonderDive.u, diveCtx);
      } else {
        pose = sampleWonderDive(this.currentSystemId, this.wonderDive.mode, this.wonderDive.u, diveCtx);
      }
      if (pose) {
        this._ringDiveThrustBoost = pose.thrustBoost ?? 0.65;
        this.#applyWonderDivePose(pose);
        if (this.cameraMode === 'bridge') {
          this.shipGroup.updateMatrixWorld(true);
          const eyeLocal = (this.interiorBridge?.eyeLocal ?? new THREE.Vector3(0, 0.06, 0)).clone();
          const lookYaw = this.bridgeYawOffset;
          const lookPitch = this.bridgePitchOffset;
          const lookLocal = new THREE.Vector3(
            eyeLocal.x - Math.sin(lookYaw) * Math.cos(lookPitch) * 60,
            eyeLocal.y + Math.sin(lookPitch) * 60,
            eyeLocal.z - Math.cos(lookYaw) * Math.cos(lookPitch) * 60,
          );
          desiredCamPos = eyeLocal.applyMatrix4(this.shipGroup.matrixWorld);
          desiredLook = lookLocal.applyMatrix4(this.shipGroup.matrixWorld);
          ringDiveUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.shipGroup.quaternion).normalize();
          snapDive = true;
        } else {
          desiredCamPos = pose.camWorld;
          desiredLook = pose.lookWorld;
          ringDiveUp = pose.camUpWorld;
          snapDive = Boolean(this.wonderDive.paused);
        }
        if (!this.wonderDive.paused && this.wonderDive.u >= 1.0) {
          this.wonderDive.active = false;
          this.wonderDive.bodyId = null;
          this.shipRoll = 0;
          this.shipManualRoll = 0;
          const cruiseSpd = this.impulseSpeeds?.[2] ?? 18;
          this.impulseLevel = 2;
          this.flightController?.setImpulseLevel(2);
          this.flightSpeed = cruiseSpd;
          this.flightVelocity.copy(pose.fwdWorld).multiplyScalar(cruiseSpd);
          this.#beginDiveExitTransition(2.2);
          this.onStateChange?.(this.getStatus());
        }
      } else {
        this.wonderDive.active = false;
        this.wonderDive.bodyId = null;
      }
    } else if (this.diveState?.active && this.warpState === 'idle') {
      // 点击星系标牌后的「星舰+镜头同步俯冲飞近」平滑过场，结束后无缝落入轮换后的星舰近景机位
      const dv = this.diveState;
      dv.t = Math.min(dv.dur, dv.t + Math.min(0.18, rawDt));
      const u = dv.t / dv.dur;
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      this.shipPos.lerpVectors(dv.startShipPos, dv.endShipPos, ease);
      this.shipGroup.position.copy(this.shipPos);
      this.shipYaw = dv.endShipYaw;
      this.shipPitch = dv.endShipPitch ?? 0;
      this.shipRoll = dv.sideSign * Math.sin(u * Math.PI) * 0.28;
      this.shipGroup.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll, 'YXZ');
      desiredCamPos = new THREE.Vector3().lerpVectors(dv.startCamPos, dv.endCamPos, ease);
      desiredLook = new THREE.Vector3().lerpVectors(dv.startLook, dv.endLook, ease);
      snapDive = true;
      if (dv.t >= dv.dur) {
        const finishedRig = dv.rig;
        this.diveState = null;
        this.shipRoll = 0;
        this.setCameraMode('cruise', { rig: finishedRig });
        this.colonyView = dv.colonyView ?? null;
      }
    } else if (this.cameraMode === 'scenic' && this.warpState === 'idle') {
      // 可交互纯享摄影赏析模式：支持滚轮调距 (2.8..18.0) 与拖拽微调，松手后在玩家角度基础上极轻柔慢速自转
      this.scenicAutoPhase += dt * 0.08;
      const orbitA = this.shipYaw + this.scenicYaw + this.scenicAutoPhase;
      const dist = THREE.MathUtils.clamp(this.scenicDist || 4.6, 2.8, 18.0);
      const cp = Math.cos(this.scenicPitch);
      desiredCamPos = new THREE.Vector3(
        this.shipPos.x + Math.sin(orbitA) * cp * dist,
        this.shipPos.y + Math.sin(this.scenicPitch) * dist,
        this.shipPos.z + Math.cos(orbitA) * cp * dist,
      );
      desiredLook = new THREE.Vector3(
        this.shipPos.x - Math.sin(orbitA) * 0.22,
        this.shipPos.y + 0.12,
        this.shipPos.z - Math.cos(orbitA) * 0.22,
      );
    } else if (this.cameraMode === 'bridge') {
      // ELYSANTHEM 准晶星核 360° 全景控制舱第一人称眼位（严格锚定球心，窗外三叶白玉环带与星芒实时旋转）
      this.shipGroup.updateMatrixWorld(true);
      const eyeLocal = (this.interiorBridge?.eyeLocal ?? new THREE.Vector3(0, 0.06, 0)).clone();
      const lookYaw = this.bridgeYawOffset;
      const lookPitch = this.bridgePitchOffset;
      const lookLocal = new THREE.Vector3(
        eyeLocal.x - Math.sin(lookYaw) * Math.cos(lookPitch) * 60,
        eyeLocal.y + Math.sin(lookPitch) * 60,
        eyeLocal.z - Math.cos(lookYaw) * Math.cos(lookPitch) * 60,
      );
      desiredCamPos = eyeLocal.applyMatrix4(this.shipGroup.matrixWorld);
      desiredLook = lookLocal.applyMatrix4(this.shipGroup.matrixWorld);
      ringDiveUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.shipGroup.quaternion).normalize();
      snapDive = true;
    } else if (this.cameraMode === 'galaxy' && this.warpState === 'idle') {
      // 河系宏观 3D 俯瞰（360° 自由环绕四旋臂银河系 + 滚轮缩放）
      const r = this.galOrbitDist;
      const cp = Math.cos(this.galOrbitPitch);
      desiredCamPos = new THREE.Vector3(
        Math.sin(this.galOrbitYaw) * cp * r,
        Math.sin(this.galOrbitPitch) * r,
        Math.cos(this.galOrbitYaw) * cp * r,
      );
      desiredLook = new THREE.Vector3(0, 0, 0);
    } else if (this.cameraMode === 'system' && this.warpState === 'idle') {
      // 整个星系全景 3D 高空俯瞰 + 开场电影感缓推运镜（用户拖拽/滚轮即刻交还控制）
      if (this.sysIntro.active) {
        const si = this.sysIntro;
        si.t = Math.min(si.dur, si.t + dt);
        const u = si.t / si.dur;
        const ease = 1 - Math.pow(1 - u, 3);
        this.sysOrbitYaw = THREE.MathUtils.lerp(si.fromYaw, si.toYaw, ease);
        this.sysOrbitPitch = THREE.MathUtils.lerp(si.fromPitch, si.toPitch, ease);
        this.sysOrbitDist = THREE.MathUtils.lerp(si.fromDist, si.toDist, ease);
        if (si.t >= si.dur) si.active = false;
      }
      const c = this.sysOrbitCenter;
      const r = this.sysOrbitDist;
      const cp = Math.cos(this.sysOrbitPitch);
      desiredCamPos = new THREE.Vector3(
        c.x + Math.sin(this.sysOrbitYaw) * cp * r,
        c.y + Math.sin(this.sysOrbitPitch) * r,
        c.z + Math.cos(this.sysOrbitYaw) * cp * r,
      );
      desiredLook = c.clone();
    } else if (this.currentSystemId === 'imperial-core' && this.colonyView && this.cameraMode === 'cruise' && this.warpState === 'idle') {
      desiredCamPos = this.colonyView.position;
      desiredLook = this.colonyView.target;
    } else if (this.currentSystemId === 'imperial-core' && this.colonyShotOverride === 'wide' && this.warpState === 'idle') {
      // 镜头 A：帝国核心五悬臂神堡广角全景（完整收纳入云白金主塔、悬浮护盾环、往返舰队与都市星）
      desiredCamPos = new THREE.Vector3(-52, 26, 54);
      desiredLook = new THREE.Vector3(12, 16, -152);
    } else if (this.currentSystemId === 'imperial-core' && undockCam && this.warpState === 'idle') {
      // 镜头 C：旗舰出港三段联动镜头（泊位净空开口离泊 -> 侧后掠影加速 -> 拉远交还操控）
      desiredCamPos = undockCam.camGoalPos;
      desiredLook = undockCam.camGoalLook;
    } else if (this.cameraMode === 'flyby' && !this.flybyManual && this.warpState === 'idle') {
      this.flybyTime += dt;
      if (this.currentSystemId === 'imperial-core') {
        // 镜头 B：港内侧向横向掠过（近景客运蓝框港门 -> 中景五悬臂峡谷摩天灯海与高耸白金塔 -> 远景都市星）
        const pT = Math.min(this.flybyTime, 8.0) / 8.0;
        desiredCamPos = new THREE.Vector3(-90 + pT * 46, 22 + pT * 5, -72 - pT * 10);
        desiredLook = new THREE.Vector3(-42 + pT * 34, 18 - pT * 1.0, -148);
      } else {
        const dynYaw = this.shipYaw + 0.62 + this.flybyTime * 0.14;
        desiredCamPos = new THREE.Vector3(
          this.shipPos.x + Math.sin(dynYaw) * Math.cos(0.12) * 13.5,
          this.shipPos.y + Math.sin(0.12) * 13.5 + 1.6,
          this.shipPos.z + Math.cos(dynYaw) * Math.cos(0.12) * 13.5,
        );
        desiredLook = new THREE.Vector3(this.shipPos.x - Math.sin(this.shipYaw) * 10, this.shipPos.y + 0.6, this.shipPos.z - Math.cos(this.shipYaw) * 10);
      }
    } else if (this.currentSystemId === 'imperial-core' && Math.abs(this.camYawOffset - 0.36) < 0.01 && Math.abs(this.shipYaw + 0.20) < 0.02 && this.warpState === 'idle') {
      // 帝国核心默认稳态黄金三角巡航（仰收整座双倍白金主塔与五悬臂神堡）
      desiredCamPos = new THREE.Vector3(this.shipPos.x + 6.8, this.shipPos.y + 3.8, this.shipPos.z + 24.5);
      desiredLook = new THREE.Vector3(this.shipPos.x + 8.5, this.shipPos.y + 10.5, this.shipPos.z - 68.0);
    } else if (this.currentSystemId === 'carina-pillars' && Math.abs(this.camYawOffset) < 0.01 && Math.abs(this.shipYaw + 0.34) < 0.01 && (this.warpState === 'idle' || this.warpState === 'exit')) {
      // 带环巨星长焦抵达构图：侧后视角舰体左下暗空，巨星与斜环占中右侧半幅至三分之二，冰卫星前景右下
      desiredCamPos = new THREE.Vector3(this.shipPos.x + 2.8, this.shipPos.y + 2.2, this.shipPos.z + 23.0);
      desiredLook = new THREE.Vector3(this.shipPos.x + 26.5, this.shipPos.y + 4.2, this.shipPos.z - 105.0);
    } else {
      // 左下黄金分割位电影偏轴跟拍 + 转向惯性侧滑 + 推进档位微震感
      const totalYaw = this.shipYaw + this.camYawOffset;
      const fwdX = -Math.sin(totalYaw);
      const fwdZ = -Math.cos(totalYaw);
      const rightX = Math.cos(totalYaw);
      const rightZ = -Math.sin(totalYaw);
      const precision = input.fine || Boolean(this.carrierAtBerth);
      const bankLag = precision ? 0 : this.shipRoll * 2.8;
      const thrustVib = (!precision && this.warpState === 'idle' && this.impulseLevel >= 2)
        ? Math.sin(this.clock.elapsedTime * 34.0) * 0.018 * (this.impulseLevel - 1)
        : 0;
      const sideBias = this.cruiseSideBias ?? 2.6;
      desiredCamPos = new THREE.Vector3(
        this.shipPos.x - fwdX * Math.cos(this.camPitch) * this.camDist + rightX * (sideBias + bankLag),
        this.shipPos.y + Math.sin(this.camPitch) * this.camDist + (this.carrierAtBerth ? 0.73 : 1.65) + thrustVib,
        this.shipPos.z - fwdZ * Math.cos(this.camPitch) * this.camDist + rightZ * (sideBias + bankLag),
      );
      const lookAhead = precision ? 14 : 46;
      desiredLook = new THREE.Vector3(
        this.shipPos.x + fwdX * lookAhead + rightX * (sideBias * 0.9 - bankLag * 0.6),
        this.shipPos.y + (precision ? 0.38 : 3.8) + this.shipForward.y * lookAhead,
        this.shipPos.z + fwdZ * lookAhead + rightZ * (sideBias * 0.9 - bankLag * 0.6),
      ).add(this.flightRenderOffset);
      desiredCamPos.add(this.flightRenderOffset);

      // 「入环震撼视角」电影级巨物仰拍构图：压低机位将星舰作为精致小比例前景，镜头越过星舰仰望 6,000 km 宏伟巨环与漫天倒悬都市！
      if (this.ringEntryBlend > 0.01 && ringEntryAimWorld) {
        const toRing = ringEntryAimWorld.clone().sub(this.shipPos).normalize();
        const refUp = ringEntryUpWorld || this.worldUp;
        const sideDir = new THREE.Vector3().crossVectors(toRing, refUp).normalize();
        const localUp = new THREE.Vector3().crossVectors(sideDir, toRing).normalize();
        const aweCamPos = this.shipPos.clone()
          .addScaledVector(toRing, -10.5)
          .addScaledVector(sideDir, 2.2)
          .addScaledVector(localUp, -1.2);
        const aweLook = this.shipPos.clone()
          .addScaledVector(toRing, 160.0)
          .addScaledVector(localUp, 14.0);
        desiredCamPos.lerp(aweCamPos, this.ringEntryBlend);
        desiredLook.lerp(aweLook, this.ringEntryBlend);
      }

      // 低轨「总观渺小感（Overview Effect）」× 行星晨昏线与远方太阳同框构图
      const orbTel = this.lastOrbitalTelemetry;
      const isParkingOrbit = this.orbitalController?.state === ORBITAL_STATES.PARKING_ORBIT;
      const ovRaw = orbTel?.overviewFactor ?? 0;
      const ov = isParkingOrbit ? Math.max(ovRaw, 0.96) : ovRaw;
      if (ov > 0.05 && orbTel?.hostBody && this.ringEntryBlend < 0.15) {
        const hostCenter = new THREE.Vector3(orbTel.hostBody.pos.x, orbTel.hostBody.pos.y, orbTel.hostBody.pos.z);
        const hostRadius = orbTel.hostBody.radius || 22;
        const starAnchor = this.primaryStarPos || this.sunKeyLight.position;
        const radialUp = this.shipPos.clone().sub(hostCenter).normalize();
        const sunDirFromPlanet = starAnchor.clone().sub(hostCenter).normalize();
        const toSun = starAnchor.clone().sub(this.shipPos).normalize();
        const sunSide = new THREE.Vector3().crossVectors(toSun, radialUp);
        if (sunSide.lengthSq() < 1e-4) {
          sunSide.crossVectors(this.shipForward, radialUp);
        }
        sunSide.normalize();
        const yawRot = new THREE.Quaternion().setFromAxisAngle(radialUp, this.camYawOffset * 0.85);
        const backFromSun = toSun.clone().negate().applyQuaternion(yawRot);
        const sideFromSun = sunSide.clone().applyQuaternion(yawRot);

        const ovCamPos = this.shipPos.clone()
          .addScaledVector(backFromSun, 14.5)
          .addScaledVector(radialUp, 4.6 + this.camPitch * 4.2)
          .addScaledVector(sideFromSun, 3.8);

        // 取行星向阳晨昏大气边缘点与远方主星方向的平衡中间视角，让行星晨昏大气弧面与太阳光芒稳稳同框
        const planetLimb = hostCenter.clone()
          .addScaledVector(radialUp, hostRadius * 0.86)
          .addScaledVector(sunDirFromPlanet, hostRadius * 0.32);
        const dirToLimb = planetLimb.clone().sub(ovCamPos).normalize();
        const dirToStar = starAnchor.clone().sub(ovCamPos).normalize();
        const aimDir = dirToLimb.clone().multiplyScalar(0.42).addScaledVector(dirToStar, 0.58).normalize();
        const ovLook = ovCamPos.clone().addScaledVector(aimDir, 120.0);

        desiredCamPos.lerp(ovCamPos, ov);
        desiredLook.lerp(ovLook, ov);
      }
    }

    const snapOrbitCam = this._snapOrbitCamFrames > 0;
    if (snapOrbitCam) this._snapOrbitCamFrames -= 1;
    const camRate = ringDiveUp ? 11.5 : (this.cameraMode === 'system' ? 4.4 : (input.fine || this.carrierAtBerth ? 12 : 8.5));
    const camLerp = (snapDive || snapOrbitCam) ? 1 : (1 - Math.exp(-Math.min(0.2, rawDt) * camRate));
    const overviewUp = ringDiveUp ?? (this.cameraMode === 'cruise' && this.warpState === 'idle' ? this.colonyView?.up : null);
    const targetUp = overviewUp ?? this.worldUp;

    // 俯冲结束 2.2s 丝滑无感退出接管缓冲（防止 camera.position / lookAt / up / fov 发生一帧瞬移切轨）
    if (this._diveExitTransition?.active && !this.ringDive?.active && !this.wonderDive?.active && !snapDive && !snapOrbitCam) {
      const tr = this._diveExitTransition;
      tr.elapsed += Math.min(0.1, rawDt);
      const tNorm = Math.min(1.0, tr.elapsed / tr.dur);
      const ease = tNorm * tNorm * (3.0 - 2.0 * tNorm);
      this.camera.position.lerpVectors(tr.startCamPos, desiredCamPos, ease);
      this._camLookTarget.lerpVectors(tr.startLook, desiredLook, ease);
      this.camera.up.lerpVectors(tr.startUp, targetUp, ease).normalize();
      this.camera.fov = THREE.MathUtils.lerp(tr.startFov, targetFov, ease);
      this.camera.updateProjectionMatrix();
      if (tNorm >= 1.0) {
        this._diveExitTransition = null;
      }
    } else {
      if (this.ringDive?.active || this.wonderDive?.active || snapDive || snapOrbitCam) {
        this._diveExitTransition = null;
      }
      this.camera.position.lerp(desiredCamPos, camLerp);
      this._camLookTarget.lerp(desiredLook, camLerp);
      this.camera.up.lerp(targetUp, snapOrbitCam ? 1 : (1 - Math.exp(-dt * 6.8))).normalize();
    }
    this.camera.lookAt(this._camLookTarget);

    // 主星日冕耀斑面向相机并按远距保底缩放，确保外行星轨道同框望向太阳时主星光芒始终清晰可见
    if (this.primaryStarCoronas?.length) {
      for (let i = 0; i < this.primaryStarCoronas.length; i += 1) {
        const sc = this.primaryStarCoronas[i];
        sc.mesh.lookAt(this.camera.position);
        const dStar = this.camera.position.distanceTo(sc.pos);
        const divisor = sc.isOptical ? 180.0 : 240.0;
        const floorScale = Math.max(1.2, Math.min(6.0, dStar / divisor));
        sc.mesh.scale.setScalar(floorScale);
      }
    }
    if (this.skyDome) this.skyDome.position.copy(this.camera.position);
    if (this.starfield) this.starfield.position.copy(this.camera.position);
    if (this.deepUniverseGroup) this.deepUniverseGroup.position.copy(this.camera.position);

    if (this.qualityMode === 'perf') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }
}
