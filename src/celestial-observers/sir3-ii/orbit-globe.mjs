/**
 * Canis II（sir3-ii · 青冰蓝白冰脊断崖卫星）原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
 * - 异步热升级：直连同目录原装 `terrain.mjs` 的 2048×1024 `generate(2048)` 精雕地形高度/霜纹/斜率图
 *   （含 11 条斜列弧形冰脊断崖、18,800+ 多级陨石坑与极区无缝重投影）
 *   + 逐行移植原装 `shader.mjs` 微法线、12 步光线步进自阴影、Lommel-Seeliger 散射与 63 次方冰晶耀斑！
 */

import { generate } from './terrain.mjs';

const SYSTEM_ID = 'sirius';
const PARENT_ID = 'sirius-3';
const BODY_ID = 'sir3-ii';
const ROUTE_ID = 'atlas-orbit:sir3-ii';
const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;

let cachedPlateTex = null;
let plateReady = false;
let plateScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 128, 128, 128]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function schedulePlateUpgrade(THREE, material) {
  if (plateReady && cachedPlateTex) {
    material.uniforms.uPlateTex.value = cachedPlateTex;
    material.uniforms.uHasPlate.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (plateScheduled) return;
  plateScheduled = true;

  const run = () => {
    try {
      const pixels = generate(ATLAS_WIDTH);
      const tex = new THREE.DataTexture(pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedPlateTex = tex;
      plateReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uPlateTex) {
          mat.uniforms.uPlateTex.value = tex;
          mat.uniforms.uHasPlate.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      plateScheduled = false;
    }
  };

  if (typeof window !== 'undefined') {
    setTimeout(run, 16);
  }
}

/**
 * 判断当前目标是否为 Sirius III 的卫星 Canis II（sir3-ii）。
 */
export function isCanisIIOrbit(target, state) {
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
varying vec3 vObjDir;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjDir = normalize(position);
  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = normalize(vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ)));
  vec3 lightWorld = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightWorld, axisX), dot(lightWorld, axisY), dot(lightWorld, axisZ)));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uPlateTex;
uniform float uHasPlate;

