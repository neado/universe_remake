/**
 * Centralized Observational Astronomy Catalog for ATLAS DRIFT (Scales 00–08).
 *
 * All coordinates, distances, spectral classes, and orbital epochs are grounded in
 * published astronomical catalogs (SDSS/BOSS/PLANCK, Cosmicflows/Tully 2014,
 * McConnachie 2012 Local Group catalog, Gaia DR3 / RECONS 26 ly sample, and
 * NASA/JPL Table 1 J2000 Keplerian mean longitudes + IAU axial obliquities).
 *
 * Presentation caveats (log-compressed radii, exaggerated disk/planet sizes for
 * legibility, and approximate J2000 linear mean-motion ephemeris) are surfaced in
 * UI metadata rather than hidden.
 */

const DEG2RAD = Math.PI / 180;
const TAU = Math.PI * 2;

// IAU 1958 / J2000 Galactic coordinate system pole & ascending node constants
const RA_NGP_RAD = 192.85948 * DEG2RAD;
const DEC_NGP_RAD = 27.12825 * DEG2RAD;
const L_NCP_RAD = 122.93192 * DEG2RAD;

/**
 * Convert Galactic spherical (lDeg, bDeg, dist) to Three.js scene [x, y, z].
 * Convention: +X -> Galactic Center (l=0, b=0), +Y -> North Galactic Pole (b=+90°),
 * +Z -> Galactic rotation direction (l=90°, b=0).
 */
export function galacticToCartesian(lDeg, bDeg, dist) {
  const l = lDeg * DEG2RAD;
  const b = bDeg * DEG2RAD;
  const cosB = Math.cos(b);
  return [
    dist * cosB * Math.cos(l),
    dist * Math.sin(b),
    dist * cosB * Math.sin(l),
  ];
}

/**
 * Convert J2000 equatorial (raDeg, decDeg, distLy) to Galactic (lDeg, bDeg)
 * and right-handed 3D Galactic Cartesian XYZ (in light-years).
 */
export function equatorialToGalacticXYZ(raDeg, decDeg, distLy) {
  if (distLy === 0) {
    return { x: 0, y: 0, z: 0, lDeg: 0, bDeg: 0, distLy: 0 };
  }
  const ra = raDeg * DEG2RAD;
  const dec = decDeg * DEG2RAD;
  const dRa = ra - RA_NGP_RAD;
  const sinB = Math.sin(dec) * Math.sin(DEC_NGP_RAD)
    + Math.cos(dec) * Math.cos(DEC_NGP_RAD) * Math.cos(dRa);
  const b = Math.asin(Math.max(-1, Math.min(1, sinB)));
  const yTerm = Math.cos(dec) * Math.sin(dRa);
  const xTerm = Math.sin(dec) * Math.cos(DEC_NGP_RAD)
    - Math.cos(dec) * Math.sin(DEC_NGP_RAD) * Math.cos(dRa);
  let l = L_NCP_RAD - Math.atan2(yTerm, xTerm);
  l = ((l % TAU) + TAU) % TAU;
  const lDeg = l / DEG2RAD;
  const bDeg = b / DEG2RAD;
  const [x, y, z] = galacticToCartesian(lDeg, bDeg, distLy);
  return { x, y, z, lDeg, bDeg, distLy };
}

/**
 * Map Supergalactic Cartesian (SGX, SGY, SGZ in Mpc) to Three.js scene [x, y, z].
 * The Supergalactic Plane lies in the horizontal XZ plane (Z = -SGY) and +Y aligns with +SGZ.
 */
export function supergalacticToScene(sgxMpc, sgyMpc, sgzMpc, scale = 1, center = [0, 0, 0]) {
  return [
    (sgxMpc - center[0]) * scale,
    (sgzMpc - center[2]) * scale,
    -(sgyMpc - center[1]) * scale,
  ];
}

/**
 * Scale 00: Radially ordered log-compressed comoving shell landmarks in the Observable Universe.
 * Positions sit in local `field` space (R_WEB = 152, R_REION = 170, R_CMB = 178).
 */
