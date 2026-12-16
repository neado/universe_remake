// 3C 273, optical illustration. See docs/3C273_TELESCOPE.md for band,
// aperture references and deliberately non-photometric display choices.
import * as THREE from 'three';

export function create3C273TelescopeMaterial() {
  return new THREE.ShaderMaterial({
    name: '3C 273 · optical jet',
    transparent: true,
    uniforms: { uFeatureContrast: { value: false } },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 sky;
      varying float scope;
      void main() {
        // The projected field is enlarged: the local radius represents 24 arcsec.
        sky = (uv * 2.0 - 1.0) * 24.0;
        // Apply the telescope's glare suppression continuously, independent of
        // pixel density. Normal focus (34 degrees) retains the wide-field glare.
        scope = smoothstep(3.4, 7.5, projectionMatrix[1][1]);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform bool uFeatureContrast;
      varying vec2 sky;
      varying float scope;

      // A smooth image-space footprint when a knot shrinks below one pixel.
      float spot(vec2 delta, vec2 size, float blur) {
        vec2 variance = size * size + blur;
        return exp(-dot(delta, delta / variance)) *
          size.x * size.y * inversesqrt(variance.x * variance.y);
      }
      // Jester et al. (2007), Tables 1 and A1: aperture limits [arcsec]
      // and F622W flux [microJy]. Positions within the apertures, widths,
      // skew and boosted display weights are illustrative, not an image fit.
      float knot(vec2 q, float blur, float start, float end, float flux, float tilt) {
        q.x -= 0.5 * (start + end);
        q.y -= tilt * q.x;
        vec2 size = vec2(0.315 * (end - start), 0.183);
        return sqrt(flux) * (spot(q, size, blur) + 0.15 * spot(q, 1.90 * size, blur));
      }
      vec3 opticalJet(vec2 q, float blur) {
        if (q.x < 9.5 || q.x > 22.5 || abs(q.y) > 2.6) return vec3(0.0);
        q.y -= 0.062 * sin(1.83 * q.x) + 0.08 * sin(0.94 * q.x + 0.67);
        float chain =
            knot(q, blur, 11.0, 12.9, 4.93,  0.04)   // A
          + knot(q, blur, 12.9, 13.8, 1.83, -0.58)   // B1
          + knot(q, blur, 13.8, 14.9, 3.86,  0.40)   // B2
          + knot(q, blur, 14.9, 15.6, 1.37,  0.16)   // B3
          + knot(q, blur, 15.6, 16.5, 2.93, -0.38)   // C1
          + knot(q, blur, 16.5, 17.6, 3.93, -0.49)   // C2
          + knot(q, blur, 17.6, 18.5, 3.56,  0.18)   // D1
          + knot(q, blur, 18.5, 20.0, 7.68,  0.57)   // D2/H3
          + knot(q, blur, 20.0, 21.1, 1.29, -0.30);  // H2
        float extent = smoothstep(10.3, 12.0, q.x) * (1.0 - smoothstep(19.8, 21.8, q.x));
        float spine = spot(vec2(0.0, q.y), vec2(2.0, 0.24), blur);
        float haze = exp(-2.4 * q.y * q.y);
        return (vec3(0.30, 0.61, 1.05) * (0.20 * spine + 0.042 * haze) * extent
               + vec3(0.49, 0.79, 1.0) * 0.53 * chain) * mix(0.46, 1.0, scope);
      }
      // HST/ACS and STIS: the host becomes easier to read as the nucleus
      // is suppressed. The plume is a single arc, not a full spiral galaxy.
      vec3 hostGalaxy(vec2 q, float blur) {
        float r = length(q);
        float outer = exp(-0.33 * length((q + vec2(1.18, 0.24)) * vec2(0.94, 1.16)));
        float inner = exp(-0.87 * length((q - vec2(0.21, 0.04)) * vec2(0.86, 1.05)));
        float arc = 0.76 - 0.49 * r + 0.065 * sin(2.12 * r);
        vec2 arm = vec2(dot(q, vec2(cos(arc), sin(arc))), dot(q, vec2(-sin(arc), cos(arc))));
        float fold = arm.y + 0.13 * sin(arm.x * 3.1) + 0.042 * sin(arm.x * 9.0);
        float plume = spot(vec2(arm.x - 3.65, fold), vec2(2.35, 0.71), blur)
                    * (0.8 + 0.19 * sin(4.0 * arm.x - fold) + 0.11 * sin(8.2 * arm.x + fold));
        float dust = spot(vec2(arm.x - 2.5, fold - 0.52), vec2(1.48, 0.30), blur);
        vec3 host = vec3(1.0, 0.83, 0.67) * (0.135 * outer + 0.29 * inner + 0.067 * plume);
        host *= 1.0 - vec3(0.24, 0.54, 0.75) * dust;
        float nearJet = spot(q - vec2(1.54, 0.02), vec2(0.73, 0.13), blur);
        float clumps = spot(q - vec2(0.68, 0.75), vec2(0.24, 0.19), blur)
                     + 0.39 * spot(q - vec2(-2.72, 1.23), vec2(0.35, 0.26), blur)
                     + 0.27 * spot(q - vec2(-3.12, 0.26), vec2(0.22, 0.29), blur)
                     + 0.29 * spot(q - vec2(1.98, 2.18), vec2(0.28, 0.24), blur);
        float blueArc = spot(vec2(q.x - 4.2 + 0.46 * q.y * q.y, q.y - 0.22), vec2(0.24, 0.79), blur);
        return host * mix(0.34, 1.0, scope)
             + vec3(0.18, 0.66, 1.0) * (0.52 * nearJet + 0.35 * clumps + 0.17 * blueArc) * scope;
      }
      void main() {
        float px = max(length(dFdx(sky)), length(dFdy(sky)));
        float blur = 0.20 * px * px;
        float r = length(sky);
        if (r >= 24.0) discard;
        // Rotate the sky for composition. No direction on the game's sky is an RA/Dec.
        vec2 axis = vec2(-0.66913, 0.74314);
        vec2 q = vec2(dot(sky, axis), dot(sky, vec2(-axis.y, axis.x)));
        vec3 light = opticalJet(q, blur) + hostGalaxy(q, blur);
        if (uFeatureContrast) light *= 0.35;

        // Point-spread wings are an optical effect, not physical gas filaments.
        float visibility = uFeatureContrast ? 0.0 : scope;
        float glare = mix(1.0, 0.138, visibility);
        float spikes = (spot(sky, vec2(0.080, 3.5), blur) + spot(sky.yx, vec2(0.080, 3.5), blur))
                     * exp(-r * 0.35);
        float nucleus = spot(sky, vec2(0.245), blur);
        light += vec3(0.97, 0.98, 1.03) * (nucleus * mix(6.0, 2.0, visibility)
               + glare * (1.68 * exp(-1.4 * r) + 0.47 * spikes));
        gl_FragColor = vec4(light, 1.0 - smoothstep(21.7, 23.8, r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
