/**
 * Horizon II（ghalo-ii · 吸积尘环巨星外侧冰岩卫星）原生 07+09 真身球体模块
 *
 * 对标 NASA 新视野号（New Horizons 冥王星 / 冥卫一 Charon）× 黎明号（谷神星）× LRO 级
 * 殿堂实拍质感重铸（零纯灰铁球、零交叉锯齿黑缝、零大理石木纹波浪、零套皮）：
 * - 阳光下明亮通透、冷暖多矿物层次丰富：
 *   1. 明亮清冷的冰青银白/浅灰蓝水冰高地与平滑重塑冰原（呼应 #92b2c2 官方蓝灰基调，内藏极细腻冰对流多边形）；
 *   2. 母星金色吸积尘环沉降 + 黑洞高能辐射辐解甲烷形成的暖赤褐/古铜赭红托林高原与极区暗冠；
 *   3. 温润浅米灰/淡沙金风化过渡台地，自然衔接冷冰与暖托林，彻底告别单调纯灰；
 *   4. 单条宏伟不交叉的阶梯构造大裂谷（Serenity Chasma 级，两端自然收尾，无 V 字交叉线）；
 *   5. 4 代高锐度无缝 3D 撞击坑生态（高地密布、平滑冰原稀疏）+ 3 座中央峰阶梯大盆地与非对称微霜羽纹。
 */

import {
  createSeededNoiseTexture,
  CELESTIAL_LOCAL_VERTEX_GLSL,
} from '../../scene/celestial-primitives.js';
import { resolveStarSpectrumTint } from '../../scene/planetary-physics-model.js';

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-halo';
const BODY_ID = 'ghalo-ii';
const ROUTE_ID = 'atlas-orbit:ghalo-ii';

/**
 * 判断当前 07/09 目标是否为吸积尘环巨星的卫星 Horizon II（ghalo-ii）。
 */
export function isHorizonIIOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  const parentId = target.parentId ?? body.parentId;
  if (parentId != null && parentId !== PARENT_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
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
  vec2 a = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(a.r, a.g, f.z);
}

