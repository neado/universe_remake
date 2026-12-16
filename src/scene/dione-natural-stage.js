import * as THREE from 'three';
import { iceObservationGLSL } from './ice-observation.js';

// Cassini PIA18327: the bright wisps are exposed walls among fractures,
// not luminous trails. Presentation direction only, not a measured location.
export const WISP_AXIS = Object.freeze([-.240422, .940054, .241858]);

export function makeNaturalDioneGlobe(radius) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(1, 0, 0) }, uIceMode: { value: 0 } },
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
      varying vec3 vHome, vNormal, vEye;
      uniform vec3 uLight;
      ${iceObservationGLSL}
      const vec3 axis = vec3(${WISP_AXIS.join(', ')});
      float hash(vec3 p) {
        p = fract(p * vec3(.1031,.11369,.13787));
        p += dot(p,p.yzx + 33.33);
        return fract((p.x+p.y)*p.z);
      }
      float ice(vec3 p) {
        vec3 b = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        vec4 lower = vec4(hash(b),hash(b+vec3(1,0,0)),hash(b+vec3(0,1,0)),hash(b+vec3(1,1,0)));
        b.z += 1.;
        vec4 upper = vec4(hash(b),hash(b+vec3(1,0,0)),hash(b+vec3(0,1,0)),hash(b+vec3(1,1,0)));
        vec4 h = mix(lower,upper,f.z);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y)-.5;
      }

      // Eroded bowl, terraced rim and a lower central peak. Only consume
      // cells intersecting the sphere; the rim dies before each cell edge.
      float crater(float d) {
        float floorIce = smoothstep(.36,.97,d);
        float rim = smoothstep(.73,.96,d)*(1.-smoothstep(.96,1.29,d));
        return -.137*(1.-floorIce) + .065*rim + .036*(1.-smoothstep(.05,.24,d));
      }
      float impacts(vec3 p, float scale, float pixel, float wear) {
        float fade = 1.-smoothstep(.04,.17,scale*pixel);
        if (fade <= 0.) return 0.;
        vec3 q = p*scale + vec3(17.8,4.7,23.1);
        vec3 cell = floor(q);
        float r = .143 + .212*hash(cell);
        vec3 h = fract(cell * vec3(.11369,.13787,.1031));
        h += dot(h,h.yzx + 19.19);
        vec3 offset = fract((h.xxy+h.yzz)*h.zyx)-.5;
        vec3 delta = fract(q) - .5 - offset*(1.-2.8*r);
        float d = length(delta)/r;
        float depth = 1.-smoothstep(.35,1.,abs(dot(delta,p))/r);
        return fade*depth*crater(d+wear)*r/scale;
      }

      // Cross-section of a subsided strip: lower interior, narrow reflective
      // faces at its edges. Filter the walls as they approach subpixel width.
      vec3 fault(float offset, float span, float pixel) {
        float edge = abs(offset)-span;
        float width = .48*span + .48*pixel;
        float floorIce = 1.-smoothstep(-width,width,edge);
        // One side exposes fresher ice; the worn, opposite slope stays dull.
        float exposure = mix(1.,.17,smoothstep(-width,width,offset));
        float wall = exposure*(1.-smoothstep(0.,1.6*width,abs(edge)));
        float visible = span/(span+pixel);
        return vec3(-floorIce*.32*span, wall, floorIce)*visible;
      }

      void main() {
        vec3 p = normalize(vHome), N = normalize(vNormal), L = normalize(uLight);
        float pixel = max(length(dFdx(p)),length(dFdy(p)));
        float incidence = dot(N,L), gaze = max(0.,dot(N,normalize(vEye)));
        float plains = ice(p*4.8), hills = ice(p*16.1), broken = ice(p*48.);
        float chips = ice(p*142.)*(1.-smoothstep(.002,.007,pixel));
        float grain = ice(p*386.)*(1.-smoothstep(.0007,.0026,pixel));
        float wear = .085*broken+.061*chips+.031*grain;
        float height = .006*plains + .003*hills + .0016*broken + .00061*chips + .00020*grain;
        height += impacts(p,4.2,pixel,wear) + impacts(p,6.8,pixel,wear)
                + impacts(p,11.5,pixel,wear) + impacts(p,19.3,pixel,wear)
                + impacts(p,33.8,pixel,wear) + impacts(p,57.7,pixel,wear)
                + impacts(p,94.6,pixel,wear) + impacts(p,157.,pixel,wear);

        // A single fractured province, with long converging strands and a
        // shorter crossing set cutting older crater rims. Never mirror it.
        vec3 across = normalize(cross(vec3(.369273,.319011,-.872851),axis));
        vec3 along = cross(axis,across);
        float x = dot(p,across), y = dot(p,along);
        float region = smoothstep(.59,.91,dot(p,axis));
        float rubble = .016*hills+.009*broken+.004*chips+.0015*grain;
        float s = .76*x+.65*y;
        float t = .76*y-.65*x + .23*s*s + .027*sin(8.*s) + rubble;
        float w = .0057+.004*broken+.0025*hills;
        vec3 chasms = fault(t,w,pixel);
        chasms += fault(t-.019-.19*(s+.23)*(s+.23)+.017*hills,w*.73,pixel)
                * smoothstep(-.55,-.21,s);
        chasms += fault(-t-.054+.115*s-.018*sin(7.*s)-.028*hills,w*.54,pixel)
                * (1.-smoothstep(-.03,.36,s));
        chasms += fault(t+.027+.23*s+.025*plains,w*.46,pixel)
                * smoothstep(-.09,.14,s);
        float oblique = .31*x+.95*y+.22*x*x+.102-.027*plains-.76*rubble;
        chasms += fault(-oblique,w*.67,pixel)*(1.-smoothstep(.14,.48,abs(x-.09)));
        chasms += fault(oblique-.032+.13*x+.024*hills,w*.45,pixel)
                * (1.-smoothstep(.18,.43,abs(x-.22)));
        chasms *= region*smoothstep(-.30,.18,broken+.36*hills+.35*chips);
        height += chasms.x;

        // Convert local relief to a world-space normal for the stage sun.
        vec3 dx = dFdx(N), dy = dFdy(N), sx = cross(dy,N), sy = cross(N,dx);
        float area = dot(dx,sx);
        vec3 slope = (dFdx(height)*sx+dFdy(height)*sy)*sign(area);
        slope *= smoothstep(.03,.18,gaze)/max(abs(area),1.e-10);
        vec3 face = normalize(N-slope*inversesqrt(1.+.50*dot(slope,slope)));
        float mu = max(0.,dot(face,L));
        float light = .81*mix(mu,min(1.,2.*mu/max(.25,mu+gaze+.18)),.15)*smoothstep(-.025,.085,incidence);
        float value = .54+.68*plains+.39*hills+.25*broken+.16*chips+.10*grain-.19*region;
        vec3 color = mix(vec3(.15,.17,.195),vec3(.60,.62,.63),clamp(value,0.,1.));
        color *= 1.-.25*min(1.,chasms.z);
        color = mix(color,vec3(.83,.86,.90),min(1.,chasms.y));
        gl_FragColor = vec4(color*(vec3(.012,.016,.024)+light+.045*max(0.,incidence)),1.);
        gl_FragColor.rgb = iceObservation(gl_FragColor.rgb, color, N, face, gaze);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 88, 60), material);
  mesh.userData.naturalDioneTerrain = true;
  return mesh;
}
