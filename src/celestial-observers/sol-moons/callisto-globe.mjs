/**
 * 木卫四原生球体。先显示程序预览，再异步烘焙 2048×1024 图集。
 * 古老多环盆地的断续坡面、较亮的斑驳平原与撞击坑均为模型形态。
 * 高度、底色与亮斑分别计算，不含配准影像、实测高程或冰丰度。
 */

const ATLAS_W = 2048;
const ATLAS_H = 1024;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;
const CRATER_COLS = 128;
const CRATER_ROWS = CRATER_COLS / 2;

// Model parameters shared with the gallery camera, not surveyed positions.
export const callistoValhalla = Object.freeze({
  name: 'Valhalla', lon: -56.0, lat: 15.0, innerRad: 0.16, outerRad: 0.92, ringFreq: 26.0, amp: 1.0,
});

let cachedNoiseBytes = null;
let cachedBakeScene = null;
let cachedAtlasTex = null;
let cachedCraterTex = null;
let atlasReady = false;
let atlasScheduled = false;
let globeUsers = 0;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 0, 72, 24]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function createRng(seed = 0xca111570) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格满足 (37, 17) Z 切片偏移对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xca111570);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = (rand() * 256) | 0;
    bytes[i + 2] = (rand() * 256) | 0;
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

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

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
  const r0 = bytes[idx00] + (bytes[idx10] - bytes[idx00]) * fx;
  const r1 = bytes[idx01] + (bytes[idx11] - bytes[idx01]) * fx;
  const chR = (r0 + (r1 - r0) * fy) * inv;

  const g0 = bytes[idx00 + 1] + (bytes[idx10 + 1] - bytes[idx00 + 1]) * fx;
  const g1 = bytes[idx01 + 1] + (bytes[idx11 + 1] - bytes[idx01 + 1]) * fx;
  const chG = (g0 + (g1 - g0) * fy) * inv;

  return chR + (chG - chR) * fz;
}

function dirFromLonLatDeg(lonDeg, latDeg) {
  const lon = (lonDeg * Math.PI) / 180;
  const lat = (latDeg * Math.PI) / 180;
  const cl = Math.cos(lat);
  return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
}

function buildTangentBasis(cx, cy, cz) {
  const refX = Math.abs(cy) > 0.85 ? 1 : 0;
  const refY = Math.abs(cy) > 0.85 ? 0 : 1;
  let tx = refY * cz;
  let ty = -refX * cz;
  let tz = refX * cy - refY * cx;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;
  const bx = uyCross(cy, cz, tx, ty, tz, 0);
  const by = cz * tx - cx * tz;
  const bz = cx * ty - cy * tx;
  return { tx, ty, tz, bx, by, bz };
}

function uyCross(cy, cz, tx, ty, tz) {
  return cy * tz - cz * ty;
}

function getBakeScene() {
  if (cachedBakeScene) return cachedBakeScene;
  const bytes = getNoiseBytes();
  const rand = createRng(0xca115709);
  const TAU = Math.PI * 2;

  // 三大招牌同心多环撞击盆地：Valhalla、Asgard、Utgard
  const rawBasins = [
    callistoValhalla,
    { name: 'Asgard', lon: -140.0, lat: 32.0, innerRad: 0.10, outerRad: 0.48, ringFreq: 21.0, amp: 0.84 },
    { name: 'Utgard', lon: 48.0, lat: -36.0, innerRad: 0.08, outerRad: 0.36, ringFreq: 18.0, amp: 0.68 },
  ];
  const basins = rawBasins.map((b) => {
    const [cx, cy, cz] = dirFromLonLatDeg(b.lon, b.lat);
    const maxAng = Math.min(Math.PI * 0.95, b.outerRad * 1.08);
    return {
      ...b,
      cx,
      cy,
      cz,
      maxAng,
      cosMax: Math.cos(maxAng),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
    };
  });

  // Keep the seeded crater locations stable across all views.
  const craters = [];
  for (let i = 0; i < 2900; i += 1) {
    const cy = rand() * 2 - 1;
    const rxy = Math.sqrt(Math.max(0, 1 - cy * cy));
    const phi = rand() * TAU;
    const cx = rxy * Math.cos(phi);
    const cz = rxy * Math.sin(phi);
    const u = rand();
    let r;
    if (u < 0.03) {
      r = 0.038 + rand() * 0.032;
    } else if (u < 0.16) {
      r = 0.014 + rand() * 0.016;
    } else if (u < 0.52) {
      r = 0.0065 + rand() * 0.007;
    } else {
      r = 0.0034 + rand() * 0.0032;
    }
    const freshness = rand();
    const isFreshIce = freshness > 0.56;
    const hasRays = isFreshIce && u < 0.09 && freshness > 0.84;
    const maxAng = r * (hasRays ? 2.45 : 1.72);
    const basis = buildTangentBasis(cx, cy, cz);
    craters.push({
      cx,
      cy,
      cz,
      r,
      maxAng,
      cosMax: Math.cos(Math.min(Math.PI, maxAng)),
      latC: Math.asin(clamp(cy, -1, 1)),
      lonC: Math.atan2(cz, cx),
      rimMul: isFreshIce ? 0.95 + rand() * 0.45 : 0.45 + rand() * 0.35,
      depthMul: isFreshIce ? 1.05 : 0.58,
      iceGlow: isFreshIce ? smoothstep(0.56, 0.98, freshness) : 0,
      hasPeak: r > 0.016,
      hasRays,
      basis,
      rayPhase: rand() * TAU,
      rayFreq: 12 + Math.floor(rand() * 8),
    });
  }

  cachedBakeScene = { bytes, basins, craters };
  return cachedBakeScene;
}

