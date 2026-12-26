/**
 * NASA / ESA / JAXA 轨道遥感大片级 5 大固体行星地表与耦合大气规范库（V3）
 *
 * 五大科学地表与大气耦合规范：
 *  0 · nasa-living-earth        ：Himawari-8 / Blue Marble 2012 级——宝石蓝深海+珊瑚绿松石浅海群岛+精致大洲雪脉+锐利立体 6 大云层环流+璀璨蓝宝石瑞利边缘光+夜面都市脉络
 *  1 · nasa-volcanic-atmosphere ：超级地质火山世界——盾状火山放射熔岩流+阶梯构造深裂谷+破火山口/裂谷底炽热熔岩湖+多彩玄武/古铜/硫磺矿物高原+幽灵坑+半透明飘逸高空烟羽与火山霞光
 *  2 · nasa-lunar-regolith      ：NASA LRO + 辉夜姬 + 嫦娥号集大成月球——东方海级多环撞击盆地+富钛冷蓝/低钛暖褐月海色差+月海皱脊与月溪+幽灵坑+中央峰阶梯大坑+4代锐利密坑+非对称羽状第谷长射线
 *  3 · nasa-icy-cryotectonics   ：NASA Galileo / Juno 增强自然色冰卫——冷冰瓷白×湖蓝新冰×暖赤赭盐矿脉+3世代错落扇贝摆线双脊+破碎浮冰混沌原+透镜体底辟群+双多环冰星芒坑+微弱冰羽雾晕
 *  4 · nasa-mars-arid           ：NASA Viking / MRO / 希望号 / 哈勃巅峰火星——暖金杏高原×冷青紫玄武大瑟提斯暗区+希腊霜盆+4000km水手谷+塔尔西斯火山列+螺旋极帽与极地沙丘海+区域沙尘暴+蓝白水冰云与冷蓝暮光
 */

import { getSharedNoiseBytes } from './celestial-primitives.js';
import { resolveSolidPlanetPhysics } from './planetary-physics-model.js';
import { createFeatheredAtmosphereMesh } from './planetary-physics-engine.js';
import { createPhotorealSolidWorld } from './photoreal-solid-worlds.js';

function createSurfaceNoiseTex(THREE, seed) {
  const bytes = getSharedNoiseBytes(seed);
  const tex = new THREE.DataTexture(bytes.slice(), 256, 256, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const NASA_VERTEX = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);
  vec3 ax = normalize(modelMatrix[0].xyz);
  vec3 ay = normalize(modelMatrix[1].xyz);
  vec3 az = normalize(modelMatrix[2].xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - wp.xyz;
  vLocalEye = vec3(dot(toEye, ax), dot(toEye, ay), dot(toEye, az));
  float lLen = length(uLight);
  vec3 lw = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lw, ax), dot(lw, ay), dot(lw, az)));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const NASA_COMMON_GLSL = /* glsl */ `
float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

const mat3 N_ROT = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

float sn3(sampler2D tex, vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + i.z * vec2(37.0, 17.0) + f.xy;
  vec2 rg = texture2D(tex, (uv + 0.5) / 256.0).rg;
  return mix(rg.r, rg.g, f.z);
}

float sFbm5(sampler2D tex, vec3 p) {
  float s = 0.0;
  float a = 0.50;
  for (int i = 0; i < 5; i++) {
    s += (sn3(tex, p) - 0.5) * a;
    p = N_ROT * p * 2.07 + vec3(9.4, 13.7, 5.1);
    a *= 0.50;
  }
  return s;
}

float sRidge4(sampler2D tex, vec3 p) {
  float s = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    float v = 1.0 - abs(2.0 * sn3(tex, p) - 1.0);
    s += v * v * a;
    p = N_ROT * p * 2.11 + vec3(6.2, 17.3, 11.9);
    a *= 0.48;
  }
  return s;
}

vec4 sHash4(vec3 cell) {
  vec4 h = fract(cell.xyzx * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  h += dot(h, h.wzxy + 33.33);
  return fract((h.xxyz + h.yzzw) * h.zywx);
}

void tangentFrame(vec3 p, out vec3 east, out vec3 north) {
  vec3 up = abs(p.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  east = normalize(cross(up, p));
  north = cross(p, east);
}

// NASA LRO 级高锐度多代重叠撞击坑（无位运算，返回 vec4(height, bowlShade, rimAlbedo, freshRay)）
vec4 sharpCraterShell(sampler2D tex, vec3 p, float density, float warp, float softness) {
  vec3 baseCell = floor(p * density);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    vec3 offCell = vec3(mod(fi, 2.0), mod(floor(fi * 0.5), 2.0), floor(fi * 0.25));
    vec3 cell = baseCell + offCell;
    vec4 sv = sHash4(cell);
    if (sv.w < 0.22) continue;
    vec3 center = cell + 0.48 * (sv.xyz - 0.5);
    float rNorm = (sv.w - 0.22) / 0.78;
    float radius = 0.060 + 0.24 * rNorm * rNorm;
    vec3 delta = center - p * density;
    float off = dot(p, delta);
    if (abs(off) > 0.26) continue;
    vec3 tang = delta - p * off;
    if (dot(tang, tang) > 2.6 * radius * radius) continue;
    float inf = 1.0 - smoothstep(0.10, 0.26, abs(off));
    float x = length(tang) / radius + 0.092 * warp;
    float ageSoft = softness * mix(0.20, 1.0, fract(sv.x * 13.7));
    float bowl = 1.0 - smoothstep(0.40 - 0.14 * ageSoft, 0.99, x);
    float rimW = mix(9.2, 4.4, ageSoft);
    float rim = exp(-sq((x - 1.0) * rimW)) * (1.0 - 0.40 * ageSoft);
    float fresh = smoothstep(0.80, 0.99, sv.w) * (1.0 - 0.60 * ageSoft);
    float rayNoise = sn3(tex, normalize(tang + vec3(1e-5)) * 14.0 + cell * 2.1);
    float ejecta = (1.0 - smoothstep(0.95, 2.25, x)) * fresh * (0.45 + 0.55 * rayNoise);
    float h = radius * (0.038 * rim - 0.108 * bowl) / density;
    sum += vec4(h, bowl * (0.55 + 0.45 * (1.0 - ageSoft)), rim * (0.48 + 0.52 * fresh), ejecta) * inf;
  }
  return sum;
}

// 冰卫非规则局部扇贝摆线双脊弧（短长错落、自然起止、可多层叠加而不成死板网格）
vec3 cycloidIceBand(sampler2D tex, vec3 p, vec3 axis, float freq, float phase, float width, float pixel, float continuity) {
  vec3 ax = normalize(axis);
  vec3 eAxis = normalize(cross(abs(ax.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), ax));
  vec3 nAxis = cross(ax, eAxis);
  float lat = dot(p, ax);
  float az = atan(dot(p, nAxis), dot(p, eAxis));
  // 真实木卫二潮汐应力扇贝摆线弧（每段弯曲尖锐转折）
  float cyc = abs(sin(az * 4.8 + phase * 2.1)) * 0.19;
  float wander = (sn3(tex, p * 4.5 + phase) - 0.5) * 0.28 + (sn3(tex, p * 14.5 - phase) - 0.5) * 0.08;
  float lane = lat * freq + phase + cyc + wander;
  float id = floor(lane + 0.5);
  float bias = fract(id * 0.618034 + 0.19);
  float d = abs(lane - id) / freq;
  float segWave = sin(az * (2.0 + 2.4 * bias) + id * 3.7 + phase) + 0.62 * cos(az * 4.1 - id * 2.3);
  float patchGate = smoothstep(0.24 - 0.10 * continuity, 0.72, sn3(tex, p * 2.4 + vec3(phase * 3.1, id * 1.7, 2.4)));
  float segMask = smoothstep(0.28 - 0.16 * continuity, 0.94, segWave) * patchGate * (1.0 - smoothstep(0.62, 0.88, abs(lat)));
  float w = width * (0.55 + 0.90 * bias) * (0.38 + 0.62 * segMask);
  float core = 1.0 - smoothstep(0.0, w + pixel * 1.05, d);
  float ridge = 1.0 - smoothstep(0.0, w * 0.78 + pixel * 1.05, abs(d - 1.65 * w));
  float stain = 1.0 - smoothstep(0.0, 7.2 * w + pixel * 1.3, d);
  return segMask * vec3(core, ridge, stain) * min(1.0, w / max(pixel, 0.00001));
}
`;

