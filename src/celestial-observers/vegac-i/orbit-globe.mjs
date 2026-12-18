/**
 * Vega-M1（vegac-i · Vega c 霜冠辐射坑与暗原卫星）原生 07+09「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
 * - 异步热升级：直连同目录原装 `field.mjs` 的 1280×1280 `prepareField(1280)` 精雕地形生成器
 *   （含 2,200 座多尺度撞击坑、东南玄武暗原盆地、蜿蜒沟脊与 8R 长放射纹霜冠坑）
 *   + 逐行移植 `optics.mjs` 原装微法线浮雕、边缘耀斑（glint）与冰原光学响应，与专属观测器 100% 同源！
 */

import { prepareField } from './field.mjs';

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-c';
const BODY_ID = 'vegac-i';
const ROUTE_ID = 'atlas-orbit:vegac-i';
const FIELD_SIZE = 1024;

let cachedFieldTex = null;
let fieldReady = false;
let fieldScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([155, 128, 0, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

// 异步分帧运行原装 prepareField(1280)，将 albedo/height(16-bit)/mask 打包进 1280×1280 RGBA DataTexture
function scheduleFieldUpgrade(material) {
  if (fieldReady && cachedFieldTex) {
    material.uniforms.uFieldTex.value = cachedFieldTex;
    material.uniforms.uHasField.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (fieldScheduled) return;
  fieldScheduled = true;

  const gen = prepareField(FIELD_SIZE);
  const step = () => {
    try {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      let res = gen.next();
      while (!res.done) {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - t0 > 28) {
          setTimeout(step, 0);
          return;
        }
        res = gen.next();
      }
      const { size, albedo, height, z } = res.value;
      const pixels = new Uint8Array(size * size * 4);
      for (let i = 0; i < size * size; i += 1) {
        const albByte = Math.round(Math.max(0, Math.min(1, albedo[i])) * 255);
        // height 典型范围约为 [-0.04, +0.04]，编码进 16-bit (G/B) 保全微浮雕阶梯精度
        const hNorm = Math.max(0, Math.min(1, (height[i] + 0.05) / 0.10));
        const hQ = Math.round(hNorm * 65535);
        pixels[i * 4] = albByte;
        pixels[i * 4 + 1] = (hQ >> 8) & 255;
        pixels[i * 4 + 2] = hQ & 255;
        pixels[i * 4 + 3] = z[i] > 0 ? 255 : 0;
      }
      const tex = new THREE_REF.DataTexture(pixels, size, size, THREE_REF.RGBAFormat);
      tex.wrapS = THREE_REF.ClampToEdgeWrapping;
      tex.wrapT = THREE_REF.ClampToEdgeWrapping;
      tex.minFilter = THREE_REF.LinearMipmapLinearFilter;
      tex.magFilter = THREE_REF.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedFieldTex = tex;
      fieldReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uFieldTex) {
          mat.uniforms.uFieldTex.value = tex;
          mat.uniforms.uHasField.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      fieldScheduled = false;
    }
  };

  if (typeof window !== 'undefined') {
    setTimeout(step, 16);
  }
}

let THREE_REF = null;

/**
 * 判断当前 07/09 目标是否为 Vega c 的卫星 Vega-M1（vegac-i）。
 */
export function isVegaM1Orbit(target, state) {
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
uniform sampler2D uFieldTex;
uniform float uHasField;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

vec4 fetchField(vec2 uv) {
  vec4 raw = texture2D(uFieldTex, clamp(uv, vec2(0.001), vec2(0.999)));
  float h = (raw.g * 255.0 * 256.0 + raw.b * 255.0) / 65535.0 * 0.10 - 0.05;
  return vec4(raw.r, h, raw.a, 1.0);
}

// 三轴正交圆盘无缝混合：保证 360° 任意视角仅采样圆盘中心清晰区，彻底消除 p.z≈0 侧面拉丝
vec4 samplePlane(vec2 xy) {
  float r = length(xy);
  float rLim = min(r, 0.94);
  vec2 c = r > 1e-5 ? xy * (rLim / r) : vec2(0.0);
  return fetchField(vec2(0.5 + 0.5 * c.x, 0.5 + 0.5 * c.y));
}

vec4 readTriplanar(vec3 p) {
  vec3 w = pow(max(abs(p), vec3(1e-4)), vec3(4.0));
  w /= (w.x + w.y + w.z);
  vec4 dz = samplePlane(p.xy);
  vec4 dx = samplePlane(vec2(p.z, p.y));
  vec4 dy = samplePlane(vec2(p.x, p.z));
  return dz * w.z + dx * w.x + dy * w.y;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasField < 0.5) {
    float ndl = max(0.0, dot(N, sun));
    vec3 baseCol = srgbToLin(vec3(0.72, 0.78, 0.82));
    vec3 col = baseCol * (sqrt(max(ndl, 1e-5)) * 0.96 + vec3(0.05, 0.09, 0.15));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec4 dat = readTriplanar(p);
  float a = dat.x;
  float hC = dat.y;

  // 球面切平面 3D 中心差分法线（彻底无 UV 拉伸，360° 统一锐利微浮雕）
  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), p) + vec3(1e-5, 0.0, 0.0));
  vec3 north = cross(p, east);
  float eps = 0.0022;
  float hRight = readTriplanar(normalize(p + east * eps)).y;
  float hLeft = readTriplanar(normalize(p - east * eps)).y;
  float hUp = readTriplanar(normalize(p + north * eps)).y;
  float hDown = readTriplanar(normalize(p - north * eps)).y;

  float dx = (hRight - hLeft) * 280.0;
  float dy = (hUp - hDown) * 280.0;

  vec3 gradWorld = east * dx + north * dy;
  float gLen = length(gradWorld);
  vec3 clampedGrad = gLen > 1e-6 ? gradWorld * min(gLen, 1.55) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.45);

  // 移植 optics.mjs L27-33 光学与高反差月面冰原色带
  float mu = dot(N, sun);
  float rawNdl = dot(nDetail, sun);
  float lambert = mix(max(0.0, mu), max(0.0, rawNdl), 0.78) * smoothstep(-0.09, 0.08, mu);
  float lit = sqrt(max(1e-5, lambert));
  float glint = spow(sat(1.0 - abs(mu)), 8.0) * sat(mu * 15.0);
  float viewZ = sat(dot(N, toEye));
  float luminance = (0.052 + lit * 0.96 + glint * 0.12) * (0.29 + a * 0.95);

  vec3 srgbCol = vec3(
    4.0 + 236.0 * luminance,
    9.0 + 255.0 * luminance,
    18.0 + 265.0 * luminance
  ) / 255.0;
  srgbCol += vec3(0.025, 0.048, 0.075) * spow(1.0 - viewZ, 4.0) * (0.25 + 0.75 * smoothstep(-0.2, 0.4, mu));

  vec3 col = srgbToLin(max(vec3(0.0), srgbCol)) * 1.06;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega-M1 (vegac-i) 原生 07/09 两级 LOD 精雕真身球体 */
export function createVegaM1OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaM1OrbitGlobe: invalid radius ${radius}`);
  }
  THREE_REF = THREE;

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uFieldTex: { value: fieldReady && cachedFieldTex ? cachedFieldTex : fallbackTex },
      uHasField: { value: fieldReady && cachedFieldTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleFieldUpgrade(material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'vegac-i-native-globe';
  mesh.userData = {
    vegaM1NativeOrbit: true,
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
