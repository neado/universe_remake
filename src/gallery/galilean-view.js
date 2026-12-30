// The camera looks along -Z. All sites are model directions, independent
// of the texture convention in the source shader. Keep +Y pointing north.
export function siteFromVector(label, [x, y, z], zoom) {
  const deg = 180 / Math.PI;
  return [label, deg * Math.atan2(x, z), deg * Math.atan2(y, Math.hypot(x, z)), zoom];
}

const modes = [
  { id: 'natural', label: '日照' },
  { id: 'left', label: '左掠光' },
  { id: 'right', label: '右掠光' },
  { id: 'albedo', label: '模型底色' },
];

export function galileanView(THREE, mesh, radius, { sites, exposure, museum, atlasReady, describe }) {
  const { userData, material } = mesh;
  const { uIceMode } = material.uniforms;
  userData.fitRadius = userData.galleryOrbitRadius = radius;
  let live = true;
  material.addEventListener('dispose', () => { live = false; });
  if (atlasReady) userData.galleryAtlas = { ready: () => live && atlasReady() };

  const eye = new THREE.Vector3();
  const rad = THREE.MathUtils.degToRad;
  const anchors = sites.map(([label, lon, lat]) => ({
    label, direction: new THREE.Vector3().setFromSphericalCoords(1, rad(90 - lat), rad(lon)),
  }));
  function nearest(p) {
    // The label follows the centre of the camera even after free rotation.
    const best = anchors.reduce((a, b) => p.dot(a.direction) > p.dot(b.direction) ? a : b);
    return p.dot(best.direction) > Math.cos(rad(6)) ? best.label : '自由观测';
  }
  let zoom = 1;
  userData.galleryView = {
    galilean: true, direction: [0, 0, 1], fov: 6, padding: 1.08, exposure,
    sun: { museum, solar: [.12, .08, 1], lunar: [.96, .18, .2] },
    sites: sites.map(([label]) => label),
    focus(index) {
      const [, longitude, latitude, scale] = sites[index] ?? sites[0];
      mesh.rotation.set(rad(latitude), -rad(longitude), 0);
      zoom = scale;
    },
    zoomForAspect: () => zoom,
    readout(camera) {
      if (!live || (atlasReady && !atlasReady())) return '程序预览';
      const p = mesh.worldToLocal(camera.getWorldPosition(eye)).normalize();
      return '程序地貌 · ' + (describe ?? nearest)(p);
    },
  };
  userData.galleryView.focus(0);
  userData.galleryModes = {
    label: '地貌对照', options: modes, current: 'natural',
    set(id) {
      const mode = modes.findIndex(o => o.id === id);
      if (!live || mode < 0) return;
      uIceMode.value = mode;
      this.current = id;
    },
  };
  return mesh;
}
