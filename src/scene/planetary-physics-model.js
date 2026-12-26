/**
 * NASA 轨道遥感级行星形成、演化与大气化学物理耦合求解器（Planetary Physics Model）
 *
 * 覆盖固体行星与气态/冰巨星的统一物理推导：
 *  - 固体行星：半径/重力均衡（太空尺度曲率衰减）、板块运动、宇宙尘埃风化、撞击保留年龄、
 *    大气压与风沙/降雨侵蚀、火山排气与平流层灰霾、冰壳重塑修复、元素矿物组成与主星光谱。
 *  - 气态/冰巨星：质量/引力、自转周期（Rhines 尺度决定急流带数）、形成演化路径、
 *    元素组成（H2/He/CH4/NH3/H2S/H2O/Silicate/Alkali/Tholin）、平衡温度与内热（Sudarsky 光谱分类）。
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const STAR_SPECTRA = Object.freeze({
  O: '#bfd9ff',
  B: '#cee3ff',
  A: '#e2efff',
  F: '#f6faff',
  G: '#fff9ee',
  K: '#ffdfb8',
  M: '#ffc292',
  PSR: '#9edcff',
  SNR: '#a4e4ff',
  BH: '#ffdcb5',
});

export function resolveStarSpectrumTint(spectralClass = 'G') {
  const key = String(spectralClass || 'G').trim().toUpperCase();
  if (STAR_SPECTRA[key]) return STAR_SPECTRA[key];
  const head = key[0];
  return STAR_SPECTRA[head] || STAR_SPECTRA.G;
}

/**
 * 固体行星 / 卫星物理演化耦合求解器
 */
export function resolveSolidPlanetPhysics(profile = {}) {
  const radiusKm = Math.max(150, Number(profile.radiusKm ?? 3400));
  const gravityG = Math.max(0.03, Number(profile.gravityG ?? 0.65));
  const ageGyr = Math.max(0.05, Number(profile.ageGyr ?? 4.2));
  const atmoPressure = Math.max(0, Number(profile.atmospherePressure ?? 0.0));
  const tectonicActivity = clamp(Number(profile.tectonicActivity ?? 0.0), 0, 1);
  const volcanism = clamp(Number(profile.volcanism ?? 0.0), 0, 1);
  const rainfall = clamp(Number(profile.rainfall ?? 0.0), 0, 1);
  const liquidCoverage = clamp(Number(profile.liquidCoverage ?? 0.0), 0, 0.95);
  const iceCoverage = clamp(Number(profile.iceCoverage ?? 0.0), 0, 1);
  const windErosion = clamp(Number(profile.windErosion ?? Math.min(1, atmoPressure * 1.4)), 0, 1);
  const tidalHeating = clamp(Number(profile.tidalHeating ?? 0.0), 0, 1);
  const insolation = Math.max(0.01, Number(profile.insolation ?? 1.0));
  const resurfacingRate = clamp(
    Number(profile.resurfacingRate ?? (0.52 * tectonicActivity + 0.62 * volcanism + 0.68 * tidalHeating + 0.45 * rainfall)),
    0,
    1,
  );

  // 宇宙尘埃与太空风化覆层（无气、静态、古老天体尘埃最厚）
  const atmoShield = Math.min(1, atmoPressure / 0.12);
  const dustBlanket = clamp(
    (1 - 0.90 * atmoShield) * (1 - 0.84 * resurfacingRate) * Math.min(1, ageGyr / 3.6),
    0,
    1,
  );

  // 宏观侵蚀平滑系数
  const erosionSmooth = clamp(
    0.34 * windErosion + 0.44 * rainfall + 0.32 * tectonicActivity + 0.28 * volcanism + 0.48 * tidalHeating,
    0,
    1,
  );

  // 小行星陨石撞击保留年龄（大气烧蚀 + 地表修复 + 液海覆盖自动衰减）
  const impactRetention = clamp(
    (1 - Math.min(0.96, atmoPressure * 1.55))
      * (1 - 0.88 * resurfacingRate)
      * (1 - 0.95 * liquidCoverage)
      * Math.min(1, ageGyr / 3.0),
    0,
    1,
  );

  // 太空尺度高差与曲率衰减预算（重力均衡：绝不把“面对面看石头”的高度贴到行星上）
  const isostasy = 1 / Math.sqrt(Math.max(0.28, (gravityG * radiusKm) / 1737));
  const orbitalRelief = clamp(
    0.165 * isostasy * (1 - 0.56 * erosionSmooth) * Number(profile.reliefMultiplier ?? 1.0),
    0.016,
    0.26,
  );

  // 大气光学空气透视与火山平流层灰霾
  const aerialHaze = clamp(Math.pow(Math.min(2.5, atmoPressure), 0.55) * 0.24, 0, 0.48);
  const volcanicHaze = clamp(volcanism * Math.pow(Math.max(0.02, atmoPressure + 0.16 * volcanism), 0.42) * 0.52, 0, 0.65);

  return {
    radiusKm,
    gravityG,
    ageGyr,
    atmoPressure,
    tectonicActivity,
    volcanism,
    rainfall,
    liquidCoverage,
    iceCoverage,
    windErosion,
    tidalHeating,
    insolation,
    resurfacingRate,
    dustBlanket,
    erosionSmooth,
    impactRetention,
    orbitalRelief,
    aerialHaze,
    volcanicHaze,
    starSpectralClass: String(profile.starSpectralClass || 'G').toUpperCase(),
    starTint: resolveStarSpectrumTint(profile.starSpectralClass),
    chemistry: {
      waterIce: clamp(Number(profile.chemistry?.waterIce ?? 0.0), 0, 1),
      hydratedSalts: clamp(Number(profile.chemistry?.hydratedSalts ?? 0.0), 0, 1),
      ironOxide: clamp(Number(profile.chemistry?.ironOxide ?? 0.0), 0, 1),
      sulfur: clamp(Number(profile.chemistry?.sulfur ?? 0.0), 0, 1),
      tholin: clamp(Number(profile.chemistry?.tholin ?? 0.0), 0, 1),
      carbon: clamp(Number(profile.chemistry?.carbon ?? 0.0), 0, 1),
    },
  };
}

