import * as THREE from 'three';

// Keep the real orbit hierarchy, lighting directions and pick meshes interactive
// while the driver links high-detail programs. No separate simulation or camera.
function preview(body, star) {
  const baseColor = new THREE.Color(star ? '#ffcf76' : (body?.color ?? '#9bb4d2'));
  const rimColor = star
    ? new THREE.Color('#fff5d8')
    : baseColor.clone().lerp(new THREE.Color('#9cd2ff'), 0.42);
  return new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: baseColor },
      rimTint: { value: rimColor },
      star: { value: Boolean(star) },
    },
    vertexShader: `
      varying vec3 n, lightDir, eye;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        n = mat3(modelMatrix) * normal;
        lightDir = -modelMatrix[3].xyz;
        eye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 n, lightDir, eye;
      uniform vec3 tint;
      uniform vec3 rimTint;
      uniform bool star;
      void main() {
        vec3 N = normalize(n);
        vec3 V = normalize(eye);
        float facing = max(0., dot(N, V));
        if (star) {
          vec3 core = mix(tint, rimTint, pow(facing, 1.35));
          float power = 1.65 + 2.45 * facing;
          gl_FragColor = vec4(core * power, 1.);
        } else {
          vec3 L = length(lightDir) > 0.0001 ? normalize(lightDir) : vec3(0., 1., 0.);
          float ndl = max(0., dot(N, L));
          float softDiff = smoothstep(-0.18, 0.92, dot(N, L));
          float fresnel = pow(1. - facing, 2.8) * (0.28 + 0.72 * softDiff);
          vec3 col = tint * (0.11 + 1.28 * ndl) + rimTint * fresnel * 0.46;
          gl_FragColor = vec4(col, 1.);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// 轻量星环预览材质：让土星/带环气态巨星在首帧就能显示标志性环廓，再无痕升级为冰晶环带与本影
function ringPreview(mat) {
  const innerR = mat?.uniforms?.uInnerRadius?.value ?? 1.38;
  const outerR = mat?.uniforms?.uOuterRadius?.value ?? 2.55;
  const tint = mat?.uniforms?.uDustTint?.value?.clone?.() ?? new THREE.Color('#e6d7b8');
  return new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: innerR },
      uOuter: { value: outerR },
      uTint: { value: tint },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vLocal;
      uniform float uInner;
      uniform float uOuter;
      uniform vec3 uTint;
      void main() {
        float r = length(vLocal.xz);
        float t = clamp((r - uInner) / max(0.001, uOuter - uInner), 0.0, 1.0);
        float edge = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.92, t);
        float cassini = 1.0 - 0.68 * exp(-pow((t - 0.64) / 0.045, 2.0));
        float band = 0.72 + 0.28 * cos(t * 26.0);
        float alpha = clamp(edge * cassini * band * 0.68, 0.0, 0.78);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uTint * (0.78 + 0.24 * band), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function isImmediateLightObject(object, data) {
  if (!object) return true;
  if (object === data.sunGlint || object === data.sunTint || object === data.zodiacalDisk) return true;
  if (object.userData?.nativeTrueFormGlobe || object.userData?.sirius3NativeOrbit || object.userData?.eosNativeOrbit || object.name === 'sirius-3-native-rings') return true;
  if (object.isSprite || object.isLine || object.isLineSegments || object.isPoints) return true;
  return false;
}

export function prepareSolarMaterials(scene, data, renderer) {
  // The pilot's ship can become visible on the very next frame. Include its
  // entire silhouette in the first batch, never swap individual rings for
  // the hidden material while leaving the core on screen.
  const shipParts = new Set();
  data.cosmicCruiser?.root?.traverse(part => shipParts.add(part));
  const bodies = new Map();
  for (const { model, body } of data.planets ?? []) {
    if (model) bodies.set(model, body);
  }
  for (const moon of data.moonsAll ?? []) {
    if (moon?.model) bodies.set(moon.model, moon);
  }
  if (data.sunCore?.material?.isShaderMaterial) {
    bodies.set(data.sunCore, null);
  }

  const coreObjects = new Set();
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const previews = new Map();
  const pending = new Map();
  const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
  const dome = data.solarBackdrop?.getObjectByName('solar-deep-galaxy-dome') ?? null;
  const skyReady = Boolean(parallel && dome && renderer.properties.get(dome.material).currentProgram?.isReady());
  if (dome && !skyReady) {
    const sky = dome.material.clone();
    sky.uniforms = dome.material.uniforms;
    sky.defines = { ...(dome.material.defines || {}), SOLAR_PREVIEW: 1 };
    previews.set(dome, sky);
  }

  let first = true;
  let initialTotal = 0;

  function enqueue(object, { isCore = false, deferPbr = false } = {}) {
    if (!object || !object.visible) return;
    const mat = object.material;
    if (!mat || Array.isArray(mat) || pending.has(object)) return;
    if (object === dome && skyReady) return;
    if (isImmediateLightObject(object, data)) return;

    const isSaturnDisk = object.name === 'SaturnRingDisk';
    const isShader = Boolean(mat.isShaderMaterial || mat.isRawShaderMaterial);
    const isHeavyPbr = Boolean(deferPbr && (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial));
    if (!isShader && !isHeavyPbr) return;

    // 保留极轻量短着色器立即可见；其余中等与复杂着色器统一分帧编译，避免首帧堆叠卡顿
    if (isShader && !bodies.has(object) && !isSaturnDisk && object !== dome && object.parent !== data.sciFiGrid) {
      const fragLen = mat.fragmentShader?.length ?? 0;
      if (fragLen < 520) return;
    }

    if (bodies.has(object) && !previews.has(object)) {
      previews.set(object, preview(bodies.get(object), object === data.sunCore));
    } else if (isSaturnDisk && !previews.has(object)) {
      previews.set(object, ringPreview(mat));
    }

    if (isCore || object === dome || object === data.sunCore || isSaturnDisk) {
      coreObjects.add(object);
    }
    pending.set(object, { mat, program: null });
  }

  // 分层优先级入队：
  // 1) 深空全景天幕（未在银河空闲期预编时）
  if (dome && !skyReady) enqueue(dome, { isCore: true });
  // 2) 中心恒星（若为复合奇观 Group，遍历其子网但不遮挡主体轮廓）
  if (data.sunCore?.material?.isShaderMaterial) {
    enqueue(data.sunCore, { isCore: true });
  }
  // 3) 八大行星本体与土星主环（第一视觉重心）
  for (const planet of data.planets ?? []) {
    enqueue(planet.model, { isCore: true });
    const ringDisk = planet.model?.userData?.saturnRingShowcase?.group?.getObjectByName('SaturnRingDisk');
    if (ringDisk) enqueue(ringDisk, { isCore: true });
  }
  // 4) 行星附着特效（大气壳、云壳、天王星环）、太阳外层日冕/日珥、观测站 PBR 与其余全部次级网格
  for (const planet of data.planets ?? []) {
    const obs = planet.object?.userData?.observatory;
    if (obs) obs.traverse((child) => enqueue(child, { deferPbr: true }));
  }
  scene.traverse(obj => { if (!shipParts.has(obj)) enqueue(obj); });
  initialTotal = pending.size;

  function markReady(object) {
    pending.delete(object);
    coreObjects.delete(object);
    // 完整深空天幕刚就绪时，从 uDetailBlend = 0 起步，在后续帧内优雅淡入彩色发射星云与河外星系
    if (object === dome && dome?.material?.uniforms?.uDetailBlend) {
      dome.material.uniforms.uDetailBlend.value = 0.0;
    }
  }

  function dispose() {
    hidden.dispose();
    previews.forEach((material) => material.dispose());
    previews.clear();
    pending.clear();
    coreObjects.clear();
  }

  function begin(camera, target, { previewOnly = false, departing = false } = {}) {
    // Earth may replace its material asynchronously after the GLB resolves.
    for (const [object, entry] of pending) {
      if (entry.mat === object.material) continue;
      pending.delete(object);
      coreObjects.delete(object);
      object.traverse((child) => enqueue(child));
    }
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      if (!first && !previewOnly) {
        // 限制同时在途编译数，防止 D3D11 编译线程池堆积导致首帧与拉焦期长帧卡顿
        let inFlight = 0;
        for (const [object, entry] of pending) {
          if (!entry.program) continue;
          if (entry.program.isReady()) markReady(object);
          else inFlight += 1;
        }
        const maxInFlight = parallel ? 3 : 1;
        let budget = departing ? 0 : (parallel ? Math.max(0, Math.min(2, maxInFlight - inFlight)) : 1);
        for (const [object, entry] of pending) {
          if (budget <= 0) break;
          if (!entry.program) {
            // Compile just this material, never the object's entire subtree.
            const proxy = Object.create(object);
            proxy.children = [];
            renderer.compile(proxy, camera, scene);
            entry.program = renderer.properties.get(entry.mat).currentProgram;
            budget--;
            if (entry.program?.isReady()) markReady(object);
          }
        }
      }
      for (const object of pending.keys()) object.material = previews.get(object) ?? hidden;
      // Submit the visible pass together so the first draw doesn't serialize
      // every orbit, marker, star and preview shader on the render thread.
      if (first && parallel) renderer.compile(scene, camera);
      first = false;
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  function end() {
    for (const [object, { mat }] of pending) object.material = mat;
  }

  function warm(camera, target, options) {
    try {
      begin(camera, target, options);
    } finally {
      end();
    }
  }

  return {
    get total() { return initialTotal; },
    get remaining() { return pending.size; },
    get coreRemaining() { return coreObjects.size; },
    get coreReady() { return coreObjects.size === 0; },
    get progress() {
      return initialTotal > 0 ? Math.max(0, Math.min(1, 1 - pending.size / initialTotal)) : 1;
    },
    parallel,
    dispose,
    begin,
    end,
    warm,
  };
}
