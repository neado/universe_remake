/**
 * 爱因斯坦时空凹陷动态网格 (Flamm's Paraboloid) + 高效复用 3D 轨道轨迹线渲染器
 * 完全程序化 Shader + 预分配固定顶点缓冲区，零外部贴图、零每帧 Geometry 分配。
 */

const MAX_WELLS = 8;
const MAX_LINE_PTS = 128;

export class SpacetimeGridVisual {
  constructor(THREE) {
    this.THREE = THREE;
    this.group = new THREE.Group();
    this.group.name = 'Spacetime_FlammGridRoot';

    this.visibilityMode = 'auto'; // 'off' | 'auto' | 'on'
    this.currentOpacity = 0.0;
    this.wellCount = 0;
    this.wells = [];
    this.centerPos = new THREE.Vector3(0, 0, 0);
    this.gridSpan = 3200;

    this.uniforms = {
      uTime: { value: 0 },
      uGlobalOpacity: { value: 0 },
      uGridSpan: { value: this.gridSpan },
      uGridCenter: { value: new THREE.Vector3(0, 0, 0) },
      uWellCount: { value: 0 },
      uWellPos: { value: Array.from({ length: MAX_WELLS }, () => new THREE.Vector3()) },
      uWellParams: { value: Array.from({ length: MAX_WELLS }, () => new THREE.Vector3(0, 50, 10)) },
      uShipPos: { value: new THREE.Vector3() },
    };

    this.gridMesh = this.#buildGridMesh();
    this.group.add(this.gridMesh);

    // Pre-allocated reusable trajectory line buffers (zero per-frame allocations)
    this.orbitLine = this.#createReusableLine(0xf8f3e8, 0.72, false);
    this.burnLine = this.#createReusableLine(0xffb74d, 0.96, false);
    this.transferLine = this.#createReusableLine(0xf3d28f, 0.85, true);
    this.targetPreviewLine = this.#createReusableLine(0x7dd3fc, 0.70, false);

    this.group.add(this.orbitLine.line);
    this.group.add(this.burnLine.line);
    this.group.add(this.transferLine.line);
    this.group.add(this.targetPreviewLine.line);

    // Periapsis (PE) Gravity Slingshot highlight ring
    this.peGroup = new THREE.Group();
    this.peGroup.visible = false;
    const peRingGeo = new THREE.RingGeometry(4.2, 6.4, 36);
    const peRingMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const peRingMesh = new THREE.Mesh(peRingGeo, peRingMat);
    peRingMesh.rotation.x = Math.PI * 0.5;
    this.peGroup.add(peRingMesh);

    const peOuterGeo = new THREE.TorusGeometry(8.5, 0.24, 6, 36);
    const peOuterMat = new THREE.MeshBasicMaterial({
      color: 0xffe6a8,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const peOuterMesh = new THREE.Mesh(peOuterGeo, peOuterMat);
    peOuterMesh.rotation.x = Math.PI * 0.5;
    this.peGroup.add(peOuterMesh);

    this.peRingMat = peRingMat;
    this.peOuterMat = peOuterMat;
    this.group.add(this.peGroup);
  }

  #buildGridMesh() {
    const THREE = this.THREE;
    const geo = new THREE.PlaneGeometry(1, 1, 128, 128);
    geo.rotateX(-Math.PI * 0.5);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.uniforms,
      vertexShader: `
        #define MAX_WELLS 8
        uniform float uGridSpan;
        uniform vec3 uGridCenter;
        uniform int uWellCount;
        uniform vec3 uWellPos[MAX_WELLS];
        uniform vec3 uWellParams[MAX_WELLS]; // x = k*M, y = r0, z = radius
        varying vec3 vWorldPos;
        varying float vDepth;
        varying float vEdgeFade;

        void main() {
          vec3 wp = vec3(
            uGridCenter.x + position.x * uGridSpan,
            uGridCenter.y - 26.0,
            uGridCenter.z + position.z * uGridSpan
          );
          float totalDip = 0.0;
          for (int i = 0; i < MAX_WELLS; i++) {
            if (i >= uWellCount) break;
            vec2 d = wp.xz - uWellPos[i].xz;
            float r = length(d);
            float kM = uWellParams[i].x;
            float r0 = max(uWellParams[i].y, 8.0);
            float dip = kM / sqrt(r * r + r0 * r0);
            totalDip += dip;
          }
          wp.y -= totalDip;
          vWorldPos = wp;
          vDepth = totalDip;
          float radialNorm = length(position.xz) * 2.0;
          vEdgeFade = 1.0 - smoothstep(0.68, 1.0, radialNorm);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uGlobalOpacity;
        uniform vec3 uShipPos;
        varying vec3 vWorldPos;
        varying float vDepth;
        varying float vEdgeFade;

        float gridLine(vec2 coord, float spacing, float thickness) {
          vec2 p = coord / spacing;
          vec2 grid = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(1e-4));
          float d = min(grid.x, grid.y);
          return 1.0 - min(d / thickness, 1.0);
        }

        void main() {
          if (uGlobalOpacity <= 0.002 || vEdgeFade <= 0.002) discard;

          float fineLine = gridLine(vWorldPos.xz, 95.0, 1.05);
          float majorLine = gridLine(vWorldPos.xz, 380.0, 1.45);
          // Equipotential contour rings from spacetime well depth
          float eqCoord = vDepth * 0.16;
          float eqLine = 1.0 - min(abs(fract(eqCoord - 0.5) - 0.5) / max(fwidth(eqCoord), 1e-4) / 1.25, 1.0);

          float wellHeat = smoothstep(8.0, 95.0, vDepth);
          vec3 iceBlue = vec3(0.49, 0.83, 0.99);
          vec3 champagneGold = vec3(0.95, 0.82, 0.56);
          vec3 redshiftAmber = vec3(1.00, 0.64, 0.28);

          vec3 col = mix(iceBlue, champagneGold, clamp(majorLine * 0.75 + wellHeat * 0.85, 0.0, 1.0));
          col = mix(col, redshiftAmber, smoothstep(55.0, 145.0, vDepth));

          float shipDist = length(vWorldPos.xz - uShipPos.xz);
          float shipGlow = exp(-shipDist / 260.0) * 0.35;

          float lineMask = max(fineLine * 0.28, max(majorLine * 0.68, eqLine * wellHeat * 0.75));
          float wellGlow = wellHeat * 0.12 + shipGlow * lineMask;
          float alpha = (lineMask + wellGlow) * vEdgeFade * uGlobalOpacity;

          if (alpha <= 0.004) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
        }
      `,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -2;
    return mesh;
  }

  #createReusableLine(colorHex, opacity, dashed) {
    const THREE = this.THREE;
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(MAX_LINE_PTS * 3);
    const attr = new THREE.BufferAttribute(posArr, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attr);
    geo.setDrawRange(0, 0);

    const mat = dashed
      ? new THREE.LineDashedMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        dashSize: 18,
        gapSize: 10,
        depthWrite: false,
      })
      : new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        depthWrite: false,
      });

    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    line.visible = false;
    return { line, geo, attr, posArr, mat, dashed };
  }

  #updateLinePoints(slot, points) {
    if (!Array.isArray(points) || points.length < 2) {
      slot.line.visible = false;
      slot.geo.setDrawRange(0, 0);
      return;
    }
    const count = Math.min(MAX_LINE_PTS, points.length);
    for (let i = 0; i < count; i += 1) {
      const p = points[i];
      slot.posArr[i * 3] = Number.isFinite(p?.x) ? p.x : 0;
      slot.posArr[i * 3 + 1] = Number.isFinite(p?.y) ? p.y : 0;
      slot.posArr[i * 3 + 2] = Number.isFinite(p?.z) ? p.z : 0;
    }
    slot.attr.needsUpdate = true;
    slot.geo.setDrawRange(0, count);
    if (slot.dashed) slot.line.computeLineDistances();
    slot.line.visible = true;
  }

  configureSystem(bodies = [], centerPos = { x: 0, y: 0, z: 0 }) {
    this.centerPos.set(centerPos.x || 0, centerPos.y || 0, centerPos.z || 0);
    this.uniforms.uGridCenter.value.copy(this.centerPos);

    const sorted = [...(Array.isArray(bodies) ? bodies : [])]
      .filter((b) => b && b.pos)
      .sort((a, b) => (b.mass || b.radius || 0) - (a.mass || a.radius || 0))
      .slice(0, MAX_WELLS);

    this.wells = sorted;
    this.wellCount = sorted.length;
    this.uniforms.uWellCount.value = this.wellCount;

    let maxSpan = 1600;
    for (let i = 0; i < MAX_WELLS; i += 1) {
      if (i < sorted.length) {
        const b = sorted[i];
        const r = Math.max(4, b.radius || 12);
        const m = Math.max(10, b.mass || Math.pow(r, 1.5) * 3);
        const kM = Math.min(18000, Math.max(1400, Math.sqrt(m) * 42));
        const r0 = Math.max(22, r * 1.45);
        this.uniforms.uWellPos.value[i].set(b.pos.x || 0, b.pos.y || 0, b.pos.z || 0);
        this.uniforms.uWellParams.value[i].set(kM, r0, r);
        const d = Math.hypot((b.pos.x || 0) - this.centerPos.x, (b.pos.z || 0) - this.centerPos.z);
        maxSpan = Math.max(maxSpan, d * 2.45 + 600);
      } else {
        this.uniforms.uWellPos.value[i].set(0, 0, 0);
        this.uniforms.uWellParams.value[i].set(0, 50, 10);
      }
    }
    this.gridSpan = Math.min(6800, maxSpan);
    this.uniforms.uGridSpan.value = this.gridSpan;
  }

  setVisibilityMode(mode) {
    if (['off', 'auto', 'on'].includes(mode)) {
      this.visibilityMode = mode;
    }
    return this.visibilityMode;
  }

  updateTrajectory(telemetry) {
    if (!telemetry || telemetry.state === 'FREE') {
      this.#updateLinePoints(this.orbitLine, null);
      this.#updateLinePoints(this.burnLine, null);
      this.#updateLinePoints(this.transferLine, null);
      this.#updateLinePoints(this.targetPreviewLine, null);
      this.peGroup.visible = false;
      return;
    }
    this.#updateLinePoints(this.orbitLine, telemetry.orbitCurvePoints);
    this.#updateLinePoints(this.burnLine, telemetry.burnArcPoints);
    this.#updateLinePoints(this.transferLine, telemetry.transferCurvePoints);
    this.#updateLinePoints(this.targetPreviewLine, telemetry.targetOrbitPoints);

    if (telemetry.periapsisPoint && ['ESCAPE_BURN', 'TRANSFER_CRUISE', 'GRAVITY_SLINGSHOT'].includes(telemetry.state)) {
      this.peGroup.position.set(
        telemetry.periapsisPoint.x || 0,
        telemetry.periapsisPoint.y || 0,
        telemetry.periapsisPoint.z || 0,
      );
      this.peGroup.visible = true;
    } else {
      this.peGroup.visible = false;
    }
  }

  update(elapsed = 0, shipPos = null, telemetry = null) {
    this.uniforms.uTime.value = elapsed;
    if (shipPos) {
      this.uniforms.uShipPos.value.set(shipPos.x || 0, shipPos.y || 0, shipPos.z || 0);
    }

    let targetOpacity = 0.0;
    if (this.visibilityMode === 'on') {
      targetOpacity = 0.88;
    } else if (this.visibilityMode === 'auto') {
      const activeOrbital = telemetry && ['ESCAPE_BURN', 'TRANSFER_CRUISE', 'GRAVITY_SLINGSHOT', 'METRIC_SURF'].includes(telemetry.state);
      let nearWell = false;
      if (shipPos && this.wellCount > 0) {
        for (let i = 0; i < this.wellCount; i += 1) {
          const wp = this.uniforms.uWellPos.value[i];
          const rWell = this.uniforms.uWellParams.value[i].z;
          const d = Math.hypot((shipPos.x || 0) - wp.x, (shipPos.z || 0) - wp.z);
          if (d < Math.max(360, rWell * 5.0)) {
            nearWell = true;
            break;
          }
        }
      }
      targetOpacity = activeOrbital ? 0.78 : (nearWell ? 0.42 : 0.04);
    }

    this.currentOpacity += (targetOpacity - this.currentOpacity) * 0.12;
    this.uniforms.uGlobalOpacity.value = this.currentOpacity;
    this.gridMesh.visible = this.currentOpacity > 0.003;

    if (this.peGroup.visible) {
      const pulse = 1.0 + 0.14 * Math.sin(elapsed * 4.2);
      this.peGroup.scale.setScalar(pulse);
      this.peGroup.rotation.y = elapsed * 1.1;
    }

    this.updateTrajectory(telemetry);
  }

  dispose() {
    this.gridMesh.geometry.dispose();
    this.gridMesh.material.dispose();
    for (const slot of [this.orbitLine, this.burnLine, this.transferLine, this.targetPreviewLine]) {
      slot.geo.dispose();
      slot.mat.dispose();
    }
    this.peGroup.traverse((child) => {
      if (child.isMesh) {
        child.geometry.dispose();
        child.material.dispose();
      }
    });
  }
}
