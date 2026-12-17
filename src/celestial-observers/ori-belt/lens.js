import * as T from 'three';
import { poses } from './survey.js';
import { sky, glare, noiseSheet } from './light.js';
import { debris } from './drift.js';
import { wreckage } from './relic.js';

export function lens(canvas) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(47, 1, 0.045, 300);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  const u = {
    grains: { value: noiseSheet() },
    solar: { value: new T.Vector3(0.49, 0.247, -0.82).normalize() },
    sunScreen: { value: new T.Vector3() },
    aspect: { value: 1 },
    band: { value: 0 },
  };
  scene.add(sky(u), glare(u));
  const field = debris(scene, u);
  wreckage(scene, u);
  const shifted = new T.Vector3();
  function draw(view, band, slide, climb, zoom, draft = false) {
    const [, eye, target, fov, roll] = poses[view];
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(1, Math.sqrt((1920 * 1080) / (w * h))) * (draft ? 0.48 : 1);
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    camera.position.fromArray(eye);
    camera.lookAt(...target);
    camera.rotateZ((roll * Math.PI) / 180);
    camera.translateX(slide);
    camera.translateY(climb);
    camera.rotateY(slide * 0.032);
    camera.rotateX(-climb * 0.029);
    camera.aspect = w / h;
    camera.fov = Math.min(94, fov * Math.max(1, Math.pow(1.33 / camera.aspect, 0.44))) / zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    u.band.value = band;
    u.aspect.value = camera.aspect;
    field.small.visible = band !== 2;
    shifted.copy(camera.position).addScaledVector(u.solar.value, 100).project(camera);
    const ray = new T.Ray(camera.position, u.solar.value);
    const core = new T.Vector3();
    const covered = u.cores.value.some((c) => ray.distanceToPoint(core.copy(c)) < c.w);
    u.sunScreen.value.set(shifted.x, shifted.y, shifted.z > 1 || covered ? 0 : 1);
    renderer.render(scene, camera);
    return {
      width,
      height,
      view,
      band,
      slide,
      climb,
      zoom,
      fragments: field.small.visible ? field.total : field.large,
      camera: camera.position.toArray(),
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    };
  }
  function dispose() {
    const resources = new Set([u.grains.value]);
    scene.traverse((m) => {
      if (m.isInstancedMesh) resources.add(m);
      if (m.geometry) resources.add(m.geometry);
      if (m.material) resources.add(m.material);
    });
    resources.forEach((r) => r.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { draw, dispose };
}
