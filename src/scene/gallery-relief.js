// Gallery inspection light. A pixel at the dolly stop may cover much
// less than 1e-10 of a unit sphere. Keep the orientation of its tangent
// basis, then roll off steep slopes before they cross the light horizon.
export const galleryRelief = /* glsl */ `
  vec3 galleryCloseNormal(vec3 n, float h, float knee, float shoulder, float amount) {
    vec3 dx = dFdx(n), dy = dFdy(n);
    vec3 u = cross(dy, n), v = cross(n, dx);
    float det = dot(dx, u);
    vec3 slope = .022 * sign(det) * (dFdx(h) * u + dFdy(h) * v) / max(1.e-14, abs(det));
    float steepness = length(slope);
    float excess = max(0., steepness - knee);
    slope *= 1. - amount * excess * excess / ((shoulder + excess) * max(steepness, 1.e-6));
    return normalize(n - slope);
  }
`;
