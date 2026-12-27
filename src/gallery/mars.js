import { decodeMarsElevation } from './mars-dem.js';
import { closeSurface, createMarsDetail } from './mars-detail.js';

// Mars Lab C (tools/mars-lab/reference.js), without procedural terrain or impacts.
// Both rasters start at 0° E and run eastward. Three's sphere faces +Z at u=.25.
const terrain = /* glsl */ `
  varying vec2 mapUV;
  varying vec3 point;
  varying vec3 eye;
  varying vec3 lamp;
  uniform sampler2D elevation;
  const float radius = 3390000.;
  const float pi = 3.14159265359;
  float metres(vec2 st) {
    return dot(textureLod(elevation, st, 0.).rg, vec2(65280., 255.)) - 10000.;
  }
`;

const vertexShader = terrain + /* glsl */ `
  uniform vec3 uSunDir;
  void main() {
    point = normalize(position);
    mapUV = uv - vec2(.25, 0.);
    vec4 pos = modelViewMatrix * vec4(position * (1. + metres(mapUV)/radius), 1.);
    // Keep the lab's viewing light fixed while OrbitControls moves the camera.
    eye = -pos.xyz * mat3(modelViewMatrix);
    lamp = uSunDir * mat3(modelViewMatrix);
    gl_Position = projectionMatrix * pos;
  }
`;

const fragmentShader = terrain + closeSurface + /* glsl */ `
  uniform sampler2D colorMap;
  uniform int uMode;
  vec3 heightRamp(float h) {
    vec3 cold = mix(vec3(.016,.038,.13),vec3(.038,.31,.36),smoothstep(-8200.,-2400.,h));
    vec3 warm = mix(vec3(.8,.42,.17),vec3(.51,.105,.043),smoothstep(0.,6500.,h));
    return mix(mix(cold,warm,smoothstep(-2900.,1400.,h)),vec3(1.,.95,.83),smoothstep(6000.,19600.,h));
  }
  void main() {
    vec3 mosaic = texture2D(colorMap,mapUV).rgb;
    vec3 rgb = pow(mosaic,vec3(2.2));
    if (uMode != 1) {
      vec3 p = normalize(point), sun = normalize(lamp);
      float size = max(length(dFdx(p)),length(dFdy(p)));
      float stride = clamp(size*.58, pi/float(textureSize(elevation,0).y), .009);
      vec3 east = vec3(p.z,0.,-p.x)/max(.00001,length(p.xz));
      vec3 north = cross(p,east);
      vec2 stepUV = stride / (pi*vec2(2.*max(.01,length(p.xz)),1.));
      float h = metres(mapUV);
      float e = metres(mapUV+vec2(stepUV.x,0.)), w = metres(mapUV-vec2(stepUV.x,0.));
      float n = metres(mapUV+vec2(0.,stepUV.y)), s = metres(mapUV-vec2(0.,stepUV.y));
      vec3 gradient = ((e-w)*east+(n-s)*north)/(2.*stride*radius);
      float blend = uEnhanced && uMode == 0 ? uCloseness : 0.;
      float variation = 0.;
      vec3 fine = vec3(0.);
      if (blend > 0.) {
        float visible = blend * (1.-smoothstep(.00047,.00145,size));
        fine = reliefNormal(p, size, gradient, h, visible, variation);
      }
      vec3 normal = normalize(p - gradient*(2.05-.38*blend) - fine);
      float mu = clamp(dot(p,normalize(eye)),0.,1.);
      float incidence = dot(p,sun);
      float lit = max(0.,dot(normal,sun));
      float vis = smoothstep(-.045,.045,incidence);
      // Check the local horizon along the sun azimuth near the terminator.
      float shadow = 1.;
      if (incidence>-.04 && incidence<.36 && uMode==0) {
        vec2 azimuth = vec2(dot(east,sun),dot(north,sun));
        float dist = stride;
        for(int i=0;i<9;i++) {
          float rise = metres(mapUV+azimuth*stepUV*(dist/stride))-h;
          float above = rise/(radius*dist)-.5*dist-incidence;
          shadow = min(shadow,1.-smoothstep(0.,.036,above)*.88);
          dist *= 1.52;
        }
      }
      float dust = dot(mosaic,vec3(.70,.25,.05));
      if (blend > 0.) {
        float weight = blend * (1. - smoothstep(.00045,.0013,size));
        dust = nativeDust(dust, weight * smoothstep(.08,.2,length(p.xz)));
      }
      vec3 tint = mix(vec3(.66,.46,.41),vec3(1.19,.472,.224),smoothstep(.13,.55,dust));
      tint = mix(tint,vec3(1.04,.98,.94),smoothstep(.42,.78,min(mosaic.g,mosaic.b)));
      rgb = uMode==2 ? heightRamp(h) : (.022+pow(dust,1.61))*tint;
      rgb *= 1. + variation;
      float occlusion = clamp((4.*h-n-e-w-s)/(stride*radius),-.34,.27);
      float reflectance = .63*lit + .58*lit/(lit+mu+.13);
      // Broad indirect illumination on the daylight side preserves canyon detail.
      reflectance += blend*.084*max(0.,incidence) * (1.-smoothstep(.1,.6,lit));
      float haze = pow(1.-mu,3.8)*max(0.,.19+incidence);
      rgb *= (.012 + vis*shadow*reflectance*1.13)*(1.+occlusion*.55);
      rgb += vec3(.42,.21,.113)*haze;
      rgb += vec3(.05,.068,.10)*pow(1.-mu,8.)*vis;
    }
    gl_FragColor = vec4(rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

async function loadElevation(THREE, maxTextureSize) {
  const response = await fetch('./mars/mars-mola-5760.bin.gz');
  if (!response.ok) throw new Error(`MOLA HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const { data, width, height } = await decodeMarsElevation(bytes, maxTextureSize);
  const texture = new THREE.DataTexture(data, width, height, THREE.RGFormat);
  texture.flipY = true;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Sampling the centre ray against the reference sphere also accounts for panning.
