/**
 * 主图谱系内跃迁 & 系外超空间跃迁统一导演（Atlas Warp Drive）
 *
 * 将探索版验证通过的三段式电影跃迁节奏引入非探索界面（主图谱）：
 *   1. charging  （原实景前冲充能 + FOV 推拉 + 激波起势）
 *   2. streaking （3D 星尘流光隧道 + 目标星域主色调 + 后台分帧预热 solar-materials）
 *   3. exit      （系内 450–700u / 系外 124u → 0u 三次方破空骤停，丝滑落入目标超级巨无霸近轨或目标恒星系）
 *
 * 纯状态机 + 确定性数学驱动，零 DOM 强依赖、零每帧对象分配（0 GC），支持减弱动态与安全取消。
 */

const PHASE_TIMINGS = Object.freeze({
  intra: Object.freeze({ charge: 0.55, streak: 0.85, exit: 1.0 }),
  interstellar: Object.freeze({ charge: 0.65, streak: 1.75, exit: 0.80 }),
  reduced: Object.freeze({ charge: 0.15, streak: 0.25, exit: 0.20 }),
});

const clamp01 = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInQuad = (t) => clamp01(t) * clamp01(t);

function toHexColor(val, fallback = '#78d8ff') {
  if (typeof val === 'string' && val.trim()) return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `#${(val >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
  }
  return fallback;
}

/**
 * 构建当前恒星系内的全部可跃迁目标（主恒星 + 全部行星 + 全部主要卫星）。
 */
export function buildIntraSystemWarpTargets(systemSpec, solarBodies = []) {
  const isSol = !systemSpec || systemSpec.id === 'sol';
  const targets = [];

  if (isSol) {
    targets.push({
      id: 'sol-star',
      systemId: 'sol',
      name: '太阳',
      kind: 'G2V 主序星',
      isStar: true,
      isMoon: false,
      parentId: null,
      accentHex: '#ffd88a',
      body: { id: 'sol-star', name: '太阳', color: '#ffe4a8', isStar: true },
    });
    for (const p of solarBodies) {
      if (!p || !p.id) continue;
      targets.push({
        id: p.id,
        systemId: 'sol',
        name: p.zh || p.name || p.id,
        kind: p.kind || '行星',
        isStar: false,
        isMoon: false,
        parentId: null,
        accentHex: toHexColor(p.color, '#78d4ff'),
        body: p,
      });
      if (Array.isArray(p.moons)) {
        for (const m of p.moons) {
          if (!m || !m.id) continue;
          targets.push({
            id: m.id,
            systemId: 'sol',
            name: m.zh || m.name || m.id,
            kind: `${p.zh || p.name || p.id} · 卫星`,
            isStar: false,
            isMoon: true,
            parentId: p.id,
            accentHex: toHexColor(m.color, '#b8d8f0'),
            body: m,
          });
        }
      }
    }
    return targets;
  }

  const sysId = systemSpec.id;
  const starName = systemSpec.star?.name || systemSpec.starName || systemSpec.name || sysId;
  const starSpectral = systemSpec.star?.spectralClass || systemSpec.spectral || systemSpec.badge || '恒星';
  const starColorHex = toHexColor(systemSpec.star?.color ?? systemSpec.starColor, '#ffd498');
  const starPhenomenon = systemSpec.star?.phenomenon || null;
  targets.push({
    id: `${sysId}-star`,
    systemId: sysId,
    name: starName,
    kind: starSpectral,
    isStar: true,
    isMoon: false,
    parentId: null,
    accentHex: starColorHex,
    phenomenon: starPhenomenon,
    body: {
      id: `${sysId}-star`,
      name: starName,
      color: starColorHex,
      isStar: true,
      phenomenon: starPhenomenon,
    },
  });

  const planets = Array.isArray(systemSpec.planets) ? systemSpec.planets : [];
  for (const p of planets) {
    if (!p || !p.id) continue;
    targets.push({
      id: p.id,
      systemId: sysId,
      name: p.zh || p.name || p.id,
      kind: p.kind || '系外行星',
      isStar: false,
      isMoon: false,
      parentId: null,
      accentHex: toHexColor(p.color, starColorHex),
      body: p,
    });
    if (Array.isArray(p.moons)) {
      for (const m of p.moons) {
        if (!m || !m.id) continue;
        targets.push({
          id: m.id,
          systemId: sysId,
          name: m.zh || m.name || m.id,
          kind: `${p.zh || p.name || p.id} · 卫星`,
          isStar: false,
          isMoon: true,
          parentId: p.id,
          accentHex: toHexColor(m.color, '#c2d8f2'),
          body: m,
        });
      }
    }
  }
  return targets;
}

/**
 * 构建主图谱可系外超空间跃迁的全部恒星系目录。
 */
export function buildInterstellarWarpTargets(starSystemsCatalog = [], currentSystemId = 'sol') {
  const list = [
    {
      id: 'sol',
      name: '太阳系 · Sol',
      subtitle: 'G2V 主序星 · 本星系',
      distanceLy: 0,
      accentHex: '#ffd898',
      current: currentSystemId === 'sol',
    },
  ];
  const seen = new Set(['sol']);
  for (const sys of starSystemsCatalog) {
    if (!sys || !sys.id || seen.has(sys.id)) continue;
    seen.add(sys.id);
    list.push({
      id: sys.id,
      name: sys.name || sys.id,
      subtitle: sys.region || sys.summary || sys.star?.spectralClass || sys.spectral || '系外恒星系',
      distanceLy: Number.isFinite(sys.distanceLy) ? sys.distanceLy : null,
      accentHex: toHexColor(sys.star?.color ?? sys.starColor, '#78d8ff'),
      current: currentSystemId === sys.id,
    });
  }
  return list;
}

/**
 * 创建主图谱系内/系外跃迁统一导演。
 */
export function createAtlasWarpDrive({
  onPrewarm = null,
  onSwitchDestination = null,
  onComplete = null,
  onCancel = null,
} = {}) {
  let state = null;
  // 复用的每帧输出帧对象（0 GC）
  const frame = {
    active: false,
    mode: null,
    phase: 'idle',
    progress: 0,
    phaseProgress: 0,
    fovBoost: 0,
    tunnelIntensity: 0,
    shockGlow: 0,
    exitOffsetZ: 0,
    exitEntryOffsetZ: 0,
    bankRad: 0,
    accentHex: '#78d8ff',
    label: '',
    etaSec: 0,
    destination: null,
    departure: 0,
    reducedMotion: false,
  };

  function resetFrame() {
    frame.active = false;
    frame.mode = null;
    frame.phase = 'idle';
    frame.progress = 0;
    frame.phaseProgress = 0;
    frame.fovBoost = 0;
    frame.tunnelIntensity = 0;
    frame.shockGlow = 0;
    frame.exitOffsetZ = 0;
    frame.exitEntryOffsetZ = 0;
    frame.bankRad = 0;
    frame.label = '';
    frame.etaSec = 0;
    frame.destination = null;
    frame.departure = 0;
    frame.reducedMotion = false;
  }

  function start(destination, { mode = 'intra', reducedMotion = false } = {}) {
    if (state || !destination || typeof destination !== 'object') return false;
    const resolvedMode = mode === 'interstellar' ? 'interstellar' : 'intra';
    const timing = reducedMotion ? PHASE_TIMINGS.reduced : PHASE_TIMINGS[resolvedMode];
    const totalDuration = timing.charge + timing.streak + timing.exit;

    state = {
      mode: resolvedMode,
      destination,
      reducedMotion: Boolean(reducedMotion),
      timing,
      totalDuration,
      elapsed: 0,
      prewarmed: false,
      switched: false,
    };

    frame.reducedMotion = state.reducedMotion;
    frame.active = true;
    frame.mode = resolvedMode;
    frame.phase = 'charging';
    frame.progress = 0;
    frame.phaseProgress = 0;
    frame.accentHex = destination.accentHex || '#78d8ff';
    frame.label = `${resolvedMode === 'interstellar' ? '系外跃迁' : '系内跃迁'} · ${destination.name || destination.id || ''}`;
    frame.etaSec = totalDuration;
    frame.destination = destination;
    return true;
  }

  function cancel() {
    if (!state) return false;
    const prev = state.destination;
    state = null;
    resetFrame();
    onCancel?.(prev);
    return true;
  }

  function step(dt) {
    if (!state) return frame;
    // Count a cold link stall against the ongoing charge, never against
    // the following flight. Keep the first frame and the braking act intact.
    const charging = state.prewarmed && state.mode === 'intra' && !state.reducedMotion
      && state.elapsed < state.timing.charge;
    const limit = charging && dt > .25 ? state.timing.charge - state.elapsed : .25;
    const safeDt = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), limit);
    state.elapsed += safeDt;

    const { charge, streak, exit } = state.timing;
    const t = state.elapsed;
    const total = state.totalDuration;
    frame.active = true;
    frame.progress = clamp01(t / total);
    frame.etaSec = Math.max(0, total - t);
    const local = state.mode === 'intra';
    const cinematic = local && !state.reducedMotion;
    const intraBoostSpan = charge + streak;
    const intraBoostU = clamp01(t / Math.max(0.001, intraBoostSpan));
    // 连续光滑的高推力速度包络：前段加速推背（0 -> 1），交接点不断层，后段平顺制动（1 -> 0）
    if (cinematic) {
      // 起步即有力推进（0.18 线性 + 0.82 二次加速），消除前 0.5s 呆滞感，让目标从第一帧就迎面冲来
      frame.departure = clamp01(0.18 * intraBoostU + 0.82 * intraBoostU * intraBoostU);
    }

    if (t < charge) {
      // 第 1 幕：系内为连续引擎点火加速（同步后台预热材质）；系外为超空间充能
      const p = clamp01(t / charge);
      frame.phase = 'charging';
      frame.phaseProgress = p;
      if (!state.prewarmed) {
        state.prewarmed = true;
        onPrewarm?.(state.destination, state.mode);
      }
      const curve = state.reducedMotion ? easeInQuad(p) : p * p * (3 - 2 * p);
      if (cinematic) {
        const accelEnv = Math.sin(intraBoostU * Math.PI * 0.5);
        frame.fovBoost = 25 * accelEnv * accelEnv;
        frame.tunnelIntensity = Math.pow(accelEnv, 1.15);
        frame.shockGlow = 0.82 * Math.pow(accelEnv, 1.1);
        frame.bankRad = Math.sin(intraBoostU * Math.PI) * 0.042;
      } else {
        frame.fovBoost = (state.reducedMotion ? 2 : 12) * curve;
        frame.tunnelIntensity = 0.28 * curve;
        frame.shockGlow = 0.72 * curve;
        frame.bankRad = state.reducedMotion ? 0 : Math.sin(p * Math.PI) * 0.05;
      }
      frame.exitOffsetZ = 0;
      frame.exitEntryOffsetZ = 0;
    } else if (t < charge + streak) {
      // 第 2 幕：系内为全推力高速冲向目标（无隧道/无撕裂）；系外为超空间流光穿行
      const p = clamp01((t - charge) / streak);
      frame.phase = 'streaking';
      frame.phaseProgress = p;
      if (!state.prewarmed) {
        state.prewarmed = true;
        onPrewarm?.(state.destination, state.mode);
      }
      if (!local && !state.switched && p >= 0.56) {
        state.switched = true;
        onSwitchDestination?.(state.destination, state.mode);
      }
      const cruise = Math.sin(p * Math.PI) ** 2;
      frame.fovBoost = state.reducedMotion ? 2 + 2 * cruise : 12 + 10 * cruise;
      frame.tunnelIntensity = state.reducedMotion ? 0.35 : 1.0;
      frame.shockGlow = 0.95;
      frame.bankRad = state.reducedMotion ? 0 : Math.sin(p * Math.PI * 2) * 0.07;
      if (cinematic) {
        const accelEnv = Math.sin(intraBoostU * Math.PI * 0.5);
        frame.fovBoost = 25 * accelEnv * accelEnv + 3.0 * Math.sin(p * Math.PI);
        frame.tunnelIntensity = Math.pow(accelEnv, 1.15);
        frame.shockGlow = 0.82 * Math.pow(accelEnv, 1.1) + 0.14 * Math.sin(p * Math.PI);
        frame.bankRad = Math.sin(intraBoostU * Math.PI) * 0.042;
      }
      // Set the new chart back while the deep field fully covers the switch.
      // Previously the camera jumped backwards at the start of braking.
      frame.exitEntryOffsetZ = !local && !state.reducedMotion ? 124 : 0;
      frame.exitOffsetZ = state.switched ? frame.exitEntryOffsetZ : 0;
    } else if (t < total) {
      // 第 3 幕：三次方宏大近轨减速制动（系内零折射无痕衔接入轨，系外破空落入目标星系）
      const p = clamp01((t - charge - streak) / exit);
      frame.phase = 'exit';
      frame.phaseProgress = p;
      if (!state.switched) {
        state.switched = true;
        onSwitchDestination?.(state.destination, state.mode);
      }
      const decel = 1 - easeOutCubic(p);
      frame.fovBoost = (state.reducedMotion ? 2 : 12) * decel;
      frame.tunnelIntensity = decel * 0.75;
      frame.shockGlow = decel * 0.6;
      frame.exitOffsetZ = (state.reducedMotion ? 16 : 124) * Math.pow(decel, 1.35);
      frame.exitEntryOffsetZ = state.reducedMotion ? 16 : 124;
      frame.bankRad = state.reducedMotion ? 0 : Math.sin(p * Math.PI) * decel * 0.06;
      if (cinematic) {
        const distance = state.destination.isMoon ? 450 : state.destination.isStar ? 700 : 600;
        frame.exitOffsetZ = distance * decel;
        frame.exitEntryOffsetZ = distance;
        frame.fovBoost = 25 * decel - 1.5 * Math.sin(Math.PI * p) ** 4;
        frame.tunnelIntensity = decel;
        frame.shockGlow = 0.82 * decel;
        frame.bankRad = Math.sin(10 * p) * decel * 0.018;
      }
    } else {
      // 抵达终点
      if (!state.switched) {
        state.switched = true;
        onSwitchDestination?.(state.destination, state.mode);
      }
      const doneDest = state.destination;
      const doneMode = state.mode;
      state = null;
      resetFrame();
      onComplete?.(doneDest, doneMode);
    }
    if (local && frame.reducedMotion) {
      frame.exitOffsetZ = frame.exitEntryOffsetZ = frame.fovBoost = frame.shockGlow = frame.tunnelIntensity = 0;
    }
    return frame;
  }

  return {
    start,
    cancel,
    step,
    isActive: () => Boolean(state),
    getSnapshot: () => ({ ...frame }),
  };
}
