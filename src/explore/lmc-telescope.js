// Large Magellanic Cloud: an asymmetric stellar dwarf, not a remnant.
// ESA Gaia's population/density maps and Roman's infrared view inform
// morphology only. The projected orientation, colours and individual
// knots below are illustrative, not astrometry or a photometric image.
import * as THREE from 'three';

export const LMC_TELESCOPE_PROFILE = 10;

export function createLmcTelescopeMaterial(vertexShader) {
  return new THREE.ShaderMaterial({
    uniforms: { uObservationCompare: { value: false } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform bool uObservationCompare;
      varying vec2 vUv;
      float grain(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float field(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),mix(grain(i+vec2(0.,1.)),grain(i+1.),f.x),f.y);
      }
      float clouds(vec2 p){
        return .58*field(p)+.28*field(2.27*p+7.1)+.14*field(4.59*p-8.2);
      }
      float gauss(vec2 p){ return exp(-dot(p,p)); }
      vec3 stellarKnots(vec2 p, float freq, float density, float phase) {
        vec2 j=p*freq;
        vec2 i=floor(j);
        float seed=grain(i+phase);
        vec2 c=.5+(vec2(grain(i+17.2+phase),grain(i-8.6+phase))-.5)*.51;
        float variable=grain(i-3.4+phase);
        float sz=mix(.047,.113,variable*variable);
        float px=length(fwidth(j))*.46;
        float d=length(fract(j)-c) / max(sz,px);
        float resolved=1.-smoothstep(.4,1.35,px);
        float mask=step(1.-density,seed)*resolved*min(1.,sz*sz/max(px*px,.002));
        vec3 spec=mix(vec3(.73,.80,1.1),vec3(1.06,.84,.58),variable);
        return spec*mask*exp(-d*d*1.8)*(.21+.74*variable)*(.33+.67*seed);
      }
      // NGC 2070 is an off-bar star-formation complex, not the galaxy centre.
      // Its offset here is illustrative; no relationship to the simulated sky axes is claimed.
      vec3 doradusGlow(vec2 p) {
        vec2 q=(p-vec2(.40,.26))*vec2(11.9,10.5);
        float fiber=clouds(q*3.3+4.4);
        float w=length(q+vec2(sin(q.y*2.5),cos(q.x*1.4))*.14);
        float curls=gauss(vec2(w*1.04,0.))*smoothstep(.32,.78,fiber);
        float pillar=gauss((q-vec2(.32,-.14))*vec2(2.45,3.));
        float cold=gauss((q+vec2(.40,-.27))*1.16)*smoothstep(.28,.77,fiber);
        return curls*vec3(.99,.24,.42)*1.36 + pillar*vec3(1.02,.72,.79)*.87
          + cold*vec3(.39,.41,.87)*.64;
      }
      void main() {
        vec2 p=vUv;
        float r=length(p);
        if(r>=1.) discard;
        vec2 q=mat2(.93358,.35837,-.35837,.93358)*p;
        float co=clouds(q*4.4+5.5);
        vec2 d=q-vec2(-.035,-.067);
        d.y+=.12*d.x*d.x-.039*(co-.5);
        float diskR=length(d*vec2(.99,1.60));
        float edge=.83+.23*(co-.5)+.105*d.x;
        float halo=gauss(d*vec2(1.73,2.60))*(1.-smoothstep(.43,edge,diskR));
        float warp=.028*sin(d.x*4.5)+.016*(co-.5);
        vec2 b=vec2(d.x+.039,d.y-warp+.015);
        float broadBar=gauss(b*vec2(2.12,6.7));
        float denseBar=gauss(b*vec2(2.86,15.3))*(.67+.33*clouds(b*12.5+.8));
        float theta=atan(d.y*1.48,d.x);
        float winding=atan(sin(theta-2.34+3.4*diskR),cos(theta-2.34+3.4*diskR));
        float arc=gauss(vec2(winding*1.37,(diskR-.46)*4.3))
          *smoothstep(.14,.34,diskR)*(1.-smoothstep(.49,.83,diskR));
        float cloud=clouds(q*13.+vec2(5.4,0.));
        float fragments=smoothstep(.37,.74,cloud)*(.76+.24*co);
        float channel=clouds(vec2(d.x*14.-d.y*8.,d.y*37.)+14.);
        float shadow=smoothstep(.40,.73,channel)*(.37+.63*fragments);
        float cloudPatch=gauss((q-vec2(.22,.21))*vec2(3.0,5.4))*.36
          + gauss((q+vec2(.39,.17))*vec2(6.4,5.6))*.20;
        vec3 stars=stellarKnots(q,71.,min(.82,halo*.47+broadBar*.40+arc*.24),1.3);
        stars+=stellarKnots(q+vec2(.32,.41),122.,min(.75,halo*.56+broadBar*.18),4.8)*.45;
        vec3 blue=(halo*(.12+.18*fragments)+.58*arc*fragments+cloudPatch*fragments)*vec3(.39,.53,1.06);
        vec3 cream=(broadBar*.31+denseBar*.17)*(1.-shadow*.62)*vec3(.91,.74,.56);
        float rose=pow(fragments,2.3)*(arc*.29+cloudPatch*.22);
        vec3 gas=vec3(.94,.29,.48)*rose+doradusGlow(q);
        float envelope=1.-smoothstep(.79,.99,r);
        vec3 color=(blue*(1.-shadow*.54)+cream+stars+gas)*envelope;
        if (uObservationCompare) {
          // Gaia-like density display: a broad stellar bar, a diffuse halo
          // and traced arm, not the ionized-gas brightness of 30 Doradus.
          float outer = gauss(vec2(winding*2.08,(diskR-.67)*7.8))
                        * (1.-smoothstep(.67,.92,diskR)) * smoothstep(.36,.53,diskR);
          float background = gauss(d*vec2(1.57,2.55)) * (1.-smoothstep(.57,.92,diskR));
          float pockets = .57 + .43*clouds(d*vec2(37.,49.)+9.);
          float density = (.29*broadBar + .43*denseBar)*(.83+.17*pockets)
                        + (.26*arc + .15*outer)*pockets + .075*background + .045*halo;
          float scaled = log(1.+5.1*density)/log(6.1);
          vec3 densityColor = mix(vec3(.13,.26,.63),vec3(1.03,.80,.52),
                                  smoothstep(.12,.78,scaled));
          color = (densityColor * (.62*scaled) + .92*stars
                 + vec3(.16,.25,.55)*outer*.057) * envelope;
        }
        // Additive blending weights RGB by alpha. Keep line brightness but
        // decay the pure black margin, with no glowing circular boundary.
        gl_FragColor=vec4(color, envelope);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
