import { Vector3, Vector4 } from 'three';

// Attach only to the Sun built for the real, direct near-orbit route.
// Main chart sprites, generated namesakes and other stars remain untouched.
export function isSolarCoronagraphTarget(raw, state = {}) {
  const body = raw?.body ?? raw;
  return body?.id === 'sol-star' && (raw?.id == null || raw.id === body.id)
    && (raw?.isStar ?? body.isStar) === true && !raw?.isMoon && !body.isMoon
    && !body.phenomenon && !state?.procedural && !state?.systemSpec?.procedural
    && state?.scaleId !== 7 && !raw?.procedural && !body.procedural
    && [raw?.systemId,body.systemId,state?.systemSpec?.id]
      .every(id => id == null || id === 'sol');
}

const main = /\bvoid main\(\)\s*\{/;
const position = /gl_Position\s*=\s*projectionMatrix\s*\*\s*viewMatrix\s*\*\s*([A-Za-z_]\w*)\s*;/;
const vertexRay = 'varying vec3 vSolarOccultView;\n';
const occultation = /* glsl */ `
  uniform int uSolarOccult;
  uniform vec4 uSolarOccultSphere;
  varying vec3 vSolarOccultView;
  bool solarDiscBlocksRay() {
    vec3 ray = normalize(vSolarOccultView);
    vec3 center = uSolarOccultSphere.xyz;
    vec3 crossRay = cross(ray, center);
    return dot(ray, center) > 0.0
        && dot(crossRay,crossRay) <= uSolarOccultSphere.w*uSolarOccultSphere.w;
  }
`;

// Use the same depth-writing photosphere plus the native transparent
// meshes. The latter respect the projected disk even if foreground
// plasma crosses it. This is a model mask, not a LASCO optical calibration.
export function enableSolarCoronagraph(primary, raw, state = {}) {
  if (!isSolarCoronagraphTarget(raw,state) || !primary?.isMesh || primary.userData.solarCoronagraph) return primary;
  const core = primary.material;
  const radius = primary.geometry?.parameters?.radius;
  if (!Number.isFinite(radius) || radius <= 0 || !core?.isShaderMaterial ||
      !core.uniforms?.uCore || !main.test(core.fragmentShader)) return primary;

  const corona = primary.children.find(c => c.isMesh && c.material?.uniforms?.uColor);
  const prominence = primary.getObjectByName('SolarProminenceSystem');
  const loops = prominence?.getObjectByName('ProminenceLoops');
  if (!corona || !loops) return primary;
  const layers = [corona,loops,prominence.getObjectByName('ChromosphereRim'),
                  prominence.getObjectByName('SolarWindFilaments')].filter(Boolean);
  for (const {material} of layers) {
    if (!material?.isShaderMaterial || !main.test(material.fragmentShader)
        || !position.test(material.vertexShader)) return primary;
  }

  const mode = { value: 0 };
  const sphere = { value: new Vector4(0,0,0,radius) };
  const center = new Vector3();
  const updateSphere = (camera) => {
    const elements = primary.matrixWorld.elements;
    center.set(elements[12],elements[13],elements[14]).applyMatrix4(camera.matrixWorldInverse);
    const scale = Math.max(Math.hypot(elements[0],elements[1],elements[2]),
                          Math.hypot(elements[4],elements[5],elements[6]),
                          Math.hypot(elements[8],elements[9],elements[10]));
    sphere.value.set(center.x,center.y,center.z,radius*scale);
  };

  core.uniforms.uSolarOccult = mode;
  core.fragmentShader = 'uniform int uSolarOccult;\n' + core.fragmentShader.replace(main,
    '$&\n  if (uSolarOccult == 1) { gl_FragColor = vec4(0.0,0.0,0.0,1.0); return; }');
  core.needsUpdate = true;

  for (const object of layers) {
    const { material } = object;
    material.uniforms.uSolarOccult = mode;
    material.uniforms.uSolarOccultSphere = sphere;
    material.vertexShader = vertexRay + material.vertexShader.replace(position,
      'vSolarOccultView = (viewMatrix * $1).xyz;\n        $&');
    material.fragmentShader = occultation + material.fragmentShader.replace(main,
      '$&\n  if (uSolarOccult == 1 && solarDiscBlocksRay()) discard;');
    material.needsUpdate = true;
    const before = object.onBeforeRender;
    object.onBeforeRender = function(renderer,scene,camera,...rest) {
      if (mode.value === 1) updateSphere(camera);
      before?.call(this,renderer,scene,camera,...rest);
    };
  }

  const decor = primary.getObjectByName('solar-corona-streamers');
  let decorWasVisible = false;
  primary.userData.solarCoronagraph = {
    get mode() { return mode.value; },
    setMode(value) {
      if (value !== 0 && value !== 1) return false;
      if (value === mode.value) return false;
      if (decor) {
        if (value === 1) {
          decorWasVisible = decor.visible;
          decor.visible = false;
        } else decor.visible = decorWasVisible;
      }
      mode.value = value;
      return true;
    },
  };
  return primary;
}
