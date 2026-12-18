/**
 * Glacies-M（mann-i · 曼恩极寒冰峰星的潮汐冰卫星）原生 07+09 真身球体模块
 *
 * 呼应 `src/celestial-observers/mann-i/model.js`、`index.js`（土卫二类比潮汐揉捏冰壳与青碧裂隙语境）
 * 与 `star-systems-catalog.js`（#d0e2f0 苍白水冰壳）：
 * - 洁白苍青冰原与南极/中低纬多组平行弧形「虎斑状潮汐张裂纹群（Tiger Stripes）」
 * - 裂谷双侧微隆冰脊肩部、浅层青碧冰缝折射微辉与光滑重塑冰盖平原
 * - 全程 3D 球面无接缝 GLSL + (37, 17) Z 切片对齐 256×256 DataTexture 噪声晶格，无外部贴图或 DOM 依赖
 */

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-mann';
const BODY_ID = 'mann-i';
const ROUTE_ID = 'atlas-orbit:mann-i';
const NOISE_SIZE = 256;

function createRng(seed = 0xd0e2f0) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成严格满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xd0e2f0);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (x + 256 * y)];
  }
  cachedNoiseBytes = bytes;
  return cachedNoiseBytes;
}

/**
 * 判断当前 07/09 目标是否为曼恩极寒冰峰星的卫星 Glacies-M（mann-i）。
 */
export function isMannIOrbit(target, state) {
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
uniform sampler2D uNoiseTex;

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

float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += (n3(p) - 0.5) * a;
    p = p * 2.06 + vec3(11.3, 4.9, 8.7);
    a *= 0.51;
  }
  return s;
}

// 评估单组平行潮汐虎斑条纹裂谷（返回 vec2(沟槽深度遮罩, 双侧隆起冰脊)）
vec2 evalTigerStripe(vec3 p, vec3 axis, float offset, float spacing, float warp) {
  float coord = dot(p, axis) + offset + warp;
  // 在限定带内生成 4 条平行弧形条纹
  float bandEnv = exp(-sq(coord / (spacing * 2.2)));
  float phase = abs(fract(coord / spacing + 0.5) - 0.5) * 2.0;
  float trough = exp(-sq(phase / 0.14)) * bandEnv;
  float ridge = exp(-sq((phase - 0.22) / 0.13)) * bandEnv;
  return vec2(trough, ridge);
}

