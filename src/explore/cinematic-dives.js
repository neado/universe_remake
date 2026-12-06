/**
 * 全星系电影级导演俯冲引擎（C2 连续向心 Catmull-Rom 样条）
 * 统一兼容母港 4 条航线元信息与全星系 4 大奇观专属电影俯冲航线：
 * - blackhole-skim (gargantua-bh): 克尔黑洞吸积盘低掠俯冲
 * - dyson-weave (dyson-horizon): 戴森四重白玉巨环环缝穿越俯冲
 * - ringed-giant-skim (carina-pillars): 船底座带环气态巨星卡西尼环缝掠影
 * - stargate-transit (ancient-gate): 猎户座双生白玉圣门虫洞穿越俯冲
 */

export const DIVE_MODES = {
  // 母港专属 4 航线元信息（供统一调度与查询）
  'high-to-low': { id: 'high-to-low', systemId: 'imperial-core', name: '天穹俯冲 2.0', dur: 19.0, isHomeport: true },
  'portal-entry': { id: 'portal-entry', systemId: 'imperial-core', name: '穿盾破界', dur: 16.0, isHomeport: true },
  'canyon-skim': { id: 'canyon-skim', systemId: 'imperial-core', name: '峡谷蛇形掠影', dur: 16.0, isHomeport: true },
  'spire-ascent': { id: 'spire-ascent', systemId: 'imperial-core', name: '圣殿螺旋升空', dur: 16.0, isHomeport: true },

  // 全星系奇观专属 4 航线
  'blackhole-skim': {
    id: 'blackhole-skim',
    systemId: 'gargantua-bh',
    name: '视界吸积盘低掠',
    dur: 17.0,
    fovRange: [54, 72],
    isHomeport: false,
  },
  'dyson-weave': {
    id: 'dyson-weave',
    systemId: 'dyson-horizon',
    name: '戴森白玉环缝穿越',
    dur: 18.0,
    fovRange: [56, 74],
    isHomeport: false,
  },
  'ringed-giant-skim': {
    id: 'ringed-giant-skim',
    systemId: 'carina-pillars',
    name: '卡西尼冰环掠影',
    dur: 16.0,
    fovRange: [52, 68],
    isHomeport: false,
  },
  'stargate-transit': {
    id: 'stargate-transit',
    systemId: 'ancient-gate',
    name: '双生圣门虫洞穿越',
    dur: 15.0,
    fovRange: [50, 70],
    isHomeport: false,
  },
};

const SYSTEM_DEFAULT_DIVE = {
  'imperial-core': 'high-to-low',
  'gargantua-bh': 'blackhole-skim',
  'dyson-horizon': 'dyson-weave',
  'carina-pillars': 'ringed-giant-skim',
  'ancient-gate': 'stargate-transit',
};

export function getSystemDefaultDive(systemId) {
  return SYSTEM_DEFAULT_DIVE[systemId] || null;
}

export function listSystemDiveModes(systemId) {
  return Object.values(DIVE_MODES).filter((m) => m.systemId === systemId);
}

// ---------------------------------------------------------------------------
// 轻量化纯数学三维向量 & 向心 Catmull-Rom 样条求解器（零外部强依赖）
// ---------------------------------------------------------------------------
const v3 = (x, y, z) => ({ x, y, z });
const add = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
const scale = (a, s) => v3(a.x * s, a.y * s, a.z * s);
const lerpV = (a, b, t) => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const len = (a) => Math.hypot(a.x, a.y, a.z);
const norm = (a, fallback = v3(0, 0, -1)) => {
  const l = len(a);
  return l > 1e-8 ? v3(a.x / l, a.y / l, a.z / l) : fallback;
};
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const smoothstep = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function catmullRomCentripetal(pts, uRaw) {
  const n = pts.length;
  const u = clamp(uRaw, 0, 1);
  const f = u * (n - 1);
  const seg = Math.min(n - 2, Math.floor(f));
  const t = f - seg;

  const p0 = pts[Math.max(0, seg - 1)];
  const p1 = pts[seg];
  const p2 = pts[seg + 1];
  const p3 = pts[Math.min(n - 1, seg + 2)];

  const dt = (a, b) => Math.max(1e-4, Math.sqrt(Math.max(1e-6, len(sub(b, a)))));
  const t0 = 0;
  const t1 = t0 + dt(p0, p1);
  const t2 = t1 + dt(p1, p2);
  const t3 = t2 + dt(p2, p3);
  const s = t1 + t * (t2 - t1);

  const lrp = (a, b, ta, tb) => lerpV(a, b, (s - ta) / Math.max(1e-5, tb - ta));
  const A1 = lrp(p0, p1, t0, t1);
  const A2 = lrp(p1, p2, t1, t2);
  const A3 = lrp(p2, p3, t2, t3);
  const B1 = lrp(A1, A2, t0, t2);
  const B2 = lrp(A2, A3, t1, t3);
  return lrp(B1, B2, t1, t2);
}

