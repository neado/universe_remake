import * as THREE from 'three';
import { SOLAR_BODIES } from '../world-data.js';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';

const mercury = SOLAR_BODIES.find(body => body.id === 'mercury');

// Ordinary Sol selection and warp preserve the catalogue object. A pad launch
// instead returns the exact visualBody of the active, nonprocedural landing.
export function usesMercuryRelief(target, state = {}) {
  const body = target?.body ?? target;
  if (body?.id !== 'mercury' || (target.id != null && target.id !== body.id)
      || body.isMoon || target.isMoon || target.isStar || body.isStar
      || (target.isMoon == null && state.selectedMoon)
      || target.parentId != null || body.parentId != null
      || body.procedural || target.procedural || state.procedural || state.scaleId === 7
      || state.systemSpec?.procedural || state.systemSpec?.isSol === false
      || [body.systemId, target.systemId, state.systemSpec?.id, state.selectedSystemId]
        .some(id => id != null && id !== 'sol')) return false;
  const planets = state.systemSpec?.planets;
  if (planets != null && (!Array.isArray(planets) || planets.find(p => p?.id === 'mercury') !== mercury)) return false;
  if (body === mercury) return true;
  const source = state.surfaceTarget;
  return target === body && source?.visualBody === body && source.id === 'mercury'
    && source.procedural === false && !source.isMoon && !source.isStar && source.parentId == null
    && (source.systemId == null || source.systemId === 'sol')
    && !state.systemSpec && !state.currentPlanetSpec && state.selectedPlanet === 'mercury'
    && body.kind === mercury.kind && body.material === mercury.material;
}

// MDIS feature centres and nominal diameters. Orient the *map*, not the
// stage/camera, so Caloris is visible immediately. No ephemeris is implied.
export const CALORIS = Object.freeze({ latitude:31.5, east:162.7, diameterKm:1550 });
export const CUNNINGHAM = Object.freeze({ latitude:30.27, east:157.2, diameterKm:38 });
export const ATGET = Object.freeze({ latitude:25.59, east:166.7, diameterKm:100 });
export function mercuryLandmark({latitude, east, diameterKm}) {
  const lat = THREE.MathUtils.degToRad(latitude);
  const lon = THREE.MathUtils.degToRad(298 - east);
  return new THREE.Vector4(Math.cos(lon)*Math.cos(lat), Math.sin(lat), Math.sin(lon)*Math.cos(lat),
    2*Math.sin(diameterKm/(4*mercury.realRadiusKm)));
}
const feature = place => 'vec4(' + mercuryLandmark(place).toArray().map(n => n.toFixed(9)).join(',') + ')';

