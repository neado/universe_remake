/**
 * Keel Ice（care-i · Carina e 霜原冰脊暗纹卫星）原生 07+09 真身球体模块
 *
 * 严格依据 `src/celestial-observers/care-i/model.js` 与 `index.js` 三态冰壳地貌构造：
 * - A 霜原（纯洁亮白-淡青水冰基底）、B 冰脊（宽阔浅青晶冰隆起带）、C 暗纹（交错双弧红褐/深青混杂线带与细微碎裂纹）
 * - 将 2D 半球端元模型自然延拓到完整 3D 球面，融合浅冰蓝晶散射与温和微法线立体浮雕
 */

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-e';
const BODY_ID = 'care-i';
const ROUTE_ID = 'atlas-orbit:care-i';
const NOISE_SIZE = 256;

function createRng(seed = 0x43415245) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
/** 生成满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x43415245);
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
 * 判断当前 07/09 目标是否为 Carina e 的卫星 Keel Ice（care-i）。
 */
export function isKeelIceOrbit(target, state) {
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

// 评估 Keel Ice 3D 球面端元地质场 (height, tex, darkLinea, ridgeCrest)
// 严格对齐 care-i/model.js geology(x,y) 的主暗带、副暗带、宽冰脊与静脉裂纹
vec4 sampleKeelGeology(vec3 p) {
  float broad = n3(p * 3.0 + vec3(7.0, 9.0, 4.0));
  float fine = n3(p * 24.0 + vec3(10.0, 4.0, 1.5));

  // 主暗纹线带 z（延续至背面全局环绕，对应 model.js L22）
  float z1 = p.y - 0.14 + 0.34 * p.x + 0.073 * sin(11.0 * p.x) + 0.065 * sin(4.0 * p.z) + 0.08 * (broad - 0.5);
  // 交叉次暗带 z2 与纵横网纹（欧罗巴式多向冰壳暗纹）
  float z2 = dot(p, normalize(vec3(-0.42, 0.78, 0.46))) + 0.09 * sin(7.5 * p.z) + 0.07 * (broad - 0.5);
  float z3 = dot(p, normalize(vec3(0.55, 0.25, -0.79))) - 0.18 + 0.06 * sin(9.0 * p.x) + 0.05 * (broad - 0.5);

  float dark1 = 0.73 * exp(-sq(z1 / 0.054)) + 0.28 * exp(-sq((z1 - 0.14) / 0.038));
  float dark2 = 0.48 * exp(-sq(z2 / 0.044)) + 0.22 * exp(-sq((z3 + 0.06) / 0.036));
  float dark = sat(max(dark1, dark2));

  // 隆起晶冰脊带 crest（对应 model.js L23-25）
  float w1 = p.x - 0.24 - 0.36 * p.y + 0.10 * sin(7.0 * p.y + 1.0) + 0.06 * (broad - 0.5);
  float w2 = dot(p, normalize(vec3(0.32, -0.62, 0.71))) + 0.08 * cos(6.0 * p.y);
  float crest = sat(0.46 * exp(-sq(w1 / 0.22)) + 0.28 * exp(-sq(w2 / 0.18)));

  float vein = 0.042 * spow(max(0.0, sin(24.0 * z1 + 5.0 * broad)), 9.0)
    + 0.028 * spow(max(0.0, sin(19.0 * z2 + 4.0 * broad)), 9.0);
  float tex = sat(0.63 * broad + 0.37 * fine + vein * 1.4);

  // 极少数年轻浅撞击坑点缀冰原
  float craters = 0.0;
  vec3 gp = p * 9.0;
  vec3 cell = floor(gp);
  vec3 cf = fract(gp);
  float rv = fract(sin(dot(cell, vec3(71.3, 193.7, 307.1))) * 43758.5453);
  if (rv > 0.68) {
    vec3 cOff = vec3(fract(rv * 17.3), fract(rv * 41.7), fract(rv * 89.1)) * 0.44 + 0.28;
    float d = length(cf - cOff) / (0.12 + 0.09 * fract(rv * 23.1));
    if (d < 1.35) {
      float rim = exp(-sq((d - 1.0) / 0.14));
      float fl = sat((0.94 - d) * 2.5);
      craters += 0.055 * rim - 0.075 * fl;
    }
  }

  float h = 0.048 * crest - 0.026 * dark + 0.022 * (broad - 0.5) + 0.008 * (fine - 0.5) + craters;
  return vec4(h, tex, dark, crest);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  vec4 geo = sampleKeelGeology(p);
  float hC = geo.x;
  float tex = geo.y;
  float dark = geo.z;
  float crest = geo.w;

  // 柔和限幅切线梯度的冰脊微法线
  vec3 upRef = abs(p.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float eps = 0.0045;
  float h1 = sampleKeelGeology(normalize(p + t1 * eps)).x;
  float h2 = sampleKeelGeology(normalize(p + t2 * eps)).x;
  vec3 rawGrad = (t1 * (h1 - hC) + t2 * (h2 - hC)) / eps;
  float gLen = length(rawGrad);
  vec3 clampedGrad = gLen > 1e-6 ? rawGrad * min(gLen, 1.25) / gLen : vec3(0.0);
  vec3 nDetail = normalize(N - clampedGrad * 0.42);

  // 高频霜粒只调制反照率
  float frostMicro = (n3(p * 82.0) - 0.5) * 0.06;
  float g = sat((0.28 + 0.25) * (0.55 + 0.50 * tex) + crest);
  float c = sat(0.06 + dark * 0.72);

  // 对齐 care-i 三大端元光谱 + index.js 冷青水冰色阶美感
  vec3 frostPure = srgbToLin(vec3(0.95, 0.985, 0.89));       // 纯净微黄白水霜 (#f5fcd7 风格)
  vec3 frostAqua = srgbToLin(vec3(0.49, 0.84, 0.79));        // 粗晶蓝青水冰 (#85dac4 风格)
  vec3 ridgeCyan = srgbToLin(vec3(0.22, 0.62, 0.68));        // 隆起水冰脊 (#25939a 风格)
  vec3 lineaBrown = srgbToLin(vec3(0.21, 0.16, 0.145));      // 暗色红褐硅酸杂纹
  vec3 deepOcean = srgbToLin(vec3(0.086, 0.28, 0.38));       // 深青暗裂底 (#164c67 风格)

  vec3 iceCol = mix(frostPure, frostAqua, smoothstep(0.32, 0.88, g));
  iceCol = mix(iceCol, ridgeCyan, sat(crest * 0.45));
  iceCol *= clamp(0.88 + 0.20 * (tex - 0.5) + frostMicro, 0.65, 1.15);

  vec3 darkImpurity = mix(deepOcean, lineaBrown, smoothstep(0.18, 0.68, dark));
  vec3 albedo = mix(iceCol, darkImpurity, sat(c * 0.88));

  float mu = dot(N, sun);
  float rawNdl = max(0.0, dot(nDetail, sun));
  float smoothNdl = max(0.0, mu);
  float lit = mix(smoothNdl, rawNdl, 0.72) * smoothstep(-0.10, 0.08, mu);

  float viewN = sat(dot(N, toEye));
  float spec = spow(sat(dot(nDetail, normalize(sun + toEye))), 28.0) * smoothstep(-0.05, 0.1, mu) * (1.0 - c * 0.65);
  float fresnel = spow(1.0 - viewN, 3.6);

  vec3 starTint = srgbToLin(vec3(0.96, 0.99, 1.04));
  vec3 nightIce = srgbToLin(vec3(0.032, 0.068, 0.115));

  vec3 col = albedo * (nightIce + starTint * (0.06 + 1.02 * spow(lit, 0.78)));
  col += srgbToLin(vec3(0.65, 0.92, 0.96)) * (0.12 * spec);
  col += srgbToLin(vec3(0.18, 0.52, 0.66)) * fresnel * (0.20 + 0.65 * smoothstep(-0.25, 0.45, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Keel Ice (care-i) 原生 07/09 真身球体 */
export function createKeelIceOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createKeelIceOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'care-i-native-globe';
  mesh.userData = {
    keelIceNativeOrbit: true,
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
