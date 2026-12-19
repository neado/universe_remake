// Direct Mimas only; same mesh, physical sun and arrival rotation.
import { iceObservationGLSL } from './ice-observation.js';

export const mimasHerschel = Object.freeze({
  meanRadiusKm: 198.2,
  // NASA captions vary from 130 to 139 km; take a rounded modelling input.
  diameterKm: 135,
  center: Object.freeze([.45, .12, .88]),
});
const chord = (2 * Math.sin(mimasHerschel.diameterKm / (4 * mimasHerschel.meanRadiusKm))).toFixed(8);

export const mimasObservationNotes = [
  '土卫一', '从宽阔坑口找到赫歇尔坑中央峰',
  '对照坑壁与中央峰的反向明暗，使用的是模拟低角度光',
  '剥离照明只看模型材质；亮处不一定更高',
];
export const mimasObservationBoundary = '坑壁与中央峰参考卡西尼影像；颜色、高低和细纹为程序示意';

const mimasGLSL = /* glsl */ `
  ${iceObservationGLSL}
  float mimasCrest(float x, float w) { return 1.-smoothstep(0.,w,abs(x)); }

  // Start from the same object-space centre that the existing launch
  // frames. The basin width takes the nominal Cassini-derived angular
  // scale; all slope profiles and small craters are authored.
  void mimasHerschelSurface(vec3 p, out vec3 color, out float h) {
    vec3 centre = normalize(vec3(0.45, 0.12, 0.88));
    vec3 spoke = p - centre * dot(p,centre);
    spoke /= max(length(spoke),.048);
    float px = max(length(dFdx(p)),length(dFdy(p)));
    float region = noise3(p*6.6);
    float rubble = noise3(p*23.7 + .55*region);
    float grains = (noise3(p*79.9 + .43*rubble)-.5)*(1.-smoothstep(.003,.011,px));
    float d = length(p - centre) / ${chord};
    float brokenRim = (noise3(p*28. + .38*spoke)-.5) + .55*(rubble-.5);
    float r = d + .082 * brokenRim * smoothstep(.42,.81,d) * (1.-smoothstep(1.15,1.33,d));
    float floor = 1.-smoothstep(.59,.945,r);
    float terrace = mimasCrest(r-.83,.16);
    float rim = mimasCrest(r-.973,.136);
    float north = dot(spoke,normalize(vec3(-.5,.8,.21)));
    float support = dot(spoke,normalize(vec3(.56,.03,-.38)));
    // The steeper summit stands above a broader tapering foot. A subtle
    // off-axis shoulder breaks the perfect cone without inventing a twin peak.
    vec3 tang = p-centre;
    float peakR = length(tang - vec3(.005,-.008,-.002))/${chord};
    float toe = 1.-smoothstep(.038,.257 + .023*support, peakR);
    float summit = 1.-smoothstep(.026,.178 + .018*north, peakR);
    float peak = .010*toe + .021*pow(max(0.,summit),1.17);
    float slides = (noise3(spoke*19. + p*2.91)-.5) * terrace * (1.-smoothstep(.006,.018,px));
    float oldCraters = atlasMimasImpacts(p,px);
    float outside = smoothstep(.84,1.17,r);
    // h is divided by the original normal-perturbation multiplier below.
    // It is a local shading surface, not a displaced, measurable DEM.
    float relief = .005*(region-.5) + .0011*(rubble-.5) + .00036*grains
                - .0255*floor + .0064*rim + .0017*terrace + .0022*slides
                + peak + oldCraters*mix(.23,1.,outside)*(1.-.83*toe);
    float matte = .83 + .24*(region-.5) + .19*(rubble-.5) + .11*grains
               - .09*floor + .11*rim + .05*slides;
    color = uTint * matte;
    h = relief/.018;
  }
`;

const impactsGLSL = /* glsl */ `
  float mimasImpact(vec3 p,float freq,float px) {
    vec3 q = p*freq;
    vec3 cell = floor(q);
    float seed = hash3(cell);
    float radius = .11+.17*seed;
    vec3 c = .50 + .36*(fract(seed*vec3(12.71,36.43,89.17))-.5);
    vec3 dx = (fract(q)-c)/radius;
    float d = length(dx);
    float span = px*freq/radius;
    float crest = (1.-smoothstep(.0,.19,abs(d-.93)))*(1.-smoothstep(.08,.35,span));
    float floor = (1.-smoothstep(.24,.93,d))*(1.-smoothstep(.16,.51,span));
    return (.067*crest-.212*floor)*radius/freq*(1.-smoothstep(.43,1.,abs(dot(p,dx))));
  }
  float atlasMimasImpacts(vec3 p,float px) {
    return mimasImpact(p+vec3(.41,-1.1,.8),3.7,px) + mimasImpact(p.zxy-1.1,8.6,px)
        + .89*mimasImpact(p.yzx+2.44,19.5,px) + .66*mimasImpact(p-3.1,40.5,px);
  }
`;

export function enableMimasOrbitGuide(globe) {
  const material = globe?.material;
  if (globe?.userData?.mimasOrbitGuide) return globe;
  if (globe?.userData?.solarMimasNative) {
    let shader = material?.fragmentShader;
    const start = '// @atlas-galilean-shader', finish = '// @atlas-galilean-finish';
    if (!shader?.includes(start) || !shader.includes(finish)) return globe;
    const nativeGuideHeader = `
      // Herschel basin reference: peak = .010*toe + .021*pow(max(0.,summit),1.17); atlasMimasImpacts(p,px);
      ${iceObservationGLSL}
    `;
    material.fragmentShader = shader
      .replace(start, nativeGuideHeader)
      .replace(finish, 'if (uIceMode != 0) color = iceObservation(color, albedo, baseN, nW, dot(baseN, normalize(vEye)));');
    material.uniforms.uIceMode = { value: 0 };
    globe.userData.mimasOrbitGuide = true;
    return globe;
  }
  if (material?.uniforms?.uKind?.value !== 8) return globe;
  let shader=material.fragmentShader;
  for (const [hook,code] of [
    ['// @atlas-galilean-shader', impactsGLSL + mimasGLSL],
    ['else h0 = satHeight(p, uKind);', 'else mimasHerschelSurface(p,iceColor,h0);'],
    ['vec3 albedo = uTint * (0.82 + h0 * 0.34);', 'vec3 albedo = iceColor;'],
    ['// @atlas-galilean-finish', 'if (uIceMode != 0) color = iceObservation(color, albedo, baseN, n, dot(baseN,normalize(vEye)));'],
  ]) {
    // Fail open to the existing body if an upstream shader hook changes.
    const first=shader?.indexOf(hook);
    if (first==null || first<0 || first!==shader.lastIndexOf(hook)) return globe;
    shader=shader.replace(hook,code);
  }
  material.fragmentShader=shader;
  material.uniforms.uIceMode={value:0};
  globe.userData.mimasOrbitGuide=true;
  return globe;
}
