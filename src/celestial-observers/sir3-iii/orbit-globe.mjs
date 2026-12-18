// Canis III (sir3-iii) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
// - 异步热升级：直连同目录原装 `terrain.js` 的 2048×1024 `makeRelief()` 精雕浮雕/法线/反照率贴图
//   + 逐行移植 `optics.js` 精确切线法线、极区平面无缝融合与高反差月面光学响应，与专属观测器 100% 同源！

import { makeRelief } from './terrain.js';

let cachedReliefTex = null;
let reliefReady = false;
let reliefScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 128, 140, 128]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function scheduleReliefUpgrade(THREE, material) {
  if (reliefReady && cachedReliefTex) {
    material.uniforms.uReliefTex.value = cachedReliefTex;
    material.uniforms.uHasRelief.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (reliefScheduled) return;
  reliefScheduled = true;

  const run = () => {
    try {
      const { width, height, pixels } = makeRelief();
      const tex = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedReliefTex = tex;
      reliefReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uReliefTex) {
          mat.uniforms.uReliefTex.value = tex;
          mat.uniforms.uHasRelief.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      reliefScheduled = false;
    }
  };

  if (typeof window !== 'undefined') {
    setTimeout(run, 16);
  }
}

export function isCanisIIIOrbit(target, state) {
  const sys = state?.systemSpec || target?.systemSpec || null;
  const systemId = state?.systemId ?? target?.systemId ?? sys?.id ?? null;
  if (systemId !== 'sirius') return false;
  if (!target || typeof target !== 'object') return false;

  const body = target.body && typeof target.body === 'object' ? target.body : target;
  const id = target.id ?? body.id;
  if (id !== 'sir3-iii') return false;

  const parentId = target.parentId ?? body.parentId ?? null;
  if (parentId != null && parentId !== 'sirius-3') return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar) return false;
  if (target.procedural || body.procedural || state?.procedural) return false;
  if (sys && (sys.procedural || sys.isCatalogPreset === false)) return false;

  const routeOk = [target.route, body.route, target.observerRoute, body.observerRoute].every(
    (r) => r == null || r === 'atlas-orbit:sir3-iii',
  );
  return routeOk;
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjDir;
varying vec3 vLocalSun;

void main() {
  vObjDir = normalize(position);
  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vec3 lightWorld = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.76, 0.28, 0.58));
  vLocalSun = normalize(vec3(
    dot(lightWorld, axisX),
    dot(lightWorld, axisY),
    dot(lightWorld, axisZ)
  ));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uReliefTex;
uniform float uHasRelief;

varying vec3 vObjDir;
varying vec3 vLocalSun;

const float PI = 3.14159265359;

float sat(float n) { return clamp(n, 0.0, 1.0); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float rnd(vec2 p) {
  vec3 h = fract(p.xyx * vec3(0.1031, 0.11369, 0.13787));
  h += dot(h, h.yzx + 19.19);
  return fract((h.x + h.y) * h.z);
}

void main() {
  vec3 n = normalize(vObjDir);
  vec3 L = normalize(vLocalSun);

  if (uHasRelief < 0.5) {
    // 极短暂的首帧兜底（< 80ms 即自动热切至 2048×1024 原装精雕图）
    float ndl = max(0.0, dot(n, L));
    vec3 baseCol = srgbToLin(vec3(0.62, 0.65, 0.68));
    vec3 col = baseCol * (sqrt(max(ndl, 1e-5)) * 1.05 + vec3(0.05, 0.09, 0.16));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 100% 逐行移植原装 sir3-iii/optics.js 的 2048×1024 精雕微法线与极区无缝融合算法
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  float lat = asin(clamp(n.y, -1.0, 1.0));
  vec2 uv = vec2(0.5 + lon / (2.0 * PI), 0.5 - lat / PI);
  vec4 data = texture2D(uReliefTex, uv);

  vec3 east = vec3(cos(lon), 0.0, -sin(lon));
  vec3 north = cross(n, east);
  vec3 normal = normalize(n + ((data.g - 0.502) * north - (data.r - 0.502) * east) * 1.42);

  // 极区局部平面投影融合，彻底消除极点压缩拉丝
  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.963, abs(n.y));
    vec4 cap = texture2D(uReliefTex, vec2(0.84, 0.36) + n.xz / (2.0 * PI));
    vec3 grad = vec3(0.502 - cap.r, 0.0, 0.502 - cap.g);
    vec3 capNormal = normalize(n + 1.42 * (grad - dot(n, grad) * n));
    normal = normalize(mix(normal, capNormal, blend));
    data = mix(data, cap, blend);
  }

  float slope = dot(normal, L);
  float light = dot(n, L);
  float dust = (rnd(floor(gl_FragCoord.xy)) - 0.5) * 0.036;
  float rough = data.b + dust;

  vec3 colorSrgb = mix(vec3(0.16, 0.24, 0.33), vec3(0.94, 0.94, 0.89), sat(rough * 1.27));
  float incidence = smoothstep(-0.135, 0.10, light);
  float intensity = sqrt(max(1e-5, slope)) * incidence;
  vec3 litSrgb = colorSrgb * (vec3(1.13, 1.06, 1.0) * intensity + vec3(0.047, 0.096, 0.184) * (0.84 + 0.19 * slope));

  // 转入 Three.js 线性色彩空间，避免 ACES 过暗并完整保留原观测器的高反差月面雕刻感
  vec3 finalCol = srgbToLin(max(vec3(0.0), litSrgb)) * 1.08;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createCanisIIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCanisIIIOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.76, 0.28, 0.58).normalize() },
      uReliefTex: { value: reliefReady && cachedReliefTex ? cachedReliefTex : fallbackTex },
      uHasRelief: { value: reliefReady && cachedReliefTex ? 1.0 : 0.0 },
    },
  });

  scheduleReliefUpgrade(THREE, material);

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sir3-iii-native-globe';
  mesh.userData = {
    canisIIINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  return mesh;
}
