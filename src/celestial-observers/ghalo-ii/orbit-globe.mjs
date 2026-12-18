// Horizon II (ghalo-ii) 07 沙盘与 09 广域轨道原生真身球体模块（2K 旗舰精雕升舱版）
// 严格移植自 src/celestial-observers/ghalo-ii/shader.mjs 的冰壳岩石断层、六座撞击盆地、
// 0.044L 短距光线自阴影与 Gargantua 黑洞吸积盘暖橙缘光光学响应。
// 第 0 帧零延迟 256×256 兜底，随后浏览器端分片异步烘焙 2048×1024 原装精雕图。

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'ghalo-ii';
const PARENT_ID = 'gargantua-halo';
const ROUTE_ID = 'atlas-orbit:ghalo-ii';

const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const CHUNK_ROWS = 128;
const LATTICE_SIZE = 256;

let cachedLatticeBytes = null;
let cachedReliefTex = null;
let reliefReady = false;
let reliefScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0x4748414c) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成共享 256×256 连续晶格查找表（G 通道严格按 (37, 17) 对齐 R 通道，符合 3D 切片铁律） */
function getLatticeBytes() {
  if (cachedLatticeBytes) return cachedLatticeBytes;
  const rand = createRng(0x4748414c);
  const bytes = new Uint8Array(LATTICE_SIZE * LATTICE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let y = 0; y < LATTICE_SIZE; y++) {
    for (let x = 0; x < LATTICE_SIZE; x++) {
      const i = (y * LATTICE_SIZE + x) * 4;
      const sx = (x + 37) & 255;
      const sy = (y + 17) & 255;
      bytes[i + 1] = bytes[(sy * LATTICE_SIZE + sx) * 4];
    }
  }
  cachedLatticeBytes = bytes;
  return cachedLatticeBytes;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function soft(x) {
  return Math.exp(-x * x);
}

/** 与原装 shader.mjs L23-28 n3(vec3 p) 完全一致的 3D (37, 17) 连续晶格插值 */
function n3Cpu(bytes, px, py, pz) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const iz = Math.floor(pz);
  let fx = px - ix;
  let fy = py - iy;
  let fz = pz - iz;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  fz = fz * fz * (3 - 2 * fz);

  const bx = (ix + iz * 37) & 255;
  const by = (iy + iz * 17) & 255;
  const bx1 = (bx + 1) & 255;
  const by1 = (by + 1) & 255;

  const idx00 = (by * 256 + bx) << 2;
  const idx10 = (by * 256 + bx1) << 2;
  const idx01 = (by1 * 256 + bx) << 2;
  const idx11 = (by1 * 256 + bx1) << 2;

  const inv = 1 / 255;
  const r00 = bytes[idx00];
  const r10 = bytes[idx10];
  const r01 = bytes[idx01];
  const r11 = bytes[idx11];
  const r0 = r00 + (r10 - r00) * fx;
  const r1 = r01 + (r11 - r01) * fx;
  const chR = (r0 + (r1 - r0) * fy) * inv;

  const g00 = bytes[idx00 + 1];
  const g10 = bytes[idx10 + 1];
  const g01 = bytes[idx01 + 1];
  const g11 = bytes[idx11 + 1];
  const g0 = g00 + (g10 - g00) * fx;
  const g1 = g01 + (g11 - g01) * fx;
  const chG = (g0 + (g1 - g0) * fy) * inv;

  return chR + (chG - chR) * fz;
}

/** 严格移植 shader.mjs L37-39 stone(vec3 p) */
function stoneCpu(bytes, px, py, pz) {
  return (
    0.51 * n3Cpu(bytes, px, py, pz) +
    0.265 * n3Cpu(bytes, 2.04 * pz + 17, 2.04 * px + 17, 2.04 * py + 17) +
    0.135 * n3Cpu(bytes, 4.23 * py + 9, 4.23 * pz + 9, 4.23 * px + 9) +
    0.07 * n3Cpu(bytes, 8.37 * px + 13, 8.37 * py + 13, 8.37 * pz + 13)
  );
}

const IMPACTS = [
  [-0.41, 0.14, 0.82, 0.243],
  [0.27, -0.26, 0.78, 0.13],
  [-0.24, -0.24, 0.97, 0.069],
  [0.4, 0.57, 0.88, 0.116],
  [-0.87, 0.19, 0.5, 0.125],
  [0.91, -0.1, 0.035, 0.178],
].map(([cx, cy, cz, radius]) => {
  const len = Math.hypot(cx, cy, cz);
  return [cx / len, cy / len, cz / len, radius];
});

