// M31: optical illustration, not an infrared composite. Hubble PHAT/PHAST
// informs the stellar populations and extinction. The locations of the
// lanes use HELGA VI's deprojected cloud fits. See docs/M31_TELESCOPE.md.
import * as THREE from 'three';

export function createM31TelescopeMaterial(vertexShader) {
  return new THREE.ShaderMaterial({
    name: 'M31 · inclined stellar disk',
    transparent: true,
    uniforms: { uFeatureContrast: { value: false } },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform bool uFeatureContrast;
      varying vec2 vUv;
      uniform mat4 projectionMatrix;

      float hash(vec2 p) {
        vec3 h = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
        h += dot(h, h.yzx + 33.33);
        return fract((h.x + h.y) * h.z);
      }
      float field(vec2 p) {
        vec2 i = floor(p), f = smoothstep(vec2(0.0), vec2(1.0), fract(p));
        return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
                   mix(hash(i + vec2(0,1)), hash(i + 1.0), f.x), f.y);
      }
      float bell(float d) { return exp(-d * d); }

      // Projected knots, not a positional catalogue of individual stars.
      // Filter over the pixel footprint and fade the unresolved population.
      float clusters(vec2 p, float footprint) {
        vec2 cell = floor(p);
        float energy = hash(cell + 2.34);
        vec2 center = 0.22 + 0.56 * vec2(hash(cell - 3.4), hash(cell + 5.27));
        vec2 delta = fract(p) - center;
        float width = 0.056 + 0.058 * energy;
        float area = width * width + 0.18 * footprint * footprint;
        return pow(energy, 5.0) * exp(-dot(delta, delta) / area) * width * width
             / area * (1.0 - smoothstep(0.44, 1.04, footprint));
      }

      void main() {
        // Illustrative framing at 25 kpc per local radius, preserving the
        // previous major-axis orientation. Only the thin disk is deprojected.
        // Only the rendering inside this plane is reframed for portrait.
        // Do not move the real camera or disturb neighbouring sky objects.
        float framing = clamp(0.66 * projectionMatrix[0][0] / projectionMatrix[1][1], 1.0, 1.80);
        vec2 p = 25.0 * framing * mat2(0.84, 0.54, -0.54, 0.84) * vUv;
        vec2 q = vec2(p.x, p.y / 0.22495105); // cos(77 degrees)
        float pixel = max(length(dFdx(p)), length(dFdy(p)));
        float diskPixel = max(length(dFdx(q)), length(dFdy(q)));
        float r = length(p);
        if (r >= 24.9) discard;
        float rad = length(q);
        float outer = 1.0 - smoothstep(15.5, 24.5, rad);

        // Two overlapping, offset ring fits and a more diffuse logarithmic
        // arm pattern. These indicate dust/cloud locations, not glowing hoops.
        float cloud = (field(q * 0.62 + 5.1) - 0.5)
                    * (1.0 - smoothstep(0.48, 1.5, diskPixel * 0.62));
        float streak = (field(vec2(q.x * 1.40, q.y * 0.85) + cloud) - 0.5)
                     * (1.0 - smoothstep(0.40, 1.15, diskPixel * 0.85));
        float detail = 1.0 - smoothstep(0.28, 1.10, pixel * 3.9);
        float grain = (field(p * 3.9 + 0.65 * cloud) - 0.5) * detail;
        float shift = cloud * 0.95 + streak * 0.54 + grain * 0.30;
        float d10 = length(q + vec2(1.5, 0.3)) - 10.52 + shift;
        float d15 = length(q + vec2(0.3)) - 15.50 + shift * 1.2;
        // The main ring breaks near the southwestern NGC 206 association.
        float gap = smoothstep(1.0, 5.0, q.x - q.y)
                  * (1.0 - smoothstep(0.40, 3.2, abs(q.x + q.y) * 0.707));
        float ten = bell(d10 / 1.21) * (1.0 - 0.93 * gap);
        float fifteen = bell(d15 / 1.35);
        float phase = (1.90 - log(max(1.0, rad))) / 0.157;
        float across = dot(q, vec2(-sin(phase), cos(phase))) * 0.157 + 0.50 * shift;
        float arm = bell(across / 0.50) * smoothstep(2.0, 5.6, rad);
        float spiral = ten + 0.72 * fifteen + 0.48 * arm;
        float contrast = 0.68 + 0.52 * cloud + 0.52 * streak + 0.40 * grain;
        float brush = smoothstep(-0.46, 0.47, cloud + 0.46 * streak + 0.65 * grain);
        float front = smoothstep(-3.8, 2.8, q.y);
        float opticalDepth = (0.71 + 1.32 * front) * contrast * spiral * outer;
        vec3 throughDust = exp(-vec3(0.81, 1.03, 1.35) * opticalDepth);

        // A thick warm spheroid behind the nearer dust lanes and in front
        // of most of the far side. The nucleus stays compact at high zoom.
        float b = length(p * vec2(0.89, 1.19));
        vec3 bulge = vec3(1.00, 0.79, 0.53) * (0.48 * exp(-0.45 * b) + 0.025 * exp(-0.18 * b));
        bulge += vec3(1.00, 0.94, 0.83) * (1.25 * exp(-1.27 * b) + 1.74 * exp(-4.1 * b));
        bulge *= mix(vec3(1.0), throughDust, 0.10 + 0.87 * front);
        float warm = 0.44 * exp(-rad * 0.13) * (1.0 + grain * 0.43 + 0.18 * arm);
        vec3 disk = mix(vec3(1.0, 0.87, 0.72), vec3(0.48, 0.66, 0.94),
                        smoothstep(4.8, 18.5, rad)) * warm * throughDust;

        // Patchy blue populations adjacent to the dust, not the infrared
        // emission itself. The gap is bridged by one concentrated star cloud.
        float association = length((q - vec2(8.0, -8.0)) * vec2(0.92, 0.49));
        float nursery = 0.60 * bell((d10 - 1.02) / 1.06) * (1.0 - gap)
                      + 0.35 * bell((d15 - 0.89) / 1.31) + 0.33 * arm;
        float young = nursery * (0.20 + 0.96 * brush) + 1.62 * bell(association) * (0.76 + 0.61 * grain);
        float sparks = clusters(p * 3.6 + cloud * 0.19, pixel * 3.6);
        float fine = clusters(mat2(0.8, 0.6, -0.6, 0.8) * p * 5.9 + 4.1, pixel * 5.9);
        disk += vec3(0.88, 0.88, 1.0) * warm * (1.8 * fine + sparks) * throughDust;
        disk += vec3(0.39, 0.68, 1.14) * young * (0.133 + 2.3 * sparks + 1.1 * fine)
              * mix(vec3(1.0), throughDust, 0.37);
        vec3 light = bulge + disk * outer;
        if (uFeatureContrast) {
          // Highlight the same fitted cloud geometry; not far-IR radiometry.
          float ring = (ten + 0.72 * fifteen) * outer * mix(0.30, 1.15, brush);
          light = light * 0.17 + vec3(0.39, 0.82, 1.25) * ring * 0.64;
        }
        gl_FragColor = vec4(light, 1.0 - smoothstep(20.4, 24.9, r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
