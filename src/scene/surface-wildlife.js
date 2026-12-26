/**
 * 行星地表差异化自主群落控制器（Surface Wildlife & Solar Autonomous Units）
 *
 * 严格区分太阳系与系外星系科学设定：
 * - 太阳系内所有行星与卫星（水星/金星/地球/月球/火星/木星系/土星系/天王星系/海王星系等）：
 *   严格 0 外星怪，仅部署 ELYSANTHEM 双弧风格人造科研单位（自主勘测浮游艇 + 自动地质勘测机）；
 * - 系外恒星系天体（比邻星 / TRAPPIST-1 / 天狼星 / 织女星 / 船底座及程序生成系外行星）：
 *   大气/冰封/火山/宜居世界部署原生外星生物（极光浮伞水母 Glider + 晶簇三足行者 Strider），
 *   系外纯真空死星则仍保持科学理性，仅部署人造自主勘测浮游艇。
 * 零外部贴图、零每帧对象分配（0 GC），完整支持 reduced 减弱动态模式。
 */
import * as THREE from 'three';
import { EDMUNDS_HIGH_DESERT } from './edmunds-desert.js';
import { isSolarSystemWorld } from '../aurora-survey.js';
import { createAuroraFauna } from './aurora-fauna.js';

function hashStr(str) {
  let h = 2166136261;
  for (const ch of String(str ?? '')) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

/**
 * 按「太阳系 vs 系外星系」与行星生态生成确定性巡航单位清单：
 * - 太阳系世界一律仅含人造种类（'solar-drone' / 'solar-rover'）；
 * - 系外星系有大气/冰壳世界含外星原生生物（'glider' / 'strider'）。
 */
export function resolveWildlifeRoster(biome, seedOrTarget = '') {
  const accent = biome?.crystalColor || '#68f2ff';
  // The Earth landing garden is a quiet human settlement. Keep its sightline
  // free of the earlier long-legged survey machines. Mars and exoplanets keep
  // their own ecology rules below.
  if (biome?.name === 'earth-alpine') return [];
  // 1) 太阳系天体：严格禁止外星生物，仅部署人造勘测物体
  if (isSolarSystemWorld(seedOrTarget)) {
    return [
      { kind: 'solar-drone', artificial: true, label: '自主勘测浮游艇 Alpha', homeX: 15.8, homeZ: -4.0, orbitR: 4.8, speed: 0.25, accent },
      { kind: 'solar-rover', artificial: true, label: '自动地质勘测机 Beta', homeX: -14.2, homeZ: -18.2, orbitR: 4.6, speed: -0.18, accent },
      { kind: 'solar-drone', artificial: true, label: '高空气象遥测艇 Gamma', homeX: 3.2, homeZ: -31.2, orbitR: 5.0, speed: 0.21, accent },
    ];
  }
  // 2) 系外无大气死星和埃德蒙兹荒漠前哨保留两艘自主勘测艇。
  if (biome === EDMUNDS_HIGH_DESERT || (biome?.airless && biome?.floraStyle !== 'crystal-blades')) {
    return [
      { kind: 'solar-drone', artificial: true, label: '深空自主勘测艇 Alpha', homeX: 16, homeZ: -3.5, orbitR: 4.5, speed: 0.28, accent },
      { kind: 'solar-drone', artificial: true, label: '深空自主勘测艇 Beta', homeX: -15, homeZ: -17, orbitR: 5.2, speed: -0.24, accent },
    ];
  }
  // 3) 系外火山/峡谷岩质世界：偏重晶簇三足行者 + 热流浮伞水母
  if (biome?.lavaVeins || biome?.floraStyle === 'obsidian-spires' || biome?.floraStyle === 'martian-canyon') {
    return [
      { kind: 'strider', artificial: false, label: '晶簇三足行者', homeX: 15.5, homeZ: -4.2, orbitR: 5.4, speed: 0.26, accent: biome?.crystalColor || '#ffb454' },
      { kind: 'strider', artificial: false, label: '荒原巡步兽', homeX: -14.2, homeZ: -18.5, orbitR: 4.8, speed: -0.22, accent: '#f5a54a' },
      { kind: 'glider', artificial: false, label: '热流浮伞水母', homeX: 2.5, homeZ: -31.5, orbitR: 5.0, speed: 0.21, accent },
    ];
  }
  // 4) 系外冰晶/温带/宜居生态世界：极光浮伞水母 + 冰脊三足行者
  return [
    { kind: 'glider', artificial: false, label: '极光浮伞水母', homeX: 15.2, homeZ: -4.8, orbitR: 5.2, speed: 0.24, accent },
    { kind: 'glider', artificial: false, label: '星羽浮灯水母', homeX: -14.8, homeZ: -17.6, orbitR: 4.6, speed: -0.20, accent: '#8ef6e4' },
    { kind: 'strider', artificial: false, label: '冰脊三足行者', homeX: 4.2, homeZ: -31.0, orbitR: 5.5, speed: 0.25, accent },
  ];
}

export function createSurfaceWildlife(seed, biome, terrainHeight) {
  const group = new THREE.Group();
  group.name = 'surface-wildlife';
  const h = hashStr(seed);
  const roster = resolveWildlifeRoster(biome, seed);
  const entities = roster.map((spec, idx) => {
    const node = createAuroraFauna(spec.kind, { accentColor: spec.accent });
    const phase = ((h >>> (idx * 5)) % 360) * (Math.PI / 180);
    const x0 = spec.homeX + Math.cos(phase) * spec.orbitR;
    const z0 = spec.homeZ + Math.sin(phase) * spec.orbitR;
    const y0 = terrainHeight(x0, z0, seed);
    node.position.set(x0, y0, z0);
    group.add(node);
    return {
      ...spec,
      node,
      phase,
      x: x0,
      z: z0,
      yaw: 0,
      alert: false,
      near: false,
      curiousBias: 0,
    };
  });

  function update(time, dt, player, { scanning = 0, playerSpeed = 0, reduced = false } = {}) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.12);
    const px = player?.x ?? 0;
    const pz = player?.z ?? 0;
    const low = (player?.altitude ?? 0) < 72;
    group.visible = low;
    if (!low) return;

    for (let i = 0; i < entities.length; i += 1) {
      const e = entities[i];
      const angle = e.phase + (reduced ? 0 : time * e.speed);
      let targetX = e.homeX + Math.cos(angle) * e.orbitR;
      let targetZ = e.homeZ + Math.sin(angle) * e.orbitR;

      const dxP = px - e.x;
      const dzP = pz - e.z;
      const distP = Math.hypot(dxP, dzP);
      e.near = distP < 14;
      e.alert = false;

      if (e.kind === 'glider' || e.kind === 'solar-drone') {
        // 好奇趋近 / 自主遥测伴近：玩家走近 15m 内时温柔靠近至安全观测距离
        if (distP > 5.5 && distP < 15.5) {
          e.curiousBias = Math.min(1, e.curiousBias + safeDt * 1.4);
          targetX = e.x + (dxP / distP) * Math.min(2.6, distP - 5.2);
          targetZ = e.z + (dzP / distP) * Math.min(2.6, distP - 5.2);
        } else {
          e.curiousBias = Math.max(0, e.curiousBias - safeDt * 0.9);
        }
      } else if (e.kind === 'strider' || e.kind === 'solar-rover') {
        // 系外三足行者警觉回避 / 太阳系地质勘测机遇高速接近平稳礼让侧避
        if (distP < 9.2 && playerSpeed > 5.2 && distP > 0.01) {
          e.alert = true;
          const awayX = -dxP / distP;
          const awayZ = -dzP / distP;
          const sideX = -awayZ * 0.45;
          const sideZ = awayX * 0.45;
          targetX = e.x + (awayX + sideX) * 4.5;
          targetZ = e.z + (awayZ + sideZ) * 4.5;
        }
      }

      const stepGain = reduced ? 1 : 1 - Math.exp(-safeDt * (e.alert ? 4.8 : 2.2));
      const moveX = (targetX - e.x) * stepGain;
      const moveZ = (targetZ - e.z) * stepGain;
      e.x += moveX;
      e.z += moveZ;

      const groundY = terrainHeight(e.x, e.z, seed);
      e.node.position.set(e.x, groundY, e.z);

      const moveLen = Math.hypot(moveX, moveZ);
      if (moveLen > 1e-4) {
        const aimYaw = Math.atan2(moveX, moveZ);
        const diff = Math.atan2(Math.sin(aimYaw - e.yaw), Math.cos(aimYaw - e.yaw));
        e.yaw += diff * (reduced ? 1 : 1 - Math.exp(-safeDt * 8));
        e.node.rotation.y = e.yaw;
      }

      e.node.userData.animate?.({
        time,
        dt: safeDt,
        bonded: e.curiousBias > 0.6,
        scanning,
        near: e.near,
        alert: e.alert,
        reduced,
      });
    }
  }

  return { group, entities, update };
}
