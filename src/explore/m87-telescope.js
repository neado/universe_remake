// M87: the optical view of the host galaxy, not the EHT image of the black hole.
// Jet extent, knots, cluster positions and colours are illustrative. See docs/M87_TELESCOPE.md.
import * as THREE from 'three';

export function createM87TelescopeMaterial(vertexShader) {
  return new THREE.ShaderMaterial({
    name: 'M87 telescope',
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

      // Apparent points are globular clusters. Integrate small spots over
      // the pixel footprint to keep them from blinking as the lens pulls back.
      float clusters(vec2 p, float pixel, float frequency, float radius) {
        vec2 grid = frequency * p;
        vec2 cell = floor(grid);
        vec2 centre = .22 + .56 * vec2(seed(cell + 4.2), seed(cell - 9.7));
        vec2 delta = fract(grid) - centre;
        float light = seed(cell + 12.);
        float width = radius * (.48 + .52 * light);
        float footprint = pixel * frequency;
        float area = width * width + .15 * footprint * footprint;
        float signal = exp(-dot(delta, delta) / area) * width * width / area;
        return signal * pow(light, 5.) * (1. - smoothstep(.32, .80, footprint));
      }

      float knot(float x, float position, float width) {
        float u = (x - position) / width;
        return exp(-u * u);
      }

      // A narrow filament with uneven bright knots on one side of the nucleus.
      vec3 opticalJet(vec2 p, float pixel) {
        vec2 axis = normalize(vec2(.94, .34));
        float x = dot(p, axis);
        float y = dot(p, vec2(-axis.y, axis.x));
        float taper = smoothstep(.008, .054, x) * (1. - smoothstep(.41, .54, x));
        float width = .004 + .021 * max(x, 0.);
        float bend = .28 * sin(74. * x) + .29 * sin(28. * x);
        float area = width * width + .15 * pixel * pixel;
        float offset = y - width * bend;
        float spine = exp(-offset * offset / area) * width * inversesqrt(area);
        float haze = exp(-.13 * y * y / area);
        float knots = .72 * knot(x, .087, .014) + .44 * knot(x, .182, .019)
                    + .51 * knot(x, .246, .011) + 1.35 * knot(x, .343, .022)
                    + .85 * knot(x, .393, .017) + .63 * knot(x, .457, .028);
        vec3 beam = vec3(.045, .34, 1.16) * (spine + .21 * haze);
        vec3 knotsLight = vec3(.26, .72, 1.32) * knots * (spine + .14 * haze);
        return taper * (beam + knotsLight);
      }

      // X-ray illustration of the SAME inner jet field, not of the whole
      // jet. The Chandra comparison gives inner knots more weight relative
      // to visible light, not new astrometry or absolute flux values.
      vec3 xrayJet(vec2 p, float pixel) {
        vec2 axis = normalize(vec2(.94, .34));
        float x = dot(p, axis);
        float y = dot(p, vec2(-axis.y, axis.x));
        float taper = smoothstep(.012,.058,x) * (1. - smoothstep(.425,.545,x));
        float width = .009 + .022 * max(x,0.);
        float bend = .28 * sin(74. * x) + .29 * sin(28. * x);
        float dy = y - (.004 + .021 * max(x,0.)) * bend;
        float area = width*width + .22*pixel*pixel;
        float line = exp(-dy*dy/area) * width * inversesqrt(area);
        float haze = exp(-.14*dy*dy/area);
        float peaks = 2.60 * knot(x,.087,.016) + 1.12 * knot(x,.182,.021)
                    + .70 * knot(x,.246,.016) + .48 * knot(x,.343,.024)
                    + .25 * knot(x,.393,.022) + .19 * knot(x,.457,.031);
        return taper * (vec3(.64,.16,.97) * (line * .23 + haze * .15)
             + vec3(1.16,.50,.84) * peaks * (line + .15 * haze));
      }

      void main() {
        vec2 p = vUv;
        float pixel = max(length(dFdx(p)), length(dFdy(p)));
        float r = length(p);
        if (r >= 1.) discard;

        // Nearly circular, smooth old stellar population. No quasar diffraction spikes.
        float radius = length(p * vec2(1., 1.055));
        float host = .60 * exp(-5. * radius) + .26 * exp(-12. * radius) + .05 * exp(-1.8 * radius);
        vec3 light = vec3(1., .73, .43) * host;
        light += vec3(1., .93, .82) * (1.65 * exp(-71. * r) + .36 * exp(-23. * r));
        float points = clusters(p, pixel, 20., .086) + .56 * clusters(p, pixel, 49., .122);
        light += vec3(1., .91, .72) * points * 1.68 * exp(-1.24 * r);
        light += opticalJet(p, pixel);

        if (uObservationCompare) {
          // Residual diffuse signal is only a visual reference. No globular
          // clusters or visible-light host profile is implied in this band.
          light = vec3(.23,.11,.36) * (.065 * exp(-7.6 * r));
          light += vec3(1.24,.73,.92) * (.78 * exp(-71. * r) + .21 * exp(-39. * r));
          light += xrayJet(p,pixel);
        }

        gl_FragColor = vec4(light, 1. - smoothstep(.58, .99, r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
