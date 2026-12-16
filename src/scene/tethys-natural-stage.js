import { tethysObservationUniforms, TETHYS_OBSERVATION_GLSL } from './tethys-observation.js';
import * as THREE from 'three';

// Rounded Cassini encounter scales, not a surveyed elevation map:
// https://www.jpl.nasa.gov/images/pia10582-icy-crown-on-tethys/
export const TETHYS_RADIUS_KM = 531;
export const ODYSSEUS_DIAMETER_KM = 450;
export const CROWN_DIAMETER_KM = 140;
// Fixed art direction on the rotating body, not a camera-relative stamp.
export const ODYSSEUS_AXIS = Object.freeze([-.07817207, .96196498, .26174894]);
const chord = diameter => 2 * Math.sin(diameter / (4 * TETHYS_RADIUS_KM));

export function makeNaturalTethysGlobe(radius) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(1, 0, 0) }, ...tethysObservationUniforms() },
    extensions: { derivatives: true },
    vertexShader: /* glsl */ `
      varying vec3 vHome, vNormal, vEye;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vHome = normalize(position);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      ${TETHYS_OBSERVATION_GLSL}
      varying vec3 vHome, vNormal, vEye;
      const vec3 axis = vec3(${ODYSSEUS_AXIS.join(', ')});
      const float basinRadius = ${chord(ODYSSEUS_DIAMETER_KM).toFixed(7)};
      const float crownRadius = ${chord(CROWN_DIAMETER_KM).toFixed(7)};
      float bell(float d) { return exp(-d*d); }
      float hash(vec3 p) {
        p = fract(p * .1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float ice(vec3 p) {
        vec3 b = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        vec4 a = vec4(hash(b), hash(b+vec3(1,0,0)), hash(b+vec3(0,1,0)), hash(b+vec3(1,1,0)));
        b.z += 1.;
        vec4 c = vec4(hash(b), hash(b+vec3(1,0,0)), hash(b+vec3(0,1,0)), hash(b+vec3(1,1,0)));
        vec4 h = mix(a, c, f.z);
        return mix(mix(h.x,h.y,f.x), mix(h.z,h.w,f.x), f.y) - .5;
      }
      // Slice jittered impact cells in 3D. Each rim ends inside its own
      // cell, so one lookup per octave suffices even at the poles or seam.
      float impact(vec3 p, float scale, float foot, float chips) {
        if (foot*scale >= .19) return 0.;
        float visible = 1.-smoothstep(.045,.19,foot*scale);
        vec3 q = p*scale + vec3(3.2,9.8,17.3);
        vec3 cell = floor(q);
        vec3 h = fract(cell * vec3(.1031,.11369,.13787));
        h += dot(h,h.yzx+19.19);
        vec3 rnd = fract((h.xxy+h.yzz)*h.zyx);
        float r = .135 + .213*hash(cell);
        vec3 delta = fract(q)-.5 - (rnd-.5)*(1.-2.82*r);
        float d = length(delta)/r;
        if (d >= 1.40) return 0.;
        float strength = 1.-smoothstep(.32,.97,abs(dot(delta,p))/r);
        float profile = d + chips;
        float wall = .068*bell((profile-.98)/.22);
        float bowl = -.162*(1.-smoothstep(.30,1.,profile));
        float peak = .026*bell(d/.18);
        return (wall+bowl+peak) * (1.-smoothstep(1.23,1.40,d)) * strength * visible * r/scale;
      }
      void main() {
        vec3 p = normalize(vHome), N = normalize(vNormal), L = normalize(uLight);
        float solar = dot(N,L), gaze = max(0.,dot(N,normalize(vEye)));
        float foot = max(length(dFdx(p)),length(dFdy(p)));
        float oldIce = ice(p*6.3);
        float ridges = ice(p*20.7);
        float blocks = ice(p*51.3);
        float grain = ice(p*148.) * (1.-smoothstep(.0019,.007,foot));
        float frost = ice(p*413.) * (1.-smoothstep(.0007,.0026,foot));
        float chips = .088*blocks + .051*grain + .03*frost;
        float d = length(p-axis);
        float edge = d + .054*oldIce + .023*ridges + .011*blocks + .003*grain + .001*frost;
        float r = edge/basinRadius;
        float floorIce = 1.-smoothstep(.70,.98,r);

        // Odysseus relaxed back toward the sphere. A scarp and broken
        // inward steps surround a broad floor, not a deep conical hole.
        float cliff = smoothstep(.919,1.006,r);
        float shoulder = 1.-smoothstep(1.,1.17,r);
        float outer = (.015*cliff-.009)*shoulder;
        float ledge = r + .064*oldIce - .029*ridges + .017*blocks;
        float terraces = .0046*(smoothstep(.82,.87,ledge)-1.)
                       + .0035*(smoothstep(.725,.774,ledge-.041*blocks)-1.);
        float rubble = bell((r-.91)/.16);
        float crownD = d - crownRadius + .046*ridges + .014*blocks + .004*grain;
        float crown = bell(crownD/.023)*smoothstep(-.38,.27,ridges+.45*blocks+.24*grain+.46*oldIce);
        float relief = outer + terraces + .0091*crown - .0038*bell(d/.077)
                     + (.0032*blocks + .0012*grain + .00039*frost)*rubble;
        float impacts = impact(p,4.8,foot,chips) + impact(p,7.7,foot,chips)
                      + impact(p,13.3,foot,chips) + impact(p,22.,foot,chips)
                      + impact(p,36.6,foot,chips) + impact(p,63.4,foot,chips)
                      + impact(p,104.,foot,chips) + impact(p,175.,foot,chips);
        relief += impacts*(1.-.57*floorIce);
        relief += (.008*oldIce+.0042*ridges+.0019*blocks+.00072*grain+.00027*frost)*(1.-.34*floorIce);

        // Convert unit-sphere height differentials to a world-space slope.
        vec3 dx = dFdx(N), dy = dFdy(N), sx = cross(dy,N), sy = cross(N,dx);
        float area = dot(dx,sx);
        vec3 slope = (dFdx(relief)*sx+dFdy(relief)*sy)*sign(area);
        // The last grazing pixels cannot resolve individual ridges.
        slope *= smoothstep(.03,.19,gaze)/max(abs(area),1.e-10);
        vec3 face = normalize(N-slope*inversesqrt(1.+.61*dot(slope,slope)));
        float mu = max(0.,dot(face,L));
        float light = .76*mix(mu, min(1.,2.*mu/max(.28,mu+gaze+.18)), .19)*smoothstep(-.026,.085,solar);
        float value = .42+.57*oldIce+.32*ridges+.20*blocks+.14*grain+.09*frost;
        value += .19*floorIce+.11*rubble+.24*crown;
        vec3 iceColor = mix(vec3(.24,.275,.318),vec3(.72,.745,.75),clamp(value,0.,1.));
        vec3 daylight = iceColor*(vec3(.012,.016,.023)+max(0.,solar)*.054+light);
        gl_FragColor = vec4(iceObservation(daylight, iceColor, N, face, gaze), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 88, 60), material);
  mesh.userData.naturalTethysTerrain = true;
  return mesh;
}
