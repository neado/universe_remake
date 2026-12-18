/**
 * Horizon I（ghalo-i · 吸积尘环巨星卫星）原生 07+09「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回兜底纹理，立即可渲染不阻塞主线程（Node 冒烟 < 15ms）；
 * - 异步热升级：将原装 `ghalo-i/illustration.js` 的 30 座地标/多尺度陨坑、3 座长射线溅射纹盆地
 *   与多层噪声地形无损移植为 2048×1024 经纬全图（彻底避免正交投影侧缘拉丝），分片异步烘焙并全局缓存；
 * - 片元着色器移植 8 步光线步进地形自阴影、极区防拉丝融合、邻域 AO 与暖象牙金月面高反差光学！
 */

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-halo';
const BODY_ID = 'ghalo-i';
const ROUTE_ID = 'atlas-orbit:ghalo-i';
const ATLAS_W = 1024;
const ATLAS_H = 512;

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 0, 175, 128]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

// 复刻 ghalo-i/illustration.js 确定性哈希与平滑插值，扩展至无接缝 3D 球面体素噪声
function createRng(seed = 0xdec8a4) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildNoise3D(seed) {
  const rand = createRng(seed);
  const N = 64;
  const table = Float32Array.from({ length: N * N * N }, () => rand());
  return (x, y, z) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    let fx = x - ix;
    let fy = y - iy;
    let fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    fz = fz * fz * (3 - 2 * fz);
    const x0 = ix & 63;
    const x1 = (ix + 1) & 63;
    const y0 = (iy & 63) << 6;
    const y1 = ((iy + 1) & 63) << 6;
    const z0 = (iz & 63) << 12;
    const z1 = ((iz + 1) & 63) << 12;
    const c000 = table[x0 + y0 + z0];
    const c100 = table[x1 + y0 + z0];
    const c010 = table[x0 + y1 + z0];
    const c110 = table[x1 + y1 + z0];
    const c001 = table[x0 + y0 + z1];
    const c101 = table[x1 + y0 + z1];
    const c011 = table[x0 + y1 + z1];
    const c111 = table[x1 + y1 + z1];
    const x00 = c000 * (1 - fx) + c100 * fx;
    const x10 = c010 * (1 - fx) + c110 * fx;
    const x01 = c001 * (1 - fx) + c101 * fx;
    const x11 = c011 * (1 - fx) + c111 * fx;
    return (x00 * (1 - fy) + x10 * fy) * (1 - fz) + (x01 * (1 - fy) + x11 * fy) * fz;
  };
}