float fbm5(vec3 p) {
  float s = 0.0;
  float a = 0.50;
  for (int i = 0; i < 5; i++) {
    s += (n3(p) - 0.5) * a;
    p = R_N * p * 2.07 + vec3(9.4, 13.7, 5.1);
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
    p = R_N * p * 2.11 + vec3(6.2, 17.3, 11.9);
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

// 非均匀集群 × 非圆多边形折角 × 5 级退化破口/月牙残弧冰岩陨坑算法（彻底告别网格均匀完整圆环！）
vec4 sharpCraterShell(vec3 p, float density, float clusterMask, float warp) {
  vec3 baseCell = floor(p * density);
  vec4 sum = vec4(0.0);
  float spawnCut = mix(0.75, 0.28, sat(clusterMask));
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    vec3 offCell = vec3(mod(fi, 2.0), mod(floor(fi * 0.5), 2.0), floor(fi * 0.25));
    vec3 cell = baseCell + offCell;
    vec4 sv = hash4(cell);
    if (sv.w < spawnCut) continue;
    vec3 center = cell + 0.72 * (sv.xyz - 0.5);
    float rNorm = (sv.w - spawnCut) / max(1.0 - spawnCut, 0.05);
    float radius = 0.044 + 0.26 * spow(rNorm, 2.30);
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
    float polyWarp = 1.0
      + 0.076 * sin(5.0 * ang + ph) * smoothstep(0.08, 0.22, radius)
      + 0.054 * cos(3.0 * ang - ph * 1.4)
      + 0.042 * sin(2.0 * ang + sv.y * 6.283);
    float d = (sqrt(max(d2, 1e-8)) / (radius * polyWarp)) + 0.090 * warp;

    float age = sv.z;
    float isFresh = smoothstep(0.82, 0.98, age);
    float isMid = smoothstep(0.46, 0.82, age);
    float breachWave = 0.5 + 0.5 * cos(ang - sv.y * 6.283 + 0.60 * sin(2.0 * ang + ph));
    float breachCut = mix(0.66, 0.16, isMid);
    float rimIntact = mix(smoothstep(breachCut - 0.18, breachCut + 0.22, breachWave), 1.0, isFresh);

    float rimSharp = mix(3.4, 9.0, age);
    float bowl = (1.0 - smoothstep(mix(0.28, 0.45, age), 0.96, d)) * mix(0.28, 1.0, age);
    float rim = soft((d - 0.97) * rimSharp) * rimIntact * mix(0.32, 1.0, age);
    float peak = (rNorm > 0.52 && age > 0.58) ? soft(d * 5.0) * 0.36 * isMid : 0.0;
    float asymEjecta = smoothstep(0.25, 0.85, 0.5 + 0.5 * sin(ang * 2.0 + ph) + 0.4 * warp);
    float ejecta = (1.0 - smoothstep(0.92, 1.65, d)) * isFresh * asymEjecta;
    float h = (0.0034 * rim - 0.0062 * bowl + 0.0019 * peak) * (0.38 + 0.62 * rNorm) * (8.0 / density) * inf;
    sum.x += h;
    sum.y = max(sum.y, bowl * (0.38 + 0.40 * (1.0 - isFresh)) * inf);
    sum.z = max(sum.z, (rim * 0.78 + peak * 0.48) * smoothstep(0.50, 0.94, age) * inf);
    sum.w = max(sum.w, ejecta * inf);
  }
  return sum;
}

// 3D 冰原微对流多边形网络（类似冥王星斯普特尼克平原的细腻多边形冰块，绝不喧宾夺主）
float cryoPolygons(vec3 p, float scale) {
  vec3 fp = p * scale;
  vec3 i = floor(fp);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      for (int z = -1; z <= 1; z++) {
        vec3 nb = i + vec3(float(x), float(y), float(z));
        vec4 h = hash4(nb);
        vec3 pt = nb + 0.18 + 0.64 * h.xyz;
        float dd = dot(pt - fp, pt - fp);
        if (dd < d1) {
          d2 = d1;
          d1 = dd;
        } else if (dd < d2) {
          d2 = dd;
        }
      }
    }
  }
  float edge = sqrt(max(d2, 1e-6)) - sqrt(max(d1, 1e-6));
  return 1.0 - smoothstep(0.018, 0.095, edge);
}

