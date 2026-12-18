/**
 * Vega-D1（vegad-i · Vega d 坑蚀多姿卫星）原生 07+09「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
 * - 异步热升级：直连同目录原装 `terrain.js` 的 2048×1024 `makeTerrain(2048, yieldFrame)`
 *   （24,000 座多尺度撞击坑 + 古海琥珀盆地 + 羽痕散羽坑 + 叠影双坑 + 孤峰针晷环谷 + 七珠列坑链）
 *   + 逐行移植 `renderer.js` 11 步光线步进地形自阴影、Lommel-Seeliger-like 散射与高反差月面光学！
 */

import { makeTerrain } from './terrain.js';

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-d';
const BODY_ID = 'vegad-i';
const ROUTE_ID = 'atlas-orbit:vegad-i';

let cachedTerrainTex = null;
let terrainReady = false;
let terrainScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 0, 175, 135]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function scheduleTerrainUpgrade(THREE, material) {
  if (terrainReady && cachedTerrainTex) {
    material.uniforms.uTerrainTex.value = cachedTerrainTex;
    material.uniforms.uHasTerrain.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (terrainScheduled) return;
  terrainScheduled = true;

  const yieldFrame = () => new Promise((resolve) => setTimeout(resolve, 0));
  const run = async () => {
    try {
      const { pixels, width, height } = await makeTerrain(2048, yieldFrame);
      const tex = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedTerrainTex = tex;
      terrainReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uTerrainTex) {
          mat.uniforms.uTerrainTex.value = tex;
          mat.uniforms.uHasTerrain.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      terrainScheduled = false;
    }
  };

  if (typeof window !== 'undefined') {
    setTimeout(run, 16);
  }
}

/**
 * 判断当前 07/09 目标是否为 Vega d 的卫星 Vega-D1（vegad-i）。
 */
export function isVegaD1Orbit(target, state) {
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
uniform sampler2D uTerrainTex;
uniform float uHasTerrain;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float hash2(vec2 a) {
  vec3 p = fract(vec3(a.xyx) * vec3(0.1071, 0.11369, 0.13787));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}

float noise2(vec2 p) {
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 a = floor(p);
  return mix(
    mix(hash2(a), hash2(a + vec2(1.0, 0.0)), f.x),
    mix(hash2(a + vec2(0.0, 1.0)), hash2(a + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// 对应 vegad-i/renderer.js L73-75（R/G 16-bit 高程恢复）
float elevation(vec2 uv) {
  vec2 rg = texture2D(uTerrainTex, uv).rg;
  return dot(rg, vec2(256.0, 1.0)) * (48.0 / 257.0);
}

void main() {
  vec3 n = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasTerrain < 0.5) {
    float ndl = max(0.0, dot(N, sun));
    vec3 baseCol = srgbToLin(vec3(0.76, 0.72, 0.66));
    vec3 col = baseCol * (spow(ndl, 0.72) * 0.94 + vec3(0.05, 0.08, 0.12));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // terrain.js 中 ty=(lat+90)*deg（y=0 为南极），DataTexture flipY=false 故 uv.y = 0.5 + lat/PI
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  float lat = asin(clamp(n.y, -1.0, 1.0));
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 + lat / PI);

  vec3 right = normalize(vec3(n.z + 1e-7, 0.0, -n.x));
  vec3 up = cross(n, right);

  vec2 dx = vec2(1.0 / 2048.0, 0.0);
  vec2 dy = vec2(0.0, 1.0 / 1024.0);
  float h = elevation(uv);
  float cosLat = max(0.32, cos(lat));
  float east = (elevation(uv + dx) - elevation(uv - dx)) * 0.5 / cosLat;
  float north = (elevation(uv + dy) - elevation(uv - dy)) * 0.5;
  vec3 nDetail = normalize(N - (east * right + north * up) * 1.17);

  vec4 texDat = texture2D(uTerrainTex, uv);
  vec2 albPair = texDat.ba;

  // 极区局部平面融合，消除极区等距柱状投影拉丝
  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(n.y));
    vec2 capUv = vec2(0.38, 0.62) + n.xz / TAU;
    float capE = (elevation(capUv + dx) - elevation(capUv - dx)) * 0.5;
    float capN = (elevation(capUv + dy) - elevation(capUv - dy)) * 0.5;
    vec3 grad = vec3(capE * 1.17, 0.0, capN * 1.17);
    vec3 capNorm = normalize(N - (grad - dot(N, grad) * N));
    nDetail = normalize(mix(nDetail, capNorm, blend));
    albPair = mix(albPair, texture2D(uTerrainTex, capUv).ba, blend);
  }

  // 对应 vegad-i/renderer.js L89-93 反照率与高频岩石微粒
  vec3 tint = mix(vec3(0.52, 0.52, 0.565), vec3(1.0, 0.929, 0.813), smoothstep(0.16, 0.88, albPair.y));
  float grit = hash2(floor(gl_FragCoord.xy)) - 0.5;
  float micro = noise2(uv * vec2(7919.0, 3929.0)) - 0.5;
  tint *= (0.55 + 0.86 * albPair.x + 0.083 * grit + 0.092 * micro);

  // 11 步光线步进地形自阴影（严格移植 renderer.js L96-107）
  float s = dot(N, sun);
  float diff = max(0.0, dot(nDetail, sun));
  float shadow = 1.0;
  if (s > -0.02 && s < 0.85) {
    vec2 sunDir = vec2(dot(right, sun), dot(up, sun));
    vec2 duv = dx * (sunDir.x / cosLat) + dy * sunDir.y;
    float ray = 1.45;
    for (int k = 0; k < 11; k++) {
      float excess = elevation(uv + duv * ray) - h - ray * s - 0.0015 * ray * ray;
      shadow = min(shadow, 1.0 - smoothstep(0.04, 0.19 + 0.008 * ray, excess));
      ray *= 1.47;
    }
  }

  float viewZ = sat(dot(N, toEye));
  float lambert = spow(diff, 0.72) * smoothstep(-0.025, 0.045, s) * shadow;
  float scatter = 0.68 + 0.23 / (0.3 + viewZ + diff);
  vec3 darkSide = vec3(0.07, 0.10, 0.15) * (0.54 + 0.40 * abs(nDetail.y) + 0.38 * (1.0 - viewZ));
  vec3 srgbCol = tint * (darkSide + lambert * scatter) + vec3(0.035, 0.040, 0.046) * spow(1.0 - viewZ, 4.0);

  vec3 finalCol = srgbToLin(max(vec3(0.0), srgbCol)) * 1.08;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega-D1 (vegad-i) 原生 07/09 两级 LOD 精雕真身球体 */
export function createVegaD1OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaD1OrbitGlobe: invalid radius ${radius}`);
  }

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uTerrainTex: { value: terrainReady && cachedTerrainTex ? cachedTerrainTex : fallbackTex },
      uHasTerrain: { value: terrainReady && cachedTerrainTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleTerrainUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'vegad-i-native-globe';
  mesh.userData = {
    vegaD1NativeOrbit: true,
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
