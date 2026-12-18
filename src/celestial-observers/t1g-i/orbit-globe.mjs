// Glacies (t1g-i) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
// - 异步热升级：直连同目录原装 `ice.mjs` 的 4096×2048 `atlas()`（12,400 个陨石坑 + 1,600 条分叉裂谷）
//   + 逐行移植 `optics.mjs` 的 8 步光线步进自阴影、邻域 AO、冰晶高光与青蓝升华微辉，与专属观测器 100% 同源！

import { W, H, atlas } from './ice.mjs';

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([180, 128]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGFormat);
  tex.needsUpdate = true;
  return tex;
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedAtlasTex) {
    material.uniforms.uTerrainTex.value = cachedAtlasTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled) return;
  atlasScheduled = true;

  const run = () => {
    try {
      const surface = atlas();
      const tex = new THREE.DataTexture(surface, W, H, THREE.RGFormat);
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
        if (mat?.uniforms?.uTerrainTex) {
          mat.uniforms.uTerrainTex.value = tex;
          mat.uniforms.uHasAtlas.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      atlasScheduled = false;
    }
  };

  if (typeof window !== 'undefined') {
    setTimeout(run, 30);
  }
}

export function isGlaciesOrbit(target, state) {
  const sys = state?.systemSpec || target?.systemSpec || null;
  const systemId = state?.systemId ?? target?.systemId ?? sys?.id ?? null;
  if (systemId !== 'trappist-1') return false;
  if (!target || typeof target !== 'object') return false;

  const body = target.body && typeof target.body === 'object' ? target.body : target;
  const id = target.id ?? body.id;
  if (id !== 't1g-i') return false;

  const parentId = target.parentId ?? body.parentId ?? null;
  if (parentId != null && parentId !== 'trappist-1g') return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar) return false;
  if (target.procedural || body.procedural || state?.procedural) return false;
  if (sys && (sys.procedural || sys.isCatalogPreset === false)) return false;

  const routeOk = [target.route, body.route, target.observerRoute, body.observerRoute].every(
    (r) => r == null || r === 'atlas-orbit:t1g-i',
  );
  return routeOk;
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

void main() {
  vObjDir = normalize(position);
  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = normalize(vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ)));
  vec3 lightWorld = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.74, 0.30, 0.60));
  vLocalSun = normalize(vec3(dot(lightWorld, axisX), dot(lightWorld, axisY), dot(lightWorld, axisZ)));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uTerrainTex;
uniform float uHasAtlas;

varying vec3 vObjDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float iceHeight(vec2 uv) {
  return texture2D(uTerrainTex, uv).g * 31.875 - 16.0;
}

