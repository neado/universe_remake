import * as THREE from 'three';
import { makePhotorealMoonGlobe } from './photoreal-solid-surface.js';
import { createMarsShowcase } from './mars-showcase.js';

function serialValue(value) {
  if (value?.isVector4) return { kind: 'v4', value: value.toArray() };
  if (value?.isVector2) return { kind: 'v2', value: [value.x, value.y] };
  if (value?.isVector3) return { kind: 'v3', value: [value.x, value.y, value.z] };
  if (value?.isColor) return { kind: 'color', value: value.getHexString() };
  if (typeof value === 'number' || typeof value === 'boolean') return { kind: 'scalar', value };
  return null;
}

// The seven V33 impact sites use one weathering function. A uniform loop
// prevents drivers inlining seven copies of its noise field. Read the
// original site parameters in order and leave the blending order untouched.
// Other gallery versions can use their original expressions verbatim.
function shareEjectaFlow(source) {
  const call = /vec4 (\w+Plume) = evalWeatheredEjectaFlow\(\s*p, (copCenter|vec3\([-.\d, ]+\)), fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,\s*([.\d, ]+),\s*normalize\((vec2\([-.\d, ]+\))\), ([.\d, ]+)\s*\);/g;
  const sites = [...source.matchAll(call)];
  if (sites.length !== 7 || sites[0][2] !== 'copCenter') return source;
  const rows = sites.map(([, , center, bands, direction, falloff]) => {
    const values = bands.split(', ');
    if (values.length !== 6 || falloff.split(', ').length !== 4) return '';
    return `Site(${center},vec4(${values.slice(0,4)}),vec2(${values.slice(4)}),normalize(${direction}),vec4(${falloff}))`;
  });
  if (rows.includes('')) return source;
  let index = 0;
  const loop = `
    struct Site { vec3 center; vec4 profile; vec2 fineSeed; vec2 axis; vec4 weather; };
    Site sites[7] = Site[7](${rows.join(',\n      ')});
    vec4 ejecta[7];
    for (int i = 0; i < uImpactCount; ++i) {
      Site s = sites[i];
      ejecta[i] = evalWeatheredEjectaFlow(p, s.center, fineGrad, sharedFlowN, globalFlowCurl, fineHueSpot,
        s.profile.x, s.profile.y, s.profile.z, s.profile.w, s.fineSeed.x, s.fineSeed.y,
        s.axis, s.weather.x, s.weather.y, s.weather.z, s.weather.w);
    }
    `;
  return 'uniform int uImpactCount;\n' + source.replace(call, (_, name) =>
    (index === 0 ? loop : '') + `vec4 ${name} = ejecta[${index++}];`);
}

// The same neighbourhood search runs at four scales. Keep a single copy
// in the native program. A uniform bound prevents ANGLE unrolling all four.
// Only specialize this exact gallery layout, including its fine-level gate.
function shareCraterSearch(source) {
  const calls = source.match(/vec4 mcCoarse = microCraterLayer[^;]+;\s*vec4 mcMid = [^;]+;\s*vec4 mcA = [^;]+;\s*vec4 mcBRaw = [^;]+;/)?.[0];
  if (!calls || calls.replace(/\s+/g,'') !== [
    'vec4 mcCoarse = microCraterLayer(p + vec3(1.8, -2.5, 3.3), 26.0, mcGradC);',
    'vec4 mcMid = microCraterLayer(p + vec3(-3.1, 4.2, -1.5), 59.0, mcGrad0);',
    'vec4 mcA = microCraterLayer(p, 128.0, mcGradA);',
    'vec4 mcBRaw = hiFade > 0.05 ? microCraterLayer(p + vec3(2.7, -1.9, 4.3), 248.0, mcGradB) : vec4(0.0);',
  ].join('').replace(/\s+/g,'')) return source;
  return 'uniform int uCraterScales;\n' + source.replace(calls, `
    vec4 scales[4] = vec4[4](vec4(1.8,-2.5,3.3,26.),vec4(-3.1,4.2,-1.5,59.),
      vec4(0.,0.,0.,128.),vec4(2.7,-1.9,4.3,248.));
    vec4 pits[4];
    vec3 gradients[4];
    pits[3]=vec4(0.);
    gradients[3]=vec3(0.);
    int levels=hiFade>.05 ? uCraterScales : uCraterScales-1;
    for(int i=0;i<levels;i++) {
      vec3 slope;
      pits[i]=microCraterLayer(p+scales[i].xyz,scales[i].w,slope);
      gradients[i]=slope;
    }
    vec4 mcCoarse=pits[0], mcMid=pits[1], mcA=pits[2], mcBRaw=pits[3];
    mcGradC=gradients[0]; mcGrad0=gradients[1];
    mcGradA=gradients[2]; mcGradB=gradients[3];`);
}

