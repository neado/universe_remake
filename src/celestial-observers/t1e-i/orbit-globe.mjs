// Eos (t1e-i) 07 沙盘与 09 广域轨道原生真身球体模块（2K 两级 LOD 精雕升舱版）
// - 第 0 帧：零延迟 72×48 轻量化网格与 256×256 兜底贴图即时渲染（Node 冒烟 < 15ms）；
// - 浏览器异步热升舱：通过 setTimeout 异步运行原装 relief.mjs `makeRelief(2048)`（2048×1024 全景
//   风化法线/尘纹、16位RG高度图与 256×128 真实地形位移网格），无缝热更新几何轮廓与精雕纹理。

import { makeRelief } from './relief.mjs';

const EOS_ID = 't1e-i';
const EOS_SYSTEM = 'trappist-1';
const EOS_PARENT = 'trappist-1e';
const TAU = Math.PI * 2;
const NATIVE_WIDTH = 2048;
const FALLBACK_NOISE_SIZE = 256;

let cachedAssets = null;
let cachedRegolithTex = null;
let cachedHeightTex = null;
let cachedUnitDisplacedGeoData = null;
let reliefReady = false;
let reliefScheduled = false;
let cachedFallbackBytes = null;
const pendingInstances = new Set();

function createRng(seed = 0x1e105) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 第 0 帧 256×256 连续晶格查找表（G 通道按 (37, 17) 对齐 R 通道，符合 3D 切片铁律） */
function getFallbackNoiseBytes() {
  if (cachedFallbackBytes) return cachedFallbackBytes;
  const rand = createRng(0x1e105);
  const bytes = new Uint8Array(FALLBACK_NOISE_SIZE * FALLBACK_NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < FALLBACK_NOISE_SIZE * FALLBACK_NOISE_SIZE; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (x + 256 * y)];
  }
  cachedFallbackBytes = bytes;
  return cachedFallbackBytes;
}

function packReliefToEosAssets(field) {
  const { width: w, height: h, h: heights, east, north, dust } = field;
  if (cachedAssets && cachedAssets.w === w) return cachedAssets;
  const regolith = new Uint8Array(w * h * 4);
  const heightRgba = new Uint8Array(w * h * 4);
  const sl = new Float32Array(w);
  const cl = new Float32Array(w);
  for (let i = 0; i < w; i++) {
    const lon = (i / w - 0.5) * TAU;
    sl[i] = Math.sin(lon);
    cl[i] = Math.cos(lon);
  }
  for (let j = 0; j < h; j++) {
    const lat = (0.5 - j / (h - 1)) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      const e = east[k] * 0.87;
      const n = north[k] * 0.87;
      const invLen = 127.45 / Math.sqrt(1 + e * e + n * n);
      regolith[k * 4] = Math.round(127.5 + invLen * (sl[i] * (cosLat + n * sinLat) - cl[i] * e));
      regolith[k * 4 + 1] = Math.round(127.5 + invLen * (sinLat - n * cosLat));
      regolith[k * 4 + 2] = Math.round(127.5 + invLen * (cl[i] * (cosLat + n * sinLat) + sl[i] * e));
      regolith[k * 4 + 3] = Math.round(Math.max(0, Math.min(255, 127.5 * (1 + dust[k]))));

      // 编码有符号径向起伏 [-0.08, +0.08] 至 16 位 RG，用于晨昏地平线平滑自阴影
      const hNorm = Math.max(0, Math.min(1, (heights[k] + 0.08) / 0.16));
      const q = Math.round(hNorm * 65535);
      heightRgba[k * 4] = (q >> 8) & 255;
      heightRgba[k * 4 + 1] = q & 255;
      heightRgba[k * 4 + 2] = 0;
      heightRgba[k * 4 + 3] = 255;
    }
  }

  // 构建 256 × 128 高分辨率地形位移球面网格，还原原装巨型双盆地真实起伏轮廓
  const stride = Math.max(1, Math.round(w / 256));
  const nx = Math.floor(w / stride);
  const ny = Math.floor(h / stride);
  const positions = new Float32Array((nx + 1) * (ny + 1) * 3);
  const uvs = new Float32Array((nx + 1) * (ny + 1) * 2);
  const indices = new Uint32Array(nx * ny * 6);
  for (let j = 0; j <= ny; j++) {
    const lat = (0.5 - j / ny) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    const y = Math.min(j * stride, h - 1);
    for (let i = 0; i <= nx; i++) {
      const x = (i * stride) % w;
      const a = j * (nx + 1) + i;
      const r = 1 + heights[y * w + x];
      positions[a * 3] = sl[x] * cosLat * r;
      positions[a * 3 + 1] = sinLat * r;
      positions[a * 3 + 2] = cl[x] * cosLat * r;
      uvs[a * 2] = (i * stride + 0.5) / w;
      uvs[a * 2 + 1] = (y + 0.5) / h;
      if (i < nx && j < ny) {
        const t = (j * nx + i) * 6;
        const b = a + nx + 1;
        indices[t] = a;
        indices[t + 1] = b;
        indices[t + 2] = a + 1;
        indices[t + 3] = b;
        indices[t + 4] = b + 1;
        indices[t + 5] = a + 1;
      }
    }
  }
  cachedUnitDisplacedGeoData = { positions, uvs, indices };
  cachedAssets = { w, h, regolith, heightRgba };
  return cachedAssets;
}

