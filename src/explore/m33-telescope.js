// Triangulum: a relatively open, star-forming disk, not M31's bright bulge.
// The projected tilt follows a 54° disk model. Rotation on the sky, colours
// and individual H II regions are illustrative (see docs/M33_TELESCOPE.md).
import * as THREE from 'three';

export function createM33TelescopeMaterial(vertexShader) {
  return new THREE.ShaderMaterial({
    name: 'Triangulum telescope',
    uniforms: { uObservationCompare: { value: false } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform bool uObservationCompare;
      varying vec2 vUv;

      float seed(vec2 cell) {
        vec3 p = fract(cell.xyx * vec3(.1031, .1030, .0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float field(vec2 p) {
        vec2 i = floor(p), t = smoothstep(vec2(0.), vec2(1.), fract(p));
        return mix(mix(seed(i), seed(i + vec2(1., 0.)), t.x),
                   mix(seed(i + vec2(0., 1.)), seed(i + 1.), t.x), t.y);
      }

      // Stable clusters, filtered over the pixel footprint as the lens pulls back.
      float knots(vec2 q, float pixel, float frequency, float radius) {
        vec2 cells = q * frequency;
        vec2 i = floor(cells);
        float brightness = seed(i + 17.);
        vec2 center = .25 + .50 * vec2(seed(i - 2.3), seed(i + 9.4));
        vec2 offset = fract(cells) - center;
        float size = radius * (.45 + .55 * brightness);
        float footprint = pixel * frequency;
        float area = size * size + .14 * footprint * footprint;
        float resolved = 1. - smoothstep(.36, .90, footprint);
        return resolved * pow(brightness, 4.) * exp(-dot(offset, offset) / area) * size * size / area;
      }

      // Voids carved by young stars leave emitting rims. These positions,
      // widths and contrast are illustrative, not projected H-alpha data.
      float nurseryShell(vec2 d, float radius, float pixel) {
        float rim = length(d) - radius;
        float width = .0068 + .36 * pixel;
        return exp(-rim*rim/(width*width)) * (.68 + .32*field(d * 63. + 2.7));
      }

      void main() {
        vec2 q = mat2(.57, -.82164, .82164, .57) * vUv;
        q.y /= cos(radians(54.));
        float pixel = max(length(dFdx(q)), length(dFdy(q)));
        float r = length(q);
        if (r >= 1.) discard;

        // Broken logarithmic arms, with shorter spurs and intermittent dust on their inner edges.
        float drift = field(5.3 * q + 5.7) - .5;
        float gas = .48 * field(13. * q) + .32 * field(32. * q - 4.) + .20 * field(77. * q);
        float angle = r > .0001 ? atan(q.y, q.x) : 0.;
        float turn = log(r + .13);
        float phase = 2. * angle + 5.55 * turn - 1.2 + 2.85 * drift + 1.9 * (gas - .5);
        float arms = pow(.5 + .5 * cos(phase), 3.);
        float spurs = pow(.5 + .5 * cos(3. * angle + 8.7 * turn - 4. * drift), 5.);
        float winding = smoothstep(.035, .18, r) * (.88 * arms + .35 * spurs);
        float dust = pow(.5 + .5 * cos(phase + .94), 6.) * smoothstep(.26, .65, gas);
        float clouds = smoothstep(.22, .80, gas);
        float envelope = (1. - smoothstep(.61, .985, r + .08 * drift)) * exp(-2.35 * r);

        vec3 disk = mix(vec3(.53, .45, .37), vec3(.24, .31, .43), smoothstep(.02, .48, r));
        disk *= .42 + .54 * clouds + .20 * drift;
        vec3 young = vec3(.33, .59, 1.04) * winding * (.15 + 1.12 * clouds);
        vec3 light = (disk + young) * (1. - .66 * dust * smoothstep(.05, .22, r));
        light += vec3(.95, .94, .88) * (.31 * exp(-13. * r) + .93 * exp(-92. * r));

        float clusters = knots(q, pixel, 44., .145);
        light += vec3(.84, 1.11, 1.53) * clusters * (.18 + 3.8 * winding);
        float emission = knots(q, pixel, 13., .18) * winding * (1. + 6. * clouds);
        // A larger, off-centre complex among the smaller star-forming regions.
        vec2 u = (q - vec2(.24, -.43)) * vec2(29., 38.);
        emission += exp(-dot(u, u)) * (.32 + 1.8 * clouds);
        light += vec3(1.94, .18, .58) * emission;

        if (uObservationCompare) {
          vec2 d = q - vec2(.24,-.43);
          float bubbles = nurseryShell(d * vec2(1.12,.92),.026,pixel)
                        + .62 * nurseryShell(d - vec2(.030,.011),.016,pixel)
                        + .38 * nurseryShell(d + vec2(.019,.025),.011,pixel);
          float nebula = exp(-dot(u,u)) * (.16 + .80 * clouds);
          float diffuse = winding * pow(clouds,2.2) * .045;
          float hii = diffuse + .42 * nebula + 1.36 * bubbles
                    + 1.7 * knots(q,pixel,13.,.18) * winding * (1. + 6. * clouds);
          // Near-monochrome H-alpha contrast, alongside an extremely dim
          // stellar reference. No velocity field or photometric scale.
          light = vec3(.18,.095,.12) * (.13*disk + .060*exp(-24. * r))
                + vec3(1.75,.20,.31) * hii;
        }

        gl_FragColor = vec4(light, envelope);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
