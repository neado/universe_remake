// Circular, approximately equatorial topocentric model. Initial longitudes
// and demo site are illustrative; do not claim a UTC/landing-site ephemeris.
export const MARS_SKY_SOL_SECONDS = 420;
export const MARS_RADIUS_KM = 3389.5;
export const MARTIAN_MOONS = Object.freeze([
  Object.freeze({ radius: 11.08, orbit: 9375, hours: 7.6533, phase: -.49, tilt: .019 }),
  Object.freeze({ radius: 6.2, orbit: 23458, hours: 30.2983, phase: .90, tilt: .017 }),
]);
const TAU = 2 * Math.PI;
const SQ = x => x * x;
const smooth = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x-edge0)/(edge1-edge0)));
  return t*t*(3-2*t);
};

// Into a reused Vector4: local east, zenith, south, sin(angular radius).
// Leave the centre below the horizon when it sets; GLSL clips the visible limb.
export function setMartianMoonTopocentric(out, moon, seconds) {
  const angle = moon.phase + (Number.isFinite(seconds) ? seconds : 0) / MARS_SKY_SOL_SECONDS
    * TAU * (24.6229 / moon.hours - 1);
  const x = moon.orbit * Math.sin(angle);
  const y = moon.orbit * Math.cos(angle) - MARS_RADIUS_KM;
  const z = moon.orbit * moon.tilt * Math.cos(angle + .36);
  const d = Math.sqrt(SQ(x)+SQ(y)+SQ(z));
  // Game-map north is illustrative; keep an explicitly fixed yaw, not a
  // target that moves with the camera. Phase/horizon use the same world frame.
  return out.set((.48*x+.87727*z)/d, y/d, (-.87727*x+.48*z)/d, moon.radius/d);
}

// Keep exposure independent of stars. Twilight and dust hide faint starlight;
// when high enough for the approach/space layer, preserve the existing fade.
export function martianStarlight(solarAltitude, altitude, clouds, dust) {
  const daylight = 1 - smooth(-.28,-.10,solarAltitude);
  const extinction = 1 - .84 * smooth(.30,.97,clouds*.79 + dust*.62);
  return Math.max(daylight * extinction * .62, .85*smooth(89,132,altitude));
}

export const martianSurfaceSkyGLSL = /* glsl */ `
  uniform vec4 uPhobos;
  uniform vec4 uDeimos;
  uniform float uMartianDust;
  uniform float uMartianStars;

  float martianSkyHash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float martianSkyNoise(vec2 p) {
    vec2 i=floor(p),s=fract(p); s=s*s*(3.-2.*s);
    return mix(mix(martianSkyHash(i),martianSkyHash(i+vec2(1.,0.)),s.x),
      mix(martianSkyHash(i+vec2(0.,1.)),martianSkyHash(i+1.),s.x),s.y);
  }

  vec3 renderMartianMoon(vec3 color, vec3 ray, vec4 moon, vec3 sun, float skyDepth, float rocky) {
    float center = dot(ray, moon.xyz);
    vec3 tangent = ray - center * moon.xyz;
    float foot = length(fwidth(ray)) * .47;
    float d = length(tangent);
    // Early out keeps the detailed disc work bounded to a small area.
    if (moon.w <= 0. || ray.y <= 0. || moon.y + 1.21 * moon.w < 0. ||
        center < .990 || d > 1.3 * moon.w + foot) return color;
    vec3 side = normalize(cross(vec3(.18,.28,1.),moon.xyz));
    vec3 north = cross(moon.xyz,side);
    vec2 uv = vec2(dot(tangent,side),dot(tangent,north)) / moon.w;
    float pix = foot / moon.w;
    float irregular = .89 + .10 * martianSkyNoise(uv*3.4+4.1);
    float shape = length(uv * vec2(.91,1.11)) - irregular;
    float cover = 1. - smoothstep(-pix, pix, shape);
    float z = sqrt(max(0.,1. - dot(uv,uv)));
    vec3 normal = normalize(tangent/moon.w - z * moon.xyz);
    float ndl = max(0.,dot(normal,sun)); // same sunlight used on the ground
    float rock = martianSkyNoise(uv*8.2) * (1.-smoothstep(.15,.65,pix));
    float crater = exp(-dot(uv-vec2(.34,-.25),uv-vec2(.34,-.25))*14.) * rocky;
    float reflectance = clamp(.73 + .22*rock - .39*crater,.25,1.);
    vec3 lit = vec3(.83,.79,.74) * reflectance * (ndl*.82+.023);
    // A faint high-airmass body should blend with the dusty intervening sky.
    float airmass = exp(-max(.0,ray.y)*3.8);
    float contrast = (1. - airmass*skyDepth*uMartianDust*.83) * cover
      * min(1., .64/max(.64,pix*pix));
    return mix(color, mix(color, lit, clamp(ndl*.75 + .31,0.,1.)), contrast);
  }

  vec3 renderMartianSky(vec3 dir, vec3 sun, float altitude, vec3 zenith, vec3 mid, vec3 horizon) {
    float atmo = 1. - smoothstep(68.,136.,altitude);
    float h = max(0.,dir.y);
    float day = smoothstep(-.11,.46,sun.y);
    vec3 clearSky = vec3(.007,.012,.023);
    vec3 low = mix(vec3(.072,.049,.051),mix(horizon,vec3(.72,.51,.34),.47),day);
    vec3 high = mix(clearSky,mix(zenith,vec3(.38,.285,.205),.78),day);
    vec3 middle = mix(vec3(.028,.030,.048),mix(mid,vec3(.54,.394,.27),.68),day);
    vec3 color = mix(low,middle,smoothstep(.0,.25,h));
    color = mix(color,high,smoothstep(.17,.82,h));
    color = mix(clearSky,color,atmo);
    float cosSun = max(0.,dot(dir,sun));
    float twilight = (1.-smoothstep(.05,.34,sun.y))*smoothstep(-.093,.007,sun.y);
    // The small cool forward-scattering lobe stands against the dusty warm
    // horizon at low Sun altitude; this is a portrayal, not spectral radiometry.
    float blue = pow(cosSun,270.)*.58 + pow(cosSun,59.)*.20;
    color += vec3(.25,.61,.87) * blue * atmo * twilight * uMartianDust;
    // Restrict the broad, faint stellar lane to true dark skies. The native
    // points layer supplies individual stars, not periodic painted dots.
    float band = 1.-smoothstep(.0,.19,abs(dot(dir,normalize(vec3(.28,.91,-.30)))+.02));
    float clump = martianSkyNoise(dir.xz*33.+dir.y*11.);
    color += vec3(.10,.14,.20)*band*(.15+.33*clump)*uMartianStars
      * smoothstep(.0,.13,h);
    // Sun half-angle about 0.175 degrees at representative Mars distance.
    float disc = length(cross(dir,sun));
    float sunFoot = length(fwidth(dir))*.45;
    float discAlpha = 1. - smoothstep(.00305-sunFoot,.00305+sunFoot,disc);
    if(dir.y >= 0. && cosSun > .99) color += vec3(1.02,.97,.91) * discAlpha;
    color = renderMartianMoon(color,dir,uDeimos,sun,atmo,0.);
    color = renderMartianMoon(color,dir,uPhobos,sun,atmo,1.);
    return color;
  }
`;
