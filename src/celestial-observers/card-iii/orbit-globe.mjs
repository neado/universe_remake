// Argos III (card-iii · Carina d 双长放射纹与 16 坑链岩月) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
// - 异步热升级：直连同目录原装 `terrain.mjs` 的 2048×1024 `async terrain(2048)` 精雕高度/反照率图
//   （双 6R 长放射羽纹大坑、16 连珠撞击坑链、16,240 座多尺度陨石坑与极区防拉丝）
//   + 逐行移植 `renderer.mjs` 10 步切向射线自阴影、高反差晨昏微浮雕与蓝白/冷紫光学响应，与专属观测器 100% 同源！

import { terrain } from './terrain.mjs';

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-d';
const BODY_ID = 'card-iii';
const ROUTE_ID = 'atlas-orbit:card-iii';

let cachedGroundTex = null;
let groundReady = false;
let groundScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([135, 145]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGFormat);
  tex.needsUpdate = true;
  return tex;
}

function scheduleGroundUpgrade(THREE, material) {
  if (groundReady && cachedGroundTex) {
    material.uniforms.uGroundTex.value = cachedGroundTex;
    material.uniforms.uHasGround.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (groundScheduled) return;
  groundScheduled = true;

  const run = async () => {
    try {
      const { width, height, data } = await terrain(2048);
      const tex = new THREE.DataTexture(data, width, height, THREE.RGFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedGroundTex = tex;
      groundReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uGroundTex) {
          mat.uniforms.uGroundTex.value = tex;
          mat.uniforms.uHasGround.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      groundScheduled = false;
    }
  };

  if (typeof window !== 'undefined') {
    setTimeout(run, 16);
  }
}

/**
 * 判断当前 07/09 目标是否为 Carina d 的卫星 Argos III（card-iii）。
 */
export function isArgosIIIOrbit(target, state) {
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
uniform sampler2D uGroundTex;
uniform float uHasGround;

varying vec3 vObjDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

const float PI = 3.14159265359;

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
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x),
    f.y
  );
}

void main() {
  vec3 u = normalize(vObjDir);
  vec3 s = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float pixelScale = length(fwidth(u));

  if (uHasGround < 0.5) {
    float ndl = max(0.0, dot(u, s));
    vec3 rockCol = srgbToLin(vec3(0.62, 0.64, 0.68));
    vec3 col = rockCol * (spow(ndl, 0.54) * 1.04 + vec3(0.053, 0.065, 0.102));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 100% 逐行移植原装 card-iii/renderer.mjs 的 2048×1024 高度场微法线 + 10 步射线自阴影
  float lon = (abs(u.x) + abs(u.z)) > 1e-5 ? atan(u.x, u.z) : 0.0;
  vec2 mapUV = vec2(0.5 + lon / (2.0 * PI), 0.5 + asin(clamp(u.y, -1.0, 1.0)) / PI);
  vec2 tex = texture2D(uGroundTex, mapUV).rg;

  vec3 e = normalize(vec3(u.z, 0.0, -u.x) + vec3(1e-6, 0.0, 0.0));
  vec3 north = cross(u, e);
  float cosLat = max(0.10, length(u.xz));
  vec2 stepUV = vec2(1.0 / 2048.0, 1.0 / 1024.0);
  vec2 du = vec2(stepUV.x, 0.0);
  vec2 dv = vec2(0.0, stepUV.y);

  float dx = texture2D(uGroundTex, mapUV + du).r - texture2D(uGroundTex, mapUV - du).r;
  float dy = texture2D(uGroundTex, mapUV + dv).r - texture2D(uGroundTex, mapUV - dv).r;

  // 高频颗粒感在远景衰减，避免远景沙盘胡椒盐噪点
  float detailFade = 1.0 - smoothstep(0.0025, 0.015, pixelScale);
  vec2 grain = (vec2(noise2(mapUV * 2800.0), noise2(mapUV * 5500.0 + 7.0)) - 0.5) * detailFade;
  vec3 normal = normalize(u - 5.6 * (dx / cosLat * e + dy * north) - 0.15 * (grain.x * e + grain.y * north));

  float localSun = dot(normal, s);
  float daylight = dot(u, s);

  // 10 步短程切向射线地形遮蔽自阴影
  vec2 beam = vec2(dot(s, e), dot(s, north));
  vec2 delta = stepUV * beam * vec2(1.0 / cosLat, 1.0);
  float visibility = 1.0;
  for (int i = 1; i <= 10; i++) {
    float t = float(i);
    t *= 0.65 + 0.22 * t;
    float h = texture2D(uGroundTex, mapUV + t * delta).r;
    visibility = min(visibility, smoothstep(-0.015, 0.015, tex.r + 0.007 + 0.089 * t * daylight - h));
  }

  vec3 rock = mix(vec3(0.14, 0.16, 0.23), vec3(0.95, 0.94, 0.96), tex.g);
  rock += vec3(0.068, 0.047, 0.012) * grain.y;

  float flux = smoothstep(-0.02, 0.014, daylight) * max(0.0, localSun) * mix(0.035, 1.0, visibility);
  vec3 direct = vec3(0.94, 0.986, 1.115) * spow(flux, 0.54);
  float viewZ = sat(dot(u, toEye));
  vec3 fill = vec3(0.053, 0.065, 0.102) * (0.6 + 0.4 * viewZ) + vec3(0.045, 0.043, 0.083) * max(0.0, u.y);

  vec3 colSrgb = rock * (direct + fill);
  vec3 finalCol = srgbToLin(max(vec3(0.0), colSrgb)) * 1.12;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Argos III (card-iii) 原生 07/09 真身球体 */
export function createArgosIIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createArgosIIIOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uGroundTex: { value: groundReady && cachedGroundTex ? cachedGroundTex : fallbackTex },
      uHasGround: { value: groundReady && cachedGroundTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    extensions: { derivatives: true },
  });

  scheduleGroundUpgrade(THREE, material);

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'card-iii-native-globe';
  mesh.userData = {
    argosIIINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  return mesh;
}