export const COSMIC_WEB_LANDMARKS = Object.freeze([
  { id: 'local', label: '本地超星系团', sub: '观测 · z≈0 · 0 Gly', pos: [0, 8, 0], kind: 'core' },
  { id: 'bootes-void', label: '牧夫座巨洞', sub: '观测 · z≈0.052 · ~0.7 Gly', pos: [52, 40, 42], kind: 'nebula' },
  { id: 'sloan-wall', label: '斯隆长城', sub: '观测 · z≈0.073 · ~1.0 Gly', pos: [-58, 16, 48], kind: 'galaxy' },
  { id: 'boss-wall', label: 'BOSS 宇宙长城', sub: '观测 · z≈0.47 · ~5.8 Gly', pos: [74, 54, -44], kind: 'galaxy' },
  { id: 'hercules-wall', label: '武仙-北冕座长城', sub: '观测 · z≈1.6–2.1 · ~10 Gly', pos: [92, 68, -56], kind: 'galaxy' },
  { id: 'eridanus-cold-spot', label: '波江超空洞 · CMB 冷斑', sub: '观测异常 · -150 μK', pos: [-86, -74, -56], kind: 'nebula' },
  { id: 'jwst-dawn', label: '再电离与宇宙黎明', sub: '观测 · JWST z≈6–14', pos: [-124, 96, 48], kind: 'star' },
  { id: 'event-horizon', label: '宇宙事件视界 (Λ)', sub: 'ΛCDM · ~16.5 Gly', pos: [-18, -64, 20], kind: 'satellite' },
  { id: 'cmb-surface', label: 'CMB 退耦面 · 粒子视界', sub: '观测 · 46.5 Gly · z≈1100', pos: [132, -118, 12], kind: 'core' },
  { id: 'inflation-echo', label: '猜想：永恒暴胀多重宇宙泡', sub: '理论假说 · 视界外', pos: [-196, 132, -88], kind: 'satellite' },
]);

/**
 * Scales 01–03: Cosmicflows-2 / Tully et al. (2014) Supergalactic coordinates (SGX, SGY, SGZ in Mpc).
 */
export const SUPERGALACTIC_CLUSTERS = Object.freeze({
  'milky-way': { id: 'milky-way', label: '本星系群 / 银河系', sub: '0 Mpc · 坐标原点', sgx: 0.0, sgy: 0.0, sgz: 0.0, distMpc: 0.0, profile: 'spiral-groups' },
  virgo: { id: 'virgo', label: '室女座星系团 (M87)', sub: '~16.5 Mpc · 局域超星系团核心', sgx: -3.1, sgy: 16.1, sgz: -0.8, distMpc: 16.5, profile: 'elliptical-cluster' },
  fornax: { id: 'fornax', label: '天炉座星系团', sub: '~20 Mpc · 南天星系团', sgx: -2.0, sgy: -15.0, sgz: -12.5, distMpc: 20.0, profile: 'elliptical-cluster' },
  centaurus: { id: 'centaurus', label: '半人马座星系团', sub: '~40 Mpc · 巨引源前景支流', sgx: -36.0, sgy: 15.0, sgz: -8.0, distMpc: 40.0, profile: 'elliptical-cluster' },
  hydra: { id: 'hydra', label: '长蛇座星系团', sub: '~47 Mpc · 巨引源西南支流', sgx: -24.0, sgy: 21.0, sgz: -34.0, distMpc: 47.0, profile: 'elliptical-cluster' },
  norma: { id: 'norma', label: '矩尺座 / 巨引源核心', sub: '~65 Mpc · Abell 3627', sgx: -52.0, sgy: -24.0, sgz: 7.0, distMpc: 65.0, profile: 'elliptical-cluster' },
  'perseus-pisces': { id: 'perseus-pisces', label: '英仙-双鱼超星系团', sub: '~70 Mpc · 反巨引源方位壁', sgx: 50.0, sgy: -28.0, sgz: 35.0, distMpc: 70.0, profile: 'basin-groups' },
  coma: { id: 'coma', label: '后发座星系团', sub: '~90 Mpc · Abell 1656', sgx: 0.0, sgy: 88.0, sgz: 9.0, distMpc: 90.0, profile: 'elliptical-cluster' },
  shapley: { id: 'shapley', label: '沙普利超星系团', sub: '~145 Mpc · 远场主引力汇聚', sgx: -125.0, sgy: 62.0, sgz: -22.0, distMpc: 145.0, profile: 'elliptical-cluster' },
  'dipole-repeller': { id: 'dipole-repeller', label: '偶极排斥体 (空洞区)', sub: '~135 Mpc · 低密度流出源', sgx: 110.0, sgy: -68.0, sgz: 32.0, distMpc: 135.0, profile: 'basin-groups' },
});

/**
 * Scale 04: Local Group galaxies (McConnachie 2012, van der Marel et al. 2019).
 * Galactic longitude/latitude (lDeg, bDeg) and heliocentric distance (distKpc).
 */
