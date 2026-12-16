export const TRAPPIST_ANALYSIS = 'https://doi.org/10.3847/PSJ/abd022';
export const TRAPPIST_ARCHIVE = 'https://exoplanetarchive.ipac.caltech.edu/overview/TRAPPIST-1';
export const TRAPPIST_WEBB = 'https://science.nasa.gov/mission/webb/science-overview/science-explainers/what-is-webb-revealing-about-the-trappist-1-system/';

// Agol et al. (2021) tables 2, 3, 5 and 6: representative fitted P,
// Rp/Rstar, impact parameter b/Rstar, Earth radii, and semi-major axis in AU.
const planets = {
  b: [1.510826, .0859, .095, 1.116, .01154,
    '最内侧岩质候选；韦布热相位曲线显示昼面热、夜面无显著红外信号，支持近乎无大气的深色岩面。没有观测到熔岩。',
    '熔岩裂隙与硫尘为游戏设定，不是观测结果。', 'https://doi.org/10.1038/s41550-026-02806-9'],
  c: [2.421937, .0844, .109, 1.097, .01580,
    '韦布的热相位曲线不支持浓厚的二氧化碳大气，仍允许薄大气或较亮的裸岩；未确认云层。',
    '游戏的浓云配色不代表现实。探索版未设 c，主星图可近轨。', 'https://doi.org/10.1038/s41550-026-02806-9'],
  d: [4.049219, .0606, .063, .788, .02227,
    '韦布透射谱未发现明确分子吸收；排除了多种无云或厚大气，仍不能排除很薄或有高空气溶胶的大气。',
    '暮光荒漠、绿洲和水汽均为游戏设定。', 'https://doi.org/10.3847/1538-4357/adf207'],
  e: [6.101013, .0708, .191, .920, .02925,
    '位于模型宜居带。初步韦布光谱允许裸岩或一些大气模型，并未证实大气或液态水。',
    '海洋、氮氧大气与 Eos 卫星为游戏设定。', 'https://doi.org/10.3847/2041-8213/adf62e'],
  f: [9.207540, .0804, .312, 1.045, .03849,
    '位于模型宜居带；韦布已观测凌星光谱，未证实地表、海洋或生命。温度不等于地表实测。',
    '眼球式冰海及开放水面为游戏设定。', 'https://doi.org/10.3847/1538-3881/ae990a'],
  g: [12.352446, .0869, .379, 1.129, .04683,
    '七颗已确认行星中半径最大，仍是地球尺度，体密度与岩质构成相容；未确认全球海洋或厚大气。',
    '深海、厚大气与 Glacies 卫星为游戏设定。', 'https://science.nasa.gov/exoplanet-catalog/trappist-1-g/'],
  h: [18.772866, .0581, .378, .755, .06189,
    '最外侧已确认的行星。韦布透射谱无明确大气吸收特征，排除了若干厚而清澈的大气模型；不等于确认裸岩。',
    '冰封地表和霜色为游戏设定。', 'https://doi.org/10.3847/1538-3881/aeb943'],
};
export const TRAPPIST_HOST = Object.freeze({
  key: 'star', name: 'TRAPPIST-1 主星', typeLabel: 'M8V 超冷红矮星',
  radiusSolar: .1192, effectiveTemperatureK: 2566, experiment: 'b',
  science: '约 0.12 倍太阳半径、有效温度约 2,566 K。其星斑与耀斑可影响透射谱；以 b 的凌星作观测示例。',
  illustrative: '暖红色、星斑形状与位置为示意，不是恒星表面实拍。外缘彗星为游戏设定。',
  source: TRAPPIST_WEBB,
});

export const TRAPPIST_PLANETS = Object.freeze(Object.fromEntries(Object.entries(planets).map(
  ([key, [periodDays, ratio, impact, earthRadii, semiMajorAU, science, illustrative, source]]) => [
    key, Object.freeze({ key, name: 'TRAPPIST-1 ' + key, typeLabel: '地球尺度行星',
      periodDays, ratio, impact, earthRadii, semiMajorAU, science, illustrative, source }),
  ],
)));
export const TRAPPIST_FICTION = Object.freeze({
  't1e-i': 'Eos〔虚构〕', 't1g-i': 'Glacies〔虚构〕', 'tr1-comet': '水瓶座外缘冰彗星〔虚构〕',
});

export function trappistObservationFor(id) {
  if (id === 'trappist-1-star' || id === 'tr1-star') return TRAPPIST_HOST;
  const key = /^(?:trappist-1|tr1-)([b-h])$/.exec(id ?? '')?.[1];
  return TRAPPIST_PLANETS[key] ?? null;
}

function circleOverlap(a, b, separation) {
  if (separation >= a + b) return 0;
  if (separation <= Math.abs(a - b)) return Math.PI * Math.min(a,b)**2;
  const d = separation, d2 = d*d, a2 = a*a, b2 = b*b;
  const clamp = v => Math.min(1,Math.max(-1,v));
  return a2 * Math.acos(clamp((d2+a2-b2)/(2*d*a)))
       + b2 * Math.acos(clamp((d2+b2-a2)/(2*d*b)))
       - .5 * Math.sqrt(Math.max(0,(-d+a+b)*(d+a-b)*(d-a+b)*(d+a+b)));
}

export const TRAPPIST_EXAMPLE_SPOT = Object.freeze({ x: .23, radius: .18, contrast: .55 });
// Simplified uniform disk and constant apparent transit chord. The demo puts
// one dark spot directly on whichever measured chord is being compared.
export function modelTrappistTransit(planet, x, useSpot = false) {
  const { ratio, impact } = planet;
  const spot = TRAPPIST_EXAMPLE_SPOT;
  const d = Math.hypot(x,impact);
  const normalBlocked = circleOverlap(1,ratio,d);
  const darkCovered = useSpot ? circleOverlap(spot.radius,ratio,Math.abs(x-spot.x)) : 0;
  const totalLight = Math.PI * (1 - (useSpot ? spot.contrast*spot.radius**2 : 0));
  return {
    x, ppm: 1e6 * (normalBlocked - spot.contrast*darkCovered) / totalLight,
    phase: d >= 1 + ratio ? '凌外' : d > 1-ratio ? (x<0 ? '入凌' : '出凌') : '盘内',
  };
}