// 宏观冰壳地貌 (height, albedo, tigerCyanGlow, frostRoughness)
// 遵循铁律 4：绝不把 freq > 50 的细微冰晶粒混入 height
vec4 sampleMacroTerrain(vec3 p) {
  float warp = fbm3(p * 3.8 + vec3(1.9, 3.3, 0.8)) * 0.11;
  float fineWarp = fbm3(p * 11.5 + vec3(4.2, 1.1, 6.5)) * 0.035;
  vec3 pw = p + vec3(warp, -warp * 0.7, fineWarp);

  float plain = fbm3(pw * 2.8 + vec3(0.4));
  float ridgeField = 1.0 - abs(fbm3(pw * 14.0) * 2.2);
  float h = plain * 0.14 + ridgeField * 0.032;
  float a = 0.76 + plain * 0.20 + ridgeField * 0.06;

  // 南半球潮汐虎斑活跃区主裂纹组 + 中纬交切张裂纹组
  vec2 s1 = evalTigerStripe(p, normalize(vec3(0.32, 0.89, 0.32)), 0.56, 0.115, warp * 0.65 + fineWarp);
  vec2 s2 = evalTigerStripe(p, normalize(vec3(-0.66, 0.44, 0.61)), -0.18, 0.14, -warp * 0.55 + fineWarp * 0.7);
  vec2 s3 = evalTigerStripe(p, normalize(vec3(0.71, -0.35, -0.61)), 0.22, 0.16, warp * 0.45);

  // 局部区域屏蔽，使南极虎斑集中、赤道北方保留广阔光滑重塑冰盖
  float southZone = smoothstep(0.15, -0.45, p.y);
  float midZone = smoothstep(0.45, -0.15, abs(p.y - 0.12));

  float trough = max(s1.x * (0.45 + 0.55 * southZone), max(s2.x * 0.75 * midZone, s3.x * 0.55));
  float shoulder = max(s1.y * (0.45 + 0.55 * southZone), max(s2.y * 0.70 * midZone, s3.y * 0.50));

  h += 0.055 * shoulder - 0.135 * trough;

  // 北半球零星年轻浅冰撞击坑（被潮汐重构抹除大半）
  float northMask = smoothstep(-0.1, 0.45, p.y);
  for (int i = 0; i < 2; i++) {
    float sc = i == 0 ? 7.2 : 16.5;
    float wt = i == 0 ? 0.095 : 0.042;
    vec3 gp = p * sc;
    vec3 cell = floor(gp);
    vec3 cf = fract(gp);
    float rv = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    if (rv > 0.58) {
      vec3 off = vec3(fract(rv * 13.3), fract(rv * 37.9), fract(rv * 79.1)) * 0.46 + 0.27;
      float u = length(cf - off) / (0.16 + 0.10 * fract(rv * 23.7));
      if (u < 1.32) {
        float bowl = sat((0.96 - u) * 3.2);
        float cRim = sat(1.0 - abs(1.0 - u) * 6.5);
        h += northMask * wt * (-0.52 * bowl + 0.36 * cRim);
        a -= northMask * 0.08 * bowl;
      }
    }
  }

  float cyanGlow = sat(trough * 1.35 + shoulder * 0.25);
  a = sat(a - 0.38 * trough + 0.12 * shoulder);
  return vec4(h, a, cyanGlow, sat(ridgeField * 0.6 + shoulder));
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 macro = sampleMacroTerrain(p);
  float hC = macro.x;
  float A = macro.y;
  float tigerCyan = macro.z;
  float frostRough = macro.w;

  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0038;
  float h1 = sampleMacroTerrain(normalize(p + t1 * eps)).x;
  float h2 = sampleMacroTerrain(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.35) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.36);

  // 高频霜晶微粒仅作用于反照率
  float crystal = n3(p * 74.0) - 0.5;
  A = sat(A + 0.045 * crystal);

  // 对应 mann-i/index.js #f0fffc / #72b2c8 / #6fe5d4 苍白水冰与青碧深槽配色
  vec3 paleIce = srgbToLin(vec3(0.91, 0.97, 0.98));
  vec3 slateIce = srgbToLin(vec3(0.45, 0.68, 0.78));
  vec3 cyanRift = srgbToLin(vec3(0.14, 0.58, 0.66));

  vec3 iceCol = mix(slateIce, paleIce, smoothstep(0.32, 0.92, A));
  iceCol = mix(iceCol, cyanRift, tigerCyan * 0.78);

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float incidence = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.10, 0.08, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.2);

  vec3 starLight = srgbToLin(vec3(1.04, 0.96, 0.88));
  vec3 mannBounce = srgbToLin(vec3(0.32, 0.60, 0.76)) * (0.085 * sat(mu + 0.42) + 0.038);
  vec3 day = starLight * 0.94 * spow(incidence, 0.66);

  float ao = clamp(1.0 + min(0.0, (2.0 * hC - h1 - h2) * 0.62), 0.60, 1.0);
  vec3 col = iceCol * (day + mannBounce) * ao;

  // 潮汐虎斑青碧微散射光（暗面亦保持微弱深海冰缝轮廓可见度）
  col += srgbToLin(vec3(0.06, 0.34, 0.40)) * tigerCyan * (0.28 + 0.72 * sat(mu + 0.35)) * ao;
  float iceGlint = spow(sat(dot(nDetail, normalize(sun + toEye))), 34.0);
  col += iceGlint * starLight * (0.12 + 0.14 * frostRough) * smoothstep(-0.08, 0.10, mu);
  col += fresnel * srgbToLin(vec3(0.28, 0.66, 0.78)) * (0.08 + 0.42 * sat(mu + 0.45));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Glacies-M (mann-i) 原生 07/09 真身球体 */
export function createMannIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createMannIOrbitGlobe: invalid radius ${radius}`);
  }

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
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'mann-i-native-globe';
  mesh.userData = {
    mannINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    noiseTex.dispose();
  });

  return mesh;
}