// 完整 Horizon II 多矿物地貌模型（对标 LRO + 新视野号实拍密度）
// 返回 vec4(altitude, tholinDark, smoothIcePlain, brightFrost)
vec4 evalHorizonII(
  vec3 p,
  float pixel,
  out float canyonWall,
  out float canyonFloor,
  out float polyGroove,
  out float mineralOchre,
  out float pitDark
) {
  vec3 q = p + vec3(
    fbm5(p * 2.1 + vec3(3.4, 8.2, 5.1)),
    fbm5(p * 2.1 + vec3(17.1, 4.9, 12.6)),
    fbm5(p * 2.1 + vec3(8.5, 21.3, 2.7))
  ) * 0.30;
  float f1 = fbm5(q * 2.3 + vec3(6.1, 2.4, 9.8));
  float f2 = fbm5(q * 7.2 + f1 * 1.45 + vec3(14.2, 7.6, 3.3));
  float f3 = fbm5(p * 22.0 + f2 * 1.3 + vec3(24.1, 11.2, 18.4));

  // 1. 不对称宏大冷暖地质分区（参考新视野号冥王星/冥卫一实拍构图：彻底打破上下对称与纯灰！）
  // 1a) 年轻平滑冰青重塑大盆地（略偏左下方自然不对称，内部可见细腻冷蓝冰对流多边形纹！）
  vec3 basinC = normalize(vec3(-0.46, -0.14, 0.876));
  float bDist = length((p - basinC) * vec3(0.82, 1.08, 1.0)) + 0.18 * f1 + 0.055 * f2;
  float icePlain = 1.0 - smoothstep(0.20, 0.42, bDist);
  float plainRim = exp(-sq((bDist - 0.40) / 0.052)) * (0.55 + 0.45 * ridge4(p * 16.0 + f1));

  // 1b) 母星金色吸积尘环沉降 + 黑洞射线辐解形成的非对称暖赤褐/古铜托林暗陆与北偏东红冠（打破上下条带对称！）
  float northCap = smoothstep(0.36, 0.82, p.y * 0.84 + p.x * 0.42 + 0.28 * f1 + 0.10 * f2);
  float cthulhuPatch = smoothstep(0.22, 0.68, dot(q, normalize(vec3(0.76, -0.28, 0.58))) + 0.42 * f1 + 0.20 * f2)
    * smoothstep(-0.35, 0.35, -p.y + 0.32 * f1);
  float tholinRaw = sat(max(northCap * 0.90, cthulhuPatch * 0.94) + 0.26 * f2) * (1.0 - icePlain * 0.92);
  float tholinDark = smoothstep(0.26, 0.66, tholinRaw);

  // 1c) 中间过渡的温润浅米金/琥珀霜尘高地 + 冰青浅蓝冷高地交错
  mineralOchre = smoothstep(0.14, 0.64, tholinRaw + 0.28 * (f1 + 0.45) - 0.40 * icePlain);

  // 平滑冰原内部极细腻但清晰可辨的对流多边形冰槽
  float polyFade = 1.0 - smoothstep(0.0018, 0.0090, pixel);
  polyGroove = icePlain * cryoPolygons(p, 16.0) * polyFade;

  // 2. 单条斜向蜿蜒、宽窄错落、带自然分叉收尾的冰岩构造大裂谷（Serenity Chasma 级，绝不成平滑弧形微笑线！）
  vec3 cAxis = normalize(vec3(0.06, -0.02, 0.998));
  vec3 cE, cN;
  tangentFrame(cAxis, cE, cN);
  float cx = dot(p, cE);
  float cy = dot(p, cN);
  // 旋转 34° 斜向贯穿中纬，叠加多频构造扭折打破数学曲线感
  float sx = cx * 0.83 + cy * 0.56;
  float sy = -cx * 0.56 + cy * 0.83;
  float kink = 0.055 * f1 + 0.032 * f2 + 0.014 * f3 + 0.018 * (ridge4(p * 9.0 + 2.3) - 0.5);
  float reach = smoothstep(0.36, 0.68, dot(p, cAxis))
    * (1.0 - smoothstep(0.14, 0.42, abs(sx - 0.05) + 0.08 * f1))
    * (1.0 - smoothstep(0.22, 0.65, icePlain));
  float mainDist = abs(sy - 0.06 + kink);
  // 东端带一条短小的自然阶梯支岔
  float spurReach = reach * smoothstep(0.02, 0.18, sx) * (1.0 - smoothstep(0.22, 0.36, sx));
  float spurDist = abs(sy - 0.06 - 0.34 * max(0.0, sx - 0.02) + kink * 1.15);
  float widthMod = 0.45 + 0.95 * smoothstep(-0.22, 0.30, f2 + 0.3 * f1);
  float halfW = (0.0065 + 0.0115 * widthMod) + pixel * 0.75;
  float floorMain = reach * (1.0 - smoothstep(halfW * 0.32, halfW * 1.45, mainDist));
  float floorSpur = spurReach * (1.0 - smoothstep(halfW * 0.25, halfW * 0.95, spurDist)) * 0.82;
  canyonFloor = sat(max(floorMain, floorSpur));
  canyonWall = sat(
    reach * (soft((mainDist - halfW * 1.38) / (0.0065 + pixel * 0.7)) + 0.38 * soft((mainDist - halfW * 2.2) / 0.011))
    + spurReach * soft((spurDist - halfW * 0.98) / (0.0055 + pixel * 0.7)) * 0.72
  );

  // 3. 3 座高细节地标复杂大坑（中央峰 + 阶梯内崖 + 谷神星级年轻亮冰霜核心与非对称羽状尘丝！）
  float heroH = 0.0;
  float heroDark = 0.0;
  float heroBright = 0.0;
  vec3 heroes[3];
  heroes[0] = normalize(vec3(0.16, 0.24, 0.957));   // 东北托林高原年轻亮冰辐射大坑（暴露下方洁净蓝白水冰！）
  heroes[1] = normalize(vec3(-0.08, -0.34, 0.937)); // 南半球阶梯中央峰大坑
  heroes[2] = normalize(vec3(0.48, -0.06, 0.875));  // 东缘古老暗底大盆地
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec3 hc = heroes[i];
    float hr = (i == 0) ? 0.042 : ((i == 1) ? 0.056 : 0.068);
    vec3 dp = p - hc;
    float dist = length(dp);
    float s = dist / hr + 0.068 * f3;
    float bowl = 1.0 - smoothstep(0.42, 0.98, s);
    float terrace = soft((s - 0.80) * 14.0) * 0.34;
    float rim = soft((s - 1.00) * 8.6);
    float peak = (i < 2) ? soft(s * 5.6) * 0.56 : 0.0;
    heroH += hr * (0.036 * rim + 0.011 * terrace - 0.086 * bowl + 0.026 * peak);
    heroDark = max(heroDark, bowl * (i == 2 ? 0.95 : 0.55));
    heroBright = max(heroBright, (rim + peak * 0.72) * (i == 0 ? 1.0 : (i == 1 ? 0.62 : 0.28)));

    // 仅给最年轻的 0 号坑加上极自然非对称冰霜羽状射线（零车轮辐条！）
    if (i == 0 && dist > hr * 0.82 && dist < 0.72) {
      vec3 tang = dp - hc * dot(dp, hc);
      vec3 dirR = tang * inversesqrt(max(dot(tang, tang), 1e-6));
      float asymSector = smoothstep(0.24, 0.82, n3(dirR * 2.5 + vec3(4.1, 1.9, 6.2)));
      float rBroad = pow(sat(n3(dirR * 10.5 + 3.4)), 2.1);
      float rFil = pow(sat(n3(dirR * 38.0 + 7.2)), 2.0);
      float secDots = smoothstep(0.68, 0.92, n3(p * 82.0 + dirR * 5.0));
      float maxReach = 0.68 * (0.45 + 0.55 * asymSector);
      float falloff = smoothstep(hr * 0.82, hr * 1.32, dist) * (1.0 - smoothstep(hr * 1.4, maxReach, dist));
      float blanket = (1.0 - smoothstep(hr * 0.85, hr * 2.3, dist)) * 0.62;
      heroBright = max(heroBright, ((rBroad * 0.40 + rFil * 0.72 + secDots * 0.34) * asymSector * falloff + blanket) * 0.86);
    }
  }

  // 4. 非均匀集群 × 非圆多边形 × 5 级退化破口撞击坑 + 暗托林高原内部真实冰山脉与断块高低起伏！
  float clusterMacro = smoothstep(0.24, 0.78, fbm5(p * 2.8 + vec3(11.4, 7.2, 18.9)) + 0.52);
  float clusterLocal = smoothstep(0.28, 0.80, fbm5(p * 6.2 + vec3(5.3, 19.1, 8.4)) + 0.50);
  float cMask = sat(clusterMacro * 0.65 + clusterLocal * 0.45) * mix(1.0, 0.16, icePlain);
  vec4 c1 = sharpCraterShell(p, 7.8, cMask, f2);
  vec4 c2 = sharpCraterShell(p, 20.0, cMask * 1.12, f3) * (1.0 - smoothstep(0.0036, 0.014, pixel));
  vec4 c3 = sharpCraterShell(p, 46.0, clusterLocal * mix(1.0, 0.18, icePlain), f3) * (1.0 - smoothstep(0.0014, 0.0065, pixel)) * 0.88;
  vec4 cAll = c1 + c2 + c3;

  // 暗色托林高地内部同样具备高低错落的冰岩断块山脉（类似冥王星克苏鲁暗陆上的诺盖冰山链！）
  float darkIceRange = tholinDark * ridge4(q * 11.5 + f1 * 1.5) * smoothstep(0.25, 0.75, fbm5(q * 3.5 + 9.2) + 0.5);

  float h = (0.0046 * f1 + 0.0024 * f2 + 0.0012 * f3) * (1.0 - 0.76 * icePlain)
    + 0.0068 * darkIceRange
    - 0.0036 * icePlain + 0.0040 * plainRim - 0.0012 * polyGroove
    - 0.0115 * canyonFloor + 0.0046 * canyonWall
    + heroH + cAll.x * 1.24;

  pitDark = sat(cAll.y * 0.36 + heroDark * 0.56 + canyonFloor * 0.52);
  float brightFrost = sat(cAll.z * 0.46 + cAll.w * 0.58 + heroBright * 0.82 + canyonWall * 0.66 + plainRim * 0.22);
  return vec4(h, tholinDark, icePlain, brightFrost);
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

  float canyonWall, canyonFloor, polyGroove, mineralOchre, pitDark;
  vec4 h0 = evalHorizonII(p, pixel, canyonWall, canyonFloor, polyGroove, mineralOchre, pitDark);

  vec3 upRef = abs(p.y) < 0.91 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = max(0.0015, min(0.0038, pixel * 1.1));
  float d1, d2, d3, d4, d5;
  float h1 = evalHorizonII(normalize(p + t1 * eps), pixel, d1, d2, d3, d4, d5).x;
  float h2 = evalHorizonII(normalize(p + t2 * eps), pixel, d1, d2, d3, d4, d5).x;
  vec3 rawGrad = (t1 * (h1 - h0.x) + t2 * (h2 - h0.x)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.42) / gLen : vec3(0.0);
  // 真实太空光学：正午区干净展露冷暖色貌，晨昏斜光带刀刻般拉出山脊与残缺古坑浮雕
  float raking = mix(0.62, 2.35, 1.0 - smoothstep(0.03, 0.68, max(0.0, mu)));
  vec3 nDet = normalize(N - clampedGrad * 0.42 * raking);

  // 高频冰岩微砂颗粒（严格不进法线求导，按 fwidth 衰减）
  float crispSoil = n3(p * 44.0 + vec3(4.1, 8.7, 2.3)) * 0.52 + n3(p * 128.0) * 0.48 * detailFade;
  float micro = (n3(p * 88.0) - 0.5) * 0.52 + (n3(p * 220.0) - 0.5) * 0.48 * detailFade;

  float tholinDark = h0.y;
  float icePlain = h0.z;
  float brightFrost = h0.w;

  // ====== 殿堂级冷暖多矿物冰岩色板（对标新视野号冥王星/冥卫一与 ghalo-i 阳光通透度！） ======
  // 1) 主体冷蓝灰—银青冰岩高地（明亮通透，彻底告别死灰暗铁球！）
  vec3 iceRockMid   = vec3(0.30, 0.39, 0.48); // 清冷灰蓝冰岩基岩
  vec3 iceRockLight = vec3(0.54, 0.64, 0.72); // 明亮银青冰霜高地
  vec3 highland = mix(iceRockMid, iceRockLight, smoothstep(0.16, 0.84, 0.52 + (crispSoil - 0.5) * 0.58));

  // 2) 温润浅米金/琥珀霜尘过渡台地（受母星金色吸积尘环轻覆，阳光下极其通透有层次）
  vec3 warmDust = mix(vec3(0.48, 0.39, 0.30), vec3(0.68, 0.58, 0.46), smoothstep(0.20, 0.82, crispSoil));
  vec3 albedo = mix(highland, warmDust, mineralOchre * 0.56);

  // 3) 暖赤褐/古铜赭红托林沉积高原与极冠（类似冥卫一北极红帽 + 冥王星克苏鲁暗陆！）
  vec3 tholinDeep = vec3(0.14, 0.082, 0.064);
  vec3 tholinRust = vec3(0.32, 0.165, 0.112);
  vec3 tholinCol = mix(tholinDeep, tholinRust, smoothstep(0.18, 0.84, crispSoil + 0.15 * micro));
  albedo = mix(albedo, tholinCol, tholinDark * 0.86);

  // 4) 年轻平滑氮-水冰重塑大冰原（清澈冰青瓷白，带极细冷蓝多边形冰槽！）
  vec3 plainIce = mix(vec3(0.56, 0.69, 0.78), vec3(0.72, 0.80, 0.85), smoothstep(0.22, 0.82, crispSoil));
  plainIce = mix(plainIce, vec3(0.34, 0.48, 0.60), polyGroove * 0.58);
  albedo = mix(albedo, plainIce, icePlain * 0.90);

  // 5) 构造大裂谷暗底、老坑暗影与年轻撞击坑/裂谷崖壁暴露的璀璨冷蓝白新冰
  albedo *= 1.0 - 0.36 * pitDark;
  vec3 freshIce = vec3(0.76, 0.83, 0.88);
  albedo = mix(albedo, freshIce, sat(brightFrost * 0.78));
  albedo *= 0.88 + 0.24 * micro;

  // ====== 与 ghalo-i 同级的真实深空光度函数（阳光下明亮饱满通透、绝不发灰、绝不起雾！） ======
  float nl = max(0.0, dot(nDet, sun));
  float ls = nl / max(0.032, nl + nv);
  float oppSurge = 1.0 + 0.10 * spow(max(0.0, dot(sun, toEye)), 4.0);
  float direct = (0.48 * ls + 0.62 * nl) * oppSurge * smoothstep(-0.085, 0.035, mu);

  // 平滑年轻冰原与新鲜断崖带极细腻克制的水冰微晶反光（托林与尘区完全哑光）
  vec3 H = normalize(sun + toEye);
  float nh = max(0.0, dot(nDet, H));
  float iceGlint = 0.065 * spow(nh, 72.0) * sat(icePlain * 0.8 + canyonWall * 0.6) * smoothstep(0.04, 0.28, mu);

  // 黑洞吸积盘暖金光谱柔和调制（既呼应 BH 星系又完整保留冷冰青与暖托林的鲜明冷暖反差！）
  vec3 starCol = mix(vec3(1.0), uStarTint, 0.42);
  vec3 col = albedo * starCol * (direct * 1.16 + vec3(0.0024, 0.0028, 0.0036))
    + vec3(0.78, 0.88, 0.96) * starCol * iceGlint;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Horizon II (ghalo-ii) 原生 07/09 真身球体 */
export function createHorizonIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createHorizonIIOrbitGlobe: invalid radius ${radius}`);
  }

  const noiseTex = createSeededNoiseTexture(THREE, 0x49c38e4);
  const starTintHex = resolveStarSpectrumTint('BH');

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uStarTint: { value: new THREE.Color(starTintHex) },
    },
    vertexShader: CELESTIAL_LOCAL_VERTEX_GLSL,
    fragmentShader: FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(radius, 128, 92);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ghalo-ii-native-globe';
  mesh.userData = {
    horizonIINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
    starSpectralClass: 'BH',
    starTint: starTintHex,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    noiseTex.dispose();
  });

  return mesh;
}
