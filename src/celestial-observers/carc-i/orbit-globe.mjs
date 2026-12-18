// Keel I (carc-i · Carina c 中央峰放射坑链岩月) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
// - 异步热升级：直连同目录原装 `terrain.mjs` 的 2048×1024 `makeTerrain(2048)` 精雕地形/斜率贴图
//   （6 座标志大坑、8 连珠撞击坑链、19,097 座多尺度陨石坑与坡度表）
//   + 逐行移植 `optics.mjs` 的 15 步球面自阴影射线步进、AO 遮蔽、Carina c 橙红补光与月缘散射，与专属观测器 100% 同源！

import { makeTerrain } from './terrain.mjs';

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-c';
const BODY_ID = 'carc-i';
const ROUTE_ID = 'atlas-orbit:carc-i';

let cachedTerrainTex = null;
let terrainReady = false;
let terrainScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 132, 128, 128]);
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

  const run = () => {
    try {
      const { pixels, width, height } = makeTerrain(2048);
      const tex = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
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
 * 判断当前 07/09 目标是否为 Carina c 的卫星 Keel I（carc-i）。
 */
export function isKeelIOrbit(target, state) {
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

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uTerrainTex;
uniform float uHasTerrain;

varying vec3 vObjDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

const float PI = 3.14159265359;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

vec2 equirectUV(vec3 n) {
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  return vec2(0.5 + lon / (2.0 * PI), 0.5 + asin(clamp(n.y, -1.0, 1.0)) / PI);
}

void main() {
  vec3 n = normalize(vObjDir);
  vec3 l = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasTerrain < 0.5) {
    float ndl = max(0.0, dot(n, l));
    vec3 baseCol = srgbToLin(vec3(0.76, 0.68, 0.62));
    vec3 col = baseCol * (spow(ndl, 0.65) * 1.02 + vec3(0.06, 0.08, 0.12));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 100% 逐行移植原装 carc-i/optics.mjs 的 2048×1024 精雕斜率法线 + 15 步球面自阴影
  vec4 data = texture2D(uTerrainTex, equirectUV(n));
  vec3 east = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-6, 0.0, 0.0));
  vec3 north = cross(n, east);
  vec2 slope = (data.ba * 255.0 - 128.0) / 95.0;
  vec3 normal = normalize(n - 1.28 * (east * slope.x + north * slope.y));
  float altitude = data.r * 0.10 - 0.05;
  float cosSun = dot(l, n);
  float incidence = dot(l, normal);

  float sunlight = smoothstep(-0.012, 0.015, incidence);
  if (cosSun < 0.55 && sunlight > 0.001) {
    float rayDist = 0.0036;
    for (int i = 0; i < 15; i++) {
      vec3 pt = n * (1.0 + altitude) + rayDist * l;
      float radial = length(pt);
      float obstruction = texture2D(uTerrainTex, equirectUV(pt / radial)).r * 0.10 + 0.95;
      sunlight = min(sunlight, smoothstep(-0.0004, 0.0002, radial - obstruction));
      if (sunlight < 0.001 || radial > 1.05) break;
      rayDist *= 1.37;
    }
  }

  float direct = sunlight * spow(max(incidence, 0.0), 0.56);
  float occ = 0.79 + 0.21 * smoothstep(-0.027, 0.004, altitude);
  float rho = 0.47 + data.g * 0.91;

  vec3 scatter = vec3(0.078, 0.098, 0.146) * (0.24 + 0.76 * max(0.0, cosSun + 0.72));
  vec3 fillDir = normalize(vec3(-1.0, 0.28, 0.02));
  vec3 fill = vec3(0.25, 0.092, 0.047) * spow(max(0.0, dot(normal, fillDir)), 1.8);
  vec3 rock = mix(vec3(0.75, 0.62, 0.52), vec3(0.99, 0.96, 0.92), smoothstep(0.22, 0.94, data.g));

  vec3 colorSrgb = rho * occ * (rock * vec3(0.96, 0.98, 1.03) * direct + scatter + fill);
  colorSrgb = colorSrgb / (1.0 + 0.30 * colorSrgb);

  float viewN = sat(dot(n, toEye));
  float limb = spow(1.0 - viewN, 4.0) * (0.11 + 0.36 * max(0.0, cosSun));
  colorSrgb += limb * vec3(0.35, 0.64, 0.91);

  vec3 finalCol = srgbToLin(max(vec3(0.0), colorSrgb)) * 1.12;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Keel I (carc-i) 原生 07/09 真身球体 */
export function createKeelIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createKeelIOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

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

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'carc-i-native-globe';
  mesh.userData = {
    keelINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  return mesh;
}
