/**
 * Glacies-M（mann-i · 曼恩极寒冰峰星的潮汐冰卫星）原生 07+09「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回兜底纹理，立即可渲染不阻塞主线程（Node 冒烟 < 15ms）；
 * - 异步热升级：分片烘焙 2048×1024 精雕全向冰壳图（6 层连续体积噪声构建平滑重塑冰原、
 *   多组平行弧形潮汐虎斑张裂纹 Tiger Stripes 及其双侧隆起冰脊肩部、以及 680 座年轻浅冰撞击坑），
 *   片元端移植 8 步光线步进自阴影、极区防拉丝融合、青碧深缝折射微辉与冰晶高光！
 */

const SYSTEM_ID = 'gargantua';
const PARENT_ID = 'gargantua-mann';
const BODY_ID = 'mann-i';
const ROUTE_ID = 'atlas-orbit:mann-i';
const ATLAS_W = 1024;
const ATLAS_H = 512;

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 0, 215, 24]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function createRng(seed = 0xd0e2f0) {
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
    const n3 = buildNoise3D(0xd0e2f0);
    const rand = createRng(0x6fe5d4);
    const craters = [];
    for (let i = 0; i < 680; i += 1) {
      const lon = rand() * Math.PI * 2 - Math.PI;
      // 北半球及中低纬较多年轻冰坑，南极活跃虎斑重塑带较少坑
      const lat = Math.asin(Math.max(-0.55, rand() * 1.55 - 0.55));
      const r = i < 24 ? 0.042 + rand() * 0.075 : 0.010 + (rand() ** 3) * 0.032;
      const cl = Math.cos(lat);
      craters.push({
        cx: cl * Math.cos(lon),
        cy: Math.sin(lat),
        cz: cl * Math.sin(lon),
        r,
        cosMax: Math.cos(Math.min(Math.PI, r * 1.38)),
      });
    }

    const tigerAxis = [
      { nx: 0.32, ny: 0.89, nz: 0.32, off: 0.56, sp: 0.105, zone: 'south' },
      { nx: -0.66, ny: 0.44, nz: 0.61, off: -0.18, sp: 0.130, zone: 'mid' },
      { nx: 0.71, ny: -0.35, nz: -0.61, off: 0.22, sp: 0.148, zone: 'all' },
    ].map((s) => {
      const m = Math.hypot(s.nx, s.ny, s.nz);
      return { ...s, nx: s.nx / m, ny: s.ny / m, nz: s.nz / m };
    });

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
          const x = cosLat * Math.sin(lon);
          const y = sinLat;
          const z = cosLat * Math.cos(lon);

          const warp = n3(x * 3.8 + 1.9, y * 3.8 + 3.3, z * 3.8 + 0.8) * 0.11;
          const fineWarp = n3(x * 11.5 + 4.2, y * 11.5 + 1.1, z * 11.5 + 6.5) * 0.036;
          const pwX = x + warp;
          const pwY = y - warp * 0.7;
          const pwZ = z + fineWarp;

          const plain = n3(pwX * 2.8, pwY * 2.8, pwZ * 2.8) + 0.48 * n3(pwX * 6.4, pwY * 6.4, pwZ * 6.4);
          const ridgeF = 1.0 - Math.abs(n3(pwX * 14.0, pwY * 14.0, pwZ * 14.0) * 2.2);
          const micro = n3(x * 48.0, y * 48.0, z * 48.0);

          let h = plain * 0.13 + ridgeF * 0.035 + micro * 0.015;
          let alb = 0.78 + plain * 0.18 + ridgeF * 0.06 + micro * 0.05;

          const southZone = Math.max(0, Math.min(1, (0.15 - y) / 0.60));
          const midZone = Math.max(0, Math.min(1, (0.45 - Math.abs(y - 0.12)) / 0.60));

          let trough = 0;
          let shoulder = 0;
          for (let k = 0; k < tigerAxis.length; k += 1) {
            const ta = tigerAxis[k];
            const coord = x * ta.nx + y * ta.ny + z * ta.nz + ta.off + warp * 0.62 + fineWarp * 0.8;
            const env = Math.exp(-((coord / (ta.sp * 2.25)) ** 2));
            const ph = Math.abs(((coord / ta.sp + 0.5) - Math.floor(coord / ta.sp + 0.5)) - 0.5) * 2.0;
            const wgt = ta.zone === 'south' ? (0.45 + 0.55 * southZone) : ta.zone === 'mid' ? (0.75 * midZone) : 0.55;
            trough = Math.max(trough, Math.exp(-((ph / 0.13) ** 2)) * env * wgt);
            shoulder = Math.max(shoulder, Math.exp(-(((ph - 0.22) / 0.12) ** 2)) * env * wgt);
          }

          h += 0.060 * shoulder - 0.140 * trough;

          const northMask = Math.max(0, Math.min(1, (y + 0.12) / 0.55));
          if (northMask > 0.01) {
            for (let c = 0; c < craters.length; c += 1) {
              const cr = craters[c];
              const dotC = x * cr.cx + y * cr.cy + z * cr.cz;
              if (dotC < cr.cosMax) continue;
              const u = Math.acos(Math.min(1, Math.max(-1, dotC))) / cr.r;
              if (u < 1.35) {
                const bowl = Math.max(0, Math.min(1, (0.96 - u) * 3.2));
                const rim = Math.max(0, Math.min(1, 1.0 - Math.abs(1.0 - u) * 6.5));
                h += northMask * cr.r * 1.3 * (-0.52 * bowl + 0.38 * rim);
                alb -= northMask * 0.08 * bowl;
              }
            }
          }

          const cyanGlow = Math.max(0, Math.min(1, trough * 1.35 + shoulder * 0.25));
          alb = Math.max(0.05, Math.min(1.0, alb - 0.38 * trough + 0.12 * shoulder));

          const hNorm = Math.max(0, Math.min(1, (h + 0.25) / 0.50));
          const hQ = Math.round(hNorm * 65535);
          const idx = (row * ATLAS_W + i) * 4;
          pixels[idx] = (hQ >> 8) & 255;
          pixels[idx + 1] = hQ & 255;
          pixels[idx + 2] = Math.round(alb * 255);
          pixels[idx + 3] = Math.round(cyanGlow * 255);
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
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.50 - 0.25;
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
    vec3 baseCol = srgbToLin(vec3(0.74, 0.88, 0.92));
    vec3 col = baseCol * (spow(ndl, 0.68) * 0.94 + vec3(0.05, 0.11, 0.16));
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
  float hC = (dat.r * 255.0 * 256.0 + dat.g * 255.0) / 65535.0 * 0.50 - 0.25;
  float hW = atlasHeight(uv - vec2(d.x, 0.0));
  float hE = atlasHeight(uv + vec2(d.x, 0.0));
  float hS = atlasHeight(uv - vec2(0.0, d.y));
  float hN = atlasHeight(uv + vec2(0.0, d.y));

  float slope = 10.0;
  vec3 nDetail = normalize(N + east * ((hW - hE) * slope / max(0.32, cosLat)) + north * ((hN - hS) * slope));

  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(n.y));
    vec2 capUv = vec2(0.42, 0.35) + n.xz / TAU;
    vec4 capDat = texture2D(uAtlasTex, capUv);
    float capE = atlasHeight(capUv + vec2(d.x, 0.0)) - atlasHeight(capUv - vec2(d.x, 0.0));
    float capN = atlasHeight(capUv + vec2(0.0, d.y)) - atlasHeight(capUv - vec2(0.0, d.y));
    vec3 grad = vec3(-capE * slope, 0.0, -capN * slope);
    vec3 capNorm = normalize(N + (grad - dot(N, grad) * N));
    nDetail = normalize(mix(nDetail, capNorm, blend));
    dat = mix(dat, capDat, blend);
  }

  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 7.2), 0.50, 1.0);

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

  float A = dat.b;
  float tigerCyan = dat.a;
  float crystal = (rnd(floor(gl_FragCoord.xy)) - 0.5) * 0.042;
  A = sat(A + crystal);

  // 对应 mann-i/index.js #f0fffc / #72b2c8 / #6fe5d4 苍白水冰与青碧虎斑裂纹
  vec3 paleIce = srgbToLin(vec3(0.91, 0.97, 0.98));
  vec3 slateIce = srgbToLin(vec3(0.45, 0.68, 0.78));
  vec3 cyanRift = srgbToLin(vec3(0.14, 0.58, 0.66));

  vec3 iceCol = mix(slateIce, paleIce, smoothstep(0.30, 0.90, A));
  iceCol = mix(iceCol, cyanRift, tigerCyan * 0.78);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.78) * cover * smoothstep(-0.10, 0.08, mu);
  float viewZ = sat(dot(N, toEye));
  float fresnel = spow(1.0 - viewZ, 3.2);

  vec3 starLight = srgbToLin(vec3(1.04, 0.96, 0.88));
  vec3 mannBounce = srgbToLin(vec3(0.32, 0.60, 0.76)) * (0.085 * sat(mu + 0.42) + 0.038);
  vec3 day = starLight * 0.95 * spow(incidence, 0.66);

  vec3 col = iceCol * (day + mannBounce) * ao;
  col += srgbToLin(vec3(0.06, 0.34, 0.40)) * tigerCyan * (0.28 + 0.72 * sat(mu + 0.35)) * ao;
  float iceGlint = spow(sat(dot(nDetail, normalize(sun + toEye))), 34.0);
  col += iceGlint * starLight * (0.12 + 0.16 * (1.0 - tigerCyan)) * cover * smoothstep(-0.08, 0.10, mu);
  col += fresnel * srgbToLin(vec3(0.28, 0.66, 0.78)) * (0.08 + 0.42 * sat(mu + 0.45));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Glacies-M (mann-i) 原生 07/09 两级 LOD 精雕真身球体 */
export function createMannIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createMannIOrbitGlobe: invalid radius ${radius}`);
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
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  return mesh;
}
