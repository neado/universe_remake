// Direct-orbit, single-pass comparison of two *model inputs*, not extra
// spectral bands. Preserve the actual diffuse calculation in normal flight.
export const iceObservationGLSL = /* glsl */ `
  uniform int uIceMode;
  vec3 iceObservation(vec3 daylight, vec3 albedo, vec3 N, vec3 relief, float gaze) {
    if (uIceMode == 0) return daylight;
    // Keep a soft limb on these analytical maps, but no cast day/night
    // boundary that could be mistaken for a change in reflectance.
    float limb = .25 + .75 * smoothstep(0., .15, gaze);
    if (uIceMode == 3) return limb * clamp(albedo, 0., 1.);

    // Hillshade with a constant local light elevation (~17 degrees).
    // The horizontal axis follows the screen: changing viewpoints or
    // reversing the light tests whether a feature has a signed slope.
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 side = right - N * dot(right, N);
    side *= inversesqrt(max(dot(side,side), .0001));
    vec3 key = normalize(.31 * N + (uIceMode == 1 ? -side : side));
    float slope = max(0., dot(relief, key));
    return vec3(limb * (.033 + .94 * slope));
  }
`;