function buildEosFieldAssets(width = NATIVE_WIDTH) {
  if (cachedAssets && cachedAssets.w === width) return cachedAssets;
  return packReliefToEosAssets(makeRelief(width));
}

function buildDisplacedGeometry(THREE, radius) {
  const { positions, uvs, indices } = cachedUnitDisplacedGeoData;
  const scaledPos = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i++) {
    scaledPos[i] = positions[i] * radius;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(scaledPos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs.slice(), 2));
  geometry.setIndex(new THREE.BufferAttribute(indices.slice(), 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) {
    geometry.boundingSphere.radius = radius * 1.08;
  }
  return geometry;
}

/** 测试或外部按需小尺寸同步验证 Eos 精雕资产构建 */
export function buildEosReliefAssetsSync(width = 256) {
  const field = makeRelief(width);
  return {
    width: field.width,
    height: field.height,
    heightsLen: field.h.length,
    dustLen: field.dust.length,
  };
}

function scheduleReliefUpgrade(THREE) {
  if (reliefReady || reliefScheduled) return;
  if (typeof window === 'undefined') return;
  reliefScheduled = true;

  const commitAssets = (assets) => {
    const regolithTex = new THREE.DataTexture(assets.regolith, assets.w, assets.h, THREE.RGBAFormat);
    regolithTex.wrapS = THREE.RepeatWrapping;
    regolithTex.wrapT = THREE.ClampToEdgeWrapping;
    regolithTex.minFilter = THREE.LinearMipmapLinearFilter;
    regolithTex.magFilter = THREE.LinearFilter;
    regolithTex.generateMipmaps = true;
    regolithTex.anisotropy = 4;
    regolithTex.flipY = false;
    regolithTex.colorSpace = THREE.NoColorSpace;
    regolithTex.needsUpdate = true;

    const heightTex = new THREE.DataTexture(assets.heightRgba, assets.w, assets.h, THREE.RGBAFormat);
    heightTex.wrapS = THREE.RepeatWrapping;
    heightTex.wrapT = THREE.ClampToEdgeWrapping;
    heightTex.minFilter = THREE.LinearFilter;
    heightTex.magFilter = THREE.LinearFilter;
    heightTex.generateMipmaps = false;
    heightTex.flipY = false;
    heightTex.colorSpace = THREE.NoColorSpace;
    heightTex.needsUpdate = true;

    cachedRegolithTex = regolithTex;
    cachedHeightTex = heightTex;
    reliefReady = true;

    for (const inst of pendingInstances) {
      if (!inst || inst.disposed) continue;
      const { mesh, material, radius } = inst;
      const oldGeo = mesh.geometry;
      mesh.geometry = buildDisplacedGeometry(THREE, radius);
      if (oldGeo && typeof oldGeo.dispose === 'function') oldGeo.dispose();

      if (material && material.uniforms) {
        material.uniforms.uRegolith.value = regolithTex;
        material.uniforms.uHeightMap.value = heightTex;
        material.uniforms.uHasRelief.value = 1.0;
        material.needsUpdate = true;
      }
    }
    pendingInstances.clear();
  };

  const fallbackSync = () => {
    try {
      commitAssets(buildEosFieldAssets(1024));
    } catch {
      reliefScheduled = false;
    }
  };

  // 优先复用原装 prepare.mjs Web Worker 后台零阻塞烘焙 2048×1024 精雕图；不支持时平滑回退
  setTimeout(() => {
    if (typeof Worker === 'function') {
      try {
        const worker = new Worker(new URL('./prepare.mjs', import.meta.url), { type: 'module' });
        worker.onmessage = (evt) => {
          const terrain = evt?.data?.terrain;
          if (evt?.data?.sky && typeof evt.data.sky.close === 'function') evt.data.sky.close();
          worker.terminate();
          if (terrain && terrain.h && terrain.dust) {
            commitAssets(packReliefToEosAssets(terrain));
          } else {
            fallbackSync();
          }
        };
        worker.onerror = () => {
          worker.terminate();
          fallbackSync();
        };
        worker.postMessage({ width: 1, height: 1 });
        return;
      } catch {
        // 回退主线程异步构建
      }
    }
    fallbackSync();
  }, 16);
}

