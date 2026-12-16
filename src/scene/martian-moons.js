// Near orbit only. Keep the triaxial silhouettes, actual Stickney mesh and
// camera controls. The colour/relief details are an interpretation of HiRISE,
// not orbital photography. See docs/MARTIAN_MOONS.md.
import * as THREE from 'three';
import { iceObservationGLSL } from './ice-observation.js';
import { SOLAR_BODIES } from '../world-data.js';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';
import { applyIrregularMoonGeometry } from './satellite-phenomena.js';

// Axes match applyIrregularMoonGeometry; remove them before looking up the
// angular terrain. Centre pairs preserve the USGS separations on a unit
// sphere, rotated into the illustrative model's frame (not a pole solution).
export const martianLandmarks = {
  phobos: {
    axes: [1.22, .98, .84], radiusKm: 11.08,
    stickney: [-.72256969, .16057104, .67239124],
    limtoc:   [-.60464113, .34858973, .71616639],
  },
  deimos: {
    axes: [1.18, .95, .86], radiusKm: 6.2,
    voltaire: [-.29471221, .93908296, .17682732],
    swift:    [-.13939595, .94940659, .28141765],
  },
};
const phobos = martianLandmarks.phobos;
const deimos = martianLandmarks.deimos;
const chord = (diameterKm, body) => (2 * Math.sin(diameterKm / (4 * body.radiusKm))).toFixed(8);

const phobosGLSL = /* glsl */ `
  // Two finite, eroded families of troughs, not a radial blast pattern.
  float furrows(float x, float y, float grit, float foot) {
    float t = y + .021*x*x + .006*grit;
    float channels = crest(t, .012) + .76*crest(t-.043, .009)
                   + .63*crest(t+.059, .015) + .44*crest(t+.096, .009);
    float breaks = field3(vec3(8.*x, 42.*y, 1.3));
    return channels*(1.-smoothstep(.36,.72,abs(x)))*smoothstep(.14,.60,breaks)
                   *(1.-smoothstep(.003,.012,foot));
  }
  void terrain(vec3 p, float foot, vec3 grain, float dust, out vec3 albedo, out float h) {
    vec3 centre = vec3(${phobos.stickney});
    float d = length(p - centre);
    vec3 offset = p - centre * dot(p,centre);
    vec3 spoke = offset / max(.08,length(offset));
    // The large hollow already exists in the mesh. Lineate only its sloping
    // walls; do not excavate it a second time or draw a glowing ring.
    float wall = smoothstep(.12,.26,d)*(1.-smoothstep(.39,.53,d));
    float debris = field3(spoke*22. + 2.5*p + grain.y*.5)-.5;
    float tracks = (field3(spoke*61. + 4.*p + grain.z*.44)-.5)*(1.-smoothstep(.001,.005,foot));
    float slide = wall*(.64*debris + .36*tracks);
    float shoulder = crest(d-.465+.045*grain.y+.019*grain.z, .109)
                   * smoothstep(-.39,.69,dot(spoke,normalize(vec3(.6,.55,.35)))+grain.x);
    // Limtoc lies within Stickney, on the wall. Size is relative to the
    // mean radius; unlike the old mesh, this is a shader-scale depression.
    float r = ${chord(2, phobos)};
    float nested = length(p-vec3(${phobos.limtoc}))/r + .052*grain.z + .026*dust;
    float basin = 1.-smoothstep(.28,1.,nested);
    float lip = crest(nested-.99,.25);
    float grooves = furrows(p.x+.1, dot(p,vec3(.09,.72,.69))-.48, grain.z, foot)
                  + furrows(p.z, dot(p,vec3(.62,-.77,.17))+.34, grain.z, foot);
    grooves *= smoothstep(.46,.59,d);
    float hits = impacts(p, 3.8, foot) + impacts(p, 8.1, foot) + impacts(p, 16.9, foot)
               + impacts(p, 37.3, foot) + impacts(p, 94., foot);
    float exposed = clamp(shoulder*.86 + .37*lip + .54*slide,0.,1.);
    float rock = .92 + dot(grain,vec3(.33,.23,.24)) + .21*dust + .39*slide;
    albedo = mix(vec3(.208,.151,.118),vec3(.267,.251,.235),exposed)
           * rock*(1.-.13*grooves-.18*basin+.09*lip);
    h = dot(grain,vec3(.008,.004,.0017))+.00032*dust+.0016*slide-.0028*grooves
        + hits*mix(.23,1.,smoothstep(.32,.54,d))*(1.-basin) + r*(.046*lip-.245*basin);
  }
`;

const deimosGLSL = /* glsl */ `
  void terrain(vec3 p, float foot, vec3 grain, float dust, out vec3 albedo, out float h) {
    // A partly filled, softer basin beside a smaller, sharper impact. These
    // relative fill levels are illustrative, not a dating of the two impacts.
    float r = ${chord(1.9, deimos)}, s = ${chord(1, deimos)};
    float erosion = .079*grain.y+.031*grain.z+.012*dust;
    float v = length(p-vec3(${deimos.voltaire}))/r + erosion;
    float w = length(p-vec3(${deimos.swift}))/s - erosion;
    float floorV = 1.-smoothstep(.25,1.08,v), floorS = 1.-smoothstep(.29,1.02,w);
    float rimV = crest(v-1.,.35), rimS = crest(w-.96,.245);
    float hits = impacts(p, 4.3, foot) + impacts(p, 9.5, foot)
               + impacts(p, 22.2, foot) + impacts(p, 54.7, foot);
    float mantle = smoothstep(-.24,.36,grain.x+.45*grain.y);
    float soft = max(floorV,floorS);
    float high = smoothstep(.018,.116,vElevation+.049*grain.y+.022*grain.z);
    float fresh = clamp(.41*high+.47*rimV+.56*rimS+min(.08,max(0.,hits)*24.),0.,1.);
    vec3 oldDust = mix(vec3(.255,.193,.155),vec3(.197,.136,.101),mantle);
    albedo = mix(oldDust,vec3(.375,.330,.282),fresh)
           * (1.+.14*grain.y+.09*grain.z+.11*dust-.145*soft);
    h = dot(grain,vec3(.005,.0016,.00055))+.00012*dust
      + mix(.62,.18,mantle)*(1.-.65*soft)*hits
      + r*(.023*rimV-.133*floorV) + s*(.033*rimS-.19*floorS);
  }
`;

