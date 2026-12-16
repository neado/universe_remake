import * as THREE from 'three';
import { QUINTET_LOCATORS } from './quintet-cena-observation.js';

// Keep the existing five-knot morphology and give the opt-in finder
// the same coordinates actually used in the material.
const centers = QUINTET_LOCATORS.map(({ symbol, x, y }) =>
  `const vec2 ${symbol} = vec2(${x.toFixed(3)}, ${y.toFixed(3)});`).join('\n');
const centerSelection = QUINTET_LOCATORS.map(({ mode, symbol }) =>
  `if (uQuintetLocate == ${mode}) focus = ${symbol};`).join('\n');
const SHOCK_MODE = QUINTET_LOCATORS.find(({ key }) => key === 'shock').mode;

export function createQuintetTelescopeMaterial(vertexShader) {
  return new THREE.ShaderMaterial({
    name: 'Stephan’s Quintet telescope',
    uniforms: { uQuintetLocate: { value: 0 } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform int uQuintetLocate;
      varying vec2 vUv;
      ${centers}
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<4;i++){v+=a*noise(p);p*=2.1;a*=0.5;} return v; }
      void main() {
        vec2 p = vUv;
        float r = length(p);
        if (r > 1.0) discard;
        vec3 col = vec3(0.0);
        float alpha = 0.0;
        // Stephan's Quintet: five projected nuclei, but only the central pair share a bright envelope.
        float pixel = max(length(dFdx(p)), length(dFdy(p)));
        float detail = 1.0 - smoothstep(0.004, 0.014, pixel);
        float folds = fbm(p * 12.0) - 0.47;
        float grain = (noise(mat2(0.8, 0.6, -0.6, 0.8) * p * 119.0 + 2.3 * folds) - 0.5) * detail;
        float clouds = clamp(0.58 + 1.3 * folds + 0.65 * grain, 0.0, 1.0);

        // Fainter, inclined foreground NGC 7320. Keep its mottled disk out of the shock.
        vec2 front = mat2(0.8, 0.6, -0.6, 0.8) * (p - foreground);
        float disk = length(front * vec2(1.0, 1.82));
        vec2 grid = front * 69.0 + 0.64 * sin(front.yx * 15.0);
        vec2 cell = floor(grid);
        vec2 offset = fract(grid) - 0.20 - 0.60 * vec2(hash(cell + 5.3), hash(cell - 2.8));
        float area = 0.012 + 0.15 * (pixel * 69.0) * (pixel * 69.0);
        float dots = exp(-dot(offset, offset) / area) * (0.012 / area) * detail * pow(hash(cell + 1.4), 2.0);
        col = vec3(0.57, 0.76, 1.0) * exp(-6.4 * disk) * (0.14 + 0.24 * clouds + 2.9 * dots);
        col += vec3(0.92, 0.84, 0.70) * 0.81 * exp(-49.0 * length(front));

        // NGC 7318 pair: limit the length of the arms to the shared envelope.
        vec2 pair = p - intruder7318b;
        float a = length(pair);
        float b = length(p - group7318a);
        float phase = a * 8.6 + 0.26 + 0.95 * folds;
        float arm = dot(pair, vec2(cos(phase), sin(phase))) / (0.015 + a * 0.20);
        float wisps = exp(-arm * arm - 5.2 * a) * clouds * (1.0 - smoothstep(0.20, 0.41, a));
        col += vec3(0.70, 0.82, 1.0) * (0.42 * exp(-11.0 * a) + 0.49 * exp(-10.0 * b) + 0.31 * wisps);
        col += vec3(1.0, 0.96, 0.91) * 1.88 * (exp(-48.0 * a) + exp(-48.0 * b));

        // NGC 7319's swept-back light and the warm, broken ridge above the pair.
        vec2 top = p - agn7319;
        float c = length(top);
        float tail = top.y + 0.48 * top.x + 1.25 * top.x * top.x + 0.07 * folds;
        float plume = exp(-290.0 * tail * tail - 4.5 * c) * (1.0 - 0.55 * smoothstep(0.0, 0.24, top.x));
        col += vec3(0.65, 0.80, 1.0) * (0.40 * exp(-9.5 * c) + 0.21 * plume * clouds);
        col += vec3(1.0, 0.94, 0.84) * 2.08 * exp(-47.0 * c);
        vec2 shock = p - shockAnchor;
        shock.y -= 0.46 * shock.x - 1.7 * shock.x * shock.x + 0.11 * folds;
        float ridge = exp(-26.0 * shock.x * shock.x - 280.0 * shock.y * shock.y);
        col += vec3(1.0, 0.255, 0.063) * clouds * (0.47 * ridge + 0.28 * plume + 0.25 * wisps);

        // The lower, nearly circular NGC 7317 is clear of the dust and shock.
        float d = length((p - group7317) * vec2(1.0, 1.09));
        col += vec3(0.98, 0.94, 0.89) * (1.68 * exp(-42.0 * d) + 0.41 * exp(-11.0 * d));
        alpha = 1.0 - smoothstep(0.69, 0.97, r);
        if (uQuintetLocate > 0) {
          vec2 focus = vec2(0.);
          ${centerSelection}
          vec2 fromFocus = p - focus;
          float ring = length(fromFocus);
          // A broken circle with a 1-2px feather at changing telescope zoom.
          float stroke = clamp(pixel * 1.30, .0036, .019);
          float arc = 1. - smoothstep(stroke*.5, stroke*1.8, abs(ring - .075));
          float gaps = smoothstep(.31, .52, min(abs(fromFocus.x), abs(fromFocus.y)) / max(ring, .001));
          vec3 ink = uQuintetLocate == ${SHOCK_MODE} ? vec3(1.05,.54,.21) : vec3(.22,.84,1.1);
          col += ink * arc * gaps * .94;
        }
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
