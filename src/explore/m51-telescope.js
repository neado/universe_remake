import * as THREE from 'three';
import { GALAXY_CLOUDS_GLSL } from './galaxy-clouds.js';

// M51 in visible light. NGC 5195 is behind the outer arm, not a second
// component of the same disk. The projected arm geometry is an illustration.
export function createM51TelescopeMaterial(vertexShader) {
  return new THREE.ShaderMaterial({
    name: 'Whirlpool telescope',
    transparent: true,
    uniforms: { uFeatureContrast: { value: false } },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform bool uFeatureContrast;
      varying vec2 vUv;
      ${GALAXY_CLOUDS_GLSL}

      void main() {
        vec2 p = vUv;
        float pixel = max(length(dFdx(p)), length(dFdy(p)));
        if (dot(p,p) > 1.0) discard;
        vec2 q = mat2(0.65,-0.76,0.76,0.65) * (p + vec2(0.083,0.08));
        q.y *= 1.084;
        float r = length(q);
        float detail = 1.0 - smoothstep(0.005,0.016,pixel);
        float eddies = cloud(q*7.0 + 3.1);
        float gas = cloud(q*18.0 - 1.5*eddies);
        float swirls = cloud(q*44.0 + gas*1.3) * detail;
        float dust = cloud(q*109.0 + 2.6*swirls) * (1.0-smoothstep(0.003,0.008,pixel));
        float clumps = max(0.07, 0.53 + 0.36*eddies + 0.64*gas + 0.56*swirls + 0.42*dust);

        // Fold the pitch into two curved arms. Positive offset points
        // outwards on both arms, so the dust and young clusters never swap.
        float theta = r > 0.0001 ? atan(q.y,q.x) : 0.0;
        float phase = 3.15 * log((r + 0.085)/0.697) - theta;
        phase += 0.51*eddies + 0.13*gas + 0.066*swirls - 0.18*q.y;
        float offset = mod(phase + 1.57079633,3.14159265) - 1.57079633;
        float width = mix(0.60,0.255,smoothstep(0.03,0.56,r));
        float band = offset / width;
        float reach = 0.163*smoothstep(0.07,0.535,q.x);
        float arms = smoothstep(0.032,0.126,r) * (1.0-smoothstep(0.40+reach,0.575+reach,r));
        float stream = arms * lobe(band * 0.91);
        float rim = arms * lobe((band-0.40)*1.74);
        float shadow = arms * (0.76*lobe((band+0.68+gas*0.42)*3.35)
                             + 0.42*lobe((band+0.18+swirls*0.6)*5.35));
        shadow *= smoothstep(0.04,0.59,clumps);

        // Warm, asymmetric companion. A dusty arm in front of the yellow
        // stellar envelope reveals which galaxy is nearer along the sightline.
        vec2 n = q - vec2(0.677,0.033);
        float companionR = length(vec2(n.x + 0.44*n.y, n.y*0.89));
        float halo = exp(-13.5*companionR) * (0.80 + 0.43*gas + 0.23*swirls);
        float bulge = 1.86*exp(-45.0*r) + 0.50*exp(-14.0*r);
        float disk = exp(-4.0*r) * (1.0-smoothstep(0.34,0.63,r));
        vec3 col = vec3(1.06,0.78,0.49) * (halo*0.76 + 2.12*exp(-68.0*length(n)));
        col += vec3(1.08,0.78,0.52) * bulge;
        col += vec3(0.52,0.51,0.59) * disk * (0.28 + clumps*0.37);
        col += vec3(0.36,0.53,0.79) * stream * clumps * exp(-1.75*r);
        col *= vec3(1.0) - vec3(0.87,0.95,1.0)*shadow;

        // The middle of each arm carries knots of ionized hydrogen;
        // the outer edge is outlined by cool-coloured stellar associations.
        float hii = knots(18.0*q + 3.8, 19.0*pixel) * stream * clumps;
        float blue = knots(36.0*q - 5.1,38.0*pixel);
        float points = knots(70.0*p + gas*0.60,70.0*pixel);
        col += vec3(2.27,0.064,0.42) * (hii*3.20 + stream*smoothstep(0.76,1.13,clumps)*0.21);
        col += vec3(0.33,0.61,1.10) * rim * clumps * (0.31 + 2.91*blue);
        col += vec3(0.85,0.91,1.25) * points * (1.73*stream + 0.56*disk + 0.55*halo);
        if (uFeatureContrast) {
          // Contrast view of authored emission knots, not a measured spectral band.
          col = col * 0.13 + vec3(1.42, 0.23, 0.47) * (4.5*hii + stream*0.14);
        }
        float fade = 1.0 - smoothstep(0.79,0.98,length(p));
        gl_FragColor = vec4(col*fade,fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
