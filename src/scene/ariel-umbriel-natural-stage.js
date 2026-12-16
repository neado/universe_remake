import * as THREE from 'three';
import { iceObservationGLSL } from './ice-observation.js';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';

// JPL mean radii and USGS/IAU spans (km). The features rotate with the
// moons; the orientations are composed for arrival, not map registration.
export const KACHINA = Object.freeze({ axis: [-.26062298, .92220440, .28568288], radius: 578.9, span: 622 });
export const WUNDA = Object.freeze({ axis: [-.17077882, .94430641, .28128276], radius: 584.7, span: 131 });

const arielSurface = /* glsl */ `
  // PIA01356: the central graben is partly infilled. Where younger
  // faults transect it their walls stop at the floor, not across it.
  vec3 along = normalize(cross(axis, vec3(.54,0.,1.)));
  float x = dot(p,along), y = dot(p,cross(along,axis));
  float weather = .017*hills+.008*blocks+.0026*grit;
  float drift = y+.165*abs(x-.07)-.102*abs(x+.18)+.029*plains;
  float edge = abs(drift+weather)-(.022+.010*hills+.009*blocks);
  float reach = 1.-smoothstep(.64*extent,extent,abs(x));
  float crossFault = .89*x+.46*y+.102+.083*abs(y+.05)-weather;
  float branch = abs(crossFault)-(.010+.005*hills);
  float fork = abs(y-.42*x+.063+.90*weather)-(.011+.006*blocks);
  // The subsidiary valleys fan out, narrow and die away in older ice.
  float taper = 1.-smoothstep(.072,.245,abs(y+.055+.04*hills));
  float split = 1.-smoothstep(.092,.235,abs(x-.21-.03*plains));
  float nearSide = smoothstep(.59,.81,dot(p,axis));
  float distanceToEdge = min(edge+.05*(1.-reach),min(branch+.03*(1.-taper),fork+.028*(1.-split)));
  float floorIce = nearSide*(1.-smoothstep(-.007,.009,distanceToEdge));
  float bench = nearSide*ridge(distanceToEdge-.012,.009);
  float channel = ridge(drift+.009*sin(27.*x)+.005*blocks,.0035+pixel)
                * (1.-smoothstep(.12,.33,abs(x+.069)))*(1.-smoothstep(.001,.005,pixel));
  float floorHeight = .0019*plains+.0011*hills+.0009*blocks-.0075-.0014*channel;
  height = mix(height, floorHeight+.16*height, floorIce)+.0016*bench;
  float tone = 1.+.55*plains+.33*hills+.20*blocks+.13*grit+.09*grain;
  tone = mix(tone,.96+.24*hills+.19*blocks+.11*grit-.13*channel,floorIce);
  vec3 albedo = vec3(.415,.430,.429)*(tone+.08*bench);
`;

const umbrielSurface = /* glsl */ `
  // The unusually reflective material is confined to Wunda's floor.
  // The annulus has its own irregular edge, not an emissive raised rim.
  float d = length(p-axis)/extent + .038*blocks+.021*grit;
  float basin = 1.-smoothstep(.56,.99,d);
  float rim = ridge(d-1.,.21);
  float deposit = ridge(d-.68+.082*hills+.052*blocks,.19+.064*hills);
  deposit *= smoothstep(.07,.65,.47+.53*plains+.71*hills+.38*blocks+.26*grit);
  height *= 1.-.77*basin;
  height += extent*(.039*rim-.101*basin+.019*ridge(d,.32));
  float tone = 1.+.35*plains+.25*hills+.17*blocks+.09*grit+.05*grain;
  vec3 albedo = vec3(.137,.132,.129)*(tone-.17*basin+.073*rim);
  albedo += vec3(.32,.32,.30)*deposit;
`;