// Outside a crater's support a neighbouring cell cannot contribute. The
// inset of the centre minus the support radius determines the safe range.
// Match the gallery revision before tightening loop bounds. Unknown shaders
// must render unchanged, including if a later artist changes the radii.
export function flightFragment(source, id) {
  const start = source.indexOf('vec4 microCraterLayer(');
  const end = source.indexOf('return vec4(hSum, starSum, darkSum, rimLightSum);', start);
  if (start < 0 || end < start) return source;
  const layer = source.slice(start, end);
  const bounds = id === 'moon'
    ? [['0.16 + 0.68 * r', '0.34', '.181', '.819'], ['0.20 + 0.60 * r', '0.35', '.151', '.849']]
    : [['0.22 + 0.56 * r', '0.34', '.121', '.879']];
  const match = bounds.find(([centres, cap]) =>
    (layer.includes('o + ' + centres + ' - f') || layer.includes('f - (o + ' + centres + ')')) &&
    layer.includes('min(maxR, ' + cap + ')'));
  if (!match) return source;
  const [, , lower, upper] = match;
  const search = /for \(int z = -1; z <= 1; z\+\+\) \{\s*for \(int y = -1; y <= 1; y\+\+\) \{\s*for \(int x = -1; x <= 1; x\+\+\) \{/;
  if (!search.test(layer)) return source;
  const trimmed = layer.replace(search, `
    ivec3 lo = -ivec3(step(f,vec3(${lower})));
    ivec3 hi = ivec3(step(vec3(${upper}),f));
    for (int z = lo.z; z <= hi.z; z++) {
      for (int y = lo.y; y <= hi.y; y++) {
        for (int x = lo.x; x <= hi.x; x++) {`);
  // There is only one terrain mip. Use an explicit level inside the
  // ray march, where divergent derivatives are undefined on some GPUs.
  const shader = (source.slice(0,start) + trimmed + source.slice(end))
    .replace('texture2D(uTopoTex, dirToUv(p)).r', 'textureLod(uTopoTex, dirToUv(p), 0.).r');
  const normals = /vec3 nDet = normalize\(p - clampedGrad [^;]+;/;
  if (!normals.test(shader) || !shader.includes('float n3(vec3 p)')) return shader;
  // Close views magnify an individual height texel to many pixels. Use
  // a world-locked, footprint-limited bump layer down to the last resolved
  // octave. The screen derivatives give a slope in the globe tangent plane.
  const flight = id === 'moon' ? shareCraterSearch(shareEjectaFlow(shader)) : shader;
  return flight.replace(normals, `$&
    vec3 axD = dFdx(p), ayD = dFdy(p);
    float footprintD = max(length(axD),length(ayD));
    float nearD = 1. - smoothstep(.00037,.0017,footprintD);
    vec3 grainD = p * ${id === 'mars' ? '585.' : '810.'};
    float seamD = n3(grainD + vec3(0.,0.,3. * n3(p * 120.)));
    float gritD = n3(grainD * 3.07 + vec3(6.,4.,seamD));
    float fineD = n3(grainD * 9.17 + 1.5 * gritD);
    float reliefD = (seamD - .5) + (gritD - .5) * .46 * (1.-smoothstep(.00019,.00051,footprintD))
                    + (fineD - .5) * .17 * (1.-smoothstep(.00006,.00020,footprintD));
    vec3 uxD = cross(ayD,p), uyD = cross(p,axD);
    float detD = dot(axD,uxD);
    vec3 gradD = (dFdx(reliefD)*uxD + dFdy(reliefD)*uyD) * sign(detD) / max(abs(detD),1.e-12);
    nDet = normalize(nDet - nearD * gradD * ${id === 'mars' ? '.00015' : '.00013'});
  `.trimEnd()).replace('#include <tonemapping_fragment>', `
    gl_FragColor.rgb *= 1. + nearD * (.22 * reliefD + .06 * (gritD - .5));
    #include <tonemapping_fragment>`);
}

// Only the mesh radius depends on the orbit. The baked world-space maps
// and material parameters can be shared by all orbital distances.
export function bakeShowcaseSurface(id, radius = 1) {
  const mesh = id === 'mars' ? createMarsShowcase(THREE, radius) :
    makePhotorealMoonGlobe(THREE, radius, {alignGalleryCamera: false, mineralBoost: 1.0}).mesh;
  const air = mesh.children.find(node => node.userData.isAtmosphereLayer);
  const lighting = air?.material.uniforms;
  const material = mesh.material;
  const topo = material.uniforms.uTopoTex.value;
  const detail = material.uniforms.uDetailTex.value;
  const uniforms = {};
  for (const [name, uniform] of Object.entries(material.uniforms)) {
    if (name === 'uTopoTex' || name === 'uDetailTex') continue;
    const packed = serialValue(uniform.value);
    if (packed) uniforms[name] = packed;
  }
  const fragmentShader = flightFragment(material.fragmentShader, id);
  if (fragmentShader.includes('uniform int uImpactCount;')) uniforms.uImpactCount = serialValue(7);
  if (fragmentShader.includes('uniform int uCraterScales;')) uniforms.uCraterScales = serialValue(4);
  return {
    id,
    segments: [mesh.geometry.parameters.widthSegments, mesh.geometry.parameters.heightSegments],
    atmosphere: air ? {
      name: air.name, thicknessRatio: air.geometry.parameters.radius/radius,
      color: lighting.uColor.value.getHex(), sunsetColor: lighting.uSunsetColor.value.getHex(),
      starTint: lighting.uStarTint.value.getHex(), intensity: lighting.uIntensity.value,
    } : null,
    vertexShader: material.vertexShader,
    fragmentShader,
    uniforms,
    topo: { data: topo.image.data, width: topo.image.width, height: topo.image.height, type: topo.type },
    detail: { data: detail.image.data, width: detail.image.width, height: detail.image.height, type: detail.type },
  };
}

if (typeof self !== 'undefined' && typeof document === 'undefined') self.onmessage = ({ data }) => {
  if (data?.id !== 'moon' && data?.id !== 'mars') return;
  try {
    const result = bakeShowcaseSurface(data.id, data.radius);
    self.postMessage(result, [result.topo.data.buffer, result.detail.data.buffer]);
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error?.stack || error) });
  }
};
