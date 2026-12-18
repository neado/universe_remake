// Frostbite (sir4-i) 07 沙盘与 09 广域轨道原生真身球体模块
// 严格移植自 src/celestial-observers/sir4-i/render.mjs 的三维冰壳断层与撞击坑渲染算法，
// 以纯程序化 3D 球面 GLSL + 共享 256×256 DataTexture 噪声晶格实现零外部贴图、零 DOM 依赖构建。

const NOISE_SIZE = 256;
let cachedNoiseBytes = null;

/** 生成确定性 RGBA 噪声查找表（G 通道按 (37,239) 对齐 R 通道，消除 Z 切片断层） */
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
 * 判断当前 07 / 09 渲染目标是否为预设天狼星系 Frostbite (sir4-i)。
 * 注意：不可用 state?.scaleId === 7 直接排除 09 轨道球体。
 */
export function isFrostbiteOrbit(target, state) {
  const sys = state?.systemSpec || target?.systemSpec || null;
  const systemId = state?.systemId ?? target?.systemId ?? sys?.id ?? null;
  if (systemId !== 'sirius') return false;
  if (!target || typeof target !== 'object') return false;

  const body = target.body && typeof target.body === 'object' ? target.body : target;
  const id = target.id ?? body.id;
  if (id !== 'sir4-i') return false;

  const parentId = target.parentId ?? body.parentId ?? null;
  if (parentId != null && parentId !== 'sirius-4') return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar) return false;
  if (target.procedural || body.procedural || state?.procedural) return false;
  if (sys && (sys.procedural || sys.isCatalogPreset === false)) return false;

  const routeOk = [target.route, body.route, target.observerRoute, body.observerRoute].every(
    (r) => r == null || r === 'atlas-orbit:sir4-i',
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
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalSun;

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + vec2(37.0, 239.0) * i.z) + f.xy;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

float fbm3(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 3; i++) {
    s += a * noise3(p);
    p = p * 2.05 + vec3(7.1, 13.3, 5.9);
    a *= 0.5;
  }
  return s;
}

vec3 dirFromLatLonDeg(float latDeg, float lonDeg) {
  float lat = radians(latDeg);
  float lon = radians(lonDeg);
  float cl = cos(lat);
  return vec3(cl * cos(lon), sin(lat), cl * sin(lon));
}

// 计算单坑贡献：(高度微扰, 反射墙高亮)
vec2 craterShape(vec3 p, vec3 center, float rad) {
  float cosA = clamp(dot(p, center), -1.0, 1.0);
  if (cosA < cos(min(3.14159, rad * 1.45))) return vec2(0.0);
  float dist = acos(cosA);
  float u = dist / rad;
  if (u > 1.25) return vec2(0.0);

  float wall = 1.0 - smoothstep(0.015, 0.26, abs(u - 0.97));
  float bowl = 1.0 - smoothstep(0.48, 1.02, u);
  float summit = (1.0 - smoothstep(0.0, 0.21, u)) * smoothstep(0.036, 0.09, rad);
  float dh = 0.0085 * wall - 0.0135 * bowl + 0.0055 * summit;
  float tint = 0.28 * wall - 0.14 * bowl;
  return vec2(dh, tint);
}