export function makeMercuryGlobe(radius, reliefNormalGLSL) {
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value:new THREE.Vector3(1,0,0) },
      uDetailLevel: { value:1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 localDir, localSun, eye;
      uniform vec3 uLight;
      void main() {
        localDir = normalize(position);
        mat3 frame = mat3(modelMatrix);
        localSun = normalize(uLight * frame);
        vec4 world = modelMatrix * vec4(position, 1.);
        eye = (cameraPosition - world.xyz) * frame;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uDetailLevel;
      varying vec3 localDir, localSun, eye;
      ${sphereNoiseGLSL}
      ${reliefNormalGLSL}
      const vec4 basin = ${feature(CALORIS)};
      const vec4 young = ${feature(CUNNINGHAM)};
      const vec4 dark = ${feature(ATGET)};

      // Intersect irregularly spaced impact spheres with the unit globe.
      // Every rim fades out before the nearest cell face. No UV/pole seams.
      // Analytic local gradients preserve narrow crater walls without the
      // checkerboard a pair of screen derivatives would produce near the limb.
      float slope(float a, float b, float d) {
        float t = clamp((d-a)/(b-a), 0., 1.);
        return 6.*t*(1.-t)/(b-a);
      }
      vec4 scars(vec3 p, float freq, float pixel) {
        vec3 u = p*freq;
        vec3 k = floor(u);
        float seed = worldHash(k);
        float r = mix(.125,.372,seed);
        vec3 jitter = vec3(worldHash(k + 12.3),worldHash(k + 6.7),worldHash(k - 5.8)) - .5;
        vec3 delta = fract(u) - .5 - jitter*(.99 - 2.*r);
        float d = length(delta)/r;
        float age = worldHash(k+21.9);
        float reflectance = worldHash(k+2.14);
        float width = min(.27, .10+.11*age+.42*pixel*freq/r);
        float wall = 1.-smoothstep(0., width, abs(d-.71));
        float floorMask = 1.-smoothstep(.39,.735,d);
        float rise = 1.-smoothstep(.84,1.,d);
        float profile = -.31*sign(d-.71)*slope(0.,width,abs(d-.71))
          + (1.-.48*age)*slope(.39,.735,d) - .40*slope(0.,.21,d);
        float dust = wall*(.2-.18*age) + (reflectance-.32)*.75*rise - .20*floorMask;
        float fade = (1.-smoothstep(.22,.82,pixel*freq/r)) * (1.-.6*age);
        return vec4(.095*profile*delta/max(.0001,length(delta)),dust)*fade;
      }

      void main() {
        vec3 p = normalize(localDir);
        float px = length(fwidth(p));
        float rolling = field3(p*6.2 + 2.1) - .5;
        float broken = field3(p*21. + rolling*1.24) - .5;
        float rough = field3(p*72. + 1.7*broken) - .5;
        float grit = (field3(p*212. + rough*1.2)-.5)*(1.-smoothstep(.0016,.006,px));
        float low = .72*rolling + .45*broken + .16*rough;
        float fleck = (field3(p*474.+1.7*grit)-.5)*(1.-smoothstep(.0006,.0037,px));
        float detail = smoothstep(.22,.8,uDetailLevel);

        // Lighter flooded plains overprinted by fewer recent craters.
        // The outer massifs are discontinuous rather than concentric decals.
        float d = length(p - basin.xyz) / basin.w + .12*broken + .046*rough + .017*grit;
        float plains = 1.-smoothstep(.82,1.03,d);
        float ridge = 1.-smoothstep(.005,.074,abs(d-.995));
        float apron = 1.-smoothstep(.01,.22,abs(d-1.05));
        float hills = ridge*(.38+.6*rough+.35*broken) + apron*(.12+rough+.31*grit);
        vec3 q = p + vec3(rough,grit,broken)*.0022;
        vec4 scars0 = scars(q,5.7,px) + scars(q.zxy + 1.42,12.3,px).yzxw;
        vec4 scars1 = scars(q + 2.72,23.2,px) + scars(q.yzx - 1.68,42.7,px).zxyw;
        if (uDetailLevel > .25) {
          scars1 += detail * (scars(p - .6,77.8,px) + scars(p.zxy + .4,137.5,px).yzxw);
        }
        vec4 craters = scars0*(1.-.87*plains) + scars1*(1.-.48*plains);
        float h = (.0044*low + .00145*rough + .00061*grit*detail + .00029*fleck*detail)*(1.-.52*plains)
            + .0026*hills - .00095*plains;
        float value = (.124+.125*low+.054*rough+.044*grit*detail+.032*fleck*detail)*(1.-.12*apron)
            + .058*plains + .064*hills + .138*craters.w;

        // Atget excavated dark material from beneath the volcanic fill.
        float ad = length(p-dark.xyz)/dark.w;
        float blanket = 1.-smoothstep(.9,2.45,ad+rough+.6*grit);
        float inner = 1.-smoothstep(.7,.98,ad);
        float crest = 1.-smoothstep(.0,.17,abs(ad-1.));
        h += .00052*crest - .00119*inner - .00038*blanket;
        value *= 1.-.29*blanket-.33*inner+.28*crest;

        // A single fresh crater with ragged, tapering bright ejecta. Sample
        // the local bearing vector (not atan) to avoid a discontinuous ray.
        vec3 impact = p - young.xyz;
        float dist = length(impact);
        float x = dist/young.w;
        vec3 radial = impact / max(dist, .0001) + vec3(rough,grit,fleck)*.084;
        float spray = field3(radial*7. + 1.8*impact) + .49*field3(radial*21. + 5.*impact);
        float tail = (1.-smoothstep(.8,16.,x)) * (1.-smoothstep(.001,.012,px));
        float rays = smoothstep(.72,1.2,spray + .34*rough+.32*grit) * tail*(.72+grit+.47*fleck);
        float rim = 1.-smoothstep(.0,.32,abs(x-.96));
        float bowl = 1.-smoothstep(.42,.93,x);
        float peak = 1.-smoothstep(.0,.30,x);
        float fall = 1.-smoothstep(.9,3.8,x);
        float focus = 1.-smoothstep(.002,.012,px);
        value += .176*rays + focus*(.18*rim + .083*fall - .137*bowl + .105*peak);
        h += focus*(.00011*rim-.00045*bowl+.00023*peak);

        vec3 relief = reliefNormal(p,h,.89);
        relief = normalize(relief - craters.xyz + p*dot(p,craters.xyz));
        vec3 L = normalize(localSun);
        float mu = max(0.,dot(relief,L));
        float facing = max(.09,dot(relief,normalize(eye)));
        float light = (.71*mu + .68*mu/(mu+facing)) * smoothstep(-.008,.034,dot(p,L));
        vec3 rock = vec3(1.,.951,.903) * max(value,.022);
        gl_FragColor = vec4(rock*(light+.001),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  globe.userData.mercuryRelief = true;
  return globe;
}
