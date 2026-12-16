import * as THREE from 'three';
import { GALAXY_CLOUDS_GLSL } from './galaxy-clouds.js';

// Hubble and Webb show different populations. Keep them separate and use
// the same dust geometry for absorption and emission. This is an image-space
// illustration, not a composite or quantitative radiative transfer.
export function createM104TelescopeMaterial(vertexShader) {
  return new THREE.ShaderMaterial({
    name: 'Sombrero telescope',
    uniforms: { uM104Band: { value: 0 } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform int uM104Band;
      varying vec2 vUv;
      ${GALAXY_CLOUDS_GLSL}
      // 84° inclination. Use a projected-plane radius and put the nearer
      // half below the core. Thickness regularizes the two tangent points.
      const float opening = 0.10453;
      float projectedRing(vec2 q, float radius, float width, float pixel) {
        float rho = length(vec2(q.x, q.y / opening));
        float radialY = abs(q.y) / (opening * opening * max(.06,rho));
        float radialX = abs(q.x) / max(.06,rho);
        float thick = .009 * radialY;
        float spread = sqrt(width * width + thick * thick +
                            pixel * pixel * .40 * (radialX*radialX + radialY*radialY));
        return lobe((rho-radius)/spread) * min(1.0, 1.52*width/spread);
      }

      void main() {
        vec2 p = vUv;
        float pixel = max(length(dFdx(p)), length(dFdy(p)));
        if (dot(p,p) > 1.0) discard;
        vec2 q = mat2(.993956,-.109778,.109778,.993956) * p;
        vec2 plane = vec2(q.x,q.y/opening);
        float large = cloud(plane*7.3+4.6);
        float knotsMid = cloud(plane*18.0-1.6*large);
        float detail = 1.0-smoothstep(.004,.015,pixel);
        float broken = cloud(plane*11.2 + vec2(-1.01,.74));
        float threads = cloud(plane*47.0+.84*knotsMid)*detail;
        float flecks = cloud(plane*104.0+1.31*threads) * (1.0-smoothstep(.003,.010,pixel));

        // Broken inner/outer rims and thin strands. The same positions
        // imprint a dark band in optical light and glow in the IR example.
        vec2 w = q;
        w.y += .0068*large + .0028*threads;
        float broad = projectedRing(w, .710 + .032*large, .062, pixel);
        float inner = projectedRing(w, .661 + .040*knotsMid, .021, pixel);
        float outer = projectedRing(w, .747 + .019*large, .015, pixel);
        float dust = (.59*broad + .71*inner + .82*outer)
          * clamp(1.13 + .65*large + 1.20*knotsMid + .72*threads + .62*flecks,.28,2.0);

        float nearSide = smoothstep(-.015,.017,-q.y);
        float ell = length(vec2(q.x,1.36*q.y));
        float central = length(vec2(q.x,1.43*q.y));
        float roundCore = .67 * exp(-14.0*central) + .67 * exp(-5.7*ell) + .162 * exp(-2.55*ell);
        float nucleus = .68 * lobe(length(q) / sqrt(.0011 + pixel*pixel*.32));
        float diskEdge = 1.0 - smoothstep(.63,.81,abs(q.x));
        float stellarDisk = .125 * exp(-2.45*abs(q.x)) * lobe(q.y/.091) * diskEdge;
        float fineDisk = .275 * exp(-1.52*abs(q.x)) * lobe((q.y-.024)/(.021 + .013*ell)) * diskEdge;
        float diskLit = (stellarDisk + fineDisk) * (1.0 + .085*large + .14*knotsMid + .12*threads);

        vec3 col;
        if (uM104Band == 1) {
          // Representative false color only. MIRI's clumpy dust annulus is
          // bright on both sides, unlike the large optical stellar halo.
          float contrast = clamp(.78 + 1.24*broken + 1.52*knotsMid + .77*threads + .47*flecks, .10, 1.7);
          float cloudWidth = projectedRing(w, .705 + .049*broken, .080, pixel);
          float ridge = (.43*cloudWidth + .32*broad + .40*inner + .59*outer)
                      * contrast * (1.14 - .14*nearSide);
          float innerDisk = .24 * lobe(length(plane*vec2(1.15,1.01))/.515)
                                * (1.0 - smoothstep(.54,.68,length(plane)));
          float low = .034 * exp(-6.7*ell);
          vec3 ir = mix(vec3(.17,.41,.76),vec3(.48,.77,.93),
                        smoothstep(.14,1.36, ridge + .17*flecks));
          col = ir * ridge + vec3(.45,.64,.81)*innerDisk + vec3(.64,.73,.82)*low;
          col += vec3(.78,.91,1.0) * .045 * nucleus;
        } else {
          // Foreground dust covers most of the central starlight; the rear
          // arc lies behind that bulge and primarily covers the outer disk.
          float front = exp(-4.5*dust*nearSide);
          float back = exp(-1.06*dust*(1.0-nearSide));
          vec3 bulge = mix(vec3(.92,.849,.725), vec3(1.05,.99,.87), exp(-ell*5.6));
          col = bulge * (roundCore+nucleus) * mix(.085,1.0,front) * mix(back,1.0,.93*exp(-1.65*ell));
          col += vec3(.79,.838,.91) * diskLit * front * mix(back,1.0,.28);
          col += vec3(.57,.35,.24) * .044 * dust * nearSide * exp(-1.32*ell);
          // A few static outer points suggest halo clusters; not catalogued positions.
          float haloClusters = knots(39.0 * p + vec2(3.2,7.8), 39.0*pixel)
            * (1.0 - smoothstep(.62,.86,ell)) * smoothstep(.19,.41,ell);
          col += vec3(.72,.81,.91) * .120 * haloClusters * mix(.2,1.0,front);
        }
        float fade = 1.0-smoothstep(.79,.985,length(p));
        gl_FragColor = vec4(col*fade,fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