// 返回 vec4(height, bandGlow, albedoTint, polarAndChaos)
vec4 sampleFrostbite(vec3 p) {
  float x = p.x;
  float y = p.y;
  float z = p.z;

  // render.mjs 7 个特征尺度噪声
  float continent = fbm3(p * 3.0 + vec3(7.0));
  float drift = fbm3(p * 7.0);
  float n = fbm3(p * 14.0 + vec3(0.0, 9.0, 0.0));
  float rough = noise3(p * 38.0);
  float granules = noise3(p * 92.0);
  float snow = noise3(p * 235.0);
  float dust = noise3(p * 525.0);

  float offset = (drift - 0.5) * 0.15 + (n - 0.5) * 0.055 + (rough - 0.5) * 0.018 + (granules - 0.5) * 0.006;
  float warp = offset * 0.41 + (granules - 0.5) * 0.003 + (snow - 0.5) * 0.0012;

  // 4 条交叉大圆/小圆冰壳断层弧
  float a1 = abs(0.36 * x + 0.89 * y - 0.23 * z - 0.05 + warp);
  float a2 = abs(0.78 * x - 0.48 * y + 0.47 * z - 0.18 - warp);
  float a3 = abs(0.51 * x + 0.12 * y - 0.85 * z + 0.48 + warp * 0.47);
  float a4 = abs(0.03 * x + 0.95 * y + 0.31 * z + 0.18 + warp);
  float arcs = min(min(a1, a2), min(a3, a4));

  float faultNoise = abs(noise3(vec3(x * 3.2 + offset, y * 3.2 + offset, z * 3.2 + 4.0)) - 0.47 + warp * 0.57) * 2.9;
  float fault = min(arcs * 1.25, faultNoise);
  float filaments = abs(noise3(vec3(x * 7.0 + 11.0, y * 7.0 + offset, z * 7.0 + offset)) - 0.55);

  float line = 1.0 - smoothstep(0.002, 0.016, fault);
  float fine = 1.0 - smoothstep(0.001, 0.009, filaments);
  float halo = (1.0 - smoothstep(0.013, 0.064, fault)) * (0.52 + 0.72 * drift);
  float rim = 1.0 - smoothstep(0.002, 0.014, abs(fault - 0.022));
  float cracks = max(line, 0.45 * fine);

  float polar = smoothstep(0.69, 0.94, abs(y) + (n - 0.5) * 0.09 + (rough - 0.5) * 0.035);
  float chaos = smoothstep(0.23, 0.70, continent * 0.56 + drift * 0.44);

  // 基础冰壳高度与大型 featured basin (lat=12°, lon=35°, r=0.155)
  float h = (continent - 0.5) * 0.022 + (drift - 0.5) * 0.011 + (n - 0.5) * 0.0055
          + (rough - 0.5) * 0.0028 + (granules - 0.5) * 0.0011 + (snow - 0.5) * 0.0005
          - cracks * 0.0095 + rim * 0.0042 + halo * 0.0016 + chaos * 0.003;

  vec2 basin = craterShape(p, dirFromLatLonDeg(12.0, 35.0), 0.155);
  h += basin.x * 1.3;
  float craterTint = basin.y;

  // 多尺度 3D 程序化冰撞击坑群（覆盖 0.004 .. 0.106 范围的主要坑尺度）
  vec2 cAcc = vec2(0.0);
  cAcc += craterShape(p, dirFromLatLonDeg(-26.0, -78.0), 0.102);
  cAcc += craterShape(p, dirFromLatLonDeg(41.0, -135.0), 0.088);
  cAcc += craterShape(p, dirFromLatLonDeg(-48.0, 112.0), 0.076);
  cAcc += craterShape(p, dirFromLatLonDeg(5.0, 165.0), 0.068);
  cAcc += craterShape(p, dirFromLatLonDeg(-14.0, -12.0), 0.054);

  for (int oct = 0; oct < 2; oct++) {
    float sc = oct == 0 ? 12.0 : 28.0;
    float rBase = oct == 0 ? 0.038 : 0.015;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 f = fract(gp);
    float rv = fract(sin(dot(cell, vec3(91.7, 213.1, 47.3))) * 31991.713);
    if (rv > 0.48) {
      vec3 cOff = vec3(fract(rv * 13.7), fract(rv * 37.3), fract(rv * 71.9)) * 0.48 + 0.26;
      float u = length(f - cOff) / (0.16 + 0.11 * fract(rv * 19.3));
      if (u < 1.2) {
        float w = 1.0 - smoothstep(0.02, 0.25, abs(u - 0.96));
        float b = 1.0 - smoothstep(0.45, 1.0, u);
        float scaleWt = rBase / 0.038;
        cAcc.x += (0.004 * w - 0.0065 * b) * scaleWt;
        cAcc.y += (0.16 * w - 0.08 * b) * scaleWt;
      }
    }
  }

  h += cAcc.x;
  craterTint += cAcc.y;

  float band = clamp(cracks * 0.78 + halo * 0.34 - rim * 0.18, 0.0, 1.0);
  float glow = clamp(rim * 0.85 + line * 0.45 + halo * 0.25, 0.0, 1.0);
  float albedoMod = clamp(0.5 + 0.16 * polar + 0.09 * chaos + 0.06 * (dust - 0.5) + craterTint, 0.1, 1.0);
  return vec4(h, band, glow, albedoMod);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 nBase = normalize(vObjNormal);
  vec3 lightObj = normalize(vLocalSun);

  vec4 ter = sampleFrostbite(p);
  float hC = ter.x;
  float band = ter.y;
  float glow = ter.z;
  float albedoMod = ter.w;

  vec3 dpdx = dFdx(p);
  vec3 dpdy = dFdy(p);
  float eps = clamp(max(length(dpdx), length(dpdy)) * 1.15, 0.0014, 0.010);
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float h1 = sampleFrostbite(normalize(p + t1 * eps)).x;
  float h2 = sampleFrostbite(normalize(p + t2 * eps)).x;
  vec3 grad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  vec3 nDetail = normalize(nBase - grad * 3.8);

  // 严格移植 render.mjs L163-167 冰壳漫反射与断层色彩映射
  float ndotl = dot(nDetail, lightObj);
  float lambert = max(0.0, ndotl);
  float horizonSoft = smoothstep(-0.18, 0.08, dot(nBase, lightObj));
  float shade = (0.09 + 0.96 * pow(max(lambert, 1e-5), 0.85)) * (0.28 + 0.72 * horizonSoft);
  float tone = clamp(shade * (0.78 + 0.34 * albedoMod), 0.0, 1.25);

  float contrast = clamp((tone - 0.39) * 1.39, 0.0, 1.0);
  vec3 iceSrgb = vec3(
    188.0 + 95.0 * contrast - 76.0 * band,
    223.0 + 69.0 * contrast - 21.0 * band,
    264.0 + 41.0 * contrast - 11.0 * band
  ) / 255.0;

  // 冰裂边缘高亮 (20, 38, 59) / 255 * glow 与明暗调制
  vec3 glowSrgb = vec3(20.0, 38.0, 59.0) / 255.0 * glow * (0.45 + 0.55 * horizonSoft);
  vec3 nightAmbient = srgbToLin(vec3(0.08, 0.14, 0.24)) * (0.22 + 0.12 * albedoMod) * (1.0 - horizonSoft);
  vec3 linCol = srgbToLin(max(vec3(0.0), iceSrgb)) * (0.16 + 0.92 * shade) + srgbToLin(glowSrgb) + nightAmbient;

  gl_FragColor = vec4(linCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Frostbite (sir4-i) 原生 07/09 真身球体 */
export function createFrostbiteOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createFrostbiteOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'sir4-i-native-globe';
  mesh.userData = {
    frostbiteNativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  return mesh;
}
