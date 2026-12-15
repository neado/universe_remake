import * as THREE from 'three';

const { clamp, smoothstep } = THREE.MathUtils;
const INV_TURN = 1 / (2 * Math.PI);
const LAYER_STRENGTHS = [0.33, 1, 0.43];

function seedPhase(seed) {
  let hash = 2166136261;
  for (const char of String(seed)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) / 0x100000000;
}

function makeArmPath(segments) {
  const samples = [];
  let previousAngle;
  for (const point of segments) {
    if (point.branch) continue;
    const radius = Math.hypot(point.x, point.z);
    const raw = Math.atan2(point.z, point.x);
    const angle = previousAngle === undefined
      ? raw : raw + 2 * Math.PI * Math.round((previousAngle - raw) * INV_TURN);
    samples.push({ angle, radius, y: point.y, opacity: point.opacity });
    previousAngle = angle;
  }
  if (samples.length < 3) return [];
  samples.sort((a, b) => a.angle - b.angle);
  const start = samples[0].angle;
  const extent = samples.at(-1).angle - start;
  if (extent < 0.05) return [];

  const steps = Math.ceil(extent / 0.026);
  const path = [];
  let distance = 0;
  for (let index = 0; index <= steps; index++) {
    const angle = start + extent * index / steps;
    let weightSum = 0;
    let deltaSum = 0;
    let deltaSquaredSum = 0;
    let radiusSum = 0;
    let deltaRadiusSum = 0;
    let ySum = 0;
    let opacitySum = 0;
    let nearest = Infinity;
    for (const sample of samples) {
      const delta = sample.angle - angle;
      nearest = Math.min(nearest, Math.abs(delta));
      const weight = Math.exp(-0.5 * (delta / 0.13) ** 2);
      weightSum += weight;
      deltaSum += delta * weight;
      deltaSquaredSum += delta * delta * weight;
      radiusSum += sample.radius * weight;
      deltaRadiusSum += sample.radius * delta * weight;
      ySum += sample.y * weight;
      opacitySum += sample.opacity * weight;
    }

    // A local linear fit follows the spiral through branch-free samples without
    // inheriting their high-frequency radial jitter or flattening the end slopes.
    const determinant = weightSum * deltaSquaredSum - deltaSum * deltaSum;
    const radius = determinant > 1e-8
      ? (radiusSum * deltaSquaredSum - deltaRadiusSum * deltaSum) / determinant
      : radiusSum / weightSum;
    const x = radius * Math.cos(angle);
    const z = radius * Math.sin(angle);
    const previous = path.at(-1);
    if (previous) distance += Math.hypot(x - previous.x, z - previous.z);
    path.push({
      x, z, radius, distance,
      y: ySum / weightSum,
      // A sparse interval can disperse smoothly without exposing a mesh end.
      opacity: (opacitySum / weightSum) * (1 - smoothstep(nearest, 0.05, 0.15)),
    });
  }
  return path;
}

