/**
 * 复用主图谱与深空探索版的太阳系王牌天体 + 明星系外行星（零重复实现，全部动态懒加载）
 * 注意：顶层不导入任何浏览器/Three 模块，确保 tools/build-gallery.mjs 可在纯 Node 下安全读取元数据。
 */

import { galileanView, siteFromVector } from './galilean-view.js';
import { iceObservationGLSL } from '../scene/ice-observation.js';
import { galleryRelief } from '../scene/gallery-relief.js';

const RELIEF_NORMAL_GLSL = /* glsl */ `
  vec3 reliefNormal(vec3 unitN, float h, float scale) {
    vec3 dx = dFdx(unitN), dy = dFdy(unitN);
    vec3 invX = cross(dy, unitN), invY = cross(unitN, dx);
    float det = dot(dx, invX);
    vec3 gradient = dFdx(h) * invX + dFdy(h) * invY;
    return normalize(unitN - scale * sign(det) * gradient / max(1.e-10, abs(det)));
  }`;

const SIMPLE_NOISE3_GLSL = /* glsl */ `
  float hash3(vec3 p) {
    p = fract(p * vec3(.1031, .11369, .13787));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = mix(hash3(i), hash3(i + vec3(1.,0.,0.)), f.x);
    float b = mix(hash3(i + vec3(0.,1.,0.)), hash3(i + vec3(1.,1.,0.)), f.x);
    float c = mix(hash3(i + vec3(0.,0.,1.)), hash3(i + vec3(1.,0.,1.)), f.x);
    float d = mix(hash3(i + vec3(0.,1.,1.)), hash3(i + vec3(1.,1.,1.)), f.x);
    return mix(mix(a,b,f.y), mix(c,d,f.y), f.z);
  }
  float fbm4(vec3 p) {
    return noise3(p) * 0.52 + noise3(p * 2.17 + 2.3) * 0.26
      + noise3(p * 4.53 - 1.9) * 0.14 + noise3(p * 9.31 + 4.7) * 0.08;
  }`;

function attachSunSyncedAtmosphere(THREE, parent, radius, colorHex, intensity = 0.56, _power = 3.2, createAtmoFn = null) {
  // 统一复用唯一物理羽化大气底座（createRayleighAtmosphere 已委托至 createFeatheredAtmosphereMesh）
  if (typeof createAtmoFn === 'function') {
    const atmo = createAtmoFn(radius * 1.055, colorHex, intensity, _power, {
      name: 'gallery-rayleigh-atmosphere',
    });
    atmo.material?.uniforms?.uSunWorldPos?.value?.set(-68, 48, 55);
    parent.add(atmo);
    return atmo;
  }
  const fallback = new THREE.Object3D();
  parent.add(fallback);
  return fallback;
}

