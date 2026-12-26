import * as THREE from 'three';
import { createSkyField, sky } from './light-chase-sky.js';
import { blackHoleLight } from './black-hole-light.js';

let noiseField;

// Distances in shadow radii. The sphere bounds the effect even when the
// camera is inside it. Transform rays into the actual disk's frame, including
// the transient uniform scale used by the near-orbit optical approach.
const rayVertex = /* glsl */ `
  varying vec3 vEye, vRay;
  varying vec2 vDepth;
  void main() {
    vec3 centre = modelViewMatrix[3].xyz;
    mat3 basis = mat3(modelViewMatrix);
    float unit = length(basis[0]);
    vEye = (-centre * basis) / (unit * unit);
    vRay = position - vEye;
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    vDepth = vec2(projectionMatrix[2].z, projectionMatrix[3].z);
    gl_Position = projectionMatrix * mv;
  }
`;

const rayLight = sky + blackHoleLight + /* glsl */ `
  uniform float outerEdge;
  varying vec3 vEye, vRay;
  varying vec2 vDepth;

  // Orbital streaks use a periodic direction instead of a cut at +/- pi.
  // Close streamlines shear, but never stretch indefinitely with elapsed time.
  vec3 stream(vec2 point, float r, float side, float pixel, out float opacity) {
    vec2 orbit = point / max(r,.001);
    float w = seconds*.24;
    vec2 spin = turn(w + 3.9/(r+.1))*orbit;
    float curl = fbm(spin*2.4 + vec2(.86,1.7)*r);
    float s = r + (curl-.5)*.155;
    float radial = noise(vec2(s*22.,2.1)+spin*1.66);
    vec2 drift = turn(w*.64 + 4.2/(r+.6))*orbit;
    float clouds = fbm(vec2(s*5.8,6.)+drift*1.43 + (radial-.5)*.23);
    float bands = fbm(vec2(s*15.7,4.)+spin*2.4 + (clouds-.5)*.71);
    float fine = noise(vec2(s*76.,2.3)+spin*3.8+clouds);
    float coarse = smoothstep(.028,.18,pixel);
    float grain = 1. - smoothstep(.003,.038,pixel);
    clouds = mix(clouds,.5,coarse*.65);
    bands = mix(bands,.5,coarse);
    fine = mix(.5,fine,grain);
    float warm = smoothstep(1.12,1.63,r);
    float density = warm * exp(-max(0.,r-1.77)*.79);
    float edge = 1.-smoothstep(outerEdge*.68,outerEdge,s+.15*(clouds-.5));
    float hot = exp(-sq((s-1.36)*13.));
    float power = diskPower(bands,clouds,fine);
    float filament = exp(-abs(radial-.59)*19.) * (1.-coarse);
    float knots = smoothstep(.46,.76,clouds)*smoothstep(.48,.74,radial);
    float wakes = (fine-.5)*.57*grain;
    float body = (density*(power*.70 + .58*knots + wakes) + hot*.53 + filament*density*.58) * edge;
    vec3 fire = mix(diskFire(side),vec3(.87,.24,.059),smoothstep(1.64,outerEdge,r)*.85);
    opacity = edge*sat(warm*1.75)*(.47+.48*clouds);
    return fire * body * diskBoost(side);
  }

  void main() {
    vec3 ray = normalize(vRay);
    float d = length(vEye);
    vec3 eye = vEye / max(.0001,d);
    float closest = -dot(vEye,ray);
    // Inside the light field a side-looking camera can see both hemispheres.
    // Fade the apparent lens toward a tangent. A real disk intersection
    // ahead of the camera still emits even when the center is behind it.
    float lensWeight = smoothstep(0.,.42,closest/max(.0001,d));
    // Tangent basis: +y is the projected spin axis, x the line of nodes.
    vec3 right = vec3(-eye.y,eye.x,0.);
    float tilt = length(right);
    right = tilt < .00001 ? vec3(1.,0.,0.) : right/tilt;
    vec3 up = cross(eye,right);
    vec2 q = d * vec2(dot(ray,right), dot(ray,up));
    float r = length(q);
    float px = clamp(fwidth(r),.0009,.16);
    vec2 unit = q/max(.00001,r);
    float side = unit.x * tilt;
    float inc = abs(eye.z);
    float upper = smoothstep(-.023,.023,unit.y*eye.z);
    float visible = smoothstep(1.-.5*px,1.+.5*px,r);
    float silhouette = 1.-visible;
    vec3 fire = diskFire(side);
    vec3 emission = fire*diskBoost(side);
    float haze = exp(-abs(r-1.)*1.87);

    // Two bent images of the rear flow. At the pole they merge into a ring.
    float arc = mix(r-1.21, arcOffset(q,inc)-.062, tilt*tilt);
    float fine = 1. - smoothstep(.016,.12,px);
    float strata = mix(.5,fbm(turn(seconds*.073)*unit*2.7+vec2(arc*31.,1.7)),fine);
    float echo = exp(-abs(r-1.062-.033*inc)*min(56.,1.1/px));
    float shape = arcLight(arc,strata) * mix(1.,.70+.5*upper,tilt);
    float edge = exp(-abs(r-1.009)/max(.009,px*.89));
    float fringe = fbm(unit*4. + r*.77 + seconds*.012);
    float light = (shape*1.28 + .036 + .16*fringe) * haze;
    light += echo*.29 + edge*2.08 + .27*exp(-abs(r-1.01)*15.);
    vec3 bent = emission * light * visible;
    float depth = closest - sqrt(max(0.,1.-r*r));

    // Intersect the real disk. A foreground ray may cross the apparent
    // shadow. A background ray falling in that shadow must never shine through.
    float t = -vEye.z / (abs(ray.z)<.00001 ? .00001 : ray.z);
    vec2 hit = vEye.xy + ray.xy*t;
    float radius = length(hit);
    float footprint = fwidth(min(radius,outerEdge+1.));
    float optical = (silhouette + visible*haze*.58)*lensWeight;
    vec3 direct = vec3(0.);
    if (t > 0. && radius < outerEdge+.16 && radius > 1.11) {
      bool front = t < closest || closest <= 0.;
      float coverage = front ? 1. : mix(1.,visible*smoothstep(1.,1.45,r),lensWeight);
      float opacity;
      float approaching = dot(hit, right.xy)/radius * tilt;
      direct = stream(hit,radius,approaching,footprint,opacity) * coverage;
      if (front) {
        bent *= 1.-opacity;
        depth = t;
      } else {
        depth = mix(t,depth,lensWeight);
      }
      optical += (1.-optical)*coverage*opacity;
    }

    // Slim scattering veil still reads when looking along the disk plane.
    float veil = exp(-abs(q.y)*6.4)*exp(-abs(q.x)*.48)*tilt;
    float ends = 1.-smoothstep(.76*outerEdge,1.13*outerEdge,r);
    vec3 scatter = emission*veil*(.14+.28*fringe)*visible;
    scatter += emission*exp(-abs(q.y)*36.)*tilt*.22*visible;
    float caustic = exp(-length((q-vec2(-1.46,-inc*.44))*vec2(3.4,10.)));
    vec3 apparent = bent+scatter+vec3(1.,.72,.39)*caustic*.84*tilt;
    vec3 flux = (direct+apparent*lensWeight)*ends;
    float alpha = sat(optical*ends);
    if (max(max(flux.x,flux.y),flux.z)+alpha < .001) discard;
    // One exposure for the entire line of sight. Alpha attenuates only
    // background light; it does not square low-intensity emitting filaments.
    vec3 color = .993*(1.-exp(-flux*1.18));
    color += vec3(.002,.003,.009)*silhouette*lensWeight;
    gl_FragColor = vec4(color,alpha);
    gl_FragDepth = .5*(1.-vDepth.x + vDepth.y*(length(vRay)*gl_FragCoord.w)/max(.0001,depth));
  }
`;