function evalImpact(px, py, pz, cx, cy, cz, radius, jitter) {
  const r = Math.hypot(px - cx, py - cy, pz - cz) / radius + jitter;
  const bowl = 1 - smoothstep(0.48, 0.97, r);
  const rim = soft((r - 0.97) * 10.7);
  const peak = soft(r * 5.4);
  const outer = soft((r - 1.13) * 3.7);
  return radius * (0.053 * rim - 0.089 * bowl + 0.062 * peak + 0.013 * outer);
}

/**
 * 分块烘焙 Horizon II 四通道 2048×1024 精雕图（严格对应 shader.mjs L214-238 terrain(p)）：
 * R = altitude [-0.045, +0.045] -> [0, 1]
 * G = gouge + 0.49 * streaks [0, 1]
 * B = ice sheen (0.4*spine + 0.4*rubble + 0.27*detail + 0.43*talus) [0, 1]
 * A = continent [0, 1]
 */
function bakeHorizonIIRows(bytes, pixels, width, height, yStart, yEnd) {
  const TAU = Math.PI * 2;
  for (let py = yStart; py < yEnd; py++) {
    const v = (py + 0.5) / height;
    const phi = (v - 0.5) * Math.PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const theta = u * TAU;
      const x = cosPhi * Math.cos(theta);
      const z = cosPhi * Math.sin(theta);

      const continent = stoneCpu(bytes, x * 3.16 + 7, y * 3.16 + 7, z * 3.16 + 7);
      const fold = stoneCpu(bytes, y * 9.7 + continent * 1.8, z * 9.7 + continent * 1.8, x * 9.7 + continent * 1.8);
      const detail = stoneCpu(
        bytes,
        z * 24.4 + fold,
        x * 24.4 + continent,
        y * 24.4 + fold,
      );
      const talus = n3Cpu(bytes, x * 108, y * 108, z * 108) - 0.5;
      const bend = fold + 0.31 * (detail - 0.5) + 0.082 * talus;

      const lat = y * 0.86 + x * 0.42;
      const fissure = Math.abs(lat + 0.28 * z - 0.31 + 0.24 * (bend - 0.48));
      const fork = Math.abs(0.63 * y - 0.67 * x - 0.16 + 0.23 * (continent - 0.5) + 0.084 * (bend - 0.47));
      const edge = Math.min(fissure * 0.86, fork);

      const gouge = soft(edge * 78) + 0.28 * soft(edge * 19);
      const spine = soft((edge - 0.022) * 93);
      const streaks = soft((Math.abs(Math.sin(19 * lat + 11 * continent + 2 * bend)) - 0.05) * 7) * smoothstep(0.25, 0.7, fold);
      const rubble = 1 - Math.abs(2 * detail - 1);
      const shear = soft((fold - 0.48) * 8);
      const scarp = 1 - Math.abs(2 * stoneCpu(bytes, x * 49 + fold * 3, y * 49 + fold * 3, z * 49 + fold * 3) - 1);

      const terrainH =
        (continent - 0.5) * 0.036 +
        (fold - 0.5) * 0.022 +
        (rubble - 0.5) * 0.0045 +
        0.0009 * talus +
        0.003 * (scarp - 0.5) * shear;
      const jitter = 0.13 * (detail - 0.5) + 0.031 * talus;

      let basins = 0;
      for (let i = 0; i < 6; i++) {
        const im = IMPACTS[i];
        basins += evalImpact(x, y, z, im[0], im[1], im[2], im[3], jitter);
      }

      const altitude = terrainH + basins - 0.007 * gouge + 0.003 * spine - 0.003 * streaks;
      const chG = clamp(gouge + 0.49 * streaks, 0, 1);
      const chB = clamp(0.4 * spine + rubble * 0.4 + detail * 0.27 + 0.43 * talus, 0, 1);

      const off = (py * width + px) * 4;
      pixels[off] = Math.round(clamp((altitude + 0.045) / 0.09, 0, 1) * 255);
      pixels[off + 1] = Math.round(chG * 255);
      pixels[off + 2] = Math.round(chB * 255);
      pixels[off + 3] = Math.round(clamp(continent, 0, 1) * 255);
    }
  }
}

/** 测试或外部按需小尺寸同步验证烘焙 */
export function bakeHorizonIIAtlasSync(width = 256, height = 128) {
  const lattice = getLatticeBytes();
  const pixels = new Uint8Array(width * height * 4);
  bakeHorizonIIRows(lattice, pixels, width, height, 0, height);
  return pixels;
}