varying vec3 vObjDir;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float PI = 3.141592654;
const float TAU = 2.0 * PI;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float hash2(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise2(vec2 p) {
  vec2 f = fract(p);
  vec2 i = floor(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// 对应 terrain.mjs cy=(lat/180+0.5)*h（row 0 在南极），Three.js DataTexture 默认 flipY=false
vec2 uvOf(vec3 n) {
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  return vec2(0.5 + lon / TAU, 0.5 + asin(clamp(n.y, -1.0, 1.0)) / PI);
}

float altitude(vec3 pt) {
  return (texture2D(uPlateTex, uvOf(normalize(pt))).r - 0.5) * 0.125;
}

// 原装 shader.mjs L154-167 球面自阴影光线步进
float sunlight(vec3 n, vec3 source) {
  float v = 1.0;
  float t = 0.0022;
  for (int j = 0; j < 12; j++) {
    vec3 q = n + t * source;
    float clearDist = length(q) - 1.0;
    if (clearDist > 0.036) break;
    float gap = clearDist - altitude(q);
    v = min(v, smoothstep(-0.0009 - 0.026 * t, 0.00025 + 0.021 * t, gap));
    if (v <= 0.001) break;
    t = t * 1.38 + 0.0018;
  }
  return v;
}

void main() {
  vec3 n = normalize(vObjDir);
  vec3 eye = normalize(vLocalToEye);
  vec3 light = normalize(vLocalSun);

  if (uHasPlate < 0.5) {
    float ndl = max(0.0, dot(n, light));
    vec3 baseCol = srgbToLin(vec3(0.45, 0.62, 0.72));
    vec3 col = baseCol * (spow(ndl, 0.76) * 0.96 + vec3(0.04, 0.09, 0.15));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 100% 逐行移植原装 sir3-ii/shader.mjs ice() 精雕法线与青冰晶光学响应
  vec2 uv = uvOf(n);
  vec4 pData = texture2D(uPlateTex, uv);
  float h = pData.r - 0.5;
  float fresh = pData.g;

  vec3 east = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-7, 0.0, 0.0));
  vec3 north = cross(n, east);
  vec2 slope = pData.ba * 2.0 - 1.0;
  vec3 normal = normalize(east * slope.x + north * slope.y + n * sqrt(max(0.001, 1.0 - dot(slope, slope))));

  // 高频断晶碎屑仅调细微肌理（柔和限幅，不制造黑点）
  vec2 loc = vec2(n.x + n.z * 0.52, n.y - n.z * 0.41);
  float fissure = noise2(loc * vec2(1051.0, 761.0)) - 0.5;
  float shard = noise2(loc * vec2(1974.0, 2222.0) + fissure * 0.74) - 0.5;
  normal = normalize(normal + 0.095 * (fissure * east + shard * north));

  float sunDot = dot(n, light);
  float rawCos = max(0.0, dot(normal, light));
  float incidence = mix(max(0.0, sunDot), rawCos, 0.78);
  float day = smoothstep(-0.13, 0.05, sunDot);
  float vis = (day > 0.0 && rawCos > 0.0) ? sunlight(n, light) : 0.0;

  // 母星 Sirius III 伴照近似方向（微弱偏侧青蓝反照）
  vec3 bounce = normalize(cross(light, vec3(0.0, 1.0, 0.0)) + vec3(0.3, 0.2, 0.4));
  float earthshine = sat(dot(bounce, normal)) * 0.65 + sat(dot(bounce, n)) * 0.35;
  float slopeRefl = spow(sat(0.5 + 0.5 * dot(eye, normal)), 0.48);
  vec3 fill = (0.02 + 0.019 * slopeRefl) * vec3(0.70, 0.86, 1.0) + vec3(0.037, 0.15, 0.26) * (0.28 + 0.72 * earthshine);

  vec3 albedo = mix(vec3(0.063, 0.16, 0.24), vec3(0.42, 0.57, 0.65), smoothstep(0.0, 0.38, fresh));
  albedo = mix(albedo, vec3(0.97, 1.05, 1.13), smoothstep(0.33, 0.85, fresh));
  float retro = incidence / max(0.16, incidence + sat(dot(normal, eye)));
  albedo = mix(albedo, vec3(0.12, 0.61, 0.68), 0.51 * smoothstep(0.47, 0.82, fresh) * (1.0 - smoothstep(0.025, 0.1, h)));

  float direct = (0.65 * spow(incidence, 0.94) + 0.40 * retro) * vis * day;
  float sparkle = spow(sat(dot(normal, normalize(light + eye))), 63.0) * sat(fresh);

  vec3 result = albedo * (fill + direct * vec3(1.31, 1.14, 1.01))
    + (0.15 * day * vis * sparkle) * vec3(0.9, 0.96, 1.0);
  float banding = sin(h * 243.0 + fissure + shard);
  float face = 1.0 - smoothstep(0.54, 0.93, dot(normal, n));
  result *= 1.0 + 0.65 * (fissure * 0.17 + shard * 0.14 + face * banding * 0.090);
  result = result / (1.0 + 0.13 * result);

  vec3 finalCol = srgbToLin(max(vec3(0.0), result)) * 1.10;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * 构造 Canis II 原生 07+09 真身球体。
 */
export function createCanisIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Canis II globe requires THREE and a positive finite radius');
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uPlateTex: { value: plateReady && cachedPlateTex ? cachedPlateTex : fallbackTex },
      uHasPlate: { value: plateReady && cachedPlateTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  schedulePlateUpgrade(THREE, material);

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sir3-ii-native-globe';
  mesh.userData = {
    canisIINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  return mesh;
}