export const SHOWCASE_WORLDS = [
  {
    id: 'sol-sun',
    title: '太阳 · Sol（3D 磁拱日珥）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '复用主图谱对流光球、3D 磁拱日珥弧环（createSolarProminenceSystem）、日冕辉光与径向冕流。',
    traits: ['太阳系王牌', '3D 磁拱日珥', '对流光球'],
    featured: true,
    load: async (THREE, radius) => {
      const [{ createStellarSphereMaterial }, { createSolarProminenceSystem }, { createSolarCoronaShell, createSolarCoronaStreamers }] = await Promise.all([
        import('../scene/extreme-wonders.js'),
        import('../scene/celestial-showcase.js'),
        import('../scene/solar-upgrades.js'),
      ]);
      const group = new THREE.Group();
      const core = new THREE.Color('#fff9ea');
      const mid = new THREE.Color('#ffbe4a');
      const limb = new THREE.Color('#d94a0e');
      const starFx = createStellarSphereMaterial(core, mid, limb, 1.0);
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), starFx.mat);
      group.add(sphere);
      group.userData.fitRadius = radius * 1.62;
      const prom = createSolarProminenceSystem({ radius, prominenceCount: 16 });
      group.add(prom.group);
      const corona = createSolarCoronaShell(radius * 1.15, '#ffb84d');
      group.add(corona);
      const streamers = createSolarCoronaStreamers(radius * 1.06, 'sol');
      group.add(streamers);
      let prevT = 0;
      return {
        group,
        update(elapsed) {
          const dt = Math.max(0, Math.min(0.05, elapsed - prevT || 0.016));
          prevT = elapsed;
          starFx.uniforms.uTime.value = elapsed;
          prom.update(dt);
        },
        dispose() {
          prom.dispose?.();
        },
      };
    },
  },
  {
    id: 'sol-mercury',
    title: '水星 · Mercury（真实信使号地貌）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '直接复用主图谱水星自然地貌着色器（makeMercuryGlobe），集成卡洛里斯盆地与 MESSENGER 高程地形。',
    traits: ['太阳系王牌', '真实地形数据', '无气岩星'],
    load: async (_THREE, radius) => {
      const { makeMercuryGlobe } = await import('../scene/mercury-natural-surface.js');
      return makeMercuryGlobe(radius, RELIEF_NORMAL_GLSL);
    },
  },
  {
    id: 'sol-venus',
    title: '金星 · Venus（双层超自转硫酸云）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '直接复用主图谱金星光学云盖（makeVenusCloudGlobe），呈现真实拂晓号淡奶油黄硫酸云层，支持可见光与紫外 365nm Y 型吸收带切换。',
    traits: ['太阳系王牌', '双波段观测', '真实拂晓号云盖'],
    load: async (THREE, radius) => {
      const { makeVenusCloudGlobe } = await import('../scene/venus-cloud-deck.js');
      const globe = makeVenusCloudGlobe(radius);
      const u = globe.material.uniforms;
      u.uLight.value.set(-0.68, 0.48, 0.55).normalize();
      globe.userData.galleryModes = {
        label: '光谱波段',
        options: [
          { id: 'visible', label: '可见光自然云盖' },
          { id: 'uv', label: '紫外 365nm Y型吸收带' },
        ],
        current: 'visible',
        set(id) {
          u.uVenusChannel.value = id === 'uv' ? 1 : 0;
          this.current = id;
        },
      };
      let prevT = 0;
      return {
        group: globe,
        update(elapsed, sunDir) {
          const dt = Math.max(0, Math.min(0.05, elapsed - prevT || 0.016));
          prevT = elapsed;
          if (sunDir) u.uLight.value.copy(sunDir).normalize();
          if (typeof globe.userData?.updateVenusClouds === 'function') {
            globe.userData.updateVenusClouds(dt, false);
          }
        },
      };
    },
  },
  {
    id: 'sol-earth',
    title: '地球 · Earth（实时大气、云壳与夜景灯火）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '实时程序高精地球：海陆山脊法线、海洋耀斑、暗面城市金色灯网、独立动态云壳（createPlanetCloudEnvelope）与瑞利蓝晕。',
    traits: ['太阳系王牌', '昼夜城市灯火', '独立云壳与大气'],
    featured: true,
    load: async (THREE, radius) => {
      const { createRayleighAtmosphere, createPlanetCloudEnvelope } = await import('../scene/solar-upgrades.js');
      const group = new THREE.Group();
      const sunUniform = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
      const timeUniform = { value: 0 };

      const earthMat = new THREE.ShaderMaterial({
        uniforms: {
          uLight: sunUniform,
          uWeatherTime: timeUniform,
          uDetailLevel: { value: 1.0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir, vNormal, vWorldPos;
          void main() {
            vDir = normalize(position);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uLight;
          uniform float uWeatherTime;
          uniform float uDetailLevel;
          varying vec3 vDir, vNormal, vWorldPos;
          ${SIMPLE_NOISE3_GLSL}
          ${RELIEF_NORMAL_GLSL}

          float shelfHeight(vec3 p) {
            float continents = max(dot(p, normalize(vec3(.92, .48, .39))) - .67,
              max(dot(p, normalize(vec3(-.63, .35, .88))) - .78,
                max(dot(p, normalize(vec3(.47, -.42, -.88))) - .73,
                  dot(p, normalize(vec3(-.70, -.64, -.80))) - .86)));
            float bays = noise3(p * 5.8 + 26.0) - 0.5;
            float coast = noise3(p * 16.2 + 12.0 + bays * 2.0) - 0.5;
            return continents + bays * 0.44 + coast * 0.17
              + (noise3(p * 45.0 + coast * 2.0) - 0.5) * 0.052
              + (noise3(p * 115.0) - 0.5) * 0.016;
          }

          void main() {
            vec3 p = normalize(vDir);
            vec3 N = normalize(vNormal);
            vec3 L = normalize(uLight);
            vec3 V = normalize(cameraPosition - vWorldPos);

            float shelf = shelfHeight(p);
            float landMask = smoothstep(0.012, 0.036, shelf);
            float polar = smoothstep(0.82, 0.93, abs(p.y) + (noise3(p * 12.0) - 0.5) * 0.12);
            float mtn = noise3(p * 26.0 + 4.1) * 0.55 + noise3(p * 58.0 + 9.2) * 0.30 + noise3(p * 112.0) * 0.15;
            float relief = landMask * (max(0.0, shelf) * 0.65 + pow(mtn, 1.8) * 0.45);
            vec3 nDetail = reliefNormal(N, relief, 0.020 * (1.0 - polar * 0.6));

            float lat = abs(p.y);
            float humid = fbm4(p * 7.5 + vec3(2.4, -1.7, 5.1));
            vec3 deepSea = vec3(0.008, 0.036, 0.115);
            vec3 midSea = vec3(0.016, 0.115, 0.255);
            vec3 shallowSea = vec3(0.035, 0.295, 0.385);
            float coastal = smoothstep(-0.07, 0.018, shelf) * (1.0 - landMask);
            vec3 oceanCol = mix(deepSea, midSea, smoothstep(-0.24, 0.0, shelf));
            oceanCol = mix(oceanCol, shallowSea, coastal * (0.65 + 0.35 * humid));

            vec3 forest = vec3(0.038, 0.145, 0.055);
            vec3 savanna = vec3(0.145, 0.195, 0.072);
            vec3 desert = vec3(0.395, 0.295, 0.165);
            vec3 alpine = vec3(0.32, 0.29, 0.26);
            vec3 snow = vec3(0.86, 0.92, 0.97);
            float arid = smoothstep(0.42, 0.72, (1.0 - humid) * 0.72 + exp(-pow((lat - 0.36) / 0.22, 2.0)) * 0.45);
            vec3 landCol = mix(forest, savanna, smoothstep(0.28, 0.64, humid));
            landCol = mix(landCol, desert, arid * 0.85);
            landCol = mix(landCol, alpine, smoothstep(0.20, 0.44, relief));
            landCol = mix(landCol, snow, smoothstep(0.46, 0.66, relief));

            vec3 albedo = mix(oceanCol, landCol, landMask);
            albedo = mix(albedo, snow, polar * 0.95);

            // 地面贴体卷云阴影与碎云点缀
            vec3 cP = p + vec3(uWeatherTime * 0.012, 0.0, -uWeatherTime * 0.006);
            float cField = fbm4(cP * 6.4 + vec3(fbm4(cP * 14.0) * 0.8));
            float lowCloud = smoothstep(0.56, 0.79, cField);

            float ndl = dot(nDetail, L);
            float baseNdl = dot(N, L);
            float day = smoothstep(-0.10, 0.20, baseNdl);
            float diffuse = max(0.0, ndl) * day;
            vec3 H = normalize(L + V);
            float spec = (pow(max(0.0, dot(N, H)), 72.0) * 0.55 + pow(max(0.0, dot(N, H)), 14.0) * 0.08)
              * (1.0 - landMask) * (1.0 - polar) * (1.0 - lowCloud * 0.85) * day;

            // 夜面城市群金色灯光网络（沿海与低海拔陆地密集）
            float nightMask = smoothstep(0.06, -0.22, baseNdl);
            float coastBand = smoothstep(0.01, 0.10, shelf) * (1.0 - smoothstep(0.14, 0.36, shelf));
            float urbanZone = smoothstep(0.50, 0.74, fbm4(p * 18.0 + 3.7)) * (0.45 + 0.55 * coastBand);
            float web = 1.0 - smoothstep(0.02, 0.09, abs(noise3(p * 92.0) - 0.5));
            float hubs = smoothstep(0.66, 0.92, noise3(p * 168.0));
            float city = landMask * (1.0 - polar) * (1.0 - arid * 0.75) * urbanZone * (0.42 * web + 0.95 * hubs);
            vec3 cityGlow = vec3(1.25, 0.76, 0.32) * city * nightMask * 1.15;

            float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2);
            float twilight = exp(-pow((baseNdl + 0.02) / 0.14, 2.0));
            vec3 scatter = mix(vec3(0.18, 0.52, 0.98), vec3(0.95, 0.42, 0.16), twilight * 0.58)
              * rim * (0.06 + 0.62 * day + 0.24 * twilight);

            vec3 surf = mix(albedo, vec3(0.94, 0.96, 1.0), lowCloud * 0.42);
            vec3 col = surf * (0.018 + 1.16 * diffuse) + vec3(1.0, 0.95, 0.86) * spec + cityGlow + scatter;
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });

      const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 96), earthMat);
      group.add(body);

      const clouds = createPlanetCloudEnvelope(radius * 1.012, 'earth');
      clouds.name = 'earth-cloud-envelope';
      clouds.userData.isAtmosphereLayer = true;
      clouds.material.uniforms.uSunWorldPos.value.copy(sunUniform.value).multiplyScalar(120);
      group.add(clouds);

      const atmo = attachSunSyncedAtmosphere(THREE, group, radius, '#5cb4ff', 0.78, 3.1, createRayleighAtmosphere);
      let prevT = 0;
      return {
        group,
        update(elapsed, sunDir) {
          const dt = Math.max(0, Math.min(0.05, elapsed - prevT || 0.016));
          prevT = elapsed;
          timeUniform.value = elapsed;
          clouds.rotation.y += dt * 0.022;
          if (sunDir) {
            sunUniform.value.copy(sunDir).normalize();
            clouds.material.uniforms.uSunWorldPos.value.copy(sunUniform.value).multiplyScalar(120);
            atmo.material.uniforms.uSunWorldPos.value.copy(sunUniform.value).multiplyScalar(120);
          }
        },
      };
    },
  },
  {
    id: 'sol-moon',
    title: '月球 · Moon（LRO 月面与地形）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '从澄海与静海的冷暖交界，沿第谷坑的放射纹看向南部高地。切换光照观察坑壁投影，或对照自然色、反照率与高程。',
    traits: ['LROC 月面', 'LOLA 激光高程', '矿物色增强'],
    featured: true,
    load: async (THREE, radius) => {
      const { createGalleryMoon } = await import('./moon.js');
      return createGalleryMoon(THREE, radius);
    },
  },
  {
    id: 'sol-mars',
    title: '火星 · Mars（Viking 影像与 MOLA 高程）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '跳转到盖尔坑，放大查看 Viking 分幅和模拟岩面。切换「实测基准」可对比原始展厅地表。高程图从低到高依次为蓝、青、橙红和白。',
    traits: ['Viking 全球拼图', 'MOLA 激光测高', '水手谷'],
    featured: true,
    load: async (THREE, radius, capabilities) => {
      const { createGalleryMars } = await import('./mars.js');
      return createGalleryMars(THREE, radius, capabilities);
    },
  },
  {
    id: 'sol-jupiter',
    title: '木星 · Jupiter（差速急流与大红斑反气旋）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '直接复用主图谱木星大气着色器（createJupiterAtmosphereMaterial），按纬度分带差速流动并带涡旋大红斑与瑞利大气晕。',
    traits: ['太阳系王牌', '大红斑反气旋', '差速急流云带'],
    featured: true,
    load: async (THREE, radius) => {
      const [{ createJupiterAtmosphereMaterial }, { createRayleighAtmosphere }] = await Promise.all([
        import('../scene/celestial-showcase.js'),
        import('../scene/solar-upgrades.js'),
      ]);
      const group = new THREE.Group();
      const sunDir = new THREE.Vector3(-0.68, 0.48, 0.55).normalize();
      const jup = createJupiterAtmosphereMaterial({ sunDir });
      jup.group?.children?.[0]?.geometry?.dispose?.();
      const bodyGeo = new THREE.SphereGeometry(radius, 128, 96);
      bodyGeo.scale(1, 0.935, 1);
      group.add(new THREE.Mesh(bodyGeo, jup.material));
      const atmo = attachSunSyncedAtmosphere(THREE, group, radius * 0.99, '#d9b084', 0.44, 3.6, createRayleighAtmosphere);
      atmo.scale.set(1, 0.935, 1);
      return {
        group,
        update(elapsed, nextSun) {
          jup.material.uniforms.uTime.value = elapsed;
          if (nextSun) {
            jup.material.uniforms.uSunDir.value.copy(nextSun).normalize();
            atmo.material.uniforms.uSunWorldPos.value.copy(nextSun).normalize().multiplyScalar(120);
          }
        },
      };
    },
  },
  {
    id: 'sol-saturn',
    title: '土星 · Saturn（卡西尼解析多环隙与碎冰粒子）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '直接复用主图谱土星主环系统（createSaturnRingSystem + saturnMainRingsGLSL），含 C/B/A/卡西尼/恩克/F 环、520 粒碎冰粒子与双向本影。',
    traits: ['太阳系王牌', '解析多环隙', '520 碎冰粒子'],
    featured: true,
    load: async (THREE, radius) => {
      const [{ createSaturnRingSystem }, { SATURN_RING_INNER_RATIO, SATURN_RING_OUTER_RATIO, saturnMainRingsGLSL }, { createRayleighAtmosphere }] = await Promise.all([
        import('../scene/celestial-showcase.js'),
        import('../scene/saturn-main-rings.js'),
        import('../scene/solar-upgrades.js'),
      ]);
      const group = new THREE.Group();
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.set(0.36, 0.18, -0.22);
      group.add(tiltGroup);

      const sunDir = new THREE.Vector3(-0.68, 0.48, 0.55).normalize();
      const sunUniform = { value: sunDir.clone() };
      const timeUniform = { value: 0 };

      const saturnMat = new THREE.ShaderMaterial({
        uniforms: {
          uLight: sunUniform,
          uWeatherTime: timeUniform,
          uEquatorialRadius: { value: radius },
        },
        vertexShader: /* glsl */ `
          uniform float uEquatorialRadius;
          varying vec3 vLocal, vWorldN, vRingOffset, vRingNormal, vWorldPos;
          void main() {
            vLocal = normalize(position);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            // Keep the oblate surface offset in the disk's equatorial-radius
            // units. The tilted body and disk share the same parent scale.
            float worldRadius = uEquatorialRadius * length(modelMatrix[0].xyz);
            vRingOffset = mat3(modelMatrix) * position / worldRadius;
            vWorldN = normalize(mat3(modelMatrix) * normal);
            vRingNormal = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uLight;
          uniform float uWeatherTime;
          varying vec3 vLocal, vWorldN, vRingOffset, vRingNormal, vWorldPos;
          ${SIMPLE_NOISE3_GLSL}
          ${saturnMainRingsGLSL}
          void main() {
            vec3 p = normalize(vLocal);
            vec3 N = normalize(vWorldN);
            vec3 L = normalize(uLight);
            vec3 V = normalize(cameraPosition - vWorldPos);
            float lat = asin(clamp(p.y, -1.0, 1.0));
            float lon = dot(p.xz, p.xz) > 1e-10 ? atan(p.z, p.x) : 0.0;
            float drift = uWeatherTime * 0.015;
            float n1 = fbm4(vec3(cos(lon + drift) * cos(lat) * 4.5, p.y * 12.0, sin(lon + drift) * cos(lat) * 4.5));
            float n2 = fbm4(vec3(cos(lon - drift * 0.6) * cos(lat) * 11.0, p.y * 28.0, sin(lon - drift * 0.6) * cos(lat) * 11.0));
            float y = lat + (n1 - 0.5) * 0.045 + (n2 - 0.5) * 0.018;
            float b1 = sin(y * 26.0) * 0.5 + 0.5;
            float b2 = sin(y * 62.0 + 1.2) * 0.5 + 0.5;
            vec3 cream = vec3(0.86, 0.78, 0.61);
            vec3 ochre = vec3(0.68, 0.56, 0.39);
            vec3 bandDark = vec3(0.47, 0.39, 0.28);
            vec3 polarCloud = vec3(0.36, 0.44, 0.49);
            vec3 albedo = mix(ochre, cream, smoothstep(0.18, 0.85, b1 * 0.68 + b2 * 0.32));
            albedo = mix(albedo, bandDark, smoothstep(0.62, 0.92, n2) * 0.28);
            // Only the northern jet carries the sixfold wave.
            float northHex = smoothstep(0.82, 0.95, p.y + 0.018 * cos(6.0 * lon));
            float southCap = smoothstep(0.82, 0.95, -p.y);
            albedo = mix(albedo, polarCloud, max(northHex, southCap) * 0.55);

            // 解析土星主环投球影（直接调用 saturnMainRingsGLSL 中的 saturnOpticalDepth）
            float rShad = 1.0;
            vec3 pole = normalize(vRingNormal);
            float mu = dot(L, pole);
            float safeMu = max(abs(mu), 0.001);
            float t = -dot(vRingOffset, pole) / (mu < 0.0 ? -safeMu : safeMu);
            float ratio = length(vRingOffset + L * t);
            // Evaluate derivatives before the hemisphere/terminator branch.
            float width = min(0.021, fwidth(ratio) * 0.55);
            if (abs(mu) > 0.001 && t > 0.0 && dot(N, L) > 0.0) {
              float tau = saturnOpticalDepth(ratio, width);
              rShad = 1.0 - 0.85 * (1.0 - exp(-tau / max(0.14, abs(mu))));
            }

            float ndl = max(0.0, dot(N, L));
            float day = smoothstep(-0.14, 0.24, dot(N, L));
            float rim = pow(1.0 - max(0.0, dot(N, V)), 3.2);
            vec3 col = albedo * (0.025 + 1.18 * pow(ndl, 0.84) * rShad + 0.05 * day)
              + vec3(0.92, 0.82, 0.62) * rim * (0.08 + 0.36 * day) * (0.35 + 0.65 * rShad);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });

      const bodyGeo = new THREE.SphereGeometry(radius, 128, 96);
      bodyGeo.scale(1, 0.902, 1);
      const body = new THREE.Mesh(bodyGeo, saturnMat);
      tiltGroup.add(body);

      const rings = createSaturnRingSystem({
        saturnOptics: true,
        innerRadius: radius * SATURN_RING_INNER_RATIO,
        outerRadius: radius * SATURN_RING_OUTER_RATIO,
        planetRadius: radius,
        sunDir,
        particleCount: 520,
        chunkScale: 0.22,
      });
      tiltGroup.add(rings.group);

      const atmo = attachSunSyncedAtmosphere(THREE, tiltGroup, radius * 0.99, '#ebd29a', 0.36, 3.6, createRayleighAtmosphere);
      atmo.scale.set(1, 0.902, 1);

      const ctx = { sunDir: sunDir.clone(), cameraPos: null };
      let prevT = 0;
      return {
        group,
        update(elapsed, nextSun) {
          const dt = Math.max(0, Math.min(0.05, elapsed - prevT || 0.016));
          prevT = elapsed;
          timeUniform.value = elapsed;
          if (nextSun) {
            sunUniform.value.copy(nextSun).normalize();
            ctx.sunDir.copy(sunUniform.value);
            atmo.material.uniforms.uSunWorldPos.value.copy(sunUniform.value).multiplyScalar(120);
          }
          tiltGroup.updateWorldMatrix(true, false);
          rings.update(dt, ctx);
        },
        dispose() {
          rings.dispose?.();
        },
      };
    },
  },
  {
    id: 'sol-uranus',
    title: '天王星 · Uranus（北极亮帽与大倾角冰环）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '直接复用主图谱天王星大气与冰环（createUranusAtmosphereMaterial + createUranusRingMesh），真实呈现清透青碧甲烷雾霾与 JWST 极帽。',
    traits: ['太阳系王牌', '大倾角冰环', '真实甲烷雾霾'],
    load: async (THREE, radius) => {
      const [{ createUranusAtmosphereMaterial }, { createUranusRingMesh, createRayleighAtmosphere }] = await Promise.all([
        import('../scene/ice-giants-and-moons.js'),
        import('../scene/solar-upgrades.js'),
      ]);
      const group = new THREE.Group();
      const sunDir = new THREE.Vector3(-0.68, 0.48, 0.55).normalize();
      const uranus = createUranusAtmosphereMaterial({ sunDir });
      const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 112, 80), uranus.material);
      group.add(body);
      const ring = createUranusRingMesh(radius * 1.38, radius * 1.94, radius, sunDir.clone());
      ring.rotation.set(1.24, 0.14, 0.22);
      group.add(ring);
      const atmo = attachSunSyncedAtmosphere(THREE, group, radius, '#9deaf2', 0.36, 3.6, createRayleighAtmosphere);
      return {
        group,
        update(elapsed, nextSun) {
          uranus.material.uniforms.uTime.value = elapsed;
          if (nextSun) {
            uranus.material.uniforms.uSunDir.value.copy(nextSun).normalize();
            if (ring.material?.uniforms?.uSunDir) ring.material.uniforms.uSunDir.value.copy(nextSun).normalize();
            atmo.material.uniforms.uSunWorldPos.value.copy(nextSun).normalize().multiplyScalar(120);
          }
        },
      };
    },
  },
  {
    id: 'sol-neptune',
    title: '海王星 · Neptune（高速急流与暗斑亮云）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '直接复用主图谱海王星大气（createNeptuneAtmosphereMaterial），呈现深蓝甲烷大气、高速纬向急流与高空亮云丝。',
    traits: ['太阳系王牌', '高速纬向急流', '大暗斑风暴'],
    load: async (THREE, radius) => {
      const [{ createNeptuneAtmosphereMaterial }, { createRayleighAtmosphere }] = await Promise.all([
        import('../scene/ice-giants-and-moons.js'),
        import('../scene/solar-upgrades.js'),
      ]);
      const group = new THREE.Group();
      const sunDir = new THREE.Vector3(-0.68, 0.48, 0.55).normalize();
      const nep = createNeptuneAtmosphereMaterial({ sunDir });
      group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 112, 80), nep.material));
      const atmo = attachSunSyncedAtmosphere(THREE, group, radius, '#4a88ff', 0.52, 3.2, createRayleighAtmosphere);
      return {
        group,
        update(elapsed, nextSun) {
          nep.material.uniforms.uTime.value = elapsed;
          if (nextSun) {
            nep.material.uniforms.uSunDir.value.copy(nextSun).normalize();
            atmo.material.uniforms.uSunWorldPos.value.copy(nextSun).normalize().multiplyScalar(120);
          }
        },
      };
    },
  },
  {
    id: 'sol-io',
    title: '木卫一 · Io',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '切换到模型底色，分辨佩莱的红色沉积环与喷口热光。',
    traits: ['观测地标锚定', '程序硫霜与熔岩', '热光独立层'],
    load: async (THREE, radius) => {
      const { ioNaturalSurface, ioDirection, IO_PELE, IO_PILLAN } = await import('../scene/io-natural-surface.js');
      const sunUniform = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
      const mat = new THREE.ShaderMaterial({
        defines: { IO_GALLERY_DETAIL: 1 },
        uniforms: { uLight: sunUniform, uIceMode: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vDir, vNormal, vEye;
          void main() {
            vDir = normalize(position);
            vNormal = normalize(mat3(modelMatrix) * normal);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vEye = cameraPosition - wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uLight;
          varying vec3 vDir, vNormal, vEye;
          ${iceObservationGLSL}
          ${SIMPLE_NOISE3_GLSL}
          ${RELIEF_NORMAL_GLSL}
          ${galleryRelief}
          ${ioNaturalSurface}
          void main() {
            vec3 p = normalize(vDir);
            vec3 N = normalize(vNormal);
            vec3 L = normalize(uLight);
            vec3 albedo;
            float height, lava;
            ioSurface(p, albedo, height, lava);
            float span = max(length(dFdx(p)), length(dFdy(p)));
            float detail = ioCloseWeight(span);
            vec3 n = mix(reliefNormal(N, height, .022), galleryCloseNormal(N, height, .12, .146, 1.), detail);
            float ndl = max(0.0, dot(n, L));
            float day = smoothstep(-0.08, 0.18, dot(N, L));
            vec3 col = albedo * (0.025 + 1.24 * ndl * day) + vec3(2.4, 0.65, 0.12) * lava * 1.4;
            col = iceObservation(col, albedo, N, n, dot(N, normalize(vEye)));
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 112, 80), mat);
      return galileanView(THREE, mesh, radius, {
        sites: [
          ['全球', 1, -3, 1],
          siteFromVector('佩莱沉积环', ioDirection(IO_PELE), 2.15),
          siteFromVector('皮兰暗色沉积', ioDirection(IO_PILLAN), 4.2),
          ['背面', -179, 3, 1.3],
        ],
        museum: [-.42, .26, .86], exposure: 1.13,
      });
    },
  },
  {
    id: 'sol-europa',
    title: '木卫二 · Europa',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '沿着浅色冰脊看，冰痕在破碎冰原边缘逐渐消失。',
    traits: ['观测断层线索', '程序脊谷起伏', '冰壳外观演绎'],
    load: async (THREE, radius) => {
      const [{ europaGallerySurface: europaSurface, europaGalleryPatches }, ice] = await Promise.all([
        import('../scene/planet-surfaces.js'),
        import('./europa-rafts.js'),
      ]);
      const sunUniform = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uLight: sunUniform, uIceMode: { value: 0 },
          uEuropaRafts: { value: await ice.createEuropaRaftTexture(THREE) },
          uEuropaBearing: { value: await ice.createEuropaBearingTexture(THREE) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir, vNormal, vWorldPos;
          void main() {
            vDir = normalize(position);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uLight;
          varying vec3 vDir, vNormal, vWorldPos;
          ${iceObservationGLSL}
          ${SIMPLE_NOISE3_GLSL}
          ${RELIEF_NORMAL_GLSL}
          ${europaSurface}
          void main() {
            vec3 p = normalize(vDir);
            vec3 N = normalize(vNormal);
            vec3 L = normalize(uLight);
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 albedo;
            float relief;
            europaSurface(p, albedo, relief);
            vec3 n = europaGrazing() ? europaGrazingNormal(N, relief) : reliefNormal(N, relief, 0.022);
            float ndl = max(0.0, dot(n, L));
            float day = smoothstep(-0.08, 0.20, dot(N, L));
            float spec = pow(max(0.0, dot(n, normalize(L + V))), 36.0) * 0.18 * day;
            vec3 col = albedo * (0.03 + 1.20 * ndl * day) + vec3(0.86, 0.94, 1.0) * spec;
            col = iceObservation(col, albedo, N, n, dot(N, V));
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 112, 80), mat);
      return galileanView(THREE, mesh, radius, {
        sites: [
          ['全球', 0, 0, 1],
          siteFromVector('西侧混沌冰原', europaGalleryPatches.west, 3.4),
          siteFromVector('东侧碎冰区', europaGalleryPatches.east, 4.2),
          siteFromVector('背面混沌冰原', europaGalleryPatches.farSide, 2.8),
        ],
        museum: [-.47, .28, .84], exposure: .93,
      });
    },
  },
  {
    id: 'sol-ganymede',
    title: '木卫三 · Ganymede',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '跳转到明暗交界，用左右掠光对比沟槽与坑缘。',
    traits: ['亮纹沟槽', '古老暗地', '射纹撞击坑'],
    load: async (THREE, radius) => {
      const { createGalleryGanymede } = await import('./ganymede.js');
      return createGalleryGanymede(THREE, radius);
    },
  },
  {
    id: 'sol-callisto',
    title: '木卫四 · Callisto',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '切换左右掠光，观察程序模拟的瓦尔哈拉环脊。',
    traits: ['多环盆地', '撞击坑群', '程序地貌'],
    load: async (THREE, radius) => {
      const [{ createSolarCallistoGlobe, callistoValhalla }, { enableGalileanGuide }] = await Promise.all([
        import('../celestial-observers/sol-moons/callisto-globe.mjs'),
        import('../scene/galilean-observation.js'),
      ]);
      const mesh = enableGalileanGuide('callisto', createSolarCallistoGlobe(THREE, radius));
      const { uHasAtlas, uAtlasTex } = mesh.material.uniforms;
      const { lon, lat, innerRad, outerRad } = callistoValhalla;
      const rad = THREE.MathUtils.degToRad;
      const basin = new THREE.Vector3().setFromSphericalCoords(1, rad(90 - lat), rad(lon));
      return galileanView(THREE, mesh, radius, {
        // Offsets from the procedural basin, not measured coordinates.
        sites: [
          ['全球', lon + 25, lat - 12, 1],
          ['瓦尔哈拉 · 亮心', lon, lat, 3.8],
          ['瓦尔哈拉 · 环脊', lon + 21, lat, 4.5],
          ['对侧坑群', lon + 180, -lat, 1.8],
        ],
        exposure: 1.3, museum: [-.58, .32, .78],
        atlasReady() {
          const atlas = uAtlasTex.value?.image;
          return uHasAtlas.value === 1 && atlas?.width === 2048 && atlas.height === 1024
            && atlas.data?.length === 4 * atlas.width * atlas.height;
        },
        describe(p) {
          const angle = p.angleTo(basin);
          if (angle < innerRad) return '瓦尔哈拉中央亮区';
          if (angle < outerRad) return '瓦尔哈拉环带';
          return '撞击坑群';
        },
      });
    },
  },
  {
    id: 'sol-enceladus',
    title: '土卫二 · Enceladus（高精南极虎纹极区地形）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '直接复用主图谱土卫二高精南极极区网格（makeNaturalEnceladus），完整呈现四条虎纹裂隙与冰火山活跃喷口地形。',
    traits: ['太阳系卫星', '南极虎纹地形', '高精网格'],
    load: async (THREE, radius) => {
      const { makeNaturalEnceladus } = await import('../scene/enceladus-natural-stage.js');
      const group = new THREE.Group();
      const raw = makeNaturalEnceladus(120);
      raw.scale.setScalar(radius / 120);
      raw.rotation.x = -0.62;
      group.add(raw);
      return {
        group,
        update(elapsed, sunDir) {
          if (sunDir && raw.material?.uniforms?.uLight) raw.material.uniforms.uLight.value.copy(sunDir).normalize();
          if (typeof raw.userData?.updateEnceladusJets === 'function') {
            raw.userData.updateEnceladusJets(elapsed, false, sunDir || new THREE.Vector3(-0.68, 0.48, 0.55).normalize());
          }
        },
      };
    },
  },
  {
    id: 'sol-titan',
    title: '土卫六 · Titan（光化学橙霾与 Kivu 红外透视）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '直接复用主图谱卡西尼号土卫六双层大气（makeNaturalTitanGlobe），支持在真实金橙光化学霾与近红外 Kivu 甲烷窗口间切换。',
    traits: ['太阳系卫星', '卡西尼真实橙霾', '近红外 Kivu 透视'],
    load: async (_THREE, radius) => {
      const { makeNaturalTitanGlobe } = await import('../scene/titan-visible-atmosphere.js');
      const titan = makeNaturalTitanGlobe(radius);
      const u = titan.material?.uniforms;
      if (u?.uLight) u.uLight.value.set(-0.68, 0.48, 0.55).normalize();
      titan.userData.galleryModes = {
        label: '大气透视',
        options: [
          { id: 'visible', label: '可见光卡西尼橙霾' },
          { id: 'infrared', label: '近红外 Kivu 地表窗口' },
        ],
        current: 'visible',
        set(id) {
          if (u?.uKivuInfrared) u.uKivuInfrared.value = id === 'infrared';
          this.current = id;
        },
      };
      return titan;
    },
  },
  {
    id: 'sol-triton',
    title: '海卫一 · Triton（哈密瓜地形与氮霜风纹）',
    systemId: 'sol',
    system: '太阳系 · Sol',
    desc: '直接复用主图谱航海家二号海卫一自然地貌（makeNaturalTritonGlobe），真实呈现哈密瓜地形、粉白氮冰极冠与暗色间歇泉风纹。',
    traits: ['太阳系卫星', '真实航海家二号', '哈密瓜构造'],
    load: async (_THREE, radius) => {
      const { makeNaturalTritonGlobe } = await import('../scene/triton-natural-stage.js');
      const triton = makeNaturalTritonGlobe(radius);
      if (triton.material?.uniforms?.uLight) triton.material.uniforms.uLight.value.set(-0.68, 0.48, 0.55).normalize();
      return triton;
    },
  },
  {
    id: 'world-imp-ecum',
    title: '新科洛桑都市星 · Coruscant',
    systemId: 'featured-worlds',
    system: '明星系外世界',
    desc: '复用探索版帝国核心主角都市星（createOuterMaterial + planetary-atmosphere），夜面铺满沿晨昏线展开的 Voronoi 蛛网城市主干道灯火。',
    traits: ['系外王牌', '蛛网都市灯火', '瑞利大气与极光'],
    featured: true,
    load: async (THREE, radius) => {
      const [{ createOuterMaterial, resolveOuterSurface }, { createAtmosphereLimbShell, createPolarAuroraShell }] = await Promise.all([
        import('../scene/outer-worlds.js'),
        import('../explore/planetary-atmosphere.js'),
      ]);
      const group = new THREE.Group();
      const sunDir = new THREE.Vector3(-0.68, 0.48, 0.55).normalize();
      const surf = resolveOuterSurface({ id: 'imp-ecum', planetType: 'ecumenopolis', color: 0x1e3a5f });
      const mat = createOuterMaterial(surf);
      mat.uniforms.uLight.value.copy(sunDir);
      group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 112, 80), mat));
      const limb = createAtmosphereLimbShell(THREE, { radius, sunDir, planetType: 'ecumenopolis', baseColor: 0x3b82f6 });
      limb.mesh.userData.isAtmosphereLayer = true;
      const aurora = createPolarAuroraShell(THREE, { radius, sunDir, planetType: 'ecumenopolis' });
      aurora.mesh.userData.isAtmosphereLayer = true;
      group.add(limb.mesh, aurora.mesh);
      return {
        group,
        update(elapsed, nextSun) {
          mat.uniforms.uWeatherTime.value = elapsed;
          const s = nextSun || sunDir;
          mat.uniforms.uLight.value.copy(s).normalize();
          limb.update(elapsed, s);
          aurora.update(elapsed, s);
        },
      };
    },
  },
  {
    id: 'world-kep-22b',
    title: 'Kepler-22b · 沧溟超级海洋',
    systemId: 'featured-worlds',
    system: '明星系外世界',
    desc: '复用主图谱与探索版共享海洋着色器（createWorldMaterial），带动态海岸浪花、热带气旋涡云、耀斑与外层大气。',
    traits: ['系外王牌', '海洋波纹耀斑', '热带风暴云'],
    featured: true,
    load: async (THREE, radius) => {
      const [{ createWorldMaterial, resolveWorldSurface }, { createAtmosphereLimbShell }] = await Promise.all([
        import('../scene/exoplanet-surfaces.js'),
        import('../explore/planetary-atmosphere.js'),
      ]);
      const group = new THREE.Group();
      const sunDir = new THREE.Vector3(-0.68, 0.48, 0.55).normalize();
      const surf = resolveWorldSurface({ id: 'kep-22b', planetType: 'ocean' });
      const mat = createWorldMaterial(surf);
      mat.uniforms.uLight.value.copy(sunDir);
      group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 112, 80), mat));
      const limb = createAtmosphereLimbShell(THREE, { radius, sunDir, planetType: 'ocean', baseColor: 0x0284c7 });
      limb.mesh.userData.isAtmosphereLayer = true;
      group.add(limb.mesh);
      return {
        group,
        update(elapsed, nextSun) {
          mat.uniforms.uWeatherTime.value = elapsed;
          const s = nextSun || sunDir;
          mat.uniforms.uLight.value.copy(s).normalize();
          limb.update(elapsed, s);
        },
      };
    },
  },
  {
    id: 'world-arr-desert',
    title: '阿拉基斯 · Arrakis 带环沙丘星',
    systemId: 'featured-worlds',
    system: '明星系外世界',
    desc: '转动视角，从尘环上方俯瞰赭红沙海和峡谷。地形、暖色大气与环影均为科幻演绎。',
    traits: ['系外王牌', '大峡谷沙海', '2048 级双向影尘环'],
    featured: true,
    load: async (THREE, radius) => {
      const [{ createPhotorealSolidWorld }, { createSharedRingMesh }, { createRayleighAtmosphere }] = await Promise.all([
        import('../scene/photoreal-solid-worlds.js'),
        import('../scene/celestial-primitives.js'),
        import('../scene/solar-upgrades.js'),
      ]);
      const group = new THREE.Group();
      // The dust rings affect framing, but zoom stops at the solid surface.
      group.userData.galleryOrbitRadius = radius;
      const eq = new THREE.Group();
      eq.rotation.set(0.32, 0.16, -0.24);
      group.add(eq);
      const sunDir = new THREE.Vector3(-0.68, 0.48, 0.55).normalize();
      const globe = createPhotorealSolidWorld(THREE, radius, {
        name: 'gallery-arrakis-arid-canyon',
        archetype: 'arid-canyon',
        seed: 0xA77A1515,
        lightVec: sunDir,
        attachAtmosphere: false,
        physics: { atmoPressure: 0.18, volcanism: 0.08, starSpectralClass: 'K' },
        heightScale: 0.0054,
        microDensity: 0.76,
        palette: {
          highlandA: '#d88b54', highlandB: '#a95132', transitionCol: '#6f4034',
          darkA: '#302c38', darkB: '#4b3433', excavCol: '#efbd91', atmoCol: '#e8a066',
        },
      });
      const mat = globe.material;
      eq.add(globe);
      const ring = createSharedRingMesh(THREE, {
        planetRadius: radius,
        innerRatio: 1.30,
        outerRatio: 2.22,
        colorHex: '#d9a477',
        density: 0.72,
        seed: 44109,
        light: mat.uniforms.uLight,
      });
      eq.add(ring);
      const atmo = attachSunSyncedAtmosphere(THREE, eq, radius, '#e89658', 0.45, 3.6, createRayleighAtmosphere);
      return {
        group,
        update(elapsed, nextSun) {
          mat.uniforms.uWeatherTime.value = elapsed;
          if (nextSun) {
            mat.uniforms.uLight.value.copy(nextSun).normalize();
            atmo.material.uniforms.uSunWorldPos.value.copy(nextSun).normalize().multiplyScalar(120);
          }
        },
      };
    },
  },
  {
    id: 'world-tr1-e',
    title: 'TRAPPIST-1 e · 红矮星宜居海洋',
    systemId: 'featured-worlds',
    system: '明星系外世界',
    desc: '复用主图谱与探索版共享海洋模型（createWorldMaterial），展示超冷红矮星宜居带上的深海、岛陆与气旋云带。',
    traits: ['系外王牌', 'TRAPPIST-1', '宜居带海洋'],
    load: async (THREE, radius) => {
      const [{ createWorldMaterial, resolveWorldSurface }, { createAtmosphereLimbShell }] = await Promise.all([
        import('../scene/exoplanet-surfaces.js'),
        import('../explore/planetary-atmosphere.js'),
      ]);
      const group = new THREE.Group();
      const sunDir = new THREE.Vector3(-0.68, 0.48, 0.55).normalize();
      const surf = resolveWorldSurface({ id: 'trappist-1e', planetType: 'ocean' });
      const mat = createWorldMaterial(surf);
      mat.uniforms.uLight.value.copy(sunDir);
      group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 112, 80), mat));
      const limb = createAtmosphereLimbShell(THREE, { radius, sunDir, planetType: 'ocean', baseColor: 0x38bdf8 });
      limb.mesh.userData.isAtmosphereLayer = true;
      group.add(limb.mesh);
      return {
        group,
        update(elapsed, nextSun) {
          mat.uniforms.uWeatherTime.value = elapsed;
          const s = nextSun || sunDir;
          mat.uniforms.uLight.value.copy(s).normalize();
          limb.update(elapsed, s);
        },
      };
    },
  },
];