function centreSample(THREE, mesh, radius, { data, width, height }, updateDetail) {
  const ray = new THREE.Ray();
  const sphere = new THREE.Sphere(new THREE.Vector3(), radius);
  const inverse = new THREE.Matrix4();
  const point = new THREE.Vector3();
  const degrees = THREE.MathUtils.radToDeg;
  const format = new Intl.NumberFormat('zh-CN');
  return camera => {
    mesh.updateWorldMatrix(true, false);
    camera.getWorldPosition(ray.origin);
    camera.getWorldDirection(ray.direction);
    ray.applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
    if (!ray.intersectSphere(sphere, point)) {
      updateDetail(camera, 0, 90);
      return '画面中心在火星之外';
    }
    const lat = degrees(Math.asin(THREE.MathUtils.clamp(point.y / radius, -1, 1)));
    const lon = degrees(Math.atan2(point.x, point.z));
    updateDetail(camera, lon, lat);
    // Stabilise exact grid boundaries after rotation and conversion to degrees.
    const col = Math.floor((lon + 360) * width / 360 + 1e-8) % width;
    const row = Math.min(height - 1, Math.floor((90 - lat) * height / 180 + 1e-8));
    const i = 2 * (row * width + col);
    const metres = data[i] * 256 + data[i + 1] - 10000;
    const coord = (angle, plus, minus) => Math.abs(angle).toFixed(2) + '°' + (angle < 0 ? minus : plus);
    const source = width === 5760 ? 'MOLA' : 'MOLA 均值';
    return `中心 ${coord(lat,'N','S')}  ${coord(lon,'E','W')} · ${source} ${format.format(metres)} m`;
  };
}

export async function createGalleryMars(THREE, radius, { maxTextureSize } = { maxTextureSize: 4096 }) {
  const maps = await Promise.allSettled([
    new THREE.TextureLoader().loadAsync('./mars/mars-viking-4096.jpg'),
    loadElevation(THREE, maxTextureSize),
  ]);
  const failure = maps.findIndex(m => m.status === 'rejected');
  if (failure !== -1) {
    for (const m of maps) m.value?.dispose();
    throw new Error(`火星${failure === 0 ? ' Viking 影像' : ' MOLA 高程'}载入失败，请重新打开火星。`,
      { cause: maps[failure].reason });
  }
  const [color, dem] = maps.map(m => m.value);
  color.wrapS = dem.wrapS = THREE.RepeatWrapping;
  color.colorSpace = THREE.NoColorSpace;
  const uniforms = {
    colorMap: { value: color }, elevation: { value: dem },
    uSunDir: { value: new THREE.Vector3() }, uMode: { value: 0 },
    uEnhanced: { value: true },
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 768, 384),
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
  );
  mesh.name = 'gallery-viking-mola-mars';
  mesh.userData.fitRadius = radius;
  const sites = [
    ['全球', -86, -5, 1], ['水手谷', -69, -10, 3.3, 1.4], ['奥林帕斯山', -133.8, 18.65, 5.2],
    ['希腊盆地', 70, -42, 2.35], ['盖尔坑', 137.4, -5.4, 12], ['北极', 0, 89.99, 2.8],
    ['背面', 94, 5, 1],
  ];
  let selectedSite = sites[0];
  mesh.userData.galleryView = {
    direction: [0, 0, 1], fov: 6, padding: 1.075, exposure: 1.1,
    sun: { museum: [.74,.31,.65], solar: [.08,.06,1], lunar: [-.96,.19,.18] },
    sites: sites.map(([label]) => label),
    focus(index) {
      selectedSite = sites[index];
      const [, lon, lat] = selectedSite;
      mesh.rotation.set(THREE.MathUtils.degToRad(lat), THREE.MathUtils.degToRad(-lon), 0);
    },
    zoomForAspect(aspect) {
      // Valles Marineris spans the frame horizontally even in portrait.
      const [, , , zoom, widthLimit = zoom] = selectedSite;
      return Math.min(zoom, widthLimit * Math.max(1, aspect));
    },
    readout: centreSample(THREE, mesh, radius, dem.image, createMarsDetail(THREE, mesh, radius)),
  };
  mesh.userData.galleryView.focus(0);
  const options = [
    { id: 'surface', label: '近景增强', mode: 0 }, { id: 'measured', label: '实测基准', mode: 0 },
    { id: 'albedo', label: 'Viking 色图', mode: 1 }, { id: 'elevation', label: 'MOLA 高程', mode: 2 },
  ];
  mesh.userData.galleryModes = {
    label: '火星观测', options, current: 'surface',
    set(id) {
      const index = options.findIndex(o => o.id === id);
      if (index < 0) return;
      uniforms.uMode.value = options[index].mode;
      uniforms.uEnhanced.value = id === 'surface';
      mesh.userData.galleryView.refresh?.();
      this.current = id;
    },
  };
  return mesh;
}
