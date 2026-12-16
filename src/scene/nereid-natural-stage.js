import { Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { iceObservationGLSL } from './ice-observation.js';

// Nereid: a lighting study, not a resolved map. The light curve and thermal
// models allow a moderately elongated body; Voyager saw ~8 pixels across.
// None of these axes, hollows or ice exposures is a measured landmark.
// See docs/NEREID_NATURAL_ORBIT.md for the observations and their limits.
const axes = new Vector3(.99, .81, .93);
const hollows = [
  // Local direction, angular reach (expressed as 1 - cos angle), depth/R.
  [-.63, .50, .59, .150, .036], [.53, -.08, .84, .190, .044],
  [.10, .98, -.17, .115, .027], [-.90, -.40, .08, .095, .043],
  [.33, -.62, -.71, .170, .036], [-.42, .08, -.91, .220, .056],
].map(([x,y,z,limit,depth]) => ({ pole: new Vector3(x,y,z).normalize(), limit, depth }));

// Analytical normals keep the duplicate vertices at the seam and poles in
// agreement. Displacements only subtract from the original flight envelope.
function makeLimb(radius) {
  const g = new SphereGeometry(radius, 88, 60);
  const { position, normal } = g.attributes;
  const p = new Vector3(), slope = new Vector3(), n = new Vector3();
  for (let i = 0; i < position.count; ++i) {
    p.fromBufferAttribute(normal, i).normalize();
    let height = 1;
    slope.set(0,0,0);
    for (const { pole, limit, depth } of hollows) {
      const t = 1 - (1 - p.dot(pole)) / limit;
      if (t <= 0) continue;
      height -= depth * t * t;
      slope.addScaledVector(pole, -2 * depth * t / limit);
    }
    n.copy(p).multiplyScalar(height + p.dot(slope)).sub(slope).divide(axes).normalize();
    p.multiply(axes).multiplyScalar(radius * height);
    position.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  g.computeBoundingSphere();
  return g;
}

export function makeNaturalNereidGlobe(radius) {
  const globe = new Mesh(makeLimb(radius), new ShaderMaterial({
    uniforms: {
      uLight: { value: new Vector3(1,0,0) },
      uIceMode: { value: 0 },
      uAxes: { value: axes.clone() },
      uInvRadius: { value: 1 / radius },
    },
    extensions: { derivatives: true },
    vertexShader: /* glsl */ `
      uniform vec3 uAxes;
      uniform float uInvRadius;
      varying vec3 vBody, vOffset, vNormal, vEye;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vBody = position / uAxes * uInvRadius;
        vOffset = mat3(modelMatrix) * position * uInvRadius;
        vNormal = mat3(modelMatrix) * normal;
        vEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      ${iceObservationGLSL}
      varying vec3 vBody, vOffset, vNormal, vEye;
      float hash(vec3 p) {
        p = fract(p * vec3(.1031,.11369,.13787));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }
      float noiseAt(vec3 p) {
        vec3 i = floor(p), b = fract(p);
        b = b * b * (3. - 2. * b);
        const vec3 X = vec3(1.,0.,0.), Y = vec3(0.,1.,0.), Z = vec3(0.,0.,1.);
        return mix(
          mix(mix(hash(i), hash(i+X), b.x), mix(hash(i+Y), hash(i+X+Y), b.x), b.y),
          mix(mix(hash(i+Z), hash(i+X+Z), b.x), mix(hash(i+Y+Z), hash(i+X+Y+Z), b.x), b.y),
          b.z) - .5;
      }

      // The axes of each scale are different. Every depression fades before
      // its cell boundary and before it falls below the pixel footprint.
      // Return albedo contrast and the two screen derivatives of height.
      // Use the radial derivative rather than differencing pixel-sized pits.
      vec3 pits(vec3 p, float scale, float footprint, float roughness) {
        vec3 q = p * scale;
        float s = hash(floor(q));
        float r = .118 + .184 * fract(s * 37.5);
        vec3 center = .5 + .218 * (fract(s * vec3(19.,29.,73.)) - .5);
        vec3 delta = fract(q) - center;
        float dist = length(delta);
        vec3 radial = delta / max(.00001, dist);
        float d = dist / r * (1. + .11 * roughness);
        float px = footprint * scale / r;
        float visible = 1. - smoothstep(.16, .74, px);
        float width = .215 + min(.09, px * .29);
        float b = clamp((d - .25) / .67, 0., 1.);
        float a = clamp(abs(d - .89) / width, 0., 1.);
        float bowl = 1. - b*b*(3. - 2.*b);
        float rim = 1. - a*a*(3. - 2.*a);
        float wear = .33 + .67 * fract(83.7 * s);
        float slope = 6. * (.19 * b * (1. - b) / .67
                    - .056 * a * (1. - a) * sign(d - .89) / width);
        vec2 grad = vec2(dot(radial,dFdx(p)), dot(radial,dFdy(p))) * slope;
        return vec3((.30 + .2 * roughness) * rim - .32 * bowl, grad) * visible * wear;
      }
      vec2 gradient(float h) { return vec2(dFdx(h), dFdy(h)); }

      void main() {
        vec3 p = normalize(vBody), N = normalize(vNormal);
        vec3 L = normalize(uLight), V = normalize(vEye);
        float px = max(length(dFdx(p)), length(dFdy(p)));
        float plain = noiseAt(p * 3.25 + 2.8);
        float lumps = noiseAt(p * 9.7 + .76 * plain);
        float mids = noiseAt(p * 35. + .64 * lumps);
        float fine = noiseAt(p * 121. + .8 * mids);
        float micro = noiseAt(p * 385. + .7 * fine);
        vec3 fade = 1. - smoothstep(vec3(.009,.003,.0009),vec3(.032,.009,.003),vec3(px));
        float rubble = mids * fade.x, grit = fine * fade.y, dust = micro * fade.z;

        // A broken arcuate ice exposure over a low broad hollow. The
        // composition is supported by spectroscopy; its distribution is not.
        float rimDist = length(p - normalize(vec3(-.63,.50,.59)));
        float shoulder = 1. - smoothstep(.045,.24,abs(rimDist + .09 * lumps + .038 * rubble - .406));
        float ice = smoothstep(-.25, .29, .76 * plain + .47 * lumps + .25 * rubble
                               + .135 * grit + .09 * dust + .22 * shoulder);
        const mat3 turn = mat3(.80,.60,0., -.48,.64,.60, .36,-.48,.80);
        vec3 q = turn * p;
        vec3 scars = pits(p + .74, 3.8, px, rubble);
        scars += pits(q + 1.23, 7.6, px, grit);
        scars += pits(q.yzx + .95, 15.2, px, grit);
        scars += pits(p.zxy + 1.7, 29.5, px, dust);
        scars += pits(turn * q + .66, 57., px, dust);
        scars += pits(p - .27, 113., px, dust);
        vec2 dh = gradient(.015 * plain + .010 * lumps) + scars.yz
                + gradient(mids) * (.0038 * fade.x)
                + gradient(fine) * (.0011 * fade.y)
                + gradient(micro) * (.00028 * fade.z);
        vec3 sx = cross(dFdy(vOffset), N), sy = cross(N, dFdx(vOffset));
        float area = dot(dFdx(vOffset), sx);
        vec3 slope = (dh.x * sx + dh.y * sy) * sign(area) / max(1.e-10, abs(area));
        vec3 surface = normalize(N - slope * (1. - smoothstep(.022,.063,px)));

        // Dark neutral material mixed with frost, not an emission or a
        // near-IR colour map. Grazing light, not a painted outline, reveals rims.
        vec3 albedo = mix(vec3(.126,.117,.110), vec3(.414,.449,.463), ice);
        albedo *= clamp(1. + .13 * shoulder + .26 * rubble + .27 * grit + .23 * dust + scars.x, .35, 1.8);
        float mu = max(0., dot(surface, L)), view = max(.0, dot(N, V));
        float reflected = mix(mu, 2. * mu / max(.28, mu + view + .12), .36);
        reflected *= smoothstep(-.055, .16, dot(N,L));
        gl_FragColor = vec4(albedo * (vec3(.009,.011,.014) + reflected), 1.);
        gl_FragColor.rgb = iceObservation(gl_FragColor.rgb, albedo, N, surface, view);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  globe.userData.naturalNereidTerrain = true;
  globe.name = 'nereid-inferred-ice-regolith';
  return globe;
}
