/**
 * Vega-M2（vegac-ii · Vega c 深青暗冰脊卫星）原生 07+09「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
 * - 异步热升级：将原装 `vegac-ii/renderer.js` `ice()` 的 6 层 FBM 褶皱、锐利暗裂缝（crack）、
 *   冰脊晶格与细微陨坑无损移植为 2048×1024 等距柱状全向精雕 `DataTexture`（16-bit 高度 + 裂隙 + 反照率），
 *   片元端移植 8 步光线步进微自阴影、极区无缝融合与深海蓝黑到冷钢青晶格高光，与专属观测器 100% 同源！
 */

const SYSTEM_ID = 'vega';
const PARENT_ID = 'vega-c';
const BODY_ID = 'vegac-ii';
const ROUTE_ID = 'atlas-orbit:vegac-ii';
const ATLAS_W = 2048;
const ATLAS_H = 1024;

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 128, 30, 140]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

// 严格对应 vegac-ii/renderer.js PRNG 与周期性 256×256 6 层 FBM 算法（扩展至无接缝等距柱状投影）
function seeded(initial) {
  let a = initial;
  return () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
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

  const rand = seeded(0x98b2bc);
  const grid = Float32Array.from({ length: 256 * 256 }, () => rand() - 0.5);
  const noise2 = (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const a = (j & 255) << 8;
    const b = ((j + 1) & 255) << 8;
    const l = i & 255;
    const r = (i + 1) & 255;
    const fx = x - i;
    const fy = y - j;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    return ((1 - sx) * grid[a + l] + sx * grid[a + r]) * (1 - sy)
      + ((1 - sx) * grid[b + l] + sx * grid[b + r]) * sy;
  };
  const evalSlice = (u, v) => noise2(u, v)
    + 0.51 * noise2(2.03 * u - 17, v * 2.07)
    + 0.28 * noise2(u * 4.13, v * 4.22 - 82)
    + 0.17 * noise2(8.3 * u, 8.6 * v)
    + 0.09 * noise2(17 * u, 17 * v)
    + 0.041 * noise2(34 * u, 35 * v);
  const fbm3 = (px, py, pz, scale) => {
    const n1 = evalSlice(px * scale + 16.0, py * scale + pz * scale * 0.65);
    const n2 = evalSlice(pz * scale + 41.3, px * scale - py * scale * 0.72);
    return 0.55 * n1 + 0.45 * n2;
  };

  const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
  let row = 0;

  const step = () => {
    try {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      while (row < ATLAS_H) {
        const lat = (0.5 - (row + 0.5) / ATLAS_H) * Math.PI;
        const cosLat = Math.cos(lat);
        const sinLat = Math.sin(lat);
        for (let i = 0; i < ATLAS_W; i += 1) {
          const lon = ((i + 0.5) / ATLAS_W - 0.5) * Math.PI * 2;
          const px = cosLat * Math.sin(lon);
          const py = sinLat;
          const pz = cosLat * Math.cos(lon);

          const fold = fbm3(px, py, pz, 3.6);
          const fissure = Math.abs(fbm3(px + fold * 0.22, py - fold * 0.15, pz + fold * 0.18, 6.4));
          const crack = Math.exp(-Math.abs(fissure - 0.035) * 39.0);
          const micro = noise2((px + pz) * 72.0, (py + px) * 72.0);
          const signal = 0.55 * fold + 0.35 * fissure - 0.18 * crack + 0.055 * micro;

          const hNorm = Math.max(0, Math.min(1, (signal + 0.45) / 0.90));
          const hQ = Math.round(hNorm * 65535);
          const idx = (row * ATLAS_W + i) * 4;
          pixels[idx] = (hQ >> 8) & 255;
          pixels[idx + 1] = hQ & 255;
          pixels[idx + 2] = Math.round(Math.max(0, Math.min(1, crack)) * 255);
          pixels[idx + 3] = Math.round(Math.max(0, Math.min(1, 0.52 + 0.42 * fold + 0.18 * micro)) * 255);
        }
        row += 1;
        if (row % 8 === 0) {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          if (now - t0 > 12) {
            setTimeout(step, 0);
            return;
          }
        }
      }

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
    } catch {
      atlasScheduled = false;
    }
  };

  if (typeof window !== 'undefined') {
    setTimeout(step, 16);
  }
}

/**
 * 判断当前 07/09 目标是否为 Vega c 的卫星 Vega-M2（vegac-ii）。
 */
