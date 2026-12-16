import { ShaderMaterial } from 'three';

// Presentation axes for a Pharos-scale depression. Neither the chosen
// coordinates nor the colour variations constitute Voyager cartography.
export const PROTEUS_SAMPLE_KM = 8;
const LONG_RADIUS_KM = 218; // JPL NAIF PCK 11, BODY808_RADII
const SHELL = PROTEUS_SAMPLE_KM / LONG_RADIUS_KM;

// Leave the established mesh, limb and flight envelope untouched. Reuse
// the factory's sun and tint uniforms so the orbital stage drives this pass.
export function installProteusObservation(globe) {
  const source = globe.material;
  globe.material = new ShaderMaterial({
    name: 'Proteus orbital comparison',
    uniforms: {
      uLight: source.uniforms.uLight,
      uTint: source.uniforms.uTint,
      uScale: { value: 1 / globe.geometry.parameters.radius },
      uProteusVoyager: { value: 0 },
    },
    extensions: { derivatives: true },
    vertexShader: /* glsl */ `
      uniform float uScale;
      varying vec3 vLocal, vNormal, vRelative, vEye;
      varying vec2 vImage;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vLocal = position * uScale;
        vRelative = mat3(modelMatrix) * vLocal;
        vImage = (mat3(viewMatrix) * vRelative).xy;
        vNormal = mat3(modelMatrix) * normal;
        vEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform mat4 modelMatrix;
      uniform vec3 uLight, uTint;
      uniform int uProteusVoyager;
      varying vec3 vLocal, vNormal, vRelative, vEye;
      varying vec2 vImage;

      float square(float a) { return a*a; }
      float hash(vec3 p) {
        p = fract(p * vec3(.1031,.11369,.13787));
        p += dot(p,p.yzx+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float field(vec3 p) {
        vec3 i=floor(p), f=fract(p);
        f = f*f*(3.-2.*f);
        const vec3 x = vec3(1.,0.,0.), y = vec3(0.,1.,0.), z = vec3(0.,0.,1.);
        return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
          mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z) - .5;
      }

      vec2 pits(vec3 p, float scale, float px, float aged) {
        vec3 q=p*scale;
        float s=hash(floor(q));
        float r=.13+.162*fract(s*31.8);
        vec3 c=.5+(fract(s*vec3(61.,29.,17.))-.5)*.22;
        float d=length(fract(q)-c)/r*(1.+.11*aged);
        float wear=.35+.65*fract(s*17.9);
        float visible=1.-smoothstep(.18,.92,px*scale/r);
        float rim=exp(-square((d-.86)/.153)) * (1.-smoothstep(.94,1.12,d));
        float bowl=1.-smoothstep(.31,.95,d);
        return vec2(.19*rim-.15*bowl, r/scale*(.12*rim-.35*bowl)) * visible * wear;
      }

      // Angular span ~255 km on a ~209 km mean-radius body. The depth in
      // units of radius is used for a shading slope, not a terrain mesh.
      const vec3 basinAxis=vec3(-.61988,.48148,.61988);
      vec2 basin(vec3 p, float broad, float grit) {
        float angular = length(p-basinAxis);
        float d = angular / .602 + .090*broad + .021*grit;
        float lipRange = (d-.96) / .146;
        float lip = exp(-square(lipRange));
        float floorEdge = clamp((d-.39)/.56,0.,1.);
        float floorBowl = 1. - floorEdge*floorEdge*(3.-2.*floorEdge);
        float dh = (.056*6.*floorEdge*(1.-floorEdge)/.56
            - .010*2.*lipRange*lip/.146)/.602;
        return vec2(.098*lip-.20*floorBowl, dh);
      }

      void main() {
        const float sampleScale = ${SHELL.toFixed(8)};
        vec3 view = normalize(vEye);
        vec3 worldN = normalize(vNormal);
        vec3 local = normalize(vLocal);
        float facing = clamp(dot(worldN,view),0.,1.);
        float footprint = max(length(dFdx(local)),length(dFdy(local)));

        // Illustrative orthographic image-plane cells. Recover the local
        // sample at a cell centre from surface gradients. Near the limb
        // the projection is ill-conditioned, so preserve a smooth outline.
        vec2 a = dFdx(vImage), b = dFdy(vImage);
        vec2 delta = (floor(vImage/sampleScale)+.5)*sampleScale - vImage;
        float det = a.x*b.y-a.y*b.x;
        vec2 offset = vec2(b.y*delta.x-b.x*delta.y,a.x*delta.y-a.y*delta.x)
                      * sign(det) / max(1.e-12,abs(det));
        vec3 shift = dFdx(local)*offset.x + dFdy(local)*offset.y;
        vec3 normalShift = dFdx(worldN)*offset.x + dFdy(worldN)*offset.y;
        float sampleWeight=smoothstep(.15,.46,facing);
        sampleWeight*=1.-smoothstep(.034,.063,footprint);
        sampleWeight*=min(1.,.15/max(.0001,length(shift)));
        vec3 p = uProteusVoyager == 1 ? normalize(local + sampleWeight*shift) : local;
        vec3 N = uProteusVoyager == 1 ? normalize(worldN + sampleWeight*normalShift) : worldN;
        float px = uProteusVoyager == 1 ? max(footprint,sampleScale) : footprint;

        float large = field(p*5.8 + 4.2);
        float weathered = field(p*17.2 + .71*large);
        float gravel = field(p*53. + 1.33*weathered) * (1.-smoothstep(.007,.023,px));
        float grit = field(p*149. - .73*gravel) * (1.-smoothstep(.002,.008,px));
        vec2 basinSignal = basin(p,large,gravel);
        vec3 rimDir = p-basinAxis;
        rimDir -= p * dot(rimDir,p);
        rimDir = rimDir / max(.025,length(p-basinAxis));
        vec3 basinNormal = normalize(N - mat3(modelMatrix)*rimDir*basinSignal.y);

        vec2 impact = pits(p+.7, 3.1, px, weathered);
        impact += pits(p.yzx+3.6, 6.6, px, gravel);
        impact += pits(p.zxy+.23, 13.8, px, grit);
        impact += pits(p.xyz+2.72, 28., px, grit);
        impact += pits(p.yxz-.41, 58., px, grit);
        impact *= .61+.39*smoothstep(.1,.66,length(p-basinAxis));

        vec3 surface = basinNormal;
        if (uProteusVoyager == 0) {
          float height = .014*large+.0072*weathered+.0029*gravel+.0011*grit+impact.y;
          vec3 dx=dFdx(vRelative), dy=dFdy(vRelative), sx=cross(dy,N), sy=cross(N,dx);
          float area=dot(dx,sx);
          vec3 slope=(dFdx(height)*sx+dFdy(height)*sy)*sign(area)/max(1.e-10,abs(area));
          surface=normalize(basinNormal - slope * (1.-smoothstep(.02,.066,footprint)));
        }

        vec3 albedo = uTint * (1.02 + .31*large + .19*weathered
                            + .20*gravel + .17*grit + basinSignal.x + impact.x);
        vec3 L = normalize(uLight);
        float mu=max(0.,dot(surface,L));
        float reflected=mix(mu, 2.*mu/max(.29,mu+facing+.16), .45)
                        * smoothstep(-.089,.145,dot(N,L));
        vec3 col=albedo*(vec3(.007,.008,.010)+reflected);
        // No instrument optics/exposure recreation. Only monochrome with
        // deliberately coarse sampling and an unchanged flight view.
        if (uProteusVoyager == 1) col=vec3(dot(col,vec3(.2126,.7152,.0722)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  source.dispose();
  globe.userData.proteusVoyagerObservation = true;
  return globe;
}
