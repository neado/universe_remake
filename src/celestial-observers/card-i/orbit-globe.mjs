// Argos I (card-i · Carina d 赤道层脊与紫岩盆地卫星) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回，立即可渲染不阻塞主线程；
// - 异步热升级：直连同目录原装 `surface.js` 的 1536×768 `makeSurface()` 精雕赤道脊与 10 大盆地+4600 坑贴图
//   + 逐行移植 `render.js` 赤道脊切线斜率法线、极区无缝混合与掠射光照，与专属观测器 100% 同源！

import { mapWidth, mapHeight, makeSurface } from './surface.js';

const SYSTEM_ID = 'carina';
const PARENT_ID = 'carina-d';
const BODY_ID = 'card-i';
const ROUTE_ID = 'atlas-orbit:card-i';

let cachedSurfaceTex = null;
let surfaceReady = false;
let surfaceScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 142, 0, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function scheduleSurfaceUpgrade(THREE, material) {
  if (surfaceReady && cachedSurfaceTex) {
    material.uniforms.uSurfaceTex.value = cachedSurfaceTex;
    material.uniforms.uHasSurface.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (surfaceScheduled) return;
  surfaceScheduled = true;

  const run = () => {
    try {
      const surface = makeSurface();
      const tex = new THREE.DataTexture(surface, mapWidth, mapHeight, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedSurfaceTex = tex;
      surfaceReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uSurfaceTex) {
          mat.uniforms.uSurfaceTex.value = tex;
          mat.uniforms.uHasSurface.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      surfaceScheduled = false;
    }
  };

  if (typeof window !== 'undefined') {
    setTimeout(run, 16);
  }
}

/**
 * 判断当前 07/09 目标是否为 Carina d 的卫星 Argos I（card-i）。
 */
export function isArgosIOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  const parentId = target.parentId ?? body.parentId;
  if (parentId != null && parentId !== PARENT_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

void main() {
  vObjDir = normalize(position);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = normalize(vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ)));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uSurfaceTex;
uniform float uHasSurface;

varying vec3 vObjDir;
varying vec3 vLocalSun;
varying vec3 vLocalToEye;

const float PI = 3.14159265359;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

void main() {
  vec3 n = normalize(vObjDir);
  vec3 lamp = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasSurface < 0.5) {
    float ndl = max(0.0, dot(n, lamp));
    vec3 stoneCol = srgbToLin(vec3(0.64, 0.58, 0.70));
    vec3 col = stoneCol * (spow(ndl, 0.72) * 1.12 + vec3(0.118, 0.116, 0.208));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // 100% 逐行移植原装 card-i/render.js 的 1536×768 精雕法线、赤道层脊坡度与紫岩色彩响应
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  float lat = asin(clamp(n.y, -1.0, 1.0));
  vec2 uv = vec2(0.5 + lon / (2.0 * PI), 0.5 + lat / PI);

  vec3 east = vec3(cos(lon), 0.0, -sin(lon));
  vec3 north = normalize(cross(n, east));

  vec3 mat = texture2D(uSurfaceTex, uv).rgb;
  vec2 du = vec2(1.0 / (1536.0 * max(0.012, length(n.xz))), 0.0);
  vec2 dv = vec2(0.0, 1.0 / 768.0);
  vec2 grad = vec2(
    texture2D(uSurfaceTex, uv + du).r - texture2D(uSurfaceTex, uv - du).r,
    texture2D(uSurfaceTex, uv + dv).r - texture2D(uSurfaceTex, uv - dv).r
  );

  float lip = exp(-abs(n.y) * 22.0);
  float ridgeSign = n.y >= 0.0 ? 1.0 : -1.0;
  float slope = 1.85 * ridgeSign * lip;
  vec3 normal = normalize(n - grad.x * east * 4.1 + north * (slope - grad.y * 4.1));

  float light = max(0.0, dot(normal, lamp)) * smoothstep(-0.21, 0.05, dot(n, lamp));
  float bounce = max(0.0, dot(normal, normalize(vec3(0.8, 0.26, 0.46))));

  vec3 stone = mix(vec3(0.32, 0.265, 0.41), vec3(0.964, 0.886, 1.0), mat.g);
  stone = mix(stone, vec3(0.986, 0.86, 0.69), min(1.0, mat.b * 1.33));

  vec3 colSrgb = stone * (
    vec3(0.118, 0.116, 0.208)
    + vec3(0.09, 0.091, 0.176) * bounce
    + vec3(1.15, 1.12, 1.14) * spow(light, 0.72)
  );
  float viewZ = sat(dot(n, toEye));
  colSrgb += vec3(0.088, 0.092, 0.156) * spow(1.0 - viewZ, 3.0);

  vec3 finalCol = srgbToLin(max(vec3(0.0), colSrgb)) * 1.08;
  gl_FragColor = vec4(finalCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Argos I (card-i) 原生 07/09 真身球体 */
export function createArgosIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createArgosIOrbitGlobe: invalid radius ${radius}`);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uSurfaceTex: { value: surfaceReady && cachedSurfaceTex ? cachedSurfaceTex : fallbackTex },
      uHasSurface: { value: surfaceReady && cachedSurfaceTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleSurfaceUpgrade(THREE, material);

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'card-i-native-globe';
  mesh.userData = {
    argosINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };
  return mesh;
}
