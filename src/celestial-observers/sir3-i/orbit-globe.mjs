/**
 * Canis I（sir3-i · 断环盆地冰月）原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
 * - 异步热升级：无损移植同目录原装 `render.js` 的 2048×1024 `sculpt(2048, 1024)` 精雕地形/斜率/反照率图
 *   （含 Broken Crown 主断环盆地、5 座大盆地、12,800+ 撞击坑、放射性喷射碎屑流与 6 道弯曲半地堑裂隙）
 *   + 逐行移植原装 `moonFragment` 的 9 步曲率光线步进自阴影、微屑石纹法线与暖白/蓝辉光响应！
 */

const SYSTEM_ID = 'sirius';
const PARENT_ID = 'sirius-3';
const BODY_ID = 'sir3-i';
const ROUTE_ID = 'atlas-orbit:sir3-i';
const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const TAU = Math.PI * 2;

let cachedLandTex = null;
let landReady = false;
let landScheduled = false;
const pendingMaterials = new Set();

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function smoothRange(lo, hi, n) {
  const v = clamp((n - lo) / (hi - lo));
  return v * v * (3 - 2 * v);
}

// 100% 无损移植自 sir3-i/render.js L32-157 的 2K 精雕地形烘焙引擎（纯 CPU、无 DOM）
function sculptCanisI(w = ATLAS_WIDTH, h = ATLAS_HEIGHT) {
  let seed = 166579;
  const random = () => (((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296);
  const rand = Float32Array.from({ length: 65536 }, () => random() - 0.5);
  function noise(x, y) {
    const u = Math.floor(x);
    const v = Math.floor(y);
    let a = x - u;
    let b = y - v;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    const i = (v & 255) * 256;
    const j = ((v + 1) & 255) * 256;
    const p = u & 255;
    const q = (u + 1) & 255;
    return (1 - b) * ((1 - a) * rand[i + p] + a * rand[i + q])
      + b * ((1 - a) * rand[j + p] + a * rand[j + q]);
  }
  const z = new Float32Array(w * h);
  const gray = new Float32Array(w * h);
  const perRad = w / TAU;
  for (let y = 0; y < h; y++) {
    const polar = smoothRange(0, 80, Math.min(y, h - 1 - y));
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const wx = noise(x / 128, y / 128);
      const wy = noise(x / 64 + 47, y / 64);
      const u = x + 22 * wy;
      const v = y + 26 * wx;
      const n = noise(u / 32, v / 32);
      const m = noise(u / 16, v / 16);
      const g = noise((x + 11 * n) / 8, (y + 8 * m) / 8);
      const d = noise(x / 4, y / 4);
      const t = noise(x / 2, y / 2);
      z[i] = polar * (wx * 7 + wy * 4 + n * 2.6 + m * 1.4 + g * 0.73 + d * 0.38 + t * 0.165 + (random() - 0.5) * 0.096);
      gray[i] = 0.63 + polar * (wx * 0.21 + wy * 0.17 + n * 0.11 + m * 0.07 + g * 0.09 + d * 0.06 + t * 0.04 + (random() - 0.5) * 0.085);
    }
  }
  function crater(lon, lat, r, strength, main = false) {
    const cx = (0.5 + lon / TAU) * w;
    const cy = (0.5 + lat / Math.PI) * h;
    const stretch = Math.max(0.32, Math.cos(lat));
    const scale = r < 8 ? 1.36 : 1.61;
    const bound = scale * r;
    const base = random() * 31;
    const deep = strength * Math.min(0.237 * r, 19);
    const minY = Math.max(0, Math.floor(cy - bound));
    const maxY = Math.min(h - 1, Math.ceil(cy + bound));
    const minX = Math.floor(cx - bound / stretch);
    const maxX = Math.ceil(cx + bound / stretch);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const u = (x - cx) * stretch / r;
        const v = (y - cy) / r;
        let q = Math.sqrt(u * u + v * v);
        if (q > scale) continue;
        const i = y * w + ((x + w) % w);
        const fray = noise(x * 0.19 + base, y * 0.19);
        const rock = noise(x * 0.53, y * 0.53 + base);
        const age = main ? 0 : smoothRange(0.04, 0.94, noise(0.018 * x, 0.018 * y) + 0.52);
        const warp = noise((x * 4) / r + base, (y * 4) / r) * (0.095 + 0.095 * age) + fray * 0.041 + rock * 0.013;
        q += warp;
        const rim = smoothRange(0.7, 0.961, q) * (1 - smoothRange(0.97, 1.29, q));
        const bowl = 1 - smoothRange(0.58, 0.955, q);
        const field = 1 - smoothRange(0.55, 1.5, q);
        const rough = clamp(0.55 + fray * 0.8 + rock * 0.35);
        let elevation = 0.385 * rim - 0.618 * bowl;
        let fresh = 0.14 * rim - 0.124 * bowl + 0.09 * fray + 0.06 * rock;
        if (main) {
          const angle = Math.atan2(v, u);
          const edge = 1 - smoothRange(0.09, 0.33, Math.abs(angle + 0.50 + 0.085 * Math.cos(22 * q)));
          const flutes = noise(base + (14 * u) / (q + 0.01), (21 * v) / (q + 0.01));
          const fractured = clamp((0.72 + 1.3 * flutes) + 0.29 * Math.sin(7 * angle));
          const crown = smoothRange(0.145, 0.296, q) * (1 - smoothRange(0.31, 0.421, q)) * fractured;
          const terrace = smoothRange(0.46, 0.62, q) * (1 - smoothRange(0.62, 0.711, q));
          const shelf = smoothRange(0.656, 0.72, q) * (1 - smoothRange(0.75, 0.82, q));
          const spray = (1 - smoothRange(1, 1.6, q)) * smoothRange(0.85, 1, q) * Math.max(0, noise((27 * u) / (q + 0.02), (27 * v) / (q + 0.02)));
          elevation += 0.48 * crown + 0.205 * terrace + 0.15 * shelf + 0.19 * rim * flutes + 0.11 * rough * (rim + crown) - 0.53 * edge * rim;
          fresh += 0.15 * crown + 0.11 * terrace + 0.44 * spray - 0.25 * edge * rim;
        } else if (r > 14) {
          elevation += 0.39 * (1 - smoothRange(0.02, 0.26, q)) * rough;
        }
        const weather = 1 - age * 0.78;
        z[i] = z[i] * (1 - 0.48 * bowl * weather) + deep * elevation * (0.84 + 0.31 * rough) * weather;
        gray[i] += strength * field * fresh * weather;
      }
    }
  }
  crater(0.26, 0.19, perRad * 0.345, 1.15, true);
  crater(0.72, 0.54, perRad * 0.13, 0.93);
  crater(-0.205, -0.21, perRad * 0.15, 0.99);
  crater(0.58, 0.025, perRad * 0.082, 1);
  crater(-0.92, 0.82, perRad * 0.19, 1.11);
  const ratio = w / 2304;
  const grades = [
    [47 * ratio, 77 * ratio, 24],
    [21 * ratio, 47 * ratio, 98],
    [9 * ratio, 21 * ratio, 350],
    [4 * ratio, 9 * ratio, 1960],
    [1.52 * ratio, 4 * ratio, 10400],
  ];
  for (const [low, high, count] of grades) {
    for (let i = 0; i < count; i++) {
      const lon = (random() - 0.5) * TAU;
      const lat = Math.asin(random() * 2 - 1);
      if (Math.abs(lat) > 1.33) continue;
      const inCrown = Math.hypot(lon - 0.26, lat - 0.19) < 0.46;
      if ((inCrown && high > 21 * ratio) || (inCrown && random() < 0.64)) continue;
      crater(lon, lat, low + random() * (high - low), 0.56 + 0.57 * random());
    }
  }
  for (let y = Math.floor(0.39 * h); y < h * 0.79; y++) {
    for (let x = Math.floor(0.391 * w); x < w * 0.7; x++) {
      const u = (x / perRad - Math.PI - 0.26) * 0.982;
      const v = y / perRad - Math.PI / 2 - 0.19;
      const r = Math.hypot(u, v);
      const a = Math.atan2(v, u);
      if (r > 0.76 || r < 0.006) continue;
      const i = y * w + x;
      const ridge = noise(x / 14, y / 14) * 0.27 + noise(x / 5, y / 5) * 0.11;
      const rays = noise((54 * u) / r + ridge * 2.4, (54 * v) / r + ridge * 3.1);
      const dust = smoothRange(0.3, 0.37, r) * (1 - smoothRange(0.363, 0.697, r));
      const sweep = smoothRange(0.249, 0.49, rays + 0.085 * noise((15 * u) / r, (15 * v) / r));
      const rail = 0.26 * (1 - Math.cos(2 * a));
      const broken = (1 - smoothRange(0.017, 0.092, Math.abs(a + 0.53 + ridge * 0.25)))
        * smoothRange(0.166, 0.318, r) * (1 - smoothRange(0.357, 0.56, r));
      const flow = smoothRange(0.072, 0.12, r) * (1 - smoothRange(0.233, 0.315, r));
      z[i] += dust * 0.62 * sweep - 4.4 * broken + flow * (2.75 * ridge + 0.92 * noise(x / 34, y / 34) - rail);
      gray[i] += dust * 0.165 * sweep - 0.071 * broken + 0.038 * flow * noise(x / 27, y / 27);
    }
  }
  for (let y = Math.floor(h * 0.55); y < h * 0.92; y++) {
    for (let x = w >> 2; x < w * 0.59; x++) {
      const u = x / perRad - Math.PI;
      const v = y / perRad - Math.PI / 2;
      const base = v - 0.84 - 0.41 * (u + 0.55) - 0.066 * Math.sin(u * 8) - 0.02 * Math.sin(u * 25);
      const d = base + 0.016 * noise(x * 0.05, y * 0.05) + 0.006 * noise(x * 0.24, y * 0.24);
      const k = (1 - smoothRange(0.51, 1.01, Math.abs(u + 0.61))) * smoothRange(0.22, 0.51, v);
      const i = y * w + x;
      for (const offset of [-0.116, -0.063, -0.034, 0.043, 0.051, 0.143]) {
        const dist = (d - offset * (1 + 0.17 * Math.cos(15 * u + offset * 3))) * perRad;
        const trench = 1 - smoothRange(0.2, 3.6, Math.abs(dist));
        const ridge = 1 - smoothRange(1, 5.6, Math.abs(dist + 4));
        z[i] += k * (1.63 * ridge - 2.97 * trench);
        gray[i] += k * (0.09 * ridge - 0.21 * trench);
      }
    }
  }
  const texels = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const factor = 1 / Math.max(0.3, Math.cos((y / h - 0.5) * Math.PI));
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = 4 * i;
      const dx = (z[y * w + ((x + 1) % w)] - z[y * w + ((x - 1 + w) % w)]) * 0.5 * factor;
      const dy = (z[Math.min(w * h - 1, i + w)] - z[Math.max(0, i - w)]) * 0.5;
      const seam = smoothRange(0, 15, Math.min(x, w - 1 - x));
      texels[p] = Math.round(255 * clamp(0.5 + (z[i] / 48) * seam));
      texels[p + 1] = Math.round(255 * clamp(0.5 + dx * 0.42 * seam));
      texels[p + 2] = Math.round(255 * clamp(0.5 + dy * 0.42 * seam));
      texels[p + 3] = Math.round(255 * clamp(0.63 + (gray[i] - 0.63) * seam, 0.18, 0.97));
    }
  }
  return texels;
}

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 128, 128, 160]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function scheduleLandUpgrade(THREE, material) {
  if (landReady && cachedLandTex) {
    material.uniforms.uLandTex.value = cachedLandTex;
    material.uniforms.uHasLand.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (landScheduled) return;
  landScheduled = true;

  const run = () => {
    try {
      const pixels = sculptCanisI(ATLAS_WIDTH, ATLAS_HEIGHT);
      const tex = new THREE.DataTexture(pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedLandTex = tex;
      landReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uLandTex) {
          mat.uniforms.uLandTex.value = tex;
          mat.uniforms.uHasLand.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      landScheduled = false;
    }
  };

  if (typeof window !== 'undefined') {
    setTimeout(run, 20);
  }
}

/**
 * 判断当前目标是否为 Sirius III 的卫星 Canis I（sir3-i）。
 */
export function isCanisIOrbit(target, state) {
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
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjDir = normalize(position);
  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = normalize(vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ)));
  vec3 lightWorld = length(uLight) > 1e-6 ? normalize(uLight) : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightWorld, axisX), dot(lightWorld, axisY), dot(lightWorld, axisZ)));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uLandTex;