function evalSplineAndTangent(pts, u) {
  const pos = catmullRomCentripetal(pts, u);
  const eps = 1e-3;
  const pA = catmullRomCentripetal(pts, Math.max(0, u - eps));
  const pB = catmullRomCentripetal(pts, Math.min(1, u + eps));
  const fwd = norm(sub(pB, pA), v3(0, 0, -1));
  return { pos, fwd };
}

function resolveAnchor(ctx, wonderId, fallbackPos) {
  const w = ctx?.wonders?.find?.((x) => x.id === wonderId);
  if (w?.mesh?.position) return v3(w.mesh.position.x, w.mesh.position.y, w.mesh.position.z);
  if (Array.isArray(w?.pos)) return v3(w.pos[0], w.pos[1], w.pos[2]);
  if (Array.isArray(fallbackPos)) return v3(fallbackPos[0], fallbackPos[1], fallbackPos[2]);
  return fallbackPos || v3(0, 0, 0);
}

function toVecOut(v, THREE) {
  return THREE?.Vector3 ? new THREE.Vector3(v.x, v.y, v.z) : v;
}

/**
 * 采样全星系奇观专属电影俯冲航线。
 * @param {string} systemId 星系 ID
 * @param {string} mode 俯冲模式 ID（可省略，自动取星系默认航线）
 * @param {number} uRaw 归一化进度 [0, 1]
 * @param {object} ctx 可选上下文 { wonders, THREE }
 */
