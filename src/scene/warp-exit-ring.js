import * as THREE from 'three';
import { createWaveSparks } from './warp-wave-sparks.js';
import { createSignatureUniforms } from './warp-signatures.js';

// Coordinates in half-viewport heights. A circular crest stays circular in
// portrait, through camera FOV changes and as the camera pans to the target.
export function createWarpExitRing() {
  const uniforms = {
    ...createSignatureUniforms(), uProgress:{value:0}, uTime:{value:0},
    uAspect:{value:1}, uFront:{value:0}, uStrength:{value:1}, uTurn:{value:0},
  };
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, depthTest:false, toneMapped:false,
    vertexShader: `
      uniform float uAspect;
      varying vec2 vEye;
      void main(){
        vEye = position.xy*vec2(uAspect,1.);
        gl_Position = vec4(position.xy,0.,1.);
      }
    `,
    fragmentShader: `
      uniform float uProgress,uFront,uStrength,uTurn,uLobes;
      uniform vec3 uTonesA,uTonesB;
      uniform vec4 uFlow;
      varying vec2 vEye;

      void main(){
        float r = length(vEye);
        float d = r-uFront;
        float aa = max(.0015,fwidth(r));
        float lag = .026+uFront*.115;
        if (d>.19 || d< -lag*2.3-.08) discard;
        float angle = atan(vEye.y,vEye.x) - uTurn;
        float family = uFlow.x;
        float crest = .5+.5*cos(angle*uLobes);
        float knots = pow(crest,12.);
        float twin = pow(abs(cos(angle)),16.);
        float flick = sin(angle*32.+uProgress*21.+1.3*sin(angle*17.));
        float trail = 1.+.052*flick+.18*sin(angle*uLobes+uProgress*7.);
        float strength = .75+.25*crest;
        float spill = 0.;
        if (family == 6.) {
          // Opposed cones keep sweeping after the ship has stopped.
          twin = pow(abs(cos(angle-.5*d)),64.);
          // Cool the poles inside the shaded annulus so neither lobe ends
          // in a hard arc, even during the compact ignition phase.
          spill = 1.52*twin*exp(-abs(d)*12.)*(1.-smoothstep(.043,.18,abs(d)));
          trail += .6*twin;
          strength = .44+.56*pow(crest,3.);
        } else if (family == 7. || family == 8. || family == 3.) {
          // A broken, stepped return from collector rows and gate facets.
          float slot = smoothstep(.1,.16,crest);
          strength = .34+.66*slot;
          trail = .73+.4*slot+.24*cos(angle*uLobes);
          spill = .7*slot*exp(-abs(d-.026)*180.);
        } else if (family == 5. || family == 2.) {
          float arm = pow(abs(cos(angle+uFlow.y*d*4.2)),6.);
          trail += .46*arm;
          spill = .79*arm*exp(-abs(d+.032)*18.);
        } else if (family == 12. || family == 10. || family == 4.) {
          trail += .24*sin(7.*angle+2.4*sin(3.*angle+uProgress*7.));
          spill = .38*exp(-abs(d+.05+.008*flick)*66.);
        }
        float size = .003+.0025*knots;
        float core = 1.-smoothstep(size,size+aa*1.55,abs(d));
        float pressure = exp(-abs(d)*67.);
        float air = exp(-abs(d-.006)*23.);
        float filament = (.54+.46*crest)*(.84+.16*flick);
        // A luminous leading edge, a narrow dark trough, then a separate
        // return wave and diffracted ripples in the space between them.
        float wake = d + lag*trail;
        float echo = exp(-abs(wake)*118.)*filament;
        float echo2 = exp(-abs(d+lag*1.74)*146.)*knots;
        float flare = exp(-abs(d)*40.)*(knots*.72+twin*.76)+spill;
        float trough = exp(-abs(d+.033)*66.);
        float lane = .5+.5*cos(angle+uFlow.y*d*10.);
        vec3 glow = mix(uTonesB,uTonesA,lane);
        vec3 reverse = mix(uTonesA,uTonesB,lane);
        vec3 silver = vec3(.9,.95,1.);
        float light = (core*.83 + pressure*.48)*strength + flare + air*(.12+.16*crest);
        vec3 energy = silver*((.79*core+.14*pressure)*strength+.28*flare)
                    + glow*(.43*pressure*strength+.89*flare+air*(.12+.16*crest))
                    + reverse*(.78*echo+.43*echo2);
        float envelope = smoothstep(0.,.072,uProgress)*(1.-smoothstep(.66,.99,uProgress));
        float alpha = min(.96,light+.55*echo+.32*echo2+.24*trough);
        vec3 col = energy/max(.02,alpha);
        gl_FragColor = vec4(col,alpha*envelope*uStrength);
      }
    `,
  }));
  ring.name = 'WarpExitFront';
  ring.renderOrder = 1000;
  ring.frustumCulled = false;
  ring.add(createWaveSparks(uniforms));
  ring.visible = false;
  return ring;
}

// Continue the angular phase of the last pair of energy packets on release.
export function advanceExitRing(ring, progress, aspect, field, local=false) {
  ring.visible = progress>0 && progress<1;
  if (!ring.visible) return;
  const u = ring.material.uniforms;
  u.uFlow.value.copy(field.uFlow.value);
  u.uTonesA.value.copy(field.uTonesA.value);
  u.uTonesB.value.copy(field.uTonesB.value);
  u.uLobes.value = field.uLobes.value;
  u.uAspect.value = aspect;
  // A short exposure bloom falls away as the target comes into focus.
  // Keep the optical front faint and omit the second bright debris burst.
  u.uStrength.value = (local ? .17 : .29) * (1 - progress) ** 1.6;
  u.uProgress.value = progress;
  u.uTime.value = field.uTravel.value;
  const {y:curl,z:axis} = field.uFlow.value;
  u.uTurn.value = axis + field.uRelease.value + progress*curl;
  const reach = Math.min(2.48, Math.hypot(aspect,1)+.18);
  u.uFront.value = .055 + reach * progress**1.34;
}

export function disposeExitRing(ring) {
  ring.traverse(part => {
    if (part.isInstancedMesh) part.dispose();
    part.geometry.dispose();
    part.material.dispose();
  });
}