export function createNasaSurfaceMaterial(THREE, config = {}) {
  const {
    standard = 'nasa-living-earth',
    seed = 0x44594741,
    physics: rawPhysics = {},
    palette = {},
    cityLights = 0.0,
    lightVec = null,
    extraUniforms = null,
  } = config;

  const phys = resolveSolidPlanetPhysics(rawPhysics);
  const noiseTex = createSurfaceNoiseTex(THREE, seed);
  const sharedLight = lightVec ?? new THREE.Vector3(-0.68, 0.48, 0.55).normalize();

  let s = (seed ^ 0x9e3779b9) >>> 0;
  const rnd = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const shift = [rnd() * 14 + 2.5, rnd() * 14 + 2.5, rnd() * 14 + 2.5];
  // 5 颗已定型标杆种子锁定原始黄金机位构图，其余所有星球按唯一 seed 生成确定性 3D/经度正交旋转，彻底消除混沌区/月海/大陆同位撞脸！
  const LOCKED_HERO_SEEDS = new Set([0x44594741, 0x414e5649, 0xdec8a4, 0x4d32c7ab, 0x4d415253]);
  const isLockedHero = LOCKED_HERO_SEEDS.has(seed >>> 0);
  let rotCols = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  if (!isLockedHero) {
    const yaw = rnd() * Math.PI * 2;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    if (standard === 'nasa-living-earth' || standard === 'nasa-mars-arid') {
      // 有极地气候带的行星保持极轴垂直（仅做大经度旋转与极小倾角微调，保留南北极帽与气候带物理正确性）
      const pitch = (rnd() - 0.5) * 0.24;
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      rotCols = [cy, 0, -sy, sy * sp, cp, cy * sp, sy * cp, -sp, cy * cp];
    } else {
      // 冰卫/月球/火山星全三维正交旋转（欧拉角打散混沌区、东方海多环盆地、裂谷与冰脊走向，颗颗截然不同！）
      const pitch = (rnd() - 0.5) * 2.2;
      const roll = (rnd() - 0.5) * 2.6;
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const cr = Math.cos(roll), sr = Math.sin(roll);
      rotCols = [
        cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr,
        -cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr,
        sy * cp, -sp, cy * cp,
      ];
    }
  }
  const seedRotGlsl = `mat3(${rotCols.map((v) => v.toFixed(5)).join(', ')})`;
  const seedVarA = isLockedHero ? '1.000' : (0.76 + rnd() * 0.52).toFixed(3);
  const seedVarB = isLockedHero ? '0.000' : (rnd() * 6.283).toFixed(3);

  const stdInt =
    standard === 'nasa-living-earth' ? 0
      : standard === 'nasa-volcanic-atmosphere' ? 1
        : standard === 'nasa-lunar-regolith' ? 2
          : standard === 'nasa-icy-cryotectonics' ? 3
            : 4;

  const pal = {
    deepSea: palette.deepSea ?? '#04183d',
    midSea: palette.midSea ?? '#0a3a7a',
    shallowSea: palette.shallowSea ?? '#19a8b8',
    rainforest: palette.rainforest ?? '#143c20',
    forest: palette.forest ?? '#2d5c2c',
    savanna: palette.savanna ?? '#788246',
    sandBright: palette.sandBright ?? '#d6b282',
    sandDark: palette.sandDark ?? '#9c6e44',
    rockBare: palette.rockBare ?? '#6b655d',
    mareDark: palette.mareDark ?? '#3f4754',
    highlandBright: palette.highlandBright ?? '#dcdad3',
    mineralTint: palette.mineralTint ?? '#a87d5a',
    iceClean: palette.iceClean ?? '#e2edf5',
    iceSalt: palette.iceSalt ?? '#c08e68',
    lavaCore: palette.lavaCore ?? '#ff8828',
    atmoTint: palette.atmoTint ?? '#4da8ff',
    hazeTint: palette.hazeTint ?? '#c8a882',
    starTint: palette.starTint ?? phys.starTint,
  };

  const uniforms = {
    uLight: { value: sharedLight },
    uNoiseTex: { value: noiseTex },
    uWeatherTime: { value: 0 },
    uAlbedo: { value: 0 },
    uRelief: { value: 0 },
    uDeepSea: { value: new THREE.Color(pal.deepSea) },
    uMidSea: { value: new THREE.Color(pal.midSea) },
    uShallowSea: { value: new THREE.Color(pal.shallowSea) },
    uRainforest: { value: new THREE.Color(pal.rainforest) },
    uForest: { value: new THREE.Color(pal.forest) },
    uSavanna: { value: new THREE.Color(pal.savanna) },
    uSandBright: { value: new THREE.Color(pal.sandBright) },
    uSandDark: { value: new THREE.Color(pal.sandDark) },
    uRockBare: { value: new THREE.Color(pal.rockBare) },
    uMareDark: { value: new THREE.Color(pal.mareDark) },
    uHighlandBright: { value: new THREE.Color(pal.highlandBright) },
    uMineralTint: { value: new THREE.Color(pal.mineralTint) },
    uIceClean: { value: new THREE.Color(pal.iceClean) },
    uIceSalt: { value: new THREE.Color(pal.iceSalt) },
    uLavaCore: { value: new THREE.Color(pal.lavaCore) },
    uAtmoTint: { value: new THREE.Color(pal.atmoTint) },
    uHazeTint: { value: new THREE.Color(pal.hazeTint) },
    uStarTint: { value: new THREE.Color(pal.starTint) },
    ...(extraUniforms || {}),
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: NASA_VERTEX,
    fragmentShader: /* glsl */ `
      ${NASA_COMMON_GLSL}
      uniform sampler2D uNoiseTex;
      uniform float uWeatherTime;
      uniform int uAlbedo;
      uniform float uRelief;
      uniform vec3 uDeepSea, uMidSea, uShallowSea, uRainforest, uForest, uSavanna;
      uniform vec3 uSandBright, uSandDark, uRockBare, uMareDark, uHighlandBright;
      uniform vec3 uMineralTint, uIceClean, uIceSalt, uLavaCore, uAtmoTint, uHazeTint, uStarTint;

      varying vec3 vObjPos;
      varying vec3 vObjNormal;
      varying vec3 vLocalEye;
      varying vec3 vLocalSun;

      const vec3 S_SHIFT = vec3(${shift.map((v) => v.toFixed(2)).join(', ')});
      const mat3 SEED_ROT = ${seedRotGlsl};
      const float SEED_VARA = ${seedVarA};
      const float SEED_VARB = ${seedVarB};
      const float ORBITAL_RELIEF = ${phys.orbitalRelief.toFixed(4)};
      const float DUST_BLANKET = ${phys.dustBlanket.toFixed(3)};
      const float IMPACT_RETENTION = ${phys.impactRetention.toFixed(3)};
      const float AERIAL_HAZE = ${phys.aerialHaze.toFixed(3)};
      const float VOLCANIC_HAZE = ${phys.volcanicHaze.toFixed(3)};
      const float CITY_LIGHTS = ${Number(cityLights).toFixed(3)};

      // ===== 规范 0 · Himawari-8 / Blue Marble 2012 巅峰级宜居地球（自然拉长破碎大洲+局部珊瑚礁海湾+纤细雪脉+锐利6大云层环流） =====
      vec4 evalEarthLand(vec3 pRaw) {
        vec3 p = normalize(SEED_ROT * pRaw);
        // 纯高阶双层域扭曲板块大陆场（彻底告别圆滚滚土豆岛！生成非洲/亚欧/美洲级修长棱角大陆、海湾与群岛）
        vec3 q1 = p + vec3(
          sFbm5(uNoiseTex, p * 1.85 + S_SHIFT),
          sFbm5(uNoiseTex, p * 1.85 + S_SHIFT + vec3(14.3, 6.2, 21.1)),
          sFbm5(uNoiseTex, p * 1.85 + S_SHIFT + vec3(5.9, 25.1, 9.8))
        ) * 0.42;
        vec3 q = q1 + vec3(
          sFbm5(uNoiseTex, q1 * 4.4 + 3.7),
          sFbm5(uNoiseTex, q1 * 4.4 + 17.2),
          sFbm5(uNoiseTex, q1 * 4.4 + 29.4)
        ) * 0.14;

        // 构造拉长斜向构造陆块骨架（类似斜向绵延的美洲/欧亚/非洲板块，而非圆形泡泡！）
        float plateSpineA = exp(-sq((dot(q, normalize(vec3(0.62, 0.56, -0.55))) + 0.18) / 0.34)) * smoothstep(-0.35, 0.55, q.z);
        float plateSpineB = exp(-sq((dot(q, normalize(vec3(-0.74, 0.34, 0.58))) - 0.14) / 0.28)) * smoothstep(-0.45, 0.50, q.y);
        float plateBack = exp(-sq((dot(q, normalize(vec3(0.42, -0.68, 0.60))) - 0.10) / 0.36)) * smoothstep(-0.55, 0.35, -q.z);
        float f0 = sFbm5(uNoiseTex, q * 2.15 + S_SHIFT + 1.8);
        float f1 = sFbm5(uNoiseTex, q * 4.6 + f0 * 1.4 + 6.4);
        float f2 = sFbm5(uNoiseTex, q * 11.8 + f1 * 1.6 + 15.2);
        float f3 = sFbm5(uNoiseTex, p * 32.0 + f2 * 1.4 + 27.6);
        float f4 = sFbm5(uNoiseTex, p * 82.0 + f3 * 1.2 + 9.1);

        // 群岛碎链沿海洋板块俯冲带自然分布
        float subduct = exp(-sq((dot(q1, normalize(vec3(-0.32, 0.88, 0.35))) + 0.18) / 0.11));
        float archip = subduct * smoothstep(0.08, 0.34, f1 + f2 * 0.6) * 0.22;

        float macro = max(max(plateSpineA * 0.50, plateSpineB * 0.45), plateBack * 0.48) + archip;
        float elev = macro + f0 * 0.56 + f1 * 0.30 + f2 * 0.15 + f3 * 0.068 + f4 * 0.026 - 0.295;
        float isLand = smoothstep(-0.003, 0.006, elev);

        // 沿板块汇聚缘极纤细锐利的喜马拉雅/安第斯级雪山脊（宽度收敛极细，绝不糊成白油漆斑！）
        float foldA = abs(dot(q1, normalize(vec3(0.58, 0.60, -0.55))) + 0.14 + 0.14 * f1);
        float foldB = abs(dot(q1, normalize(vec3(-0.72, 0.36, 0.59))) - 0.12 + 0.14 * f2);
        float orogen = (exp(-sq(foldA * 18.0)) + exp(-sq(foldB * 19.0))) * isLand * smoothstep(0.04, 0.22, elev);
        float mtnRidge = pow(sat(sRidge4(uNoiseTex, q * 24.0 + f1 * 1.4)), 1.5) * orogen;
        float h = isLand * (0.0009 + max(0.0, elev) * 0.0044 + mtnRidge * 0.0072 + f3 * 0.0012);
        return vec4(h, elev, isLand, sat(mtnRidge * 1.65));
      }

      // Himawari-8 摄影级锐利立体 6 大云层环流（清脆分明、无糊棉渣！返回 vec2(cloudDensity, cloudThickness)）
      vec2 evalNasaEarthClouds(vec3 p, float time, float pixel) {
        float lat = asin(clamp(p.y, -1.0, 1.0));
        float lon = atan(p.z, p.x) + time * 0.010;
        float detailFade = 1.0 - smoothstep(0.0012, 0.0070, pixel);

        float rossby = 0.090 * sin(lon * 4.0 + 0.8) + 0.044 * cos(lon * 7.0 - 1.0);
        float shear = 0.15 * sin(lat * 3.0) - 0.09 * cos(lat * 5.0);
        vec3 pw = vec3(cos(lon + shear) * cos(lat), sin(lat), sin(lon + shear) * cos(lat));

        float w1 = sFbm5(uNoiseTex, pw * vec3(4.8, 8.8, 4.8) + 4.3);
        float w2 = sFbm5(uNoiseTex, pw * vec3(15.0, 27.0, 15.0) + w1 * 2.0 + 19.2);
        float billow = sn3(uNoiseTex, pw * vec3(46.0, 82.0, 46.0) + w2 * 2.2) - 0.5;
        float fineCell = (sn3(uNoiseTex, pw * vec3(135.0, 210.0, 135.0) + billow * 1.9) - 0.5) * detailFade;
        float crispTex = 0.52 + 0.44 * w2 + 0.44 * billow + 0.34 * fineCell;

        // 1. 赤道 ITCZ 蓬松清晰积雨云簇（收锐边缘，不糊满陆地）
        float itczBelt = exp(-sq((lat + 0.04 - 0.05 * sin(lon * 2.5 + 0.4)) / 0.085));
        float itcz = itczBelt * smoothstep(0.50, 0.74, (w1 + 0.5) * 0.42 + crispTex * 0.62);

        // 2. 宽阔副热带高压晴空窗（充分展露副热带金沙荒漠与宝石蓝大洋！）
        float subTropClear = 1.0 - 0.90 * exp(-sq((abs(lat) - 0.40) / 0.18));

        // 3. 中纬锐利逗号温带气旋冷锋（锋面尖锐清晰、留出大洋蓝海窗！）
        float fWaveN = sin((lat - 0.72 - rossby) * 9.0 - lon * 2.4 + w1 * 3.0);
        float frontN = exp(-sq((lat - 0.74 - rossby) / 0.18)) * smoothstep(0.48, 0.86, fWaveN + 0.36 * w2 + 0.24 * billow);
        float fWaveS = sin((lat + 0.76 + rossby) * 9.8 + lon * 2.9 + w1 * 2.8);
        float frontS = exp(-sq((lat + 0.76 + rossby) / 0.18)) * smoothstep(0.50, 0.88, fWaveS + 0.34 * w2 + 0.22 * billow);
        float fronts = (frontN + frontS) * smoothstep(0.46, 0.74, crispTex);

        // 4. 黄金大洋中央超级双臂热带气旋（清晰紧致小风眼 + 收锐羽状螺旋雨带！）
        vec3 tc = normalize(vec3(-0.22, -0.22, 0.95));
        vec3 tcE, tcN;
        tangentFrame(tc, tcE, tcN);
        vec2 txy = vec2(dot(p - tc, tcE), dot(p - tc, tcN));
        float tr = length(txy);
        float tAng = atan(txy.y, txy.x);
        float tWarp = sFbm5(uNoiseTex, pw * 15.0 + 7.2) * 1.10 + billow * 0.48;
        float eyeWall = exp(-sq((tr - 0.025) / 0.016)) * smoothstep(0.010, 0.018, tr);
        float spiralArms = (0.5 + 0.5 * sin(tAng * 2.0 + 4.4 * log(max(tr, 0.016)) + tWarp * 2.1))
          * smoothstep(0.019, 0.045, tr) * (1.0 - smoothstep(0.090, 0.21, tr));
        float typhoon = sat(eyeWall * 0.98 + spiralArms * smoothstep(0.42, 0.74, crispTex + 0.14) * 0.94);

        // 5. 寒带冷空气积云云街（清脆颗粒感，不糊）
        float coldZone = exp(-sq((abs(lat) - 1.06) / 0.15));
        float streets = sn3(uNoiseTex, pw * vec3(80.0, 32.0, 80.0) + w1 * 2.0);
        float coldStreets = coldZone * smoothstep(0.58, 0.82, streets * 0.65 + (w2 + 0.5) * 0.38 + fineCell * 0.34) * 0.68;

        // 6. 极克制零星高空细丝卷云（大幅留白晴空海陆！）
        float cirrusWisp = smoothstep(0.72, 0.90, (w1 + 0.5) * 0.44 + crispTex * 0.56) * subTropClear * 0.24;

        float cov = sat(max(max(itcz * 0.92, fronts * 0.95), max(typhoon, max(coldStreets, cirrusWisp))));
        float thick = sat(eyeWall * 1.0 + itcz * 0.82 + fronts * 0.78 + spiralArms * 0.72);
        return vec2(cov, thick);
      }

      // ===== 规范 1 · 超级地质火山行星（丰富多尺度非大气火山地貌 × 阶梯构造裂谷 × 熔岩湖 × 半透明飘逸火山烟霭） =====
      vec4 evalVolcanicWorld(vec3 pRaw, float pixel, out float riftHot, out float sulfurDep, out float plumeMask, out float plumeShadow, out float stratHaze) {
        vec3 p = normalize(SEED_ROT * pRaw);
        vec3 q = p + vec3(
          sFbm5(uNoiseTex, p * 2.3 + S_SHIFT),
          sFbm5(uNoiseTex, p * 2.3 + 13.1),
          sFbm5(uNoiseTex, p * 2.3 + 27.5)
        ) * 0.24;
        float f1 = sFbm5(uNoiseTex, q * 3.0 + S_SHIFT);
        float f2 = sFbm5(uNoiseTex, q * 9.5 + f1 * 1.5 + 8.1);
        float f3 = sFbm5(uNoiseTex, p * 28.0 + f2 * 1.4 + 19.4);
        float f4 = sFbm5(uNoiseTex, p * 74.0 + f3 * 1.2 + 5.2);

        // 1. 宏大多年代玄武岩溢流盆地 vs 古铜/氧化铁硅酸盐火山古陆高原（绝非一片糊灰！）
        float basinField = sFbm5(uNoiseTex, q * 1.9 + S_SHIFT + 4.2) + 0.34 * f2 + 0.08 * f3;
        float floodBasalt = smoothstep(-0.14, 0.16, -basinField);
        // 冷却绳状/分叶玄武熔岩流微纹理（Lobes）
        float flowLobes = sRidge4(uNoiseTex, q * 16.0 + f2 * 1.8) * floodBasalt;

        // 2. 雄伟蜿蜒的地壳构造拉张大裂谷（阶梯断层崖 + 正视黄金机位极克制但清晰可辨的间断高温暗红—橙白微点！）
        vec3 rAxis = normalize(vec3(-0.18, -0.04, 0.98));
        vec3 rE, rN;
        tangentFrame(rAxis, rE, rN);
        float rx = dot(p, rE);
        float ry = dot(p, rN) + 0.24 * rx + 0.046 * sin(6.5 * rx + 0.4) + 0.032 * f1 + 0.012 * f2;
        float rReach = smoothstep(0.36, 0.68, dot(p, rAxis)) * (1.0 - smoothstep(0.30, 0.52, abs(rx) + 0.05 * f1));
        float riftDist = abs(ry);
        float riftCanyon = rReach * (1.0 - smoothstep(0.012, 0.044 + 0.010 * abs(f2), riftDist));
        float riftShoulder = rReach * exp(-sq((riftDist - 0.050) / 0.022));
        // 裂谷深底局部断续熔岩微点与极细短热缝（绝不连成蜘蛛网，正视清晰可见几处炽热暗红—橙白点！）
        float riftBeads = smoothstep(0.60, 0.88, sn3(uNoiseTex, p * 24.0 + f2 * 1.8));
        float riftSeam = rReach * (1.0 - smoothstep(0.001, 0.011 + pixel * 0.9, riftDist)) * riftBeads;

        // 3. 3 座巨型盾状火山（2 座居正视黄金昼面、1 座紧贴晨昏夜侧）+ 清晰熔岩湖微点 + 飘逸火山烟霭
        float vShield = 0.0;
        float vCaldera = 0.0;
        float vHot = 0.0;
        sulfurDep = 0.0;
        plumeMask = 0.0;
        plumeShadow = 0.0;

        vec3 vents[3];
        vents[0] = normalize(vec3(-0.34, 0.22, 0.91));
        vents[1] = normalize(vec3(0.06, -0.18, 0.98));
        vents[2] = normalize(vec3(0.44, 0.10, 0.89));

        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          vec3 vc = vents[i];
          vec3 eV, nV;
          tangentFrame(vc, eV, nV);
          vec3 dp = p - vc;
          float vd = length(dp);
          // 盾状火山自然有机分叉熔岩斜坡
          float lavaStream = sRidge4(uNoiseTex, p * 22.0 + f1 * 2.2 + fi * 4.7) * 0.65 + sn3(uNoiseTex, p * 48.0 + f2 * 2.0) * 0.35;
          float vr = 0.056 + 0.010 * fi;
          float shieldSlope = 1.0 - smoothstep(vr * 0.50, vr * 3.4, vd + 0.020 * f2);
          vShield = max(vShield, shieldSlope * (0.82 + 0.26 * lavaStream));
          // 中央塌陷破火山口环崖与清晰可识别的高温熔岩湖核（极克制尺度，中心达橙白、边缘渐入暗红！）
          float cald = 1.0 - smoothstep(vr * 0.18, vr * 0.56, vd + 0.007 * f3);
          float caldRim = exp(-sq((vd / vr - 0.58) * 6.5));
          vShield = max(vShield, caldRim * 0.68);
          vCaldera = max(vCaldera, cald);
          float coreDisk = 1.0 - smoothstep(vr * 0.14, vr * 0.44, vd + 0.006 * f3);
          float coreTex = smoothstep(0.18, 0.72, sn3(uNoiseTex, p * 44.0 + f2 * 2.0 + fi * 6.3));
          float lavaLake = coreDisk * (0.45 + 0.55 * coreTex);
          vHot = max(vHot, lavaLake);

          // 破火山口周边不规则硫磺/赤铁/硅华火山矿物喷发沉积晕
          float haloR = vd / (vr * 3.2);
          float ringSulf = exp(-sq((haloR - 0.88) / 0.44)) * smoothstep(0.28, 0.78, lavaStream * 0.55 + (f2 + 0.5) * 0.45);
          sulfurDep = max(sulfurDep, ringSulf * (i == 1 ? 0.88 : 0.62));

          // 优雅通透、随高空风切变自然弧形飘曳的 ISS 级火山灰青烟羽（绝不死白成三角板，也清晰展现火山大气动力学！）
          if (i < 2) {
            float windSign = (vc.y > 0.0) ? 1.0 : -1.0;
            vec3 windDir = normalize(eV * 0.90 + nV * (0.42 * windSign));
            vec3 crossDir = normalize(cross(vc, windDir));
            float along = dot(dp, windDir);
            float across = dot(dp, crossDir) - 0.32 * along * along * windSign + 0.032 * sin(along * 12.0 + fi);
            if (along > -0.015 && along < 0.82 && dot(p, vc) > 0.40) {
              float pW = 0.014 + 0.125 * pow(max(0.0, along + 0.012), 0.82);
              float pTurb = sFbm5(uNoiseTex, p * 16.0 + vec3(along * 5.5, fi * 4.3, 1.1));
              float pStreak = sn3(uNoiseTex, p * vec3(16.0, 48.0, 16.0) + pTurb * 2.6 + fi * 7.1);
              float wispiness = smoothstep(0.28, 0.78, 0.56 + 0.44 * pTurb + 0.42 * (pStreak - 0.5));
              float taper = smoothstep(-0.012, 0.028, along) * (1.0 - smoothstep(0.18, 0.78, along));
              float plume = exp(-sq((across + pTurb * 0.034) / pW)) * taper * wispiness;
              plumeMask = max(plumeMask, plume * (i == 0 ? 0.68 : 0.58));
              float pSh = exp(-sq((across + 0.022 + pTurb * 0.028) / (pW * 1.12))) * taper * wispiness;
              plumeShadow = max(plumeShadow, pSh * 0.58);
            }
          }
        }

        // 古陆高原上清晰锐利的古老撞击坑 + 玄武熔岩半淹幽灵坑（赋予月球级震撼清晰地质立体微浮雕！）
        vec4 ghostPits = (sharpCraterShell(uNoiseTex, p, 9.2, f2, 0.36)
          + sharpCraterShell(uNoiseTex, p, 22.0, f3, 0.32) * (1.0 - smoothstep(0.0025, 0.012, pixel)) * 0.82
          + sharpCraterShell(uNoiseTex, p, 48.0, f3, 0.24) * (1.0 - smoothstep(0.0012, 0.006, pixel)) * 0.62)
          * mix(1.0, 0.24, floodBasalt);

        // 轻盈飘逸的平流层高空急流火山薄霾丝带（明显可辨大气流线，又清晰透出 75%+ 锐利火山地质地貌！）
        float lat = asin(clamp(p.y, -1.0, 1.0));
        float lon = atan(p.z, p.x) + uWeatherTime * 0.012;
        float shearV = 0.28 * sin(lat * 4.5);
        vec3 hp = vec3(cos(lon + shearV) * cos(lat), sin(lat), sin(lon + shearV) * cos(lat));
        float h1 = sFbm5(uNoiseTex, hp * vec3(2.8, 16.0, 2.8) + 6.4);
        float hSilk = sn3(uNoiseTex, hp * vec3(18.0, 96.0, 18.0) + h1 * 2.2);
        float jetThin = exp(-sq((lat - 0.44) / 0.18)) + 0.88 * exp(-sq((lat + 0.50) / 0.18));
        stratHaze = sat(VOLCANIC_HAZE * jetThin * smoothstep(0.44, 0.84, 0.46 + 0.44 * h1 + 0.42 * (hSilk - 0.5)) * 0.62);

        riftHot = sat(max(vHot, riftSeam * 0.88));
        float h = (0.0056 * f1 + 0.0028 * f2 + 0.0014 * f3 + 0.0006 * f4) * (1.0 - 0.62 * floodBasalt)
          - 0.0040 * floodBasalt + 0.0018 * flowLobes
          + 0.0120 * vShield - 0.0085 * vCaldera
          - 0.0155 * riftCanyon + 0.0062 * riftShoulder
          + ghostPits.x * 1.25;
        return vec4(h, floodBasalt, sat(riftCanyon * 0.88 + vCaldera * 0.92), sat(ghostPits.y * 0.48 + flowLobes * 0.32));
      }

      // ===== 规范 2 · NASA LRO + 辉夜姬 + 嫦娥号全资料集大成终极月球 =====
      vec4 evalNasaLunar(vec3 pRaw, float pixel, out float mareTi, out float mareEdge, out float raysLong) {
        vec3 p = normalize(SEED_ROT * pRaw);
        vec3 q = p + vec3(
          sFbm5(uNoiseTex, p * 2.1 + S_SHIFT),
          sFbm5(uNoiseTex, p * 2.1 + S_SHIFT + vec3(15.7, 8.2, 23.4)),
          sFbm5(uNoiseTex, p * 2.1 + S_SHIFT + vec3(6.1, 27.3, 11.8))
        ) * 0.34;
        float f1 = sFbm5(uNoiseTex, q * 2.4 + S_SHIFT);
        float f2 = sFbm5(uNoiseTex, q * 7.8 + f1 * 1.5 + 12.1);
        float f3 = sFbm5(uNoiseTex, p * 24.0 + f2 * 1.3 + 29.4);

        // 1. 连绵壮丽的玄武月海体系（风暴洋/雨海/静海/澄海）+ LRO 富钛冷蓝灰 vs 低钛暖褐灰玄武流分带！
        float basinEnv = smoothstep(-0.38, 0.50, -p.x * 0.44 + p.y * 0.40 + p.z * 0.42);
        float mareField = (f1 + 0.5) * 0.68 + f2 * 0.30 + f3 * 0.09 + basinEnv * 0.26 * SEED_VARA;
        float mare = smoothstep(0.51, 0.66, mareField);
        mareTi = smoothstep(0.32, 0.72, sn3(uNoiseTex, q * 3.8 + vec3(7.2, 19.4, 3.1)) + 0.25 * f2);
        // 月海边缘亚平宁级弧形山脉（Montes Apenninus）+ 月海内部蜿蜒皱脊（Wrinkle Ridges / Dorsum）
        float apennineRim = exp(-sq((mareField - 0.53) / 0.042)) * (0.55 + 0.45 * sRidge4(uNoiseTex, p * 18.0 + f1));
        float wrinkle = (1.0 - smoothstep(0.002, 0.013, abs(fract(mareField * 7.0 + 0.22 * f2) - 0.5))) * mare * 0.85;
        // 月溪 / 阿尔卑斯级月谷（Rille / Vallis）
        float rilleCurve = abs(dot(p, normalize(vec3(0.52, 0.82, 0.22))) - 0.34 + 0.04 * f2);
        float rille = (1.0 - smoothstep(0.001, 0.0065 + pixel, rilleCurve)) * smoothstep(0.45, 0.75, p.z) * smoothstep(-0.2, 0.4, p.y);
        mareEdge = sat(wrinkle * 0.65 + apennineRim * 0.75);

        // 2. 东方海（Mare Orientale）级标志性多环撞击盆地（中央玄武熔岩池 + 双重同心山环 Montes Rook/Cordillera + 放射雕刻槽！）
        vec3 oriC = normalize(vec3(0.16, -0.34, 0.926));
        vec3 oDp = p - oriC;
        float oDist = length(oDp);
        float oriH = 0.0;
        float oriMare = 0.0;
        if (oDist < 0.34) {
          float os = oDist / 0.145 + 0.055 * f2;
          float innerPool = 1.0 - smoothstep(0.35, 0.58, os);
          float rookRing = exp(-sq((os - 0.68) * 9.5));
          float cordRing = exp(-sq((os - 1.12) * 7.2)) * 0.88;
          vec3 oTang = oDp - oriC * dot(oDp, oriC);
          vec3 oDir = oTang * inversesqrt(max(dot(oTang, oTang), 1e-6));
          float sculpt = (sn3(uNoiseTex, oDir * 28.0 + 3.4) - 0.5) * smoothstep(0.85, 1.25, os) * (1.0 - smoothstep(1.30, 2.15, os));
          oriH = 0.0052 * rookRing + 0.0044 * cordRing - 0.0042 * innerPool + 0.0024 * sculpt;
          oriMare = innerPool * 0.92;
        }
        mare = max(mare, oriMare);

        // 3. 3 座 NASA 级手工精雕复杂大陨坑（第谷 Tycho + 哥白尼 Copernicus + 柏拉图 Plato 暗底平坑）
        // 配备中央峰、阶梯内崖、以及高度非对称的羽状银白粉尘长辐射带（彻底消除车轮辐条对称感！）
        raysLong = 0.0;
        float heroH = 0.0;
        float heroBowl = 0.0;
        float heroRim = 0.0;
        vec3 heroes[3];
        heroes[0] = normalize(vec3(-0.34, -0.36, 0.87)); // 第谷级年轻主辐射坑
        heroes[1] = normalize(vec3(-0.18, 0.18, 0.966)); // 哥白尼级中央峰大坑
        heroes[2] = normalize(vec3(0.24, 0.44, 0.865));  // 柏拉图级暗熔岩平底坑
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          vec3 tc = heroes[i];
          float tr = (i == 0) ? 0.044 : ((i == 1) ? 0.040 : 0.036);
          vec3 dp = p - tc;
          float dist = length(dp);
          float s = dist / tr + 0.065 * f3;
          float bowl = 1.0 - smoothstep(0.42, 0.98, s);
          float terrace = exp(-sq((s - 0.82) * 14.0)) * 0.35;
          float rim = exp(-sq((s - 1.0) * 8.4));
          float peak = (i < 2) ? exp(-sq(s * 5.8)) * 0.56 : 0.0;
          heroH += tr * (0.036 * rim + 0.012 * terrace - 0.092 * bowl + 0.028 * peak);
          heroBowl = max(heroBowl, bowl * (i == 2 ? 1.15 : 0.72));
          heroRim = max(heroRim, (rim + peak * 0.65) * (i < 2 ? 1.0 : 0.45));

          if (i < 2 && dist > tr * 0.88 && dist < 1.15) {
            vec3 tang = dp - tc * dot(dp, tc);
            vec3 dirR = tang * inversesqrt(max(dot(tang, tang), 1e-6));
            // 非对称扇区包络：真实第谷辐射纹在某几个方位极长、另一些方位有“禁区”空白！
            float asymSector = smoothstep(0.22, 0.82, sn3(uNoiseTex, dirR * 2.6 + vec3(fi * 5.2, 1.9, 3.7)));
            float rBroad = pow(sat(sn3(uNoiseTex, dirR * 11.0 + fi * 11.3 + 2.1)), 2.2);
            float rFilament = pow(sat(sn3(uNoiseTex, dirR * 44.0 + fi * 5.7 + 4.8)), 2.1);
            // 沿射线散布细小次级撞击亮尘斑
            float secCluster = smoothstep(0.68, 0.92, sn3(uNoiseTex, p * 84.0 + dirR * 6.0));
            float reachMax = (i == 0 ? 1.08 : 0.52) * (0.45 + 0.55 * asymSector);
            float falloff = smoothstep(tr * 0.86, tr * 1.40, dist) * (1.0 - smoothstep(tr * 1.5, reachMax, dist));
            float ejectaBlanket = (1.0 - smoothstep(tr * 0.9, tr * 2.6, dist)) * 0.62;
            float streak = ((rBroad * 0.42 + rFilament * 0.72 + secCluster * 0.35) * asymSector * falloff + ejectaBlanket);
            raysLong = max(raysLong, streak * (i == 0 ? 0.92 : 0.68));
          }
        }

        // 4. 4 代超高锐度重叠撞击坑 + 月海半淹幽灵坑（Ghost Craters）
        float densityMask = mix(1.0, 0.24, mare);
        vec4 c1 = sharpCraterShell(uNoiseTex, p, 8.6, f2, 0.30);
        vec4 c2 = sharpCraterShell(uNoiseTex, p, 21.0, f3, 0.26) * (1.0 - smoothstep(0.004, 0.016, pixel));
        vec4 c3 = sharpCraterShell(uNoiseTex, p, 48.0, f3, 0.20) * (1.0 - smoothstep(0.0016, 0.0072, pixel)) * 0.95;
        vec4 c4 = sharpCraterShell(uNoiseTex, p, 98.0, f3, 0.14) * (1.0 - smoothstep(0.0007, 0.0036, pixel)) * 0.78;
        vec4 cAll = (c1 + c2 + c3 + c4) * densityMask * IMPACT_RETENTION;
        // 幽灵坑仅留微弱半埋环形残缘
        float ghostRim = c1.z * mare * 0.42;

        float h = (0.0048 * f1 + 0.0026 * f2 + 0.0014 * f3) * (1.0 - 0.72 * mare)
          - 0.0042 * mare + 0.0044 * apennineRim + 0.0016 * wrinkle - 0.0036 * rille
          + oriH + heroH + cAll.x * 1.32 + ghostRim * 0.0022;
        float pitsDark = sat(cAll.y * 0.36 + heroBowl * 0.62 + rille * 0.45);
        float pitsBright = sat(cAll.z * 0.44 + cAll.w * 0.64 + heroRim * 0.58 + raysLong * 0.80);
        return vec4(h, mare, pitsDark, pitsBright);
      }

      // ===== 规范 3 · NASA Galileo / Juno 增强自然色欧罗巴×木卫三巅峰冰卫 =====
      vec4 evalNasaIcyMoon(vec3 pRaw, float pixel, out float chaosMask, out float hemiChem, out float iceCraterRay, out float lenticulae, out float cryoPlume) {
        vec3 p = normalize(SEED_ROT * pRaw);
        float f1 = sFbm5(uNoiseTex, p * 3.0 + S_SHIFT);
        float f2 = sFbm5(uNoiseTex, p * 9.5 + f1 * 1.5 + 7.4);
        float f3 = sFbm5(uNoiseTex, p * 28.0 + f2 * 1.6 + 18.2);
        float f4 = sFbm5(uNoiseTex, p * 72.0 + f3 * 1.3 + 4.9);

        // 1. 元素组成与磁层辐解色带（前导冷冰青瓷白 vs 后随与低纬水合硫酸镁/铁盐暖赤赭）
        float trailingHemi = smoothstep(-0.50, 0.58, p.x * 0.68 + p.z * 0.42 - p.y * 0.18 + 0.38 * f1);
        float sunSublimation = 1.0 - smoothstep(0.42, 0.90, abs(p.y) + 0.14 * f1);
        hemiChem = sat(trailingHemi * 0.74 + sunSublimation * 0.26);

        // 2. 两处壮丽破碎浮冰混沌原（Conamara & Thera Macula 级：外缘微凹 + 内部倾斜破碎冰矩阵块 + 卤水暖赤褐渗染！）
        float chA = 1.0 - smoothstep(0.11, 0.31, length(p - normalize(vec3(-0.26, -0.14, 0.95))) + 0.14 * f1 + 0.06 * f2);
        float chB = 1.0 - smoothstep(0.09, 0.27, length(p - normalize(vec3(0.24, 0.26, 0.93))) + 0.12 * f2 + 0.05 * f3);
        float chC = 1.0 - smoothstep(0.10, 0.26, length(p - normalize(vec3(-0.56, 0.34, 0.75))) + 0.12 * f1);
        float resurface = smoothstep(0.26, 0.72, max(chA, max(chB, chC)));
        // 碎冰矩阵块：用折线脊波切出真实多边形浮冰板缝，绝非模糊平涂色块！
        float raftBlocks = smoothstep(0.32, 0.76, sRidge4(uNoiseTex, p * 30.0 + f2 * 2.2));
        float raftMottled = sn3(uNoiseTex, p * 54.0 + f3 * 2.0);
        chaosMask = resurface * (0.40 + 0.60 * raftBlocks * (0.55 + 0.45 * raftMottled));

        // 3. 真实欧罗巴“透镜体（Lenticulae）”——冰下暖冰底辟上拱形成的成群微穹丘/暖赭小洼地！
        float lentField = sn3(uNoiseTex, p * 26.0 + f1 * 1.4) * sn3(uNoiseTex, p * 52.0 + 11.4);
        float lentCluster = smoothstep(0.38, 0.78, sn3(uNoiseTex, p * 4.5 + 8.2));
        lenticulae = smoothstep(0.54, 0.76, lentField) * lentCluster * (1.0 - resurface * 0.65);

        // 4. 3 世代层次分明的非规则扇贝摆线双脊与拉张冰带（每颗星相位与密度独立，绝不撞脸！）
        vec3 oldBand = cycloidIceBand(uNoiseTex, p, vec3(0.38, 0.88, 0.28), 3.8 * SEED_VARA, 0.45 + SEED_VARB, 0.0064, pixel, 0.35);
        oldBand = max(oldBand, cycloidIceBand(uNoiseTex, p, vec3(-0.76, 0.40, 0.51), 4.6 * SEED_VARA, 1.32 + SEED_VARB * 0.7, 0.0052, pixel, 0.30));
        oldBand *= (1.0 - 0.90 * resurface);

        vec3 midBand = cycloidIceBand(uNoiseTex, p, vec3(0.22, -0.44, 0.87), 6.2 * SEED_VARA, 2.15 + SEED_VARB * 1.1, 0.0030, pixel, 0.55);
        midBand = max(midBand, cycloidIceBand(uNoiseTex, p, vec3(-0.54, -0.74, 0.40), 7.8 * SEED_VARA, 0.88 + SEED_VARB * 0.6, 0.0024, pixel, 0.45) * 0.90);
        midBand = max(midBand, cycloidIceBand(uNoiseTex, p, vec3(0.84, 0.24, -0.48), 8.6 * SEED_VARA, 3.10 + SEED_VARB * 0.9, 0.0020, pixel, 0.40) * 0.82);
        midBand *= (1.0 - 0.52 * resurface);

        vec3 freshCrack = cycloidIceBand(uNoiseTex, p, vec3(-0.18, 0.72, -0.67), 9.4 * SEED_VARA, 4.25 + SEED_VARB * 0.5, 0.0014, pixel, 0.32);

        // 5. 2 座精致浅平多环冰撞击坑（Pwyll & Tyre 级，洁白新冰霜星芒 + 同心冰环）
        iceCraterRay = 0.0;
        float icePitH = 0.0;
        vec3 iceCraters[2];
        iceCraters[0] = normalize(vec3(0.04, -0.36, 0.93));
        iceCraters[1] = normalize(vec3(-0.46, 0.34, 0.82));
        for (int k = 0; k < 2; k++) {
          vec3 icCenter = iceCraters[k];
          float idist = length(p - icCenter);
          float ir = (k == 0) ? 0.042 : 0.030;
          if (idist < 0.44) {
            float s = idist / ir + 0.075 * f3;
            float shallowBowl = 1.0 - smoothstep(0.36, 0.98, s);
            float multiRing = exp(-sq((s - 1.0) * 6.8)) + 0.52 * exp(-sq((s - 1.58) * 5.4)) + 0.28 * exp(-sq((s - 2.15) * 4.6));
            icePitH += ir * (0.016 * multiRing - 0.028 * shallowBowl);
            vec3 tg = (p - icCenter) - icCenter * dot(p - icCenter, icCenter);
            vec3 rd = tg * inversesqrt(max(dot(tg, tg), 1e-6));
            float rayN = pow(sat(sn3(uNoiseTex, rd * 26.0 + float(k) * 7.4 + 3.2)), 1.70);
            float star = rayN * smoothstep(ir * 0.65, ir * 1.12, idist) * (1.0 - smoothstep(ir * 1.35, 0.40 - 0.12 * float(k), idist));
            iceCraterRay = max(iceCraterRay, star * (k == 0 ? 0.98 : 0.76) + multiRing * 0.42);
          }
        }

        // 6. 局部活跃冰裂带上方极轻盈梦幻的冷冰蓝水汽羽雾（土卫二/欧罗巴冰火山喷羽微辉）
        vec3 plumeSite = normalize(vec3(-0.28, -0.62, 0.73));
        float pDist = length(p - plumeSite);
        cryoPlume = exp(-sq(pDist / 0.16)) * smoothstep(0.35, 0.82, sn3(uNoiseTex, p * 22.0 + uWeatherTime * 0.02)) * 0.34;

        float h = 0.0010 * f2 + 0.0005 * f3 + 0.0003 * f4
          + 0.0020 * (oldBand.y * 0.45 + midBand.y + freshCrack.y * 0.65)
          - 0.0026 * (oldBand.x * 0.50 + midBand.x + freshCrack.x * 0.55)
          + 0.0022 * (raftBlocks - 0.45) * resurface
          + 0.0014 * lenticulae + icePitH;
        float allCrack = sat(oldBand.x * 0.58 + midBand.x * 0.92);
        float allStain = sat(oldBand.z * 0.78 + midBand.z * 0.58 + freshCrack.z * 0.25);
        return vec4(h, allCrack, allStain, sat(freshCrack.x * 0.85 + resurface * 0.45));
      }

      // ===== 规范 4 · NASA Viking / MRO / 希望号 / 哈勃巅峰鲜活火星 =====
      vec4 evalNasaMars(vec3 pRaw, float pixel, out float windStreaks, out float spiralPolar, out float dustStorm, out float iceCloud, out float hellasFrost) {
        vec3 p = normalize(SEED_ROT * pRaw);
        vec3 q = p + vec3(
          sFbm5(uNoiseTex, p * 2.0 + S_SHIFT),
          sFbm5(uNoiseTex, p * 2.0 + S_SHIFT + vec3(19.2, 6.4, 14.8)),
          sFbm5(uNoiseTex, p * 2.0 + S_SHIFT + vec3(5.3, 24.7, 9.1))
        ) * 0.34;
        float f1 = sFbm5(uNoiseTex, q * 2.3 + S_SHIFT);
        float f2 = sFbm5(uNoiseTex, q * 7.2 + f1 * 1.4 + 11.4);
        float f3 = sFbm5(uNoiseTex, p * 26.0 + f2 * 1.3 + 27.1);

        // 1. 南北半球二分地形
        float southHighland = 1.0 - smoothstep(-0.30, 0.16, p.y + 0.15 * f1);

        // 2. 清晰标志性的火星玄武岩大暗区（正视黄金机位大瑟提斯 Syrtis Major 三角冷青紫暗高原 + 红海/塞壬玄武带！）
        float syrtis = 1.0 - smoothstep(0.12, 0.46, length((q - normalize(vec3(-0.08, 0.08, 0.99))) * vec3(1.18, 0.82, 1.0)));
        float beltBias = 0.30 * exp(-sq((p.y + 0.20 + 0.18 * f1) / 0.28)) + 0.22 * exp(-sq((p.y - 0.42 - 0.16 * f1) / 0.22));
        float darkSeaRaw = (f1 + 0.5) * 0.68 + f2 * 0.22 + beltBias + syrtis * 0.52 + 0.04 * f3;
        float darkSea = smoothstep(0.54, 0.74, darkSeaRaw);

        // 3. 环极暗色玄武沙丘海（Olympia Undae：紧贴北极白冰帽南缘，冷暗环极沙丘衬托洁白冰帽！）
        float olympiaBelt = exp(-sq((p.y - 0.82 + 0.03 * f2) / 0.065)) * smoothstep(0.28, 0.70, (f2 + 0.5) + 0.26);
        darkSea = max(darkSea, olympiaBelt * 0.92);

        // 4. 南半球巨型淡霜粉白盆地（希腊盆地 Hellas Planitia 级，大幅打破单一橘红乏味感！）
        vec3 hellasC = normalize(vec3(0.34, -0.46, 0.82));
        float hDist = length(p - hellasC) + 0.035 * f2;
        float hellasBowl = 1.0 - smoothstep(0.08, 0.21, hDist);
        hellasFrost = hellasBowl * (0.65 + 0.35 * sn3(uNoiseTex, p * 22.0 + 4.1));

        // 5. 震撼横贯昼面的 4000 km 水手谷大峡谷系统（Valles Marineris：清晰主裂谷 + 平行支峡 + 层理崖影！）
        vec3 cAxis = normalize(vec3(-0.22, -0.06, 0.97));
        vec3 cE, cN;
        tangentFrame(cAxis, cE, cN);
        float cx = dot(p, cE);
        float cy = dot(p, cN) + 0.14 * cx + 0.018 * sin(9.5 * cx) + 0.020 * f2;
        float reach = smoothstep(0.38, 0.70, dot(p, cAxis)) * (1.0 - smoothstep(0.30, 0.56, abs(cx) + 0.05 * f2));
        float branchA = abs(cy);
        float branchB = abs(cy + 0.042 * sin(6.5 * cx + 0.8) - 0.015) + 0.006;
        float branchC = abs(cy - 0.032 * cos(5.2 * cx - 0.4) + 0.018) + 0.008;
        float canyonDist = min(branchA, min(branchB, branchC));
        float canyon = reach * (1.0 - smoothstep(0.004, 0.022 + 0.010 * abs(f2) + pixel, canyonDist));

        // 6. 塔尔西斯三大盾状火山列（Tharsis Montes）+ 奥林匹斯山 + 清晰背风乳蓝白地形冰云尾！
        float shield = 0.0;
        float caldera = 0.0;
        float oroCloud = 0.0;
        vec3 tharsis[4];
        tharsis[0] = normalize(vec3(-0.62, 0.26, 0.74)); // 奥林匹斯山
        tharsis[1] = normalize(vec3(-0.46, 0.18, 0.87)); // 阿斯克拉山
        tharsis[2] = normalize(vec3(-0.50, 0.02, 0.86)); // 帕弗尼斯山
        tharsis[3] = normalize(vec3(-0.54, -0.14, 0.83)); // 阿尔西亚山
        for (int k = 0; k < 4; k++) {
          float vr = (k == 0) ? 0.105 : 0.068;
          float dV = length(p - tharsis[k]) + 0.012 * f2;
          shield = max(shield, 1.0 - smoothstep(0.010, vr, dV));
          caldera = max(caldera, 1.0 - smoothstep(0.003, vr * 0.18, dV));
          // 标志性阿尔西亚/塔尔西斯火山背风极轻盈透明淡蓝冰云缕（绝不糊成白横条，清晰露出身下的水手谷与大暗区！）
          vec3 vE, vN;
          tangentFrame(tharsis[k], vE, vN);
          vec3 vdp = p - tharsis[k];
          float al = dot(vdp, vE);
          float ac = dot(vdp, vN) - 0.14 * al;
          if (al > -0.02 && al < 0.26) {
            float cw = 0.012 + 0.048 * max(0.0, al);
            float cl = exp(-sq(ac / cw)) * smoothstep(-0.015, 0.022, al) * (1.0 - smoothstep(0.06, 0.24, al));
            oroCloud = max(oroCloud, cl * smoothstep(0.38, 0.82, sn3(uNoiseTex, p * 42.0 + float(k) * 4.1)) * (k == 3 ? 0.52 : 0.32));
          }
        }

        // 7. 正视黄金机位跨越冷青暗沙海与水手谷北缘的暖奶油金区域沙尘暴锋面（鲜明可辨，带羽状前沿！）
        vec3 stormC = normalize(vec3(-0.16, 0.24, 0.957));
        vec3 sE, sN;
        tangentFrame(stormC, sE, sN);
        vec2 sxy = vec2(dot(p - stormC, sE), dot(p - stormC, sN));
        float stormWarp = sFbm5(uNoiseTex, p * 14.0 + 5.7);
        float stormFront = exp(-sq((sxy.x + 0.08 * stormWarp) / 0.20) - sq((sxy.y - 0.22 * sxy.x + 0.06 * stormWarp) / 0.082));
        float stormTex = smoothstep(0.26, 0.76, 0.58 + 0.46 * stormWarp + 0.34 * (sn3(uNoiseTex, p * 46.0) - 0.5));
        dustStorm = sat(stormFront * stormTex * 0.88);

        // 8. 希望号/哈勃级飘逸清澈淡冰蓝卷云丝（半透明不挡水手谷，在晨昏与高纬优雅清晰！）
        float lat = asin(clamp(p.y, -1.0, 1.0));
        float lon = atan(p.z, p.x);
        vec3 wispyCoord = vec3(lon * 2.6 + uWeatherTime * 0.008, lat * 20.0 + 1.8 * f1, 3.1);
        float wisp = smoothstep(0.54, 0.86, sn3(uNoiseTex, wispyCoord) * 0.58 + sn3(uNoiseTex, wispyCoord * 3.0) * 0.42);
        float aphelionBelt = exp(-sq((lat - 0.14 - 0.10 * sin(lon * 2.2)) / 0.16)) * wisp * 0.38;
        float polarMist = exp(-sq((abs(lat) - 1.10) / 0.14)) * wisp * 0.48;
        iceCloud = sat(max(oroCloud, max(aphelionBelt, polarMist)));

        // 9. 盛行风尾条纹（Wind Streaks）+ 正视清晰可见的螺旋暗槽北极冰帽（Chasma Boreale）+ 风化陨坑
        vec3 windCoord = vec3(lon * 3.6 + lat * 2.4, lat * 26.0 - lon * 8.2, 2.4);
        float streakField = sn3(uNoiseTex, windCoord + f2 * 1.8) * 0.65 + sn3(uNoiseTex, windCoord * 2.2 + f3 * 1.6) * 0.35;
        windStreaks = smoothstep(0.38, 0.80, streakField) * (0.40 + 0.60 * darkSea);

        float rPole = length(p.xz);
        float angPole = atan(p.z, p.x);
        float spiralTrough = 0.5 + 0.5 * sin(angPole * 3.0 + rPole * 24.0 + f2 * 3.0);
        // 早春北极冰帽自然延展至 ~64°N，让正视黄金机位清晰展现洁白极帽与深色螺旋暗槽！
        float rawCap = smoothstep(0.880, 0.922, abs(p.y) + 0.026 * f2 + 0.010 * f3);
        spiralPolar = rawCap * (1.0 - 0.76 * smoothstep(0.62, 0.90, spiralTrough) * smoothstep(0.05, 0.28, rPole));

        vec4 mPits = (sharpCraterShell(uNoiseTex, p, 11.2, f2, 0.46)
          + sharpCraterShell(uNoiseTex, p, 27.0, f3, 0.40) * (1.0 - smoothstep(0.0025, 0.012, pixel)) * 0.80)
          * mix(0.28, 1.0, southHighland) * (1.0 - rawCap);

        float h = 0.0038 * f1 + 0.0022 * f2 + 0.0011 * f3 + 0.013 * shield - 0.006 * caldera
          - 0.0155 * canyon - 0.0042 * hellasBowl + mPits.x * 0.82;
        float playaBright = smoothstep(0.58, 0.84, f1 + 0.5 - darkSeaRaw * 0.50) * (1.0 - darkSea);
        return vec4(h, sat(darkSea + canyon * 0.78), sat(playaBright), sat(mPits.y * 0.34 + caldera * 0.85));
      }

      void main() {
        vec3 p = normalize(vObjPos);
        vec3 N = normalize(vObjNormal);
        vec3 sun = normalize(vLocalSun);
        vec3 toEye = normalize(vLocalEye);
        float pixel = length(fwidth(p)) * 0.5;
        float mu = dot(N, sun);
        float nv = max(0.015, dot(N, toEye));
        float detailFade = 1.0 - smoothstep(0.0010, 0.0068, pixel);
        float micro = (sn3(uNoiseTex, p * 88.0) - 0.5) * 0.52 + (sn3(uNoiseTex, p * 220.0) - 0.5) * 0.48 * detailFade;

        vec3 upRef = abs(p.y) < 0.91 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
        vec3 t1 = normalize(cross(upRef, p));
        vec3 t2 = cross(p, t1);
        float eps = max(0.0016, min(0.0042, pixel * 1.12));

        vec3 col = vec3(0.0);

        if (${stdInt} == 0) {
          // 0 · Himawari-8 / Blue Marble 2012 巅峰地球
          vec4 e0 = evalEarthLand(p);
          float h1 = evalEarthLand(normalize(p + t1 * eps)).x;
          float h2 = evalEarthLand(normalize(p + t2 * eps)).x;
          vec3 grad = (t1 * (h1 - e0.x) + t2 * (h2 - e0.x)) / eps;
          float gl = length(grad);
          vec3 cGrad = gl > 1e-6 ? grad * min(gl, 1.20) / gl : vec3(0.0);
          float raking = mix(0.65, 1.85, 1.0 - smoothstep(0.05, 0.72, max(0.0, mu)));
          vec3 nDet = normalize(N - cGrad * ORBITAL_RELIEF * raking);

          float elev = e0.y;
          float isLand = e0.z;
          float mtn = e0.w;
          float latAbs = abs(p.y);
          float fHum = sFbm5(uNoiseTex, p * 4.4 + S_SHIFT + 3.1);
          float fSub = sFbm5(uNoiseTex, p * 14.0 + 8.7);
          // 拉开 5 大真实气候带色带过渡：赤道翡翠雨林 -> 副热带高压明快金沙荒漠 -> 温带林原 -> 寒带冷褐苔原 -> 极地雪盖！
          float subTropBelt = exp(-sq((latAbs - 0.35 + 0.08 * fHum) / 0.16));
          float eqRainBelt = exp(-sq(latAbs / 0.20));
          float moisture = sat(0.62 + 0.48 * fHum + 0.34 * eqRainBelt - 0.72 * subTropBelt - mtn * 0.22);
          float temp = sat(1.0 - latAbs * 1.08 - max(0.0, elev) * 0.35 - mtn * 0.42);
          float tundraZone = smoothstep(0.58, 0.82, latAbs + 0.09 * fHum) * (1.0 - smoothstep(0.84, 0.92, latAbs));

          // 清澈璀璨的宝石蓝大洋 -> 局部自然海湾/珊瑚礁绿松石浅滩（彻底取消整圈均匀荧光描边！）
          float reefPatch = smoothstep(0.34, 0.82, sn3(uNoiseTex, p * 11.5 + 3.8));
          float shelf = smoothstep(-0.055, 0.003, elev) * (1.0 - isLand) * (0.20 + 0.80 * reefPatch);
          float reef = smoothstep(-0.024, 0.003, elev) * (1.0 - isLand) * smoothstep(0.42, 0.82, sn3(uNoiseTex, p * 34.0 + 4.2)) * reefPatch;
          vec3 sea = mix(uDeepSea, uMidSea, smoothstep(-0.26, -0.015, elev));
          sea = mix(sea, uShallowSea, sat(shelf * 0.42 + reef * 0.68));

          // 清晰分明的 5 大气候带陆地生物群系：
          vec3 desert = mix(uSandDark, uSandBright, smoothstep(-0.22, 0.34, fSub + 0.22 * micro));
          float playa = smoothstep(0.64, 0.88, sn3(uNoiseTex, p * 20.0 + 2.3)) * (1.0 - smoothstep(0.14, 0.34, elev));
          desert = mix(desert, vec3(0.88, 0.81, 0.70), playa * 0.42);

          vec3 veg = mix(uSavanna, uForest, smoothstep(0.42, 0.70, moisture));
          veg = mix(veg, uRainforest, smoothstep(0.64, 0.86, moisture) * smoothstep(0.58, 0.88, temp));
          vec3 land = mix(desert, veg, smoothstep(0.28, 0.50, moisture));
          // 亚寒带/极地冷灰褐—铁锈苔原冻土色带（告别从绿直接跳白的生硬感！）
          vec3 tundraCol = mix(vec3(0.28, 0.25, 0.20), vec3(0.42, 0.36, 0.28), smoothstep(-0.25, 0.32, fSub));
          land = mix(land, tundraCol, sat(tundraZone * 0.82));
          land = mix(land, uRockBare * (0.84 + 0.32 * sn3(uNoiseTex, p * 44.0)), sat(mtn * 0.82));
          float ridgeSnow = smoothstep(0.56, 0.84, mtn * (0.65 + 0.55 * sn3(uNoiseTex, p * 48.0))) * (1.0 - smoothstep(0.22, 0.56, temp)) * isLand;
          float polarIce = smoothstep(0.83, 0.92, latAbs + 0.060 * fHum + 0.022 * fSub);
          float seaIceEdge = smoothstep(0.79, 0.86, latAbs + 0.07 * fSub) * (1.0 - isLand) * smoothstep(0.42, 0.78, sn3(uNoiseTex, p * 44.0));
          float snowMask = sat(max(max(polarIce, ridgeSnow * 0.88), seaIceEdge * 0.76));
          land *= 0.88 + 0.18 * micro + 0.08 * fSub;

          vec3 surf = mix(sea, land, isLand);
          surf = mix(surf, vec3(0.88, 0.93, 0.98), snowMask * 0.95);
          float liquidMask = (1.0 - isLand) * (1.0 - polarIce) * (1.0 - seaIceEdge * 0.7);

          // Himawari-8 级锐利立体 6 大云层环流 + 清晰偏移云影 + 云顶微体积立体光影
          vec2 cldInfo = evalNasaEarthClouds(p, uWeatherTime, pixel);
          float cld = cldInfo.x;
          float cldThick = cldInfo.y;
          vec3 sunTang = normalize(sun - N * mu + vec3(1e-5, 0.0, 0.0));
          float cldSh = evalNasaEarthClouds(normalize(p + sunTang * 0.010), uWeatherTime, pixel).x;
          float day = smoothstep(-0.10, 0.18, mu);
          surf *= 1.0 - 0.42 * cldSh * (1.0 - cld * 0.86) * day;

          // 克制清澈的蓝宝石瑞利空气透视（中心通透绝不发灰，越近边缘越呈晶莹天蓝！）
          float edgeRayleigh = spow(1.0 - nv, 2.6);
          surf = mix(surf, vec3(0.18, 0.48, 0.92), AERIAL_HAZE * 0.34 * edgeRayleigh * day);

          float nl = max(0.0, dot(mix(N, nDet, isLand), sun));
          vec3 H = normalize(sun + toEye);
          float nh = max(0.0, dot(N, H));
          float sunGlint = (0.34 * spow(nh, 130.0) + 0.055 * spow(nh, 18.0)) * liquidMask * (1.0 - cld * 0.94) * day * max(0.0, mu);

          vec3 litSurf = surf * uStarTint * (0.0042 + 1.24 * spow(nl, 0.84) * day) + vec3(1.0, 0.96, 0.88) * sunGlint;
          float cldBump = evalNasaEarthClouds(normalize(p + sunTang * 0.0045), uWeatherTime, pixel).x;
          float cldSlope = clamp(1.0 + (cld - cldBump) * 0.48, 0.78, 1.18);
          vec3 cloudBase = mix(vec3(0.76, 0.84, 0.94), vec3(0.98, 0.99, 1.0), smoothstep(0.15, 0.78, cldThick * 0.6 + max(0.0, mu) * 0.5));
          vec3 cloudCol = cloudBase * uStarTint * cldSlope * (0.005 + 1.15 * spow(max(0.0, mu), 0.72) * day);
          col = mix(litSurf, cloudCol, cld * 0.92);

          if (CITY_LIGHTS > 0.001) {
            float night = 1.0 - smoothstep(-0.14, 0.05, mu);
            float coastBand = isLand * (1.0 - smoothstep(0.008, 0.095, elev)) * smoothstep(0.22, 0.62, temp);
            float cluster = smoothstep(0.48, 0.78, sn3(uNoiseTex, p * 20.0 + 4.1));
            float highwayWeb = 1.0 - smoothstep(0.015, 0.075, abs(sn3(uNoiseTex, p * 88.0) - 0.5));
            float spark = smoothstep(0.64, 0.92, sn3(uNoiseTex, p * 140.0));
            vec3 cityCol = mix(vec3(1.20, 0.76, 0.34), vec3(0.72, 0.92, 1.15), smoothstep(0.74, 0.95, sn3(uNoiseTex, p * 45.0)));
            col += cityCol * coastBand * cluster * (0.36 * highwayWeb + 0.95 * spark) * night * (1.0 - cld * 0.78) * CITY_LIGHTS * 1.45;
          }

          // Blue Marble 晶莹璀璨的蓝宝石边缘瑞利光环 + 晨昏线一抹克制日落暖金
          float rim = spow(1.0 - nv, 3.1);
          float twilight = exp(-sq((mu + 0.02) / 0.14));
          vec3 rimCol = mix(vec3(0.18, 0.58, 1.0), vec3(0.95, 0.48, 0.22), twilight * 0.46);
          col += rimCol * rim * (0.018 + 0.62 * day + 0.22 * twilight);
        } else if (${stdInt} == 1) {
          // 1 · 超级地质火山行星（丰富多尺度非大气火山地貌 × 阶梯裂谷 × 熔岩湖 × 细腻半透明飘逸烟羽）
          float riftHot, sulfurDep, plume, plumeSh, stratHaze;
          vec4 v0 = evalVolcanicWorld(p, pixel, riftHot, sulfurDep, plume, plumeSh, stratHaze);
          float d1, d2, d3, d4, d5;
          float h1 = evalVolcanicWorld(normalize(p + t1 * eps), pixel, d1, d2, d3, d4, d5).x;
          float h2 = evalVolcanicWorld(normalize(p + t2 * eps), pixel, d1, d2, d3, d4, d5).x;
          vec3 grad = (t1 * (h1 - v0.x) + t2 * (h2 - v0.x)) / eps;
          float gl = length(grad);
          vec3 cGrad = gl > 1e-6 ? grad * min(gl, 1.35) / gl : vec3(0.0);
          float raking = mix(0.85, 2.35, 1.0 - smoothstep(0.04, 0.76, max(0.0, mu)));
          vec3 nDet = normalize(N - cGrad * ORBITAL_RELIEF * raking);

          float flood = v0.y;
          float calderaRift = v0.z;
          float pitLobe = v0.w;
          float reg = sat(0.48 + sFbm5(uNoiseTex, p * 5.2 + S_SHIFT) * 1.05 + micro * 0.22);
          float oxidePatch = smoothstep(0.38, 0.78, sn3(uNoiseTex, p * 6.8 + vec3(4.1, 12.2, 8.5)));

          // 极丰富真实的非大气火山地质色阶：暗青黑玄武溢流平原 + 古铜/赭红氧化凝灰古陆 + 淡姜黄/米金硫磺喷气矿晕！
          vec3 highland = mix(uRockBare, uHighlandBright, smoothstep(0.18, 0.82, reg));
          highland = mix(highland, uMineralTint, oxidePatch * 0.44);
          vec3 basaltPlain = mix(uMareDark * 0.76, uMareDark * 1.18, smoothstep(0.20, 0.82, pitLobe));
          vec3 ground = mix(highland, basaltPlain, sat(flood * 0.88));
          // 破火山口周边木卫一式硫磺/硅华矿床晕
          vec3 sulfurCol = mix(vec3(0.76, 0.62, 0.30), vec3(0.62, 0.34, 0.16), smoothstep(0.25, 0.80, sn3(uNoiseTex, p * 22.0)));
          ground = mix(ground, sulfurCol, sat(sulfurDep * 0.62));
          ground *= 1.0 - 0.36 * calderaRift;
          ground *= 0.86 + 0.24 * micro;

          float day = smoothstep(-0.10, 0.18, mu);
          ground *= 1.0 - 0.42 * plumeSh * day;

          // 脉冲星冷蓝光谱 uStarTint 真实驱动照明氛围 + 提亮通透地貌（告别偏暗发素与偏暖白！）
          float nl = max(0.0, dot(nDet, sun));
          float ls = nl / max(0.036, nl + nv);
          float direct = (0.46 * ls + 0.68 * nl) * smoothstep(-0.09, 0.04, mu);
          vec3 surfLit = ground * uStarTint * (direct * 1.42 + vec3(0.004, 0.006, 0.009));

          // 裂谷深底与破火山口恢复极克制但正视一眼可识别的高温微点（由 uLavaCore 驱动：火山星为暗红—橙白、碳晶脉冲星为冷电蓝—白炽！）
          float pulse = 0.95 + 0.05 * sin(uWeatherTime * 1.4 + reg * 7.0);
          float nightBoost = mix(1.05, 2.25, 1.0 - smoothstep(-0.18, 0.28, mu));
          vec3 meltLow = uLavaCore * vec3(1.15, 0.36, 0.30);
          vec3 melt = mix(meltLow, uLavaCore * 2.15, smoothstep(0.14, 0.72, riftHot));
          melt = mix(melt, mix(vec3(2.90, 2.50, 2.10), uLavaCore * 2.8 + vec3(0.6), 0.35), smoothstep(0.70, 0.96, riftHot));
          vec3 thermal = melt * spow(riftHot, 1.05) * nightBoost * pulse * 1.75;
          vec3 plumeGlow = uLavaCore * 0.85 * plume * smoothstep(0.02, 0.36, riftHot + sulfurDep * 0.22) * nightBoost * 0.72;

          // 半透明轻盈的 ISS 级火山烟霭 + 极薄平流层硫酸急流薄纱
          vec3 hazeCol = mix(uHazeTint, uAtmoTint * 1.15, 0.48) * uStarTint * (0.006 + 1.16 * spow(max(0.0, mu), 0.76) * day);
          vec3 plumeCol = mix(vec3(0.70, 0.78, 0.84), uHazeTint * 0.98, 0.42) * uStarTint * (0.006 + 1.18 * spow(max(0.0, mu), 0.72) * day);
          col = mix(surfLit + thermal, hazeCol, stratHaze * 0.40);
          col = mix(col, plumeCol + plumeGlow, plume * 0.64);
          col += thermal * 0.58;

          // 昼缘脉冲星冷蓝电离大气散射 × 晨昏线暖橙火山灰霞光（冷暖史诗氛围！）
          float rim = spow(1.0 - nv, 3.0);
          float twilight = exp(-sq((mu + 0.03) / 0.16));
          vec3 volcRim = mix(uAtmoTint * uStarTint * 1.25, vec3(0.98, 0.44, 0.18), twilight * 0.68);
          col += volcRim * rim * (0.018 + 0.56 * day + 0.44 * twilight) * (0.48 + 0.52 * VOLCANIC_HAZE);
        } else if (${stdInt} == 2) {
          // 2 · NASA LRO + 辉夜姬 + 嫦娥号集大成终极月球
          float mareTi, ridgeLine, raysLong;
          vec4 l0 = evalNasaLunar(p, pixel, mareTi, ridgeLine, raysLong);
          float d1, d2, d3;
          float h1 = evalNasaLunar(normalize(p + t1 * eps), pixel, d1, d2, d3).x;
          float h2 = evalNasaLunar(normalize(p + t2 * eps), pixel, d1, d2, d3).x;
          vec3 grad = (t1 * (h1 - l0.x) + t2 * (h2 - l0.x)) / eps;
          float gl = length(grad);
          vec3 cGrad = gl > 1e-6 ? grad * min(gl, 1.45) / gl : vec3(0.0);
          float raking = mix(0.90, 2.55, 1.0 - smoothstep(0.04, 0.78, max(0.0, mu)));
          vec3 nDet = normalize(N - cGrad * ORBITAL_RELIEF * raking);

          float mare = l0.y;
          float pitsDark = l0.z;
          float pitsBright = l0.w;
          float crispSoil = sn3(uNoiseTex, p * 46.0 + S_SHIFT) * 0.52 + sn3(uNoiseTex, p * 130.0) * 0.48 * detailFade;

          // LRO 真实矿物色彩美学：斜长岩亮高地 vs 富钛深蓝灰月海(静海) × 低钛暖褐灰月海(澄海)
          vec3 highland = mix(uRockBare, uHighlandBright, smoothstep(0.16, 0.84, 0.52 + (crispSoil - 0.5) * 0.54));
          vec3 tiHighMare = vec3(0.11, 0.135, 0.175); // 富钛微冷深青蓝玄武岩
          vec3 tiLowMare = vec3(0.165, 0.145, 0.125); // 低钛温润暗褐玄武岩
          vec3 mareCol = mix(tiLowMare, tiHighMare, mareTi) * (0.84 + 0.34 * crispSoil);
          vec3 albedo = mix(highland, mareCol, mare);
          albedo = mix(albedo, uMineralTint, smoothstep(0.45, 0.86, sn3(uNoiseTex, p * 3.8 + S_SHIFT)) * (1.0 - 0.65 * mare) * 0.16);
          albedo *= 1.0 - 0.38 * pitsDark;
          albedo = mix(albedo, uHighlandBright * 1.18, sat(pitsBright * 0.76));
          albedo += uHighlandBright * ridgeLine * 0.07;
          albedo *= 0.86 + 0.28 * micro;

          float nl = max(0.0, dot(nDet, sun));
          float ls = nl / max(0.032, nl + nv);
          float oppSurge = 1.0 + 0.12 * DUST_BLANKET * spow(max(0.0, dot(sun, toEye)), 4.0);
          float direct = (0.50 * ls + 0.60 * nl) * oppSurge * smoothstep(-0.085, 0.035, mu);
          col = albedo * uStarTint * (direct * 1.20 + vec3(0.0025, 0.0029, 0.0036));
        } else if (${stdInt} == 3) {
          // 3 · NASA Galileo / Juno 增强自然色欧罗巴×木卫三巅峰冰卫
          float chaos, hemiChem, iceRay, lenticulae, cryoPlume;
          vec4 i0 = evalNasaIcyMoon(p, pixel, chaos, hemiChem, iceRay, lenticulae, cryoPlume);
          float d1, d2, d3, d4, d5;
          float h1 = evalNasaIcyMoon(normalize(p + t1 * eps), pixel, d1, d2, d3, d4, d5).x;
          float h2 = evalNasaIcyMoon(normalize(p + t2 * eps), pixel, d1, d2, d3, d4, d5).x;
          vec3 grad = (t1 * (h1 - i0.x) + t2 * (h2 - i0.x)) / eps;
          float gl = length(grad);
          vec3 cGrad = gl > 1e-6 ? grad * min(gl, 1.12) / gl : vec3(0.0);
          float raking = mix(0.75, 2.05, 1.0 - smoothstep(0.04, 0.74, max(0.0, mu)));
          vec3 nDet = normalize(N - cGrad * ORBITAL_RELIEF * raking);

          float fineCrack = i0.y;
          float saltStain = i0.z;
          float freshAndResurf = i0.w;
          float frostTex = sn3(uNoiseTex, p * 36.0 + S_SHIFT);

          // 彻底告别哑光象牙黄石膏感！高通透冷蓝瓷白冰壳 × 深邃赤赭双脊与破碎混沌原微反差 + 水冰微晶反光！
          vec3 pureColdIce = mix(uIceClean, vec3(0.66, 0.86, 0.98), 0.32 + 0.34 * smoothstep(0.28, 0.80, freshAndResurf));
          vec3 ice = mix(pureColdIce, mix(uIceClean, uIceSalt, 0.38), hemiChem * (0.34 + 0.48 * frostTex) * 0.58);
          // 破碎浮冰混沌原（加深赤赭卤水冻结深缝与冷蓝碎冰板强烈微反差！）
          vec3 chaosCol = mix(uMareDark * 0.85, uMineralTint * 1.05, smoothstep(0.22, 0.78, frostTex));
          ice = mix(ice, chaosCol, sat(chaos * 0.94));
          // 透镜体微穹丘深赤赭点群
          ice = mix(ice, uMineralTint * 0.86, sat(lenticulae * 0.72));
          // 3 世代摆线双脊加深赤赭矿脉与深褐微沟反差
          ice = mix(ice, uMineralTint * 0.92, sat(saltStain * 0.62 + fineCrack * 0.84));
          ice = mix(ice, uMareDark * 0.78, sat(fineCrack * 0.56));
          // 新鲜多环冰撞击坑璀璨冷青白霜星芒
          ice = mix(ice, vec3(0.92, 0.98, 1.0), sat(iceRay * 0.92));
          // 两极清透冰青冷霜
          float polarFrost = smoothstep(0.74, 0.94, abs(p.y) + 0.08 * (frostTex - 0.5));
          ice = mix(ice, vec3(0.84, 0.94, 1.0), polarFrost * 0.52);
          ice *= 0.92 + 0.16 * micro;

          float nl = max(0.0, dot(nDet, sun));
          float ls = nl / max(0.032, nl + nv);
          float direct = (0.46 * ls + 0.64 * nl) * smoothstep(-0.085, 0.038, mu);
          // 真实水冰外壳微晶镜面反光 + 浅层冷蓝冰玉次表面通透感（绝非哑光石膏！）
          vec3 H = normalize(sun + toEye);
          float nh = max(0.0, dot(nDet, H));
          float smoothIceMask = (1.0 - sat(chaos * 0.85 + fineCrack * 0.65));
          float iceGlint = (0.11 * spow(nh, 34.0) + 0.18 * spow(nh, 115.0) * smoothIceMask) * smoothstep(0.0, 0.25, mu);
          float iceFresnel = spow(1.0 - nv, 3.0) * smoothstep(-0.06, 0.24, mu);
          col = ice * uStarTint * (direct * 1.24 + vec3(0.003, 0.005, 0.008))
            + vec3(0.76, 0.92, 1.0) * uStarTint * iceGlint
            + vec3(0.32, 0.68, 0.96) * iceFresnel * 0.26;
          // 局部活跃冰裂带上方极轻盈梦幻的冷冰蓝水汽微光
          col += vec3(0.42, 0.78, 1.0) * cryoPlume * smoothstep(-0.05, 0.25, mu) * 0.28;
          if (uAlbedo == 1) {
            col = ice * (0.78 + 0.18 * nv);
          } else if (uRelief > 0.5) {
            // 冰壳高程假色模式（供 vegad-ii 等双模式观测切换）
            float hNorm = sat(0.5 + i0.x * 165.0);
            vec3 hypso = mix(vec3(0.08, 0.22, 0.52), vec3(0.28, 0.78, 0.86), smoothstep(0.0, 0.52, hNorm));
            hypso = mix(hypso, vec3(0.96, 0.76, 0.32), smoothstep(0.48, 0.85, hNorm));
            hypso = mix(hypso, vec3(0.98, 0.96, 0.94), smoothstep(0.82, 1.0, hNorm));
            col = hypso * (0.18 + 0.92 * direct);
          }
        } else {
          // 4 · NASA Viking / MRO / 希望号 / 哈勃巅峰鲜活火星
          float windStreaks, spiralPolar, dustStorm, iceCloud, hellasFrost;
          vec4 m0 = evalNasaMars(p, pixel, windStreaks, spiralPolar, dustStorm, iceCloud, hellasFrost);
          float d1, d2, d3, d4, d5;
          float h1 = evalNasaMars(normalize(p + t1 * eps), pixel, d1, d2, d3, d4, d5).x;
          float h2 = evalNasaMars(normalize(p + t2 * eps), pixel, d1, d2, d3, d4, d5).x;
          vec3 grad = (t1 * (h1 - m0.x) + t2 * (h2 - m0.x)) / eps;
          float gl = length(grad);
          vec3 cGrad = gl > 1e-6 ? grad * min(gl, 1.35) / gl : vec3(0.0);
          float raking = mix(0.85, 2.45, 1.0 - smoothstep(0.04, 0.74, max(0.0, mu)));
          vec3 nDet = normalize(N - cGrad * ORBITAL_RELIEF * raking);

          float darkSea = m0.y;
          float playa = m0.z;
          float pitDark = m0.w;
          float fineDust = sn3(uNoiseTex, p * 42.0 + S_SHIFT) * 0.56 + sn3(uNoiseTex, p * 116.0) * 0.44 * detailFade;

          // 拉大暖杏高原 vs 冷青紫大瑟提斯暗区的冷暖反差，彻底告别暗褐发闷！
          vec3 ochre = mix(uSandDark, uSandBright, smoothstep(0.12, 0.80, 0.56 + (fineDust - 0.5) * 0.36 + playa * 0.38));
          vec3 basalt = mix(uMareDark * 0.76, vec3(0.16, 0.17, 0.24), smoothstep(0.22, 0.82, fineDust));
          vec3 ground = mix(ochre, basalt, sat(darkSea * 0.92));
          // 斜向亮沙风尾条纹（Wind Streaks）
          ground = mix(ground, mix(uSandBright * 1.12, uSandDark, 0.22), windStreaks * 0.34);
          // 希腊盆地淡粉白早霜雾盆
          ground = mix(ground, vec3(0.82, 0.72, 0.66), hellasFrost * 0.58);
          ground *= 1.0 - 0.24 * pitDark;
          // 正视清晰震撼的洁白螺旋暗槽极地冰帽（Chasma Boreale）
          ground = mix(ground, vec3(0.95, 0.95, 0.96), spiralPolar * 0.97);
          ground *= 0.91 + 0.16 * micro;

          float day = smoothstep(-0.09, 0.18, mu);
          float nl = max(0.0, dot(nDet, sun));
          float ls = nl / max(0.034, nl + nv);
          float direct = (0.44 * ls + 0.66 * nl) * smoothstep(-0.09, 0.04, mu);

          // 正视鲜明可见的暖奶油金区域沙尘暴锋面（带柔和下方尘影与亮暖卷顶）
          vec3 stormCol = vec3(0.96, 0.76, 0.48);
          vec3 surfWithStorm = mix(ground * (1.0 - 0.24 * dustStorm), stormCol, dustStorm * 0.84);

          // 火星独有双层光学大气：暖粉橘低空尘霾 + 希望号/哈勃实拍级清透淡天蓝水冰卷云 + 冷蓝晨昏暮光！
          float limb = spow(1.0 - nv, 2.5);
          float twilight = exp(-sq((mu + 0.02) / 0.18));
          vec3 limbScatter = mix(uAtmoTint, vec3(0.54, 0.80, 1.0), sat(twilight * 0.78 + iceCloud * 0.58));
          vec3 air = mix(surfWithStorm, limbScatter * 0.78, AERIAL_HAZE * 0.44 * limb * day);
          vec3 litGround = air * uStarTint * (direct * 1.32 + vec3(0.0032, 0.0036, 0.0044));
          // 清澈淡天蓝高空水冰卷云轻纱（既正视清晰又绝不挡水手谷与冷青暗区！）
          vec3 cloudTint = vec3(0.74, 0.89, 1.0) * uStarTint * (0.006 + 1.18 * spow(max(0.0, mu), 0.74) * day);
          col = mix(litGround, cloudTint, iceCloud * 0.58);
          float rim = spow(1.0 - nv, 3.2);
          col += limbScatter * rim * (0.016 + 0.52 * day + 0.28 * twilight) * 0.72;
        }

        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  material.addEventListener('dispose', () => noiseTex.dispose());
  return material;
}

export function createNasaSurfaceGlobe(THREE, radius, config = {}) {
  const std = config.standard || 'nasa-living-earth';

  // V25 全库固态天体升舱：四大固态标准（岩月/冰卫/火山/荒漠）全面接入通用多态太空摄影级引擎
  // （1024×512 HalfFloat 演化高度场 + 16步真投影 + Pike/Croft非对称坑 + 四频GPU锐坑 + 多态射线与原色天窗），
  // 完整透传每颗星的独立 seed、physics、专属 palette 与大气壳，严守“复用法则、绝不撞脸”！
  if (
    config.useLegacyNasaShader !== true
    && (
      std === 'nasa-lunar-regolith'
      || std === 'nasa-icy-cryotectonics'
      || std === 'nasa-volcanic-atmosphere'
      || std === 'nasa-mars-arid'
    )
  ) {
    const rawPhys = config.physics || {};
    const pal = config.palette || {};
    const nameStr = String(config.name || '');
    const seedVal = (config.seed ?? 0x44594741) >>> 0;

    let archetype = 'exo-regolith';
    let subType = 'default';
    let mappedPal = { ...pal };

    if (std === 'nasa-volcanic-atmosphere') {
      const isSulfurIo = (rawPhys.tidalHeating ?? 0) >= 0.70 || /vegab-i|sol-io|sulfur/i.test(nameStr);
      archetype = isSulfurIo ? 'io-sulfur-volcanic' : 'scorched-obsidian';
      mappedPal = {
        ...pal,
        highlandA: pal.highlandBright ?? (isSulfurIo ? '#d6bc68' : '#9a958b'),
        highlandB: pal.mineralTint ?? (isSulfurIo ? '#c88430' : '#b47448'),
        transitionCol: pal.rockBare ?? (isSulfurIo ? '#786840' : '#565963'),
        darkA: pal.mareDark ?? (isSulfurIo ? '#282218' : '#1c2432'),
        darkB: pal.rockBare ?? '#2b2328',
        excavCol: isSulfurIo ? '#eee6b8' : (pal.highlandBright ?? '#c8c4bc'),
        lavaCol: pal.lavaCore ?? '#ff8220',
      };
    } else if (std === 'nasa-icy-cryotectonics') {
      archetype = 'cryo-tholin';
      // 欧罗巴冰壳型 vs 冥卫一/天卫三双色托林裂谷型自动分化，彻底消灭冰卫撞脸！
      const isEuropa = /care-i|vegac-i|europa|ctitan-ii/i.test(nameStr) || ((seedVal % 3) === 0 && !/cfrost|mann|sir4|t1g/i.test(nameStr));
      subType = isEuropa ? 'europa-chaos' : 'charon-tholin';
      mappedPal = {
        ...pal,
        highlandA: pal.iceClean ?? pal.highlandBright ?? '#d8e8f4',
        highlandB: pal.mineralTint ?? '#a8b8c8',
        transitionCol: pal.iceSalt ?? pal.rockBare ?? '#8e7464',
        darkA: pal.mareDark ?? '#483834',
        darkB: pal.iceSalt ?? '#384658',
        excavCol: pal.iceClean ?? '#eaf6ff',
      };
    } else if (std === 'nasa-mars-arid') {
      archetype = 'arid-canyon';
      mappedPal = {
        ...pal,
        highlandA: pal.sandBright ?? '#d88e58',
        highlandB: pal.sandDark ?? '#9e4828',
        transitionCol: pal.mineralTint ?? pal.sandDark ?? '#7c4c38',
        darkA: pal.mareDark ?? '#282d3f',
        darkB: '#44343c',
        excavCol: pal.sandBright ?? '#ebb88a',
      };
    } else {
      // nasa-lunar-regolith：系外岩月群（严禁克隆月球地标，按各自 seed 与 palette 独立演化）
      archetype = 'exo-regolith';
      mappedPal = {
        ...pal,
        highlandA: pal.highlandBright ?? '#c2b298',
        highlandB: pal.mineralTint ?? '#9e7d62',
        transitionCol: pal.rockBare ?? '#68615b',
        darkA: pal.mareDark ?? '#2e3440',
        darkB: pal.mineralTint ?? '#263246',
        excavCol: pal.highlandBright ?? '#e2e0da',
      };
    }

    return createPhotorealSolidWorld(THREE, radius, {
      ...config,
      archetype,
      subType,
      palette: mappedPal,
      width: config.width || 1024,
      height: config.height || 512,
    });
  }

  const mat = createNasaSurfaceMaterial(THREE, config);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 92), mat);
  mesh.name = config.name || 'nasa-surface-globe';
  mesh.userData.nativeTrueFormGlobe = true;

  const phys = resolveSolidPlanetPhysics(config.physics || {});
  mesh.userData.starSpectralClass = phys.starSpectralClass;
  mesh.userData.starTint = phys.starTint;
  if (phys.atmoPressure >= 0.005 && config.attachAtmosphere !== false) {
    const atmoIntensity = Math.min(0.62, 0.22 + Math.pow(Math.min(1.5, phys.atmoPressure + 0.12 * phys.volcanism), 0.45) * 0.34);
    const atmo = createFeatheredAtmosphereMesh(THREE, radius, {
      color: config.palette?.atmoTint ?? '#52a8ff',
      sunsetColor: config.palette?.sunsetTint ?? '#dc8450',
      starSpectralClass: phys.starSpectralClass,
      intensity: atmoIntensity,
      thicknessRatio: 1.052,
      name: `${mesh.name}-atmosphere`,
    });
    mesh.add(atmo);
  }
  return mesh;
}
