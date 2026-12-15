import { guideStrokes } from './elysanthem-transit.js';
import { harbourPoint, harbourScale, pierAngles } from './harbour.js';
/**
 * 太空城市空港立体交通系统（Spaceport Traffic System）
 *
 * 在阿特拉斯太空城市周边打造“数百艘各类星际飞船进出空港泊位与高空立体航道川流不息”的宏伟景象。
 * 性能严格控制：
 *   - 228 艘飞船（48 重型货轮 + 84 白玉客运穿梭舰 + 96 三角翼高速快艇）
 *   - 6 个飞船 InstancedMesh（3 舰体 + 3 发光引擎尾焰/航灯）+ 1 个 12 泊位引导弧 InstancedMesh
 *   - 全部矩阵/向量/四元数计算复用闭包级临时对象，update(dt, elapsed) 每帧 0 GC 分配
 */

import { collectorMaterial, portColor } from './elysanthem-design.js';
import { mergeBufferGeos } from './ring-architecture.js';

const TAU = Math.PI * 2;

// 飞船行为阶段常量
const PHASE_APPROACH = 0; // 从外部航点沿贝塞尔曲线进港并减速对准
const PHASE_DOCKING = 1;  // 对准泊位并平稳停靠滑入
const PHASE_DOCKED = 2;   // 泊位悬停装卸（3–8 秒，尾焰减弱）
const PHASE_DEPART = 3;   // 离泊加速出港飞往下一个外部航点
const PHASE_HIGHWAY = 4;  // 高空立体航道川流往返（星门 ↔ 太空城 ↔ 生态母港 ↔ 都市星）

function createSeededRng(seedStart = 202607) {
  let seed = seedStart >>> 0;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function toVec3(THREE, input, fallback) {
  if (!input) return new THREE.Vector3(fallback[0], fallback[1], fallback[2]);
  if (Array.isArray(input)) {
    return new THREE.Vector3(
      Number.isFinite(input[0]) ? input[0] : fallback[0],
      Number.isFinite(input[1]) ? input[1] : fallback[1],
      Number.isFinite(input[2]) ? input[2] : fallback[2],
    );
  }
  return new THREE.Vector3(
    Number.isFinite(input.x) ? input.x : fallback[0],
    Number.isFinite(input.y) ? input.y : fallback[1],
    Number.isFinite(input.z) ? input.z : fallback[2],
  );
}

/**
 * 构建 3 类飞船的舰体与引擎尾焰几何体（均朝向 +Z，上方 +Y）
 */
function buildShipGeometries(THREE) {
  // Keep three instanced hulls and three engine batches. Section colours travel
  // with the vertices, so adding an inset canopy doesn't cost another draw.
  function craft(length, width, height, sweep, twin) {
    const xyz = [], colors = [], triangles = [], exhaust = [];
    const steps = 9, sides = 12;
    const pearl = portColor('PearlSilk'), glass = portColor('AzureGlass'), gold = portColor('GoldFrame');
    function hull(offset, halfWidth, halfHeight, scale, shift, wing) {
      const base = xyz.length / 3;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const profile = Math.sin(Math.PI * t) ** .62 * (1.3 - .65 * t);
        for (let j = 0; j < sides; j++) {
          const angle = TAU * j / sides;
          const x = Math.cos(angle) * profile;
          const y = Math.sin(angle) * profile;
          xyz.push(offset + halfWidth * x, halfHeight * y + (wing ? .09 * x * x : 0),
            length * scale * (t - .5) + shift - sweep * x * x);
          const canopy = !wing && j >= 2 && j <= 4 && i > 3 && i < steps - 1;
          const trim = !wing && (j === 0 || j === 6) && i > 1 && i < steps - 1;
          colors.push(...(canopy ? glass : trim ? gold : pearl).toArray());
          if (i === 0) continue;
          const a = base + (i - 1) * sides + j, b = base + (i - 1) * sides + (j + 1) % sides;
          if (i > 1) triangles.push(a, b, a + sides);
          if (i < steps) triangles.push(b, b + sides, a + sides);
        }
      }
    }
    for (const x of twin ? [-.69, .69] : [0]) {
      hull(x, width, height, 1, 0, false);
      const jet = new THREE.SphereGeometry(height * .55, 6, 4);
      jet.scale(1, .7, 2.6);
      jet.translate(x, 0, -.48 * length);
      exhaust.push(jet);
    }
    const liner = !twin && length > 2;
    hull(0, twin ? 1.32 : width * (liner ? 2.15 : 3.2), height * .32,
      twin ? .52 : liner ? .43 : .7, -.04 * length, true);
    const body = new THREE.BufferGeometry();
    body.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    body.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    body.setIndex(triangles);
    body.computeVertexNormals();
    const glow = mergeBufferGeos(THREE, exhaust);
    for (const g of exhaust) g.dispose();
    return { hull: body, glow };
  }
  return {
    freighter: craft(5.6, .42, .35, .36, true),
    liner: craft(3.4, .38, .3, .57, false),
    courier: craft(1.9, .28, .19, .48, false),
  };
}