export const LOCAL_GROUP_GALAXIES = Object.freeze({
  milkyWay: { id: 'milky-way', label: '银河系', sub: 'Milky Way · SBbc', lDeg: 0, bDeg: 0, distKpc: 0 },
  andromeda: { id: 'm31', label: '仙女座 M31', sub: '距约 778 kpc (2.54 Mly) · 实测方位', lDeg: 121.17, bDeg: -21.57, distKpc: 778 },
  triangulum: { id: 'm33', label: '三角座 M33', sub: '距约 840 kpc (2.74 Mly) · 实测方位', lDeg: 133.61, bDeg: -31.33, distKpc: 840 },
  lmc: { id: 'lmc', label: '大麦哲伦云 LMC', sub: '距约 49.6 kpc (162 kly)', lDeg: 280.46, bDeg: -32.88, distKpc: 49.6 },
  smc: { id: 'smc', label: '小麦哲伦云 SMC', sub: '距约 62.4 kpc (203 kly)', lDeg: 302.80, bDeg: -44.30, distKpc: 62.4 },
  m32: { id: 'm32', label: 'M32 (cE2)', sub: 'M31 致密卫星星系 · ~775 kpc', lDeg: 121.11, bDeg: -21.95, distKpc: 775 },
  m110: { id: 'm110', label: 'M110 (dE5)', sub: 'M31 椭球卫星星系 · ~780 kpc', lDeg: 120.68, bDeg: -21.60, distKpc: 780 },
  ngc6822: { id: 'ngc6822', label: 'NGC 6822 (巴纳德星系)', sub: '距约 470 kpc · 矮不规则', lDeg: 25.35, bDeg: -18.36, distKpc: 470 },
});

/**
 * Compute scene coordinates for Scale 04 Local Group members anchored along their
 * true 3D Galactic directional vectors relative to Milky Way.
 * Inner satellites (LMC/SMC) use a radial offset so they remain outside MW's visual disk
 * (radius 36), while outer members (M31/M33/NGC6822) preserve mutual directional geometry.
 */
export function localGroupScenePositions() {
  const origin = [0, 0, 0];
  const outerAt = (entry) => galacticToCartesian(entry.lDeg, entry.bDeg, entry.distKpc * 0.155);
  const innerAt = (entry) => galacticToCartesian(entry.lDeg, entry.bDeg, 42 + (entry.distKpc - 45) * 0.36);

  const rawM31 = outerAt(LOCAL_GROUP_GALAXIES.andromeda);
  // Center the MW–M31 midpoint slightly above origin while preserving exact 3D relative Galactic vectors
  const shift = [
    -rawM31[0] * 0.5,
    12 - rawM31[1] * 0.5,
    -rawM31[2] * 0.5,
  ];
  const translate = ([x, y, z]) => [x + shift[0], y + shift[1], z + shift[2]];

  const milkyWay = translate(origin);
  const andromeda = translate(rawM31);
  const triangulum = translate(outerAt(LOCAL_GROUP_GALAXIES.triangulum));
  const lmc = translate(innerAt(LOCAL_GROUP_GALAXIES.lmc));
  const smc = translate(innerAt(LOCAL_GROUP_GALAXIES.smc));
  const ngc6822 = translate(outerAt(LOCAL_GROUP_GALAXIES.ngc6822));
  // M32 and M110 are close companions of M31 (~24–45 kpc away in reality); offset outside M31's bulge
  const m32 = [andromeda[0] - 13, andromeda[1] + 9, andromeda[2] + 9];
  const m110 = [andromeda[0] + 15, andromeda[1] - 11, andromeda[2] - 10];
  return { milkyWay, andromeda, triangulum, lmc, smc, m32, m110, ngc6822 };
}

/**
 * Scale 06: Solar Neighborhood — 16 real nearby stars within 26 light-years.
 * J2000 equatorial RA/Dec and Gaia DR3 / Hipparcos parallax distances converted
 * directly to linear 3D Galactic Cartesian scene coordinates at 4.6 units/ly
 * (matching the 5 ly scale ruler = 23 scene units).
 */
export const NEIGHBORHOOD_UNITS_PER_LY = 4.6;

