// Argos II (card-ii · Carina d 冷青冰裂板块卫星) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
// - 异步热升级：无损移植同目录原装 `render.js` 的 64³ 3D 体积噪声 (seed=0x42acd27) + 6 八度板块褶皱 +
//   倾斜双缝海蓝冰隙裂谷 (seam/rift) + 丝状脉 (filaments) + 3 级 3D 球面撞击坑群，异步分片烘焙 2048×1024 精雕贴图
//   + 中心差分精雕微法线、8 步光线步进自阴影与原装深海蓝/冷冰白高反差光学响应！

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-d';
const BODY_ID = 'card-ii';
const ROUTE_ID = 'atlas-orbit:card-ii';
const ATLAS_W = 2048;
const ATLAS_H = 1024;

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 128, 0, 0]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

// 与原装 card-ii/render.js L154-157 完全一致的 64³ 周期体积噪声烘焙器
function buildOriginalVolume() {
  let seed = 0x42acd27;
  const vol = new Float32Array(64 * 64 * 64);
  for (let i = 0; i < vol.length; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    vol[i] = (seed >>> 24) / 255;
  }
  return vol;
}

function makeVolumeSampler(vol) {
  return (x, y, z) => {
    const px = x - Math.floor(x / 64) * 64;
    const py = y - Math.floor(y / 64) * 64;
    const pz = z - Math.floor(z / 64) * 64;
    const x0 = Math.floor(px) & 63;
    const y0 = Math.floor(py) & 63;
    const z0 = Math.floor(pz) & 63;
    const x1 = (x0 + 1) & 63;
    const y1 = (y0 + 1) & 63;
    const z1 = (z0 + 1) & 63;
    const fx = px - Math.floor(px);
    const fy = py - Math.floor(py);
    const fz = pz - Math.floor(pz);
    const c000 = vol[(z0 << 12) | (y0 << 6) | x0];
    const c100 = vol[(z0 << 12) | (y0 << 6) | x1];
    const c010 = vol[(z0 << 12) | (y1 << 6) | x0];
    const c110 = vol[(z0 << 12) | (y1 << 6) | x1];
    const c001 = vol[(z1 << 12) | (y0 << 6) | x0];
    const c101 = vol[(z1 << 12) | (y0 << 6) | x1];
    const c011 = vol[(z1 << 12) | (y1 << 6) | x0];
    const c111 = vol[(z1 << 12) | (y1 << 6) | x1];
    const c00 = c000 + (c100 - c000) * fx;
    const c10 = c010 + (c110 - c010) * fx;
    const c01 = c001 + (c101 - c001) * fx;
    const c11 = c011 + (c111 - c011) * fx;
    const c0 = c00 + (c10 - c00) * fy;
    const c1 = c01 + (c11 - c01) * fy;
    return c0 + (c1 - c0) * fz;
  };
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstepJS = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bellJS = (x) => Math.exp(-x * x);

// 无损移植自 card-ii/render.js L69-103，生成 2048×1024 精雕 RGBA 贴图（分块异步，零卡顿）
function bakeArgosIIAtlasAsync(onReady) {
  const vol = buildOriginalVolume();
  const sampleVol = makeVolumeSampler(vol);
  const n3 = (x, y, z) => sampleVol(x, y, z);

  function impactJS(px, py, pz) {
    const cx = Math.floor(px);
    const cy = Math.floor(py);
    const cz = Math.floor(pz);
    const x = n3(cx + 0.5, cy + 0.5, cz + 0.5);
    const dx = px - cx - 0.5 + 0.13 * (x - 0.5);
    const dy = py - cy - 0.5 - 0.11 * (x - 0.5);
    const dz = pz - cz - 0.5 + 0.08 * (x - 0.5);
    const r = Math.hypot(dx, dy, dz) / (0.17 + 0.22 * x);
    const rim = bellJS((r - 0.83) / 0.093);
    return (0.29 * rim - 0.58 * (1 - smoothstepJS(0.2, 0.85, r)) + 0.14 * bellJS(r * 6))
      * smoothstepJS(0.16, 0.64, x);
  }

  const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
  const TAU = Math.PI * 2;
  const PI = Math.PI;
  const c0 = Math.cos(0.29);
  const s0 = Math.sin(0.29);
  let row = 0;

  function stepRows() {
    const endRow = Math.min(ATLAS_H, row + 64);
    for (let j = row; j < endRow; j += 1) {
      const lat = (j / (ATLAS_H - 1) - 0.5) * PI;
      const cl = Math.cos(lat);
      const ny = Math.sin(lat);
      const polarFade = Math.min(1, Math.min(j, ATLAS_H - 1 - j) / (0.06 * ATLAS_H));

      for (let i = 0; i < ATLAS_W; i += 1) {
        const lon = (i / ATLAS_W - 0.5) * TAU;
        const nx = Math.sin(lon) * cl;
        const nz = Math.cos(lon) * cl;

        // 对应 render.js L78-81: q.yz = turn(0.29)*q.yz + vec3(10.2, 34.8, 2.3)
        const qx = nx + 10.2;
        const qy = ny * c0 + nz * s0 + 34.8;
        const qz = -ny * s0 + nz * c0 + 2.3;

        const plates = n3(qx * 3.8, qy * 3.8, qz * 3.8);
        const fold = n3(qx * 9 + plates * 0.77, qy * 9 + plates * 0.77, qz * 9 + plates * 0.77);
        const ridges = n3(qx * 22 + fold * 1.11, qy * 22 + fold * 1.11, qz * 22 + fold * 1.11);
        const flake = n3(qx * 63 + ridges, qy * 63 + ridges, qz * 63 + ridges);
        const grain = n3(qx * 158 + flake * 0.44, qy * 158 + flake * 0.44, qz * 158 + flake * 0.44);
        const sand = n3(qx * 382, qy * 382, qz * 382);

        const base = 0.44 * plates + 0.31 * fold + 0.15 * ridges + 0.065 * flake + 0.025 * grain + 0.01 * sand;
        const rawSeam = 1.62 * qy + 0.52 * qx - 0.29 * qz + 0.17 * (fold - 0.5) + 0.054 * (ridges - 0.5) + 0.012 * (flake - 0.5);
        const seam = rawSeam - Math.floor(rawSeam) - 0.5;
        const rift = bellJS(seam / 0.011) + 0.55 * bellJS((seam + 0.044) / 0.007);
        const filaments = bellJS((0.54 - ridges + 0.113 * (flake - 0.5)) / 0.046);
        const slab = bellJS((0.46 - plates + 0.21 * (fold - 0.5)) / 0.039);
        const crater = impactJS(qx * 5.4, qy * 5.4, qz * 5.4)
          + 0.34 * impactJS(qx * 16.8, qy * 16.8, qz * 16.8)
          + 0.117 * impactJS(qx * 55, qy * 55, qz * 55);

        const h = ((base - 0.5) * 0.028 - 0.0017 * rift + 0.0012 * slab - 0.0006 * filaments + 0.011 * crater) * polarFade;
        const tint = clamp01((base - 0.25) * 1.69 + 0.27 * crater - 0.16 * filaments);
        const riftMix = clamp01(0.82 * rift + 0.28 * slab);
        const plateWarm = smoothstepJS(0.52, 0.83, plates) * smoothstepJS(0.28, 0.57, ridges);
        const seamEdge = bellJS((seam - 0.018) / 0.005);

        const idx = 4 * (j * ATLAS_W + i);
        pixels[idx] = Math.round(clamp01(0.5 + h * 26.0) * 255);
        pixels[idx + 1] = Math.round(tint * 255);
        pixels[idx + 2] = Math.round(clamp01(riftMix / 0.94) * 255);
        pixels[idx + 3] = Math.round(clamp01(plateWarm * 0.65 + seamEdge * 0.35 + (sand - 0.5) * 0.12) * 255);
      }
    }
    row = endRow;
    if (row < ATLAS_H) {
      setTimeout(stepRows, 0);
    } else {
      onReady(pixels);
    }
  }
  setTimeout(stepRows, 16);
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedAtlasTex) {
    material.uniforms.uAtlasTex.value = cachedAtlasTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled) return;
  atlasScheduled = true;

  if (typeof window !== 'undefined') {
    bakeArgosIIAtlasAsync((pixels) => {
      const tex = new THREE.DataTexture(pixels, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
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
        if (mat?.uniforms?.uAtlasTex) {
          mat.uniforms.uAtlasTex.value = tex;
          mat.uniforms.uHasAtlas.value = 1.0;
        }
      }
      pendingMaterials.clear();
    });
  }
}