/**
 * 三次贝塞尔曲线求值与切向量（写入预分配的 outPos / outTan，零 GC 分配）
 */
function evalCubicBezier(p0, p1, p2, p3, t, outPos, outTan) {
  const u = 1 - t;
  const uu = u * u;
  const uuu = uu * u;
  const tt = t * t;
  const ttt = tt * t;

  const b1 = 3 * uu * t;
  const b2 = 3 * u * tt;

  outPos.set(
    uuu * p0.x + b1 * p1.x + b2 * p2.x + ttt * p3.x,
    uuu * p0.y + b1 * p1.y + b2 * p2.y + ttt * p3.y,
    uuu * p0.z + b1 * p1.z + b2 * p2.z + ttt * p3.z,
  );

  // 一阶导数 B'(t) = 3(1-t)^2(p1-p0) + 6(1-t)t(p2-p1) + 3t^2(p3-p2)
  const d0 = 3 * uu;
  const d1 = 6 * u * t;
  const d2 = 3 * tt;

  outTan.set(
    d0 * (p1.x - p0.x) + d1 * (p2.x - p1.x) + d2 * (p3.x - p2.x),
    d0 * (p1.y - p0.y) + d1 * (p2.y - p1.y) + d2 * (p3.y - p2.y),
    d0 * (p1.z - p0.z) + d1 * (p2.z - p1.z) + d2 * (p3.z - p2.z),
  );
}

/**
 * 构建太空城市空港立体交通系统
 */
