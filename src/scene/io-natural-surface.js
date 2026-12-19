export const IO_RADIUS_KM = 1821.5;
export const IO_PELE = Object.freeze({ latitude: -18.71, longitudeWest: 255.28, plumeHeightKm: 300, falloutRadiusKm: 650 });
export const IO_PILLAN = Object.freeze({ latitude: -12.30, longitudeWest: 243.29, darkDepositRadiusKm: 200 });

// Absence of metadata is not proof of Sol. Only the caller that owns the
// atlas catalog or its selected route can establish that provenance.
export function isSolarIo(moon, {target, system, parent, parentId, procedural=false, canonical=false} = {}) {
  if (moon?.id !== 'io' || (target?.id != null && target.id !== moon.id)
      || procedural || moon.procedural || target?.procedural || system?.procedural || parent?.procedural) return false;
  const systems=[moon.systemId,target?.systemId,system?.id,parent?.systemId];
  const parents=[moon.parentId,target?.parentId,parentId,parent?.id];
  if (systems.some(id=>id != null && id !== 'sol')
      || parents.some(id=>id != null && id !== 'jupiter')) return false;
  return canonical || (systems.includes('sol') && parents.includes('jupiter'));
}

export function ioDirection({latitude,longitudeWest}) {
  const y=latitude*Math.PI/180, east=-longitudeWest*Math.PI/180;
  return [Math.cos(y)*Math.cos(east),Math.sin(y),Math.cos(y)*Math.sin(east)];
}
const glVec = place => 'vec3('+ioDirection(place).map(n=>n.toFixed(8)).join(',')+')';
const cord = km => (2*Math.sin(km/(2*IO_RADIUS_KM))).toFixed(8);

// 额外真实伽利略/朱诺号标志性火山地标（覆盖正反各经度）
const IO_LOKI = { latitude: 13.0, longitudeWest: 308.8 };
const IO_PROMETHEUS = { latitude: -1.5, longitudeWest: 153.9 };
const IO_TVASHTAR = { latitude: 62.8, longitudeWest: 123.5 };
const IO_AMIRANI = { latitude: 24.5, longitudeWest: 114.7 };
const IO_CULANN = { latitude: -20.2, longitudeWest: 160.2 };
const IO_RA_PATERA = { latitude: -8.7, longitudeWest: 324.7 };
const IO_MARDUK = { latitude: -29.3, longitudeWest: 209.7 };
const IO_MASUBI = { latitude: -49.6, longitudeWest: 56.2 };
const IO_ZAMAMA = { latitude: 18.4, longitudeWest: 172.6 };
const IO_CHAAC = { latitude: 11.9, longitudeWest: 157.4 };
const IO_BABBAR = { latitude: -39.8, longitudeWest: 272.0 };
const IO_KANEHEKILI = { latitude: -18.2, longitudeWest: 33.6 };
const IO_GISH_BAR = { latitude: 16.2, longitudeWest: 90.3 };

