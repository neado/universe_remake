import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { MOON_MEAN_RADIUS_KM, EARTH_MEAN_RADIUS_KM, NEAR_SIDE_TRAINING_SITE, lunarObserverGeometry } from './lunar-observer.js';

const east = new Vector3(1, 0, 0);
const back = new Vector3(0, 0, 1);
const radius = MOON_MEAN_RADIUS_KM * 1000;
const radians = Math.PI / 180;

// Match lunarObserverGeometry's east/up/south frame and local compass yaw.
// In the chart the same sub-Earth meridian points along +Z.
export function moonSiteFrame(site) {
  if (lunarObserverGeometry(site).siteKind !== 'provided-observer-site') site = NEAR_SIDE_TRAINING_SITE;
  const lat = site.latitudeDeg * radians, lon = site.longitudeDeg * radians;
  const up = new Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
  const right = new Vector3(Math.cos(lon), 0, -Math.sin(lon));
  const south = new Vector3().crossVectors(right, up);
  const axes = new Matrix4().makeBasis(right, up, south).multiply(new Matrix4().makeRotationY(-.48));
  return new Quaternion().setFromRotationMatrix(axes);
}

// The eye is offset by metres along the camera arm. The guided trajectory
// may circle the Moon by more than pi radians. Never infer this rotation
// from the compressed skiff z coordinate or interpolate wrapped longitudes.
export function createMoonFlightFrame(site, uniforms) {
  const siteQ = moonSiteFrame(site);
  const inverseSite = siteQ.clone().invert();
  const matrix = new Matrix4();
  const track = new Quaternion(), tmp = new Quaternion(), incoming = new Quaternion();
  const route = new Quaternion(), inverse = new Quaternion();
  const world = new Matrix3(), trackMatrix = new Matrix3();
  uniforms.uMoonSite = { value: new Matrix3().setFromMatrix4(matrix.makeRotationFromQuaternion(siteQ)) };
  uniforms.uMoonTrack = { value: trackMatrix };
  uniforms.uMoonWorld = { value: world };

  function solve(dome, arc, offsetX, offsetZ) {
    const u = uniforms;
    // +X is right. Moving forward (negative local Z) decreases the
    // remaining arc. The visual ground, Earth and sun use the same eye.
    track.copy(route).multiply(tmp.setFromAxisAngle(east, offsetZ / radius))
      .multiply(tmp.setFromAxisAngle(back, -offsetX / radius));
    trackMatrix.setFromMatrix4(matrix.makeRotationFromQuaternion(track));
    world.setFromMatrix4(matrix.makeRotationFromQuaternion(dome.quaternion));
    inverse.copy(track).invert();
    u.sun.value.applyAxisAngle(east, arc / radius).applyQuaternion(inverse);
    const point = u.companion.value.copy(dome.userData.origin).applyQuaternion(inverse);
    point.y -= MOON_MEAN_RADIUS_KM + u.h.value * .001;
    u.discRadius.value = EARTH_MEAN_RADIUS_KM / point.length();
    point.normalize();
  }

  return {
    route,
    alignGlobe(globe, toLocal, arc) {
      // Native globe at the transfer boundary, before any camera-arm offset.
      globe.quaternion.copy(toLocal).invert()
        .multiply(tmp.setFromAxisAngle(east, -arc / radius)).multiply(inverseSite);
    },
    orbit(dome, arc, toLocal, tangent, join, x, z) {
      route.setFromAxisAngle(east, arc / radius).multiply(toLocal).multiply(tangent);
      if (join.active) {
        // In the chart the unrotated Moon mesh is already in body coordinates.
        incoming.copy(inverseSite).multiply(dome.quaternion);
        route.slerp(incoming, 1 - join.blend);
      }
      solve(dome, arc, x, z);
    },
    approach(dome, arc, view, align, x, z) {
      route.setFromAxisAngle(east, arc / radius);
      if (align && view?.moonTrack) {
        incoming.fromArray(view.moonTrack);
        if (view.fromChart) incoming.premultiply(inverseSite);
        incoming.premultiply(tmp.setFromAxisAngle(east, (arc - view.startArc) / radius));
        route.slerp(incoming, align);
      }
      solve(dome, arc, x, z);
    },
  };
}