export function buildSpaceportTraffic(
  THREE,
  {
    orientation = new THREE.Quaternion(),
    stationPos = [-12, 5, -152],
    stargatePos = [120, 42, 165],
    ringCenter = [-260, 18, -35],
    ecumPos = [240, -28, -190],
  } = {},
) {
  const rng = createSeededRng(774913);
  const group = new THREE.Group();
  group.name = 'SpaceportTrafficGroup';

  const vStation = toVec3(THREE, stationPos, [-12, 5, -152]);
  const vStargate = toVec3(THREE, stargatePos, [120, 42, 165]);
  const vRing = toVec3(THREE, ringCenter, [-260, 18, -35]);
  const vEcum = toVec3(THREE, ecumPos, [240, -28, -190]);

  // -------------------------------------------------------------------------
  // Two external berths flank each service pier. Keep approaches outside
  // the porcelain hull and the local passenger/tug traffic on its inner face.
  const berths = [];
  for (const side of [-1, 1]) {
    for (const pier of pierAngles) {
      for (const offset of [-8, 8]) {
        const angle = pier + offset;
        const point = distance => harbourPoint(side, angle, distance)
          .multiplyScalar(harbourScale).applyQuaternion(orientation).add(vStation);
        const pos = point(3);
        const outward = point(4).sub(pos).normalize();
        const dir = outward.clone().negate();
        berths.push({
          index: berths.length, pos, dir, outward,
          approachPos: point(10), departPos: point(11),
          scale: side < 0 ? .96 : 1.15,
        });
      }
    }
  }
  const BERTH_COUNT = berths.length;

  // 12 个空港停泊引导弧（1 Draw Call）
  // Twin tapered lips at the fore and aft limits, with clear lateral exits.
  const berthGeo = guideStrokes(2.6, 1.45, Math.PI * .86, .052, 3.2);
  const berthMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const berthMesh = new THREE.InstancedMesh(berthGeo, berthMat, BERTH_COUNT);
  berthMesh.name = 'SpaceportBerthBeacons';
  berthMesh.frustumCulled = false;

  const initM = new THREE.Matrix4();
  const initQ = new THREE.Quaternion();
  const initS = new THREE.Vector3();
  const initZ = new THREE.Vector3(0, 0, 1);
  const initColor = new THREE.Color();

  for (let i = 0; i < BERTH_COUNT; i += 1) {
    const b = berths[i];
    initQ.setFromUnitVectors(initZ, b.dir);
    initS.set(b.scale, b.scale, b.scale);
    initM.compose(b.pos, initQ, initS);
    berthMesh.setMatrixAt(i, initM);
    // 香槟金与冰蓝交替信标，低调有层次
    initColor.copy(portColor(i % 2 === 0 ? 'GoldFrame' : 'PearlSilk'));
    berthMesh.setColorAt(i, initColor);
  }
  berthMesh.instanceMatrix.needsUpdate = true;
  if (berthMesh.instanceColor) berthMesh.instanceColor.needsUpdate = true;
  group.add(berthMesh);

  // -------------------------------------------------------------------------
  // 2. 构建外部深空/星门/生态母港/都市星航点池
  // -------------------------------------------------------------------------
  const externalPortals = [
    vStargate.clone(),
    vRing.clone(),
    vEcum.clone(),
    vStation.clone().add(new THREE.Vector3(-190, 62, -210)),
    vStation.clone().add(new THREE.Vector3(185, 48, -175)),
    vStation.clone().add(new THREE.Vector3(-140, -55, 195)),
    vStation.clone().add(new THREE.Vector3(150, -42, 130)),
    vStation.clone().add(new THREE.Vector3(0, 95, -260)),
  ];

  function pickPortalPoint(outVec, portalIdx, spread = 24) {
    const base = externalPortals[portalIdx % externalPortals.length];
    outVec.set(
      base.x + (rng() - 0.5) * spread * 2,
      base.y + (rng() - 0.5) * spread * 1.2,
      base.z + (rng() - 0.5) * spread * 2,
    );
  }

  // -------------------------------------------------------------------------
  // 3. 创建 3 类飞船的 6 个 InstancedMesh（共 228 艘）
  // -------------------------------------------------------------------------
  const geos = buildShipGeometries(THREE);

  const shipTypes = [
    {
      key: 'freighter',
      count: 48,
      hullGeo: geos.freighter.hull,
      glowGeo: geos.freighter.glow,
      speedBase: 14.5,
      scaleRange: [0.56, 0.74],
      dockDurRange: [5.0, 8.0],
    },
    {
      key: 'liner',
      count: 84,
      hullGeo: geos.liner.hull,
      glowGeo: geos.liner.glow,
      speedBase: 22.5,
      scaleRange: [0.52, 0.70],
      dockDurRange: [3.6, 6.4],
    },
    {
      key: 'courier',
      count: 96,
      hullGeo: geos.courier.hull,
      glowGeo: geos.courier.glow,
      speedBase: 32.0,
      scaleRange: [0.50, 0.72],
      dockDurRange: [3.0, 5.0],
    },
  ];

  const hullMat = collectorMaterial();
  const glowMat = new THREE.MeshBasicMaterial({
    color: portColor('CoreGlow'),
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const fleets = [];
  let totalShips = 0;

  // 高空立体航道端点对（星门 ↔ 太空城上空 ↔ 生态母港 ↔ 都市星）
  const stationHighA = vStation.clone().add(new THREE.Vector3(0, 42, 0));
  const stationHighB = vStation.clone().add(new THREE.Vector3(28, -32, 24));
  const highwayPairs = [
    [vStargate, stationHighA],
    [stationHighA, vRing],
    [vStargate, vRing],
    [vStargate, vEcum],
    [stationHighB, vEcum],
    [vRing, vEcum],
  ];

  for (const cfg of shipTypes) {
    const hullMesh = new THREE.InstancedMesh(cfg.hullGeo, hullMat, cfg.count);
    const glowMesh = new THREE.InstancedMesh(cfg.glowGeo, glowMat, cfg.count);
    hullMesh.name = `SpaceportShips_${cfg.key}_Hull`;
    glowMesh.name = `SpaceportShips_${cfg.key}_Glow`;
    hullMesh.frustumCulled = false;
    glowMesh.frustumCulled = false;

    const ships = [];
    const dockingCount = Math.round(cfg.count * 0.75); // ~75% 进出停靠泊位，~25% 高空航道

    for (let i = 0; i < cfg.count; i += 1) {
      // Preserve the seeded phase and route sequence used before the refit.
      const shade = .92 + .08 * rng();
      hullMesh.setColorAt(i, initColor.setScalar(shade));
      glowMesh.setColorAt(i, initColor.setScalar(.75 + .5 * rng()));

      const scale = cfg.scaleRange[0] + rng() * (cfg.scaleRange[1] - cfg.scaleRange[0]);
      const speed = cfg.speedBase * (0.82 + rng() * 0.36);
      const isDockingShip = i < dockingCount;

      const ship = {
        isDockingShip,
        phase: PHASE_HIGHWAY,
        t: rng(),
        duration: 12,
        scale,
        speed,
        berthIdx: (i + Math.floor(rng() * BERTH_COUNT)) % BERTH_COUNT,
        portalIdx: Math.floor(rng() * externalPortals.length),
        dockDurMin: cfg.dockDurRange[0],
        dockDurMax: cfg.dockDurRange[1],
        pulseOffset: rng() * TAU,
        bankStrength: (rng() - 0.5) * 0.28,
        // 预分配 4 个贝塞尔控制点，避免运行期分配
        p0: new THREE.Vector3(),
        p1: new THREE.Vector3(),
        p2: new THREE.Vector3(),
        p3: new THREE.Vector3(),
        highwayIdx: i % highwayPairs.length,
        highwayDir: i % 2 === 0 ? 1 : -1,
      };

      if (isDockingShip) {
        // 初始均匀分布在 4 个停靠循环阶段
        const rPhase = rng();
        if (rPhase < 0.34) {
          setupApproach(ship, berths, pickPortalPoint, rng);
        } else if (rPhase < 0.50) {
          setupDocking(ship, berths);
        } else if (rPhase < 0.68) {
          setupDocked(ship, berths, rng);
        } else {
          setupDepart(ship, berths, pickPortalPoint, rng);
        }
        ship.t = rng();
      } else {
        setupHighway(ship, highwayPairs, rng);
        ship.t = rng();
      }

      ships.push(ship);
    }

    hullMesh.instanceMatrix.needsUpdate = true;
    glowMesh.instanceMatrix.needsUpdate = true;
    if (hullMesh.instanceColor) hullMesh.instanceColor.needsUpdate = true;
    if (glowMesh.instanceColor) glowMesh.instanceColor.needsUpdate = true;

    group.add(hullMesh);
    group.add(glowMesh);

    fleets.push({
      key: cfg.key,
      hullMesh,
      glowMesh,
      ships,
    });
    totalShips += cfg.count;
  }

  // -------------------------------------------------------------------------
  // 状态机阶段配置（仅写入预分配的 ship.p0..p3，零 GC 分配）
  // -------------------------------------------------------------------------
  function setupApproach(ship, berthList, portalPicker, rand) {
    const berth = berthList[ship.berthIdx];
    ship.phase = PHASE_APPROACH;
    ship.t = 0;

    portalPicker(ship.p0, ship.portalIdx, 28);
    ship.p3.copy(berth.approachPos);

    // 控制点 1：从起点略向外高空弓起
    ship.p1.lerpVectors(ship.p0, ship.p3, 0.35);
    ship.p1.x += (rand() - 0.5) * 42;
    ship.p1.y += (rand() - 0.35) * 32;
    ship.p1.z += (rand() - 0.5) * 42;

    // 控制点 2：沿泊位进港反方向回退，确保平顺切入进港航线
    ship.p2.copy(berth.approachPos).addScaledVector(berth.dir, -28).addScaledVector(berth.outward, 14);

    const dist = ship.p0.distanceTo(ship.p3);
    ship.duration = Math.max(6.5, dist / ship.speed);
  }

  function setupDocking(ship, berthList) {
    const berth = berthList[ship.berthIdx];
    ship.phase = PHASE_DOCKING;
    ship.t = 0;
    ship.p0.copy(berth.approachPos);
    ship.p3.copy(berth.pos);
    ship.p1.copy(berth.approachPos).addScaledVector(berth.dir, 8);
    ship.p2.copy(berth.pos).addScaledVector(berth.dir, -8);
    ship.duration = Math.max(3.2, ship.p0.distanceTo(ship.p3) / (ship.speed * 0.45));
  }

  function setupDocked(ship, berthList, rand) {
    const berth = berthList[ship.berthIdx];
    ship.phase = PHASE_DOCKED;
    ship.t = 0;
    ship.p0.copy(berth.pos);
    ship.p3.copy(berth.pos);
    ship.duration = ship.dockDurMin + rand() * (ship.dockDurMax - ship.dockDurMin);
  }

  function setupDepart(ship, berthList, portalPicker, rand) {
    const berth = berthList[ship.berthIdx];
    ship.phase = PHASE_DEPART;
    ship.t = 0;

    // 选择新的外部目标航点
    ship.portalIdx = (ship.portalIdx + 1 + Math.floor(rand() * (externalPortals.length - 1))) % externalPortals.length;

    ship.p0.copy(berth.pos);
    portalPicker(ship.p3, ship.portalIdx, 30);

    // 控制点 1：沿泊位离泊方向平稳加速驶出
    ship.p1.copy(berth.departPos);

    // 控制点 2：中后段立体弧线爬升
    ship.p2.lerpVectors(ship.p1, ship.p3, 0.58);
    ship.p2.x += (rand() - 0.5) * 46;
    ship.p2.y += (rand() - 0.3) * 34;
    ship.p2.z += (rand() - 0.5) * 46;

    const dist = ship.p0.distanceTo(ship.p3);
    ship.duration = Math.max(6.0, dist / (ship.speed * 1.08));
  }

  function setupHighway(ship, pairs, rand) {
    ship.phase = PHASE_HIGHWAY;
    ship.t = 0;
    const pair = pairs[ship.highwayIdx % pairs.length];
    const startPt = ship.highwayDir > 0 ? pair[0] : pair[1];
    const endPt = ship.highwayDir > 0 ? pair[1] : pair[0];

    // 立体车道偏移，避免同航道飞船重合
    const laneX = (rand() - 0.5) * 36;
    const laneY = (rand() - 0.5) * 26;
    const laneZ = (rand() - 0.5) * 36;

    ship.p0.set(startPt.x + laneX, startPt.y + laneY, startPt.z + laneZ);
    ship.p3.set(endPt.x + laneX, endPt.y + laneY, endPt.z + laneZ);

    const arcLift = (rand() - 0.35) * 48;
    const arcSide = (rand() - 0.5) * 52;
    ship.p1.lerpVectors(ship.p0, ship.p3, 0.33);
    ship.p1.x += arcSide;
    ship.p1.y += arcLift;

    ship.p2.lerpVectors(ship.p0, ship.p3, 0.67);
    ship.p2.x -= arcSide * 0.6;
    ship.p2.y += arcLift * 0.8;

    const dist = ship.p0.distanceTo(ship.p3);
    ship.duration = Math.max(9.0, dist / (ship.speed * 1.18));
  }

  // -------------------------------------------------------------------------
  // 4. 复用模块/闭包级临时对象，update(dt, elapsed) 每帧 0 GC 分配
  // -------------------------------------------------------------------------
  const _v0 = new THREE.Vector3();
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _zAxis = new THREE.Vector3(0, 0, 1);
  const _q = new THREE.Quaternion();
  const _qBank = new THREE.Quaternion();
  const _m = new THREE.Matrix4();
  const _s = new THREE.Vector3();

  function update(dt, elapsed = 0) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.12);

    for (let f = 0; f < fleets.length; f += 1) {
      const fleet = fleets[f];
      const ships = fleet.ships;
      const hullMesh = fleet.hullMesh;
      const glowMesh = fleet.glowMesh;

      for (let i = 0; i < ships.length; i += 1) {
        const ship = ships[i];
        ship.t += safeDt / ship.duration;

        // 阶段流转
        if (ship.t >= 1.0) {
          if (ship.isDockingShip) {
            if (ship.phase === PHASE_APPROACH) {
              setupDocking(ship, berths);
            } else if (ship.phase === PHASE_DOCKING) {
              setupDocked(ship, berths, rng);
            } else if (ship.phase === PHASE_DOCKED) {
              setupDepart(ship, berths, pickPortalPoint, rng);
            } else {
              // 离港后换一个新泊位再次进港
              ship.berthIdx = (ship.berthIdx + 1 + Math.floor(rng() * (BERTH_COUNT - 1))) % BERTH_COUNT;
              setupApproach(ship, berths, pickPortalPoint, rng);
            }
          } else {
            ship.highwayDir *= -1;
            if (rng() < 0.35) {
              ship.highwayIdx = (ship.highwayIdx + 1) % highwayPairs.length;
            }
            setupHighway(ship, highwayPairs, rng);
          }
        }

        const tRaw = ship.t < 0 ? 0 : ship.t > 1 ? 1 : ship.t;
        let glowZ = 1.0;
        let bankAngle = 0.0;

        if (ship.phase === PHASE_DOCKED) {
          // 停靠悬停装卸：微弱呼吸悬浮，尾焰收至待机微光
          const berth = berths[ship.berthIdx];
          const hover = Math.sin(elapsed * 1.8 + ship.pulseOffset) * 0.16;
          _v0.copy(berth.pos);
          _v0.y += hover;
          _v1.copy(berth.dir);
          glowZ = 0.18 + 0.05 * Math.sin(elapsed * 4.5 + ship.pulseOffset);
        } else if (ship.phase === PHASE_DOCKING) {
          // 减速缓动滑入泊位（ease-out cubic）
          const u = 1 - tRaw;
          const eased = 1 - u * u * u;
          evalCubicBezier(ship.p0, ship.p1, ship.p2, ship.p3, eased, _v0, _v1);
          const berth = berths[ship.berthIdx];
          // 末端朝向平滑收敛到泊位方向
          _v1.normalize().lerp(berth.dir, tRaw * tRaw).normalize();
          glowZ = 0.72 * (1 - tRaw) + 0.22 * tRaw;
        } else if (ship.phase === PHASE_APPROACH) {
          // 进港前快后慢（轻微 ease-out）
          const eased = tRaw * (1.25 - 0.25 * tRaw);
          evalCubicBezier(ship.p0, ship.p1, ship.p2, ship.p3, eased, _v0, _v1);
          glowZ = 1.15 - 0.42 * tRaw + 0.08 * Math.sin(elapsed * 7.0 + ship.pulseOffset);
          bankAngle = Math.sin(tRaw * Math.PI) * ship.bankStrength;
        } else if (ship.phase === PHASE_DEPART) {
          // 离泊由慢加速出港（ease-in quadratic 混合）
          const eased = tRaw * (0.35 + 0.65 * tRaw);
          evalCubicBezier(ship.p0, ship.p1, ship.p2, ship.p3, eased, _v0, _v1);
          glowZ = 0.45 + 0.95 * Math.sin(tRaw * Math.PI * 0.85) + 0.1 * Math.sin(elapsed * 8.0 + ship.pulseOffset);
          bankAngle = Math.sin(tRaw * Math.PI) * ship.bankStrength;
        } else {
          // 高空立体航道高速巡航
          evalCubicBezier(ship.p0, ship.p1, ship.p2, ship.p3, tRaw, _v0, _v1);
          glowZ = 1.12 + 0.12 * Math.sin(elapsed * 6.5 + ship.pulseOffset);
          bankAngle = Math.sin(tRaw * Math.PI) * ship.bankStrength * 0.8;
        }

        // 计算姿态四元数（朝向 +Z 对齐速度切线方向 + 机身轻倾）
        const tanLenSq = _v1.lengthSq();
        if (tanLenSq > 1e-8) {
          _v1.multiplyScalar(1 / Math.sqrt(tanLenSq));
        } else {
          _v1.set(0, 0, 1);
        }

        // 防止与 -Z 反向共线导致的奇异四元数
        if (_v1.z < -0.9999) {
          _q.set(0, 1, 0, 0);
        } else {
          _q.setFromUnitVectors(_zAxis, _v1);
        }

        if (bankAngle !== 0) {
          _qBank.setFromAxisAngle(_zAxis, bankAngle);
          _q.multiply(_qBank);
        }

        // 写入舰体矩阵
        _s.set(ship.scale, ship.scale, ship.scale);
        _m.compose(_v0, _q, _s);
        hullMesh.setMatrixAt(i, _m);

        // 写入引擎尾焰矩阵（尾焰长度随推进状态动态伸缩）
        _s.set(ship.scale, ship.scale, ship.scale * glowZ);
        _m.compose(_v0, _q, _s);
        glowMesh.setMatrixAt(i, _m);
      }

      hullMesh.instanceMatrix.needsUpdate = true;
      glowMesh.instanceMatrix.needsUpdate = true;
    }

    // 泊位信标轻微呼吸透明度（无堆分配）
    berthMat.opacity = 0.24 + 0.07 * Math.sin(elapsed * 1.4);
  }

  // 初始化时预跑一帧，确保首帧矩阵即刻就位
  update(0, 0);

  return {
    group,
    update,
    stats: {
      totalShips,
      drawCalls: fleets.length * 2 + 1, // 6 个飞船/尾焰 InstancedMesh + 1 个泊位引导弧 InstancedMesh
      berthCount: BERTH_COUNT,
    },
  };
}
