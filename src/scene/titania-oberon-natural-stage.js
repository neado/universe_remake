import * as THREE from 'three';
import { iceObservationGLSL } from './ice-observation.js';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';

// JPL mean radii; IAU/USGS features 6245, 2340 (diameters in km).
// The axes are body-fixed compositions, not surveyed longitudes.
export const URSULA = Object.freeze({ radius: 788.9, diameter: 135, axis: [-.32429086, .91658187, .23390836] });
export const HAMLET = Object.freeze({ radius: 761.4, diameter: 206, axis: [-.23293791, .93663059, .26165449] });

const titania = /* glsl */ `
  // PIA00039: younger faulting cuts an older crater. Subside the
  // already-cratered block, interrupting its rim between the scarps.
  float tone = 1.+.48*plains+.31*hills+.21*blocks+.13*grit+.08*frost;
  height += radius*(.046*rim-.079*bowl);
  vec3 direction = normalize(cross(axis,vec3(-1.,-.10,.18)));
  float s = dot(p,direction), t = dot(p,cross(axis,direction));
  float bend = .18*abs(s+.019)-.31*abs(s-.052)+.024*hills+.009*blocks+.003*grit;
  float across = t-.036+bend;
  float span = .029+.012*hills+.006*blocks;
  float end = abs(s-.014)-.133;
  float edge = length(vec2(across,max(0.,end+.007*blocks)))-span;
  float nearSide = smoothstep(.86,.97,dot(p,axis));
  float trough = nearSide*(1.-smoothstep(-.009,.011,edge));
  float bench = nearSide*ridge(edge-.012,.009);
  float face = nearSide*ridge(edge,.012)*smoothstep(-.012,.012,across);
  float gap = .011+.0028*hills+.0017*blocks;
  height = mix(height, .38*height+.0011*blocks-gap, trough)+.0017*bench;
  vec3 albedo = vec3(.337,.344,.345)*(tone+.085*rim-.085*bowl-.19*trough+.06*bench);
  albedo += vec3(.16,.17,.18)*face;
`;

const oberon = /* glsl */ `
  // PIA00034: dark patches occupy part of the floor, not the summit.
  // Irregular rays are reflected light, never an additive halo.
  float tone = 1.+.39*plains+.33*hills+.23*blocks+.14*grit+.09*frost;
  float fill = (1.-smoothstep(.54,.78,d+.15*hills+.15*blocks))
             * smoothstep(-.40,.12,.17+plains+.64*hills+.38*blocks+.17*grit);
  float peak = 1.-smoothstep(.018,.215,d0+.105*blocks+.052*grit+.028*frost);
  float ledge = ridge(d-.81+.052*blocks,.089);
  height += radius*(.039*rim-.071*bowl+.012*ledge+.058*peak);
  vec3 spoke = (p-axis)/max(.06,length(p-axis));
  float ejecta = smoothstep(.52,.84,field3(spoke*8.3)+.29*hills+.27*blocks+.14*grit);
  ejecta *= smoothstep(.91,1.14,d)*(1.-smoothstep(1.18,2.5,d));
  vec3 albedo = vec3(.218,.201,.194)*(tone+.18*rim+.09*ledge);
  albedo = mix(albedo,vec3(.065,.057,.052)*tone,fill);
  albedo += vec3(.43,.43,.42)*peak+vec3(.13,.13,.13)*ejecta;
`;