const vertexShader = /* glsl */ `
uniform vec3 uLight;
varying vec2 vUv;
varying vec3 vSource;
varying vec3 vSunLocal;
varying vec3 vEyeLocal;
varying float vHeight;

void main() {
  vUv = uv;
  float lenPos = length(position);
  vSource = position / max(lenPos, 0.0001);
  vHeight = lenPos;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  mat3 basis = mat3(
    normalize(modelMatrix[0].xyz),
    normalize(modelMatrix[1].xyz),
    normalize(modelMatrix[2].xyz)
  );
  vec3 toEye = cameraPosition - wp.xyz;
  vec3 lightW = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.72, 0.34, 0.60));
  vSunLocal = normalize(vec3(dot(lightW, basis[0]), dot(lightW, basis[1]), dot(lightW, basis[2])));
  vEyeLocal = vec3(dot(toEye, basis[0]), dot(toEye, basis[1]), dot(toEye, basis[2]));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uRegolith;
uniform sampler2D uHeightMap;
uniform sampler2D uNoiseTex;
uniform float uRadius;
uniform float uHasRelief;

varying vec2 vUv;
varying vec3 vSource;
varying vec3 vSunLocal;
varying vec3 vEyeLocal;
varying float vHeight;

float sq(float x) { return x * x; }
float sat(float x) { return clamp(x, 0.0, 1.0); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 第 0 帧 3D (37, 17) 连续噪声兜底
float noise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + i.z * vec2(37.0, 17.0) + f.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uNoiseTex, uv).rg;
  return mix(rg.r, rg.g, f.z);
}

vec2 dirToUv(vec3 d) {
  float lon = atan(d.x, d.z);
  float lat = asin(clamp(d.y, -1.0, 1.0));
  return vec2(lon / 6.28318530718 + 0.5, 0.5 - lat / 3.14159265359);
}

float fetchHeight(vec3 d) {
  vec2 rg = texture2D(uHeightMap, dirToUv(d)).rg;
  float hNorm = (rg.r * 255.0 * 256.0 + rg.g * 255.0) / 65535.0;
  return hNorm * 0.16 - 0.08;
}

float horizonShadow(vec3 dir, float h0, vec3 sunDir) {
  float ndl = dot(dir, sunDir);
  if (ndl <= -0.18) return 0.0;
  vec3 p = dir * (1.0 + h0);
  float stepLen = 0.0045;
  float occ = 0.0;
  for (int i = 0; i < 10; i++) {
    vec3 ray = p + sunDir * stepLen;
    float rRay = length(ray);
    float terrainR = 1.0 + fetchHeight(ray / rRay);
    occ = max(occ, terrainR - rRay);
    stepLen *= 1.38;
  }
  return (1.0 - smoothstep(0.00035, 0.0032, occ)) * smoothstep(-0.18, -0.02, ndl);
}

void main() {
  vec3 B = normalize(vSource);
  vec3 sun = normalize(vSunLocal);
  vec3 eye = normalize(vEyeLocal);

  if (uHasRelief < 0.5) {
    float c1 = noise3D(B * 3.8 + 2.0);
    float c2 = noise3D(B * 9.5 + 7.0);
    float dust = (c1 - 0.5) * 0.8 + (c2 - 0.5) * 0.35;
    float nl = max(0.0, dot(B, sun));
    float nv = max(0.0, dot(B, eye));
    float m = dot(B, sun);
    float lum = nl * smoothstep(-0.12, 0.08, m) * (0.51 + 0.63 / (nl + nv + 0.18));
    float soil = max(0.055, 0.60 + dust * 0.83);
    float rake = 1.0 - smoothstep(-0.13, 0.62, m);
    vec3 key = mix(vec3(0.99, 0.78, 0.61), vec3(1.56, 0.47, 0.094), rake * 0.83);
    float rock = smoothstep(-0.51, 0.22, dust);
    key = mix(vec3(0.39, 0.65, 1.05), key, 0.16 + 0.84 * rock);
    float sky = max(dot(B, normalize(vec3(0.85, 0.35, 0.11))), 0.0);
    float earthshine = 0.115 * sq(sky) * pow(max(0.01, 1.0 - nv), 0.65);
    vec3 light = soil * lum * key + vec3(0.16, 0.59, 0.66) * earthshine * soil;
    light += vec3(0.004, 0.007, 0.014) * soil * (0.45 + 0.55 * nv);
    gl_FragColor = vec4(max(light * 0.86, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec4 texData = texture2D(uRegolith, vUv);
  vec3 N = normalize(texData.xyz * 2.0 - 1.0);
  float relH = vHeight / max(uRadius, 0.0001) - 1.0;

  float nl = dot(N, sun);
  float nv = max(0.0, dot(N, eye));
  float m = dot(B, sun);
  float shadow = nl > 0.0 ? horizonShadow(B, relH, sun) : 0.0;
  float direct = max(nl, 0.0) * shadow;

  // 矿物斑粒严格锁定在球体 UV 空间，只作用于反照率
  vec3 minerals = texture2D(uRegolith, fract(vUv * vec2(9.0, 7.0) + vec2(0.18, 0.41))).xyz;
  float fleck = dot(minerals - 0.5, vec3(0.59, 0.37, 0.29));
  float dust = texData.a * 2.0 - 1.0;

  // Lommel-Seeliger / Lambert 混合、TRAPPIST-1 红矮星暖掠射与冷暗盆着染
  float lum = direct * (0.51 + 0.63 / (max(nl, 0.0) + nv + 0.18));
  float soil = max(0.055, 0.60 + dust * 0.83 + relH * 2.2 + fleck * 0.12);
  vec3 H = normalize(sun + eye);
  float glint = pow(max(0.0, dot(N, H)), 13.0) * 0.057 * shadow;

  float rake = 1.0 - smoothstep(-0.13, 0.62, m);
  vec3 key = mix(vec3(0.99, 0.78, 0.61), vec3(1.56, 0.47, 0.094), rake * 0.83);
  float rock = smoothstep(-0.51, 0.22, dust + relH * 4.0);
  key = mix(vec3(0.39, 0.65, 1.05), key, 0.16 + 0.84 * rock);

  // 来自 TRAPPIST-1e 母星暗面微弱青绿行星反光
  float sky = max(dot(N, normalize(vec3(0.85, 0.35, 0.11))), 0.0);
  float earthshine = 0.115 * sq(sky) * pow(max(0.01, 1.0 - max(0.0, dot(B, eye))), 0.65);
  float air = max(0.08, 1.0 + relH * 9.5);

  vec3 light = (soil * lum + glint) * key + vec3(0.16, 0.59, 0.66) * earthshine * air * soil;
  light += vec3(0.004, 0.007, 0.014) * soil * air * (0.45 + 0.55 * nv);
  light += key * 0.09 * max(0.0, m) * max(0.0, 1.0 - nv) * shadow;

  gl_FragColor = vec4(max(light * 0.86, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function isEosOrbit(target, state = null) {
  if (!target || target.procedural || target.isStar) return false;
  if (state?.procedural || state?.systemSpec?.procedural) return false;
  const id = target.id ?? target.body?.id;
  if (id !== EOS_ID) return false;
  const systemId = target.systemId ?? target.body?.systemId ?? state?.systemSpec?.id ?? null;
  if (systemId && systemId !== EOS_SYSTEM) return false;
  const parentId = target.parentId ?? target.body?.parentId ?? null;
  if (parentId && parentId !== EOS_PARENT) return false;
  return Boolean(target.isMoon || target.body?.isMoon || parentId === EOS_PARENT);
}

export function createEosOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Invalid Eos orbit globe radius');
  }

  const noiseTex = new THREE.DataTexture(
    getFallbackNoiseBytes().slice(),
    FALLBACK_NOISE_SIZE,
    FALLBACK_NOISE_SIZE,
    THREE.RGBAFormat,
  );
  noiseTex.wrapS = THREE.RepeatWrapping;
  noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = THREE.LinearFilter;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.generateMipmaps = false;
  noiseTex.needsUpdate = true;

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 255, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const geometry = reliefReady
    ? buildDisplacedGeometry(THREE, radius)
    : new THREE.SphereGeometry(radius, 72, 48);
  if (!reliefReady) geometry.computeBoundingSphere();

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.72, 0.34, 0.60).normalize() },
      uRegolith: { value: reliefReady ? cachedRegolithTex : fallbackTex },
      uHeightMap: { value: reliefReady ? cachedHeightTex : fallbackTex },
      uNoiseTex: { value: noiseTex },
      uRadius: { value: radius },
      uHasRelief: { value: reliefReady ? 1.0 : 0.0 },
    },
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'eos-t1e-i-native-globe';
  mesh.userData = {
    eosNativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  // 保持将 +Z 标志性重叠双盆地微仰向 09 广域地平线，避开北极点畸变
  mesh.rotation.set(-0.72, 0.22, -0.08);

  const instanceRecord = { mesh, material, radius, disposed: false };
  if (!reliefReady) {
    pendingInstances.add(instanceRecord);
    scheduleReliefUpgrade(THREE);
  }

  material.addEventListener('dispose', () => {
    if (instanceRecord.disposed) return;
    instanceRecord.disposed = true;
    pendingInstances.delete(instanceRecord);
    noiseTex.dispose();
    fallbackTex.dispose();
  });

  return mesh;
}
