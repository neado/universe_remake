/**
 * NASA 卡西尼 / 朱诺 / 航海家 / 哈勃级 气态与冰巨星多层流体云图引擎
 *
 * 解决痛点：彻底消除“表面云层太粗糙”、“古早贴图感”和“所有巨星复制木星横条纹”。
 * 核心机制：
 *  1. 由 planetary-physics-model.js 依据质量/引力、自转周期、形成演化、元素组成、温度与光谱自动决定大气动力学与云带结构；
 *  2. 垂直 3 层立体云顶光学透射（深层吸收云槽 -> 中层 5 级递进流体平流急流与 K-H 剪切羽丝/小白涡街 -> 顶层发丝级超细高空卷云与微弱错位云影）；
 *  3. 极区多边形/同心气旋涡环 + 外缘物理指数羽化瑞利/米氏大气柔晕。
 */

import { getSharedNoiseBytes, createSharedRingMesh } from './celestial-primitives.js';
import { resolveGasGiantPhysics } from './planetary-physics-model.js';
import { createFeatheredAtmosphereMesh } from './planetary-physics-engine.js';

function createFluidNoiseTex(THREE, seed) {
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

const GAS_VERTEX = /* glsl */ `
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

export function createNasaGasGiantGlobe(THREE, radius, config = {}) {
  const phys = resolveGasGiantPhysics(config.physics || {});
  const seed = config.seed ?? 0x4f78c8;
  const noiseTex = createFluidNoiseTex(THREE, seed);
  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedTime = { value: 0 };

  // 按 Sudarsky 光谱分类与元素组成推导默认物理真实色板（允许按星系微调）
  const defaultPalettes = {
    'ice-methane': {
      deep: '#071b48',
      mid: '#154796',
      zone: '#4290d8',
      accent: '#126492',
      cirrus: '#f2f8ff',
      polar: '#3d86bf',
      atmo: '#56b4ff',
      glow: '#ff6a28',
    },
    'class-I-saturnian': {
      deep: '#6f614c',
      mid: '#b29e7e',
      zone: '#dfd3bc',
      accent: '#9c8668',
      cirrus: '#efe8d8',
      polar: '#5d6b76',
      atmo: '#cbb896',
      glow: '#ff7832',
    },
    'class-I-jovian': {
      deep: '#4b2d22',
      mid: '#9f6b4b',
      zone: '#e3d5be',
      accent: '#b8764c',
      cirrus: '#f2eadc',
      polar: '#444652',
      atmo: '#c8b092',
      glow: '#ff702c',
    },
    'class-II-water': {
      deep: '#2b4768',
      mid: '#6c8fb2',
      zone: '#dce6ef',
      accent: '#9db4c8',
      cirrus: '#f5f8fc',
      polar: '#3b5675',
      atmo: '#8cc0ef',
      glow: '#ff702c',
    },
    'class-III-clear': {
      deep: '#101f42',
      mid: '#1f4178',
      zone: '#4a74ad',
      accent: '#284d85',
      cirrus: '#c2d8f0',
      polar: '#152950',
      atmo: '#5690e0',
      glow: '#d84a1c',
    },
    'class-V-silicate': {
      deep: '#1a151c',
      mid: '#52342c',
      zone: '#b57b52',
      accent: '#82462e',
      cirrus: '#e4b888',
      polar: '#24222c',
      atmo: '#c28052',
      glow: '#ff5c1c',
    },
  };

  const basePal = defaultPalettes[phys.sudarskyClass] || defaultPalettes['ice-methane'];
  const pal = { ...basePal, ...(config.palette || {}) };

  const classInt =
    phys.sudarskyClass === 'ice-methane' ? 0
      : phys.sudarskyClass === 'class-V-silicate' ? 1
        : phys.sudarskyClass === 'class-I-saturnian' ? 2
          : phys.sudarskyClass === 'class-II-water' ? 3
            : phys.sudarskyClass === 'class-III-clear' ? 5
              : 4; // 4 = class-I-jovian

  let s = (seed ^ 0x9e3779b9) >>> 0;
  const rnd = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const phase = (rnd() * 6.283).toFixed(3);
  const hasRing = Boolean(config.ring);
  const ringInner = config.ring?.innerRatio ?? 1.24;
  const ringOuter = config.ring?.outerRatio ?? 2.38;
  const ringDensity = config.ring?.density ?? 0.88;

  const spotLon = (config.greatSpot?.lon ?? 1.24).toFixed(3);
  const spotLat = (config.greatSpot?.lat ?? -0.26).toFixed(3);
  const spotRx = (config.greatSpot?.rx ?? 0.21).toFixed(3);
  const spotRy = (config.greatSpot?.ry ?? 0.105).toFixed(3);
  const spotStrength = (config.greatSpot?.strength ?? (classInt === 0 ? 0.65 : 0.55)).toFixed(3);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uWeatherTime: sharedTime,
      uDeep: { value: new THREE.Color(pal.deep) },
      uMid: { value: new THREE.Color(pal.mid) },
      uZone: { value: new THREE.Color(pal.zone) },
      uAccent: { value: new THREE.Color(pal.accent) },
      uCirrus: { value: new THREE.Color(pal.cirrus) },
      uPolar: { value: new THREE.Color(pal.polar) },
      uAtmo: { value: new THREE.Color(pal.atmo) },
      uGlow: { value: new THREE.Color(pal.glow) },
      uStarTint: { value: new THREE.Color(phys.starTint) },
    },
    vertexShader: GAS_VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoiseTex;
      uniform float uWeatherTime;
      uniform vec3 uDeep, uMid, uZone, uAccent, uCirrus, uPolar, uAtmo, uGlow, uStarTint;
      varying vec3 vObjPos, vObjNormal, vLocalEye, vLocalSun;

      float sat(float x) { return clamp(x, 0.0, 1.0); }
      float sq(float x) { return x * x; }
      float spow(float x, float e) { return pow(max(x, 1e-5), e); }

      mat2 r2(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, s, -s, c);
      }

      float gn3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec2 uv = i.xy + i.z * vec2(37.0, 17.0) + f.xy;
        vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
        return mix(rg.r, rg.g, f.z) - 0.5;
      }

      float fbmCloud(vec3 p) {
        return gn3(p) * 0.52
          + gn3(p * 2.09 + 13.7) * 0.27
          + gn3(p * 4.21 - 8.3) * 0.14
          + gn3(p * 8.43 + 4.1) * 0.07;
      }

      // 高精流体旋涡扭转（带精致环壁与柔和丝流）
      void stormVortex(inout vec2 ll, vec2 center, vec2 radii, float spin, inout float ringGlow, inout float coreMask) {
        vec2 d = ll - center;
        d.x = atan(sin(d.x), cos(d.x) + 1e-6);
        d /= radii;
        float r = length(d);
        if (r > 2.4) return;
        float twist = spin * exp(-1.35 * r * r);
        vec2 v = r2(twist) * d;
        ll += (v - d) * radii;
        ringGlow += 0.34 * exp(-sq((r - 0.86) * 5.2));
        coreMask = max(coreMask, exp(-sq(r * 1.18)));
      }

      // 评估高空发丝状冰晶卷云 + 伴生甲烷云帽 + 活跃对流风暴爆发团（航海家二号/哈勃海王星标志现象！）
      float evalHighCirrus(vec3 p, float lat, float lon, float drift, vec2 spotLL, vec2 spot2LL, float pixel) {
        float detailFade = 1.0 - smoothstep(0.0012, 0.0072, pixel);
        float cDrift = drift * 1.45;
        vec3 q = vec3(cos(lon + cDrift) * cos(lat), sin(lat), sin(lon + cDrift) * cos(lat));
        float w1 = fbmCloud(q * vec3(4.2, 17.0, 4.2) + ${phase});
        float w2 = fbmCloud(q * vec3(11.0, 50.0, 11.0) + w1 * 1.7);
        vec3 sCoord = q + vec3(0.0, w1 * 0.036 + w2 * 0.012, 0.0);
        // 超细纤维丝（高速风切发丝质感）
        float fSilk = gn3(sCoord * vec3(7.0, 82.0, 7.0) + w2 * 2.2) + 0.5;
        float fHair = gn3(sCoord * vec3(18.0, 200.0, 18.0) + fSilk * 1.8) + 0.5;
        float fMicro = (gn3(sCoord * vec3(42.0, 400.0, 42.0) + fHair * 1.5) + 0.5) * detailFade + 0.5 * (1.0 - detailFade);
        float strands = fSilk * 0.46 + fHair * 0.36 + fMicro * 0.18;

        // 1. 大暗斑（Great Dark Spot）南缘与东北缘极为醒目的洁白伴生甲烷卷云帽（海王星灵魂地标！）
        vec2 ds = vec2(atan(sin(lon - spotLL.x), cos(lon - spotLL.x)), lat - spotLL.y);
        float sr = length(ds / vec2(${spotRx}, ${spotRy}));
        float compArc = exp(-sq((sr - 1.02) * 2.6)) * smoothstep(-0.35, 0.45, -ds.y / ${spotRy} + 0.35 * ds.x / ${spotRx});
        float compTrail = exp(-sq((ds.y + ${spotRy} * 0.85) / 0.032)) * smoothstep(-0.08, 0.18, ds.x) * (1.0 - smoothstep(0.18, 0.58, ds.x));
        float companion = (compArc * 1.05 + compTrail * 0.85) * smoothstep(0.32, 0.74, strands + 0.12);

        // 2. 小暗斑 Scooter（快速三角洁白甲烷高空云羽，环绕小黑斑！）
        vec2 ds2 = vec2(atan(sin(lon - spot2LL.x), cos(lon - spot2LL.x)), lat - spot2LL.y);
        float sr2 = length(ds2 / vec2(0.12, 0.058));
        float scooter = exp(-sq((sr2 - 0.95) * 3.0)) * smoothstep(-0.20, 0.65, ds2.y / 0.058 + 0.3) * smoothstep(0.36, 0.78, strands + 0.10);

        // 3. 中纬活跃对流爆发白斑与拉丝尾迹（哈勃实拍级明亮甲烷对流风暴团！）
        vec2 ds3 = vec2(atan(sin(lon - (spotLL.x - 0.52)), cos(lon - (spotLL.x - 0.52))), lat - 0.12);
        float convStorm = exp(-sq(ds3.x / 0.14) - sq((ds3.y - 0.05 * sin(ds3.x * 10.0)) / 0.026)) * smoothstep(0.38, 0.76, strands + 0.14);

        // 4. 纤锐优雅的高速急流卷云发丝带
        float jetA = exp(-sq((lat - 0.44 + 0.028 * w1) / 0.018)) * smoothstep(0.52, 0.82, strands) * smoothstep(-0.25, 0.60, sin(lon * 2.2 + 1.2 + w1 * 4.0));
        float jetB = exp(-sq((lat + 0.54 + 0.024 * w1) / 0.017)) * smoothstep(0.54, 0.84, strands) * smoothstep(-0.15, 0.70, cos(lon * 3.0 - 0.9 + w2 * 5.0));
        float jetC = exp(-sq((lat + 0.04 + 0.022 * w2) / 0.013)) * smoothstep(0.58, 0.86, strands) * smoothstep(0.0, 0.72, sin(lon * 3.8 + 1.8));
        float polarWisp = exp(-sq((abs(lat) - 1.12) / 0.042)) * smoothstep(0.50, 0.82, strands) * 0.68;
        return sat(max(max(companion * 0.98, max(scooter * 0.90, convStorm * 0.88)), max(max(jetA * 0.82, jetB * 0.74), max(jetC * 0.54, polarWisp))));
      }

      void main() {
        vec3 sphere = normalize(vObjPos);
        vec3 N = normalize(vObjNormal);
        vec3 L = normalize(vLocalSun);
        vec3 V = normalize(vLocalEye);
        float pixel = length(fwidth(sphere)) * 0.5;
        float mu = dot(N, L);
        float nv = max(0.015, dot(N, V));
        float lat = asin(clamp(sphere.y, -1.0, 1.0));
        float lon = (abs(sphere.x) + abs(sphere.z)) > 1e-5 ? atan(sphere.z, sphere.x) : 0.0;
        float drift = uWeatherTime * 0.010;

        vec2 ll = vec2(lon + drift, lat);
        float ringGlow = 0.0;
        float spotCore = 0.0;
        float spot2Core = 0.0;

        // 依据物理模型加载反气旋大黑斑、小黑斑与中纬涡旋链
        vec2 spotCenter = vec2(${spotLon}, ${spotLat});
        vec2 spot2Center = vec2(${spotLon} - 0.44, 0.34);
        stormVortex(ll, spotCenter, vec2(${spotRx}, ${spotRy}), ${(classInt === 0 ? -2.8 : 3.6).toFixed(2)}, ringGlow, spotCore);
        if (${classInt} == 0) {
          stormVortex(ll, spot2Center, vec2(0.115, 0.056), 2.5, ringGlow, spot2Core);
        }
        if (${phys.ovalChainStrength.toFixed(3)} > 0.08) {
          float tmpC = 0.0;
          stormVortex(ll, vec2(${spotLon} - 1.65, -0.56), vec2(0.09, 0.048), 2.8, ringGlow, tmpC);
          stormVortex(ll, vec2(${spotLon} + 1.15, 0.42), vec2(0.11, 0.055), -2.6, ringGlow, tmpC);
          stormVortex(ll, vec2(${spotLon} - 0.82, 0.58), vec2(0.08, 0.044), 2.4, ringGlow, tmpC);
        }

        // 5 级递进尺度流体旋转平流（Rhines 尺度决定带数与丝绸纤细度）
        vec3 p = vec3(cos(ll.x), sin(ll.x), ll.y);
        float shear = (0.075 * sin(ll.y * ${(phys.jetBandCount * 1.4).toFixed(2)} + ${phase})
          + 0.032 * sin(ll.y * ${(phys.jetBandCount * 3.1).toFixed(2)} + 0.7)) * ${phys.khShear.toFixed(3)};
        p.xy = r2(shear) * (p.xy * cos(ll.y));

        for (int i = 0; i < 5; i++) {
          float f = 6.2 * exp2(float(i));
          vec3 a = p * vec3(f, f, f * 2.1) + vec3(${phase});
          vec2 warp = vec2(gn3(a), gn3(a + 37.0));
          float wAmp = ${(classInt === 0 ? '0.88' : '1.32')} * ${phys.khShear.toFixed(3)};
          p.xy = r2(wAmp * warp.x / f) * p.xy;
          p.z += (wAmp * 0.48) * warp.y / f;
        }

        float v = p.z;
        float detailFade = 1.0 - smoothstep(0.0012, 0.007, pixel);
        float mesoSilk = fbmCloud(p * vec3(16.0, 16.0, 96.0));
        float fineSilk = fbmCloud(p * vec3(44.0, 44.0, 230.0) + 140.0) * detailFade;
        // 清晰生动的带间边界开尔文-亥姆霍兹波浪（K-H Waves）与切变涡列
        float khEdge = exp(-sq((abs(lat) - 0.28) / 0.09)) + 0.85 * exp(-sq((abs(lat) - 0.58) / 0.08));
        float khWave = sin(lon * 20.0 + v * 52.0 + mesoSilk * 6.0) * khEdge * 0.11 * ${phys.khShear.toFixed(3)};

        vec3 deckColor = vec3(0.0);
        float cloudHeight = 0.5;

        if (${classInt} == 0) {
          // 0 · 航海家二号 + 哈勃 + JWST 巅峰冰巨星（急流分带+K-H波+大/小黑斑+伴生甲烷云帽+明亮南极兜帽+倾斜磁极极光！）
          float broad = 0.50
            + 0.19 * cos(v * 4.2 + 0.35)
            + 0.12 * sin(v * 9.4 - 0.4)
            + 0.072 * cos(v * 18.8 + 1.1)
            + 0.036 * sin(v * 38.0 + mesoSilk * 2.8);
          float silkTex = mesoSilk * 0.14 + fineSilk * 0.085 + khWave;
          cloudHeight = sat(broad + silkTex);

          // 极富层次感的大气色带：深邃钴蓝赤道槽 -> 鲜明海蓝中纬急流 -> 清澈孔雀青亮带
          deckColor = mix(uDeep, uMid, smoothstep(0.12, 0.54, cloudHeight));
          deckColor = mix(deckColor, uZone, smoothstep(0.46, 0.88, cloudHeight));
          // 中高纬细腻青碧色硫化氢/光化学副带（打破单调纯蓝！）
          float cyanBelt = exp(-sq((lat - 0.36) / 0.16)) + 0.8 * exp(-sq((lat + 0.46) / 0.18));
          deckColor = mix(deckColor, uAccent, sat(cyanBelt * (0.45 + 0.55 * (0.5 - mesoSilk))) * 0.42);

          // 清晰深邃的大黑斑（Great Dark Spot）与第二小黑斑（Dark Spot 2）+ 细腻亮边环壁
          deckColor = mix(deckColor, uDeep * 0.38, sat(spotCore * ${spotStrength} * 0.88 + spot2Core * 0.56));
          deckColor += uZone * ringGlow * 0.24;

          // 南/北极区标志性明亮青白极地兜帽涡旋（Polar Hood：哈勃实拍冰巨星最惊艳结构之一！）
          float southHood = smoothstep(0.84, 1.38, -lat + 0.05 * sin(lon * 3.0 + mesoSilk * 4.0));
          float northCollar = exp(-sq((lat - 1.06) / 0.11)) * (0.65 + 0.35 * sin(lon * 5.0 + mesoSilk * 4.0));
          float polarVortex = smoothstep(1.18, 1.48, abs(lat));
          vec3 hoodCol = mix(uPolar * 1.15, vec3(0.54, 0.84, 0.96), 0.52) * (0.90 + 0.18 * sin(v * 56.0 + mesoSilk * 3.0));
          deckColor = mix(deckColor, hoodCol, sat(southHood * 0.62 + northCollar * 0.45));
          deckColor = mix(deckColor, uDeep * 0.72, polarVortex * 0.42);

          // 顶层发丝状甲烷冰晶卷云 + 伴生亮白云帽 + 向深蓝下层云顶投射的清晰错位阴影！
          float cirrus = evalHighCirrus(sphere, lat, lon, drift, spotCenter, spot2Center, pixel) * ${phys.cirrusIntensity.toFixed(3)};
          vec3 sunTang = normalize(L - N * mu + vec3(1e-5, 0.0, 0.0));
          vec3 pShad = normalize(sphere + sunTang * 0.011);
          float latS = asin(clamp(pShad.y, -1.0, 1.0));
          float lonS = atan(pShad.z, pShad.x);
          float cirrusShadow = evalHighCirrus(pShad, latS, lonS, drift, spotCenter, spot2Center, pixel) * ${phys.cirrusIntensity.toFixed(3)};

          deckColor *= 1.0 - 0.38 * cirrusShadow * (1.0 - cirrus * 0.86) * smoothstep(-0.04, 0.25, mu);
          deckColor = mix(deckColor, uCirrus, cirrus * 0.94);
        } else if (${classInt} == 1) {
          // 1 · Sudarsky Class-V 硅酸盐热巨星（潮汐锁定大 Rossby 半径：2–3 条宽阔赤道超自转急流 + 东移热斑 Chevron 锋面 + 暗铁凝结撕裂羽，彻底告别木星横条！）
          float hotLon = atan(sin(lon - ${spotLon}), cos(lon - ${spotLon}) + 1e-6);
          float chevronLat = lat - 0.16 * hotLon * exp(-sq(lat * 2.4)) * exp(-sq(hotLon * 0.95));
          float superJet = 0.50
            + 0.24 * cos(chevronLat * 3.8 + mesoSilk * 2.2)
            + 0.12 * sin(chevronLat * 7.6 + hotLon * 1.4 + mesoSilk * 3.4)
            + 0.05 * cos(v * 14.0 + fineSilk * 4.0);
          float ironPlume = smoothstep(0.18, 0.78, fbmCloud(p * vec3(7.5, 7.5, 22.0) + vec3(1.4, -0.8, 0.6)) + 0.52);
          float hotChevron = exp(-sq((hotLon - 0.18) / 0.68) - sq((lat - 0.04) / 0.42));
          cloudHeight = sat(superJet + (ironPlume - 0.5) * 0.34 + fineSilk * 0.09);

          // 煤黑/紫灰深层暗铁槽 -> 焦褐赤铜超自转流 -> 炽热香槟金硅酸盐冷凝云峰
          deckColor = mix(uDeep, uMid, smoothstep(0.14, 0.52, cloudHeight));
          deckColor = mix(deckColor, uZone, smoothstep(0.46, 0.86, cloudHeight + hotChevron * 0.22));
          deckColor = mix(deckColor, uAccent, sat(ironPlume * 0.62 * (1.0 - hotChevron * 0.45)));
          // 东移炽热硅酸盐凝结亮点与斜向撕裂云丝
          float silWisps = smoothstep(0.56, 0.88, cloudHeight + mesoSilk * 0.24) * (0.45 + 0.55 * hotChevron);
          deckColor = mix(deckColor, uCirrus, silWisps * 0.44);
          deckColor = mix(deckColor, uDeep * 0.48, sat(spotCore * ${spotStrength} * 0.55));
          // 高纬冷却氧化钛/钒暗紫极区
          float polarCool = smoothstep(0.92, 1.44, abs(lat));
          deckColor = mix(deckColor, uPolar * (0.76 + 0.30 * (0.5 + mesoSilk)), polarCool * 0.78);
        } else if (${classInt} == 2) {
          // 2 · Sudarsky Class-I 土星型柔绒氨云巨星（丝绸温润多带 + 极区卡西尼六边形急流 + 纤细白色氨雷暴长丝）
          float jFreq = ${(phys.jetBandCount * 1.28).toFixed(2)};
          float bWave = 0.15 * cos(v * jFreq - 0.3 + ${phase})
            + 0.085 * sin(v * jFreq * 2.05 + 1.1)
            + 0.048 * cos(v * jFreq * 3.9 + mesoSilk * 2.0)
            + 0.024 * sin(v * jFreq * 7.6 + fineSilk * 2.4);
          cloudHeight = sat(0.52 + bWave + mesoSilk * 0.13 + fineSilk * 0.065 + khWave * 0.65 + ringGlow * 0.28);
          deckColor = mix(uDeep, uMid, smoothstep(0.10, 0.50, cloudHeight));
          deckColor = mix(deckColor, uZone, smoothstep(0.42, 0.88, cloudHeight));
          deckColor = mix(deckColor, uAccent, smoothstep(0.32, 0.74, mesoSilk + 0.5) * 0.22);
          // 白色氨雷暴长尾羽（Great White Spot 型纤细对流拖尾）
          float stormBand = exp(-sq((lat - 0.34 + 0.03 * mesoSilk) / 0.038)) * smoothstep(0.46, 0.82, 0.5 + mesoSilk * 0.9 + fineSilk * 0.5);
          deckColor = mix(deckColor, uCirrus, sat(stormBand * 0.62 + ringGlow * 0.38));
          // 卡西尼标志性极区六边形急流与深青灰极涡眼
          float hexMod = 0.036 * cos(lon * 6.0 + 0.4 + uWeatherTime * 0.015);
          float hexEdge = exp(-sq((abs(lat) - (1.18 + hexMod)) / 0.032));
          float hexInterior = smoothstep(1.14 + hexMod, 1.44 + hexMod, abs(lat));
          deckColor = mix(deckColor, uPolar * (0.74 + 0.28 * (0.5 + mesoSilk)), hexInterior * 0.82);
          deckColor += uZone * hexEdge * 0.16;
          deckColor = mix(deckColor, uDeep * 0.45, smoothstep(1.38, 1.54, abs(lat)) * 0.62);
        } else if (${classInt} == 3) {
          // 3 · Sudarsky Class-II 水云气态巨星（高反照率蓬松洁白水冰云砧 + 蓝灰深槽 + 错位高空云影）
          float jFreq = ${(phys.jetBandCount * 1.12).toFixed(2)};
          float bWave = 0.17 * cos(v * jFreq + 0.2 + ${phase})
            + 0.105 * sin(v * jFreq * 2.1 - 0.8)
            + 0.062 * cos(v * jFreq * 4.2 + mesoSilk * 2.8);
          float anvilField = fbmCloud(p * vec3(11.0, 11.0, 48.0) + vec3(2.3, -1.7, 0.9));
          cloudHeight = sat(0.50 + bWave + mesoSilk * 0.19 + fineSilk * 0.10 + khWave * 0.95);
          deckColor = mix(uDeep, uMid, smoothstep(0.10, 0.52, cloudHeight));
          deckColor = mix(deckColor, uZone, smoothstep(0.44, 0.84, cloudHeight));
          // 蓬松亮白高空水冰对流云砧 + 错位微影
          float whiteAnvil = smoothstep(0.54, 0.86, cloudHeight + anvilField * 0.38 + ringGlow * 0.48);
          float shadowAnvil = smoothstep(0.54, 0.86, cloudHeight + fbmCloud((p + vec3(0.015, 0.01, 0.0)) * vec3(11.0, 11.0, 48.0) + vec3(2.3, -1.7, 0.9)) * 0.38);
          deckColor *= 1.0 - 0.22 * shadowAnvil * (1.0 - whiteAnvil * 0.85) * smoothstep(0.0, 0.35, mu);
          deckColor = mix(deckColor, uCirrus, whiteAnvil * 0.76);
          deckColor = mix(deckColor, uAccent * 0.72, sat(spotCore * ${spotStrength} * 0.52));
          float polar = smoothstep(1.06, 1.48, abs(lat));
          deckColor = mix(deckColor, uPolar * (0.80 + 0.26 * (0.5 + mesoSilk)), polar * 0.68);
        } else if (${classInt} == 5) {
          // 5 · Sudarsky Class-III 清澈碱金属热巨星（Na/K 吸收深海靛蓝大气 + 稀疏高空硫化物柔纱 + 强磁层电离极光，零木星条纹！）
          float broad = 0.50
            + 0.16 * cos(v * 4.6 + ${phase})
            + 0.095 * sin(v * 9.8 + mesoSilk * 2.4)
            + 0.055 * cos(v * 20.5 + fineSilk * 3.0);
          cloudHeight = sat(broad + mesoSilk * 0.16 + fineSilk * 0.08 + khWave * 0.75);
          deckColor = mix(uDeep, uMid, smoothstep(0.14, 0.58, cloudHeight));
          deckColor = mix(deckColor, uZone, smoothstep(0.50, 0.90, cloudHeight));
          // 稀疏丝绸高空薄纱急流
          float thinVeil = smoothstep(0.58, 0.88, cloudHeight + fbmCloud(p * vec3(9.0, 9.0, 42.0) + 7.1) * 0.34);
          deckColor = mix(deckColor, uCirrus, thinVeil * 0.42);
          deckColor = mix(deckColor, uDeep * 0.42, sat(spotCore * ${spotStrength} * 0.72));
          deckColor += uZone * ringGlow * 0.26;
          float polar = smoothstep(1.02, 1.48, abs(lat));
          deckColor = mix(deckColor, uPolar * (0.72 + 0.32 * (0.5 + mesoSilk)), polar * 0.72);
        } else {
          // 4 · Sudarsky Class-I 朱诺级木星型高引力多带（密带急流 + 赤道蓝灰冷槽羽簇 Festoons + 旋眼反气旋大斑 + 朱诺深蓝灰多气旋极帽）
          float jFreq = ${(phys.jetBandCount * 1.18).toFixed(2)};
          float bWave = 0.18 * cos(v * jFreq - 0.4 + ${phase})
            + 0.11 * sin(v * jFreq * 1.95 + 1.2)
            + 0.068 * cos(v * jFreq * 3.5 + mesoSilk * 2.6)
            + 0.034 * sin(v * jFreq * 7.0 + fineSilk * 3.2);
          cloudHeight = sat(0.49 + bWave + mesoSilk * 0.18 + fineSilk * 0.10 + khWave + ringGlow * 0.34);
          deckColor = mix(uDeep, uMid, smoothstep(0.12, 0.54, cloudHeight));
          deckColor = mix(deckColor, uZone, smoothstep(0.46, 0.88, cloudHeight));
          // 赤道北缘经典蓝灰冷槽羽簇（Festoons）
          float festoonZone = exp(-sq((lat - 0.14) / 0.065));
          float festoon = festoonZone * smoothstep(0.42, 0.82, 0.5 + 0.45 * sin(lon * 11.0 + mesoSilk * 5.0) + fineSilk * 0.4);
          deckColor = mix(deckColor, mix(uPolar, uDeep, 0.45), festoon * 0.48);
          // 醒目的反气旋大赤斑旋涡核心 + 亮白环壁 + 南纬椭圆白斑
          vec3 spotTint = mix(uAccent * 1.12, vec3(0.76, 0.28, 0.15), 0.42);
          deckColor = mix(deckColor, spotTint, sat(spotCore * ${spotStrength} * 0.86));
          deckColor = mix(deckColor, uCirrus, sat(ringGlow * 0.62));
          // 朱诺号深青灰多涡旋极区
          float polar = smoothstep(1.06, 1.48, abs(lat));
          float junoCyclones = 0.5 + 0.5 * sin(lon * 7.0 + lat * 18.0 + mesoSilk * 5.0);
          deckColor = mix(deckColor, uPolar * (0.70 + 0.36 * junoCyclones), polar * 0.80);
        }

        // 高空雾霾光学透视（轻透保细节，突出多层大气清晰纵深）
        float hazeFactor = ${phys.hazeDepth.toFixed(3)} * (0.08 + 0.52 * spow(1.0 - nv, 2.2));
        deckColor = mix(deckColor, mix(uAtmo, uZone, 0.35) * 0.80, hazeFactor * 0.36);

        // 深空物理光照：严格纯黑夜面 + 晶莹临边散射 + JWST 实测冰巨星倾斜磁极极光微辉 + 可选深层热辐射
        float lit = spow(sat((mu + 0.085) / 1.085), 0.76);
        float twilight = smoothstep(-0.18, 0.20, mu);
        float limb = spow(1.0 - nv, 2.75);
        vec3 col = deckColor * uStarTint * (0.0036 + 0.022 * twilight + 1.24 * lit) * (1.06 - 0.12 * limb);
        col += uAtmo * limb * (0.010 + 0.56 * lit + 0.10 * twilight) * 0.68;

        if (${classInt} == 0 || ${classInt} == 5) {
          // JWST 实测冰巨星/强磁层脉冲巨星极光纤细柔弧（紧贴磁极环平滑拉丝，杜绝发霉斑块）
          vec3 magPole = normalize(vec3(0.32, 0.90, 0.28));
          float magLat = dot(sphere, magPole);
          float aurOval = exp(-sq((abs(magLat) - 0.915) / 0.018));
          float aurSilk = smoothstep(0.36, 0.84, 0.52 + 0.34 * sin(lon * 6.0 + uWeatherTime * 0.08) + 0.28 * mesoSilk);
          float darkSide = 1.0 - smoothstep(-0.18, 0.16, mu);
          vec3 aurA = ${classInt} == 5 ? vec3(0.26, 0.62, 1.0) : vec3(0.18, 0.72, 1.0);
          vec3 aurB = ${classInt} == 5 ? vec3(0.58, 0.44, 1.0) : vec3(0.38, 0.92, 0.86);
          col += mix(aurA, aurB, aurSilk) * aurOval * aurSilk * darkSide * 0.34;
        }

        if (${phys.nightThermal.toFixed(3)} > 0.01) {
          float gap = sat((0.48 - cloudHeight) * 2.15) * (0.55 + 0.45 * exp(-lat * lat * 2.4));
          float nightMask = 1.0 - smoothstep(-0.22, 0.34, mu);
          col += uGlow * gap * (0.14 + 0.86 * nightMask) * ${phys.nightThermal.toFixed(3)} * 0.66;
        }

        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  mat.addEventListener('dispose', () => noiseTex.dispose());

  const geo = new THREE.SphereGeometry(radius, 128, 92);
  if (phys.oblate !== 1.0) geo.scale(1, phys.oblate, 1);
  const body = new THREE.Mesh(geo, mat);
  body.name = config.name || 'nasa-gas-giant';
  body.userData.nativeTrueFormGlobe = true;
  body.userData.gasGiantPhysics = phys;
  body.userData.starSpectralClass = phys.starSpectralClass;
  body.userData.starTint = phys.starTint;

  const atmo = createFeatheredAtmosphereMesh(THREE, radius, {
    color: pal.atmo,
    sunsetColor: pal.zone,
    starSpectralClass: phys.starSpectralClass,
    intensity: 0.42,
    thicknessRatio: 1.046,
    name: `${body.name}-atmosphere`,
  });
  if (phys.oblate !== 1.0) atmo.scale.set(1, phys.oblate, 1);
  body.add(atmo);

  if (hasRing) {
    const ringMesh = createSharedRingMesh(THREE, {
      planetRadius: radius,
      innerRatio: ringInner,
      outerRatio: ringOuter,
      colorHex: config.ring.warmColor ?? '#dfd2bc',
      coolHex: config.ring.coolColor ?? '#9ab0ca',
      density: ringDensity,
      seed: seed ^ 0x51a77e,
      light: sharedLight,
    });
    ringMesh.name = `${body.name}-rings`;
    body.add(ringMesh);
    body.userData.skipBuiltinRings = true;
  }

  return body;
}
