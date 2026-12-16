import * as THREE from 'three';
import { GALAXY_CLOUDS_GLSL } from './galaxy-clouds.js';

// Cartwheel (ESO 350-40). Illustrative Webb NIRCam/MIRI colour mapping,
// not photometry or a measured map of individual stars. See docs/CARTWHEEL_TELESCOPE.md.
export function createCartwheelTelescopeMaterial(vertexShader) {
  return new THREE.ShaderMaterial({
    name: 'Cartwheel telescope',
    uniforms: { uDustOnly: { value: false } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform bool uDustOnly;
      varying vec2 vUv;
      ${GALAXY_CLOUDS_GLSL}

      void main() {
        vec2 p = vUv;
        float pixel = max(length(dFdx(p)), length(dFdy(p)));
        if (dot(p,p) > 1.0) discard;

        // Project a tilted, slightly displaced outer wave. The asymmetric
        // starburst on the lower right is a landmark in Webb's MIRI view.
        vec2 q = mat2(0.80,0.60,-0.60,0.80) * p * vec2(1.08,1.42);
        vec2 v = q - vec2(-0.027,0.078);
        float r = length(q);
        float grain = 1.0 - smoothstep(0.004,0.015,pixel);
        float fold = cloud(q*6.7 + 4.3);
        float tuft = cloud(q*18.0 + fold*1.7);
        float fine = cloud(q*53.0 + tuft) * grain;
        float haze = cloud(q*126.0 - fold) * (1.0-smoothstep(0.003,0.007,pixel));
        float rim = length(v) - 0.685 + 0.048*fold + 0.022*tuft + 0.012*fine;
        float prolific = smoothstep(-0.49,0.49,v.x - 0.34*v.y);
        float clouds = max(0.04,0.54 + fold*0.51 + tuft*0.68 + fine*0.50 + haze*0.36);
        float crest = lobe(rim/0.035);
        float outer = lobe((rim+0.023)/0.083);
        float bursts = outer * (0.18 + 0.82*prolific) * clouds;
        float young = smoothstep(0.48,0.97,clouds) * (0.20 + 0.80*prolific);

        // The spokes are curved, broken dust ridges, not a periodically
        // repeated wheel. Sample in direction space to avoid an azimuth seam.
        float bend = 1.1*r + 0.19*fold + 0.095*tuft + 0.035*fine;
        vec2 radial = q / max(r,0.064);
        vec2 curl = mat2(cos(bend),sin(bend),-sin(bend),cos(bend)) * radial;
        float lanes = cloud(5.8*curl + 2.2*q + 7.0) + tuft*0.17;
        float split = cloud(11.0*curl + 2.4*q + 0.23*fold) + fine*0.15;
        float web = smoothstep(0.12,0.22,r) * (1.0-smoothstep(-0.074,0.015,rim));
        float spokes = web * (0.42*lobe(lanes/0.16) + 0.29*lobe(split/0.13)*grain);
        float dust = spokes * clouds + bursts * (0.45 + 1.10*crest);
        float scallop = cloud(q*16.0 + 1.73);
        float inner = lobe((r-0.166+0.035*tuft+0.02*fine)/0.038);
        float core = exp(-r*41.0) + 0.34*lobe(r/0.13) * (0.94 + 0.65*scallop + 0.32*fine);

        // Near-infrared starlight and warm mid-infrared dust overlap but
        // peak in different places; noisy red dust does not tint the core.
        float groups = knots(q*22.0 + fold*0.7, pixel*27.0);
        float stars = knots(mat2(0.6,0.8,-0.8,0.6)*q*56.0 + 3.3, pixel*66.0);
        vec3 col = vec3(1.05,0.84,0.61) * (1.60*core + 0.071*lobe(r/0.24));
        col += vec3(1.0,0.20,0.09) * inner * (0.31 + 0.85*clouds + 0.42*scallop);
        col += vec3(1.0,0.043,0.022) * dust * 0.89;
        col += vec3(0.48,0.53,0.88) * (web*0.14*clouds + outer*0.035);
        col += vec3(0.22,0.58,1.25) * (crest*0.075 + outer * (0.019 + 0.69*young + 2.50*young*groups));
        col += vec3(0.62,0.82,1.28) * (1.93*stars + 1.57*groups) *
               (0.10*web + bursts*1.8 + 0.24*inner + 0.37*spokes);
        // The MIRI-inspired view reuses the same dust field, but suppresses
        // starlight. No re-randomization, injected texture or second pass.
        if (uDustOnly) {
          float warm = dust * (0.85 + 0.68*young) + 0.45*bursts*crest*young;
          col = vec3(0.36,0.47,0.84) * (0.74*spokes*clouds + 0.07*web*clouds);
          col += vec3(1.10,0.22,0.043) * warm;
          col += vec3(0.41,0.55,0.79) * (inner*(0.40 + clouds) + core*0.48);
        }
        float fade = 1.0 - smoothstep(0.82,0.98,length(p));
        gl_FragColor = vec4(col * fade,fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