function globe(size, reliefNormalGLSL, id, feature, terrain) {
  // On a unit sphere, chord distance to the rim at half the surface span.
  const radius = 2*Math.sin(feature.diameter/(4*feature.radius));
  const material = new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(1, 0, 0) }, uIceMode: { value: 0 } },
    extensions: { derivatives: true },
    vertexShader: /* glsl */ `
      varying vec3 vLocal, vNormal, vEye;
      void main() {
        vec4 world = modelMatrix * vec4(position,1.);
        vLocal = normalize(position);
        vNormal = mat3(modelMatrix)*normal;
        vEye = cameraPosition-world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vLocal, vNormal, vEye;
      uniform vec3 uLight;
      ${iceObservationGLSL}
      const vec3 axis = vec3(${feature.axis.join(', ')});
      const float radius = ${radius.toFixed(8)};
      ${sphereNoiseGLSL}
      ${reliefNormalGLSL}
      float ridge(float d, float span) { return 1.-smoothstep(0.,span,abs(d)); }

      // A single 3D cell per scale. Jitter leaves at least 1.37 radii
      // before the cell boundary. Fade before the rim is undersampled.
      float scar(vec3 p, float rate, float pixel, float wear) {
        vec3 tile = p*rate+vec3(1.8,7.98,4.2);
        vec3 b = floor(tile);
        float r = .17+.19*worldHash(b);
        float fade = 1.-smoothstep(.085,.35,pixel*rate/r);
        if (fade <= 0.) return 0.;
        vec3 u = fract(b*vec3(.1099,.1271,.1361));
        u += dot(u,u.zxy+31.13);
        vec3 shift = fract((u.yyx+u.xzz)*u.zyx)-.5;
        vec3 offset = (fract(tile)-.5-shift*(1.-2.74*r))/r;
        float cut = 1.-smoothstep(.41,1.,abs(dot(offset,p)));
        float d = length(offset)+wear;
        float shape = .065*ridge(d-.965,.27)-.14*(1.-smoothstep(.3,.96,d));
        return shape*cut*fade*r/rate;
      }

      void main() {
        vec3 p = normalize(vLocal), N = normalize(vNormal), L = normalize(uLight);
        float pixel = max(length(dFdx(p)),length(dFdy(p)));
        float mu = dot(N,L), view = max(0.,dot(N,normalize(vEye)));
        vec3 q = ${id === 'titania' ? 'p.yzx' : '-p.zxy'};
        float plains = field3(q*6.2)-.5, hills = field3(q*18.4)-.5;
        float blocks = field3(q*48.9)-.5;
        float grit = (field3(q*139.)-.5)*(1.-smoothstep(.0018,.007,pixel));
        float frost = (field3(q*402.)-.5)*(1.-smoothstep(.0006,.0024,pixel));
        float wear = .085*blocks+.051*grit+.034*frost;
        float d0 = length(p-axis)/radius;
        float d = d0+.12*hills+.055*blocks+.018*grit+.009*frost;
        float bowl = 1.-smoothstep(.63,.982,d);
        float rim = ridge(d-.991,.171+.074*hills);
        float impacts = scar(q,5.2,pixel,wear)+scar(q,8.6,pixel,wear)
                      + scar(q,14.5,pixel,wear)+scar(q,23.,pixel,wear)
                      + scar(q,39.,pixel,wear)+scar(q,65.,pixel,wear)
                      + scar(q,106.,pixel,wear);
        ${id === 'oberon' ? 'impacts += scar(q,3.1,pixel,wear)+scar(q,11.3,pixel,wear);' : ''}
        float height = (.009*plains+.0039*hills+.00185*blocks+.00077*grit+.00029*frost)
                     * (1.-.43*bowl)+impacts*smoothstep(.72,1.28,d);
        ${terrain}
        vec3 normal = reliefNormal(N,height,smoothstep(.04,.19,view));
        float sun = max(0.,dot(normal,L))*smoothstep(-.015,.075,mu);
        gl_FragColor = vec4(albedo*(vec3(.01,.013,.019)+.077*max(0.,mu)+.88*sun),1.);
        gl_FragColor.rgb = iceObservation(gl_FragColor.rgb, albedo, N, normal, view);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 88, 60), material);
  mesh.userData.outerUranianTerrain = id;
  return mesh;
}

export function makeNaturalTitaniaGlobe(size, reliefNormalGLSL) {
  return globe(size, reliefNormalGLSL, 'titania', URSULA, titania);
}

export function makeNaturalOberonGlobe(size, reliefNormalGLSL) {
  return globe(size, reliefNormalGLSL, 'oberon', HAMLET, oberon);
}