const RAW_NEARBY_STARS = [
  { id: 'sol', nameZh: '太阳 Sol', nameEn: 'Sol', spectral: 'G2V', raDeg: 0, decDeg: 0, distLy: 0, color: '#ffd996', visualRadius: 2.30, lum: 0.86, oblateness: 1.0, companions: [] },
  {
    id: 'alpha-centauri', nameZh: '半人马座 α', nameEn: 'Alpha Centauri', spectral: 'G2V+K1V+M5.5V',
    raDeg: 219.902, decDeg: -60.834, distLy: 4.37, color: '#ffebc2', visualRadius: 2.58, lum: 0.90, oblateness: 1.0,
    companions: [
      { id: 'acen-b', orbitR: 5.4, radius: 1.82, speed: 0.24, phase: 0.8, tilt: 0.28, color: '#ffb872' },
      { id: 'proxima', orbitR: 11.2, radius: 0.72, speed: 0.08, phase: 3.4, tilt: -0.42, color: '#ff6e48' },
    ],
  },
  { id: 'barnard', nameZh: '巴纳德星', nameEn: 'Barnard’s Star', spectral: 'M4V', raDeg: 269.452, decDeg: 4.693, distLy: 5.96, color: '#ff7a4a', visualRadius: 0.94, lum: 0.48, oblateness: 1.0, companions: [] },
  { id: 'wolf-359', nameZh: '沃尔夫 359', nameEn: 'Wolf 359', spectral: 'M6V', raDeg: 164.120, decDeg: 7.015, distLy: 7.86, color: '#f56444', visualRadius: 0.78, lum: 0.42, oblateness: 1.0, companions: [] },
  { id: 'lalande-21185', nameZh: '拉兰德 21185', nameEn: 'Lalande 21185', spectral: 'M2V', raDeg: 165.834, decDeg: 35.970, distLy: 8.31, color: '#ff9668', visualRadius: 1.26, lum: 0.56, oblateness: 1.0, companions: [] },
  {
    id: 'sirius', nameZh: '天狼星', nameEn: 'Sirius', spectral: 'A1V+DA2',
    raDeg: 101.287, decDeg: -16.716, distLy: 8.60, color: '#c4e6ff', visualRadius: 3.30, lum: 1.0, oblateness: 0.96,
    companions: [{ id: 'sirius-b', orbitR: 7.8, radius: 0.56, speed: 0.32, phase: 2.1, tilt: 0.48, color: '#e8f6ff', isWhiteDwarf: true }],
  },
  {
    id: 'luyten-726-8', nameZh: '鲁坦 726-8', nameEn: 'Luyten 726-8 (UV Ceti)', spectral: 'M5.5V+M6V',
    raDeg: 24.756, decDeg: -17.951, distLy: 8.73, color: '#ff704e', visualRadius: 0.84, lum: 0.45, oblateness: 1.0,
    companions: [{ id: 'uv-ceti', orbitR: 3.6, radius: 0.74, speed: 0.42, phase: 1.2, tilt: -0.22, color: '#ff6446' }],
  },
  { id: 'ross-154', nameZh: '罗斯 154', nameEn: 'Ross 154', spectral: 'M3.5V', raDeg: 282.456, decDeg: -23.836, distLy: 9.71, color: '#ff8054', visualRadius: 0.96, lum: 0.48, oblateness: 1.0, companions: [] },
  { id: 'epsilon-eridani', nameZh: '波江座 ε', nameEn: 'Epsilon Eridani', spectral: 'K2V', raDeg: 53.233, decDeg: -9.458, distLy: 10.48, color: '#f0bc84', visualRadius: 1.82, lum: 0.68, oblateness: 1.0, hasDebrisDisk: true, companions: [] },
  { id: 'lacaille-9352', nameZh: '拉卡伊 9352', nameEn: 'Lacaille 9352', spectral: 'M1V', raDeg: 346.467, decDeg: -35.853, distLy: 10.72, color: '#ff9666', visualRadius: 1.28, lum: 0.56, oblateness: 1.0, companions: [] },
  { id: 'ross-128', nameZh: '罗斯 128', nameEn: 'Ross 128', spectral: 'M4V', raDeg: 176.935, decDeg: 0.805, distLy: 11.01, color: '#ff7c52', visualRadius: 0.90, lum: 0.46, oblateness: 1.0, companions: [] },
  {
    id: '61-cygni', nameZh: '天鹅座 61', nameEn: '61 Cygni', spectral: 'K5V+K7V',
    raDeg: 316.725, decDeg: 38.749, distLy: 11.40, color: '#ff9c68', visualRadius: 1.58, lum: 0.62, oblateness: 1.0,
    companions: [{ id: '61-cyg-b', orbitR: 5.2, radius: 1.36, speed: 0.16, phase: 4.1, tilt: 0.34, color: '#ff8450' }],
  },
  {
    id: 'procyon', nameZh: '南河三', nameEn: 'Procyon', spectral: 'F5IV+DQZ',
    raDeg: 114.825, decDeg: 5.225, distLy: 11.46, color: '#f8efd8', visualRadius: 3.02, lum: 0.90, oblateness: 0.98,
    companions: [{ id: 'procyon-b', orbitR: 6.4, radius: 0.52, speed: 0.28, phase: 0.9, tilt: -0.31, color: '#d4ecff', isWhiteDwarf: true }],
  },
  { id: 'tau-ceti', nameZh: '鲸鱼座 τ', nameEn: 'Tau Ceti', spectral: 'G8V', raDeg: 26.017, decDeg: -15.937, distLy: 11.91, color: '#f8cf92', visualRadius: 1.92, lum: 0.72, oblateness: 1.0, hasDebrisDisk: true, companions: [] },
  { id: 'altair', nameZh: '河鼓二 (牛郎星)', nameEn: 'Altair', spectral: 'A7V', raDeg: 297.696, decDeg: 8.868, distLy: 16.73, color: '#dceaff', visualRadius: 2.94, lum: 0.88, oblateness: 0.83, companions: [] },
  { id: 'vega', nameZh: '织女星', nameEn: 'Vega', spectral: 'A0V', raDeg: 279.235, decDeg: 38.784, distLy: 25.04, color: '#b8dcff', visualRadius: 3.48, lum: 0.98, oblateness: 0.85, hasDebrisDisk: true, companions: [] },
];

