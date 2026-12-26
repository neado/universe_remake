/**
 * 聚能熔岩前哨星（dyson-relay-inner · Helios-IX F2V 戴森内轨炙烤岩质行星）原生 07+09 真身球体模块
 *
 * V4 深度行星地质与太空遥感算法革新（全面落实 `docs/CELESTIAL_MODELING_STANDARD.md`）：
 * - 非均匀集群 × 非圆多边形折角 × 5 级退化破口/月牙残弧陨坑谱系（彻底告别“网格均匀完整圆环”）：
 *   仅 ~12% 极年轻坑保持锐利完整缘，绝大多数中老坑呈多边形圆钝、被熔岩/风沙切出大缺口的破口弧或半埋幽灵月牙；
 * - 打破“深色=低平”的机械绑定：暗青黑曜玄武省内部兼具隆起的暗色玄武盾高原（类似火星大瑟提斯）、
 *   多期熔岩流阶梯台地高差、熔岩沟谷与刺破暗海的古铜古陆孤峰（Kipuka 岛山）；
 * - 色貌同源四大地形骨架：弧形造山褶皱山脉链 × 暖琥珀风雕雅丹/河道盆地 × 高低错落玄武省 × 雁列阶梯古裂谷与盾火山；
 * - 真实太空光学：正午区通透展露多矿物色貌与宏观板块，晨昏低掠带如刀刻般显露山脉、阶梯台地与古坑浮雕，全星岩石零塑料高光。
 */

import {
  createSeededNoiseTexture,
  CELESTIAL_LOCAL_VERTEX_GLSL,
} from '../../scene/celestial-primitives.js';
import { resolveStarSpectrumTint } from '../../scene/planetary-physics-model.js';
import { createFeatheredAtmosphereMesh } from '../../scene/planetary-physics-engine.js';

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-relay-inner';
const ROUTE_ID = 'atlas-orbit:dyson-relay-inner';

export function isDysonRelayInnerOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && !target.isMoon && !body.isMoon
    && !target.isStar && !body.isStar
    && target.parentId == null && body.parentId == null
    && !target.procedural && !body.procedural
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform float uWeatherTime;
uniform vec3 uStarTint;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

float sq(float x) { return x * x; }
float soft(float x) { return exp(-x * x); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

const mat3 R_N = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + i.z * vec2(37.0, 17.0) + f.xy;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

float fbm5(vec3 p) {
  float s = 0.0;
  float a = 0.50;
  for (int i = 0; i < 5; i++) {
    s += (n3(p) - 0.5) * a;
    p = R_N * p * 2.07 + vec3(11.4, 7.9, 15.3);
    a *= 0.50;
  }
  return s;
}

float ridge4(vec3 p) {
  float s = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    float v = 1.0 - abs(2.0 * n3(p) - 1.0);
    s += v * v * a;
    p = R_N * p * 2.10 + vec3(5.8, 16.4, 9.2);
    a *= 0.48;
  }
  return s;
}

// 侵蚀尖脊造山山脉（主脊陡峭、次级支脉与宽缓山谷交错）
float erodedMountainChain(vec3 p) {
  float s = 0.0;
  float a = 0.54;
  float weight = 1.0;
  for (int i = 0; i < 4; i++) {
    float v = 1.0 - abs(2.0 * n3(p) - 1.0);
    v = v * v * weight;
    weight = clamp(v * 1.65, 0.18, 1.0);
    s += v * a;
    p = R_N * p * 2.14 + vec3(7.3, 14.9, 3.8);
    a *= 0.48;
  }
  return s;
}