export function isVegaM2Orbit(target, state) {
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
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float shelfHeight(vec2 uv) {
  vec2 rg = texture2D(uAtlasTex, uv).rg;
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.90 - 0.45;
}

float rnd(vec2 p) {
  vec3 h = fract(p.xyx * vec3(0.1031, 0.11369, 0.13787));
  h += dot(h, h.yzx + 19.19);
  return fract((h.x + h.y) * h.z);
}

void main() {
  vec3 n = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasAtlas < 0.5) {
    float ndl = max(0.0, dot(N, sun));
    vec3 baseCol = srgbToLin(vec3(0.32, 0.46, 0.54));
    vec3 col = baseCol * (spow(ndl, 0.72) * 0.95 + vec3(0.05, 0.09, 0.15));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float cosLat = max(0.025, length(n.xz));
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 - asin(clamp(n.y, -1.0, 1.0)) * 2.0 / TAU);
  vec3 east = normalize(vec3(n.z + 1e-7, 0.0, -n.x));
  vec3 north = cross(n, east);

  vec2 d = vec2(1.0 / 2048.0, 1.0 / 1024.0);
  vec4 texVal = texture2D(uAtlasTex, uv);
  float hC = (texVal.r * 255.0 * 256.0 + texVal.g * 255.0) / 65535.0 * 0.90 - 0.45;
  float hW = shelfHeight(uv - vec2(d.x, 0.0));
  float hE = shelfHeight(uv + vec2(d.x, 0.0));
  float hS = shelfHeight(uv - vec2(0.0, d.y));
  float hN = shelfHeight(uv + vec2(0.0, d.y));

  float slope = 4.6;
  vec3 nDetail = normalize(N + east * ((hW - hE) * slope / max(0.32, cosLat)) + north * ((hN - hS) * slope));

  // 极区局部平面投影融合，彻底消除极区采样压缩拉丝
  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(n.y));
    vec2 capUv = vec2(0.42, 0.35) + n.xz / TAU;
    vec4 capVal = texture2D(uAtlasTex, capUv);
    float capE = shelfHeight(capUv + vec2(d.x, 0.0)) - shelfHeight(capUv - vec2(d.x, 0.0));
    float capN = shelfHeight(capUv + vec2(0.0, d.y)) - shelfHeight(capUv - vec2(0.0, d.y));
    vec3 grad = vec3(-capE * slope, 0.0, -capN * slope);
    vec3 capNorm = normalize(N + (grad - dot(N, grad) * N));
    nDetail = normalize(mix(nDetail, capNorm, blend));
    texVal = mix(texVal, capVal, blend);
  }

  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 3.8), 0.45, 1.0);

  // 8 步光线步进地形微自阴影
  float mu = dot(N, sun);
  float cover = 1.0;
  vec2 stepDir = vec2(dot(sun, east) / (2048.0 * cosLat), -dot(sun, north) / 1024.0);
  float rayDist = 1.3;
  for (int i = 0; i < 8; i++) {
    float obs = shelfHeight(uv + rayDist * stepDir) - hC;
    float rise = rayDist * (mu * 0.08 + rayDist * 0.00018);
    cover = min(cover, smoothstep(-0.08, 0.03, (rise - obs) / sqrt(rayDist)));
    rayDist *= 1.65;
  }

  float crack = texVal.b;
  float foldTone = texVal.a;
  float grit = 0.90 + 0.18 * rnd(floor(gl_FragCoord.xy));

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.78) * cover * smoothstep(-0.10, 0.08, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.0);

  // 严格移植 vegac-ii/renderer.js L159-165 深海蓝黑到冷钢青冰脊晶格高光
  float ridgeShade = spow(incidence, 0.72) * (1.0 - crack * 0.56) * (0.76 + 0.48 * foldTone);
  vec3 srgbCol = vec3(
    5.0 + (21.0 * viewZ + 172.0 * ridgeShade) * grit,
    12.0 + (35.0 * viewZ + 202.0 * ridgeShade) * grit,
    19.0 + (53.0 * viewZ + 210.0 * ridgeShade) * grit
  ) / 255.0;

  // 冰脊晶格掠角反光与浅青裂隙底层微散射
  vec3 H = normalize(sun + toEye);
  float spec = spow(sat(dot(nDetail, H)), 28.0) * (1.0 - crack * 0.7);
  srgbCol += vec3(0.45, 0.76, 0.92) * spec * incidence * 0.34;
  srgbCol += vec3(0.02, 0.10, 0.16) * crack * sat(mu + 0.45);
  srgbCol += vec3(0.14, 0.36, 0.50) * fresnel * (0.08 + 0.42 * smoothstep(-0.2, 0.4, mu));

  vec3 col = srgbToLin(max(vec3(0.0), srgbCol)) * ao * 1.10;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega-M2 (vegac-ii) 原生 07/09 两级 LOD 精雕真身球体 */
export function createVegaM2OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaM2OrbitGlobe: invalid radius ${radius}`);
  }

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

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'vegac-ii-native-globe';
  mesh.userData = {
    vegaM2NativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  return mesh;
}
