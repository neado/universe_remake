// Canis III (sir3-iii) 07 沙盘与 09 广域轨道原生真身球体模块
// 严格移植自 src/celestial-observers/sir3-iii/terrain.js 与 optics.js 的视觉算法，
// 以纯程序化 3D 球面 GLSL + 共享 256×256 DataTexture 噪声晶格实现零外部贴图、零 DOM 依赖构建。

const NOISE_SIZE = 256;
let cachedNoiseBytes = null;

/** 生成确定性 3D/2D 噪声查找表（G 通道按 (37,239) 对齐 R 通道，消除 Z 切片同心圆断层） */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let y = 0; y < NOISE_SIZE; y++) {
    for (let x = 0; x < NOISE_SIZE; x++) {
      const i = (y * NOISE_SIZE + x) * 4;
      let h = (x * 374761393 + y * 668265263 + 1442695041) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h = h ^ (h >>> 16);
      data[i] = h & 255;
      data[i + 2] = (h >>> 8) & 255;
      data[i + 3] = 255;
    }
  }
  for (let y = 0; y < NOISE_SIZE; y++) {
    for (let x = 0; x < NOISE_SIZE; x++) {
      const i = (y * NOISE_SIZE + x) * 4;
      const sx = (x + 37) & 255;
      const sy = (y + 239) & 255;
      data[i + 1] = data[(sy * NOISE_SIZE + sx) * 4];
    }
  }
  cachedNoiseBytes = data;
  return cachedNoiseBytes;
}

/**
 * 判断当前 07 / 09 渲染目标是否为预设天狼星系 Canis III (sir3-iii)。
 * 注意：不可用 state?.scaleId === 7 直接排除 09 轨道球体。
 */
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
  if (!routeOk) return false;
  return true;
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);
  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vec3 lightWorld = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(
    dot(lightWorld, axisX),
    dot(lightWorld, axisY),
    dot(lightWorld, axisZ)
  ));
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalSun;

#define PI 3.14159265359
#define TAU 6.28318530718

float sq(float x) { return x * x; }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 基于 256×256 RGBA DataTexture 的平滑 3D 值噪声（仿 IQ 切片插值）
float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + vec2(37.0, 239.0) * i.z) + f.xy;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

float fbm4(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * noise3(p);
    p = p * 2.03 + vec3(13.1, 7.7, 19.3);
    a *= 0.5;
  }
  return s;
}

float fbm2(vec3 p) {
  return 0.667 * noise3(p) + 0.333 * noise3(p * 2.11 + vec3(5.3, 11.7, 3.1));
}

