// Local Moon observer, not an ephemeris. Longitude is east-positive from
// mean sub-Earth longitude. Offset rotates the illustrative game-local north.
export const EARTH_MEAN_RADIUS_KM = 6371.0;
export const MOON_MEAN_RADIUS_KM = 1737.4;
export const EARTH_MOON_MEAN_SEPARATION_KM = 384400;
export const LUNAR_SKY_DISTANCE = 650;
export const NEAR_SIDE_TRAINING_SITE = Object.freeze({ latitudeDeg: 5, longitudeDeg: -75 });
const DEG = Math.PI / 180;
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
const smooth = (a,b,x) => { const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };

export function lunarObserverGeometry(site) {
  const specified = Number.isFinite(site?.latitudeDeg) && Math.abs(site.latitudeDeg) <= 90
    && Number.isFinite(site?.longitudeDeg) && Math.abs(site.longitudeDeg) <= 180;
  const lat = (specified ? site.latitudeDeg : NEAR_SIDE_TRAINING_SITE.latitudeDeg) * DEG;
  const lon = (specified ? site.longitudeDeg : NEAR_SIDE_TRAINING_SITE.longitudeDeg) * DEG;
  const D = EARTH_MOON_MEAN_SEPARATION_KM;
  // Moon-centre to Earth is +X. Project observer-to-Earth onto local
  // east/right, zenith/up, and south/back axes. Subtract the lunar radius.
  const east = -D * Math.sin(lon);
  const up = D * Math.cos(lat) * Math.cos(lon) - MOON_MEAN_RADIUS_KM;
  const south = D * Math.sin(lat) * Math.cos(lon);
  const range = Math.hypot(east, up, south);
  const yaw = .48;
  const angularRadius = Math.asin(EARTH_MEAN_RADIUS_KM / range);
  const direction = [
    (Math.cos(yaw)*east + Math.sin(yaw)*south) / range,
    up/range,
    (-Math.sin(yaw)*east + Math.cos(yaw)*south) / range,
  ];
  return {
    siteKind: specified ? 'provided-observer-site' : 'near-side-training-site',
    direction, rangeKm: range, angularRadius,
    visible: direction[1] > -Math.sin(angularRadius),
    elevation: Math.asin(clamp(direction[1],-1,1)),
  };
}

export function lunarEarthLitFraction(direction, sunDirection) {
  const dot = direction[0]*sunDirection.x + direction[1]*sunDirection.y + direction[2]*sunDirection.z;
  return .5*(1 - clamp(dot,-1,1));
}

export function lunarStarlight(sunY, altitude) {
  // A camera exposed for the sunlit ground does not resolve faint stars.
  // There is no atmospheric sky glow. Keep the usual return toward space.
  return Math.max(.76*(1-smooth(-.17,-.010,sunY)), .82*smooth(84,125,altitude));
}

export function attachLunarEarth(sky, site, earthFactory) {
  const observer = lunarObserverGeometry(site);
  sky.userData.lunarObserver = observer;
  if (!observer.visible || !earthFactory) return null;
  const size = LUNAR_SKY_DISTANCE * Math.sin(observer.angularRadius);
  const earth = earthFactory(size);
  const mat = earth.material;
  const entry = 'void main() {\n        vec3 v = normalize(vDirection);';
  // Preserve the source Earth's ocean/cloud/land appearance. The clip only
  // lives on this one instance, not in the solar map's Earth shader.
  if (typeof mat.fragmentShader!=='string'||!mat.fragmentShader.includes(entry)||!mat.uniforms?.uLight) {
    earth.geometry?.dispose();
    mat.dispose();
    return null;
  }
  mat.uniforms.uLunarHorizonY = {value:0};
  mat.fragmentShader = 'uniform float uLunarHorizonY;\n' + mat.fragmentShader.replace(entry,
    'void main() {\n        if (vWorldPos.y < uLunarHorizonY) discard;\n        vec3 v = normalize(vDirection);');
  earth.name = 'lunar-observer-earth';
  earth.position.fromArray(observer.direction).multiplyScalar(LUNAR_SKY_DISTANCE);
  earth.rotation.y = .42;
  earth.renderOrder = -4;
  sky.add(earth);
  return earth;
}

export const lunarVacuumSkyGLSL = /* glsl */ `
  vec3 renderLunarVacuum(vec3 dir, vec3 sun) {
    vec3 sky = vec3(.002,.003,.005);
    // Roughly 0.53-degree solar diameter at 1 AU. No atmospheric glow.
    float ray = length(cross(dir,sun));
    float px = length(fwidth(dir))*.45;
    float disc = 1.-smoothstep(.00465-px,.00465+px,ray);
    if(dir.y >= 0. && dot(dir,sun)>.99) sky += vec3(1.04,.99,.92)*disc;
    return sky;
  }
`;
