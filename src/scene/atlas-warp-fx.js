import * as THREE from 'three';
import { advanceWarpDust, createWarpDust, stellarDrive } from './warp-dust.js';
import { WarpCosmosField } from '../explore/warp-cosmos.js';
import { createWarpExitRing, advanceExitRing, disposeExitRing } from './warp-exit-ring.js';
import { applySignature, warpSignature } from './warp-signatures.js';
import { createCosmicCruiser } from './cosmic-cruiser.js';
import { fitChaseHull, projectedHullScale } from './flight-framing.js';

// Match the last chart projection. Interpolate in log scale so small moons
// don't double in size on the first orbit frame. The dolly still brakes in 3D.
export function orbitArrivalScale(angular, offset, radius, depth, progress) {
  const start = THREE.MathUtils.clamp(angular * offset / Math.max(1, radius - angular * depth), 0.0001, 1);
  return start ** ((1 - progress) ** 3);
}

// Three's compile() submits links but leaves uniform and attribute discovery
// until the first draw. Resolve ready interfaces before destination work can
// get ahead of the flight effects on the driver's command queue.
function primeMaterial(renderer, material) {
  const program = renderer.properties.get(material).currentProgram;
  if (program?.program && program.isReady()) program.getUniforms();
}

function createSpeedFieldPass(local=false) {
  const bolts = createWarpDust(THREE);
  const boltMat = bolts.material;
  const { uTravel, uAccent } = boltMat.uniforms;

  const fxScene = new THREE.Scene();
  fxScene.add(bolts);
  const localWave = local ? createWarpExitRing() : null;
  if (localWave) fxScene.add(localWave);
  const fxCamera = new THREE.PerspectiveCamera(58, 16 / 9, 0.2, 420);

  let lastProgress = -1;

  function stepBolts(frame, dtSeconds) {
    const speedEnv = frame.tunnelIntensity || 0;
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0
      ? Math.min(0.05, dtSeconds)
      : (lastProgress >= 0 ? Math.max(0, Math.min(0.05, (frame.progress - lastProgress) * 2.4)) : 0.016);
    lastProgress = frame.progress;

    advanceWarpDust(bolts, dt, speedEnv);
    if (localWave) advanceExitRing(localWave, frame.phase === 'exit' ? frame.phaseProgress : 0,
      fxCamera.aspect, boltMat.uniforms, true);
  }

  return {
    field: boltMat.uniforms,
    syncCamera(camera) {
      if (!camera) return;
      if (fxCamera.fov !== camera.fov || fxCamera.aspect !== camera.aspect) {
        fxCamera.fov = camera.fov;
        fxCamera.aspect = camera.aspect;
        fxCamera.updateProjectionMatrix();
      }
    },
    stepBolts,
    warm(renderer) {
      renderer.compile(fxScene, fxCamera);
    },
    prime(renderer) {
      primeMaterial(renderer, boltMat);
    },
    draw(renderer, frame) {
      const speedEnv = Math.max(0, Math.min(1, frame.tunnelIntensity || 0));
      if ((!bolts.visible || speedEnv <= 0.02) && !localWave?.visible) return;

      const clear = renderer.autoClear;
      renderer.autoClear = false;
      try {
        renderer.render(fxScene, fxCamera);
      } finally {
        renderer.autoClear = clear;
      }
    },
    reset(accent = 0x92ccff, systemId) {
      lastProgress = -1;
      applySignature(boltMat.uniforms,warpSignature(systemId));
      boltMat.uniforms.uRelease.value = 0;
      if (localWave) localWave.visible = false;
      uTravel.value = 0;
      uAccent.value.set(accent);
      advanceWarpDust(bolts, 0, 0);
    },
    dispose() {
      if (localWave) disposeExitRing(localWave);
      bolts.dispose();
      bolts.geometry.dispose();
      boltMat.dispose();
    },
  };
}

