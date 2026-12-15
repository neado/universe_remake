import * as THREE from 'three';

export function createRefractiveStarCore() {
  // Each octahedral face carries a crystal point. The six shared axis vertices
  // form shorter points, so the outline stays stellated when viewed from the side.
  const positions = [];
  const axisRadius = 0.74;
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const z of [-1, 1]) {
        const a = new THREE.Vector3(axisRadius * x, 0, 0);
        let b = new THREE.Vector3(0, axisRadius * y, 0);
        let c = new THREE.Vector3(0, 0, axisRadius * z);
        if (x * y * z < 0) [b, c] = [c, b];
        const normal = new THREE.Vector3(x, y, z).normalize();
        const tip = normal.clone().multiplyScalar(0.87);
        const shoulder = normal.clone().multiplyScalar(0.44);
        const outer = [a, b, c];
        const inset = outer.map((point) => point.clone().lerp(shoulder, 0.52));
        for (let i = 0; i < 3; i += 1) {
          const next = (i + 1) % 3;
          positions.push(
            ...outer[i].toArray(), ...outer[next].toArray(), ...inset[next].toArray(),
            ...outer[i].toArray(), ...inset[next].toArray(), ...inset[i].toArray(),
            ...inset[i].toArray(), ...inset[next].toArray(), ...tip.toArray(),
          );
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vCrystalPosition;
      varying vec3 vCrystalNormal;
      varying vec3 vEyeDirection;
      void main() {
        vec4 eyePosition = modelViewMatrix * vec4(position, 1.0);
        vec3 towardEye = -eyePosition.xyz;
        vCrystalPosition = position;
        vCrystalNormal = normal;
        vEyeDirection = vec3(
          dot(towardEye, normalize(modelViewMatrix[0].xyz)),
          dot(towardEye, normalize(modelViewMatrix[1].xyz)),
          dot(towardEye, normalize(modelViewMatrix[2].xyz))
        );
        gl_Position = projectionMatrix * eyePosition;
      }
    `,
    fragmentShader: `
      varying vec3 vCrystalPosition;
      varying vec3 vCrystalNormal;
      varying vec3 vEyeDirection;

      float internalGlint(vec3 origin, vec3 ray, vec3 target, float spread, float radius) {
        vec3 delta = target - origin;
        float reach = dot(delta, ray);
        vec3 offset = delta - ray * reach;
        float range = smoothstep(0.0, 0.06, reach) * (1.0 - smoothstep(0.65, 1.12, reach));
        return range * exp(-dot(offset, offset) / (radius * radius)) * spread;
      }

      void main() {
        vec3 p = vCrystalPosition;
        vec3 n = normalize(vCrystalNormal);
        vec3 eye = normalize(vEyeDirection);
        vec3 bent = refract(-eye, n, 1.0 / 1.56);
        // Blend towards the incident direction so the central light stays coherent across face boundaries.
        vec3 opticalRay = normalize(mix(-eye, bent, 0.23));

        float heart = internalGlint(p, opticalRay, vec3(0.0), 1.0, 0.035);
        float halo = internalGlint(p, opticalRay, vec3(0.0), 1.0, 0.10);
        float returnLight = internalGlint(p, bent, vec3(-0.25, 0.02, 0.22), 0.78, 0.098)
                         + internalGlint(p, bent, vec3(0.24, -0.06, -0.20), 0.70, 0.091)
                         + internalGlint(p, bent, vec3(0.02, -0.18, 0.34), 0.59, 0.077);
        float coolDepth = internalGlint(p, bent, vec3(-0.20, -0.16, -0.28), 0.68, 0.16);
        float rim = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 3.2);
        vec3 reflected = reflect(-eye, n);
        float key = pow(max(dot(reflected, normalize(vec3(-0.52, 0.68, 0.53))), 0.0), 15.0);
        float fill = pow(max(dot(reflected, normalize(vec3(0.47, -0.45, -0.76))), 0.0), 9.0);
        // Refracted paths cross behind the surface, with gaps between the bright arcs.
        vec3 depthSample = p + opticalRay * 0.19;
        float radius = length(depthSample.xz);
        float azimuth = atan(depthSample.z + 0.45 * depthSample.y, depthSample.x);
        float crossing = abs(radius - (0.40 + 0.15 * cos(azimuth * 4.0 + depthSample.y * 4.2)));
        float arcWidth = max(0.012, fwidth(crossing));
        float arcs = (1.0 - smoothstep(0.008, 0.008 + arcWidth, crossing));
        arcs *= (0.22 + 0.78 * key) * smoothstep(0.12, 0.31, radius)
              * (1.0 - smoothstep(0.53, 0.66, radius));
        float sideLight = smoothstep(0.37, 0.73, length(p))
                        * pow(1.0 - abs(dot(normalize(p), eye)), 1.6);
        vec3 light = vec3(0.060, 0.087, 0.131) + vec3(0.34, 0.43, 0.57) * sideLight;
        light += vec3(0.78, 0.78, 0.83) * (rim * 0.48 + key * 0.16);
        light += vec3(0.75, 0.65, 0.56) * arcs * 0.46;
        light += vec3(0.33, 0.46, 0.64) * (rim * 0.40 + fill * 0.32 + coolDepth * 0.39);
        light += vec3(1.0, 0.79, 0.59) * (key * 0.64 + returnLight * 0.74 + halo * 0.35);
        light += vec3(1.0, 0.86, 0.70) * heart * 2.7;
        float opacity = clamp(0.21 + rim * 0.50 + key * 0.35 + returnLight * 0.52 + arcs * 0.43 + sideLight * 0.32
                              + coolDepth * 0.30 + halo * 0.43 + heart, 0.0, 0.98);
        gl_FragColor = vec4(light, opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const core = new THREE.Mesh(geometry, material);
  core.name = 'RefractiveStarCore';
  core.renderOrder = 2;
  return core;
}