export const NEARBY_STARS_26LY = Object.freeze(
  RAW_NEARBY_STARS.map((star) => {
    const xyz = equatorialToGalacticXYZ(star.raDeg, star.decDeg, star.distLy);
    const pos = [
      xyz.x * NEIGHBORHOOD_UNITS_PER_LY,
      xyz.y * NEIGHBORHOOD_UNITS_PER_LY,
      xyz.z * NEIGHBORHOOD_UNITS_PER_LY,
    ];
    return Object.freeze({ ...star, xyz, pos });
  })
);

/**
 * Scale 08: NASA/JPL Table 1 J2000 Mean Longitudes (L0, deg), longitude of perihelion
 * (varpi, deg), orbital period (Julian years), and real planetary axial obliquity (deg).
 */
export const SOLAR_J2000_EPOCH = Object.freeze({
  mercury: Object.freeze({ L0: 252.250324, varpi: 77.457796, periodYr: 0.2408467, obliquityDeg: 0.03 }),
  venus: Object.freeze({ L0: 181.979100, varpi: 131.602467, periodYr: 0.61519726, obliquityDeg: 177.36 }),
  earth: Object.freeze({ L0: 100.464572, varpi: 102.937682, periodYr: 1.0000174, obliquityDeg: 23.44 }),
  mars: Object.freeze({ L0: 355.453327, varpi: 336.04084, periodYr: 1.8808476, obliquityDeg: 25.19 }),
  jupiter: Object.freeze({ L0: 34.351518, varpi: 14.331207, periodYr: 11.862615, obliquityDeg: 3.13 }),
  saturn: Object.freeze({ L0: 49.954244, varpi: 92.598878, periodYr: 29.447498, obliquityDeg: 26.73 }),
  uranus: Object.freeze({ L0: 313.238104, varpi: 170.954276, periodYr: 84.016846, obliquityDeg: 97.77 }),
  neptune: Object.freeze({ L0: 304.879970, varpi: 44.964762, periodYr: 164.79132, obliquityDeg: 28.32 }),
});

/**
 * Approximate current-epoch heliocentric mean anomaly (radians, [0, 2π))
 * derived from JPL Table 1 J2000 mean longitude + mean motion.
 */
export function j2000PlanetMeanAnomaly(planetId, date = new Date()) {
  const rec = SOLAR_J2000_EPOCH[planetId];
  if (!rec) return 0;
  const daysSinceJ2000 = (date.getTime() - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000;
  const meanLongitudeDeg = rec.L0 + (360 / (rec.periodYr * 365.25)) * daysSinceJ2000;
  const meanAnomalyRad = (meanLongitudeDeg - rec.varpi) * DEG2RAD;
  return ((meanAnomalyRad % TAU) + TAU) % TAU;
}