function makeGlobe(id, radius) {
  const isPhobos = id === 'phobos';
  const geometry = new THREE.SphereGeometry(radius, 88, 60);
  applyIrregularMoonGeometry(geometry, id, radius);
  const material = new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(1, 0, 0) }, uIceMode: { value: 0 } },
    extensions: { derivatives: true },
    vertexShader: /* glsl */ `
      varying vec3 vPoint, vNormal, vEye;
      varying float vElevation;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vPoint = normalize(position);
        vNormal = mat3(modelMatrix) * normal;
        vEye = cameraPosition - world.xyz;
        vElevation = length(position / vec3(${martianLandmarks[id].axes})) / ${radius.toFixed(6)} - 1.;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform mat4 modelMatrix;
      uniform vec3 uLight;
      varying vec3 vPoint, vNormal, vEye;
      varying float vElevation;
      ${sphereNoiseGLSL}
      ${iceObservationGLSL}
      float crest(float x, float width) { return 1.-smoothstep(0.,width,abs(x)); }
      // Jittered scars bounded inside each 3-D cell. Suppress unresolved
      // crests and then floor relief as the angular footprint grows.
      float impacts(vec3 p, float freq, float foot) {
        vec3 q = p*freq + vec3(4.27,1.54,3.81);
        vec3 cell = floor(q);
        float r = .13+.20*worldHash(cell);
        vec3 seed = fract(cell*vec3(.137,.153,.119));
        seed += dot(seed,seed.yzx+17.17);
        vec3 shift = fract((seed.xxy+seed.yzz)*seed.zyx)-.5;
        vec3 offset = (fract(q)-.5-shift*(1.-2.7*r))/r;
        float d = length(offset);
        float cut = 1.-smoothstep(.34,1.,abs(dot(p,offset)));
        float span = foot*freq/r;
        float lip = .048*crest(d-.94,.28)*(1.-smoothstep(.076,.30,span));
        float pit = .19*(1.-smoothstep(.23,.98,d))*(1.-smoothstep(.12,.50,span));
        return cut*(lip-pit)*r/freq;
      }
      ${isPhobos ? phobosGLSL : deimosGLSL}
      void main() {
        vec3 p = normalize(vPoint / vec3(${martianLandmarks[id].axes}));
        float foot = max(length(dFdx(p)),length(dFdy(p)));
        vec3 grain = vec3(field3(p*5.7), field3(p*19.1), field3(p*68.2))-.5;
        grain.yz *= 1.-smoothstep(vec2(.018,.004),vec2(.049,.014),vec2(foot));
        float dust = (field3(p*221.3)-.5)*(1.-smoothstep(.001,.0045,foot));
        vec3 albedo;
        float h;
        terrain(p,foot,grain,dust,albedo,h);
        // Differentiate coordinates, never the nearly planar facets' normals.
        // Phobos uses the pre-stretch direction that defines Stickney; Deimos
        // retains its tested world radial projection to avoid triangular scars.
        ${isPhobos ? `vec3 unitN = normalize(mat3(modelMatrix) * p);
        vec3 dx = dFdx(unitN), dy = dFdy(unitN);` : `vec3 radial = normalize(mat3(modelMatrix) * vPoint);
        vec3 dx = dFdx(radial), dy = dFdy(radial);`}
        vec3 N = normalize(vNormal), L = normalize(uLight);
        float det = dot(N,cross(dx,dy));
        vec3 slope = cross(dFdx(h)*dy - dFdy(h)*dx,N)*sign(det)/max(1.e-10,abs(det));
        float gaze = dot(N,normalize(vEye));
        float grazing = smoothstep(.04,.22,gaze);
        vec3 face = normalize(N - slope*grazing/max(1.,1.15*length(slope)));
        float mu = dot(N,L);
        float day = max(0.,dot(face,L))*smoothstep(-.014,.08,mu);
        gl_FragColor = vec4(albedo*(vec3(.015,.018,.023)+.91*day+.058*max(0.,mu)),1.);
        // Reference ellipsoid vs displaced surface: preserve the mesh-scale
        // Stickney hollow in the two opposed, synthetic relief views too.
        vec3 ellipsoid = normalize(mat3(modelMatrix) * (p / vec3(${martianLandmarks[id].axes})));
        vec3 base = normalize(mix(N,ellipsoid,.32));
        gl_FragColor.rgb = iceObservation(gl_FragColor.rgb, albedo, base, face, gaze);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const globe = new THREE.Mesh(geometry, material);
  globe.userData.martianRelief = id;
  return globe;
}

const parent = SOLAR_BODIES.find(body => body.id === 'mars');
export const martianMoonSurfaces = ['phobos','deimos'].map(id => [id, {
  parent, moon: parent.moons.find(moon => moon.id === id),
  makeGlobe: radius => makeGlobe(id, radius),
  // Show Stickney and Limtoc together above the lower frame edge at arrival.
  entryPose: id === 'phobos' ? [-.40, .46, -.95] : null,
}]);