// An illustrative lens model, not a numerical Kerr geodesic integrator.
export function createRelativisticBlackHole(coreRadius = 5.2, diskOuter = 21.0) {
  const group = new THREE.Group();
  group.name = 'relativistic-black-hole';
  const sharedTime = { value: 0 };
  const field = noiseField ??= createSkyField();
  const core = new THREE.Mesh(new THREE.SphereGeometry(coreRadius*.985, 64, 44),
    new THREE.MeshBasicMaterial({ color: 0x010205, toneMapped: false }));
  core.name = 'BlackHole_EventHorizon';
  group.add(core);

  const outer = diskOuter / coreRadius;
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(outer * 1.15, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { seconds: sharedTime, field: { value: field }, outerEdge: { value: outer } },
      vertexShader: rayVertex,
      fragmentShader: rayLight,
      side: THREE.BackSide,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  lens.name = 'BlackHole_RelativisticLensField';
  lens.scale.setScalar(coreRadius);
  lens.rotation.x = -1.588;
  lens.renderOrder = 2;
  group.add(lens);
  const diskNormalLocal = new THREE.Vector3(0, 0, 1).applyQuaternion(lens.quaternion);

  const jetMat = new THREE.ShaderMaterial({
    uniforms: { uTime: sharedTime, field: { value: field } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: sky + /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float across = abs(vUv.x * 2.0 - 1.0);
        float z = vUv.y;
        float halfW = 0.08 + z * 0.42;
        float beam = exp(-sq(across / halfW) * 2.8) + 0.32 * exp(-sq(across / (halfW * 2.1)) * 2.2);
        float turb = fbm(vec2(across * 6.0, z * 9.0 - uTime * 1.9));
        float along = smoothstep(0.0, 0.14, z) * pow(max(0.0, 1.0 - z), 2.1);
        vec3 col = mix(vec3(0.42, 0.78, 1.15), vec3(0.90, 0.96, 1.10), pow(1.0 - z, 2.2));
        float alpha = clamp(beam * along * (0.45 + 0.75 * turb) * 0.105, 0.0, 0.24);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
  });
  const jetLen = diskOuter * 1.12;
  const jetW = coreRadius * 1.55;
  const jetPivot = new THREE.Group();
  jetPivot.name = 'BlackHole_RelativisticJets';
  jetPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diskNormalLocal);
  for (const sign of [-1, 1]) {
    for (let plane = 0; plane < 2; plane += 1) {
      const geo = new THREE.PlaneGeometry(jetW, jetLen);
      geo.translate(0, sign * (jetLen * 0.5 + coreRadius * 0.75), 0);
      if (sign < 0) {
        const uv = geo.attributes.uv;
        for (let k = 0; k < uv.count; k += 1) uv.setY(k, 1 - uv.getY(k));
      }
      const blade = new THREE.Mesh(geo, jetMat);
      blade.rotation.y = plane * Math.PI * 0.5;
      jetPivot.add(blade);
    }
  }
  group.add(jetPivot);

  return { group, clockUniform: sharedTime };
}
