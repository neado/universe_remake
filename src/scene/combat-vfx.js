import * as THREE from 'three';

let sharedSparkTex = null;
function getSparkTexture() {
  if (sharedSparkTex) return sharedSparkTex;
  const c = document.createElement('canvas');
  c.width = 48; c.height = 48;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.75)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 48, 48);
  sharedSparkTex = new THREE.CanvasTexture(c);
  sharedSparkTex.colorSpace = THREE.SRGBColorSpace;
  return sharedSparkTex;
}

/**
 * 轻量级 3D 战斗瞬态特效管理器：
 * - 能量光束（激光/脉冲炮）
 * - 命中火花 & 爆炸冲击波环
 */
export class CombatVFX {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
  }

  spawnBeam(from, to, color = '#78f2e6', duration = 0.16, radius = 0.065) {
    const start = new THREE.Vector3(from.x, from.y, from.z);
    const end = new THREE.Vector3(to.x, to.y, to.z);
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    if (len < 0.05) return;

    const geo = new THREE.CylinderGeometry(radius * 0.65, radius, len, 8, 1, true);
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0, len * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start);
    mesh.lookAt(end);
    this.scene.add(mesh);

    this.items.push({
      mesh,
      age: 0,
      duration,
      update: (t) => {
        const inv = 1 - t;
        mat.opacity = inv * inv * 0.95;
        const s = 0.4 + inv * 0.85;
        mesh.scale.set(s, s, 1);
      },
      dispose: () => {
        this.scene.remove(mesh);
        geo.dispose();
        mat.dispose();
      },
    });
  }

  spawnImpact(pos, color = '#ffb86c', scale = 1.0, burst = false) {
    const origin = new THREE.Vector3(pos.x, pos.y, pos.z);
    const group = new THREE.Group();
    group.position.copy(origin);

    // 冲击波光环
    const ringGeo = new THREE.RingGeometry(0.18 * scale, 0.34 * scale, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    group.add(ring);

    // 闪光核心
    const coreGeo = new THREE.SphereGeometry(0.28 * scale, 12, 10);
    const coreMat = new THREE.MeshBasicMaterial({
      color: '#fff6e0',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    group.add(core);

    // 火花碎片粒子
    const sparkCount = burst ? 28 : 12;
    const positions = new Float32Array(sparkCount * 3);
    const velocities = [];
    for (let i = 0; i < sparkCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = (burst ? 9.5 : 4.5) * scale * (0.45 + Math.random() * 0.85);
      velocities.push(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd,
        Math.sin(phi) * Math.sin(theta) * spd
      );
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color,
      map: getSparkTexture(),
      size: (burst ? 0.85 : 0.42) * scale,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    group.add(sparks);

    this.scene.add(group);
    const duration = burst ? 0.65 : 0.32;

    this.items.push({
      mesh: group,
      age: 0,
      duration,
      update: (t, dt, camera) => {
        if (camera) ring.quaternion.copy(camera.quaternion);
        const expand = 1 + t * (burst ? 7.5 : 3.2);
        ring.scale.setScalar(expand);
        ringMat.opacity = (1 - t) * (1 - t) * 0.88;
        core.scale.setScalar(Math.max(0.01, (1 - t * 1.4) * (burst ? 2.4 : 1.1)));
        coreMat.opacity = Math.max(0, 1 - t * 1.6);

        const arr = sparkGeo.attributes.position.array;
        const drag = Math.pow(0.18, dt);
        for (let i = 0; i < sparkCount; i++) {
          velocities[i * 3] *= drag;
          velocities[i * 3 + 1] *= drag;
          velocities[i * 3 + 2] *= drag;
          arr[i * 3] += velocities[i * 3] * dt;
          arr[i * 3 + 1] += velocities[i * 3 + 1] * dt;
          arr[i * 3 + 2] += velocities[i * 3 + 2] * dt;
        }
        sparkGeo.attributes.position.needsUpdate = true;
        sparkMat.opacity = (1 - t) * 0.95;
      },
      dispose: () => {
        this.scene.remove(group);
        ringGeo.dispose();
        ringMat.dispose();
        coreGeo.dispose();
        coreMat.dispose();
        sparkGeo.dispose();
        sparkMat.dispose();
      },
    });
  }

  update(dt, camera) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.age += dt;
      const t = Math.min(1, item.age / item.duration);
      item.update(t, dt, camera);
      if (item.age >= item.duration) {
        item.dispose();
        this.items.splice(i, 1);
      }
    }
  }

  dispose() {
    for (const item of this.items) item.dispose();
    this.items.length = 0;
  }
}
