/**
 * 聚能熔岩前哨星（dyson-relay-inner · ELYSANTHEM 戴森内轨炙烤熔岩前哨星）原生 07+09「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回兜底纹理，立即可渲染不阻塞主线程（Node 冒烟 < 15ms）；
 * - 异步热升级：直连同目录原装 `index.js` 的 `sampleDysonRelaySurface(lon, lat)`
 *   （含 64³ 周期体积噪声、5 层旋转 folds、三重交叉剪切折断带 major/fork/cross、岩脉 dike 与黑曜岩阶地），
 *   分片烘焙 1536×768 精雕全向 `DataTexture`（16-bit relief + albedo + emission）；
 * - 片元端逐行移植 `index.js` L148-184 的 8 步光线步进自阴影、破碎黑曜岩玻璃双高光（spec^22 + spec^114）、
 *   滚降金红高温熔岩自发光（e / e² / e⁴）与 Helios-IX F2V 强辐射金橙掠射晕！
 */

import { sampleDysonRelaySurface } from './index.js';

const SYSTEM_ID = 'dyson-horizon';
const BODY_ID = 'dyson-relay-inner';
const ROUTE_ID = 'atlas-orbit:dyson-relay-inner';
const ATLAS_W = 1024;
const ATLAS_H = 512;

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 0, 90, 48]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedAtlasTex) {
    material.uniforms.uAtlasTex.value = cachedAtlasTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  setTimeout(() => {
    const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
    let row = 0;

    const step = () => {
    try {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      while (row < ATLAS_H) {
        const latDeg = (0.5 - (row + 0.5) / ATLAS_H) * 180;
        const clampedLat = Math.max(-89.999, Math.min(89.999, latDeg));
        for (let i = 0; i < ATLAS_W; i += 1) {
          const lonDeg = ((i + 0.5) / ATLAS_W - 0.5) * 360;
          const dat = sampleDysonRelaySurface(lonDeg, clampedLat);

          const hQ = Math.round(Math.max(0, Math.min(1, dat.relief)) * 65535);
          const idx = (row * ATLAS_W + i) * 4;
          pixels[idx] = (hQ >> 8) & 255;
          pixels[idx + 1] = hQ & 255;
          pixels[idx + 2] = Math.round(Math.max(0, Math.min(1, dat.albedo)) * 255);
          pixels[idx + 3] = Math.round(Math.max(0, Math.min(1, dat.emission)) * 255);
        }
        row += 1;
        if (row % 128 === 0) {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          if (now - t0 > 80) {
            setTimeout(step, 0);
            return;
          }
        }
      }

      const tex = new THREE.DataTexture(pixels, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedAtlasTex = tex;
      atlasReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uAtlasTex) {
          mat.uniforms.uAtlasTex.value = tex;
          mat.uniforms.uHasAtlas.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      atlasScheduled = false;
    }
    };

    step();
  }, 16);
}

/**
 * 判断当前 07/09 目标是否为戴森阵列星系聚能熔岩前哨星（dyson-relay-inner）。
 */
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

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;
uniform float uWeatherTime;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float atlasRelief(vec2 uv) {
  vec2 rg = texture2D(uAtlasTex, uv).rg;
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0;
}

vec3 rolloffVec(vec3 x) {
  vec3 hi = 160.0 + 93.0 * (1.0 - exp((160.0 - x) / 93.0));
  return mix(x, hi, step(vec3(160.0), x));
}

void main() {
  vec3 n = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasAtlas < 0.5) {
    float ndl = max(0.0, dot(N, sun));
    vec3 baseCol = srgbToLin(vec3(0.22, 0.14, 0.12));
    vec3 col = baseCol * (spow(ndl, 0.72) * 0.94 + vec3(0.04, 0.03, 0.04));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float cosLat = max(0.025, length(n.xz));
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 - asin(clamp(n.y, -1.0, 1.0)) * 2.0 / TAU);
  vec3 east = normalize(vec3(n.z + 1e-7, 0.0, -n.x));
  vec3 north = cross(n, east);

  vec2 d = vec2(1.0 / 1024.0, 1.0 / 512.0);
  vec4 dat = texture2D(uAtlasTex, uv);
  float f = (dat.r * 255.0 * 256.0 + dat.g * 255.0) / 65535.0;
  float hW = atlasRelief(uv - vec2(d.x, 0.0));
  float hE = atlasRelief(uv + vec2(d.x, 0.0));
  float hS = atlasRelief(uv - vec2(0.0, d.y));
  float hN = atlasRelief(uv + vec2(0.0, d.y));

  float slope = 6.2;
  vec3 nDetail = normalize(N + east * ((hW - hE) * slope / max(0.32, cosLat)) + north * ((hN - hS) * slope));

  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(n.y));
    vec2 capUv = vec2(0.42, 0.35) + n.xz / TAU;
    vec4 capDat = texture2D(uAtlasTex, capUv);
    float capE = atlasRelief(capUv + vec2(d.x, 0.0)) - atlasRelief(capUv - vec2(d.x, 0.0));
    float capN = atlasRelief(capUv + vec2(0.0, d.y)) - atlasRelief(capUv - vec2(0.0, d.y));
    vec3 grad = vec3(-capE * slope, 0.0, -capN * slope);
    vec3 capNorm = normalize(N + (grad - dot(N, grad) * N));
    nDetail = normalize(mix(nDetail, capNorm, blend));
    dat = mix(dat, capDat, blend);
  }

  float contrast = clamp(0.69 + 0.85 * (4.0 * f - hW - hE - hS - hN), 0.25, 1.20);

  // 8 步光线步进自阴影与周边熔岩池热晕收集
  float mu = dot(N, sun);
  float shadow = 0.0;
  float bounce = 0.0;
  vec2 stepDir = vec2(dot(sun, east) / (1024.0 * cosLat), -dot(sun, north) / 512.0);
  float rayDist = 1.6;
  for (int i = 0; i < 8; i++) {
    vec4 sPlus = texture2D(uAtlasTex, uv + rayDist * stepDir);
    float obs = (sPlus.r * 255.0 * 256.0 + sPlus.g * 255.0) / 65535.0 - f;
    shadow = max(shadow, obs * 8.0 / rayDist);
    bounce += sPlus.a * 0.14;
    bounce += texture2D(uAtlasTex, uv - rayDist * stepDir).a * 0.10;
    rayDist *= 1.62;
  }

  float mask = smoothstep(-0.09, 0.14, mu) * (0.13 + 0.87 * smoothstep(-0.10, 0.24, mu - shadow));
  float ndl = sat(dot(nDetail, sun));
  float lit = ndl * mask;

  float albedo = dat.b;
  float pulse = 0.88 + 0.12 * sin(uWeatherTime * 1.45 + n.x * 11.0 - n.z * 8.0);
  float e = sat(dat.a * pulse);

  // 严格移植 dyson-relay-inner/index.js L174-183 黑曜岩双高光与通道滚降熔岩自发光
  vec3 halfVec = normalize(sun + toEye);
  float spec = sat(dot(nDetail, halfVec));
  float facet = lit * (0.53 + 0.92 * albedo) * (0.83 + 0.31 * f) * contrast;
  float reflected = mask * (0.47 + 0.56 * albedo) * (spow(spec, 22.0) * 0.63 + spow(spec, 114.0) * 0.48);
  float ambient = contrast * (0.28 + 0.78 * albedo + 0.48 * f) * (0.32 + 0.68 * sat(0.53 - n.x * 0.29 - n.y * 0.47));
  float viewZ = sat(dot(N, toEye));
  float streak = sat(0.34 + mu) * spow(1.0 - viewZ, 3.6);
  float ember = 0.22 * bounce;

  vec3 rawRgb = vec3(
    5.0 + 15.0 * ambient + 185.0 * facet + 120.0 * reflected + 152.0 * streak + 101.0 * ember + 362.0 * e,
    7.0 + 23.0 * ambient + 133.0 * facet + 110.0 * reflected + 105.0 * streak + 32.0 * ember + 182.0 * sq(e),
    10.0 + 37.0 * ambient + 98.0 * facet + 109.0 * reflected + 67.0 * streak + 12.0 * ember + 62.0 * sq(sq(e))
  );
  vec3 srgbCol = rolloffVec(rawRgb) / 255.0;

  vec3 col = srgbToLin(max(vec3(0.0), srgbCol)) * 1.08;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建聚能熔岩前哨星 (dyson-relay-inner) 原生 07+09 两级 LOD 精雕真身球体 */
export function createDysonRelayInnerOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createDysonRelayInnerOrbitGlobe: invalid radius ${radius}`);
  }

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uAtlasTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'dyson-relay-inner-native-globe';
  mesh.userData = {
    dysonRelayInnerNativeOrbit: true,
    nativeTrueFormGlobe: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  return mesh;
}
