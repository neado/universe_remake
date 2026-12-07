import { SOLAR_BODIES } from '../world-data.js';

/**
 * 07 恒星系父节点下的 6 大特色星系分支目录。
 * 全部基于 08 太阳系同级广域轨道与物理渲染标准定义，供 07 恒星系无缝切换。
 */
export const STAR_SYSTEMS_CATALOG = Object.freeze([
  Object.freeze({
    id: 'sol',
    isSol: true,
    isCatalogPreset: true,
    name: '太阳系 · Sol',
    shortName: '太阳系',
    badge: 'G2V',
    region: 'Local Bubble · 母星系',
    hazard: 0,
    star: Object.freeze({
      name: 'Sol',
      spectralClass: 'G2V',
      starType: '黄矮星 · 主序星',
      color: '#ffd78b',
      temperatureK: 5778,
      luminosity: 1.0,
    }),
    beltRange: [66, 104],
    kuiperRange: [750, 920],
    planetCount: SOLAR_BODIES.length,
    planets: SOLAR_BODIES,
    summary: '母星系基准 · 8 大行星与完整卫星、主带及柯伊伯带',
  }),

  Object.freeze({
    id: 'alpha-centauri',
    isCatalogPreset: true,
    name: '半人马座 · Proxima / α Cen',
    shortName: '半人马座',
    badge: 'M5.5V',
    region: '4.24 ly · 最近邻星系',
    hazard: 14,
    star: Object.freeze({
      name: 'Proxima Centauri',
      spectralClass: 'M5.5V / G2V',
      starType: '红矮星 + 双星伴星',
      color: '#ff9457',
      temperatureK: 3042,
      luminosity: 0.0017,
    }),
    beltRange: [88, 132],
    kuiperRange: [240, 320],
    planetCount: 4,
    planets: Object.freeze([
      Object.freeze({
        id: 'proxima-d', name: 'Proxima d', color: 0xd46b45, radius: 1.05, realRadiusKm: 5200,
        orbit: 16, semiMajorAxisKm: 4_300_000, period: 0.014, kind: 'terrestrial', material: 'rocky',
        atmosphere: '稀薄硅酸盐蒸气', temperatureC: 87, gravityG: 0.68, landable: true, moons: [],
      }),
      Object.freeze({
        id: 'proxima-b', name: 'Proxima b', color: 0x3f88b8, radius: 1.82, realRadiusKm: 7100,
        orbit: 28, semiMajorAxisKm: 7_260_000, period: 0.031, kind: 'terrestrial', material: 'ocean',
        atmosphere: '潮汐锁定富氮湿润大气', temperatureC: 12, gravityG: 1.12, landable: true,
        moons: [{ id: 'proxima-b-i', name: 'Cen-Moon I', color: 0xb7c2cc, radius: 0.28, phase: 1.1 }],
      }),
      Object.freeze({
        id: 'proxima-c', name: 'Proxima c', color: 0x8cc6db, radius: 2.45, realRadiusKm: 13200,
        orbit: 66, semiMajorAxisKm: 222_000_000, period: 5.28, kind: 'ice-giant', material: 'ice',
        hasRing: true, atmosphere: '冰晶甲烷层', temperatureC: -234, gravityG: 1.65, landable: false,
        moons: [
          { id: 'proxima-c-i', name: 'Boreas', color: 0xc8d8e4, radius: 0.31, phase: 0.6 },
          { id: 'proxima-c-ii', name: 'Notus', color: 0x9aa9b8, radius: 0.22, phase: 2.9 },
        ],
      }),
      Object.freeze({
        id: 'alpha-cen-ab', name: 'α Cen Companion', color: 0xf4c486, radius: 4.3, realRadiusKm: 64000,
        orbit: 188, semiMajorAxisKm: 1_900_000_000, period: 42.0, kind: 'gas-giant', material: 'jovian',
        atmosphere: '暖橙双星照耀氢氦云带', temperatureC: -110, gravityG: 2.3, landable: false,
        moons: [
          { id: 'acen-i', name: 'Rigil I', color: 0xe2c789, radius: 0.38, phase: 0.9 },
          { id: 'acen-ii', name: 'Toliman II', color: 0xb8cdd6, radius: 0.30, phase: 3.1 },
          { id: 'acen-iii', name: 'Toliman III', color: 0x8a837b, radius: 0.26, phase: 5.2 },
        ],
      }),
    ]),
    summary: '4.24 光年外最近邻星系 · 比邻星 b 潮汐海洋与双星远光',
  }),

  Object.freeze({
    id: 'trappist-1',
    isCatalogPreset: true,
    name: 'TRAPPIST-1 共振七星系',
    shortName: 'TRAPPIST-1',
    badge: 'M8V',
    region: '40.7 ly · 水瓶座超冷红矮星',
    hazard: 18,
    star: Object.freeze({
      name: 'TRAPPIST-1',
      spectralClass: 'M8V',
      starType: '超冷红矮星 · 共振行星系',
      color: '#ff6347',
      temperatureK: 2566,
      luminosity: 0.00055,
    }),
    beltRange: [96, 134],
    kuiperRange: [170, 235],
    planetCount: 7,
    planets: Object.freeze([
      Object.freeze({
        id: 'trappist-1b', name: 'TRAPPIST-1b', color: 0xd96846, radius: 1.48, realRadiusKm: 7120,
        orbit: 15, semiMajorAxisKm: 1_726_000, period: 0.0041, kind: 'terrestrial', material: 'rocky',
        atmosphere: '火山硫尘热气层', temperatureC: 127, gravityG: 1.10, landable: true, moons: [],
      }),
      Object.freeze({
        id: 'trappist-1c', name: 'TRAPPIST-1c', color: 0xe0b278, radius: 1.52, realRadiusKm: 6990,
        orbit: 21, semiMajorAxisKm: 2_364_000, period: 0.0066, kind: 'terrestrial', material: 'cloud',
        atmosphere: '高密度二氧化碳云层', temperatureC: 69, gravityG: 1.15, landable: true, moons: [],
      }),
      Object.freeze({
        id: 'trappist-1d', name: 'TRAPPIST-1d', color: 0xc28a6b, radius: 1.26, realRadiusKm: 5020,
        orbit: 28, semiMajorAxisKm: 3_330_000, period: 0.011, kind: 'terrestrial', material: 'rocky',
        atmosphere: '晨昏线薄水汽层', temperatureC: 15, gravityG: 0.62, landable: true, moons: [],
      }),
      Object.freeze({
        id: 'trappist-1e', name: 'TRAPPIST-1e', color: 0x458cd6, radius: 1.62, realRadiusKm: 5860,
        orbit: 37, semiMajorAxisKm: 4_376_000, period: 0.017, kind: 'terrestrial', material: 'ocean',
        atmosphere: '宜居带氮氧海洋大气', temperatureC: -22, gravityG: 0.93, landable: true,
        moons: [{ id: 't1e-i', name: 'Eos', color: 0xc9d1dc, radius: 0.25, phase: 1.4 }],
      }),
      Object.freeze({
        id: 'trappist-1f', name: 'TRAPPIST-1f', color: 0x6ba7cf, radius: 1.72, realRadiusKm: 6660,
        orbit: 49, semiMajorAxisKm: 5_758_000, period: 0.025, kind: 'terrestrial', material: 'ocean',
        atmosphere: '深海冰壳水汽', temperatureC: -54, gravityG: 0.95, landable: true, moons: [],
      }),
      Object.freeze({
        id: 'trappist-1g', name: 'TRAPPIST-1g', color: 0x7ac3d4, radius: 1.88, realRadiusKm: 7190,
        orbit: 64, semiMajorAxisKm: 7_006_000, period: 0.034, kind: 'ice-giant', material: 'ice',
        atmosphere: '全球冰洋厚大气', temperatureC: -75, gravityG: 1.04, landable: false,
        moons: [{ id: 't1g-i', name: 'Glacies', color: 0xd6e6f0, radius: 0.27, phase: 2.2 }],
      }),
      Object.freeze({
        id: 'trappist-1h', name: 'TRAPPIST-1h', color: 0x9aaab8, radius: 1.24, realRadiusKm: 4800,
        orbit: 82, semiMajorAxisKm: 9_260_000, period: 0.051, kind: 'terrestrial', material: 'ice',
        atmosphere: '极寒稀薄氮霜', temperatureC: -104, gravityG: 0.59, landable: true, moons: [],
      }),
    ]),
    summary: '7 颗拉普拉斯共振类地行星 · 含 3 颗宜居带海洋/冰洋世界',
  }),

  Object.freeze({
    id: 'sirius',
    isCatalogPreset: true,
    name: '天狼星 · Sirius A/B 双星系',
    shortName: '天狼星',
    badge: 'A1V',
    region: '8.60 ly · 大犬座炽蓝双星',
    hazard: 26,
    star: Object.freeze({
      name: 'Sirius A',
      spectralClass: 'A1V + DA2',
      starType: '炽白蓝主序星 + 白矮星',
      color: '#a8d4ff',
      temperatureK: 9940,
      luminosity: 25.4,
    }),
    beltRange: [68, 96],
    kuiperRange: [480, 590],
    planetCount: 5,
    planets: Object.freeze([
      Object.freeze({
        id: 'sirius-1', name: 'Sirius I · 碳晶岩星', color: 0xc2d2e8, radius: 1.45, realRadiusKm: 6100,
        orbit: 24, semiMajorAxisKm: 135_000_000, period: 0.58, kind: 'terrestrial', material: 'rocky',
        atmosphere: '炽热金属钠蒸气', temperatureC: 640, gravityG: 1.25, landable: true, moons: [],
      }),
      Object.freeze({
        id: 'sirius-2', name: 'Sirius II · 炽漠岩星', color: 0xdba97e, radius: 1.82, realRadiusKm: 7400,
        orbit: 46, semiMajorAxisKm: 280_000_000, period: 1.82, kind: 'terrestrial', material: 'rocky',
        atmosphere: '干燥硅酸尘雾', temperatureC: 310, gravityG: 1.38, landable: true, moons: [],
      }),
      Object.freeze({
        id: 'sirius-b-dwarf', name: 'Sirius B · 白矮星伴星', color: 0xe6f4ff, radius: 1.68, realRadiusKm: 5800,
        orbit: 118, semiMajorAxisKm: 1_100_000_000, period: 14.5, kind: 'ice-giant', material: 'ice',
        atmosphere: '高能简并态白矮星光球', temperatureC: 25200, gravityG: 350000, landable: false,
        moons: [],
      }),
      Object.freeze({
        id: 'sirius-3', name: 'Sirius III · 宽环蓝巨星', color: 0x6ea8eb, radius: 4.55, realRadiusKm: 66000,
        orbit: 248, semiMajorAxisKm: 2_350_000_000, period: 36.4, kind: 'gas-giant', material: 'saturn',
        hasRing: true, atmosphere: '蓝白高压氨冰云带', temperatureC: -95, gravityG: 2.15, landable: false,
        moons: [
          { id: 'sir3-i', name: 'Canis I', color: 0xd0e4f2, radius: 0.36, phase: 0.4 },
          { id: 'sir3-ii', name: 'Canis II', color: 0x9ab8d4, radius: 0.28, phase: 2.1 },
          { id: 'sir3-iii', name: 'Canis III', color: 0x7c92aa, radius: 0.24, phase: 4.4 },
        ],
      }),
      Object.freeze({
        id: 'sirius-4', name: 'Sirius IV · 冰封外星', color: 0x4f78c8, radius: 2.95, realRadiusKm: 24200,
        orbit: 430, semiMajorAxisKm: 4_100_000_000, period: 92.0, kind: 'ice-giant', material: 'ice',
        atmosphere: '深蓝甲烷超临界层', temperatureC: -188, gravityG: 1.18, landable: false,
        moons: [{ id: 'sir4-i', name: 'Frostbite', color: 0xc2d4e4, radius: 0.30, phase: 1.7 }],
      }),
    ]),
    summary: '25.4 倍太阳光度蓝白双星系 · 含白矮星伴星与宽环蓝巨星',
  }),

  Object.freeze({
    id: 'vega',
    isCatalogPreset: true,
    name: '织女星 · Vega 碎屑盘系',
    shortName: '织女星',
    badge: 'A0V',
    region: '25.04 ly · 天琴座年轻尘埃盘',
    hazard: 20,
    star: Object.freeze({
      name: 'Vega',
      spectralClass: 'A0V',
      starType: '高速自转蓝白主序星',
      color: '#bfe2ff',
      temperatureK: 9602,
      luminosity: 40.1,
    }),
    beltRange: [64, 124],
    kuiperRange: [375, 540],
    debrisDense: true,
    planetCount: 3,
    planets: Object.freeze([
      Object.freeze({
        id: 'vega-b', name: 'Vega b · 炽热新生巨星', color: 0xe6a66c, radius: 4.2, realRadiusKm: 61500,
        orbit: 38, semiMajorAxisKm: 210_000_000, period: 1.42, kind: 'gas-giant', material: 'jovian',
        atmosphere: '灼热硅酸盐与铁雾云带', temperatureC: 1180, gravityG: 2.05, landable: false,
        moons: [{ id: 'vegab-i', name: 'Lyra I', color: 0xdfb882, radius: 0.34, phase: 0.8 }],
      }),
      Object.freeze({
        id: 'vega-c', name: 'Vega c · 碎屑清道冰巨星', color: 0x7fd2dc, radius: 3.45, realRadiusKm: 28000,
        orbit: 172, semiMajorAxisKm: 1_520_000_000, period: 18.6, kind: 'ice-giant', material: 'ice',
        hasRing: true, atmosphere: '青蓝高压冰晶对流层', temperatureC: -115, gravityG: 1.42, landable: false,
        moons: [
          { id: 'vegac-i', name: 'Vega-M1', color: 0xd2e8ec, radius: 0.32, phase: 1.2 },
          { id: 'vegac-ii', name: 'Vega-M2', color: 0x98b2bc, radius: 0.25, phase: 3.6 },
        ],
      }),
      Object.freeze({
        id: 'vega-d', name: 'Vega d · 外环气态巨星', color: 0xdcc498, radius: 4.0, realRadiusKm: 56000,
        orbit: 325, semiMajorAxisKm: 3_100_000_000, period: 58.2, kind: 'gas-giant', material: 'saturn',
        hasRing: true, atmosphere: '淡金原行星盘吸积带', temperatureC: -162, gravityG: 1.68, landable: false,
        moons: [
          { id: 'vegad-i', name: 'Vega-D1', color: 0xc8c0b4, radius: 0.36, phase: 0.5 },
          { id: 'vegad-ii', name: 'Vega-D2', color: 0x8ea4b8, radius: 0.28, phase: 2.9 },
        ],
      }),
    ]),
    summary: '4.55 亿年年轻蓝白星 · 双层浓密原行星碎屑盘与撞击带',
  }),

  Object.freeze({
    id: 'carina',
    isCatalogPreset: true,
    name: '船底座 · Carina 蓝巨星域',
    shortName: '船底座',
    badge: 'B2IV',
    region: 'Carina Arm · 高光度蓝亚巨星',
    hazard: 34,
    star: Object.freeze({
      name: 'Carina Blue Giant',
      spectralClass: 'B2IV',
      starType: '炽蓝亚巨星',
      color: '#7dbbff',
      temperatureK: 21500,
      luminosity: 1850.0,
    }),
    beltRange: [88, 134],
    kuiperRange: [640, 810],
    planetCount: 5,
    planets: Object.freeze([
      Object.freeze({
        id: 'carina-b', name: 'Carina b · 裂壳熔岩星', color: 0xe05b3a, radius: 1.62, realRadiusKm: 6800,
        orbit: 28, semiMajorAxisKm: 180_000_000, period: 0.78, kind: 'terrestrial', material: 'rocky',
        atmosphere: '炽蓝辐射电离岩浆气', temperatureC: 1420, gravityG: 1.32, landable: true, moons: [],
      }),
      Object.freeze({
        id: 'carina-c', name: 'Carina c · 峡谷红沙星', color: 0xc97b52, radius: 2.02, realRadiusKm: 8200,
        orbit: 54, semiMajorAxisKm: 390_000_000, period: 2.15, kind: 'terrestrial', material: 'rocky',
        atmosphere: '氧化铁风暴厚大气', temperatureC: 240, gravityG: 1.48, landable: true,
        moons: [{ id: 'carc-i', name: 'Keel I', color: 0xa49488, radius: 0.24, phase: 2.0 }],
      }),
      Object.freeze({
        id: 'carina-d', name: 'Carina d · 多环巨星', color: 0xc7b4e0, radius: 5.1, realRadiusKm: 74000,
        orbit: 178, semiMajorAxisKm: 1_650_000_000, period: 19.4, kind: 'gas-giant', material: 'saturn',
        hasRing: true, atmosphere: '紫蓝高压电离风暴云带', temperatureC: -42, gravityG: 2.65, landable: false,
        moons: [
          { id: 'card-i', name: 'Argos I', color: 0xdfd4ec, radius: 0.42, phase: 0.4 },
          { id: 'card-ii', name: 'Argos II', color: 0xaabce0, radius: 0.34, phase: 1.9 },
          { id: 'card-iii', name: 'Argos III', color: 0x8e92a4, radius: 0.28, phase: 3.8 },
        ],
      }),
      Object.freeze({
        id: 'carina-e', name: 'Carina e · 深蓝冰巨星', color: 0x4b89e6, radius: 3.3, realRadiusKm: 27000,
        orbit: 368, semiMajorAxisKm: 3_400_000_000, period: 62.0, kind: 'ice-giant', material: 'ice',
        hasRing: true, atmosphere: '极光甲烷涡旋层', temperatureC: -145, gravityG: 1.30, landable: false,
        moons: [{ id: 'care-i', name: 'Keel Ice', color: 0xbcd4ec, radius: 0.31, phase: 1.5 }],
      }),
      Object.freeze({
        id: 'carina-f', name: 'Carina f · 边疆长周期星', color: 0x7da4cc, radius: 2.6, realRadiusKm: 21000,
        orbit: 590, semiMajorAxisKm: 5_200_000_000, period: 140.0, kind: 'ice-giant', material: 'ice',
        atmosphere: '极寒氨氮冰层', temperatureC: -205, gravityG: 1.05, landable: false, moons: [],
      }),
    ]),
    summary: '高光度炽蓝亚巨星域 · 裂壳熔岩内星与多环巨星奇观',
  }),
]);

export function getStarSystemPreset(id) {
  return STAR_SYSTEMS_CATALOG.find((item) => item.id === id) ?? null;
}
