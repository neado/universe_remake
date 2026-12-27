import { createFeatheredAtmosphereMesh } from './planetary-physics-engine.js';

const bakeJobs = new Map();

// Keep the transfer horizon active until the detailed surface can draw.
// The simple sphere remains a fallback during the approach to orbit.
function installOrbitPreview(primary, id) {
  const material = primary?.material;
  const colour = id === 'mars' ? 0xc76c3b : 0x858999;
  if (material?.isMeshStandardMaterial) {
    material.color?.setHex(colour);
    material.roughness = id === 'mars' ? 0.94 : 0.98;
    material.metalness = 0;
  }
  primary.userData.showcasePreview = true;
  primary.userData.showcaseSurfacePhase = 'preview';
  // Keep the transfer dome visible until the baked surface is actually
  // attached. A flat MeshStandard sphere is useful as a GPU warm-up, but it
  // is not a presentable Moon/Mars view during the first orbit frames.
  primary.userData.showcaseSurfaceReady = false;
  primary.userData.showcaseMaterialCompiled = false;
  primary.userData.showcaseMaterialReady = false;
}

function scheduleNextFrame(callback) {
  if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(callback);
  return setTimeout(callback, 0);
}

function createWorkerJob(id, radius) {
  if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL?.createObjectURL !== 'function'
      || typeof __SHOWCASE_WORKER__ === 'undefined') {
    return Promise.reject(new Error('showcase worker bundle unavailable'));
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([__SHOWCASE_WORKER__], { type: 'text/javascript' }));
    let worker;
    let timer;
    let settled = false;
    const clean = () => {
      if (timer) clearTimeout(timer);
      worker?.terminate();
      URL.revokeObjectURL(url);
    };
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clean();
      fn(value);
    };
    try {
      worker = new Worker(url, { name: 'atlas-' + id + '-showcase-bake' });
      worker.onmessage = ({ data }) => data?.error
        ? finish(reject, new Error(data.error))
        : data?.id === id ? finish(resolve, data)
          : finish(reject, new Error('unexpected surface worker response'));
      worker.onerror = (event) => finish(reject, new Error(event?.message || 'showcase worker failed'));
      timer = setTimeout(() => finish(reject, new Error('showcase worker timed out')), 120000);
      worker.postMessage({ id, radius });
    } catch (error) {
      finish(reject, error);
    }
  });
}

async function loadSurface(id, radius) {
  const asset = typeof __SHOWCASE_ASSETS__ === 'undefined' ? null : __SHOWCASE_ASSETS__[id];
  if (asset) {
    try {
      const response = await fetch(asset.path + '?v=' + asset.revision);
      if (!response.ok) throw new Error(id + ' maps ' + response.status);
      const buffer = await response.arrayBuffer();
      const {topo, detail} = asset.surface;
      // The gallery uses RGBA16F terrain and RGBA8 ejecta/mineral masks.
      const n = topo.width * topo.height * 4;
      if (buffer.byteLength !== n*2 + detail.width * detail.height * 4) throw new Error(id + ' map size');
      return {...asset.surface, topo:{...topo,data:new Uint16Array(buffer,0,n)},
        detail:{...detail,data:new Uint8Array(buffer,n*2)}};
    } catch (error) {
      console.warn('Using local surface baker', id, error);
    }
  }
  return createWorkerJob(id, radius);
}

function bakedSurface(id, radius) {
  if (!bakeJobs.has(id)) {
    const job = loadSurface(id, radius).catch(error => {
      bakeJobs.delete(id);
      throw error;
    });
    bakeJobs.set(id, job);
  }
  return bakeJobs.get(id);
}

function restoreValue(THREE, packed) {
  if (packed.kind === 'v4') return new THREE.Vector4(...packed.value);
  if (packed.kind === 'v2') return new THREE.Vector2(...packed.value);
  if (packed.kind === 'v3') return new THREE.Vector3(...packed.value);
  if (packed.kind === 'color') return new THREE.Color(`#${packed.value}`);
  return packed.value;
}

function restoreTexture(THREE, packed) {
  const texture = new THREE.DataTexture(packed.data, packed.width, packed.height,
    THREE.RGBAFormat, packed.type);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function restoreGlobe(THREE, baked, radius) {
  const topo = restoreTexture(THREE, baked.topo);
  const detail = restoreTexture(THREE, baked.detail);
  const uniforms = {
    uTopoTex: { value: topo },
    uDetailTex: { value: detail },
  };
  for (const [name, packed] of Object.entries(baked.uniforms)) {
    uniforms[name] = { value: restoreValue(THREE, packed) };
  }
  if (baked.id === 'mars') uniforms.uSunDir = uniforms.uLight;
  const material = new THREE.ShaderMaterial({uniforms, vertexShader:baked.vertexShader, fragmentShader:baked.fragmentShader});
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, ...baked.segments), material);
  if (baked.atmosphere) globe.add(createFeatheredAtmosphereMesh(THREE, radius, baked.atmosphere));
  return globe;
}