function splatMultiRingBasin(bn, chunkH, chunkIce, chunkTone, chunkWarp, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const bytes = getNoiseBytes();
  const TAU = Math.PI * 2;
  const py0 = Math.max(yStart, Math.floor(((bn.latC - bn.maxAng) / Math.PI + 0.5) * height) - 1);
  const py1 = Math.min(yEnd - 1, Math.ceil(((bn.latC + bn.maxAng) / Math.PI + 0.5) * height) + 1);
  if (py0 > py1) return;

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.18 || Math.sin(bn.maxAng) >= cosPhi * 0.88;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(bn.maxAng) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((bn.lonC - dLon) / TAU) * width);
      px1 = Math.ceil(((bn.lonC + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const dotC = x * bn.cx + y * bn.cy + z * bn.cz;
      if (dotC < bn.cosMax) continue;
      const idx = rowOff + px;
      const breakage = n3Cpu(bytes, x * 21 + 3, y * 21 - 7, z * 21);
      const mottling = n3Cpu(bytes, x * 52, y * 52 + 19, z * 52 + 5);
      const ang = Math.acos(clamp(dotC, -1, 1)) + (chunkWarp[idx] - .5) * .052 +
        (breakage - .5) * .014 + (mottling - .5) * .006;
      const plain = 1 - smoothstep(.18, 1.46, ang / bn.innerRad + (mottling - .5) * .30);
      const zone = smoothstep(.84, 1.25, ang / bn.innerRad) * (1 - smoothstep(.56, .94, ang / bn.outerRad));

      // Segments of uplift and adjacent troughs survive in patches. Narrow
      // outer scarps instead of widening every crest with the ring spacing.
      const phase = Math.log(Math.max(ang / bn.innerRad, 1)) * bn.ringFreq;
      const gate = smoothstep(.33, .68, breakage * .70 + mottling * .30) * zone;
      const widthFactor = clamp(bn.innerRad / Math.max(ang, bn.innerRad), .24, 1);
      const crest = smoothstep(1 - .94 * widthFactor, 1, Math.sin(phase));
      const trough = smoothstep(1 - .80 * widthFactor, 1, Math.sin(phase - 2.1 * Math.sqrt(widthFactor)));
      chunkH[idx] += (gate * (.0023 * crest - .0014 * trough) - .0028 * plain) * bn.amp;

      // Frost is a diffuse patch field. It does not inherit the scarp profile.
      const flecks = n3Cpu(bytes, x * 116 + 17, y * 116, z * 116 - 5);
      // A thin deposit along the trough remains visible under overhead light.
      chunkTone[idx] += gate * bn.amp * (.52 + flecks) * (.18 * crest - .19 * trough);
      const frost = .44 * mottling + .36 * flecks + .20 * chunkWarp[idx];
      const iceVal = (plain * (.065 + .32 * frost) + zone * .10 * smoothstep(.36, .83, frost)) * bn.amp;
      if (iceVal > chunkIce[idx]) chunkIce[idx] = iceVal;
    }
  }
}

