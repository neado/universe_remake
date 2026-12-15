import * as THREE from 'three';
import { SOLAR_BODIES } from '../world-data.js';
import { sphereNoiseGLSL } from './exoplanet-surfaces.js';

const venus = SOLAR_BODIES.find(body => body.id === 'venus');
const TURN = 2 * Math.PI;
const UPPER_RATE = .061;
const MIDDLE_RATE = .027;

// Warp targets retain the catalog object. The surface launch path instead
// hands back a small visualBody: verify its enclosing record and Sol context.
// Do not infer the planet from a name, a colour or an ID alone.
export function usesVenusClouds(target, state = {}) {
  const body = target?.body ?? target;
  if (body?.id !== 'venus' || (target.id != null && target.id !== body.id)
      || body.procedural || target.procedural || state.procedural || state.scaleId === 7
      || state.systemSpec?.procedural || body.isMoon || target.isMoon || body.isStar || target.isStar
      || target.parentId != null || body.parentId != null
      || (target.isMoon == null && state.selectedMoon)
      || [target.systemId, body.systemId, state.systemSpec?.id, state.selectedSystemId]
          .some(id => id != null && id !== 'sol')) return false;
  const planets = state.systemSpec?.planets;
  if (planets != null && (!Array.isArray(planets) || planets.find(p => p?.id === 'venus') !== venus)) return false;
  if (body === venus) return true;
  const source = state.surfaceTarget;
  return target === body && source?.visualBody === body && source.id === 'venus'
    && source.procedural === false && !source.isMoon && !source.isStar && source.parentId == null
    && (source.systemId == null || source.systemId === 'sol')
    && !state.systemSpec && !state.currentPlanetSpec && state.selectedPlanet === 'venus'
    && body.kind === venus.kind && body.material === venus.material;
}

// One opaque, direction-sampled optical disk. Integrate forward scattering
// into the lit edge itself rather than adding a second hard-edged shell.
// All structure is illustrative; UV contrast is deliberately compressed.
export function makeVenusCloudGlobe(radius) {
  const flow = new THREE.Vector2(0, 0);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 80), new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(1, 0, 0) },
      uDetailLevel: { value: 1 },
      uFlow: { value: flow },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocal, vWorldN, vEye;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vLocal = normalize(position);
        vWorldN = normalize(mat3(modelMatrix) * normal);
        vEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      uniform float uDetailLevel;
      uniform vec2 uFlow;
      varying vec3 vLocal, vWorldN, vEye;
      ${sphereNoiseGLSL}

      vec3 drift(vec3 p, float phase, float shear) {
        float a = phase + shear*sin(phase);
        float c = cos(a), s = sin(a);
        vec2 lon = mat2(c,-s,s,c)*p.xz;
        return vec3(lon.x,p.y,lon.y);
      }
      float clouds(vec3 normal, float footprint) {
        // The upper veils travel independently of the broad cloud deck.
        // Layer motion is authored at viewing speed; altitude and winds
        // are not being measured or solved by the game.
        float zone = 1.-smoothstep(.27,.9,abs(normal.y));
        vec3 p = drift(normal,uFlow.y,.49*zone);
        vec3 upper = drift(normal,uFlow.x,.25*zone);
        // A horizontal travelling-wave motif. The small bend is different
        // in each hemisphere. Longitude is never unwrapped at the seam.
        float warp = field3(p*3.3 + 3.8) - .5;
        float fineWarp = field3(upper*10.2 - vec3(.4,1.3,.7)) - .5;
        float lat = p.y + warp*.085 + fineWarp*.025;
        float polar = smoothstep(.68, .97, abs(lat));
        float curl = lat*lat*(2.38 + .33*p.x) + lat*.35 + .31*warp + .085*fineWarp;
        float c = cos(curl), s = sin(curl);
        vec2 arc = mat2(c,-s,s,c)*p.xz;
        float offset = (arc.x*.88 + arc.y*.48) + .12*warp;
        float arm = abs(lat) - .19 - .28*offset;
        float fork = exp(-arm*arm*95.) * (1.-polar);
        float core = field3(vec3(arc.x*2.3,lat*7.,arc.y*2.3) + 6.3) - .5;
        vec3 streak = vec3(arc.x, lat + .091*core + .042*warp + .075*arc.x*arc.y, arc.y);
        // Blend light scattered in the cloud tops with broad shapes
        // carried by the layer below, not a see-through ground.
        vec3 tuft = vec3(upper.x+.19*upper.y,streak.y+.08*upper.x,upper.z-.17*upper.y);
        float ribbon = field3(tuft*vec3(6.,35.,6.) + 4.2) - .5;
        float textureMix = .34*core + .35*ribbon + .18*warp;
        float waves = field3(upper*19. + core*1.66 + ribbon*.59) - .5;
        tuft.y += .016*waves + .014*ribbon;
        if (uDetailLevel > .25) {
          float filament = field3(tuft*vec3(18.,103.,18.) + ribbon*.72) - .5;
          textureMix += .25*filament*(1.-smoothstep(.003,.012,footprint));
          if (uDetailLevel > .75) {
            float wisp = field3(tuft*vec3(58.,257.,58.) + filament*1.13) - .5;
            textureMix += .135*wisp*(1.-smoothstep(.001,.005,footprint));
          }
        }
        return clamp(.62 + textureMix*(1.-.60*polar) - .30*fork + .14*polar + .05*waves, 0., 1.);
      }

      void main() {
        vec3 p = normalize(vLocal), n = normalize(vWorldN);
        vec3 eye = normalize(vEye), sun = normalize(uLight);
        float mu = dot(n,sun);
        float facing = clamp(dot(n,eye),0.,1.);
        float edge = 1.-facing;
        float footprint = length(fwidth(p));
        float deck = clouds(p,footprint);
        vec3 opaque = mix(vec3(.414,.322,.202), vec3(1.,.966,.802), deck);
        float lit = smoothstep(-.095,.18,mu);
        float twilight = exp(-135.*mu*mu);
        float direct = pow(.5*(mu+sqrt(mu*mu+.004)),.73) * smoothstep(-.21,.04,mu);
        float day = (.105*lit + .90*direct)*(.55 + .45*sqrt(facing));
        vec3 radiance = opaque*day + vec3(.037,.023,.013)*twilight;
        // A narrow warm crescent with no luminous ring on the far night.
        float forward = pow(max(0.,-dot(sun,eye)),3.);
        float edgeLight = pow(edge,6.2)*smoothstep(-.097,.22,mu);
        float warmSliver = pow(edge,13.)*smoothstep(-.14,.058,mu)
                 *(1.-smoothstep(.18,.52,mu))*pow(forward,2.2);
        radiance += vec3(1.,.895,.71)*edgeLight*(.36+.48*forward)
                    +vec3(1.,.851,.633)*warmSliver*(.53+.22*deck);
        gl_FragColor = vec4(radiance + vec3(.0021,.0018,.0017),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  globe.userData.venusCloudDeck = true;
  globe.userData.updateVenusClouds = (dt, reduceEffects) => {
    if (reduceEffects || !Number.isFinite(dt) || dt <= 0) return;
    flow.x = (flow.x + UPPER_RATE*dt) % TURN;
    flow.y = (flow.y + MIDDLE_RATE*dt) % TURN;
  };
  return globe;
}
