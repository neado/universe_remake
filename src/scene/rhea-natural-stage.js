import * as THREE from 'three';
import { iceObservationGLSL } from './ice-observation.js';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';

// Cassini PIA08402 and IAU/USGS feature 14671. Keep the angular size,
// not a geographic registration: the presentation pole faces the approach.
export const RHEA_RADIUS_KM = 764;
export const INKTOMI_DIAMETER_KM = 47.2;
export const INKTOMI_AXIS = Object.freeze([-.2832044, .9330170, .2219787]);
const rimChord = 2 * Math.sin(INKTOMI_DIAMETER_KM / (4 * RHEA_RADIUS_KM));

export function makeNaturalRheaGlobe(radius, reliefNormalGLSL) {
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
      const vec3 axis = vec3(${INKTOMI_AXIS.join(', ')});
      const float radius = ${rimChord.toFixed(8)};
      ${sphereNoiseGLSL}
      ${reliefNormalGLSL}

      // Old craters overlap at many scales. Project the seed onto the local
      // tangent plane so an off-centre slice still yields a bowl, not a ring.
      float impacts(vec3 p, float frequency, float pixel, float wear) {
        vec3 q = (p+vec3(.37,1.52,-.71))*frequency;
        vec3 cell = floor(q);
        float r = .17+.175*worldHash(cell);
        float fade = 1.-smoothstep(.08,.36,pixel*frequency/r);
        if (fade <= 0.) return 0.;
        vec3 jitter = fract(cell*vec3(.117,.143,.109));
        jitter += dot(jitter,jitter.yzx+21.07);
        jitter = fract((jitter.xxy+jitter.yzz)*jitter.zyx)-.5;
        // Reserve 1.4 radii to contain both rim and weathering in one cell.
        vec3 delta = (fract(q)-.5-jitter*(1.-2.8*r))/r;
        float z = dot(delta,p);
        float section = sqrt(max(.01,1.-z*z));
        float d = length(delta-z*p)/section + wear;
        float bowl = 1.-smoothstep(.36,.97,d);
        float rim = 1.-smoothstep(0.,.27,abs(d-.97));
        float peak = 1.-smoothstep(.04,.32,d);
        float depth = fade*section*(1.-smoothstep(.48,.95,abs(z)));
        return depth*r/frequency*(.048*rim-.124*bowl+.031*peak);
      }

      // Fresh ejecta changes reflectance, not emitted light. Sampling the
      // tangent direction avoids a longitude seam and a repeated spoke mask.
      float ejecta(vec3 p, float d, float grit, float pixel) {
        if (d > 17.) return 0.;
        vec3 tangent = p-axis*dot(p,axis);
        vec3 ray = tangent*inversesqrt(max(.0001,dot(tangent,tangent)));
        float arc = pixel/(radius*max(d,1.));
        float lobe = mix(field3(5.8*ray+13.2),.5,smoothstep(.35,1.,5.8*arc));
        float fan = mix(field3(17.3*ray+.21*d+4.1),.5,smoothstep(.35,1.,17.3*arc));
        float spread = smoothstep(.36,.81,.65*lobe+.35*fan+.22*grit);
        float filaments = field3(43.*ray+.33*d);
        float resolved = 1.-smoothstep(.35,1.,43.*arc);
        float rays = spread*mix(.68,filaments+.18,resolved);
        float blanket = 1.-smoothstep(1.,2.7+grit,d);
        return (.54*blanket+.78*rays*(1.-smoothstep(1.6,8.+9.*lobe,d)))
               *smoothstep(.63,1.,d);
      }

      void main() {
        vec3 p = normalize(vBody), n = normalize(vNormal), L = normalize(uLight);
        float pixel = max(length(dFdx(p)),length(dFdy(p)));
        float gaze = max(0.,dot(n,normalize(vEye)));
        float region = field3(4.7*p)-.5, hills = field3(14.5*p)-.5;
        float frost = field3(48.*p)-.5;
        float chips = (field3(139.*p)-.5)*(1.-smoothstep(.002,.007,pixel));
        float grain = (field3(408.*p)-.5)*(1.-smoothstep(.0008,.0026,pixel));
        float grit = .43*frost+.75*chips+.56*grain;
        float wear = .115*grit;
        float height = .005*region+.0024*hills+.0013*frost+.00057*chips+.00019*grain;
        float old = impacts(p,4.8,pixel,wear)+impacts(p,6.9,pixel,wear)
                  + impacts(p,9.8,pixel,wear)+impacts(p,13.7,pixel,wear)
                  + impacts(p,19.6,pixel,wear)+impacts(p,27.3,pixel,wear)
                  + impacts(p,38.4,pixel,wear)+impacts(p,54.7,pixel,wear)
                  + impacts(p,77.8,pixel,wear)+impacts(p,111.,pixel,wear);

        // The young rim cuts across older impacts. A hummocky floor and a
        // central peak sit below the crest. The antipode receives no ejecta.
        float d = length(p-axis)/radius+.05*grit;
        float fresh = 1.-smoothstep(.06,.29,pixel/radius);
        float rim = 1.-smoothstep(0.,.20,abs(d-1.));
        float bowl = 1.-smoothstep(.50,1.,d);
        float peak = 1.-smoothstep(.035,.23,d);
        height += old*mix(1.,smoothstep(1.09,1.79,d),fresh);
        height += fresh*radius*(.070*rim-.151*bowl+.092*peak);
        float ice = ejecta(p,d,grit,pixel)*(1.-smoothstep(.5,1.6,pixel/radius)) + fresh*(.40*rim+.12*peak-.10*bowl);
        float value = .52+.59*region+.53*hills+.30*frost+.25*grit;
        vec3 bed = mix(vec3(.23,.24,.25),vec3(.56,.57,.58),clamp(value,0.,1.));
        vec3 albedo = mix(bed,vec3(.87,.91,.95),clamp(ice,0.,1.));
        vec3 slope = reliefNormal(n,height,smoothstep(.04,.22,gaze));
        float incidence = dot(n,L);
        float direct = max(0.,dot(slope,L))*smoothstep(-.02,.08,incidence);
        gl_FragColor = vec4(albedo*(vec3(.011,.015,.022)+.85*direct+.055*max(0.,incidence)),1.);
        gl_FragColor.rgb = iceObservation(gl_FragColor.rgb, albedo, n, slope, gaze);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 88, 60), material);
  globe.userData.naturalRheaTerrain = true;
  return globe;
}