function makeArmGeometry(path, toWorld, phase, depthLayer) {
  const positions = [];
  const plane = [];
  const uvs = [];
  const opacities = [];
  const indices = [];
  const layerOffset = depthLayer - 1;
  for (let index = 0; index < path.length; index++) {
    const point = path[index];
    const before = path[Math.max(0, index - 1)];
    const after = path[Math.min(path.length - 1, index + 1)];
    const dx = after.x - before.x;
    const dz = after.z - before.z;
    const length = Math.hypot(dx, dz);
    const nx = dz / length;
    const nz = -dx / length;
    const ripple = Math.sin(point.distance * 22 + phase * 6.283)
      + 0.46 * Math.sin(point.distance * 51 + phase * 19);
    const width = (0.024 + point.radius * 0.016) * (1 + ripple * 0.16);
    const offset = -0.014 + ripple * 0.0035 + layerOffset * (0.010 + point.radius * 0.008);
    const y = point.y * 0.50 + layerOffset * (0.013 + point.radius * 0.012);
    for (const across of [-1, 1]) {
      const x = point.x + nx * (offset + across * width);
      const z = point.z + nz * (offset + across * width);
      const world = toWorld({ x, y, z });
      positions.push(world.x, world.y, world.z);
      plane.push(x, z);
      uvs.push(across, point.distance);
      opacities.push(point.opacity);
    }
    if (index > 0) {
      const vertex = index * 2;
      indices.push(vertex - 2, vertex - 1, vertex, vertex - 1, vertex + 1, vertex);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aGalaxyPlane', new THREE.Float32BufferAttribute(plane, 2));
  geometry.setAttribute('aOpacity', new THREE.Float32BufferAttribute(opacities, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

function makeMaterial(phase, length, strength, depthLayer) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uStrength: { value: 0.58 },
      uDetail: { value: 1 },
      uPhase: { value: phase * 29 + depthLayer * 1.7 },
      uLength: { value: length },
      uDensity: { value: strength * LAYER_STRENGTHS[depthLayer] },
    },
    vertexShader: `
      attribute vec2 aGalaxyPlane;
      attribute float aOpacity;
      varying vec2 vUv;
      varying vec2 vGalaxyPlane;
      varying float vOpacity;
      void main() {
        vUv = uv;
        vGalaxyPlane = aGalaxyPlane;
        vOpacity = aOpacity;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uStrength;
      uniform float uDetail;
      uniform float uPhase;
      uniform float uLength;
      uniform float uDensity;
      varying vec2 vUv;
      varying vec2 vGalaxyPlane;
      varying float vOpacity;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
          mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y);
      }

      void main() {
        float along = vUv.y;
        float across = vUv.x;
        float broad = noise(vec2(along * 13., across * 0.65) + uPhase);
        float grain = noise(vec2(along * 47., across * 3.6) + uPhase * 1.7);
        float raggedCenter = (broad - 0.5) * 0.36 + (grain - 0.5) * 0.11 * uDetail;
        float width = mix(0.37, 0.70, broad);
        float lane = 1.0 - smoothstep(0.04, width, abs(across - raggedCenter));
        float sides = 1.0 - smoothstep(0.64, 1.0, abs(across));
        float ends = smoothstep(0.0, 0.16, min(along, uLength - along));
        float radius = length(vGalaxyPlane);
        float disk = smoothstep(0.15, 0.28, radius) * (1.0 - smoothstep(0.62, 0.87, radius));
        float clouds = 0.17 + 0.83 * smoothstep(0.28, 0.77, broad);
        float mottling = clouds * mix(1.0, mix(0.68, 1.0, grain), uDetail);
        float alpha = lane * sides * ends * disk * mottling * vOpacity * uStrength * uDensity * 0.62;
        // The lane absorbs previously drawn light and cannot light up empty sky.
        gl_FragColor = vec4(0.0, 0.0, 0.0, alpha);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    forceSinglePass: true,
  });
}

export function createGalacticDust(layout, toWorld, seed = layout?.seed ?? 'ATLAS-7') {
  const group = new THREE.Group();
  const arms = Array.isArray(layout?.arms) ? layout.arms : [];
  let vertices = 0;
  for (const arm of arms) {
    const path = makeArmPath(arm.segments);
    if (!path.length) continue;
    const phase = seedPhase(`${seed}:${arm.id}`);
    for (let depthLayer = 0; depthLayer < LAYER_STRENGTHS.length; depthLayer++) {
      const geometry = makeArmGeometry(path, toWorld, phase, depthLayer);
      const material = makeMaterial(phase, path.at(-1).distance, arm.strength ?? 1, depthLayer);
      const mesh = new THREE.Mesh(geometry, material);
      // Keep the resolved stars in front of the main lane and let the thinnest
      // foreground wisps attenuate a small fraction of their light as well.
      mesh.renderOrder = depthLayer === 2 ? 0.02 : -0.38 + depthLayer * 0.01;
      mesh.userData.dustLayer = depthLayer;
      group.add(mesh);
      vertices += geometry.getAttribute('position').count;
    }
  }

  group.userData.update = (dustStrength = 1, quality = 'high') => {
    const strength = clamp(Number(dustStrength) || 0, 0, 1.7);
    const detail = quality === 'low' ? 0.25 : quality === 'balanced' ? 0.58 : 1;
    group.visible = strength > 0;
    for (const mesh of group.children) {
      mesh.visible = quality !== 'low' || mesh.userData.dustLayer === 1;
      mesh.material.uniforms.uStrength.value = strength;
      mesh.material.uniforms.uDetail.value = detail;
    }
  };
  group.userData.stats = { meshes: group.children.length, vertices, drawCalls: group.children.length };
  return group;
}
