import * as THREE from 'three';
import { createFrostStarship } from './frost-starship.js';
import { createShipWarpEffects } from './ship-warp-effects.js';
import { createRibbonFlow } from './ribbon-flow.js';
import { ATLAS_SPACE_PALETTE } from './space-palette.js';

// The chart tour and warp previews use the twelve-point flagship.
export function createCosmicCruiser(parent, billboardGlow, palette = ATLAS_SPACE_PALETTE) {
  const root = new THREE.Group();
  root.name = 'AtlasCosmicCruiser';
  root.visible = false;
  parent.add(root);

  const shipPivot = createFrostStarship(palette);
  shipPivot.userData.setSpacePalette?.(palette);
  root.add(shipPivot);
  const animate = shipPivot.userData.advance;
  // The chart's projected dust layers straddle the chase camera. Draw all
  // opaque hull parts just after that haze, before the crystal shell. Keep
  // the depth buffer so planets, the hull and the lattice still occlude.
  shipPivot.traverse(part => {
    if (!part.isMesh || !part.material.depthWrite) return;
    part.material.transparent = true;
    part.material.blending = THREE.NoBlending;
    part.renderOrder = 1;
  });

  // 冰蓝动态渐隐引擎尾迹（驻留在 parent 世界/局部空间，0 每帧 GC）
  const TRAIL_SEGS = 48;
  const trailPositions = new Float32Array((TRAIL_SEGS + 1) * 3);
  const trailColors = new Float32Array((TRAIL_SEGS + 1) * 3);
  const cHead = new THREE.Color(palette.energyHot);
  const cMid = new THREE.Color(palette.energyDeep);
  for (let i = 0; i <= TRAIL_SEGS; i += 1) {
    const u = i / TRAIL_SEGS; // 0 = 最尾端，1 = 紧贴舰尾
    const fade = Math.pow(u, 1.9);
    const col = cMid.clone().lerp(cHead, u);
    trailColors[i * 3] = col.r * fade;
    trailColors[i * 3 + 1] = col.g * fade;
    trailColors[i * 3 + 2] = col.b * fade;
  }
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
  const trailMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const trailLine = new THREE.Line(trailGeo, trailMat);
  trailLine.userData.spacePalette = palette;
  trailLine.frustumCulled = false;
  trailLine.visible = false;
  parent.add(trailLine);

  function setSpacePalette(next = ATLAS_SPACE_PALETTE) {
    const p = next || ATLAS_SPACE_PALETTE;
    const head = new THREE.Color(p.energyHot || ATLAS_SPACE_PALETTE.energyHot);
    const mid = new THREE.Color(p.energyDeep || p.energy || ATLAS_SPACE_PALETTE.energyDeep);
    for (let i = 0; i <= TRAIL_SEGS; i += 1) {
      const u = i / TRAIL_SEGS;
      const fade = Math.pow(u, 1.9);
      const col = mid.clone().lerp(head, u);
      trailColors[i * 3] = col.r * fade;
      trailColors[i * 3 + 1] = col.g * fade;
      trailColors[i * 3 + 2] = col.b * fade;
    }
    trailGeo.attributes.color.needsUpdate = true;
    trailLine.userData.spacePalette = p;
    root.userData.spacePalette = p;
    shipPivot.userData.setSpacePalette?.(p);
    return p;
  }
  setSpacePalette(palette);

  // 运行态与复用向量（0 GC）
  const position = new THREE.Vector3(38, 6, 36);
  const velocity = new THREE.Vector3(-1, 0, 1).normalize();
  const forward = new THREE.Vector3(0, 0, 1);
  const cameraGoal = new THREE.Vector3();
  const cameraTarget = new THREE.Vector3();
  const _desired = new THREE.Vector3();
  const _toDesired = new THREE.Vector3();
  const _lookPoint = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _right = new THREE.Vector3();
  const _camBack = new THREE.Vector3();
  const _sternPos = new THREE.Vector3();
  const _targetQuat = new THREE.Quaternion();
  const _lookMat = new THREE.Matrix4();

  let clock = 0;
  let tourIndex = 0;
  let dwellTimer = 0;
  let initialized = false;
  let shipScale = 1.4;
  let orbitOffsetRadius = 7.5;
  let cruiseSpeed = 16;
  let trailSampleAcc = 0;
  let currentStopLabel = '';

  function resetTrail(pos) {
    const attr = trailGeo.attributes.position;
    for (let i = 0; i <= TRAIL_SEGS; i += 1) {
      attr.setXYZ(i, pos.x, pos.y, pos.z);
    }
    attr.needsUpdate = true;
  }

  function pushTrail(pos) {
    const arr = trailGeo.attributes.position.array;
    for (let i = 0; i < TRAIL_SEGS; i += 1) {
      arr[i * 3] = arr[(i + 1) * 3];
      arr[i * 3 + 1] = arr[(i + 1) * 3 + 1];
      arr[i * 3 + 2] = arr[(i + 1) * 3 + 2];
    }
    arr[TRAIL_SEGS * 3] = pos.x;
    arr[TRAIL_SEGS * 3 + 1] = pos.y;
    arr[TRAIL_SEGS * 3 + 2] = pos.z;
    trailGeo.attributes.position.needsUpdate = true;
  }

  function configure({ scale = 1.4, orbitRadius = 7.5, speed = 16, startPos = null } = {}) {
    shipScale = scale;
    orbitOffsetRadius = orbitRadius;
    cruiseSpeed = speed;
    shipPivot.scale.setScalar(shipScale);
    if (startPos) {
      position.copy(startPos);
      resetTrail(position);
      initialized = true;
    }
  }

  function update(dt, {
    active = false,
    focusPos = null,
    focusLabel = '',
    focusRadius = 0,
    chartAspect = 0,
    waypoints = null,
    yawOffset = 0,
    pitchOffset = 0.24,
    zoom = 1,
  } = {}) {
    root.visible = active;
    trailLine.visible = active;
    if (!active) {
      initialized = false;
      return null;
    }

    const stepDt = Math.min(Math.max(dt, 0.001), 0.05);
    clock += stepDt;

    // Automatic tours use the same angular hull span as the manual chase.
    const focus = chartAspect && focusPos && focusRadius > 0;
    const boom = focus ? Math.min(shipScale * 8.8, focusRadius * .76) : shipScale * 8.8;
    shipPivot.scale.setScalar(shipScale);

    // 决定目标伴飞点：若有明确选中天体，则伴飞该天体；否则在 waypoints 间巡航环游
    let hasTarget = false;
    let targetLabel = focusLabel;
    const activeOrbitR = focus ? 1.74 * focusRadius : Math.max(orbitOffsetRadius, focusRadius * 2.1 + shipScale * 2.8);

    if (focusPos) {
      const orbitAngle = clock * 0.52;
      _desired.set(
        focusPos.x + Math.cos(orbitAngle) * activeOrbitR,
        focusPos.y + Math.sin(orbitAngle * 1.4) * activeOrbitR * 0.26 + (focus ? .12 * focusRadius : shipScale * 1.1),
        focusPos.z + Math.sin(orbitAngle) * activeOrbitR,
      );
      hasTarget = true;
    } else if (Array.isArray(waypoints) && waypoints.length > 0) {
      tourIndex = tourIndex % waypoints.length;
      const wp = waypoints[tourIndex];
      targetLabel = wp.label || '';
      const wpR = Math.max(orbitOffsetRadius, (wp.radius || 0) * 2.1 + shipScale * 2.8);
      const orbitAngle = clock * 0.45 + tourIndex * 1.1;
      _desired.set(
        wp.pos.x + Math.cos(orbitAngle) * wpR,
        wp.pos.y + Math.sin(orbitAngle * 1.3) * wpR * 0.25 + shipScale * 1.2,
        wp.pos.z + Math.sin(orbitAngle) * wpR,
      );
      hasTarget = true;
      const distToWp = position.distanceTo(_desired);
      if (distToWp < wpR * 0.75) {
        dwellTimer += stepDt;
        if (dwellTimer > 6.5) {
          dwellTimer = 0;
          tourIndex = (tourIndex + 1) % waypoints.length;
        }
      }
    }

    currentStopLabel = targetLabel;

    if (!initialized) {
      if (focus) {
        position.copy(_desired);
        velocity.set(0, 0, activeOrbitR * .52);
      } else if (hasTarget) {
        position.copy(_desired).add(new THREE.Vector3(activeOrbitR * 0.9, shipScale * 2.4, activeOrbitR * 0.9));
      }
      resetTrail(position);
      initialized = true;
    }

    if (hasTarget) {
      _toDesired.copy(_desired).sub(position);
      const dist = _toDesired.length();
      if (dist > 1e-4) {
        _toDesired.multiplyScalar(1 / dist);
        // 距离远时自动加速跃迁感巡航，临近时柔和伴飞
        const targetSpeed = focus ? Math.min(cruiseSpeed, dist * 3.8)
          : Math.min(cruiseSpeed * 2.6, Math.max(cruiseSpeed * 0.35, dist * 1.15));
        const steerAlpha = 1 - Math.exp(-stepDt * 3.8);
        velocity.lerp(_toDesired.multiplyScalar(targetSpeed), steerAlpha);
        position.addScaledVector(velocity, stepDt);
      }
    }

    // 舰体朝向速度方向（平滑四元数插值）
    if (velocity.lengthSq() > 1e-5) {
      forward.copy(velocity).normalize();
      _lookPoint.copy(position).add(forward);
      _lookMat.lookAt(_lookPoint, position, _up);
      _targetQuat.setFromRotationMatrix(_lookMat);
      shipPivot.quaternion.slerp(_targetQuat, 1 - Math.exp(-stepDt * 6.5));
    }

    animate(stepDt, 0);
    root.position.copy(position);

    // 尾迹按节拍更新
    trailSampleAcc += stepDt;
    if (trailSampleAcc >= 0.024) {
      trailSampleAcc = 0;
      _sternPos.set(0, 0, -0.35 * shipScale * root.scale.x).applyQuaternion(shipPivot.quaternion).add(position);
      pushTrail(_sternPos);
    }

    // 3/4 跟随相机位姿（支持外部叠加 yawOffset / pitchOffset / zoom）
    const followDist = boom / Math.max(0.35, Math.min(3.5, zoom));
    _right.crossVectors(_up, forward).normalize();
    if (_right.lengthSq() < 1e-4) _right.set(1, 0, 0);
    const cosY = Math.cos(yawOffset);
    const sinY = Math.sin(yawOffset);
    // 基准机尾后上方向量，围绕舰体支持水平环顾
    _camBack.copy(forward).multiplyScalar(-cosY).addScaledVector(_right, sinY).normalize();
    const cosP = Math.cos(pitchOffset);
    const sinP = Math.sin(pitchOffset);
    if (focus) {
      // Stay on the outside of the orbit with the actual globe behind the ship.
      _camBack.subVectors(position, focusPos).normalize();
      _right.crossVectors(_up, _camBack).normalize();
      _camBack.multiplyScalar(cosY).addScaledVector(_right, sinY).normalize();
      cameraGoal.copy(position).addScaledVector(_camBack, followDist * cosP)
        .addScaledVector(_up, followDist * sinP);
      cameraTarget.copy(position).addScaledVector(_up, followDist * .09);
    } else {
      cameraGoal.copy(position).addScaledVector(_camBack, followDist * cosP)
        .addScaledVector(_up, followDist * sinP + shipScale * .65);
      cameraTarget.copy(position).addScaledVector(forward, shipScale * 2.4);
      if (focusPos) cameraTarget.lerp(focusPos, .28);
    }

    return {
      position,
      forward,
      cameraGoal,
      cameraTarget,
      stopLabel: currentStopLabel,
    };
  }

  function setManualPose(pos, quat, dt = 0.016, boostRatio = 0, piloted = false) {
    const stepDt = Math.min(.05, Math.max(0, dt));
    clock += stepDt;
    const wasHidden = !root.visible;
    root.visible = true;
    trailLine.visible = boostRatio > .04 && !piloted;

    position.copy(pos);
    root.position.copy(position);
    shipPivot.quaternion.copy(quat);
    forward.set(0, 0, 1).applyQuaternion(quat).normalize();

    shipPivot.scale.setScalar(shipScale);
    animate(stepDt, boostRatio);

    if (wasHidden) {
      resetTrail(position);
    } else {
      trailSampleAcc += stepDt;
      if (trailSampleAcc >= 0.022) {
        trailSampleAcc = 0;
        _sternPos.set(0, 0, -0.35 * shipScale).applyQuaternion(shipPivot.quaternion).add(position);
        pushTrail(_sternPos);
      }
    }
  }

  function setVariant(variant = 'elysanthem') {
    return shipPivot.userData.setVariant(variant);
  }

  let warpFx, ribbonFlow;
  function setWarpEnvelope(amount, time, ringDrive = 0, field = null) {
    if (amount === null) {
      if (warpFx) warpFx.group.visible = false;
      ribbonFlow?.update(0);
      return;
    }
    if (!warpFx) {
      warpFx = createShipWarpEffects();
      warpFx.group.rotation.y = Math.PI;
      warpFx.group.scale.set(.76, .76, .59);
      warpFx.group.position.z = -.59;
      shipPivot.add(warpFx.group);
      const pivot = shipPivot.getObjectByName('Starship_RibbonPivot');
      ribbonFlow = createRibbonFlow(pivot, -1, pivot.children[0].material.uniforms);
    }
    ribbonFlow.update(ringDrive,field);
    warpFx.group.visible = amount > 0.01;
    warpFx.shockU.uTime.value = warpFx.trailU.uTime.value = time;
    // 收轻过厚发灰的舰首圆锥激波，保留通透的陶瓷星舰剪影与干脆利落的双翼拉烟
    warpFx.shockU.uIntensity.value = amount * 0.14;
    warpFx.trailU.uIntensity.value = amount * 0.62;
  }

  return {
    setSpacePalette,
    setWarpEnvelope,
    root,
    shipPivot,
    setVariant,
    trailLine,
    position,
    forward,
    cameraGoal,
    cameraTarget,
    configure,
    update,
    setManualPose,
    getStopLabel: () => currentStopLabel,
  };
}