vec4 hash4(vec3 cell) {
  vec4 h = fract(cell.xyzx * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  h += dot(h, h.wzxy + 33.33);
  return fract((h.xxyz + h.yzzw) * h.zywx);
}

void tangentFrame(vec3 p, out vec3 east, out vec3 north) {
  vec3 up = abs(p.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  east = normalize(cross(up, p));
  north = cross(p, east);
}

// 真实非均匀集群 × 非圆多边形折角 × 5 级破口/半埋月牙退化陨坑算法
// 彻底消灭“网格均匀撒胡椒面”与“个个完整数学正圆环”！
vec4 realisticCraterField(vec3 p, float density, float clusterMask, float warp) {
  vec3 baseCell = floor(p * density);
  vec4 sum = vec4(0.0);
  // 随集群浓度大幅调节生成阈值：空旷区极稀疏、集群区局部成团！
  float spawnCut = mix(0.76, 0.30, sat(clusterMask));
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    vec3 offCell = vec3(mod(fi, 2.0), mod(floor(fi * 0.5), 2.0), floor(fi * 0.25));
    vec3 cell = baseCell + offCell;
    vec4 sv = hash4(cell);
    if (sv.w < spawnCut) continue;

    // 增大格内偏移打破规则格距
    vec3 center = cell + 0.72 * (sv.xyz - 0.5);
    float rNorm = (sv.w - spawnCut) / max(1.0 - spawnCut, 0.05);
    // 强幂律尺寸分布（大量小坑 + 极少数大坑，打破尺寸趋同！）
    float radius = 0.042 + 0.27 * spow(rNorm, 2.35);

    vec3 delta = center - p * density;
    float off = dot(p, delta);
    if (abs(off) > 0.28) continue;
    vec3 tang = delta - p * off;
    float d2 = dot(tang, tang);
    if (d2 > 2.8 * radius * radius) continue;

    float inf = 1.0 - smoothstep(0.10, 0.28, abs(off));
    vec3 cEast, cNorth;
    tangentFrame(p, cEast, cNorth);
    float ang = atan(dot(tang, cNorth), dot(tang, cEast) + 1e-6);
    float ph = sv.x * 6.283;

    // 1) 非圆多边形轮廓（受地下构造节理控制呈圆角五/六边形/略椭圆，绝非死正圆！）
    float polyWarp = 1.0
      + 0.078 * sin(5.0 * ang + ph) * smoothstep(0.08, 0.22, radius)
      + 0.058 * cos(3.0 * ang - ph * 1.4)
      + 0.045 * sin(2.0 * ang + sv.y * 6.283);
    float d = (sqrt(max(d2, 1e-8)) / (radius * polyWarp)) + 0.095 * warp;

    // 2) 五级退化与破口残弧（age = 0 极古老浅洼/半埋月牙 -> age = 1 极少数年轻完整锐坑！）
    float age = sv.z; // 0..1，越大越年轻
    float isFresh = smoothstep(0.82, 0.98, age);
    float isMid = smoothstep(0.45, 0.82, age);
    // 方位角侵蚀破口：中老坑有 1–2 处明显坍塌/熔岩掩埋大缺口（只留 120°–250° 月牙残弧！）
    float breachAngle = sv.y * 6.283;
    float breachWave = 0.5 + 0.5 * cos(ang - breachAngle + 0.65 * sin(2.0 * ang + ph));
    float breachCut = mix(0.68, 0.16, isMid); // 老坑缺口极大，中年坑局部缺口
    float rimIntact = mix(smoothstep(breachCut - 0.18, breachCut + 0.22, breachWave), 1.0, isFresh);

    // 3) 按年龄控制形态锐度：老坑浅平宽缓、仅少数年轻坑深锐带中央峰与亮喷出物
    float rimSharp = mix(3.4, 9.2, age);
    float depthScale = mix(0.26, 1.0, age);
    float bowl = (1.0 - smoothstep(mix(0.28, 0.46, age), 0.96, d)) * depthScale;
    float rim = soft((d - 0.97) * rimSharp) * rimIntact * mix(0.32, 1.0, age);
    float peak = (rNorm > 0.52 && age > 0.58) ? soft(d * 5.0) * 0.38 * isMid : 0.0;
    // 只有最年轻的极少数坑带非对称喷出物斑
    float asymEjecta = smoothstep(0.25, 0.85, 0.5 + 0.5 * sin(ang * 2.0 + ph) + 0.4 * warp);
    float ejecta = (1.0 - smoothstep(0.92, 1.65, d)) * isFresh * asymEjecta;

    float h = (0.0032 * rim - 0.0054 * bowl + 0.0018 * peak) * (0.38 + 0.62 * rNorm) * (8.0 / density) * inf;
    sum.x += h;
    sum.y = max(sum.y, bowl * (0.35 + 0.40 * (1.0 - isFresh)) * inf);
    sum.z = max(sum.z, (rim * 0.72 + peak * 0.44) * smoothstep(0.52, 0.95, age) * inf);
    sum.w = max(sum.w, ejecta * inf);
  }
  return sum;
}

// 完整「色貌同源 + 高低错落暗区 + 破损多边形坑」地貌评估
vec4 evalDysonRelay(
  vec3 p,
  float pixel,
  out float basinMask,
  out float yardangFlow,
  out float basaltTerrace,
  out float riftFloor,
  out float riftShoulder,
  out float lavaHeat,
  out float freshEjecta
) {
  vec3 q1 = p + vec3(
    fbm5(p * 1.85 + vec3(6.2, 11.4, 3.8)),
    fbm5(p * 1.85 + vec3(19.1, 4.7, 15.2)),
    fbm5(p * 1.85 + vec3(8.5, 22.3, 9.6))
  ) * 0.40;
  vec3 q = q1 + vec3(
    fbm5(q1 * 4.4 + vec3(14.2, 5.1, 8.9)),
    fbm5(q1 * 4.4 + vec3(3.7, 18.6, 12.4)),
    fbm5(q1 * 4.4 + vec3(25.1, 9.3, 4.2))
  ) * 0.14;

  float f1 = fbm5(q * 2.2 + vec3(3.1, 9.4, 5.2));
  float f2 = fbm5(q * 6.8 + f1 * 1.45 + vec3(16.2, 4.8, 12.1));
  float f3 = fbm5(p * 22.0 + f2 * 1.3 + vec3(7.4, 19.6, 26.3));

  // ===== 地质区 A：深青黑 / 紫灰黑曜玄武省（打破“暗=死平”！兼具暗色高耸玄武盾高原 + 多期阶梯熔岩台地 + 穿出暗海的亮古陆孤峰！） =====
  float spineBias = 0.24 * sin(q1.y * 2.4 + q1.x * 1.7 - 0.5) - 0.16 * q1.y;
  float mareRaw = (f1 + 0.5) * 0.68 + f2 * 0.30 + f3 * 0.08 + spineBias;
  float obsidianBase = smoothstep(0.49, 0.63, mareRaw);
  // 刺破暗玄武海的古老亮色孤峰/岛山（Kipuka：如月球雨海孤山 Mons Piton！）
  float kipuka = obsidianBase * smoothstep(0.68, 0.84, ridge4(q * 7.5 + vec3(2.4, 9.1, 5.3)));
  float obsidian = sat(obsidianBase * (1.0 - kipuka * 0.92));

  // 暗区内部真正的高低起伏：
  // 1) 暗色高耸玄武盾高原（类似火星大瑟提斯暗高原！）与暗色沉降盆地并存
  float darkPlateau = obsidian * smoothstep(-0.18, 0.42, fbm5(q * 3.1 + vec3(14.0, 2.2, 8.5)) + 0.32 * f2);
  // 2) 多期熔岩流层叠的高低阶梯台地（Flow Terraces）与压实皱脊（Wrinkle Ridges）
  float flowPhase = fract(mareRaw * 6.5 + 0.35 * f2);
  float flowStep = smoothstep(0.42, 0.56, flowPhase);
  float wrinkle = (1.0 - smoothstep(0.002, 0.017, abs(flowPhase - 0.5))) * obsidian;
  // 3) 暗色高原上的玄武断崖与深切熔岩沟谷
  float darkRidge = erodedMountainChain(q * 9.8 + vec3(5.2, 11.1, 3.4)) * darkPlateau;
  float darkChannel = (1.0 - smoothstep(0.003, 0.016 + pixel, abs(fbm5(q * 5.6 + vec3(8.1, 17.4, 2.2))))) * obsidian;
  float coastScarp = exp(-sq((mareRaw - 0.51) / 0.032)) * (0.55 + 0.45 * ridge4(p * 16.0 + f1));
  basaltTerrace = sat(darkPlateau * 0.55 + wrinkle * 0.72 + flowStep * 0.30 * obsidian + coastScarp * 0.45);

  // ===== 地质区 B：深赤铁 / 古铜色板块汇聚造山山脉带（弧形/线性褶皱山链、分支支脉、宽缓山谷） =====
  float orogenLineA = abs(dot(q1, normalize(vec3(0.54, 0.68, -0.49))) + 0.12 + 0.16 * f1);
  float orogenLineB = abs(dot(q1, normalize(vec3(-0.74, 0.36, 0.57))) - 0.18 + 0.14 * f2);
  float coastalBelt = exp(-sq((mareRaw - 0.42) / 0.11));
  float mtnBelt = sat(max(max(exp(-sq(orogenLineA * 4.2)), exp(-sq(orogenLineB * 4.8)) * 0.90), coastalBelt * 0.72)) * (1.0 - obsidian * 0.92);
  float mtnDetail = erodedMountainChain(q * 11.0 + f1 * 1.6);
  float mtnFineGully = erodedMountainChain(p * 26.0 + f2 * 1.4) * (1.0 - smoothstep(0.0018, 0.0085, pixel));
  float mtnHeight = mtnBelt * (0.40 + 0.60 * mtnDetail) + mtnBelt * mtnFineGully * 0.26 + kipuka * 0.68;
  float valleyGully = mtnBelt * (1.0 - smoothstep(0.18, 0.66, mtnDetail));

  // ===== 地质区 C：暖琥珀 / 沙金风雕火山灰盆地（宽阔低盆 + 顺风雅丹脊 + 干涸熔岩河道） =====
  basinMask = sat((1.0 - obsidian) * (1.0 - smoothstep(0.28, 0.66, mtnBelt)) * smoothstep(-0.22, 0.28, -f1 + 0.25 * f2 + 0.18));
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = atan(p.z, p.x);
  vec3 yCoord = vec3(lon * 3.8 + lat * 2.4, lat * 32.0 - lon * 8.5, 2.7);
  float yardang = (0.5 + 0.5 * sin(yCoord.y + f2 * 4.5)) * smoothstep(0.32, 0.78, n3(yCoord * 0.65 + 4.1));
  float rilleDist = abs(fbm5(q * 4.8 + vec3(19.2, 3.4, 8.7)) + 0.18 * f3);
  float rille = (1.0 - smoothstep(0.002, 0.015 + pixel, rilleDist)) * basinMask;
  yardangFlow = sat(yardang * basinMask * 0.72 + rille * 0.85);

  // ===== 地质区 D：雁列错位阶梯古裂谷（old rift）+ 4 座宽缓盾火山 =====
  vec3 rAxis = normalize(vec3(0.04, 0.02, 0.999));
  vec3 rE, rN;
  tangentFrame(rAxis, rE, rN);
  float rx = dot(p, rE);
  float ry = dot(p, rN);
  float sx = rx * 0.88 - ry * 0.47;
  float sy = rx * 0.47 + ry * 0.88;
  float kink = 0.064 * f1 + 0.036 * f2 + 0.014 * f3 + 0.018 * (ridge4(p * 9.0 + 4.1) - 0.5);
  float rReach = smoothstep(0.28, 0.64, dot(p, rAxis))
    * (1.0 - smoothstep(0.22, 0.52, abs(sx - 0.02) + 0.08 * f1));
  float mainDist = abs(sy - 0.04 + kink);
  float spurReach = rReach * smoothstep(0.04, 0.20, sx) * (1.0 - smoothstep(0.26, 0.42, sx));
  float spurDist = abs(sy - 0.04 + 0.36 * max(0.0, sx - 0.04) + kink * 1.12);

  float wMod = 0.45 + 0.95 * smoothstep(-0.22, 0.32, f2 + 0.28 * f1);
  float rHalf = (0.0068 + 0.0110 * wMod) + pixel * 0.75;
  float flMain = rReach * (1.0 - smoothstep(rHalf * 0.30, rHalf * 1.48, mainDist));
  float flSpur = spurReach * (1.0 - smoothstep(rHalf * 0.25, rHalf * 0.95, spurDist)) * 0.82;
  riftFloor = sat(max(flMain, flSpur));
  riftShoulder = sat(
    rReach * (soft((mainDist - rHalf * 1.44) / (0.0080 + pixel * 0.7)) + 0.44 * soft((mainDist - rHalf * 2.38) / 0.013))
    + spurReach * soft((spurDist - rHalf * 1.00) / (0.0060 + pixel * 0.7)) * 0.75
  );
  float seamBeads = smoothstep(0.58, 0.88, n3(p * 24.0 + f2 * 2.2));
  float seamHot = rReach * (1.0 - smoothstep(0.0008, 0.0072 + pixel * 0.8, mainDist)) * seamBeads;
  float spurHot = spurReach * (1.0 - smoothstep(0.0006, 0.0052 + pixel * 0.7, spurDist)) * seamBeads * 0.78;

  // 4 座宽缓盾火山与嵌套破火山口
  float vShield = 0.0;
  float vCaldera = 0.0;
  float vHot = 0.0;
  vec3 vents[4];
  vents[0] = normalize(vec3(-0.24, 0.14, 0.960));
  vents[1] = normalize(vec3(0.24, -0.24, 0.940));
  vents[2] = normalize(vec3(0.60, 0.16, 0.784));
  vents[3] = normalize(vec3(0.70, -0.34, 0.628));
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec3 vc = vents[i];
    float vd = length(p - vc);
    float vr = 0.044 + 0.012 * mod(fi, 2.0);
    if (vd < vr * 4.4) {
      float radFlow = ridge4(p * 20.0 + f2 * 1.8 + fi * 3.7);
      float slope = (1.0 - smoothstep(vr * 0.45, vr * 3.2, vd + 0.018 * f2)) * (0.76 + 0.24 * radFlow);
      float cald = 1.0 - smoothstep(vr * 0.16, vr * 0.52, vd + 0.006 * f3);
      float rim = soft((vd / vr - 0.54) * 6.8);
      vShield = max(vShield, slope * 0.78 + rim * 0.54);
      vCaldera = max(vCaldera, cald);
      float coreHot = (1.0 - smoothstep(vr * 0.08, vr * 0.36, vd + 0.005 * f3))
        * smoothstep(0.24, 0.78, n3(p * 40.0 + f2 * 2.0 + fi * 6.1));
      vHot = max(vHot, coreHot);
    }
  }
  float crackField = ridge4(q * 15.0 + 3.4) * n3(p * 26.0 + 8.1);
  float nightVents = smoothstep(0.60, 0.86, crackField) * (0.35 + 0.65 * obsidian) * 0.78;
  lavaHeat = sat(max(max(vHot, max(seamHot, spurHot) * 0.90), nightVents * 0.68));

  // ===== 地质区 E：1 座巨型半埋残缺古盆地（尺度跨度 > 25×！）+ 非均匀集群 5 级退化多边形陨坑 =====
  vec3 giantC = normalize(vec3(-0.34, 0.42, 0.841));
  vec3 gDp = p - giantC;
  float gDist = length(gDp);
  float giantH = 0.0;
  float giantRimBright = 0.0;
  if (gDist < 0.36) {
    float gs = gDist / 0.165 + 0.08 * f2;
    // 巨盆南侧被后来熔岩/风沙掩埋缺口，只留北西半环山脉！
    float gArc = smoothstep(-0.20, 0.45, gDp.y - 0.35 * gDp.x + 0.14 * f1);
    float gRing = soft((gs - 0.96) * 7.5) * gArc;
    float gBowl = (1.0 - smoothstep(0.35, 0.92, gs)) * 0.55;
    giantH = 0.0065 * gRing - 0.0038 * gBowl;
    giantRimBright = gRing * 0.48;
  }

  // 非均匀撞击集群包络：形成明显的密集撞击带与大片干净空旷区（绝不均匀撒胡椒面！）
  float clusterMacro = smoothstep(0.24, 0.78, fbm5(p * 2.7 + vec3(15.2, 6.4, 21.8)) + 0.52);
  float clusterLocal = smoothstep(0.28, 0.80, fbm5(p * 6.4 + vec3(4.1, 18.7, 9.3)) + 0.50);
  float cMask = sat(clusterMacro * 0.65 + clusterLocal * 0.45) * mix(1.0, 0.32, obsidian) * (1.0 - 0.56 * mtnBelt);

  vec4 c1 = realisticCraterField(p, 7.6, cMask, f2);
  vec4 c2 = realisticCraterField(p, 19.5, cMask * 1.12, f3) * (1.0 - smoothstep(0.0034, 0.0135, pixel));
  vec4 c3 = realisticCraterField(p, 44.0, clusterLocal * mix(1.0, 0.35, obsidian), f3) * (1.0 - smoothstep(0.0013, 0.0062, pixel)) * 0.84;
  vec4 cAll = c1 + c2 + c3;

  // ===== 合成高度场：深色区内部同样高低错落（暗高原 + 阶梯流 + 熔岩谷 + 亮孤峰）！ =====
  float darkRelief = obsidian * (-0.0036 + 0.0078 * darkPlateau + 0.0052 * darkRidge + 0.0018 * flowStep + 0.0022 * wrinkle - 0.0032 * darkChannel);
  float h = (0.0036 * f1 + 0.0018 * f2 + 0.0008 * f3) * (1.0 - 0.70 * obsidian)
    + darkRelief
    + 0.0038 * coastScarp
    + 0.0116 * mtnHeight
    + 0.0016 * yardang * basinMask - 0.0034 * rille
    + 0.0082 * vShield - 0.0060 * vCaldera
    - 0.0115 * riftFloor + 0.0048 * riftShoulder
    + giantH + cAll.x * 1.14;

  freshEjecta = sat(cAll.z * 0.52 + cAll.w * 0.58 + giantRimBright + riftShoulder * 0.44 + coastScarp * 0.28);
  float cavityAO = sat(valleyGully * 0.44 + darkChannel * 0.46 + cAll.y * 0.36 + vCaldera * 0.84 + riftFloor * 0.70 + rille * 0.55);
  return vec4(h, obsidian, mtnHeight, cavityAO);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalEye);
  float pixel = length(fwidth(p)) * 0.5;
  float detailFade = 1.0 - smoothstep(0.0010, 0.0066, pixel);
  float mu = dot(N, sun);
  float nv = max(0.015, dot(N, toEye));

  float basinMask, yardangFlow, basaltTerrace, riftFloor, riftShoulder, lavaHeat, freshEjecta;
  vec4 d0 = evalDysonRelay(p, pixel, basinMask, yardangFlow, basaltTerrace, riftFloor, riftShoulder, lavaHeat, freshEjecta);

  vec3 upRef = abs(p.y) < 0.91 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = max(0.0015, min(0.0038, pixel * 1.08));
  float e1, e2, e3, e4, e5, e6, e7;
  float h1 = evalDysonRelay(normalize(p + t1 * eps), pixel, e1, e2, e3, e4, e5, e6, e7).x;
  float h2 = evalDysonRelay(normalize(p + t2 * eps), pixel, e1, e2, e3, e4, e5, e6, e7).x;
  vec3 rawGrad = (t1 * (h1 - d0.x) + t2 * (h2 - d0.x)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.48) / gLen : vec3(0.0);
  float slopeMask = sat(gLen * 2.2);

  // 真实太空光学：正午直射区法线影克制通透（重点展露色貌与宏观板块），晨昏低掠带充分拉出山脉与玄武阶梯浮雕！
  float raking = mix(0.62, 2.38, 1.0 - smoothstep(0.03, 0.68, max(0.0, mu)));
  vec3 nDet = normalize(N - clampedGrad * 0.44 * raking);

  float crispSoil = n3(p * 44.0 + vec3(5.2, 11.4, 3.8)) * 0.52 + n3(p * 132.0) * 0.48 * detailFade;
  float micro = (n3(p * 90.0) - 0.5) * 0.50 + (n3(p * 230.0) - 0.5) * 0.50 * detailFade;

  float obsidian = d0.y;
  float mtnHeight = d0.z;
  float cavityAO = d0.w;

  // ====== 「色貌同源」干燥多矿物色板 ======
  vec3 mtnValley = vec3(0.24, 0.105, 0.075);
  vec3 mtnSlope  = vec3(0.48, 0.245, 0.150);
  vec3 mtnPeak   = vec3(0.68, 0.50, 0.36);
  vec3 mtnCol = mix(mtnValley, mtnSlope, smoothstep(0.14, 0.62, mtnHeight + 0.16 * crispSoil));
  mtnCol = mix(mtnCol, mtnPeak, smoothstep(0.55, 0.94, mtnHeight + 0.18 * slopeMask) * 0.75);

  vec3 uplandCol = mix(vec3(0.38, 0.19, 0.125), vec3(0.56, 0.31, 0.195), smoothstep(0.16, 0.84, crispSoil));
  vec3 basinCol  = mix(vec3(0.62, 0.42, 0.26), vec3(0.76, 0.58, 0.38), smoothstep(0.22, 0.82, yardangFlow * 0.65 + crispSoil * 0.35));

  // 深色玄武省内部亦随海拔、多期台地与皱脊呈现丰富暗青/紫灰/冷铁灰层次（非一整块平灰！）
  vec3 obsDeep  = vec3(0.085, 0.105, 0.140);
  vec3 obsMid   = vec3(0.165, 0.160, 0.205);
  vec3 obsHigh  = vec3(0.27, 0.275, 0.32);
  vec3 obsidianCol = mix(obsDeep, obsMid, smoothstep(0.18, 0.78, crispSoil * 0.45 + basaltTerrace * 0.55));
  obsidianCol = mix(obsidianCol, obsHigh, sat(basaltTerrace * 0.65 + slopeMask * 0.22));

  vec3 albedo = mix(uplandCol, basinCol, basinMask * 0.85);
  albedo = mix(albedo, mtnCol, smoothstep(0.08, 0.56, mtnHeight) * 0.92);
  albedo = mix(albedo, obsidianCol, obsidian * 0.94);

  albedo *= 1.0 - 0.44 * cavityAO;
  vec3 freshRock = mix(vec3(0.66, 0.56, 0.46), vec3(0.78, 0.70, 0.58), crispSoil);
  albedo = mix(albedo, freshRock, sat(freshEjecta * 0.54 + slopeMask * 0.12));
  albedo *= 0.84 + 0.32 * micro;

  // ====== 干燥粗糙岩石漫反射（零塑料镜面高光） ======
  float day = smoothstep(-0.085, 0.045, mu);
  float nl = max(0.0, dot(nDet, sun));
  float ls = nl / max(0.032, nl + nv);
  float oppSurge = 1.0 + 0.08 * spow(max(0.0, dot(sun, toEye)), 4.0);
  float direct = (0.46 * ls + 0.62 * nl) * oppSurge * day;

  vec3 litSurf = albedo * uStarTint * (direct * 1.18 + vec3(0.0022, 0.0024, 0.0030));

  // ====== 昼面克制、晨昏与夜面锐利星火热流 ======
  float pulse = 0.94 + 0.06 * sin(uWeatherTime * 1.5 + crispSoil * 6.0);
  float nightBoost = mix(0.42, 2.55, 1.0 - smoothstep(-0.18, 0.24, mu));
  vec3 lavaLow  = vec3(0.95, 0.16, 0.03);
  vec3 lavaMid  = vec3(2.25, 0.64, 0.09);
  vec3 lavaCore = vec3(2.95, 2.10, 1.05);
  vec3 heatCol = mix(lavaLow, lavaMid, smoothstep(0.16, 0.70, lavaHeat));
  heatCol = mix(heatCol, lavaCore, smoothstep(0.70, 0.95, lavaHeat));
  vec3 thermal = heatCol * spow(lavaHeat, 1.28) * nightBoost * pulse;

  float rim = spow(1.0 - nv, 4.2);
  float twilight = exp(-sq((mu + 0.02) / 0.15));
  vec3 thinAir = mix(vec3(0.84, 0.60, 0.38), vec3(0.94, 0.44, 0.18), twilight * 0.70)
    * rim * (0.006 + 0.13 * day + 0.13 * twilight);

  vec3 col = litSurf + thermal + thinAir;
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 聚能熔岩前哨星 (dyson-relay-inner) 原生 07/09 真身球体 */
export function createDysonRelayInnerOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createDysonRelayInnerOrbitGlobe: invalid radius ${radius}`);
  }

  const noiseTex = createSeededNoiseTexture(THREE, 0x44595249);
  const starTintHex = resolveStarSpectrumTint('F');
  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uWeatherTime: sharedWeatherTime,
      uStarTint: { value: new THREE.Color(starTintHex) },
    },
    vertexShader: CELESTIAL_LOCAL_VERTEX_GLSL,
    fragmentShader: FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(radius, 128, 92);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'dyson-relay-inner-native-globe';
  mesh.userData = {
    dysonRelayInnerNativeOrbit: true,
    nativeTrueFormGlobe: true,
    starSpectralClass: 'F',
    starTint: starTintHex,
  };

  const atmo = createFeatheredAtmosphereMesh(THREE, radius, {
    color: '#dca874',
    sunsetColor: '#e4642a',
    starSpectralClass: 'F',
    intensity: 0.15,
    thicknessRatio: 1.038,
    name: 'dyson-relay-inner-atmosphere',
  });
  mesh.add(atmo);

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    noiseTex.dispose();
  });

  return mesh;
}