function makeGlobe(radius, reliefNormalGLSL, id, feature, extent, surface) {
  const material = new THREE.ShaderMaterial({
    extensions: { derivatives: true },
    uniforms: { uLight: { value: new THREE.Vector3(1, 0, 0) }, uIceMode: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vBody, vNormal, vEye;
      void main() {
        vec4 world = modelMatrix * vec4(position,1.);
        vBody = normalize(position);
        vNormal = mat3(modelMatrix) * normal;
        vEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vBody, vNormal, vEye;
      uniform vec3 uLight;
      ${iceObservationGLSL}
      const vec3 axis = vec3(${feature.axis.join(', ')});
      const float extent = ${extent.toFixed(8)};
      ${sphereNoiseGLSL}
      ${reliefNormalGLSL}
      float ridge(float x, float w) { return 1.-smoothstep(0.,w,abs(x)); }

      // Craters on old terrain. Keep the entire eroded rim (>1 radius)
      // inside each cell. Fade by projected radius before slopes alias.
      float impact(vec3 p, float rate, float pixel, float wear) {
        vec3 q = p*rate + vec3(.49,3.87,5.32);
        vec3 cell = floor(q);
        float r = .19+.17*worldHash(cell);
        float visible = 1.-smoothstep(.09,.36,pixel*rate/r);
        if (visible <= 0.) return 0.;
        vec3 seed = fract(cell*vec3(.11369,.13787,.1031));
        seed += dot(seed,seed.yzx+31.41);
        vec3 jitter = fract((seed.xxy+seed.yzz)*seed.zyx)-.5;
        vec3 offset = (fract(q)-.5-jitter*(1.-2.74*r))/r;
        float cut = 1.-smoothstep(.4,.98,abs(dot(offset,p)));
        float d = length(offset)+wear;
        float bowl = 1.-smoothstep(.27,.96,d);
        float rim = ridge(d-.97,.27);
        return (.051*rim-.155*bowl)*r/rate*cut*visible;
      }
      void main() {
        vec3 p = normalize(vBody), N = normalize(vNormal), L = normalize(uLight);
        float pixel = max(length(dFdx(p)),length(dFdy(p)));
        float eye = max(0.,dot(N,normalize(vEye)));
        float mu = dot(N,L);
        // Different lithologies must not share the same crater coordinates.
        vec3 q = ${id === 'ariel' ? 'p' : 'p.zxy'};
        float plains = field3(q*5.2)-.5;
        float hills = field3(q*16.3)-.5;
        float blocks = field3(q*55.)-.5;
        float grit = (field3(q*137.)-.5)*(1.-smoothstep(.002,.007,pixel));
        float grain = (field3(q*401.)-.5)*(1.-smoothstep(.0007,.0024,pixel));
        float wear = .089*blocks+.065*grit+.038*grain;
        float height = .009*plains+.0038*hills+.0019*blocks+.00076*grit+.0003*grain;
        height += impact(q,6.6,pixel,wear) + impact(q,10.9,pixel,wear)
                + impact(q,18.2,pixel,wear) + impact(q,30.4,pixel,wear)
                + impact(q,51.,pixel,wear) + impact(q,86.,pixel,wear);
        ${id === 'umbriel' ? 'height += impact(q,3.6,pixel,wear)+impact(q,4.9,pixel,wear);' : ''}
        ${surface}
        vec3 face = reliefNormal(N,height,smoothstep(.045,.2,eye));
        float sun = max(0.,dot(face,L))*smoothstep(-.018,.061,mu);
        gl_FragColor = vec4(albedo*(vec3(.010,.014,.022)+.074*max(0.,mu)+.85*sun),1.);
        gl_FragColor.rgb = iceObservation(gl_FragColor.rgb, albedo, N, face, eye);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 88, 60), material);
  globe.userData.uranianTerrain = id;
  return globe;
}

export function makeNaturalArielGlobe(radius, reliefNormalGLSL) {
  // Half the angular span projected onto the local tangent.
  const extent = Math.sin(KACHINA.span/(2*KACHINA.radius));
  return makeGlobe(radius, reliefNormalGLSL, 'ariel', KACHINA, extent, arielSurface);
}

export function makeNaturalUmbrielGlobe(radius, reliefNormalGLSL) {
  // The impact distance is a chord, not a tangent coordinate.
  const extent = 2*Math.sin(WUNDA.span/(4*WUNDA.radius));
  return makeGlobe(radius, reliefNormalGLSL, 'umbriel', WUNDA, extent, umbrielSurface);
}