export function createIntraWarp() {
  const pass = createSpeedFieldPass(true);
  const points = Array.from({ length: 4 }, () => new THREE.Vector3());
  const course = new THREE.CatmullRomCurve3(points);
  const initial = new THREE.Quaternion(), attitude = new THREE.Quaternion();
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const anchor = new THREE.Vector3(), travel = new THREE.Vector3();
  const ahead = new THREE.Vector3(), heading = new THREE.Vector3(), drift = new THREE.Vector3();
  const up = new THREE.Vector3(), horizon = new THREE.Vector3();
  const shipPos = new THREE.Vector3(), lateral = new THREE.Vector3(), dest = new THREE.Vector3();
  const skyView = new THREE.Quaternion(), inverse = new THREE.Quaternion();
  const sightline = new THREE.Vector3(), slide = new THREE.Vector3();
  const originPos = new THREE.Vector3(), obsPos = new THREE.Vector3(), obsDiff = new THREE.Vector3();
  const obsClosest = new THREE.Vector3(), pushVec = new THREE.Vector3(), samplePt = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const lookMat = new THREE.Matrix4();
  let target = null, startFov = 0, handoff = 0.026, bend = 0, radius = 0, joined = false;
  let departedFromOrigin = false;
  let approachLog = 0, logWeight = 0, chartNear = .1;
  course.arcLengthDivisions = 48;

  function resolveChartNode(data, body) {
    if (!data || !body) return { node: null, radius: 1 };
    const node = body.isStar
      ? data.sunCore
      : body.isMoon
        ? data.moonsAll?.find(m => m.id === body.id)?.model
        : data.planets?.find(p => p.body?.id === body.id)?.object;
    if (!node) return { node: null, radius: 1 };
    const planet = data.planets?.find(p => p.object === node);
    const surface = planet?.model ?? node;
    surface.getWorldScale(drift);
    const scaleX = Number.isFinite(drift.x) && drift.x > 0 ? drift.x : 1;
    const rawR = surface.geometry?.parameters?.radius ?? body.body?.radius ?? body.radius ?? (body.isStar ? 3.2 : 1);
    return { node, radius: Math.max(0.00001, rawR * scaleX) };
  }

  /**
   * 扫描太阳与沿途非起终点行星，若航线贴近或直穿某天体，则自动将弧线推离至安全外侧与黄道面斜上方，
   * 既杜绝穿模，又让被绕过的太阳与大行星在船舷两侧形成震撼 3D 视差掠过。
   */
  function routeAroundObstacles(data, startPt, endPt, originNode, targetNode, span) {
    const obstacles = [];
    if (data?.sunCore && data.sunCore !== originNode && data.sunCore !== targetNode) {
      data.sunCore.getWorldScale(drift);
      const sr = (data.sunCore.geometry?.parameters?.radius ?? 3.2) * (drift.x > 0 ? drift.x : 1);
      obstacles.push({ node: data.sunCore, safeR: Math.max(6.5, sr * 2.5 + 3.5), isSun: true });
    }
    if (Array.isArray(data?.planets)) {
      for (const p of data.planets) {
        if (!p?.object || p.object === originNode || p.object === targetNode) continue;
        const surf = p.model ?? p.object;
        surf.getWorldScale(drift);
        const pr = (surf.geometry?.parameters?.radius ?? p.body?.radius ?? 1) * (drift.x > 0 ? drift.x : 1);
        obstacles.push({ node: p.object, safeR: Math.max(3.2, pr * 2.8 + 2.0), isSun: false });
      }
    }
    if (!obstacles.length) return;

    obsDiff.subVectors(endPt, startPt);
    const segLenSq = Math.max(1e-4, obsDiff.lengthSq());

    // 先检查基准连线附近最紧迫的障碍天体，决定默认弯折偏转方向（背离遮挡天体）
    let flipSide = 0;
    let worstClearance = Infinity;
    for (const obs of obstacles) {
      obs.node.getWorldPosition(obsPos);
      const u = THREE.MathUtils.clamp(pushVec.subVectors(obsPos, startPt).dot(obsDiff) / segLenSq, 0.08, 0.92);
      obsClosest.copy(startPt).addScaledVector(obsDiff, u);
      pushVec.subVectors(obsPos, obsClosest);
      const dist = pushVec.length();
      if (dist < obs.safeR * 1.8 && dist < worstClearance) {
        worstClearance = dist;
        const sideDot = pushVec.dot(lateral);
        // 障碍在 +lateral 一侧则向 -lateral 绕，反之亦然；正中阻挡（如直对太阳中心）则默认向 +lateral 绕
        flipSide = sideDot > 0.25 ? -1 : 1;
      }
    }
    if (flipSide < 0) {
      lateral.negate();
      horizon.crossVectors(lateral, travel).normalize();
    }

    // 迭代 3 轮对控制点 points[1] / points[2] 施加避障外推，确保采样曲线全程远离太阳与沿途行星
    const samples = [0.22, 0.35, 0.50, 0.65, 0.78];
    for (let iter = 0; iter < 3; iter += 1) {
      let pushed = false;
      for (const obs of obstacles) {
        obs.node.getWorldPosition(obsPos);
        let minDist = Infinity;
        let worstU = 0.5;
        for (const u of samples) {
          course.getPoint(u, samplePt);
          const d = samplePt.distanceTo(obsPos);
          if (d < minDist) {
            minDist = d;
            worstU = u;
          }
        }
        const needR = obs.safeR * (obs.isSun ? 1.25 : 1.15);
        if (minDist < needR) {
          course.getPoint(worstU, samplePt);
          pushVec.subVectors(samplePt, obsPos);
          if (pushVec.lengthSq() < 0.01) {
            pushVec.copy(lateral).addScaledVector(horizon, 0.38).normalize();
          } else {
            // 叠加一点黄道面外侧抬升，让绕飞轨迹呈现优雅 3D 立体弧度
            pushVec.normalize().addScaledVector(horizon, 0.28).normalize();
          }
          const delta = Math.min(span * 0.42, (needR - minDist) * 1.45 + (obs.isSun ? 2.4 : 1.2));
          const w1 = worstU <= 0.5 ? 1.0 : 0.45;
          const w2 = worstU >= 0.5 ? 1.0 : 0.45;
          points[1].addScaledVector(pushVec, delta * w1);
          points[2].addScaledVector(pushVec, delta * w2);
          pushed = true;
        }
      }
      if (!pushed) break;
      course.updateArcLengths();
    }
  }

  function begin(camera, data, body) {
    initial.copy(camera.quaternion);
    skyView.copy(initial);
    joined = false;
    departedFromOrigin = false;
    pass.reset(body?.accentHex, body?.systemId ?? data.systemSpec?.id);
    sightline.set(0, 0, -1);
    startFov = camera.fov;
    chartNear = camera.near;

    const resolvedTarget = resolveChartNode(data, body);
    target = resolvedTarget.node;
    radius = resolvedTarget.radius;
    points[0].copy(camera.position);
    handoff = 0.026;
    bend = 0;

    if (target) {
      target.getWorldPosition(anchor);
      const resolvedOrigin = body?.originBody ? resolveChartNode(data, body.originBody) : { node: null, radius: 1 };
      const originNode = resolvedOrigin.node && resolvedOrigin.node !== target ? resolvedOrigin.node : null;

      // 当从上一颗天体近轨连续跃迁（第 2..N 颗天体）时：从出发天体近旁起飞，先朝出发天体侧翼望出再流畅转向新目标
      if (originNode) {
        originNode.getWorldPosition(originPos);
        travel.subVectors(anchor, originPos);
        const rawDist = travel.length();
        if (rawDist > 0.01) {
          travel.divideScalar(rawDist);
          lateral.crossVectors(travel, worldUp);
          if (lateral.lengthSq() < 0.001) lateral.set(1, 0, 0);
          else lateral.normalize();
          const standOff = Math.min(rawDist * 0.24, Math.max(2.2, resolvedOrigin.radius * 3.1));
          // 置于出发天体侧后上方安全起飞点，起手镜头略带出发天体侧翼视野，再平滑转向新目标
          points[0].copy(originPos)
            .addScaledVector(lateral, standOff * 0.88)
            .addScaledVector(travel, -standOff * 0.55)
            .addScaledVector(worldUp, standOff * 0.34);
          // 初始镜头先顺着刚脱离的侧前方略偏出发天体，前 0.32s 平滑甩头对准新目标航向
          ahead.copy(originPos).lerp(anchor, 0.24);
          lookMat.lookAt(points[0], ahead, worldUp);
          initial.setFromRotationMatrix(lookMat);
          skyView.copy(initial);
          camera.position.copy(points[0]);
          camera.quaternion.copy(initial);
          departedFromOrigin = true;
        }
      }

      const distance = Math.max(0.001, travel.subVectors(anchor, points[0]).length());
      travel.normalize();
      // 压低交接距，让飞船在真实星系内冲刺到足够贴近目标行星，前半段即可直观看到目标迎面放大
      const clearance = Math.min(distance * 0.48, radius * 3.0);
      approachLog = Math.log(distance / clearance);
      logWeight = THREE.MathUtils.smoothstep(approachLog, Math.log(10), Math.log(32));
      const span = distance - clearance;
      // 保持优雅的微弧侧切直冲，末端略偏入行星轨道侧翼（不直撞地心、也不让追尾星舰正心挡住目标）
      up.set(0, 1, 0).applyQuaternion(initial);
      lateral.crossVectors(travel, up);
      if (lateral.lengthSq() < 0.001) lateral.set(1, 0, 0).applyQuaternion(initial);
      lateral.normalize();
      horizon.crossVectors(lateral, travel).normalize();
      bend = Math.min(1, Math.max(0.42, camera.aspect));
      const baseArc = departedFromOrigin ? 0.165 : 0.14;
      points[1].copy(points[0]).addScaledVector(travel, 0.29 * span)
        .addScaledVector(lateral, baseArc * span * bend).addScaledVector(horizon, 0.042 * span);
      points[2].copy(points[0]).addScaledVector(travel, 0.68 * span)
        .addScaledVector(lateral, ((departedFromOrigin ? 0.105 : 0.088) + .054*logWeight) * span * bend)
        .addScaledVector(horizon, departedFromOrigin ? 0.022 * span : 0);
      // 末端轻微切向轨道侧翼（而非直撞地心），兼顾近距饱满视角与追尾星舰不挡正脸
      points[3].copy(anchor).addScaledVector(travel, -clearance)
        .addScaledVector(lateral, -Math.min(clearance * 0.24, span * 0.025) * bend);
      course.updateArcLengths();
      // 自动避开中心太阳与沿途所有大行星，绝不穿模并自然绕飞掠过
      routeAroundObstacles(data, points[0], points[3], originNode, target, span);
      course.updateArcLengths();
      handoff = THREE.MathUtils.clamp(radius / clearance, 0.004, 0.34);
    }
  }

  function pose(camera, data, state, frame, goal, aim, dt) {
    const arriving = frame.phase === 'exit';
    const join = arriving && data.grandOrbit?.orbitJoin;
    const t = frame.departure;
    const chase = state.view === 'solar' ? state.warpCamera === 'third' : state.player.camera === 'third';
    const cruiser = data.cosmicCruiser ?? data.grandCruiser;
    if (arriving) {
      camera.position.copy(goal);
      if (join) camera.up.copy(data.grandOrbit.flightUp);
      camera.lookAt(aim);
      if (join) {
        camera.up.copy(worldUp);
        join.active = true;
        join.blend = THREE.MathUtils.smootherstep(frame.phaseProgress, 0, 1);
        join.sine = THREE.MathUtils.clamp(handoff / sightline.length(), .0001, .95);
        join.ray.copy(sightline).normalize().applyQuaternion(camera.quaternion);
      }
    } else if (target) {
      target.getWorldPosition(dest);
      drift.subVectors(dest, anchor);
      // For distant bodies, distribute the final orders of magnitude over
      // the sprint. Keep the collision-tested curve and short hops intact.
      const easedT = .15*t + .85*THREE.MathUtils.smoothstep(t, .15, 1);
      const pathT = THREE.MathUtils.lerp(t, Math.expm1(-approachLog*easedT) / Math.expm1(-approachLog), logWeight);
      course.getPointAt(pathT, camera.position);
      course.getPointAt(Math.min(1, pathT + 0.1), ahead);
      heading.subVectors(ahead, camera.position).normalize();
      // 航线随目标公转平移，避免起飞瞬间被高速公转目标甩开
      camera.position.add(drift);
      // 朝目标天体稳健压机头直冲，保留自然偏心构图，避免追尾星舰正心挡住目标天体
      ahead.subVectors(dest, camera.position).normalize();
      heading.lerp(ahead, 0.15 + 0.69 * THREE.MathUtils.smoothstep(t, 0.48, 1)).normalize();
      camera.lookAt(ahead.copy(camera.position).add(heading));
      // Leave a clear sightline just above the engines even when the
      // last stretch of a long course runs straight towards the centre.
      camera.rotateX(-.085 * logWeight * THREE.MathUtils.smoothstep(t, .32, .77));
      // 离轨连跳时拉长起手转头窗至 0.28，完整呈现「离开发射天体 → 甩头转向新目标」动作
      camera.quaternion.slerp(initial, 1 - THREE.MathUtils.smoothstep(t, 0, departedFromOrigin ? 0.28 : 0.16));
    } else {
      // 已处于近轨舞台时沿当前航向全推力加速前冲
      camera.position.copy(points[0]);
      camera.quaternion.copy(initial);
      camera.translateZ(-t * 86);
    }
    // 两侧交接点 FOV 精准一致：起飞平滑切入、高速张开宽广冲刺视野、抵达回落正常近轨镜头
    const orbitFov = arriving && data.grandOrbit?.scale ? camera.fov : chase ? 58 : 74;
    const base = arriving
      ? THREE.MathUtils.lerp(orbitFov, 58, (1 - frame.phaseProgress) ** 3)
      : THREE.MathUtils.lerp(startFov, 58, THREE.MathUtils.smoothstep(t, 0.02, 0.94));
    camera.fov = base + frame.fovBoost;
    if (!arriving && target) camera.near = Math.min(chartNear, camera.position.distanceTo(dest) * .08);
    camera.updateProjectionMatrix();
    camera.rotateZ(frame.bankRad + (arriving ? 0 : 0.075 * Math.sin(t * Math.PI * 2) * bend));
    camera.rotateX(Math.sin(frame.progress * 178) * 0.0014 * frame.shockGlow);
    if (!arriving) {
      skyView.copy(camera.quaternion);
      if (data.orbitSky) skyView.premultiply(inverse.copy(data.orbitSky.quaternion).invert());
      if (target) {
        sightline.subVectors(dest, camera.position).applyQuaternion(inverse.copy(camera.quaternion).invert());
        const depth = Math.max(0.001, -sightline.z);
        handoff = THREE.MathUtils.clamp(radius / depth, .0001, .95);
        sightline.divideScalar(depth);
      }
    } else if (data.grandOrbit && !join) {
      if (!joined && data.orbitSky) {
        // 保持背景星野方向绝对连续，零跳帧
        data.orbitSky.quaternion.copy(camera.quaternion).multiply(inverse.copy(skyView).invert());
        joined = true;
      }
      if (target) {
        const stage = data.grandOrbit;
        slide.copy(stage.primary.position).multiplyScalar(stage.group.scale.x).sub(camera.position)
          .applyQuaternion(inverse.copy(camera.quaternion).invert());
        slide.addScaledVector(sightline, slide.z);
        slide.z = 0;
        slide.clampLength(0, 440).multiplyScalar((1 - frame.phaseProgress) ** 3)
          .applyQuaternion(camera.quaternion);
        camera.position.add(slide);
        if (chase && cruiser) cruiser.root.position.add(slide);
        if (data.orbitSky) data.orbitSky.position.addScaledVector(slide, 1 / stage.group.scale.x);
        if (data.stars) data.stars.position.add(slide);
      }
    }
    pass.syncCamera(camera);
    pass.stepBolts(frame, dt);
    if (chase && cruiser) {
      const speedEnv = Math.max(0, Math.min(1, frame.tunnelIntensity || 0));
      if (!arriving) {
        // 对齐探索版推背感：加速期星舰往前明显蹿出（距离动态拉开），减速制动时镜头柔和追上
        const z = (camera.aspect < 0.8 ? 19.6 : 13.6) + speedEnv * 7.8;
        const k = data.cosmicCruiser && target ? Math.min(.68, camera.position.distanceTo(dest) / 46) : 1;
        shipPos.set(0, -1.9 + speedEnv * 0.35, -z).multiplyScalar(k).applyQuaternion(camera.quaternion).add(camera.position);
        attitude.copy(camera.quaternion).multiply(turn);
        cruiser.setManualPose(shipPos, attitude, dt, speedEnv * 1.35);
      } else if (join) {
        // Start at the exact chase offset of the chart sprint. End on
        // the tangent rig's position and attitude, including the +Z flip.
        const z = camera.aspect < .8 ? 27.4 : 21.4;
        shipPos.set(0, -1.55, -z).applyQuaternion(camera.quaternion).add(camera.position)
          .lerp(data.ship.position, join.blend);
        attitude.copy(camera.quaternion).slerp(data.ship.quaternion, join.blend).multiply(turn);
        cruiser.setManualPose(shipPos, attitude, dt, speedEnv * 1.35, true);
      }
      fitChaseHull(cruiser, camera);
      cruiser.setWarpEnvelope(frame.shockGlow, frame.progress * 2.4, speedEnv,pass.field);
      cruiser.trailLine.visible = false;
    }
  }
  return {
    begin,
    pose,
    warm: pass.warm,
    prime: pass.prime,
    draw: pass.draw,
    dispose: pass.dispose,
    get angularRadius() { return handoff; },
    get hasScreenRefraction() { return false; },
    clear(chartCamera) {
      if (target && chartCamera) {
        chartCamera.near = chartNear;
        chartCamera.updateProjectionMatrix();
      }
      target = null;
      pass.reset();
    },
  };
}