function replaceSurface(primary, globe, owner) {
  const oldGeometry = primary.geometry;
  const oldMaterial = primary.material;
  primary.geometry = globe.geometry;
  primary.material = globe.material;
  while (globe.children.length) primary.add(globe.children[0]);
  oldGeometry?.dispose();
  for (const material of Array.isArray(oldMaterial) ? oldMaterial : [oldMaterial]) {
    if (owner) owner.retireMaterial(material);
    else material.dispose();
  }
  primary.userData.showcaseSurfaceReady = true;
  primary.userData.showcaseMaterialCompiled = true;
  primary.userData.showcaseMaterialReady = true;
  primary.userData.showcasePreview = false;
  primary.userData.showcaseSurfacePhase = 'ready';
}

export function installShowcaseOrbitSurface(THREE, primary, { id, radius, sunDir, updaters, disposers, owner }) {
  let disposed = false;
  let pending = null;
  installOrbitPreview(primary, id);
  const build = bakedSurface(id, radius);

  function release(globe) {
    if (owner) return owner.disposeSurface(globe);
    globe.traverse(node => {
      node.geometry?.dispose();
      for (const mat of Array.isArray(node.material) ? node.material : [node.material]) mat?.dispose();
    });
  }
  function attach(globe) {
    replaceSurface(primary, globe, owner);
    // The gallery uses a small origin-centred scene. In flight the atmosphere
    // expects a world position, and both meshes now belong to the orbit stage.
    const u = primary.material.uniforms;
    const air = primary.children.find(node => node.userData?.isAtmosphereLayer)?.material?.uniforms;
    const illuminate = time => {
      u.uSunDir?.value.copy(sunDir).normalize();
      u.uLight?.value.copy(sunDir).normalize();
      if (u.uWeatherTime) u.uWeatherTime.value = time;
      air?.uSunWorldPos?.value.copy(primary.position).addScaledVector(sunDir, radius * 500);
    };
    illuminate(0);
    updaters.push(illuminate);
  }
  build.then(baked => {
    if (disposed) return;
    // Do not construct the high-resolution geometry or shader material in the
    // worker completion microtask. Yield at least one browser frame so the
    // preview can paint, then do the detached preparation while it remains
    // visible. This prevents the first real Moon/Mars frame from waiting on a
    // 128x96 globe and its large shader string.
    scheduleNextFrame(() => {
      if (disposed) return;
      try {
        const globe = restoreGlobe(THREE, baked, radius);
        if (!globe?.geometry || !globe?.material) throw new Error('showcase loader returned no surface mesh');
        if (!owner) return attach(globe);
        // Keep the low-cost horizon until all programs on the detached surface
        // have linked. Stage disposal cancels the swap, even during a second jump.
        pending = globe;
        primary.userData.showcaseSurfacePhase = 'preparing';
        let programs;
        let previewFrames = 2;
        const uploads=owner.uploadTexture ? [globe.material.uniforms.uTopoTex.value,globe.material.uniforms.uDetailTex.value] : [];
        const meshes=[];
        if(owner.primeMesh)globe.traverse(node=>{if(node.isMesh)meshes.push(node);});
        const advance = () => {
          // Give the transfer horizon two complete frames before compilation.
          if (previewFrames > 0) {
            previewFrames -= 1;
            return;
          }
          if (!programs) {
            programs = owner.compileSurface(pending);
            primary.userData.showcaseSurfacePhase = 'compiling';
          } else if (uploads.length) {
            owner.uploadTexture(uploads.shift());
            primary.userData.showcaseSurfacePhase = 'uploading';
          } else if (!owner.ready(programs)) {
            return;
          } else if (meshes.length) {
            // Link readiness does not include reflection, first texture binds
            // or vertex buffers. Exercise one mesh per frame before the swap.
            owner.primeMesh(meshes.shift());
            primary.userData.showcaseSurfacePhase = 'priming';
          } else {
            attach(pending);
            pending = null;
          }
        };
        const prepare = () => {
          if (disposed || !pending) return;
          try {
            advance();
          } catch (error) {
            primary.userData.showcaseSurfaceError=String(error?.message || error);
            primary.userData.showcaseSurfacePhase='failed';
            release(pending);
            pending=null;
          }
          if(!pending) {
            const index=updaters.indexOf(prepare);
            if(index>=0)updaters.splice(index,1);
          }
        };
        updaters.push(prepare);
      } catch (error) {
        if (!disposed) primary.userData.showcaseSurfaceError = String(error?.message || error);
      }
    });
  }).catch((error) => {
    if (!disposed) primary.userData.showcaseSurfaceError = String(error?.message || error);
  });

  disposers.push(() => {
    disposed = true;
    if (pending) release(pending);
    pending = null;
  });
  return { get disposed() { return disposed; } };
}
