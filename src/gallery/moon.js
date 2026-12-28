// NASA SVS CGI Moon Kit, equirectangular maps centred on 0° longitude.
// Keep the two maps in data space. LROC is sRGB encoded, LOLA is packed elevation.
const terrain = /* glsl */ `
  uniform sampler2D uElevation;
  const float PI = 3.14159265359;
  const float R = 1737.4;
  float heightKm(vec2 coord, float lod) {
    vec2 rg = textureLod(uElevation, coord, lod).rg;
    return dot(rg, vec2(4080., 15.)) * 0.008 - 10.;
  }
  varying vec2 vUv;
  varying vec3 vPoint;
  varying vec3 vEye;
  varying vec3 vSun;
`;

const vertexShader = terrain + /* glsl */ `
  uniform vec3 uSunDir;
  void main() {
    // Three's sphere has its central meridian on +X. Put it on +Z.
    vec3 p = vec3(-position.z, position.y, position.x);
    vUv = uv;
    vPoint = normalize(p);
    vec4 world = modelMatrix * vec4(p * (1. + heightKm(uv, 0.) / R), 1.);
    mat3 toLocal = transpose(mat3(modelMatrix));
    vEye = toLocal * (cameraPosition - world.xyz);
    vSun = toLocal * uSunDir;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = terrain + /* glsl */ `
  uniform sampler2D uColor;
  uniform int uMode;

  // Trace the local horizon along the sun's great circle. The ray rises
  // relative to the curved datum, including at a grazing solar elevation.
  float visibility(vec3 p, vec3 sun, float mu, float h) {
    if (mu > .36) return 1.;
    if (mu < -.075) return 0.;
    vec3 tangent = normalize(sun - mu * p);
    float slope = mu * inversesqrt(1. - mu * mu);
    float cover = 0.;
    for (int i = 0; i < 16; ++i) {
      float t = float(i);
      float d = 1.5 + t * (1.1 + .28 * t);
      vec3 q = normalize(p + tangent * (d / R));
      vec2 coord = vec2(atan(q.x, q.z) / (2. * PI), asin(clamp(q.y, -1., 1.)) / PI) + .5;
      float ray = h + d * (slope + .5 * d / R);
      float penumbra = .065 + .006 * d;
      cover = max(cover, smoothstep(.0, penumbra, heightKm(coord, 0.) - ray - .028));
    }
    return 1. - cover * (1. - smoothstep(.21, .36, mu));
  }

  void main() {
    vec3 p = normalize(vPoint);
    vec3 sun = normalize(vSun);
    float mu = dot(p, sun);
    float nv = max(.015, dot(p, normalize(vEye)));
    float cosLat = max(.002, length(p.xz));
    vec3 east = vec3(p.z, 0., -p.x) / cosLat;
    vec3 north = cross(p, east);
    float pitch = PI / 2880.;
    float span = max(length(dFdx(p)), length(dFdy(p)));
    // At low sun angles a screen pixel covers several south highland ridges.
    // Soften the sampled slope only where the projected detail is unresolved.
    float polar = smoothstep(.27, .67, -p.y);
    float lowSun = 1. - smoothstep(.25, .62, mu);
    float minify = smoothstep(.0011, .0031, span);
    float filterWeight = polar * lowSun * minify;
    float stepRad = clamp(.48 * span, pitch, .006) * (1. + .19 * filterWeight);
    vec2 texel = stepRad / (PI * vec2(2. * cosLat, 1.));
    float h = heightKm(vUv, 0.);
    vec2 slope = vec2(
      heightKm(vUv + vec2(texel.x, 0.), 0.) - heightKm(vUv - vec2(texel.x, 0.), 0.),
      heightKm(vUv + vec2(0., texel.y), 0.) - heightKm(vUv - vec2(0., texel.y), 0.)
    ) / (2. * stepRad * R);
    vec3 normal = normalize(p - (east * slope.x + north * slope.y) * 1.10);
    float nl = max(0., dot(normal, sun));
    float light = (.76 * 2. * nl / (nl + nv) + .24 * nl) * visibility(p, sun, mu, h);
    // Converge to the mean slope near the limb, where one pixel spans
    // several ridges. Retain the individual valleys when zooming in.
    float incidence = max(mu, 0.);
    float diffuse = .76 * 2. * incidence / (incidence + nv) + .24 * incidence;
    float grazing = smoothstep(.0, .35, nv);
    float resolved = 1. - smoothstep(.003, .018, span);
    // Reduce only the strongest ridge/shadow excursions. Small slopes
    // and magnified features keep their original contrast.
    float relief = light - diffuse;
    float sharp = smoothstep(.10, .52, abs(relief));
    // At grazing incidence even a fully shadowed slope can have modest
    // absolute contrast. Average these slopes only beyond three DEM posts
    // per pixel, so a closer view recovers their original relief.
    float grazingSpan = smoothstep(3., 3.8, span / pitch) * (1. - smoothstep(.12, .25, mu));
    float damping = .035 + .44 * sharp + .085 * grazingSpan * smoothstep(.07, .26, abs(relief));
    light = diffuse + relief * (.28 + .58 * resolved) * (1. - filterWeight * damping);
    light *= (.63 + .37 * smoothstep(.07, .98, mu)) * (.74 + .26 * grazing);

    // Only the mineral view sharpens WAC detail in the SE highlands.
    float southeast = smoothstep(.22, .62, p.x) * smoothstep(.18, .47, -p.y);
    float colorBias = .22;
    if (uMode == 0) {
      // The bright ray near 55° E, 32° S anchors the contrast adjustment in
      // lunar space. Keep its core intact and feather out across the flanks.
      const vec3 rayCenter = vec3(.69468, -.52992, .48642);
      float chord = length(p - rayCenter);
      float flanks = smoothstep(.14, .215, chord) * (1. - smoothstep(.375, .50, chord));
      // Project onto the ray's southwest tangent. The tail needs a slightly
      // wider filter than the eastern flank at the same angular distance.
      float alongTail = dot(p - rayCenter, vec3(-.61, -.79, 0.));
      float tail = smoothstep(.0, .14, alongTail);
      // One WAC row spans PI / 2048 radians. As multiple rows fall into
      // a pixel, soften the mip bias before applying the band-ratio gains.
      float footprint = span * (2048. / PI);
      colorBias += southeast * mix(-.48, .24 + .22 * tail, flanks * smoothstep(1., 1.85, footprint));
    }
    vec3 sampleColor = texture2D(uColor, vUv, colorBias).rgb;
    float g = max(.08, sampleColor.g);
    // Enhance local differences between the WAC bands. Avoid drawing
    // artificial boundaries around maria or painting in crater rays.
    vec2 bands = sampleColor.rb / g - 1.;
    float mare = 1. - smoothstep(.51, .72, g);
    float south = smoothstep(.0, .68, -p.y);
    vec2 bias = vec2(-.018, -.021) + mare * vec2(-.066, .084)
              + south * vec2(.028, -.102)
              + smoothstep(.32, .82, p.y) * vec2(-.012, .057);
    vec2 tint = clamp(bands * 3.4 + bias, vec2(-.20, -.23), vec2(.21, .20));
    tint *= .58 + .42 * smoothstep(.13, .68, mu);
    // Pale ejecta retain a cool cast where the short-wave signal is strong.
    float fresh = smoothstep(.73, .84, g) * smoothstep(-.024, .012, bands.y) * smoothstep(.36, .8, mu);
    tint += fresh * vec2(-.052, .046);
    // Colour balance follows lunar coordinates and the measured WAC signal.
    // The mineral view retains cool ejecta inside the warmer SE highlands.
    float highland = smoothstep(.55, .72, g);
    float se = highland * southeast;
    float ejecta = se * smoothstep(.766, .852, g) * smoothstep(-.030, .008, bands.y);
    float rayPeak = smoothstep(.79, .92, g);
    float dusk = polar * (1. - smoothstep(.32, .62, mu)) * highland;
    tint += se * vec2(.023, -.026) - ejecta * vec2(.199, .136);
    tint += dusk * mix(vec2(.050, -.080), vec2(-.035, .009), smoothstep(.84, .92, g));
    if (uMode == 1) tint = bands * .68;
    vec3 rock = vec3(1. + tint.x, 1., 1. + tint.y);
    float reflectance = .238 * pow(g / .75, 2.72);
    reflectance *= 1. + .37 * smoothstep(.766, .87, g) - .08 * mare;
    reflectance *= 1. + .24 * smoothstep(.74, .84, g) * smoothstep(.70, .94, mu);
    if (uMode == 0) {
      float meanG = textureLod(uColor, vUv, 2.5).g;
      float detail = clamp((g - meanG) * 3.4, -.16, .12);
      reflectance *= (1. + .185 * se + ejecta * (.014 + 1.13 * rayPeak + detail)) * (1. - .19 * dusk);
      reflectance *= 1. + .58 * detail * dusk;
    }
    vec3 albedo = reflectance * rock * rock;
    light *= 1. - .10 * smoothstep(.75, .89, g) * (1. - smoothstep(.34, .74, mu));
    vec3 color = albedo * (light + vec3(.012, .014, .017) * (1. - smoothstep(.0, .21, mu)));
    if (uMode == 2) color = .23 * pow(sampleColor / .75, vec3(2.2));
    if (uMode == 3) {
      float k = clamp(.5 + h / 12., 0., 1.);
      vec3 relief = mix(vec3(.012, .04, .19), vec3(.07, .27, .235), smoothstep(.12, .52, k));
      relief = mix(relief, vec3(.58, .36, .13), smoothstep(.50, .74, k));
      relief = mix(relief, vec3(.95), smoothstep(.73, .97, k));
      color = relief * (.6 + .4 * light);
    }
    gl_FragColor = vec4(color, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export async function createGalleryMoon(THREE, radius) {
  const loader = new THREE.TextureLoader();
  const maps = await Promise.allSettled(['lroc-4096', 'lola-5760'].map(async name => {
    const texture = await loader.loadAsync(`./moon/${name}.webp`);
    texture.wrapS = THREE.RepeatWrapping;
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
  }));
  if (maps.some(item => item.status === 'rejected')) {
    for (const item of maps) item.value?.dispose();
    throw new Error('月面色彩或高程数据未载入，请检查展厅 moon 资源。');
  }
  const [albedo, elevation] = maps.map(item => item.value);
  elevation.generateMipmaps = false;
  elevation.minFilter = THREE.LinearFilter;
  const uniforms = {
    uColor: { value: albedo },
    uElevation: { value: elevation },
    uSunDir: { value: new THREE.Vector3() },
    uMode: { value: 0 },
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 512, 256),
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
  );
  mesh.name = 'gallery-lro-moon';
  mesh.userData.galleryOrbitRadius = radius;
  // Fit the reference disc using Plato, Copernicus, Tycho and Langrenus.
  mesh.rotation.set(.05502, -.02077, .32743, 'ZXY');
  mesh.userData.fitRadius = radius;
  mesh.userData.galleryView = {
    direction: [0, 0, 1], fov: 1.55, padding: 1.052,
    sun: {
      museum: [.73, .20, .655],
      solar: [.20, .04, .98],
      lunar: [-.95, .22, .16],
    },
  };
  const options = [
    { id: 'mineral', label: '冷蓝暖褐矿物增强' },
    { id: 'natural', label: '自然银灰写实' },
    { id: 'albedo', label: '纯净反照率' },
    { id: 'elevation', label: '激光高程' },
  ];
  mesh.userData.galleryModes = {
    label: '月球观测模式', options, current: 'mineral',
    set(id) {
      const index = options.findIndex(option => option.id === id);
      if (index < 0) return;
      uniforms.uMode.value = index;
      this.current = id;
    },
  };
  return mesh;
}
