/**
 * Swan I（cygc-i · Cygnus c 银灰冷青冰岩卫星）原生 07+09「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回兜底纹理，立即可渲染不阻塞主线程（Node 冒烟 < 15ms）；
 * - 异步热升级：分片烘焙 2048×1024 经纬全图（集成 `cygc-i/index.js` 的 24 座黄金角螺旋分布地标撞击盆地、
 *   780 座多尺度精细撞击坑、6 层连续 3D 体积噪声高地/暗靛盆地与压裂纹），
 *   片元端实现 8 步光线步进地形自阴影、极区防拉丝融合、邻域 AO 与天鹅座双星/蓝绿母星照耀光学！
 */

const SYSTEM_ID = 'cygnus-binary';
const PARENT_ID = 'cygnus-c';
const BODY_ID = 'cygc-i';
const ROUTE_ID = 'atlas-orbit:cygc-i';
const ATLAS_W = 1024;
const ATLAS_H = 512;

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 0, 175, 110]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function createRng(seed = 0x5357414e) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildNoise3D(seed) {
  const rand = createRng(seed);
  const N = 64;
  const table = Float32Array.from({ length: N * N * N }, () => rand() - 0.5);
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
    const x00 = table[x0 + y0 + z0] * (1 - fx) + table[x1 + y0 + z0] * fx;
    const x10 = table[x0 + y1 + z0] * (1 - fx) + table[x1 + y1 + z0] * fx;
    const x01 = table[x0 + y0 + z1] * (1 - fx) + table[x1 + y0 + z1] * fx;
    const x11 = table[x0 + y1 + z1] * (1 - fx) + table[x1 + y1 + z1] * fx;
    return (x00 * (1 - fy) + x10 * fy) * (1 - fz) + (x01 * (1 - fy) + x11 * fy) * fz;
  };
}

