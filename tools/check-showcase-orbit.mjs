import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGrandOrbitStage } from '../src/scene/grand-orbit.js';
import { bakeShowcaseSurface, flightFragment } from '../src/scene/showcase-worker.js';
import { showcaseWorkerDefines } from './bundle-showcase-worker.mjs';

const waitReady = async (stage, timeoutMs = 15000) => {
  const started = Date.now();
  while (!stage.primary.userData.showcaseSurfaceReady && Date.now() - started < timeoutMs) {
    if (stage.primary.userData.showcaseSurfaceError) throw new Error(stage.primary.userData.showcaseSurfaceError);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(stage.primary.userData.showcaseSurfaceReady, true, 'showcase surface did not become ready');
};

class MockWorker {
  terminate() {}
  postMessage({ id }) {
    if (id === 'mars') {
      const baked = bakeShowcaseSurface(id);
      queueMicrotask(() => this.onmessage({data:baked}));
      return;
    }
    queueMicrotask(() => this.onmessage({ data: {
      segments:[128,96],
      id,
      vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'void main(){gl_FragColor=vec4(1.0);}',
      uniforms: { uSunDir: { kind: 'v3', value: [-.68, .48, .55] }, uViewMode: { kind: 'scalar', value: 0 } },
      topo: { data: new Uint16Array(4), width: 1, height: 1, type: THREE.HalfFloatType },
      detail: { data: new Uint8Array(4), width: 1, height: 1, type: THREE.UnsignedByteType },
    } }));
  }
}

const previousWorker = globalThis.Worker;
const previousBundle = globalThis.__SHOWCASE_WORKER__;
globalThis.Worker = MockWorker;
globalThis.__SHOWCASE_WORKER__ = 'mock worker source';
try {
  let legacyMoonFactoryCalls = 0;
  const moon = createGrandOrbitStage({
    body: { id: 'moon', systemId: 'sol', color: '#888' },
    parentBody: { id: 'earth', systemId: 'sol', color: '#4b82c2' },
    isMoon: true,
    airless: true,
    createSatelliteMesh() { legacyMoonFactoryCalls += 1; return new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial()); },
  });
  const moonPrimary = moon.primary;
  await waitReady(moon);
  assert.equal(moon.primary, moonPrimary, 'moon primary identity changed during replacement');
  assert.equal(moon.primary.userData.showcaseMaterialReady, true);
  assert.equal(moon.primary.material.uniforms.uTopoTex.value.image.width, 1);
  assert.equal(legacyMoonFactoryCalls, 0, 'legacy solar moon factory still starts its main-thread atlas bake');
  moon.dispose();

  const mars = createGrandOrbitStage({
    body: { id: 'mars', systemId: 'sol', realRadiusKm: 3390, color: '#c76c3b' },
    airless: false,
    marsOrbit: false,
  });
  const marsPrimary = mars.primary;
  await waitReady(mars);
  assert.equal(mars.primary, marsPrimary, 'Mars primary identity changed during replacement');
  assert.equal(mars.primary.name, 'grand-orbit-primary:mars');
  const uniforms = mars.primary.material.uniforms;
  assert.equal(uniforms.uLight.value.isVector3, true);
  assert.equal(uniforms.uLight, uniforms.uSunDir);
  assert(uniforms.uPlume0Center.value.isVector4);
  assert.equal(uniforms.uTopoTex.value.image.width, 1024);
  assert(mars.primary.material.fragmentShader.includes('ivec3 lo'));
  assert(mars.primary.material.fragmentShader.includes('float reliefD'));
  assert.equal(flightFragment('custom surface','moon'),'custom surface');
  // Exercise the actual V33 fragment without baking a second 25 MB atlas.
  const { readFile } = await import('node:fs/promises');
  const lunarSource = await readFile(new URL('../src/scene/photoreal-solid-surface.js', import.meta.url),'utf8');
  const fragment = lunarSource.split('const PHOTOREAL_SOLID_FRAGMENT =')[1].split('`')[1];
  const lunar = flightFragment(fragment, 'moon');
  assert(lunar.includes('float reliefD') && lunar.includes('evalWeatheredEjectaFlow'));
  assert.equal(lunar.match(/evalWeatheredEjectaFlow\(/g).length,2);
  assert.equal(lunar.match(/Plume = ejecta\[/g).length,7);
  assert.equal(lunar.match(/microCraterLayer\(/g).length,2);
  assert(lunar.includes('hiFade>.05 ? uCraterScales : uCraterScales-1'));
  const changed=flightFragment(fragment.replace('248.0, mcGradB', '249.0, mcGradB'),'moon');
  assert(changed.includes('249.0, mcGradB') && !changed.includes('uCraterScales'));
  const unknown = fragment.replace('0.16 + 0.68 * r', '0.01 + 0.98 * r');
  assert.equal(flightFragment(unknown,'moon'),unknown);
  // Compare each actual loop bound against the nearest possible distance
  // to a neighbouring centre, including the cell edges.
  for (const [source, inset, radius] of [[lunar, .16, .34], [mars.primary.material.fragmentShader, .22, .34]]) {
    const low = Number(source.match(/step\(f,vec3\(([.\d]+)\)/)[1]);
    const high = Number(source.match(/step\(vec3\(([.\d]+)\),f/)[1]);
    assert(low>0 && high<1 && low<high);
    for(let i=0;i<=10000;i++){
      const f=i/10000;
      if (f>low) assert(f+inset>radius);
      if (f<high) assert(1+inset-f>radius);
    }
  }
  assert.equal(uniforms.uDetailTex.value.image.height,512);
  assert.equal(mars.group.children.filter((child) => child.name === 'grand-orbit-atmosphere').length, 0,
    'generic and showcase Mars atmospheres were both attached');
  assert(mars.primary.children.some((child) => child.userData?.isAtmosphereLayer), 'showcase Mars atmosphere missing');
  mars.dispose();

  const defines = await showcaseWorkerDefines(process.cwd());
  assert.equal(typeof defines.__SHOWCASE_WORKER__, 'string');
  assert(defines.__SHOWCASE_WORKER__.includes('atlas-lunar-showcase-bake') === false,
    'worker bundle unexpectedly includes main-thread worker orchestration');
  console.log(JSON.stringify({ status: 'PASS', checks: 2, workerBundleBytes: defines.__SHOWCASE_WORKER__.length }));
} finally {
  if (previousWorker === undefined) delete globalThis.Worker;
  else globalThis.Worker = previousWorker;
  if (previousBundle === undefined) delete globalThis.__SHOWCASE_WORKER__;
  else globalThis.__SHOWCASE_WORKER__ = previousBundle;
}