function scheduleReliefUpgrade(THREE) {
  if (reliefReady || reliefScheduled) return;
  if (typeof window === 'undefined') return;
  reliefScheduled = true;

  let lattice = null;
  let pixels = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!lattice) {
      lattice = getLatticeBytes();
      pixels = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
    }
    const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
    bakeHorizonIIRows(lattice, pixels, ATLAS_WIDTH, ATLAS_HEIGHT, nextRow, yEnd);
    nextRow = yEnd;

    if (nextRow < ATLAS_HEIGHT) {
      setTimeout(stepBake, 0);
      return;
    }

    const tex = new THREE.DataTexture(pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;

    cachedReliefTex = tex;
    reliefReady = true;
    for (const mat of pendingMaterials) {
      if (!mat || !mat.uniforms) continue;
      mat.uniforms.uReliefTex.value = tex;
      mat.uniforms.uHasRelief.value = 1.0;
      mat.needsUpdate = true;
    }
    pendingMaterials.clear();
  };

  setTimeout(stepBake, 32);
}

/**
 * 判断当前 07 / 09 渲染目标是否为 Gargantua 星系 Horizon II (ghalo-ii)。
 */
export function isHorizonIIOrbit(target, state) {
  const sys = state?.systemSpec || target?.systemSpec || null;
  const systemId = state?.systemId ?? target?.systemId ?? sys?.id ?? null;
  if (systemId !== SYSTEM_ID) return false;
  if (!target || typeof target !== 'object') return false;

  const body = target.body && typeof target.body === 'object' ? target.body : target;
  const id = target.id ?? body.id;
  if (id !== BODY_ID) return false;

  const parentId = target.parentId ?? body.parentId ?? null;
  if (parentId != null && parentId !== PARENT_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar) return false;
  if (target.procedural || body.procedural || state?.procedural) return false;
  if (sys && (sys.procedural || sys.isCatalogPreset === false)) return false;

  return [target.route, body.route, target.observerRoute, body.observerRoute].every(
    (r) => r == null || r === ROUTE_ID,
  );
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));
  vec3 lightWorld = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.78, 0.53, 0.04));
  vLocalSun = normalize(vec3(dot(lightWorld, axisX), dot(lightWorld, axisY), dot(lightWorld, axisZ)));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uLattice;
uniform sampler2D uReliefTex;
uniform float uHasRelief;

varying vec3 vObjPos;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sq(float x) { return x * x; }
float sat(float x) { return clamp(x, 0.0, 1.0); }

// 严格 G=(37,17) 3D 连续噪声（第 0 帧兜底专用）
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + i.z * vec2(37.0, 17.0) + f.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uLattice, uv).rg;
  return mix(rg.r, rg.g, f.z);
}

// 球面向量到 2K 精雕等距圆柱 UV 映射
vec2 dirToEquirect(vec3 p) {
  float u = mod(atan(p.z, p.x), 6.28318530718) / 6.28318530718;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
  return vec2(u, v);
}

vec4 fetchRelief(vec3 p) {
  return texture2D(uReliefTex, dirToEquirect(normalize(p)));
}