function splatCraterToChunk(cr, chunkH, chunkIce, chunkTone, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab) {
  const bytes = getNoiseBytes();
  const TAU = Math.PI * 2;
  const { cx, cy, cz, r, maxAng, cosMax, latC, lonC, rimMul, depthMul, iceGlow, hasPeak, hasRays, basis } = cr;
  const py0 = Math.max(yStart, Math.floor(((latC - maxAng) / Math.PI + 0.5) * height) - 1);
  const py1 = Math.min(yEnd - 1, Math.ceil(((latC + maxAng) / Math.PI + 0.5) * height) + 1);
  if (py0 > py1) return;

  // Reuse the seeded orientation. The most degraded flank of each crater
  // loses part of its crest and ejecta, with no change to the crater field.
  const along = Math.cos(cr.rayPhase), across = Math.sin(cr.rayPhase);
  const sx = (basis.tx * along + basis.bx * across) / r;
  const sy = (basis.ty * along + basis.by * across) / r;
  const sz = (basis.tz * along + basis.bz * across) / r;
  const large = smoothstep(.012, .045, r);

  for (let py = py0; py <= py1; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const fullRow = cosPhi <= 0.14 || Math.sin(maxAng) >= cosPhi * 0.90;
    let px0 = 0;
    let px1 = width - 1;
    if (!fullRow) {
      const dLon = Math.asin(clamp(Math.sin(maxAng) / cosPhi, -0.99, 0.99)) + (2 / width) * TAU;
      px0 = Math.floor(((lonC - dLon) / TAU) * width);
      px1 = Math.ceil(((lonC + dLon) / TAU) * width);
    }
    const rowOff = (py - yStart) * width;

    for (let pxRaw = px0; pxRaw <= px1; pxRaw += 1) {
      const px = fullRow ? pxRaw : ((pxRaw % width) + width) % width;
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const dotC = x * cx + y * cy + z * cz;
      if (dotC < cosMax) continue;
      const ang = Math.sqrt(Math.max(0, 2 * (1 - dotC)));
      const ejecta = n3Cpu(bytes, x * 87 - 20, y * 87, z * 87 + 10);
      const wear = n3Cpu(bytes, x * 156, y * 156 + 11, z * 156);
      const d = ang / r * (1 + (ejecta - .5) * .16 + (wear - .5) * .07);
      const idx = rowOff + px;

      if (d < 1.62) {
        const flank = clamp(x * sx + y * sy + z * sz, -1, 1);
        const preserved = smoothstep(.27, .72, .58 * wear + .42 * ejecta + .23 * flank);
        const bowl = 1 - smoothstep(.27 + .13 * large, .93 + .07 * (1 - preserved), d);
        const rimU = (d - .957) / (.176 + .052 * (1 - preserved));
        const rim = Math.exp(-rimU * rimU) * rimMul * (.24 + .81 * preserved);
        const peak = hasPeak ? Math.exp(-d * d * 19) * .056 : 0;
        const depth = .17 - .073 * large;
        // A partial inner bench on the larger walls, buried on worn flanks.
        const bench = large * preserved * Math.exp(-(((d - .66) / .14) ** 2));
        chunkH[idx] += r * (.072 * rim + .022 * bench - depth * bowl * depthMul + peak * depthMul);
        chunkTone[idx] += .145 * rim + .065 * bench - .105 * bowl;
        const apron = smoothstep(1.48, .80, d) * (.15 + .85 * preserved);
        const exposedIce = (.216 * apron * (1 - .75 * bowl) + .105 * rim + .92 * peak) * iceGlow;
        if (exposedIce > chunkIce[idx]) chunkIce[idx] = exposedIce;
      }

      if (hasRays && d > 0.85 && d < 2.40) {
        const rx = x - cx * dotC;
        const ry = y - cy * dotC;
        const rz = z - cz * dotC;
        const lu = rx * basis.tx + ry * basis.ty + rz * basis.tz;
        const lv = rx * basis.bx + ry * basis.by + rz * basis.bz;
        const phiR = Math.atan2(lv, lu);
        const rc = Math.max(0, Math.cos(cr.rayFreq * phiR + cr.rayPhase + 1.4 * ejecta));
        const rc2 = rc * rc;
        const rc4 = rc2 * rc2;
        const ray = rc4 * smoothstep(.85, 1.1, d) * smoothstep(2.35, 1.15, d) * iceGlow * .19 * wear;
        if (ray > chunkIce[idx]) chunkIce[idx] = ray;
      }
    }
  }
}

