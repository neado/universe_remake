import * as THREE from 'three';
import { iceObservationGLSL } from './ice-observation.js';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';

// JPL mean radius; USGS/IAU spans, not elevation. Voyager 2 PIA01490
// guides the contrasting provinces. This is a relief study, not a DEM.
export const MIRANDA_RADIUS_KM = 235.8;
export const INVERNESS_SPAN_KM = 234;
export const VERONA_SPAN_KM = 116;
const extent = km => Math.sin(km / (2 * MIRANDA_RADIUS_KM)).toFixed(8);
// Fixed orientation on the rotating body. The centres preserve the angular
// separation of 66.9°S 325.7°E and 18.3°S 347.8°E, not absolute pole alignment.
export const INVERNESS = Object.freeze([-.36248389, .93070187, .04898431]);
export const VERONA = Object.freeze([-.15857487, .57722560, .80103971]);

export function makeNaturalMirandaGlobe(radius, reliefNormalGLSL) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(1, 0, 0) }, uIceMode: { value: 0 } },
    extensions: { derivatives: true },
    vertexShader: /* glsl */ `
      varying vec3 vBody, vNormal, vEye;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vBody = normalize(position);
        vNormal = mat3(modelMatrix) * normal;
        vEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      ${iceObservationGLSL}
      varying vec3 vBody, vNormal, vEye;
      const vec3 corona = vec3(${INVERNESS.join(', ')});
      const vec3 rupes = vec3(${VERONA.join(', ')});
      const float coronaExtent = ${extent(INVERNESS_SPAN_KM)};
      const float scarpExtent = ${extent(VERONA_SPAN_KM)};
      ${sphereNoiseGLSL}
      ${reliefNormalGLSL}

      float band(float x, float w) {
        return 1.-smoothstep(0.,w,abs(x));
      }
      // Slice scattered bowls out of the old ice. Keep each worn rim inside
      // its own cell and suppress tangencies to avoid lattice seams and pinholes.
      float bowl(vec3 p, float freq, float footprint, float wear) {
        float pixel = freq*footprint;
        if (pixel >= .20) return 0.;
        vec3 q = p*freq + vec3(2.41,4.62,3.37);
        vec3 cell = floor(q);
        float r = .15+.19*worldHash(cell);
        vec3 seed = fract(cell*vec3(.1121,.1473,.1251));
        seed += dot(seed,seed.yzx+34.63);
        vec3 shift = fract((seed.xxy+seed.yzz)*seed.zyx)-.5;
        vec3 delta = (fract(q)-.5-shift*(1.-2.9*r))/r;
        float cut = 1.-smoothstep(.29,.98,abs(dot(delta,p)));
        float d = length(delta);
        float rim = .063*band(d+wear-.97,.32);
        float pit = .158*(1.-smoothstep(.21,1.,d+wear));
        return (rim-pit)*r/freq * cut * (1.-smoothstep(.04,.20,pixel));
      }
      void main() {
        vec3 p = normalize(vBody), N = normalize(vNormal), L = normalize(uLight);
        float mu = dot(N,L), eye = max(0.,dot(N,normalize(vEye)));
        float foot = max(length(dFdx(p)),length(dFdy(p)));
        float plates = field3(p*5.1)-.5;
        float rolls = field3(p*17.6)-.5;
        float rubble = field3(p*54.1)-.5;
        float grit = (field3(p*149.)-.5)*(1.-smoothstep(.002,.006,foot));
        float dust = (field3(p*423.)-.5)*(1.-smoothstep(.0007,.0024,foot));
        float wear = .085*rubble+.057*grit+.035*dust;
        float hits = bowl(p,5.5,foot,wear) + bowl(p,9.1,foot,wear) + bowl(p,15.6,foot,wear)
                   + bowl(p,26.3,foot,wear) + bowl(p,43.7,foot,wear) + bowl(p,76.,foot,wear)
                   + bowl(p,131.,foot,wear);

        // Inverness: angular, nested light/dark grooves turn at a broken
        // chevron. Use local tangents and a spherical mask, never screen UV.
        vec3 along = normalize(cross(corona,rupes));
        vec3 across = cross(along,corona);
        vec2 q = vec2(dot(p,along),dot(p,across))/coronaExtent;
        float warp = .086*plates+.039*rolls+.012*rubble+.004*grit;
        float edge = length(q*vec2(.92,1.10))+warp;
        float province = smoothstep(.3,.6,dot(p,corona))*(1.-smoothstep(.81,1.04,edge));
        float turn = length(vec2(q.x+.085+.07*q.y+.08*rolls,.054));
        float fold = q.y-.25+.85*turn+.13*q.x+warp;
        float scar = band(fold,.135)+.65*band(fold-.335,.079);
        float dark = band(fold-.164,.138)+.48*band(fold+.187,.094);
        float terraces = .63*band(fold+.29,.054)+.59*band(fold-.48,.057)
                       + .74*band(fold-.235,.034)+.42*band(fold-.61,.048);
        // Break up the slopes with short, discontinuous fissures rather
        // than repeating a wave over the whole province.
        float cracks = field3(vec3(fold*38.,q.x*3.6,q.y*6.9))-.5;
        float fractures = cracks*(1.-smoothstep(.002,.006,foot))*band(fold-.18,.72);
        float young = .009*scar-.005*dark+.0034*terraces+.0018*fractures;
        young += .0035*band(edge-.82,.051)-.0022*band(edge-.755,.052);

        // Verona Rupes: a finite, tilted, stepped face and broken scree
        // apron. No secondary shell or additive arc above the horizon.
        vec3 strike = normalize(along-.57*cross(along,rupes));
        float x = dot(p,strike)/scarpExtent;
        float y = dot(p,cross(strike,rupes))+.026*x*x+.018*rolls+.007*rubble+.003*grit;
        float wall = smoothstep(.62,.83,dot(p,rupes))*(1.-smoothstep(.66,1.04,abs(x)));
        float stepFace = smoothstep(-.016,.014,y)-smoothstep(.021,.104,y);
        float talus = band(y+.028,.044);
        float scarp = wall*(.024*stepFace+.004*band(y+.048,.013)+talus*(.006*rubble+.002*grit));

        float h = .011*plates+.0045*rolls+.0022*rubble+.00095*grit+.00035*dust;
        h = (h+hits)*(1.-.48*province)+province*young+scarp;
        vec3 face = reliefNormal(N,h,smoothstep(.045,.20,eye));
        float sun = max(0.,dot(face,L))*smoothstep(-.018,.06,mu);
        float tone = .45+.41*plates+.30*rolls+.21*rubble+.15*grit+.1*dust;
        tone += province*(.41*scar-.40*dark+.2*terraces+.13*fractures);
        tone += wall*(.21*stepFace-.19*talus);
        vec3 ice = mix(vec3(.095,.109,.135),vec3(.63,.655,.66),clamp(tone,0.,1.));
        gl_FragColor = vec4(ice*(vec3(.011,.014,.020)+.083*max(0.,mu)+.81*sun),1.);
        gl_FragColor.rgb = iceObservation(gl_FragColor.rgb, ice, N, face, eye);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 88, 60), material);
  globe.userData.naturalMirandaTerrain = true;
  return globe;
}