uniform float uHasLand;

varying vec3 vObjDir;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const float BODY_RAD = 2048.0 / TAU;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

vec2 uvOf(vec3 n) {
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  return vec2(0.5 + lon / TAU, 0.5 + asin(clamp(n.y, -1.0, 1.0)) / PI);
}

// 逐行移植 sir3-i/render.js L343-359 曲率修正光线步进自阴影
float illuminated(vec2 uv, float height, float ndl, vec2 stepSlope) {
  if (ndl < -0.23) return 0.0;
  if (ndl > 0.72) return 1.0;
  float visibility = 1.0;
  float dist = 1.8;
  for (int k = 0; k < 9; k++) {
    vec2 q = uv + stepSlope * (dist / vec2(2048.0, 1024.0));
    float height2 = (texture2D(uLandTex, q).r - 0.5) * 48.0;
    float gap = height + dist * ndl + 0.5 * dist * dist / BODY_RAD - height2;
    visibility = min(visibility, smoothstep(-0.24 - dist * 0.027, 0.08 + dist * 0.022, gap));
    dist *= 1.64;
  }
  return visibility;
}

void main() {
  vec3 N = normalize(vObjDir);
  vec3 toEye = normalize(vLocalToEye);
  vec3 sun = normalize(vLocalSun);

  if (uHasLand < 0.5) {
    float ndl = max(0.0, dot(N, sun));
    vec3 baseCol = srgbToLin(vec3(0.68, 0.72, 0.76));
    vec3 col = baseCol * (spow(ndl, 0.68) * 1.05 + vec3(0.04, 0.08, 0.14));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 100% 逐行移植原装 sir3-i/render.js moonFragment 高精浮雕法线 + 碎屑纹理 + 光学响应
  vec2 uv = uvOf(N);
  vec4 tex = texture2D(uLandTex, uv);
  vec3 east = normalize(vec3(N.z, 0.0, -N.x) + vec3(1e-7, 0.0, 0.0));
  vec3 north = cross(N, east);

  vec2 slopes = (tex.gb - 0.5) / 0.42;
  vec2 cell = uv * vec2(2048.0, 1024.0);
  float detail = noise2(cell * 2.1);
  float chips = abs(noise2(cell * 0.996 + noise2(cell * 0.423) * 1.57) - 0.5);
  float dust = noise2(cell * 0.27);
  float smallScale = 1.0 - smoothstep(0.46, 2.2, length(fwidth(cell)));

  slopes += smallScale * (0.075 + 0.18 * chips + 0.12 * length(slopes)) * (vec2(detail, noise2(cell * 1.8 + 9.0)) - 0.5);
  vec3 normal = normalize(N - east * slopes.x - north * slopes.y);

  float h = (tex.r - 0.5) * 48.0;
  float ndl = dot(N, sun);
  vec2 march = vec2(dot(east, sun) / max(0.24, length(N.xz)), dot(north, sun));
  float shadow = illuminated(uv, h, ndl, march);

  float rawDiffuse = max(0.0, dot(normal, sun));
  float diffuse = mix(max(0.0, ndl), rawDiffuse, 0.78);
  float direct = shadow * spow(diffuse, 0.66);

  float ambient = 0.046 + 0.203 * max(0.0, normal.y + 0.21) + 0.103 * max(0.0, normal.x);
  float occlusion = 0.54 + 0.46 * smoothstep(-8.0, 3.0, h);
  float reflection = spow(max(0.0, dot(normal, normalize(vec3(-0.67, 0.57, 0.52)))), 1.6);

  float albedo = tex.a + 0.071 * (dust - 0.5) + (0.096 * (detail - 0.5) + 0.113 * (chips - 0.16)) * smallScale;
  vec3 mineral = mix(vec3(0.47, 0.534, 0.611), vec3(0.976, 0.931, 0.856), smoothstep(0.31, 0.78, albedo));
  float contrast = smoothstep(0.3, 0.9, albedo);

  vec3 blue = vec3(0.29, 0.60, 0.917);
  vec3 indirect = blue * (ambient + reflection * 0.14) * occlusion;
  vec3 keyCol = mix(vec3(1.07, 0.755, 0.49), vec3(1.0, 0.983, 0.93), smoothstep(-0.07, 0.46, ndl));
  vec3 color = mineral * albedo * (keyCol * direct * 1.59 + indirect) + vec3(0.002, 0.006, 0.013);

  float glaze = spow(max(0.0, dot(normal, normalize(sun + toEye))), 35.0);
  color += keyCol * shadow * (0.091 + 0.18 * contrast) * glaze;

  // 平滑肩调保留阳面高地细腻岩屑质感
  const float knee = 0.58;
  color = min(vec3(knee), color) + 0.42 * (1.0 - exp(-max(vec3(0.0), color - knee) / 0.42));

  vec3 finalCol = srgbToLin(max(vec3(0.0), color)) * 1.12;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * 构造 Canis I 原生 07+09 真身球体。
 */
export function createCanisIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Canis I globe requires THREE and a positive finite radius');
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uLandTex: { value: landReady && cachedLandTex ? cachedLandTex : fallbackTex },
      uHasLand: { value: landReady && cachedLandTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    extensions: { derivatives: true },
  });

  scheduleLandUpgrade(THREE, material);

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sir3-i-native-globe';
  mesh.userData = {
    canisINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  return mesh;
}