/**
 * 主图谱系外星际跃迁电影演出层（完全对齐深空探索版星际跃迁 WarpCosmosField + 追尾白玉旗舰）：
 * - 远景使用星系与暗尘星云，近景星尘由 createWarpDust 独立控制。
 * - 独立深空叠加舞台：charging 阶段原实景充能切入深空，streaking 阶段白玉三叶探索星舰居偏左下黄金机位高速穿行深空星系群并静默切换目标星系，临近抵达与 exit 阶段黑幕丝滑透开、目标新恒星系迎面浮现并三次方制动落入全景；
 * - 纯程序化 0 DOM 依赖、热路径 0 每帧 GC，完整支持取消、减弱动态与显存 dispose()。
 */
export function createInterstellarWarp() {
  const cosmosScene = new THREE.Scene();
  const shipScene = new THREE.Scene();
  const fxCamera = new THREE.PerspectiveCamera(56, 16 / 9, 0.2, 2400);
  const wave = createWarpExitRing();
  wave.position.z = -34;
  wave.renderOrder=1000;
  cosmosScene.add(wave);

  // 1. 深空纯黑渐隐幕布（替代旧版灰白雾膜：中段隔绝旧星系杂物，末段平滑透出目标新星系）
  const backdropGeo = new THREE.PlaneGeometry(2, 2);
  const backdropMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uTint: { value: new THREE.Color('#040814') },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uTint;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        // 与探索版一致的纯黑天鹅绒宇宙底色（零灰白雾化、零四周棕红泛亮），让星系群与暗尘星云极其锐利通透
        vec3 col = mix(vec3(0.004, 0.006, 0.014), uTint * 0.042, smoothstep(0.35, 1.45, r));
        float a = clamp(uOpacity, 0.0, 1.0);
        if (a < 0.003) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
  backdrop.name = 'InterstellarWarpBackdrop';
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -100;
  cosmosScene.add(backdrop);

  // 2. 星系、暗尘星云与近星
  const warpCosmos = new WarpCosmosField(THREE);
  cosmosScene.add(warpCosmos.group);

  // 3. 外环高速星尘细针（仅在画面四周外沿高速飞掠，中心视野完全净空）
  const speedPass = createSpeedFieldPass();
  const speedFrame = { tunnelIntensity: 0, progress: 0 };

  // 4. 独立白玉三叶探索星舰舞台（居中偏左下，与探索版星际跃迁同款黄金电影机位）
  const ambLight = new THREE.HemisphereLight('#cfe6ff', '#1b263d', 1.35);
  const keyLight = new THREE.DirectionalLight('#fff4e4', 1.85);
  keyLight.position.set(14, 18, 12);
  // Match the orbit pass's light counts. The pearl shader already supplies
  // its rim, and an extra directional light invalidates the shared programs.
  shipScene.add(ambLight, keyLight);

  const cruiser = createCosmicCruiser(shipScene);
  cruiser.configure({ scale: 1 });
  cruiser.root.visible = false;
  cruiser.trailLine.visible = false;
  cruiser.setWarpEnvelope(0, 0);

  // 预分配临时对象（0 每帧 GC）
  const originZero = new THREE.Vector3(0, 0, 0);
  const shipPos = new THREE.Vector3();
  const shipQuat = new THREE.Quaternion();
  const launchPos = new THREE.Vector3();
  const launchQuat = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const forwardTurn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

  let active = false;
  let clock = 0;
  let backdropAlpha = 0;
  let cosmosAlpha = 0;
  let shipVisible = false;
  let activeDestId = '';

  function begin(camera, destination) {
    const aspect = camera?.aspect || (16 / 9);
    const destId = String(destination?.id || destination?.name || 'deep-space');
    const accent = destination?.accentHex || '#78d8ff';
    activeDestId = destId;
    clock = 0;
    active = true;
    backdropAlpha = 0;
    cosmosAlpha = 0;
    shipVisible = false;

    backdropMat.uniforms.uTint.value.set(accent);
    warpCosmos.setDestinationProfile(destId, accent, aspect);
    speedPass.reset(accent,destId);
    cruiser.root.visible = false;
    cruiser.trailLine.visible = false;
    cruiser.setWarpEnvelope(0, 0);

    fxCamera.fov = camera?.fov || 56;
    fxCamera.aspect = aspect;
    fxCamera.position.set(0, 0, 0);
    fxCamera.quaternion.identity();
    fxCamera.updateProjectionMatrix();
  }

  function step(camera, frame, dtSeconds, chase = true, departure = null, joining = false, variant) {
    if (!frame?.active || frame.mode !== 'interstellar' || frame.reducedMotion) {
      clear();
      return;
    }
    const destId = String(frame.destination?.id || frame.destination?.name || '');
    if (!active || (destId && destId !== activeDestId)) {
      begin(camera, frame.destination);
    }

    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? Math.min(0.05, dtSeconds) : 0.016;
    clock += dt;

    const aspect = camera?.aspect || (16 / 9);
    const narrow = Math.min(1, aspect / 1.25);
    const phase = frame.phase;
    const p = frame.phaseProgress || 0;

    let speedFactor = 0.25;
    let thrust = 0;
    let bank = 0;
    let shipDrop = 0;
    let shipPush = 0;

    if (phase === 'charging') {
      const e = THREE.MathUtils.smoothstep(p, 0, 1);
      backdropAlpha = THREE.MathUtils.smoothstep(p, .09, .98);
      cosmosAlpha = THREE.MathUtils.smoothstep(p, .15, 1) * .92;
      speedFactor = .24 + .84 * e;
      thrust = .78 * e;
      bank = Math.sin(p * Math.PI) * .09;
      shipDrop = departure ? (1 - e) * 1.4 : 12 * (1 - THREE.MathUtils.smoothstep(p, 0, .66));
      shipPush = e * 2.2;
      shipVisible = true;
    } else if (phase === 'streaking') {
      const peak = Math.sin(p * Math.PI) ** 2;
      const revealNew = THREE.MathUtils.smoothstep(p, .69, 1);
      backdropAlpha = THREE.MathUtils.lerp(1, .34, revealNew);
      cosmosAlpha = .92 + .08 * peak - .26 * revealNew;
      speedFactor = 1.08 + .44 * peak - .16 * revealNew;
      thrust = 0.78 + 0.22 * peak;
      bank = Math.sin(p * Math.PI * 2.0) * 0.16 * (0.65 + 0.35 * peak);
      shipPush = 2.2 + 1.4 * peak;
      shipVisible = true;
    } else {
      // exit 破空减速：黑幕与星系群丝滑消退，星舰向前滑行交还目标恒星系全景
      const decel = Math.pow(1 - p, 2.4);
      backdropAlpha = 0.34 * decel;
      cosmosAlpha = 0.66 * decel;
      speedFactor = Math.max(0.12, 0.92 * decel);
      thrust = decel * .78;
      bank = Math.sin(p * Math.PI) * decel * .08;
      // Only pull out to a map when there is no follow-on chase shot.
      shipPush = joining ? 2.2 : 2.2 + 22 * p * p / (.024 + (1 - p) ** 2);
      shipDrop = p * 2.5;
      shipVisible = true;
    }

    // 同步视野 FOV 推背拉伸（含轻微滚转呼吸感）
    const nextFov = THREE.MathUtils.clamp(52 + (frame.fovBoost || 0) * 0.92, 42, 84);
    if (Math.abs(fxCamera.fov - nextFov) > 0.01 || Math.abs(fxCamera.aspect - aspect) > 1e-4) {
      fxCamera.fov = nextFov;
      fxCamera.aspect = aspect;
      fxCamera.updateProjectionMatrix();
    }
    fxCamera.rotation.set(
      Math.sin(clock * 11.5) * 0.0022 * thrust,
      Math.cos(clock * 8.2) * 0.0018 * thrust,
      bank * 0.32,
    );

    backdropMat.uniforms.uOpacity.value = backdropAlpha;
    backdrop.visible = backdropAlpha > 0.003;

    // 远景按航速做视差运动。
    warpCosmos.update(dt, originZero, 0, speedFactor, cosmosAlpha);
    // A single lateral displacement gives the near dust more parallax than the spirals.
    const arc = Math.sin(frame.progress * Math.PI) ** 2;
    warpCosmos.group.position.x = 34 * narrow * arc;
    warpCosmos.group.position.y = -11 * arc;

    // Fade the dust before the expanding arrival wave.
    speedPass.syncCamera(fxCamera);
    speedFrame.tunnelIntensity = stellarDrive(phase, p);
    speedFrame.progress = frame.progress;
    speedPass.stepBolts(speedFrame, dt);
    advanceExitRing(wave,phase==='exit' ? p : 0,aspect,speedPass.field);

    // Keep the sky and the speed cues running when the pilot switches to first person.
    shipVisible = chase && shipVisible;
    if (shipVisible) {
      if (variant && cruiser.shipPivot.userData.variant !== variant) cruiser.setVariant(variant);
      const shakeX = Math.sin(clock * 31.0) * 0.026 * thrust;
      const shakeY = Math.cos(clock * 27.0) * 0.020 * thrust;
      const baseZ = (aspect < 0.85 ? 17.5 : 13.0) + shipPush;
      shipPos.set(
        -(1.85 + 1.25*arc) * narrow + shakeX,
        -2.38 - shipDrop + thrust * 0.24 + shakeY,
        -baseZ,
      );
      // 3/4 优雅微俯斜后追尾角（对齐探索版 rc-mid/rc-near 黄金构图），立体展现白玉三叶环与双翼星轨
      euler.set(-0.20 - thrust * 0.09, (0.26+arc*.21)*narrow, -bank * 1.45 - 0.14);
      shipQuat.setFromEuler(euler).multiply(forwardTurn);
      if (joining && phase === 'exit') {
        // Match ArrivalPilot's initial normalized framing and trim. The
        // overlay and the chart have independent focal lengths.
        const blend = THREE.MathUtils.smootherstep(p, 0, 1);
        const half = baseZ * Math.tan(fxCamera.fov * Math.PI / 360);
        launchPos.set(-.04 * half * Math.min(1,aspect), -.34 * half, -baseZ);
        shipPos.lerp(launchPos, blend);
        launchQuat.setFromEuler(euler.set(.065,0,0)).multiply(forwardTurn);
        shipQuat.slerp(launchQuat, blend);
      }
      const depth = phase === 'exit' && !joining ? baseZ-shipPush+2.2 : baseZ;
      let scale = projectedHullScale(depth,fxCamera.fov,aspect);
      if (departure && phase === 'charging') {
        // Match projected size and centre in the overlay's own camera space.
        // Both cameras have the same aspect, but different focal lengths.
        const blend = THREE.MathUtils.smoothstep(p, 0, 1);
        launchQuat.copy(camera.quaternion).invert();
        launchPos.copy(departure.root.position).sub(camera.position).applyQuaternion(launchQuat);
        launchPos.z *= fxCamera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[5];
        launchPos.applyQuaternion(fxCamera.quaternion);
        launchQuat.multiply(departure.shipPivot.quaternion).premultiply(fxCamera.quaternion);
        shipPos.lerp(launchPos, 1 - blend);
        shipQuat.slerp(launchQuat, 1 - blend);
        scale = THREE.MathUtils.lerp(departure.root.scale.x * departure.shipPivot.scale.x, scale, blend);
        if (!cruiser.root.visible) cruiser.shipPivot.userData.inheritSpin(departure.shipPivot);
      }
      cruiser.root.scale.setScalar(scale);
      cruiser.setManualPose(shipPos, shipQuat, dt, 0.55 + thrust * 1.15);
      cruiser.setWarpEnvelope(thrust * 0.85, clock * 1.6, Math.max(thrust, speedFrame.tunnelIntensity),speedPass.field);
      cruiser.trailLine.visible = false;
    } else {
      cruiser.root.visible = false;
      cruiser.setWarpEnvelope(null);
    }
  }

  function warm(renderer) {
    if (!renderer) return;
    const prevBackdrop = backdrop.visible;
    const prevCosmos = warpCosmos.group.visible;
    const prevShip = cruiser.root.visible;
    backdrop.visible = true;
    warpCosmos.group.visible = true;
    cruiser.root.visible = true;
    try {
      renderer.compile(cosmosScene, fxCamera);
      renderer.compile(shipScene, fxCamera);
      speedPass.warm(renderer);
    } finally {
      backdrop.visible = prevBackdrop;
      warpCosmos.group.visible = prevCosmos;
      cruiser.root.visible = prevShip;
    }
  }

  function prime(renderer) {
    speedPass.prime(renderer);
    primeMaterial(renderer, backdropMat);
    for (const galaxy of warpCosmos.galaxies) primeMaterial(renderer, galaxy.mesh.material);
    for (const cloud of warpCosmos.nebulae) primeMaterial(renderer, cloud.mesh.material);
  }

  function draw(renderer, frame) {
    if (!active || (!backdrop.visible && !warpCosmos.group.visible && !cruiser.root.visible && !wave.visible)) return;
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    try {
      renderer.clearDepth();
      renderer.render(cosmosScene, fxCamera);
      speedPass.draw(renderer, speedFrame);
      if (cruiser.root.visible) {
        renderer.clearDepth();
        renderer.render(shipScene, fxCamera);
      }
    } finally {
      renderer.autoClear = clear;
    }
  }

  function clear() {
    active = false;
    backdropAlpha = 0;
    cosmosAlpha = 0;
    shipVisible = false;
    backdrop.visible = false;
    backdropMat.uniforms.uOpacity.value = 0;
    wave.visible = false;
    warpCosmos.hide();
    speedPass.reset();
    cruiser.root.visible = false;
    cruiser.setWarpEnvelope(null);
  }

  function dispose() {
    clear();
    backdropGeo.dispose();
    backdropMat.dispose();
    disposeExitRing(wave);
    warpCosmos.dispose();
    speedPass.dispose();
    // This auxiliary scene is never passed to AtlasScene's main scene disposer.
    const owned = new Set();
    shipScene.traverse(part => {
      if (part.geometry) owned.add(part.geometry);
      if (part.material) owned.add(part.material);
    });
    owned.forEach(resource => resource.dispose());
    shipScene.clear();
  }

  return {
    begin,
    step,
    warm,
    prime,
    draw,
    clear,
    dispose,
    get isActive() { return active; },
    get coversChart() { return active && backdropAlpha === 1; },
    get hasWhiteFogShell() { return false; },
    get cosmosField() { return warpCosmos; },
    get cruiser() { return cruiser; },
  };
}
