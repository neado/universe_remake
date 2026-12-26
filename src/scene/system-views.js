// Framing angles are common to the two system cameras. Distances here are
// flight units only; the atlas uses its own compressed orbit extents.
const presets = {
  'imperial-core': { yaw: 0.46, pitch: 0.54, dist: 4650, introYaw: -0.22, introDist: 680 },
  'carina-pillars': { yaw: -0.52, pitch: 0.50, dist: 4250, introYaw: 0.24, introDist: 640 },
  'gargantua-bh': { yaw: 0.86, pitch: 0.45, dist: 4350, introYaw: -0.26, introDist: 660 },
  'dyson-horizon': { yaw: -0.34, pitch: 0.54, dist: 4250, introYaw: 0.22, introDist: 640 },
  'cygnus-binary': { yaw: 1.14, pitch: 0.50, dist: 4250, introYaw: -0.25, introDist: 640 },
  'ancient-gate': { yaw: -1.02, pitch: 0.48, dist: 4250, introYaw: 0.24, introDist: 640 },
  'arrakis-dune': { yaw: 0.64, pitch: 0.52, dist: 4300, introYaw: -0.24, introDist: 650 },
  'vela-pulsar': { yaw: -0.82, pitch: 0.46, dist: 4250, introYaw: 0.26, introDist: 640 },
  'betelgeuse-supergiant': { yaw: 0.58, pitch: 0.48, dist: 4450, introYaw: -0.22, introDist: 660 },
  'trappist-seven': { yaw: -0.44, pitch: 0.52, dist: 4100, introYaw: 0.20, introDist: 620 },
  'kepler-oceanica': { yaw: 0.72, pitch: 0.50, dist: 4550, introYaw: -0.24, introDist: 680 },
};

export const systemView = id => presets[id];
export const SYSTEM_REVEAL_SECONDS = 2.65;
