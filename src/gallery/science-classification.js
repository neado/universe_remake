/**
 * ATLAS DRIFT 科学边界三档分级模块（观测锚定 / 物理推演 / 科幻演绎）
 *
 * 用于万象展厅与观测面板统一明示天体数据来源：
 * - observed（观测锚定）：太阳系探测器影像与物理参数可追溯；每个图层仍须标出测量和程序补全边界；
 * - inferred（物理推演）：真实已确认/候选恒星与系外行星锚点，地表地貌/气候/卫星系由天体物理模型推演；
 * - fictional（科幻演绎）：原创架空或经典科幻致敬星系与巨构世界。
 */

export const SCIENCE_TIERS = Object.freeze({
  observed: Object.freeze({
    id: 'observed',
    label: '观测锚定',
    shortLabel: '观测锚定',
    badgeClass: 'is-observed',
    summary: '存在可追溯的探测器影像或物理参数依据。具体图层分别说明实测地图、程序补全、增强色和展示光照，不暗示整颗表面均已测绘。',
  }),
  inferred: Object.freeze({
    id: 'inferred',
    label: '物理推演',
    shortLabel: '物理推演',
    badgeClass: 'is-inferred',
    summary: '主星或行星轨道以真实天文学观测为锚点，地表地貌、云带流体与卫星系属天体物理推演。',
  }),
  fictional: Object.freeze({
    id: 'fictional',
    label: '科幻演绎',
    shortLabel: '科幻演绎',
    badgeClass: 'is-fictional',
    summary: '以真实天体物理与相对论原理为骨架展开的科幻世界观演绎，非实测测绘天体。',
  }),
});

const OBSERVED_NOTES = {
  'sol-sun': '太阳实测光球米粒组织、耀斑活动与日冕物理参数（SDO / SOHO 实测锚定）。',
  'sol-mercury': '水星实测重陨击玄武岩壳与卡洛里斯级盆地反照率（MESSENGER 信使号锚定）。',
  'sol-venus': '金星实测浓密硫酸云行星级 Y 字形暗紫外吸收波与 4 天超自转（Akatsuki / Pioneer 锚定）。',
  'sol-earth': '地球实测海陆反照率、气旋锋面云带与瑞利大气散射（MODIS / Blue Marble 锚定）。',
  'sol-moon': '展厅全球色彩图与高程来自 NASA CGI Moon Kit 的 LROC WAC 和 LOLA 派生数据。增强色不是矿物丰度图，光照与掠射阴影由程序模拟，仅供观赏。',
  'sol-mars': 'Viking MDIM 全球影像与 MOLA 测高。近景岩层、细小起伏和风纹由程序模拟，光照与薄霾经过渲染处理。中心读数仅取自 MOLA。',
  'sol-jupiter': '木星实测多带急流、大红斑反气旋与朱诺号极区气旋结构（Juno / Cassini 锚定）。',
  'sol-saturn': '土星实测柔绒氨云带、北极六边形急流与卡西尼环缝光深剖面（Cassini 锚定）。',
  'sol-uranus': '天王星实测高倾角冰巨星甲烷大气与浅青极帽雾霾（Voyager 2 / JWST 锚定）。',
  'sol-neptune': '海王星实测深钴蓝甲烷对流、大暗斑伴生冰晶卷云与高速急流（Voyager 2 / Hubble 锚定）。',
  'sol-io': '佩莱和皮兰的位置参考 Galileo 和 Juno 观测。硫霜、沉积和热光由程序模拟。',
  'sol-europa': '断层形态参考 Galileo 和 Voyager 影像。三处冰原的位置、冰色和起伏由程序模拟。',
  'sol-ganymede': '明暗地形参考 Galileo 和 Voyager 影像。沟槽、坑位和颜色由程序模拟。',
  'sol-callisto': '多环盆地参考 Galileo 和 Voyager 影像。环脊、坑位和颜色由程序模拟。',
  'sol-enceladus': '土卫二实测高反照率新雪冰壳与南极虎皮条纹冰羽喷流（Cassini 锚定）。',
  'sol-titan': '土卫六实测浓厚氮-甲烷有机托林橙金大气霾层（Cassini-Huygens 锚定）。',
  'sol-triton': '海卫一实测逆行轨道、哈密瓜状冰火山地貌与暗色氮冰羽纹（Voyager 2 锚定）。',
};