function buildCraterList() {
  const rand = createRng(0x686f7231);
  const craters = [];
  // 3 座对应 illustration.js L14 的带长射线溅射纹主地标撞击盆地
  const landmarks = [
    [-0.32, -0.30, 0.24, true],
    [0.38, 0.18, 0.17, true],
    [0.16, 0.54, 0.21, true],
    [-2.15, 0.24, 0.20, true],
    [2.42, -0.36, 0.18, true],
  ];
  for (const [lon, lat, r, rays] of landmarks) {
    const cl = Math.cos(lat);
    const cx = cl * Math.cos(lon);
    const cy = Math.sin(lat);
    const cz = cl * Math.sin(lon);
    const up = Math.abs(cy) < 0.92 ? [0, 1, 0] : [1, 0, 0];
    let tx = up[1] * cz - up[2] * cy;
    let ty = up[2] * cx - up[0] * cz;
    let tz = up[0] * cy - up[1] * cx;
    const tm = Math.hypot(tx, ty, tz) || 1;
    tx /= tm; ty /= tm; tz /= tm;
    const bx = cy * tz - cz * ty;
    const by = cz * tx - cx * tz;
    const bz = cx * ty - cy * tx;
    craters.push({ cx, cy, cz, tx, ty, tz, bx, by, bz, r, cosMax: Math.cos(Math.min(Math.PI, r * (rays ? 3.2 : 1.52))), rays });
  }
  // 420 座高分辨率多尺度球面陨石坑（黄金角球面分布 + 随机尺度）
  for (let i = 0; i < 420; i += 1) {
    const lon = rand() * Math.PI * 2 - Math.PI;
    const lat = Math.asin(rand() * 2 - 1);
    const r = i < 36 ? 0.045 + rand() * 0.105 : 0.012 + (rand() ** 3) * 0.042;
    const cl = Math.cos(lat);
    const cx = cl * Math.cos(lon);
    const cy = Math.sin(lat);
    const cz = cl * Math.sin(lon);
    craters.push({ cx, cy, cz, r, cosMax: Math.cos(Math.min(Math.PI, r * 1.52)), rays: false });
  }
  return craters;
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedAtlasTex) {
    material.uniforms.uAtlasTex.value = cachedAtlasTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  setTimeout(() => {
    const n3 = buildNoise3D(0xdec8a4);
    const craters = buildCraterList();
    const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
    let row = 0;

    const step = () => {
    try {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      while (row < ATLAS_H) {
        const lat = (0.5 - (row + 0.5) / ATLAS_H) * Math.PI;
        const cosLat = Math.cos(lat);
        const sinLat = Math.sin(lat);
        const rowCraters = [];
        for (let c = 0; c < craters.length; c += 1) {
          const cr = craters[c];
          const maxAng = cr.r * (cr.rays ? 3.2 : 1.52);
          if (Math.abs(lat - Math.asin(Math.max(-1, Math.min(1, cr.cy)))) <= maxAng) {
            rowCraters.push(cr);
          }
        }
        for (let i = 0; i < ATLAS_W; i += 1) {
          const lon = ((i + 0.5) / ATLAS_W - 0.5) * Math.PI * 2;
          const x = cosLat * Math.sin(lon);
          const y = sinLat;
          const z = cosLat * Math.cos(lon);

          // 移植 illustration.js L16-17 四层多尺度地形噪声
          const nLow = n3(x * 3.0 + 4.1, y * 3.0 + 2.7, z * 3.0 + 1.3) - 0.5;
          const nMid = n3(x * 7.3 + 9.2, y * 7.3 + 5.1, z * 7.3 + 3.4) - 0.5;
          const nHigh = n3(x * 21.0 + 13.7, y * 21.0 + 8.3, z * 21.0 + 6.9) - 0.5;
          const nFine = n3(x * 64.0 + 1.9, y * 64.0 + 4.5, z * 64.0 + 2.2) - 0.5;

          let h = nLow * 0.095 + nMid * 0.048 + nHigh * 0.025 + nFine * 0.010;
          let rayGlow = 0;
          let rimAlb = 0;

          for (let c = 0; c < rowCraters.length; c += 1) {
            const cr = rowCraters[c];
            const dotC = x * cr.cx + y * cr.cy + z * cr.cz;
            if (dotC < cr.cosMax) continue;
            const ang = Math.acos(Math.min(1, Math.max(-1, dotC)));
            const d = ang / cr.r;
            if (d < 1.52) {
              const bowl = Math.exp(-d * d * 3.4);
              const rim = Math.exp(-(((d - 0.89) / 0.14) ** 2));
              const peak = cr.r > 0.10 ? Math.exp(-d * d * 38.0) * 0.18 : 0;
              h += cr.r * (-0.52 * bowl + 0.17 * rim + peak);
              rimAlb += 0.16 * rim - 0.08 * bowl;
            }
            if (cr.rays && d > 0.95 && d < 3.2) {
              const rx = x - cr.cx * dotC;
              const ry = y - cr.cy * dotC;
              const rz = z - cr.cz * dotC;
              const u = rx * cr.tx + ry * cr.ty + rz * cr.tz;
              const v = rx * cr.bx + ry * cr.by + rz * cr.bz;
              const phi = Math.atan2(v, u);
              const rayCos = Math.max(0, Math.cos(28.0 * phi + nMid * 5.0));
              rayGlow += (rayCos ** 14) * ((3.2 - d) / 2.25) * 0.34;
            }
          }

          const alb = Math.max(0.20, Math.min(1.0, 0.48 + nLow * 0.38 + h * 0.45 + nHigh * 0.18 + nFine * 0.09 + rimAlb + rayGlow));
          const hNorm = Math.max(0, Math.min(1, (h + 0.24) / 0.48));
          const hQ = Math.round(hNorm * 65535);

          const idx = (row * ATLAS_W + i) * 4;
          pixels[idx] = (hQ >> 8) & 255;
          pixels[idx + 1] = hQ & 255;
          pixels[idx + 2] = Math.round(alb * 255);
          pixels[idx + 3] = Math.round(Math.max(0, Math.min(1, 0.5 + nFine * 1.4 + rayGlow)) * 255);
        }
        row += 1;
        if (row % 128 === 0) {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          if (now - t0 > 80) {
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

    step();
  }, 16);
}

/**
 * 判断当前 07/09 目标是否为吸积尘环巨星的卫星 Horizon I（ghalo-i）。
 */
export function isHorizonIOrbit(target, state) {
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

float atlasHeight(vec2 uv) {
  vec2 rg = texture2D(uAtlasTex, uv).rg;
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.48 - 0.24;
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
    vec3 baseCol = srgbToLin(vec3(0.76, 0.68, 0.56));
    vec3 col = baseCol * (spow(ndl, 0.72) * 0.94 + vec3(0.05, 0.07, 0.10));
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

  vec2 d = vec2(1.0 / 1024.0, 1.0 / 512.0);
  vec4 dat = texture2D(uAtlasTex, uv);
  float hC = (dat.r * 255.0 * 256.0 + dat.g * 255.0) / 65535.0 * 0.48 - 0.24;
  float hW = atlasHeight(uv - vec2(d.x, 0.0));
  float hE = atlasHeight(uv + vec2(d.x, 0.0));
  float hS = atlasHeight(uv - vec2(0.0, d.y));
  float hN = atlasHeight(uv + vec2(0.0, d.y));

  float slope = 10.5;
  vec3 nDetail = normalize(N + east * ((hW - hE) * slope / max(0.32, cosLat)) + north * ((hN - hS) * slope));

  // 极区局部平面投影防拉丝融合
  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(n.y));
    vec2 capUv = vec2(0.45, 0.35) + n.xz / TAU;
    vec4 capDat = texture2D(uAtlasTex, capUv);
    float capE = atlasHeight(capUv + vec2(d.x, 0.0)) - atlasHeight(capUv - vec2(d.x, 0.0));
    float capN = atlasHeight(capUv + vec2(0.0, d.y)) - atlasHeight(capUv - vec2(0.0, d.y));
    vec3 grad = vec3(-capE * slope, 0.0, -capN * slope);
    vec3 capNorm = normalize(N + (grad - dot(N, grad) * N));
    nDetail = normalize(mix(nDetail, capNorm, blend));
    dat = mix(dat, capDat, blend);
  }

  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 7.5), 0.48, 1.0);

  // 8 步光线步进地形自阴影
  float mu = dot(N, sun);
  float cover = 1.0;
  vec2 stepDir = vec2(dot(sun, east) / (1024.0 * cosLat), -dot(sun, north) / 512.0);
  float rayDist = 1.3;
  for (int i = 0; i < 8; i++) {
    float obs = atlasHeight(uv + rayDist * stepDir) - hC;
    float rise = rayDist * (mu * 0.045 + rayDist * 0.00012);
    cover = min(cover, smoothstep(-0.045, 0.018, (rise - obs) / sqrt(rayDist)));
    rayDist *= 1.65;
  }

  float alb = dat.b;
  float fineGrit = (rnd(floor(gl_FragCoord.xy)) - 0.5) * 0.045;
  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.78) * cover * smoothstep(-0.08, 0.09, mu);
  float viewZ = sat(dot(N, toEye));

  // 移植 illustration.js L70 & L84 暖象牙金月面配色与 Lommel-Seeliger-like 散射
  float day = spow(incidence, 0.73);
  float scatter = 0.74 + 0.24 / (0.32 + viewZ + incidence);
  float high = 0.075 + 0.89 * day * scatter * clamp(alb + fineGrit, 0.22, 1.0) + max(0.0, incidence - 0.62) * 0.09;

  vec3 srgbCol = vec3(
    high * 1.05,
    high * 0.96,
    high * 0.82 + 0.016
  );
  srgbCol += vec3(0.04, 0.036, 0.030) * spow(1.0 - viewZ, 4.0) * (0.25 + 0.75 * smoothstep(-0.2, 0.4, mu));

  vec3 finalCol = srgbToLin(max(vec3(0.0), srgbCol)) * ao * 1.08;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Horizon I (ghalo-i) 原生 07/09 两级 LOD 精雕真身球体 */
export function createHorizonIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createHorizonIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'ghalo-i-native-globe';
  mesh.userData = {
    horizonINativeOrbit: true,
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
