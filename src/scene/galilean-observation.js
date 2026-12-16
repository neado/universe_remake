// Trace the existing model inputs; these classifications are not an image,
// spectral band, or geologic map. The near-orbit sunlight branch is unchanged.
import { iceObservationGLSL } from './ice-observation.js';

export const galileanGuideNotes = Object.freeze({
  ganymede: ['木卫三', '寻找亮色条带和较暗的撞击区', '比较沟脊与圆形坑缘的坡向', '亮条带在不受照明时仍可辨认',
    '青：亮色沟纹地形；橙：暗区里的撞击痕迹'],
  callisto: ['木卫四', '从瓦尔哈拉亮区向外寻找断续环脊', '对比环脊和散布撞击坑的坡向', '明亮的撞击痕迹散落在暗色表面',
    '青：瓦尔哈拉中心和环脊；橙：散布的撞击痕迹'],
});

export const galileanGuideChannel = ['地貌', '着色追踪模型地貌，不是实测地质图', '#aaddc7'];

const guideGLSL = /* glsl */ `
  ${iceObservationGLSL}
  vec2 atlasGalileanTraces = vec2(0.0);
  vec3 galileanObservation(vec3 daylight, vec3 albedo, vec3 N, vec3 relief, float gaze) {
    if (uIceMode < 4) return iceObservation(daylight, albedo, N, relief, gaze);
    float limb = .22 + .78*smoothstep(0.,.45,gaze);
    float base = .055 + .19*sqrt(max(0.,dot(albedo,vec3(.2126,.7152,.0722))));
    vec2 traces = clamp(atlasGalileanTraces,0.,1.);
    vec3 cyan = vec3(.072,.67,.74), amber = vec3(.82,.34,.066);
    vec3 marked = mix(vec3(base),amber,.77*traces.y);
    marked = mix(marked,cyan,.78*traces.x);
    return marked*limb;
  }
`;
const modelTraces = {
  ganymede: /* glsl */ `
    if (uIceMode == 4) {
      float grooved = smoothstep(.33,.86,bright)*(.27+.73*grooves);
      float impactTrace = (1.-.78*bright)*smoothstep(.003,.052,abs(craters));
      atlasGalileanTraces = vec2(grooved,impactTrace);
    }
  `,
  callisto: /* glsl */ `
    if (uIceMode == 4) {
      float ringTrace = .54*plain + 2.35*max(0.,scarp);
      float impactTrace = (1.-.89*plain)*smoothstep(.024,.37,scars.x+.29*scars.y);
      atlasGalileanTraces = vec2(ringTrace,impactTrace);
    }
  `,
};

export function enableGalileanGuide(id, globe) {
  if (!Object.hasOwn(modelTraces,id)) return globe;
  const material = globe.material;
  let source = material.fragmentShader;
  // Explicit GLSL extension points next to the original model inputs. No
  // second evaluation of the noise fields or second globe/render pass.
  for (const [name,block] of [
    ['shader', guideGLSL], [id, modelTraces[id]],
    ['finish', 'if (uIceMode != 0) color = galileanObservation(color, albedo, baseN, n, dot(baseN,vEye));'],
  ]) {
    const marker = '// @atlas-galilean-' + name;
    if (!source?.includes(marker)) throw new Error('Missing Galilean shader hook: ' + name);
    source = source.replace(marker, block);
  }
  material.fragmentShader = source;
  material.uniforms.uIceMode = { value: 0 };
  globe.userData.galileanGuide = id;
  return globe;
}