/**
 * 为展厅或观测器中的天体归类科学边界等级与具体说明。
 * @param {string} id 天体 ID
 * @param {string} [systemId] 所属星系 ID
 */
export function classifyObserverScience(id, systemId = '') {
  const key = String(id || '').toLowerCase();
  const sys = String(systemId || '').toLowerCase();

  // 1. 太阳系全系 -> 观测锚定，具体图层由备注说明
  if (sys === 'sol' || key.startsWith('sol-')) {
    const tier = SCIENCE_TIERS.observed;
    return {
      scienceTier: tier.id,
      scienceLabel: tier.label,
      scienceNote: OBSERVED_NOTES[key] || tier.summary,
    };
  }

  // 2. 经典科幻 / 原创架空星域 -> 科幻演绎
  if (
    sys === 'gargantua' || sys === 'gargantua-bh' ||
    /^(bh-|gargantua|ghalo|edmunds|mann)/.test(key)
  ) {
    return {
      scienceTier: 'fictional',
      scienceLabel: SCIENCE_TIERS.fictional.label,
      scienceNote: '致敬《星际穿越》卡冈图雅克尔黑洞星域：引力潮汐与吸积盘光谱参考广义相对论，行星与卫星属科幻演绎。',
    };
  }
  if (
    sys === 'dyson-horizon' ||
    /^(dyson|dys-|dgarden|dice|dshep)/.test(key)
  ) {
    return {
      scienceTier: 'fictional',
      scienceLabel: SCIENCE_TIERS.fictional.label,
      scienceNote: '卡尔达肖夫 II 型戴森阵列与生态改造前哨：能量壳构型与宜居改造地貌属原创科幻演绎。',
    };
  }
  if (
    sys === 'elysian-sanctum' ||
    /^(sanctum|scrown|smirror)/.test(key)
  ) {
    return {
      scienceTier: 'fictional',
      scienceLabel: SCIENCE_TIERS.fictional.label,
      scienceNote: '苍穹白玉星门与高反照镜面遗迹星域：属 ATLAS DRIFT 原创科幻世界观演绎。',
    };
  }
  if (
    sys === 'imperial-core' ||
    /^(imp-|world-imp-)/.test(key)
  ) {
    return {
      scienceTier: 'fictional',
      scienceLabel: SCIENCE_TIERS.fictional.label,
      scienceNote: '帝国核心生态城市星与工业轨道星系：流体大气遵循物理渲染，世界观与星体属原创科幻演绎。',
    };
  }
  if (
    sys === 'arrakis' || sys === 'arrakis-dune' ||
    /^(arr-|world-arr-)/.test(key)
  ) {
    return {
      scienceTier: 'fictional',
      scienceLabel: SCIENCE_TIERS.fictional.label,
      scienceNote: '阿拉基斯荒漠世界致敬设定：干热风沙边界层按行星气象学渲染，天体设定属科幻演绎。',
    };
  }
  if (
    sys === 'orion-belt' || sys === 'ancient-gate' ||
    /^ori-/.test(key)
  ) {
    return {
      scienceTier: 'fictional',
      scienceLabel: SCIENCE_TIERS.fictional.label,
      scienceNote: '猎户座古代星门星域：云带风切测风模型遵循流体力学，星系与天体属原创科幻演绎。',
    };
  }
  if (
    sys === 'carina' ||
    /^(carina|car-|care-|carc-|card-)/.test(key)
  ) {
    return {
      scienceTier: 'fictional',
      scienceLabel: SCIENCE_TIERS.fictional.label,
      scienceNote: 'ATLAS 虚构 B2 IV 船底座蓝白亚巨星与行星系（非真实海山二）：光化学与极端辐射地貌按物理模型科幻演绎。',
    };
  }

  // 3. 真实观测恒星/系外行星/深空遗迹锚点 -> 物理推演
  if (
    sys === 'trappist-1' || sys === 'trappist-seven' ||
    /^(trappist|t1|world-tr1-)/.test(key)
  ) {
    return {
      scienceTier: 'inferred',
      scienceLabel: SCIENCE_TIERS.inferred.label,
      scienceNote: 'TRAPPIST-1 主星及七颗岩质行星轨道与半径经 Spitzer / JWST 实测确认；海洋、潮汐眼球气候与卫星属物理推演。',
    };
  }
  if (
    sys === 'alpha-centauri' ||
    /^(proxima|alpha-cen|acen)/.test(key)
  ) {
    return {
      scienceTier: 'inferred',
      scienceLabel: SCIENCE_TIERS.inferred.label,
      scienceNote: '半人马座 α 与比邻星为最近实测恒星系，比邻星 b/d/c 为径向速度实测/候选行星；表面地貌与卫星属物理推演。',
    };
  }
  if (
    sys === 'kepler-22' || sys === 'kepler-oceanica' ||
    /^(kep-|world-kep-)/.test(key)
  ) {
    return {
      scienceTier: 'inferred',
      scienceLabel: SCIENCE_TIERS.inferred.label,
      scienceNote: 'Kepler-22b 经开普勒望远镜凌星法实测确认位于宜居带；全球深海与双涡旋云系属天体物理推演。',
    };
  }
  if (sys === 'crab-nebula' || /^(crab|cfrost|ctitan)/.test(key)) {
    return {
      scienceTier: 'inferred',
      scienceLabel: SCIENCE_TIERS.inferred.label,
      scienceNote: '蟹状星云 M1 与中心脉冲星 PSR B0531+21 为实测超新星遗迹；周边熔炉行星、冰巨星与卫星属极端辐射物理推演。',
    };
  }
  if (sys === 'vela-pulsar' || /^vela/.test(key)) {
    return {
      scienceTier: 'inferred',
      scienceLabel: SCIENCE_TIERS.inferred.label,
      scienceNote: '船帆座脉冲星 PSR B0833-45 为实测中子星；周边碳晶/冰巨星及强磁层辐射地貌属天体物理推演。',
    };
  }
  if (sys === 'cygnus-binary' || /^(cygnus|cyg|bin-)/.test(key)) {
    return {
      scienceTier: 'inferred',
      scienceLabel: SCIENCE_TIERS.inferred.label,
      scienceNote: '天鹅座吸积双星以实测 X 射线双星物理为蓝本；双星色温合光下的熔岩与荒漠行星属物理推演。',
    };
  }
  if (sys === 'sirius' || /^(sirius|sir)/.test(key)) {
    return {
      scienceTier: 'inferred',
      scienceLabel: SCIENCE_TIERS.inferred.label,
      scienceNote: '天狼星 A/B（A1V 蓝白主序星 + 白矮星）为实测双星锚点；周边碳晶行星、环带巨星与冰卫属物理推演。',
    };
  }
  if (sys === 'vega' || /^vega/.test(key)) {
    return {
      scienceTier: 'inferred',
      scienceLabel: SCIENCE_TIERS.inferred.label,
      scienceNote: '织女星（A0V 快速自转主序星与实测尘埃盘）为实测主星锚点；热木星与外层巨行星属天体物理推演。',
    };
  }
  if (sys === 'betelgeuse' || /^bet-/.test(key)) {
    return {
      scienceTier: 'inferred',
      scienceLabel: SCIENCE_TIERS.inferred.label,
      scienceNote: '参宿四（M1-2 红超巨星）为实测恒星锚点；近轨炽热膨胀巨行星属红超巨星辐射环境物理推演。',
    };
  }

  // 兜底归入物理推演
  return {
    scienceTier: 'inferred',
    scienceLabel: SCIENCE_TIERS.inferred.label,
    scienceNote: SCIENCE_TIERS.inferred.summary,
  };
}
