import * as THREE from 'three';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';

// Keep the real orbit hierarchy, lighting directions and pick meshes interactive
// while the driver links high-detail programs. No separate simulation or camera.
function preview(body, star, material) {
  const baseColor = new THREE.Color(star ? '#ffcf76' : (body?.color ?? '#9bb4d2'));
  // Reuse the detailed globe's seed and local coordinates. A pilot can zoom
  // in while the full shader is linking, even on the very first visit.
  const type = body?.classification && body.planetType;
  const rimColor = star
    ? new THREE.Color('#fff5d8')
    : baseColor.clone().lerp(new THREE.Color('#9cd2ff'), 0.42);
  return new THREE.ShaderMaterial({
    defines: type ? { ROUTE_WORLD: 1 } : {},
    uniforms: {
      tint: { value: baseColor },
      rimTint: { value: rimColor },
      star: { value: Boolean(star) },
      seed: material.uniforms?.uWorldSeed ?? material.uniforms?.uSeed ?? { value: 0 },
      climate: { value: ({ ecumenopolis:1, ocean:2, gas:3, iceGiant:3, lava:4 })[type] ?? 0 },
    },
    vertexShader: `
      varying vec3 n, lightDir, eye;
      varying vec3 localP;
      void main() {
        localP = position;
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
      #ifdef ROUTE_WORLD
        varying vec3 localP;
        uniform float seed, climate;
        ${sphereNoiseGLSL}
      #endif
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
          #ifdef ROUTE_WORLD
            vec3 p = normalize(localP);
            vec3 q = p + vec3(.53,.18,.71)*seed;
            float basin = field3(q*3.);
            float ridge = field3(q*8.+basin*1.6);
            float sand = field3(q*22.+ridge*1.7);
            float h = .45*basin+.3*ridge+.18*sand;
            float day = smoothstep(-.12,.2,dot(N,L));
            vec3 base = tint*(.36+1.22*h);
            vec3 glow = vec3(0.);
            if (climate == 1. || climate == 2.) {
              float land = climate == 1. ? smoothstep(.44,.5,h) : 0.;
              base = mix(vec3(.005,.022,.061),vec3(.106,.147,.15)*(.56+sand),land);
              float cloud = field3(p*7.+seed)+.16*(sand-.5);
              base = mix(base,vec3(.72,.83,.93),smoothstep(.55,.96,cloud)*.7);
              float light = smoothstep(.65,.98,field3(q*157.));
              glow = vec3(1.12,.62,.22)*land*light*(1.-day)*smoothstep(.48,.74,sand);
            } else if (climate == 3.) {
              float band = sin(31.*p.y+3.*ridge+1.2*sand);
              base = mix(tint*.34,mix(tint,vec3(.9,.92,1.),.44),.5+.34*band+.28*(sand-.5));
            } else if (climate == 4.) {
              glow = vec3(1.32,.22,.013)*(1.-smoothstep(.004,.051,abs(h-.46)));
            }
            col = base*(.025+ndl) + glow + rimTint*fresnel*.28;
          #endif
          gl_FragColor = vec4(col, 1.);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// 轻量星环预览材质：让土星/带环气态巨星在首帧就能显示标志性环廓，再无痕升级为冰晶环带与本影
function ringPreview(mat, route) {
  const innerR = mat?.uniforms?.uInnerRadius?.value ?? 1.38;
  const outerR = mat?.uniforms?.uOuterRadius?.value ?? 2.55;
  const tint = mat?.uniforms?.uDustTint?.value?.clone?.() ?? new THREE.Color('#e6d7b8');
  return new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: innerR },
      uOuter: { value: outerR },
      uTint: { value: tint },
      uRadius: { value: route ? mat.uniforms.uPlanetRadius?.value ?? 0 : 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vLocal;
      varying vec3 vToStar;
      void main() {
        vLocal = position;
        vToStar = -modelMatrix[3].xyz * mat3(modelMatrix);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vLocal;
      uniform float uInner;
      uniform float uOuter;
      uniform vec3 uTint;
      uniform float uRadius;
      varying vec3 vToStar;
      void main() {
        float r = length(vLocal.xz);
        float t = clamp((r - uInner) / max(0.001, uOuter - uInner), 0.0, 1.0);
        float edge = smoothstep(0.0, 0.06, t) * (1.0-smoothstep(0.92, 1.0, t));
        float cassini = 1.0 - 0.68 * exp(-pow((t - 0.64) / 0.045, 2.0));
        float band = 0.72 + 0.28 * cos(t * 26.0);
        float alpha = clamp(edge * cassini * band * 0.68, 0.0, 0.78);
        float sunlight = 1.;
        if (uRadius > 0.) {
          vec3 sun = normalize(vToStar);
          vec3 d = vLocal - sun*min(0.,dot(vLocal,sun));
          sunlight = mix(.07,.73,smoothstep(.94,1.06,length(d)/uRadius));
          alpha *= .69 + .17*cos(t*76.) + .11*cos(t*149.);
        }
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uTint * (0.78 + 0.24 * band) * sunlight, alpha);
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
      previews.set(object, preview(bodies.get(object), object === data.sunCore, mat));
    } else if (isSaturnDisk && !previews.has(object)) {
      previews.set(object, ringPreview(mat, data.procedural));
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

  function dispose(retireMaterial) {
    hidden.dispose();
    previews.forEach(material => {
      if (retireMaterial) retireMaterial(material);
      else material.dispose();
    });
    previews.clear();
    pending.clear();
    coreObjects.clear();
  }

  function begin(camera, target, { previewOnly = false, departing = false, focusId } = {}) {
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
        let focus;
        for (const [object, entry] of pending) {
          if (!entry.program) {
            if (focusId && bodies.get(object)?.id === focusId) focus = object;
            continue;
          }
          if (entry.program.isReady()) markReady(object);
          else inFlight += 1;
        }
        const maxInFlight = parallel ? 3 : 1;
        let budget = departing ? 0 : (parallel ? Math.max(0, Math.min(2, maxInFlight - inFlight)) : 1);
        function submit(object, entry) {
          // Compile just this material, never the object's entire subtree.
          const proxy = Object.create(object);
          proxy.children = [];
          renderer.compile(proxy, camera, scene);
          entry.program = renderer.properties.get(entry.mat).currentProgram;
          budget--;
          if (entry.program?.isReady()) markReady(object);
        }
        if (focus && budget > 0) submit(focus, pending.get(focus));
        for (const [object, entry] of pending) {
          if (budget <= 0) break;
          if (!entry.program && object !== focus) submit(object, entry);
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