/**
 * 气态/冰巨星形成演化、元素组成、光谱与流体动力学耦合求解器
 * 融合 Rhines 急流带尺度定理 + Sudarsky 光谱分类 + 多层垂直凝结云物理
 */
export function resolveGasGiantPhysics(profile = {}) {
  const massEarth = Math.max(2, Number(profile.massEarth ?? 17));
  const radiusKm = Math.max(8000, Number(profile.radiusKm ?? 24600));
  const gravityG = Math.max(0.4, Number(profile.gravityG ?? 1.15));
  const rotationHours = Math.max(4, Number(profile.rotationHours ?? 16.1));
  const eqTempK = Math.max(30, Number(profile.equilibriumTempK ?? 72));
  const internalHeat = clamp(Number(profile.internalHeatFlux ?? 0.55), 0, 1);
  const metallicity = Math.max(0.5, Number(profile.metallicitySolar ?? 20)); // 木星~3, 土星~10, 海王星~60
  const formation = profile.formation ?? (eqTempK > 750 ? 'migrated-hot' : metallicity > 18 ? 'ice-giant-core' : 'core-accretion-cold');

  const elements = {
    CH4: clamp(Number(profile.elements?.CH4 ?? (formation === 'ice-giant-core' ? 0.85 : 0.15)), 0, 1),
    NH3: clamp(Number(profile.elements?.NH3 ?? (eqTempK < 170 && formation === 'core-accretion-cold' ? 0.85 : 0.12)), 0, 1),
    H2S: clamp(Number(profile.elements?.H2S ?? 0.35), 0, 1),
    H2O: clamp(Number(profile.elements?.H2O ?? (eqTempK >= 160 && eqTempK <= 380 ? 0.82 : 0.25)), 0, 1),
    silicate: clamp(Number(profile.elements?.silicate ?? (eqTempK > 850 ? 0.88 : 0.0)), 0, 1),
    alkali: clamp(Number(profile.elements?.alkali ?? (eqTempK > 550 ? 0.72 : 0.0)), 0, 1),
    tholin: clamp(Number(profile.elements?.tholin ?? 0.15), 0, 1),
  };

  // Sudarsky 光谱分类自动判定
  let sudarskyClass = 'ice-methane';
  if (formation === 'ice-giant-core' || (elements.CH4 > 0.65 && eqTempK < 130)) {
    sudarskyClass = 'ice-methane';
  } else if (eqTempK > 850 || elements.silicate > 0.5) {
    sudarskyClass = 'class-V-silicate';
  } else if (eqTempK > 450 || elements.alkali > 0.5) {
    sudarskyClass = 'class-III-clear';
  } else if (eqTempK > 165 || elements.H2O > 0.6) {
    sudarskyClass = 'class-II-water';
  } else {
    sudarskyClass = gravityG > 1.65 ? 'class-I-jovian' : 'class-I-saturnian';
  }

  // Rhines 尺度：自转越快、重力越强，纬向喷流带数越多且越锐利；内热越高，对流涡丝与高空冰晶卷云越丰富
  const spinFactor = clamp(18 / rotationHours, 0.35, 2.2);
  const gravFactor = clamp(Math.sqrt(gravityG / 1.1), 0.65, 1.8);
  const rawJets = sudarskyClass === 'ice-methane'
    ? 4.5 + 3.5 * internalHeat
    : sudarskyClass === 'class-V-silicate'
      ? 3.8 + 2.5 * spinFactor
      : 6.5 * spinFactor * gravFactor;
  const jetBandCount = clamp(rawJets, 3.2, 22.0);

  // 扁率由自转与重力物理决定
  const oblate = clamp(1 - 0.068 * Math.pow(10 / rotationHours, 1.4) / Math.max(0.6, gravityG * 0.7), 0.89, 0.99);

  // 高空光化学雾霾厚度（高金属度/土星型/冰巨星雾霾更柔润，降低硬边缘）
  const hazeDepth = clamp(
    0.22 + 0.32 * elements.tholin + (sudarskyClass === 'ice-methane' ? 0.28 : 0.0) + (sudarskyClass === 'class-I-saturnian' ? 0.24 : 0.0),
    0.12,
    0.85,
  );

  // 流体云层现象强度（彻底告别古早平铺贴图）
  const khShear = clamp(0.28 + 0.45 * internalHeat + 0.22 * (spinFactor - 0.6), 0.15, 0.95);
  const cirrusIntensity = clamp(
    (sudarskyClass === 'ice-methane' ? 0.52 + 0.42 * internalHeat : 0.30 + 0.35 * elements.NH3 + 0.35 * elements.H2O),
    0.10,
    0.95,
  );
  const ovalChainStrength = clamp(
    sudarskyClass === 'ice-methane' ? 0.22 * internalHeat : 0.35 + 0.40 * internalHeat * (gravityG > 1.3 ? 1.0 : 0.5),
    0.0,
    0.88,
  );
  const nightThermal = clamp(eqTempK > 700 ? (eqTempK - 650) / 700 : 0.0, 0.0, 0.95);

  return {
    massEarth,
    radiusKm,
    gravityG,
    rotationHours,
    eqTempK,
    internalHeat,
    metallicity,
    formation,
    elements,
    sudarskyClass,
    jetBandCount,
    oblate,
    hazeDepth,
    khShear,
    cirrusIntensity,
    ovalChainStrength,
    nightThermal,
    starSpectralClass: String(profile.starSpectralClass || 'G').toUpperCase(),
    starTint: resolveStarSpectrumTint(profile.starSpectralClass),
  };
}