// Observed landmark dimensions and locations, with authored material/relief.
export const ioNaturalSurface = /* glsl */ `
float ioFbm(vec3 p) {
  float a = noise3(p);
  float b = noise3(p * 2.07 + vec3(4.3, 1.9, 6.1));
  float c = noise3(p * 4.31 + vec3(2.7, 8.4, 3.5));
  float d = noise3(p * 8.93 + vec3(6.9, 3.1, 7.2));
  return a * 0.50 + b * 0.27 + c * 0.15 + d * 0.08;
}

void ioCaldera(vec3 p, vec3 site, float rad, float haloRad, float warp,
               vec3 haloCol, float haloStr, vec3 flowCol, float hotWeight,
               inout vec3 albedo, inout float height, inout float lava) {
  vec3 dvec = p - site;
  float dist = length(dvec);
  if (dist > haloRad * 1.45) return;
  float ang = noise3(p * 21.0 + site * 13.7) - 0.5;
  float lobe = noise3(p * 9.5 + site * 7.3) - 0.5;
  float r = dist + (ang * 0.24 + lobe * 0.36) * rad * warp;

  // 外围二氧化硫霜 / 橙红硫磺羽流沉积晕
  float halo = (1.0 - smoothstep(rad * 1.15, haloRad, r)) * smoothstep(rad * 0.65, rad * 1.45, r);
  float haloBreak = mix(0.48, 1.0, smoothstep(0.18, 0.78, noise3(p * 14.0 + site * 5.1)));
  albedo = mix(albedo, haloCol, clamp(halo * haloStr * haloBreak, 0.0, 0.88));

  // 放射状暗色熔岩流叶（类似 Ra Patera / Culann / Prometheus）
  float streak = smoothstep(0.56, 0.84, noise3(normalize(dvec + 1e-4) * 5.2 + p * 8.5 + site * 4.0));
  float flow = (1.0 - smoothstep(rad * 0.72, rad * 2.35, r)) * streak;
  albedo = mix(albedo, flowCol, clamp(flow * 0.78, 0.0, 0.82));

  // 深陷破火山口暗黑硅酸盐熔岩湖 + 陡壁坑缘
  float floorMask = 1.0 - smoothstep(rad * 0.55, rad * 1.04, r);
  float rimMask = (1.0 - smoothstep(0.0, rad * 0.42, abs(r - rad * 1.06)));
  vec3 calderaRock = mix(vec3(0.045, 0.036, 0.032), flowCol * 0.85, clamp(ang + 0.5, 0.0, 1.0));
  albedo = mix(albedo, calderaRock, floorMask * 0.92);
  albedo *= (1.0 + rimMask * 0.12);

  height += rimMask * 0.095 - floorMask * 0.145 - flow * 0.032;
  float hotCore = (1.0 - smoothstep(rad * 0.12, rad * 0.55, r)) * hotWeight;
  lava = max(lava, hotCore);
}

void ioSurface(vec3 p, out vec3 albedo, out float height, out float lava) {
  vec3 pele = ${glVec(IO_PELE)};
  vec3 pillan = ${glVec(IO_PILLAN)};
  float pixel = length(fwidth(p));
  float microVis = 1.0 - smoothstep(.0025,.012,pixel);

  // 多尺度域扭曲：形成朱诺号实拍般的硫磺黄/霜白/赤褐/橄榄绿熔岩平原拼接
  vec3 qWarp = vec3(
    noise3(p * 2.9 + vec3(1.7, 5.2, 3.1)) - 0.5,
    noise3(p * 2.9 + vec3(8.3, 2.1, 6.4)) - 0.5,
    noise3(p * 2.9 + vec3(4.6, 7.9, 1.3)) - 0.5
  );
  float macro = ioFbm(p * 2.35 + qWarp * 0.85);
  float terrain = noise3(p * 4.25 + qWarp * 1.15 + vec3(7.1, 3.3, 1.6));
  float small = noise3(p * 15.5 + 1.85 * terrain + qWarp * 0.55);
  float stipple = noise3(p * 46.0 + small * 2.6);
  float rough = noise3(p * 118.0 + terrain * 5.5);
  float grain = (rough - 0.5) * microVis;

  // 构造断块山脉（Boosaule / Haemus Montes 风格高耸脊线）
  float mtnField = 1.0 - abs(noise3(p * 5.8 + qWarp * 1.1 + vec3(11.2, 3.7, 8.9)) * 2.0 - 1.0);
  float mtnMask = smoothstep(0.58, 0.86, noise3(p * 2.7 + vec3(3.4, 9.1, 2.2)));
  float mountains = mtnField * mtnField * mtnMask;

  float latitude = smoothstep(0.42, 0.96, abs(p.y));
  float dusty = 0.56 * macro + 0.30 * terrain + 0.14 * small;

  // 朱诺号 & 伽利略号实拍级色板：暗赭极冠 + 明硫磺黄 + 暖橙褐 + 淡霜白 SO2 + 橄榄绿斑块
  vec3 sulfurBright = vec3(0.79, 0.63, 0.19);
  vec3 sulfurWarm   = vec3(0.66, 0.38, 0.11);
  vec3 polarOchre   = vec3(0.36, 0.21, 0.10);
  vec3 frostPale    = vec3(0.88, 0.84, 0.68);
  vec3 olivePlains  = vec3(0.47, 0.45, 0.21);

  vec3 baseSulfur = mix(sulfurWarm, sulfurBright, smoothstep(0.32, 0.72, macro + 0.22 * (small - 0.5)));
  baseSulfur = mix(baseSulfur, polarOchre, latitude * (0.58 + 0.25 * (1.0 - terrain)));

  // 局部橄榄绿/暗黄绿含硫老熔岩平原
  float olivePatch = smoothstep(0.56, 0.80, noise3(p * 3.6 + qWarp * 1.3 + vec3(14.1, 2.8, 5.4))) * (1.0 - latitude * 0.65);
  baseSulfur = mix(baseSulfur, olivePlains, olivePatch * 0.58);

  // 大片二氧化硫霜白沉积区（不均匀破碎边缘）
  float coldFrost = smoothstep(0.50, 0.74, dusty + 0.08 * (1.0 - latitude) + 0.10 * (small - 0.5));
  albedo = mix(baseSulfur, frostPale, coldFrost * 0.76);

  // 细碎硫斑与微颗粒对比
  float mottling = 0.78 + 0.24 * small + 0.14 * (stipple - 0.5) + 0.065 * grain;
  albedo *= mottling;
  // 构造山脉向阳坡略显浅灰褐基岩
  albedo = mix(albedo, vec3(0.42, 0.33, 0.22), mountains * 0.42);

  // 全球散布中小破火山口（细胞哈希分布，保证每个半球都有丰富火山麻点）
  vec3 cp = p * 9.5 + qWarp * 0.35;
  vec3 ci = floor(cp);
  vec3 cf = fract(cp) - 0.5;
  float hCell = fract(sin(dot(ci, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  vec3 cOff = (fract(hCell * vec3(13.7, 29.3, 47.9)) - 0.5) * 0.44;
  float cDist = length(cf - cOff);
  float cRad = 0.075 + 0.11 * fract(hCell * 71.3);
  float hasPit = step(0.46, hCell);
  float pitFloor = (1.0 - smoothstep(cRad * 0.55, cRad, cDist)) * hasPit;
  float pitHalo  = (1.0 - smoothstep(cRad, cRad * 2.25, cDist)) * hasPit * (1.0 - pitFloor);
  vec3 pitHaloCol = mix(vec3(0.76, 0.44, 0.13), vec3(0.86, 0.82, 0.62), fract(hCell * 19.1));
  albedo = mix(albedo, pitHaloCol, pitHalo * 0.38);
  albedo = mix(albedo, vec3(0.075, 0.055, 0.042), pitFloor * 0.86);

  height = 0.19 * macro + 0.11 * terrain + 0.042 * small + 0.016 * stipple + 0.010 * grain
         + 0.24 * mountains - 0.095 * pitFloor;
  lava = 0.0;

  // 布置全球真实伽利略/朱诺号火山群
  // 1. Loki Patera（标志性马蹄形暗黑熔岩湖 + 明黄霜缘）
  {
    vec3 loki = ${glVec(IO_LOKI)};
    vec3 dl = p - loki;
    float dLoki = length(dl);
    float island = 1.0 - smoothstep(0.024, 0.052, length(dl - vec3(0.012, -0.008, 0.015)));
    float lake = (1.0 - smoothstep(0.068, 0.112, dLoki + (small - 0.5) * 0.028)) * (1.0 - island * 0.82);
    float lokiHalo = (1.0 - smoothstep(0.10, 0.28, dLoki + (terrain - 0.5) * 0.06)) * (1.0 - lake);
    albedo = mix(albedo, vec3(0.84, 0.78, 0.52), lokiHalo * 0.48);
    albedo = mix(albedo, vec3(0.042, 0.036, 0.034), lake * 0.94);
    height -= lake * 0.135;
    lava = max(lava, lake * 0.38 * (1.0 - smoothstep(0.003, 0.012, pixel)));
  }

  // 2. Prometheus、Tvashtar、Amirani、Culann、Ra Patera、Marduk、Masubi、Zamama、Chaac、Babbar、Kanehekili、Gish Bar
  ioCaldera(p, ${glVec(IO_PROMETHEUS)}, 0.048, 0.24, 1.25, vec3(0.89, 0.85, 0.72), 0.72, vec3(0.11, 0.075, 0.052), 0.26, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_TVASHTAR)},   0.064, 0.30, 1.10, vec3(0.56, 0.20, 0.09), 0.76, vec3(0.08, 0.052, 0.040), 0.42, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_AMIRANI)},    0.045, 0.21, 1.30, vec3(0.85, 0.78, 0.54), 0.58, vec3(0.13, 0.085, 0.055), 0.22, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_CULANN)},     0.044, 0.22, 1.15, vec3(0.58, 0.26, 0.10), 0.68, vec3(0.19, 0.24, 0.11),  0.18, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_RA_PATERA)},  0.042, 0.23, 1.35, vec3(0.78, 0.46, 0.14), 0.65, vec3(0.18, 0.095, 0.050), 0.20, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_MARDUK)},     0.046, 0.24, 1.20, vec3(0.62, 0.22, 0.09), 0.70, vec3(0.10, 0.065, 0.045), 0.25, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_MASUBI)},     0.050, 0.25, 1.15, vec3(0.87, 0.83, 0.68), 0.66, vec3(0.10, 0.068, 0.048), 0.20, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_ZAMAMA)},     0.036, 0.18, 1.20, vec3(0.86, 0.80, 0.60), 0.60, vec3(0.12, 0.075, 0.048), 0.18, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_CHAAC)},      0.048, 0.17, 1.10, vec3(0.46, 0.48, 0.24), 0.62, vec3(0.13, 0.14, 0.085),  0.14, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_BABBAR)},     0.042, 0.20, 1.20, vec3(0.72, 0.36, 0.12), 0.60, vec3(0.11, 0.072, 0.048), 0.18, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_KANEHEKILI)}, 0.044, 0.22, 1.25, vec3(0.82, 0.64, 0.24), 0.58, vec3(0.09, 0.058, 0.042), 0.24, albedo, height, lava);
  ioCaldera(p, ${glVec(IO_GISH_BAR)},   0.052, 0.22, 1.18, vec3(0.70, 0.34, 0.12), 0.64, vec3(0.09, 0.060, 0.044), 0.28, albedo, height, lava);

  // Broad sulfurous fallout ring with an uneven soft edge (Pele).
  vec3 dp = p-pele;
  float b = dp.y+.28*dp.x;
  float offsetRadius = length(dp+vec3(.023,.050,.014));
  float fallout = ${cord(IO_PELE.falloutRadiusKm)} + .16*b + (small-.5)*.075 + (stipple-.5)*.030;
  float around = abs(offsetRadius-fallout);
  float innerFallout = 1.-smoothstep(.045,.126,around);
  float redRim = 1.-smoothstep(.014,.057,around);
  float breaks = mix(.40,.98,smoothstep(.18,.77,small+.20*stipple));
  vec3 sulfurRed = mix(vec3(.395,.123,.063),vec3(.64,.244,.095),smoothstep(.15,.89,stipple+.16*grain));
  albedo = mix(albedo,mix(vec3(.59,.29,.11),sulfurRed,.54),innerFallout * .52);
  albedo = mix(albedo,sulfurRed,redRim*breaks*.85);

  // Dark lobed deposits and compact paterae (Pillan).
  vec3 dq = p-pillan;
  float q = length(dq + vec3(.024,-.006,.026)*smoothstep(.27,.59,stipple));
  float dist = length(dp);
  float core = 1.-smoothstep(.005,.018,dist+.003*(small-.5));
  float dark = 1.-smoothstep(.027,${cord(IO_PILLAN.darkDepositRadiusKm)}+.023,
    q + (small-.48)*.048 + (stipple-.5)*.036);
  float lavaChannel = 1.-smoothstep(.004,.020,abs(dq.y+.46*dq.x+.018*small));
  dark = min(.96,dark*(.86+.21*lavaChannel+.15*stipple));
  float localPaterae = (1.-smoothstep(.012,.063,abs(stipple-.50))) *
    smoothstep(.67,.82,noise3(p*23.0 + 6.1)) * .56;
  vec3 rock = mix(vec3(.065,.047,.037),vec3(.183,.113,.064),small);
  albedo = mix(albedo,rock,max(max(dark,core*.89),localPaterae));

  height += -0.058 * core - 0.042 * dark;
  float peleGlow = 1.-smoothstep(.0023,.0075,dist);
  float pillanGlow = 1.-smoothstep(.0016,.005,q);
  lava = max(lava, max(peleGlow, pillanGlow*.56)) * (1.-smoothstep(.003,.011,pixel));
}
`;
