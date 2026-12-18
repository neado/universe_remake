/**
 * Lyra I（vegab-i · Vega b 炽岸熔岩湖暗岩卫星）原生 07+09「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
 * - 异步热升级：直连同目录原装 `model.mjs` 的 `sample(x, y, z)` 3D 地形引擎，
 *   分片烘焙 2048×1024 高分辨率 RGBA DataTexture（R/G = 16-bit relief、B = 岩石/浮壳反照率、A = 炽热岸线 fire）
 *   + 逐行移植 `render.mjs` 微法线梯度、冷暗壳与全天候自发光橙黄熔岩岸线，与专属观测器 100% 同源！
 */

import { sample as sampleLyraSurface } from './model.mjs';

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-b';
const BODY_ID = 'vegab-i';
const ROUTE_ID = 'atlas-orbit:vegab-i';
const ATLAS_W = 2048;
const ATLAS_H = 1024;

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([90, 0, 95, 0]);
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
  if (atlasScheduled) return;
  atlasScheduled = true;

  const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
  let row = 0;
  const step = () => {
    try {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      while (row < ATLAS_H) {
        const lat = (0.5 - (row + 0.5) / ATLAS_H) * Math.PI;
        const cosLat = Math.cos(lat);
        const sinLat = Math.sin(lat);
        for (let i = 0; i < ATLAS_W; i += 1) {
          const lon = ((i + 0.5) / ATLAS_W - 0.5) * Math.PI * 2;
          const x = cosLat * Math.sin(lon);
          const y = sinLat;
          const z = cosLat * Math.cos(lon);

          const s = sampleLyraSurface(x, y, z);
          const hNorm = Math.max(0, Math.min(1, s.relief / 0.28));
          const hQ = Math.round(hNorm * 65535);
          const rock = s.albedo + 0.065 * s.wall;
          const matFactor = 1 - 0.77 * s.lake + 0.3 * s.island;
          const rockMat = Math.max(0, Math.min(1, (rock * matFactor) / 1.25));
          const fire = Math.max(0, Math.min(1, s.shore * 1.35));

          const idx = (row * ATLAS_W + i) * 4;
          pixels[idx] = (hQ >> 8) & 255;
          pixels[idx + 1] = hQ & 255;
          pixels[idx + 2] = Math.round(rockMat * 255);
          pixels[idx + 3] = Math.round(fire * 255);
        }
        row += 1;
        if (row % 8 === 0) {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          if (now - t0 > 12) {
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

  if (typeof window !== 'undefined') {
    setTimeout(step, 16);
  }
}

/**
 * 判断当前 07/09 目标是否为 Vega b 的卫星 Lyra I（vegab-i）。
 */
export function isLyraIOrbit(target, state) {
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
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float lyraRelief(vec2 uv) {
  vec2 rg = texture2D(uAtlasTex, uv).rg;
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.28;
}

void main() {
  vec3 n = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasAtlas < 0.5) {
    float ndl = max(0.0, dot(N, sun));
    vec3 baseCol = srgbToLin(vec3(0.32, 0.24, 0.22));
    vec3 col = baseCol * (sqrt(max(ndl, 1e-5)) * 0.92 + vec3(0.04, 0.03, 0.05));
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

  vec2 d = vec2(1.0 / 2048.0, 1.0 / 1024.0);
  vec4 texDat = texture2D(uAtlasTex, uv);
  float hC = (texDat.r * 255.0 * 256.0 + texDat.g * 255.0) / 65535.0 * 0.28;
  float hW = lyraRelief(uv - vec2(d.x, 0.0));
  float hE = lyraRelief(uv + vec2(d.x, 0.0));
  float hS = lyraRelief(uv - vec2(0.0, d.y));
  float hN = lyraRelief(uv + vec2(0.0, d.y));

  // 对应 render.mjs L91-97 切线梯度与极区防拉丝融合
  float scale = 18.0;
  vec3 nDetail = normalize(N + east * ((hW - hE) * scale / max(0.32, cosLat)) + north * ((hN - hS) * scale));

  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(n.y));
    vec2 capUv = vec2(0.35, 0.35) + n.xz / TAU;
    float capE = (lyraRelief(capUv + vec2(d.x, 0.0)) - lyraRelief(capUv - vec2(d.x, 0.0))) * scale;
    float capN = (lyraRelief(capUv + vec2(0.0, d.y)) - lyraRelief(capUv - vec2(0.0, d.y))) * scale;
    vec3 grad = vec3(-capE, 0.0, -capN);
    vec3 capNorm = normalize(N + (grad - dot(N, grad) * N));
    nDetail = normalize(mix(nDetail, capNorm, blend));
    texDat = mix(texDat, texture2D(uAtlasTex, capUv), blend);
  }

  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 14.0), 0.45, 1.0);
  float rockMat = texDat.b * 1.25;
  float fire = texDat.a;

  // 严格移植 render.mjs L95-120 的光学与自发光熔岩岸线
  float mu = dot(N, sun);
  float lit = sat(dot(nDetail, sun));
  float side = sat(0.35 + mu * 3.0);
  float shade = 0.115 + side * (0.09 + 0.83 * sqrt(max(1e-5, lit)));
  float reflected = (0.085 + 0.915 * side) * shade * rockMat;
  float viewZ = sat(dot(N, toEye));
  float rim = spow(1.0 - viewZ, 4.0) * (0.17 + side * 0.80);

  // 岸线微弱热呼吸
  float pulse = 0.88 + 0.12 * sin(uWeatherTime * 1.5 + n.x * 12.0 + n.y * 9.0);
  float fireBoost = fire * pulse;

  vec3 srgbCol = vec3(
    12.0 + 330.0 * reflected + 287.0 * spow(fireBoost, 0.55) + 136.0 * rim,
    16.0 + 263.0 * reflected + 181.0 * spow(fireBoost, 1.51) + 118.0 * rim,
    26.0 + 178.0 * reflected + 62.0 * spow(fireBoost, 3.0) + 96.0 * rim
  ) / 255.0;

  vec3 finalCol = srgbToLin(max(vec3(0.0), srgbCol)) * ao * 1.06;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Lyra I (vegab-i) 原生 07/09 两级 LOD 精雕真身球体 */
export function createLyraIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createLyraIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'vegab-i-native-globe';
  mesh.userData = {
    lyraINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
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