export function sampleWonderDive(systemId, mode, uRaw, ctx = {}) {
  const resolvedMode = DIVE_MODES[mode]?.systemId === systemId ? mode : getSystemDefaultDive(systemId);
  const meta = DIVE_MODES[resolvedMode];
  if (!meta || meta.isHomeport) return null;

  const u = clamp(Number(uRaw) || 0, 0, 1);
  const THREE = ctx?.THREE;

  let pts;
  let lookTarget;
  let fov;
  let bank;
  let thrustBoost;
  let camDist;
  let camElev;
  let camSide;
  let worldUp = v3(0, 1, 0);

  if (resolvedMode === 'blackhole-skim') {
    // 克尔黑洞吸积盘低掠俯冲 (bh-core: [0, 12, -260], radius=255)
    const c = resolveAnchor(ctx, 'bh-core', [0, 12, -260]);
    pts = [
      add(c, v3(-440, 140, 420)),
      add(c, v3(-360, 74, 240)),
      add(c, v3(-295, 22, 65)),
      add(c, v3(-120, 8, -285)),
      add(c, v3(195, 16, -260)),
      add(c, v3(365, 44, -40)),
      add(c, v3(310, 92, 260)),
    ];
    fov = 54 + 18 * Math.exp(-Math.pow((u - 0.48) / 0.24, 2)); // 54° -> 72°
    bank = -0.38 * Math.sin(u * Math.PI * 1.15);
    thrustBoost = 0.55 + 0.45 * Math.sin(u * Math.PI);
    camDist = 11.8;
    camElev = 2.4;
    camSide = -2.2;
    lookTarget = c;
  } else if (resolvedMode === 'dyson-weave') {
    // 戴森四重白玉巨环环缝穿越俯冲 (dys-ring: [0, 16, -260], radius=295, starRadius=178)
    const c = resolveAnchor(ctx, 'dys-ring', [0, 16, -260]);
    pts = [
      add(c, v3(460, 135, 420)),
      add(c, v3(280, 62, 315)),
      add(c, v3(110, -28, 255)),
      add(c, v3(-85, 36, 235)),
      add(c, v3(-265, -24, 150)),
      add(c, v3(-335, 34, -140)),
      add(c, v3(-180, 110, -410)),
    ];
    fov = 56 + 18 * Math.exp(-Math.pow((u - 0.50) / 0.22, 2)); // 56° -> 74°
    bank = 0.42 * Math.sin(u * Math.PI * 2.5);
    thrustBoost = 0.60 + 0.40 * Math.sin(u * Math.PI);
    camDist = 11.2;
    camElev = 2.0;
    camSide = 1.8 * Math.cos(u * Math.PI * 2.0);
    lookTarget = c;
  } else if (resolvedMode === 'ringed-giant-skim') {
    // 船底座带环气态巨星卡西尼环缝掠影 (car-gas: [1760, 22, -1580], radius=34)
    const c = resolveAnchor(ctx, 'car-gas', [1760, 22, -1580]);
    const iceMoon = resolveAnchor(ctx, 'car-ice-moon', [1666, 8, -1502]);
    const dirMoon = norm(sub(iceMoon, c), v3(-0.78, -0.12, 0.62));
    pts = [
      add(c, add(scale(dirMoon, 165), v3(40, 48, 85))),
      add(c, add(scale(dirMoon, 108), v3(16, 18, 52))),
      add(c, v3(-58, 8, 68)),
      add(c, v3(12, 4, 58)),
      add(c, v3(78, 10, 18)),
      add(c, v3(108, 24, -64)),
      add(c, v3(140, 46, -138)),
    ];
    fov = 52 + 16 * Math.exp(-Math.pow((u - 0.52) / 0.24, 2)); // 52° -> 68°
    bank = 0.34 * Math.sin(u * Math.PI * 1.4);
    thrustBoost = 0.65 + 0.35 * Math.sin(u * Math.PI);
    camDist = 9.8;
    camElev = 1.9;
    camSide = 2.0;
    lookTarget = lerpV(iceMoon, c, smoothstep(u, 0.12, 0.45));
  } else {
    // stargate-transit: 猎户座双生白玉圣门虫洞穿越俯冲 (ori-gate: [-780, 18, 360], radius=34)
    const g = resolveAnchor(ctx, 'ori-gate', [-780, 18, 360]);
    const star = resolveAnchor(ctx, 'ori-star', [0, 16, -260]);
    const gateAxis = norm(sub(star, g), v3(0.78, 0.0, -0.62));
    const gateRight = norm(cross(gateAxis, v3(0, 1, 0)), v3(0.62, 0, 0.78));
    pts = [
      add(g, add(scale(gateAxis, -210), add(scale(gateRight, 42), v3(0, 28, 0)))),
      add(g, add(scale(gateAxis, -110), add(scale(gateRight, 14), v3(0, 10, 0)))),
      add(g, scale(gateAxis, -35)),
      add(g, scale(gateAxis, 0)), // 穿过虫洞中心！
      add(g, scale(gateAxis, 48)),
      add(g, add(scale(gateAxis, 140), v3(0, 14, 0))),
      add(g, add(scale(gateAxis, 260), add(scale(gateRight, -24), v3(0, 32, 0)))),
    ];
    fov = 50 + 20 * Math.exp(-Math.pow((u - 0.50) / 0.20, 2)); // 50° -> 70°
    bank = 0.28 * Math.sin(u * Math.PI * 2.0);
    thrustBoost = 0.50 + 0.50 * Math.exp(-Math.pow((u - 0.50) / 0.22, 2));
    camDist = 10.2;
    camElev = 1.8;
    camSide = 1.4;
    lookTarget = lerpV(g, star, smoothstep(u, 0.48, 0.85));
  }

  const { pos: shipPos, fwd } = evalSplineAndTangent(pts, u);
  const side = norm(cross(fwd, worldUp), v3(1, 0, 0));
  const localUp = norm(cross(side, fwd), v3(0, 1, 0));

  const camPos = add(
    add(add(shipPos, scale(fwd, -camDist)), scale(localUp, camElev)),
    scale(side, camSide),
  );
  const lookAhead = add(shipPos, scale(fwd, 130));
  const lookPos = lerpV(lookAhead, lookTarget, 0.55);

  return {
    mode: meta.id,
    name: meta.name,
    systemId: meta.systemId,
    dur: meta.dur,
    u,
    fov,
    bank,
    thrustBoost,
    shipWorld: toVecOut(shipPos, THREE),
    fwdWorld: toVecOut(fwd, THREE),
    camWorld: toVecOut(camPos, THREE),
    lookWorld: toVecOut(lookPos, THREE),
    camUpWorld: toVecOut(localUp, THREE),
  };
}