// 从经纬度构造单位球向量（与原 equirectangular 坐标映射一致）
vec3 dirFromLonLatDeg(float lonDeg, float latDeg) {
  float lon = radians(lonDeg);
  float lat = radians(latDeg);
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 评估单个撞击坑对高度 (x) 与反照率 (y) 的贡献，支持可选长辐射纹
vec2 evalCrater(vec3 p, float lonDeg, float latDeg, float radPx, float rays, float depthStr, float fbmFine) {
  vec3 center = dirFromLonLatDeg(lonDeg, latDeg);
  float r = radPx / 325.949323; // px -> rad (2048 / TAU)
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  // 快速球面裁剪（最远射线 3.9*r）
  float maxReach = r * (rays > 0.001 ? 4.0 : 2.1);
  if (cosA < cos(min(PI, maxReach))) return vec2(0.0);

  float ang = acos(cosA);
  float d = ang / r;
  float dh = 0.0;
  float da = 0.0;

  if (d < 1.95) {
    float q = smoothstep(0.0, 1.0, d);
    float floorProf = -4.2 * depthStr * pow(max(1e-5, 1.0 - q), 1.45);
    float rim = 1.65 * depthStr * exp(-sq((d - 1.0) / 0.14));
    float peak = 0.9 * depthStr * step(0.14, r) * exp(-sq(d / 0.17));
    dh += floorProf + rim + peak;
    if (d < 1.2) {
      da += 0.14 * exp(-sq((d - 0.96) / 0.12));
    }
  }

  if (rays > 0.001 && d > 0.85 && d < 3.9) {
    // 局部切空间方位角（极点附近仍稳定）
    vec3 up = abs(center.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(up, center));
    vec3 t2 = cross(center, t1);
    vec3 rel = p - center * cosA;
    float a = atan(dot(rel, t2), dot(rel, t1));

    float thin = pow(0.5 + 0.5 * sin(37.0 * a + 1.3 * sin(5.0 * a) + 0.04 * radPx), 9.0);
    float lobes = pow(0.5 + 0.5 * cos(13.0 * a + 0.5 * sin(9.0 * a) - 0.09 * latDeg), 4.0);
    float reach = (1.0 - smoothstep(1.1, 3.85, d)) * smoothstep(0.9, 1.35, d);
    float rayVal = rays * reach * (0.28 + 0.72 * fbmFine) * (0.45 * lobes + 0.8 * thin);
    da += 0.42 * rayVal;
    dh += 0.28 * rayVal;
  }

  return vec2(dh, da);
}

// 评估 Canis III 地表完整高度与原始反照率 (height, albedo)
vec2 sampleTerrain(vec3 p) {
  float n1 = fbm4(p * 3.1 + vec3(1.7, 2.3, 0.9));
  float n2 = fbm4(p * 7.8 + vec3(4.1, 1.1, 5.7));
  float n3 = fbm2(p * 21.0 + vec3(8.3, 6.1, 2.9));
  float n4 = noise3(p * 52.0 + vec3(3.2, 9.4, 7.1));

  // 基础高低地双态与细碎风化肌理
  float h = (n1 - 0.5) * 4.8 + (n2 - 0.5) * 1.9 + (n3 - 0.5) * 0.72 + (n4 - 0.5) * 0.24;
  float albedo = 0.46 + (n1 - 0.5) * 0.28 + (n2 - 0.5) * 0.16 + (n3 - 0.5) * 0.09;

  // 1) 赤道斜向双断裂谷（对应 terrain.js x ≈ 1370 -> lon ≈ 60.8°）
  float lon = atan(p.z, p.x);
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lonShift = mod(lon - radians(60.8) + PI, TAU) - PI;
  float edge = 1.0 - smoothstep(0.18, 0.935, abs(lonShift));
  if (edge > 0.001) {
    float faultCenterLat = 0.098 + 0.185 * sin(lon + 1.3) + 0.043 * sin(5.0 * lon) + 0.012 * sin(13.0 * lon);
    float dLat = lat - faultCenterLat;
    float grooveSep = 0.064;
    float w1 = exp(-sq((dLat - grooveSep) / 0.032));
    float w2 = exp(-sq((dLat + grooveSep) / 0.032));
    float rimEnv = exp(-sq(dLat / 0.165));
    float trench = max(w1, w2);
    h += edge * (2.2 * rimEnv - 5.2 * trench);
    albedo -= 0.19 * edge * trench;
  }

  // 2) 7 个主撞击坑（含 157,-15 暗底盆地与 3 个长辐射纹坑）
  vec2 acc = vec2(0.0);
  acc += evalCrater(p, 157.0, -15.0, 147.0, 0.0, 0.72, n2);
  acc += evalCrater(p, -105.0, 21.0, 97.0, 0.0, 0.95, n2);
  acc += evalCrater(p, -74.0, -19.0, 68.0, 0.0, 1.0, n2);
  acc += evalCrater(p, -51.0, -15.0, 63.0, 0.0, 0.98, n2);
  acc += evalCrater(p, 106.0, 61.0, 49.0, 0.36, 1.0, n2);
  acc += evalCrater(p, -18.0, 13.0, 54.0, 0.84, 1.0, n2);
  acc += evalCrater(p, 18.0, -38.0, 33.0, 0.52, 1.0, n2);

  // 157, -15 盆地暗色玄武/冰泥充填地面
  vec3 mainBasinDir = dirFromLonLatDeg(157.0, -15.0);
  float mainDist = acos(clamp(dot(p, mainBasinDir), -1.0, 1.0));
  if (mainDist < 0.48) {
    float floorMask = smoothstep(0.463, 0.371, mainDist);
    albedo -= 0.29 * floorMask;
  }

  // 3) 13 连撞击坑链（lon 130 + i*3.6, lat 13 + 6*sin(i/5)）
  vec3 chainAnchor = dirFromLonLatDeg(151.6, 16.0);
  if (dot(p, chainAnchor) > 0.78) {
    for (int i = 0; i < 13; i++) {
      float fi = float(i);
      float cLon = 130.0 + fi * 3.6;
      float cLat = 13.0 + 6.0 * sin(fi * 0.2);
      float cRad = 6.2 + 3.2 * sin(fi * 1.37);
      acc += evalCrater(p, cLon, cLat, cRad, 0.0, 1.2, n2);
    }
  }

  // 4) 3D 多倍频微坑网格（保证 09 特写不显空白）
  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 11.5 : 27.0;
    float wt = oct == 0 ? 1.0 : 0.58;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 f = fract(gp);
    float randVal = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (randVal > 0.42) {
      vec3 centerOffset = vec3(
        fract(randVal * 17.3),
        fract(randVal * 43.7),
        fract(randVal * 91.1)
      ) * 0.46 + 0.27;
      float dist = length(f - centerOffset);
      float mr = 0.14 + 0.12 * fract(randVal * 29.1);
      float u = dist / mr;
      if (u < 1.35) {
        float bowl = -1.15 * wt * (1.0 - smoothstep(0.0, 0.92, u));
        float mrim = 0.46 * wt * exp(-sq((u - 0.98) / 0.16));
        acc.x += bowl + mrim;
        acc.y += 0.06 * wt * exp(-sq((u - 0.98) / 0.15));
      }
    }
  }

  h += acc.x;
  albedo = clamp(albedo + acc.y, 0.08, 0.98);
  return vec2(h, albedo);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 nBase = normalize(vObjNormal);
  vec3 lightObj = normalize(vLocalSun);

  vec2 ter = sampleTerrain(p);
  float hC = ter.x;
  float rough = ter.y;

  // 在无早退分支外通过切线差分构建柔和岩壁微法线（限幅防过度版画感）
  vec3 dpdx = dFdx(p);
  vec3 dpdy = dFdy(p);
  float eps = clamp(max(length(dpdx), length(dpdy)) * 1.4, 0.0028, 0.014);
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float h1 = sampleTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleTerrain(normalize(p + t2 * eps)).x;
  vec3 grad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  grad *= inversesqrt(1.0 + 0.0005 * dot(grad, grad));
  vec3 nDetail = normalize(nBase - grad * 0.011);

  // 严格遵循 optics.js 色调与明暗响应
  vec3 cDark = srgbToLin(vec3(0.16, 0.24, 0.33));
  vec3 cLight = srgbToLin(vec3(0.94, 0.94, 0.89));
  vec3 baseCol = mix(cDark, cLight, clamp(rough * 1.27, 0.0, 1.0));

  float lightDot = dot(nBase, lightObj);
  float slope = max(0.0, dot(nDetail, lightObj));
  float baseSlope = max(0.0, lightDot);
  float mixSlope = mix(baseSlope, slope, 0.72);
  float incidence = smoothstep(-0.135, 0.12, lightDot);
  float intensity = sqrt(max(mixSlope, 1e-5)) * incidence;

  vec3 directCol = srgbToLin(vec3(1.10, 1.04, 0.98));
  vec3 ambientBlue = srgbToLin(vec3(0.065, 0.125, 0.22));
  vec3 finalCol = baseCol * (directCol * intensity + ambientBlue * (0.85 + 0.22 * mixSlope));

  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Canis III (sir3-iii) 原生 07/09 真身球体 */
export function createCanisIIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCanisIIIOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 80, 56);
  geometry.computeBoundingSphere();

  const noiseTex = new THREE.DataTexture(
    getNoiseBytes().slice(),
    NOISE_SIZE,
    NOISE_SIZE,
    THREE.RGBAFormat,
  );
  noiseTex.wrapS = THREE.RepeatWrapping;
  noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = THREE.LinearFilter;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.generateMipmaps = false;
  noiseTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
    },
    extensions: { derivatives: true },
  });

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    noiseTex.dispose();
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
