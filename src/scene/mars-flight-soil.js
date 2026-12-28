import { marsTilesGLSL } from '../gallery/mars-detail.js';

// A fictional landing site at 72 W, 10 S. Rotate the route's great circle
// through the site, 20 degrees south of east. These are map coordinates,
// not a change to the entry integrator, solar ephemeris or collision mesh.
export const marsMapGLSL = /* glsl */ `
${marsTilesGLSL}
uniform sampler2D marsColor, marsDEM;
uniform float marsColorMix, marsDEMMix;
const float marsRadius=3389500.;
const float marsPi=3.14159265;
const vec2 marsAxis=vec2(.93969262,.34202014);
const vec2 marsSite=vec2(.98480775,-.17364818);
vec3 marsFrame(vec3 local) {
  float east=dot(local.yz,vec2(marsAxis.x,-marsAxis.y));
  float south=dot(local.yz,marsAxis.yx);
  return vec3(local.x*marsSite.x+south*marsSite.y,
              east,local.x*marsSite.y-south*marsSite.x);
}
vec2 marsUV(vec2 p, out vec2 course) {
  vec2 angle=p/marsRadius, c=cos(angle), s=sin(angle);
  vec3 q=marsFrame(vec3(c.x*c.y,c.x*s.y,s.x));
  vec3 along=marsFrame(vec3(-s.y,c.y,0.));
  vec3 east=vec3(-q.y,q.x,0.)/max(.00001,length(q.xy));
  course=vec2(dot(along,east),dot(along,cross(q,east)));
  return vec2(288./360.+atan(q.y,q.x)/(2.*marsPi),.5+asin(clamp(q.z,-1.,1.))/marsPi);
}
float marsMetres(vec2 uv) {
  return dot(textureLod(marsDEM,uv,0.).rg,vec2(65280.,255.))-10000.;
}
// The four corridor tiles carry native Viking luminance. The gallery's
// sampler feathers their edges back to the global 0 E colour mosaic.
vec3 marsAlbedo(vec2 uv) {
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=floor(dx.x+.5);
  dy.x-=floor(dy.x+.5);
  vec3 mosaic=textureGrad(marsColor,uv,dx,dy).rgb;
  float dust=dot(mosaic,vec3(.70,.25,.05));
  dust=nativeDust(dust,1.,uv);
  vec3 tint=mix(vec3(.66,.46,.41),vec3(1.19,.472,.224),smoothstep(.13,.55,dust));
  tint=mix(tint,vec3(1.04,.98,.94),smoothstep(.42,.78,min(mosaic.g,mosaic.b)));
  return (.022+pow(dust,1.61))*tint;
}
`;

// The mesh uses +Z towards the approaching ship. At touchdown its centre is
// (0,7), whereas the trajectory arc is zero. Keep this map ahead of the
// ecosystem overlay so the station paths and ponds retain their own material.
export function installMarsSoil(material, maps) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ':mars-viking-soil';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    Object.assign(shader.uniforms, maps);
    shader.fragmentShader = marsMapGLSL + shader.fragmentShader.replace(
      '#include <alphamap_fragment>', /* glsl */ `
        vec2 marsP=vec2(groundPos.x,7.-groundPos.y);
        vec2 course;
        vec2 atlasUV=marsUV(marsP,course);
        vec3 regolith=marsAlbedo(atlasUV);
        float basin=marsDEMMix*(1.-smoothstep(-4500.,2100.,marsMetres(atlasUV)));
        vec2 wind=mat2(.91,.415,-.415,.91)*groundPos;
        // Keep the prevailing wind direction while avoiding long, evenly
        // spaced bands as the mapped ground grows across the low-altitude view.
        float seam=tFbm(wind*vec2(.24,.08),groundFootprint*.28);
        float sand=smoothstep(.34,.62,seam+.09*basin+.14*(macro-.5));
        float crest=sin(wind.x*19.+seam*11.+4.*detail)*tFilter(groundFootprint*3.66);
        float fleck=tNoise(wind*19.)-.5;
        float gritMask=tFilter(groundFootprint*19.);
        float seams=1.-smoothstep(.012,.13,abs(seam-.42));
        float rock=1.-sand;
        vec3 tone=regolith*mix(vec3(.56,.61,.69),vec3(1.03,.96,.86),sand);
        tone*=.78+.39*detail+.36*(macro-.42)+.09*crest*sand
              +(.58*fleck-.16*step(.28,fleck))*gritMask-.18*seams*rock;
        diffuseColor.rgb=mix(diffuseColor.rgb,tone,.74*marsColorMix);
        #include <alphamap_fragment>`);
  };
}