float decodeAlt(vec4 texel) {
  return texel.r * 0.09 - 0.045;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 L = normalize(vLocalSun);
  vec3 viewDir = normalize(vLocalToEye);
  float ndotv = sat(dot(p, viewDir));
  float mu = dot(p, L);

  if (uHasRelief < 0.5) {
    float cont = n3(p * 3.16 + 7.0);
    float fold = n3(p.yzx * 9.7 + cont * 1.8);
    float lat = p.y * 0.86 + p.x * 0.42;
    float fissure = abs(lat + 0.28 * p.z - 0.31 + 0.24 * (fold - 0.48));
    float gouge = exp(-sq(fissure * 78.0)) + 0.28 * exp(-sq(fissure * 19.0));
    float key = max(0.0, mu) * smoothstep(-0.11, 0.16, mu);
    vec3 albedo = mix(vec3(0.05, 0.091, 0.135), vec3(0.57, 0.73, 0.79), smoothstep(0.29, 0.72, 0.62 * cont + 0.38 * fold));
    albedo *= 1.0 - 0.81 * clamp(gouge, 0.0, 1.0);
    float frost = pow(max(1.0 - ndotv, 1e-5), 3.0);
    vec3 keyColor = mix(vec3(1.79, 1.27, 0.74), vec3(1.73, 1.84, 2.02), sat(mu + 0.12));
    vec3 direct = keyColor * albedo * pow(max(key, 1e-5), 0.86) + vec3(1.0, 0.46, 0.15) * frost * key * 1.89;
    vec3 fill = vec3(0.022, 0.059, 0.126) * (0.15 + 0.77 * sat(mu));
    vec3 lin = direct + albedo * fill;
    gl_FragColor = vec4(max(lin, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec4 texel = fetchRelief(p);
  float vAlt = decodeAlt(texel);
  float vGouge = texel.g;
  float vSheen = texel.b;
  float vCont = texel.a;

  // 球面切平面微分法线重建（shader.mjs L242-248 + 极区防拉丝温和限幅）
  vec3 upAxis = abs(p.y) > 0.89 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t = normalize(cross(upAxis, p));
  vec3 b = cross(p, t);
  float polarMix = smoothstep(0.87, 0.99, abs(p.y));
  float stepSize = mix(0.0028, 0.0072, polarMix);

  float hT = decodeAlt(fetchRelief(p + t * stepSize)) - vAlt;
  float hB = decodeAlt(fetchRelief(p + b * stepSize)) - vAlt;
  vec3 slope = clamp((t * hT + b * hB) / stepSize, vec3(-1.35), vec3(1.35));
  float slopeGain = mix(0.93, 0.28, polarMix);
  vec3 N = normalize(p - slopeGain * slope);

  // 严格移植 shader.mjs L249-254：0.044*L 晨昏线短距光线自阴影
  float key = max(dot(N, L), 0.0) * smoothstep(-0.11, 0.16, mu);
  if (mu > -0.08 && mu < 0.45) {
    float hShade = decodeAlt(fetchRelief(p + 0.044 * L));
    key *= 0.12 + 0.88 * smoothstep(-0.005, 0.002, vAlt - hShade + 0.044 * mu + 0.001);
  }

  // 严格移植 shader.mjs L257-267：寒冰裂隙暗纹 + 28 次方冰晶闪光 + 黑洞暖橙缘光
  vec3 albedo = mix(
    vec3(0.05, 0.091, 0.135),
    vec3(0.57, 0.73, 0.79),
    smoothstep(0.29, 0.72, 0.62 * vCont + 0.38 * vSheen + vAlt * 4.0)
  );
  albedo *= 1.0 - 0.81 * vGouge;

  vec3 H = normalize(L + viewDir);
  float glint = pow(max(0.0, dot(N, H)), 28.0) * smoothstep(0.1, 0.72, vSheen);
  float frost = pow(max(1.0 - ndotv, 1e-5), 3.0);

  vec3 fillDir = normalize(vec3(0.38, -0.34, 0.62));
  vec3 fill = vec3(0.022, 0.059, 0.126) * (0.15 + 0.77 * sat(dot(N, fillDir)));
  vec3 bounce = vec3(0.103, 0.25, 0.52) * frost * sat(p.x - 0.44 * p.y + 0.25);

  vec3 keyColor = mix(vec3(1.79, 1.27, 0.74), vec3(1.73, 1.84, 2.02), sat(mu + 0.12));
  vec3 direct = keyColor * (albedo * pow(max(key, 1e-5), 0.86) + glint * key * 0.9);
  direct += vec3(1.0, 0.46, 0.15) * frost * key * 1.89;

  vec3 linCol = direct + albedo * (fill + bounce);
  gl_FragColor = vec4(max(linCol, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Horizon II (ghalo-ii) 原生 07/09 真身球体 */
export function createHorizonIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createHorizonIIOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const latticeTex = new THREE.DataTexture(
    getLatticeBytes().slice(),
    LATTICE_SIZE,
    LATTICE_SIZE,
    THREE.RGBAFormat,
  );
  latticeTex.wrapS = THREE.RepeatWrapping;
  latticeTex.wrapT = THREE.RepeatWrapping;
  latticeTex.minFilter = THREE.LinearFilter;
  latticeTex.magFilter = THREE.LinearFilter;
  latticeTex.generateMipmaps = false;
  latticeTex.needsUpdate = true;

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.78, 0.53, 0.04).normalize() },
      uLattice: { value: latticeTex },
      uReliefTex: { value: reliefReady ? cachedReliefTex : fallbackTex },
      uHasRelief: { value: reliefReady ? 1.0 : 0.0 },
    },
  });

  if (!reliefReady) {
    pendingMaterials.add(material);
    scheduleReliefUpgrade(THREE);
  }

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    latticeTex.dispose();
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ghalo-ii-native-globe';
  mesh.userData = {
    horizonIINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  return mesh;
}