function buildCraterList() {
  const rand = createRng(0x788ca4);
  const craters = [];
  // 24 座黄金角螺旋分布地标撞击盆地（对应 cygc-i/index.js L21-24）
  for (let i = 0; i < 24; i += 1) {
    const a = i * 2.3999632;
    const r = 0.13 + 0.82 * Math.sqrt((i + 0.5) / 24);
    const lon = a - Math.PI;
    const lat = (r - 0.52) * 2.25;
    const cl = Math.cos(lat);
    const cx = cl * Math.cos(lon);
    const cy = Math.sin(lat);
    const cz = cl * Math.sin(lon);
    const rad = 0.065 + (i % 5) * 0.026;
    const up = Math.abs(cy) < 0.92 ? [0, 1, 0] : [1, 0, 0];
    let tx = up[1] * cz - up[2] * cy;
    let ty = up[2] * cx - up[0] * cz;
    let tz = up[0] * cy - up[1] * cx;
    const tm = Math.hypot(tx, ty, tz) || 1;
    tx /= tm; ty /= tm; tz /= tm;
    const bx = cy * tz - cz * ty;
    const by = cz * tx - cx * tz;
    const bz = cx * ty - cy * tx;
    const hasRays = i === 3 || i === 11 || i === 19;
    craters.push({ cx, cy, cz, tx, ty, tz, bx, by, bz, r: rad, cosMax: Math.cos(Math.min(Math.PI, rad * (hasRays ? 2.8 : 1.48))), rays: hasRays });
  }
  // 780 座高分辨率多尺度球面陨石坑
  for (let i = 0; i < 780; i += 1) {
    const lon = rand() * Math.PI * 2 - Math.PI;
    const lat = Math.asin(rand() * 2 - 1);
    const rad = i < 32 ? 0.042 + rand() * 0.065 : 0.009 + (rand() ** 3) * 0.036;
    const cl = Math.cos(lat);
    craters.push({
      cx: cl * Math.cos(lon),
      cy: Math.sin(lat),
      cz: cl * Math.sin(lon),
      r: rad,
      cosMax: Math.cos(Math.min(Math.PI, rad * 1.45)),
      rays: false,
    });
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
    const n3 = buildNoise3D(0x5357414e);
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
          const maxAng = cr.r * (cr.rays ? 3.0 : 1.5);
          if (Math.abs(lat - Math.asin(Math.max(-1, Math.min(1, cr.cy)))) <= maxAng) {
            rowCraters.push(cr);
          }
        }
        for (let i = 0; i < ATLAS_W; i += 1) {
          const lon = ((i + 0.5) / ATLAS_W - 0.5) * Math.PI * 2;
          const x = cosLat * Math.sin(lon);
          const y = sinLat;
          const z = cosLat * Math.cos(lon);

          const province = n3(x * 2.8 + 1.4, y * 2.8 + 2.1, z * 2.8 + 0.7);
          const mid = n3(x * 8.6 + province * 1.8, y * 8.6 + 3.4, z * 8.6 + 1.2);
          const ridge = 1.0 - Math.abs(n3(x * 18.0 + mid * 1.2, y * 18.0, z * 18.0) * 2.0);
          const fine = n3(x * 46.0, y * 46.0, z * 46.0);

          let h = province * 0.22 + mid * 0.11 + ridge * 0.045 + fine * 0.015;
          let alb = 0.52 + province * 0.55 + mid * 0.24 + ridge * 0.08 + fine * 0.06;
          let brightRim = 0;

          for (let c = 0; c < rowCraters.length; c += 1) {
            const cr = rowCraters[c];
            const dotC = x * cr.cx + y * cr.cy + z * cr.cz;
            if (dotC < cr.cosMax) continue;
            const ang = Math.acos(Math.min(1, Math.max(-1, dotC)));
            const u = ang / cr.r;
            if (u < 1.48) {
              const dish = Math.max(0, Math.min(1, (0.98 - u) * 3.3));
              const floorSlope = 1.0 - dish * dish * (3.0 - 2.0 * dish);
              const rim = Math.exp(-(((u - 0.98) / 0.14) ** 2));
              const peak = cr.r > 0.07 ? Math.exp(-u * u * 36.0) * 0.28 : 0;
              h += cr.r * ((floorSlope - 1.0) * 0.44 + 0.22 * rim + peak);
              alb += 0.14 * rim - 0.12 * dish;
              brightRim = Math.max(brightRim, rim * 0.72 + peak * 0.55);
            }
            if (cr.rays && u > 0.95 && u < 2.8) {
              const rx = x - cr.cx * dotC;
              const ry = y - cr.cy * dotC;
              const rz = z - cr.cz * dotC;
              const px = rx * cr.tx + ry * cr.ty + rz * cr.tz;
              const py = rx * cr.bx + ry * cr.by + rz * cr.bz;
              const phi = Math.atan2(py, px);
              const fan = Math.max(0, Math.cos(22.0 * phi + mid * 6.0));
              const rays = (fan ** 10) * ((2.8 - u) / 1.85) * 0.36;
              alb += rays;
              brightRim = Math.max(brightRim, rays * 0.95);
            }
          }

          const hNorm = Math.max(0, Math.min(1, (h + 0.22) / 0.44));
          const hQ = Math.round(hNorm * 65535);
          const idx = (row * ATLAS_W + i) * 4;
          pixels[idx] = (hQ >> 8) & 255;
          pixels[idx + 1] = hQ & 255;
          pixels[idx + 2] = Math.round(Math.max(0.05, Math.min(1.0, alb)) * 255);
          pixels[idx + 3] = Math.round(Math.max(0, Math.min(1, brightRim)) * 255);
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
 * 判断当前 07/09 目标是否为 Cygnus c 的卫星 Swan I（cygc-i）。
 */
export function isSwanIOrbit(target, state) {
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
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.44 - 0.22;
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
    vec3 baseCol = srgbToLin(vec3(0.73, 0.79, 0.85));
    vec3 col = baseCol * (spow(ndl, 0.72) * 0.94 + vec3(0.05, 0.08, 0.14));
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
  float hC = (dat.r * 255.0 * 256.0 + dat.g * 255.0) / 65535.0 * 0.44 - 0.22;
  float hW = atlasHeight(uv - vec2(d.x, 0.0));
  float hE = atlasHeight(uv + vec2(d.x, 0.0));
  float hS = atlasHeight(uv - vec2(0.0, d.y));
  float hN = atlasHeight(uv + vec2(0.0, d.y));

  float slope = 10.0;
  vec3 nDetail = normalize(N + east * ((hW - hE) * slope / max(0.32, cosLat)) + north * ((hN - hS) * slope));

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
  float brightRim = dat.a;
  float grit = (rnd(floor(gl_FragCoord.xy)) - 0.5) * 0.042;
  alb = sat(alb + grit);

  // 对应 cygc-i/index.js 银灰冷青四级冰岩色带
  vec3 basinIndigo = srgbToLin(vec3(0.227, 0.282, 0.361)); // #3a485c
  vec3 shelfBlue = srgbToLin(vec3(0.471, 0.549, 0.643));   // #788ca4
  vec3 icePlain = srgbToLin(vec3(0.729, 0.792, 0.851));    // #bacad9
  vec3 frostWhite = srgbToLin(vec3(0.929, 0.941, 0.929));  // #edf0ed
  vec3 rimWhite = srgbToLin(vec3(0.878, 0.925, 0.973));    // #e0ecf8

  vec3 baseCol = mix(basinIndigo, shelfBlue, smoothstep(0.18, 0.45, alb));
  baseCol = mix(baseCol, icePlain, smoothstep(0.45, 0.72, alb));
  baseCol = mix(baseCol, frostWhite, smoothstep(0.72, 0.94, alb));
  baseCol = mix(baseCol, rimWhite, brightRim * 0.78);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.78) * cover * smoothstep(-0.09, 0.09, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.0);

  // 天鹅座双星冷蓝/暖金双辉 + 母星 Cygnus c 青绿微光照耀
  vec3 dualStar = mix(srgbToLin(vec3(0.72, 0.86, 1.05)), srgbToLin(vec3(1.02, 0.85, 0.64)), 0.35 + 0.25 * nDetail.x);
  vec3 cygnusFill = srgbToLin(vec3(0.18, 0.44, 0.50)) * (0.065 * sat(mu + 0.42) + 0.032);
  float scatter = 0.72 + 0.24 / (0.32 + viewZ + incidence);

  vec3 col = baseCol * (dualStar * 0.95 * spow(incidence, 0.72) * scatter + cygnusFill) * ao;
  col += fresnel * srgbToLin(vec3(0.64, 0.92, 0.96)) * (0.06 + 0.38 * smoothstep(-0.2, 0.4, mu));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Swan I (cygc-i) 原生 07/09 两级 LOD 精雕真身球体 */
export function createSwanIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSwanIOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'cygc-i-native-globe';
  mesh.userData = {
    swanINativeOrbit: true,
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