/**
 * 判断当前 07/09 目标是否为 Carina d 的卫星 Argos II（card-ii）。
 */
export function isArgosIIOrbit(target, state) {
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
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;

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
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1137, 0.0973));
  q += dot(q, q.yzx + 17.73);
  return fract((q.x + q.y) * q.z);
}

vec2 equirectUV(vec3 n) {
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  return vec2(0.5 + lon / (2.0 * PI), 0.5 + asin(clamp(n.y, -1.0, 1.0)) / PI);
}

float atlasHeight(vec2 uv) {
  return (texture2D(uAtlasTex, uv).r - 0.5) / 26.0;
}

void main() {
  vec3 n = normalize(vObjDir);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasAtlas < 0.5) {
    float ndl = max(0.0, dot(n, sun));
    vec3 baseCol = srgbToLin(vec3(0.45, 0.56, 0.70));
    vec3 col = baseCol * (ndl * 0.92 + vec3(0.04, 0.07, 0.13));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 2048×1024 原装 64³ 体积精雕法线 + 8 步光线步进自阴影 + 原装深海蓝冰隙配色
  float cosLat = max(0.08, length(n.xz));
  vec2 uv = equirectUV(n);
  vec4 data = texture2D(uAtlasTex, uv);
  float h = (data.r - 0.5) / 26.0;

  vec3 e = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-6, 0.0, 0.0));
  vec3 north = cross(n, e);
  vec2 du = vec2(1.0 / (2048.0 * cosLat), 0.0);
  vec2 dv = vec2(0.0, 1.0 / 1024.0);
  float hE = atlasHeight(uv + du);
  float hW = atlasHeight(uv - du);
  float hN = atlasHeight(uv + dv);
  float hS = atlasHeight(uv - dv);

  vec3 norm = normalize(n - 3.6 * ((hE - hW) * 0.5 * 2048.0 * 0.045 * e + (hN - hS) * 0.5 * 1024.0 * 0.045 * north));

  // 8 步球面地形自阴影（增强双缝裂谷与撞击坑壁锐度）
  float mu = dot(n, sun);
  float cover = 1.0;
  vec2 stepDir = vec2(dot(sun, e) / (2048.0 * cosLat), dot(sun, north) / 1024.0);
  float rayDist = 1.2;
  for (int i = 0; i < 8; i++) {
    float obs = atlasHeight(uv + rayDist * stepDir) - h;
    float rise = rayDist * (mu * 0.018 + rayDist * 0.000018);
    cover = min(cover, smoothstep(-0.004, 0.0015, (rise - obs) / sqrt(rayDist)));
    rayDist *= 1.65;
  }

  float day = max(0.0, mu);
  float slope = max(0.0, dot(norm, sun)) * smoothstep(0.0, 0.08, day) * cover;

  // 严格对应 card-ii/render.js L100-109 的冷青冰壳、海蓝双缝与暖褐板块斑纹
  vec3 paint = mix(vec3(0.185, 0.255, 0.395), vec3(0.795, 0.88, 0.988), data.g);
  paint = mix(paint, vec3(0.093, 0.226, 0.36), clamp(data.b * 0.94, 0.0, 0.94));
  paint += vec3(0.21, 0.175, 0.139) * smoothstep(0.35, 0.85, data.a);
  float microSand = (hash2(floor(uv * vec2(2048.0, 1024.0))) - 0.5) * 0.042;
  paint += microSand;

  float viewZ = sat(dot(n, toEye));
  float edge = spow(1.0 - viewZ, 3.0);
  float glint = spow(max(0.0, dot(norm, normalize(sun + toEye))), 24.0) * 0.14 * cover;

  vec3 ambDir = normalize(vec3(0.57, 0.74, 0.42));
  vec3 ambient = vec3(0.024, 0.043, 0.091) + vec3(0.05, 0.071, 0.13) * max(0.0, dot(n, ambDir));
  vec3 direct = vec3(0.985, 0.992, 1.0) * paint * (0.37 * day * cover + 0.75 * slope);
  vec3 colSrgb = ambient * (0.39 + paint * 0.83) + (direct + glint * day)
    + edge * vec3(0.05, 0.091, 0.18) * (0.25 + day);

  vec3 finalCol = srgbToLin(max(vec3(0.0), colSrgb)) * 1.12;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Argos II (card-ii) 原生 07/09 真身球体 */
export function createArgosIIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createArgosIIOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uAtlasTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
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
  mesh.name = 'card-ii-native-globe';
  mesh.userData = {
    argosIINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  return mesh;
}