void main() {
  vec3 n = normalize(vObjDir);
  vec3 sun = normalize(vLocalSun);
  vec3 facing = normalize(vLocalToEye);

  if (uHasAtlas < 0.5) {
    float ndl = max(0.0, dot(n, sun));
    vec3 baseCol = srgbToLin(vec3(0.76, 0.85, 0.90));
    vec3 col = baseCol * (pow(max(ndl, 1e-5), 0.72) * 0.95 + vec3(0.06, 0.12, 0.18));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 100% 逐行移植原装 t1g-i/optics.mjs 的 4K 高度场微法线 + 8 步光线步进自阴影 + 冰晶升华光学响应
  float cosLat = max(0.025, length(n.xz));
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 - asin(clamp(n.y, -1.0, 1.0)) * 2.0 / TAU);
  vec3 e = normalize(vec3(n.z + 1e-7, 0.0, -n.x));
  vec3 v = cross(n, e);

  vec2 d = vec2(1.0 / 4096.0, 1.0 / 2048.0);
  vec2 data = texture2D(uTerrainTex, uv).rg;
  float h = data.y * 31.875 - 16.0;
  float w = iceHeight(uv - vec2(d.x, 0.0));
  float x = iceHeight(uv + vec2(d.x, 0.0));
  float y = iceHeight(uv - vec2(0.0, d.y));
  float z = iceHeight(uv + vec2(0.0, d.y));

  float slope = 0.34;
  vec3 normal = normalize(n + e * ((w - x) * slope / max(0.36, cosLat)) + v * ((z - y) * slope));
  float ao = clamp(1.0 + min(0.0, (4.0 * h - w - x - y - z) * 0.10), 0.33, 1.0);

  float mu = dot(n, sun);
  float cover = 1.0;
  vec2 stepDir = vec2(dot(sun, e) / (4096.0 * cosLat), -dot(sun, v) / 2048.0);
  float dist = 1.2;
  for (int i = 0; i < 8; i++) {
    float obstruction = iceHeight(uv + dist * stepDir) - h;
    float rise = dist * (mu * 1.22 + dist * (0.5 / 652.0));
    cover = min(cover, smoothstep(-1.3, 0.4, (rise - obstruction) / sqrt(dist)));
    dist *= 1.69;
  }

  vec3 rimDir = normalize(-0.85 * sun + 0.35 * facing);
  float lambert = sat(dot(normal, sun));
  float relief = max(0.0, dot(normal, rimDir));
  float shadow = cover * smoothstep(-0.11, 0.08, mu);
  float incidence = lambert * shadow;
  float viewN = sat(dot(n, facing));
  float fresnel = pow(max(1e-5, 1.0 - viewN), 3.0);

  float A = data.x;
  float exposed = smoothstep(0.21, 0.89, A);
  vec3 ice = mix(vec3(0.05, 0.275, 0.39), vec3(0.97, 0.99, 1.0), exposed);
  float fracture = sat((0.54 - A) * 2.33) * sat(0.56 - 0.16 * h);
  float sublimation = sat(0.52 - 0.17 * h) * (0.14 + 0.86 * (1.0 - exposed));
  float cyan = sat(1.25 * fracture + 0.57 * sublimation);
  ice = mix(ice, vec3(0.024, 0.43, 0.56) * (1.0 - 0.48 * fracture), cyan * 0.51);
  ice *= max(0.56, 0.58 + A * 0.56);

  vec3 lightCol = vec3(1.0, 0.922, 0.808);
  vec3 fillCol = vec3(0.28, 0.55, 0.76);
  float iceGlare = pow(max(1e-5, dot(normal, normalize(sun + facing))), 31.0);
  float ambient = 0.014 + 0.093 * sat(dot(n, rimDir)) + 0.069 * relief;
  vec3 daylight = lightCol * 0.94 * pow(max(1e-5, incidence), 0.69);
  vec3 bounce = 0.076 * fillCol * sat(mu + 0.39) + fillCol * ambient;
  vec3 tint = ice * (daylight + bounce) * ao;

  tint += vec3(0.016, 0.162, 0.22) * cyan * sat(mu + 0.36) * ao;
  tint += vec3(0.012, 0.052, 0.106) * sat(mu + 0.72) * (1.0 - lambert);
  tint += vec3(0.014, 0.043, 0.079) * clamp(1.0 - abs(mu * 2.68), 0.0, 1.0) * ao;
  tint += vec3(0.009, 0.054, 0.076) * (1.0 - exposed) * sat(1.0 - abs(mu * 1.04)) * ao;
  tint += vec3(0.008, 0.044, 0.054) * sublimation * sat(1.0 - mu) * sat(0.36 + mu);
  tint += shadow * iceGlare * lightCol * (0.084 + 0.21 * (1.0 - A));
  tint += fresnel * vec3(0.13, 0.42, 0.64) * (0.054 + 0.52 * relief) * ao;
  tint += fresnel * vec3(0.78, 0.44, 0.22) * incidence;

  vec3 finalCol = srgbToLin(max(vec3(0.0), tint)) * 1.12;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createGlaciesOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createGlaciesOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.74, 0.30, 0.60).normalize() },
      uTerrainTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
    },
  });

  scheduleAtlasUpgrade(THREE, material);

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 't1g-i-native-globe';
  mesh.userData = {
    glaciesNativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  return mesh;
}