function bakeCallistoRows(scene, pixels, width, height, yStart, yEnd) {
  const { bytes, basins, craters } = scene;
  const rows = yEnd - yStart;
  const total = rows * width;
  const chunkH = new Float32Array(total);
  const chunkIce = new Float32Array(total);
  const chunkTone = new Float32Array(total);
  const chunkWarp = new Float32Array(total);
  const TAU = Math.PI * 2;

  const cosPhiTab = new Float32Array(height);
  const sinPhiTab = new Float32Array(height);
  const cosThetaTab = new Float32Array(width);
  const sinThetaTab = new Float32Array(width);
  for (let py = yStart; py < yEnd; py += 1) {
    const phi = ((py + 0.5) / height - 0.5) * Math.PI;
    cosPhiTab[py] = Math.cos(phi);
    sinPhiTab[py] = Math.sin(phi);
  }
  for (let px = 0; px < width; px += 1) {
    const theta = ((px + 0.5) / width) * TAU;
    cosThetaTab[px] = Math.cos(theta);
    sinThetaTab[px] = Math.sin(theta);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const cosPhi = cosPhiTab[py];
    const y = sinPhiTab[py];
    const rowOff = (py - yStart) * width;

    for (let px = 0; px < width; px += 1) {
      const x = cosPhi * cosThetaTab[px];
      const z = cosPhi * sinThetaTab[px];

      const nMacro = n3Cpu(bytes, x * 3.0 + 1.2, y * 3.0 + 4.5, z * 3.0 + 2.3);
      const nMid = n3Cpu(bytes, x * 10.5 + nMacro * 1.4, y * 10.5 + 3.1, z * 10.5 + 5.3);
      const nFine = n3Cpu(bytes, x * 32.0 + 7.2, y * 32.0 + 1.8, z * 32.0 + 6.4);

      const idx = rowOff + px;
      const rubble = n3Cpu(bytes, x * 103 - 6, y * 103 + 11, z * 103);
      chunkH[idx] = (nMacro - .5) * .011 + (nMid - .5) * .005 + (nFine - .5) * .002 + (rubble - .5) * .00078;
      chunkIce[idx] = 0;
      chunkTone[idx] = clamp(.43 + (nMacro - .5) * .43 + (nMid - .5) * .28 +
        (nFine - .5) * .17 + (rubble - .5) * .135, .08, .96);
      chunkWarp[idx] = nMid;
    }
  }

  for (let i = 0; i < basins.length; i += 1) {
    splatMultiRingBasin(basins[i], chunkH, chunkIce, chunkTone, chunkWarp, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }
  for (let i = 0; i < craters.length; i += 1) {
    splatCraterToChunk(craters[i], chunkH, chunkIce, chunkTone, width, height, yStart, yEnd, cosPhiTab, sinPhiTab, cosThetaTab, sinThetaTab);
  }

  for (let py = yStart; py < yEnd; py += 1) {
    const rowOff = (py - yStart) * width;
    for (let px = 0; px < width; px += 1) {
      const k = rowOff + px;
      const hNorm = clamp((chunkH[k] + .032) / .064, 0, 1);
      const hQ = Math.round(hNorm * 65535);
      const off = (py * width + px) * 4;
      pixels[off] = (hQ >> 8) & 255;
      pixels[off + 1] = hQ & 255;
      pixels[off + 2] = Math.round(clamp(chunkTone[k], 0, 1) * 255);
      pixels[off + 3] = Math.round(clamp(chunkIce[k], 0, 1) * 255);
    }
  }
}

// The two gallery ring craters have only 2.6 and 3.3 atlas texels per
// radius. Bin the actual model parameters so magnification can recover a
// signed wall profile without increasing the global height map resolution.
function createCraterTexture(THREE, craters) {
  const bins = Array.from({ length: CRATER_COLS * CRATER_ROWS }, () => []);
  const units = CRATER_ROWS / Math.PI;
  let slots = bins.length;
  for (const crater of craters) {
    // Conservative spherical cap around the entire profile, including
    // radial distortion. A cap touching a pole spans every longitude.
    const { r, latC, lonC } = crater;
    const arc = 1.46 * r;
    const span = Math.abs(latC) + arc >= Math.PI / 2 ? Math.PI : Math.asin(Math.sin(arc) / Math.cos(latC));
    const x0 = Math.floor((lonC - span) * units);
    const x1 = Math.min(x0 + CRATER_COLS - 1, Math.floor((lonC + span) * units));
    const y0 = Math.max(0, Math.floor((latC - arc) * units + CRATER_ROWS / 2));
    const y1 = Math.min(CRATER_ROWS - 1, Math.floor((latC + arc) * units + CRATER_ROWS / 2));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        bins[y * CRATER_COLS + (x + CRATER_COLS) % CRATER_COLS].push(crater);
        slots += 2;
      }
    }
  }
  // Headers contain an offset and count. Each candidate has a centre and
  // radius, followed by its preserved flank axis scaled by rim strength.
  const rows = Math.ceil(slots / CRATER_COLS);
  const data = new Float32Array(CRATER_COLS * rows * 4);
  let cursor = bins.length;
  for (let i = 0; i < bins.length; i++) {
    data[4 * i] = cursor;
    data[4 * i + 1] = bins[i].length;
    for (const cr of bins[i]) {
      const { tx, ty, tz, bx, by, bz } = cr.basis;
      const a = Math.cos(cr.rayPhase) * cr.rimMul, b = Math.sin(cr.rayPhase) * cr.rimMul;
      data.set([cr.cx, cr.cy, cr.cz, cr.r, tx * a + bx * b, ty * a + by * b, tz * a + bz * b, cr.iceGlow], cursor * 4);
      cursor += 2;
    }
  }
  const tex = new THREE.DataTexture(data, CRATER_COLS, rows, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  return tex;
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedAtlasTex) {
    if (globeUsers === 0) {
      cachedAtlasTex.needsUpdate = true;
      cachedCraterTex.needsUpdate = true;
    }
    material.uniforms.uAtlasTex.value = cachedAtlasTex;
    material.uniforms.uCraterTex.value = cachedCraterTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  setTimeout(() => {
    if (!pendingMaterials.size) {
      atlasScheduled = false;
      return;
    }
    const scene = getBakeScene();
    const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
    let row = 0;

    const step = () => {
      if (!pendingMaterials.size) {
        atlasScheduled = false;
        return;
      }
      try {
        const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        while (row < ATLAS_H) {
          const yEnd = Math.min(ATLAS_H, row + CHUNK_ROWS);
          bakeCallistoRows(scene, pixels, ATLAS_W, ATLAS_H, row, yEnd);
          row = yEnd;
          if (row < ATLAS_H) {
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
        tex.userData.shared = true;
        tex.needsUpdate = true;
        cachedCraterTex = createCraterTexture(THREE, scene.craters);
        cachedAtlasTex = tex;
        atlasReady = true;
        for (const mat of pendingMaterials) {
          if (mat?.uniforms?.uAtlasTex) {
            mat.uniforms.uAtlasTex.value = tex;
            mat.uniforms.uCraterTex.value = cachedCraterTex;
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

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec3 vEye;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  vAxisX = axisX;
  vAxisY = axisY;
  vAxisZ = axisZ;

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vEye = normalize(toEye);
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;
varying vec3 vAxisX;
varying vec3 vAxisY;
varying vec3 vAxisZ;
varying vec3 vEye;

// @atlas-galilean-shader

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 严格 (37, 17) Z 切片对齐 3D 连续噪声
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  #if __VERSION__ >= 300
  // Crater bins diverge across a quad. This lookup table has no mip chain.
  vec2 rg = textureLod(uNoiseTex, (uv + 0.5) / 256.0, 0.0).rg;
  #else
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  #endif
  return mix(rg.x, rg.y, f.z);
}

vec2 dirToEquirect(vec3 p) {
  float u = length(p.xz) < 1e-6 ? 0.0 : mod(atan(p.z, p.x), TAU) / TAU;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
  return vec2(u, v);
}

float decode16(vec4 texel) {
  float q = (texel.r * 255.0 * 256.0 + texel.g * 255.0) / 65535.0;
  return q * 0.064 - 0.032;
}

// Differentiate the sphere, never the wrapped longitude. Use the same
// continuous footprint for the visible surface, normals and shadow rays.
#if __VERSION__ >= 300
vec2 atlasDx, atlasDy;
vec2 atlasDerivative(vec3 p, vec3 dp, float parallelRadius) {
  return vec2(dot(vec2(-p.z, p.x), dp.xz) / parallelRadius, 2.0 * dp.y) / (TAU * parallelRadius);
}
#endif
vec4 sampleAtlas(vec3 p) {
  vec2 uv = dirToEquirect(normalize(p));
  #if __VERSION__ >= 300
  return textureGrad(uAtlasTex, uv, atlasDx, atlasDy);
  #else
  // On WebGL 1 suppress coarse mips only where the wrapped coordinate jumps.
  return texture2D(uAtlasTex, uv, (uv.x < 0.01 || uv.x > 0.99) ? -11.0 : 0.0);
  #endif
}
float fetchHeight(vec3 p) {
  return decode16(sampleAtlas(p));
}

// Diffuse change and signed radial slope. Fade before the radius drops to
// 1.5 screen pixels so a single moving texel never has to represent a rim.
vec2 impactProfile(float d, float pixelInRadii) {
  float coverage = 1.0 - smoothstep(0.26, 0.66, pixelInRadii);
  float bowl = 1.0 - smoothstep(0.23, 0.91, d);
  float rim = 1.0 - smoothstep(0.0, 0.33, abs(d - 0.90));
  float rise = smoothstep(0.12, 0.62, d) * (1.0 - smoothstep(0.62, 0.90, d));
  float fall = smoothstep(0.90, 1.03, d) * (1.0 - smoothstep(1.03, 1.26, d));
  return vec2(coverage * (0.22 * rim - 0.34 * bowl), coverage * (0.19 * rise - 0.082 * fall));
}

// A shell through jittered 3D cells keeps small impacts fixed to the body.
// Each profile and its shell fit inside the cell, including at the poles.
vec4 smallImpact(vec3 p, float footprint) {
  const float scale = 72.0;
  vec3 cell = floor(p * scale);
  vec2 key = cell.xy + vec2(37.0, 17.0) * cell.z;
  vec3 seed = texture2D(uNoiseTex, (key + 0.5) / 256.0).rgb;
  vec3 delta = fract(p * scale) - 0.5 - 0.30 * (seed - 0.5);
  float offset = dot(p, delta);
  vec3 tangent = delta - p * offset;
  float r = 0.09 + 0.10 * fract(dot(seed, vec3(7.91, 9.35, 5.17)));
  float dist = length(tangent);
  vec3 radial = tangent / max(dist, 0.001);
  float exposure = smoothstep(-0.32, 0.34, dot(radial, seed - 0.5));
  float freshness = fract(dot(seed, vec3(3.67, 5.11, 2.19)));
  vec2 profile = impactProfile(dist / r * (1.0 + 0.085 * (exposure - 0.5)), footprint * scale / r);
  profile *= 1.0 - smoothstep(0.045, 0.17, abs(offset));
  // Weathering softens a small crater's bright edge more than its relief.
  profile.x *= (0.40 + 0.42 * freshness) * mix(1.0, 0.12 + 0.88 * exposure, smoothstep(0.0, 0.12, profile.x));
  profile.y *= (0.68 + 0.32 * freshness) * (0.72 + 0.28 * exposure);
  return vec4(radial * profile.y, profile.x);
}

#if __VERSION__ >= 300
uniform highp sampler2D uCraterTex;

// Positive on the inner wall, negative on the outer flank. A partial
// bench interrupts the climb. Diffuse contrast follows the talus and the
// exposed upper face, while the broad baked frost is locally subdued.
vec3 wallProfile(float d, float pixelInRadii, float large, float intact, float chip) {
  float blur = 0.018 + 0.55 * pixelInRadii;
  float shelf = 0.66 + 0.075 * chip + 0.062 * (intact - 0.5);
  float ledge = 1.0 - smoothstep(0.012, 0.063 + blur, abs(d - shelf));
  float upper = smoothstep(shelf - blur, shelf + 0.075 + blur, d);
  float lip = smoothstep(0.924 - blur, 0.967 + blur, d);
  float wall = smoothstep(0.24 + 0.15 * large, 0.54 + 0.06 * large, d) * (1.0 - lip);
  float outer = lip * (1.0 - smoothstep(1.01, 1.20, d));
  float terrace = ledge * (0.40 + 0.50 * intact) * (1.0 - smoothstep(0.055, 0.14, pixelInRadii));
  float slope = wall * (0.32 + 0.25 * upper + 0.105 * chip - 0.09 * large) * (1.0 - terrace)
              - outer * (0.13 + 0.20 * intact);
  float tone = wall * (-0.105 + 0.13 * upper * intact + 0.105 * terrace) - 0.075 * outer;
  float cover = smoothstep(0.16, 0.43, d) * (1.0 - smoothstep(1.04, 1.235, d));
  return vec3(slope, tone, cover * (1.0 - smoothstep(0.082, 0.205, pixelInRadii)));
}

vec4 craterRecord(int i) {
  return texelFetch(uCraterTex, ivec2(i % ${CRATER_COLS}, i / ${CRATER_COLS}), 0);
}

void resolveCraterWalls(vec3 p, float footprint, float grain, inout vec3 slope,
                        inout float tone, inout float ice) {
  float zoom = 1.0 - smoothstep(0.00135, 0.00235, footprint);
  if (zoom <= 0.0) return;
  ivec2 cell = min(ivec2(dirToEquirect(p) * vec2(${CRATER_COLS}.0, ${CRATER_ROWS}.0)),
                   ivec2(${CRATER_COLS - 1}, ${CRATER_ROWS - 1}));
  vec2 bin = texelFetch(uCraterTex, cell, 0).rg;
  for (int i = 0; i < int(bin.y); i++) {
    int offset = int(bin.x) + i * 2;
    vec4 crater = craterRecord(offset);
    vec3 delta = p - crater.xyz;
    float span = footprint / crater.w;
    if (span >= 0.205 || dot(delta, delta) > 2.09 * crater.w * crater.w) continue;
    vec4 flank = craterRecord(offset + 1);
    float strength = length(flank.xyz);
    float side = clamp(dot(delta, flank.xyz) / (crater.w * strength), -1.0, 1.0);
    // Match the baker's wear, asymmetric rim and orientation. Only the
    // sub-texel chips are new. Keep them tied to the rotating surface.
    float ejecta = n3(p * 87.0 + vec3(-20.0, 0.0, 10.0));
    float wear = n3(p * 156.0 + vec3(0.0, 11.0, 0.0));
    float preserved = smoothstep(0.27, 0.72, 0.58 * wear + 0.42 * ejecta + 0.23 * side);
    // Break the bench into slumped sectors. Small, weathered bowls rarely
    // resolve a second ledge. Work in crater radii so the pattern rotates
    // with the terrain and the shortest fractures fade before aliasing.
    vec3 q = delta / crater.w;
    float fine = 1.0 - smoothstep(0.043, 0.123, span);
    float blocks = n3(q * 3.7 + crater.xyz * 31.0) - 0.5;
    float chip = (grain - 0.5) * 0.44 + blocks * 0.56;
    float d = length(q) * (1.0 + (ejecta - 0.5) * 0.16 + (wear - 0.5) * 0.07 + chip * 0.092);
    float large = smoothstep(0.012, 0.045, crater.w);
    vec3 wall = wallProfile(d, span, large, preserved, chip);
    float age = smoothstep(0.48, 1.22, strength);
    float bench = fine * smoothstep(0.31, 0.92, preserved + blocks * 0.92)
      * (0.18 + 0.55 * large + 0.27 * age);
    float ramp = smoothstep(0.23, 0.76, d) * (1.0 - smoothstep(0.78, 1.04, d));
    float talus = ramp * (0.35 + 0.18 * chip) - 0.14 * smoothstep(0.91, 1.07, d);
    float face = mix(talus, wall.x, 0.25 + 0.75 * bench);
    float blend = zoom * wall.z;
    float relief = (0.64 + 0.32 * age) * (0.64 + 0.36 * preserved);
    vec3 tangent = delta - p * dot(p, delta);
    vec3 radial = tangent / max(length(tangent), 0.00001);
    slope = mix(slope, slope * 0.35 + radial * (face * relief), blend);
    tone += blend * (wall.y * (0.36 + 0.34 * age) + blocks * 0.11 * ramp);
    ice -= blend * min(ice, 0.25 * flank.w) * (0.60 - preserved * (0.25 + 0.27 * chip));
  }
}
#endif

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  vec3 darkCarbon = srgbToLin(vec3(0.174, 0.155, 0.146));
  vec3 midDust = srgbToLin(vec3(0.408, 0.381, 0.347));
  vec3 frost = srgbToLin(vec3(0.722, 0.728, 0.710));
  vec3 nightDark = srgbToLin(vec3(0.015, 0.017, 0.024));

  if (uHasAtlas < 0.5) {
    float c1 = n3(p * 3.8 + 1.2);
    vec3 albedo = mix(darkCarbon, midDust, smoothstep(0.25, 0.75, c1));
    float lit = max(0.0, mu) * smoothstep(-0.08, 0.08, mu);
    vec3 col = albedo * (nightDark + vec3(1.06) * spow(lit, 0.80));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float parallelRadius = max(length(p.xz), 0.004);
  #if __VERSION__ >= 300
  vec3 dx = dFdx(p), dy = dFdy(p);
  float footprint = max(length(dx), length(dy));
  atlasDx = atlasDerivative(p, dx, parallelRadius);
  atlasDy = atlasDerivative(p, dy, parallelRadius);
  #else
  float footprint = 0.0031;
  #endif
  vec4 texel = sampleAtlas(p);
  float hC = decode16(texel);
  float dustTone = texel.b;
  float iceSpot = texel.a;

  // At close range resolve the inner and outer wall separately. Keep the
  // larger footprint of the full-disc view to suppress distant aliasing.
  vec3 t1 = vec3(p.z, 0.0, -p.x) / parallelRadius;
  vec3 t2 = cross(p, t1);
  float resolved = 1.0 - smoothstep(0.00085, 0.00265, footprint);
  float eps = clamp(footprint, mix(0.0031, 0.00245, resolved), 0.014);

  float hL = fetchHeight(p - t1 * eps);
  float hR = fetchHeight(p + t1 * eps);
  float hD = fetchHeight(p - t2 * eps);
  float hU = fetchHeight(p + t2 * eps);

  vec2 grad = vec2(hR - hL, hU - hD) / (2.0 * eps);
  vec2 slope = grad * (1.0 + 0.32 * resolved);
  vec3 macroSlope = (t1 * slope.x + t2 * slope.y) * inversesqrt(1.0 + 12.0 * dot(slope, slope));
  float grainWeight = 1.0 - smoothstep(0.42, 1.08, footprint * 295.0);
  vec3 grainPos = p * 295.0;
  float grain = n3(grainPos);
  #if __VERSION__ >= 300
  resolveCraterWalls(p, footprint, grain, macroSlope, dustTone, iceSpot);
  #endif
  vec2 grit = vec2(n3(grainPos + t1 * 0.44), n3(grainPos + t2 * 0.44)) - grain;
  vec3 microSlope = (t1 * grit.x + t2 * grit.y) * (0.14 * grainWeight);
  vec4 impact = smallImpact(p, footprint);
  vec3 nDetail = normalize(N - macroSlope - microSlope - impact.xyz);

  // 邻域凹凸 AO
  float concavity = max(0.0, hL + hR + hD + hU - 4.0 * hC);
  float ao = max(0.75, 1.0 - concavity * (28.0 + 0.32 * resolved / eps));

  // Fade cast shadows gradually as the light rises above the local relief.
  float castShade = 1.0;
  if (mu > -0.08 && mu < 0.48) {
    float march = eps;
    for (int i = 0; i < 6; i++) {
      float hRay = fetchHeight(p + sun * march);
      float gap = hC + march * mu - hRay + 0.00015;
      castShade = min(castShade, smoothstep(-0.0015, 0.0001, gap));
      march *= 1.55;
    }
    castShade = mix(1.0, castShade, 0.42 * (1.0 - smoothstep(0.25, 0.48, mu)));
  }

  // Broad stains, regolith and fine grains modulate the same diffuse material.
  float sand = (n3(p * 758.0) - 0.5) * (1.0 - smoothstep(0.48, 1.2, footprint * 758.0));
  float dustVar = (n3(p * 64.0) - 0.5) * 0.11 + (grain - 0.5) * grainWeight * 0.17 + sand * 0.18;
  vec3 albedo = mix(darkCarbon, midDust, sat(dustTone + dustVar));
  albedo = mix(albedo, frost, sat(iceSpot * (1.0 + dustVar)));
  albedo *= 1.0 + impact.w;

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.78 + 0.105 * resolved) * castShade * smoothstep(-0.045, 0.10, mu);

  // ACES 压深暗面底光（0.015–0.025）
  vec3 col = albedo * (nightDark * (0.95 + 0.4 * sat(mu + 0.35)) + vec3(1.08) * spow(incidence, 0.84)) * ao;
  col += srgbToLin(vec3(0.025, 0.030, 0.042)) * spow(1.0 - viewZ, 4.0) * (0.15 + 0.85 * sat(mu + 0.3));
  // Keep the native guide's cyan trace local to the Valhalla model.
  float basin = dot(p, vec3(${dirFromLonLatDeg(callistoValhalla.lon, callistoValhalla.lat).join(', ')}));
  float plain = smoothstep(0.976, 0.997, basin) * sat(iceSpot * 4.5);
  float scarp = smoothstep(0.68, 0.88, basin) * smoothstep(0.05, 0.21, length(grad)) * 0.31;
  vec2 scars = vec2(iceSpot, max(abs(impact.w) * 2.0, smoothstep(0.08, 0.23, length(grad))));
  // @atlas-galilean-callisto
  vec3 baseN = normalize(vAxisX * N.x + vAxisY * N.y + vAxisZ * N.z);
  vec3 n = normalize(vAxisX * nDetail.x + vAxisY * nDetail.y + vAxisZ * nDetail.z);
  vec3 color = max(col, vec3(0.0));
  // @atlas-galilean-finish

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建木卫四卡利斯托 (callisto) 原生 07/09 两级 LOD 精雕真身球体 */
export function createSolarCallistoGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSolarCallistoGlobe: invalid radius ${radius}`);
  }

  const noiseTex = new THREE.DataTexture(
    getNoiseBytes(),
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

  const fallbackTex = createFallbackTex(THREE);
  // disposeResource skips managed uniforms. This material releases its own
  // noise and placeholder once, even when closed before the bake finishes.
  noiseTex.userData.shared = fallbackTex.userData.shared = true;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uCraterTex: { value: fallbackTex },
      uAtlasTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);
  globeUsers++;

  const geometry = new THREE.SphereGeometry(radius, 88, 60);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'solar-callisto-native-globe';
  mesh.userData = {
    solarCallistoNative: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    noiseTex.dispose();
    fallbackTex.dispose();
    // Retain the baked bytes for a warm reopen, release the GPU allocation
    // only after the last chart, guided orbit or gallery mesh has gone.
    if (--globeUsers === 0) {
      cachedAtlasTex?.dispose();
      cachedCraterTex?.dispose();
    }
  });

  return mesh;
}
