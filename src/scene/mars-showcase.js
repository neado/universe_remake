import { createNasaSurfaceGlobe } from './planetary-surfaces-nasa.js';

// Keep the gallery and the flight baker on one seed, physical model and palette.
export function createMarsShowcase(THREE, radius) {
  return createNasaSurfaceGlobe(THREE, radius, {
    standard: 'nasa-mars-arid',
    seed: 0x4d415253,
    name: 'sol-mars-nasa-globe',
    physics: {
      radiusKm: 3390,
      gravityG: 0.38,
      ageGyr: 4.5,
      atmospherePressure: 0.008,
      tectonicActivity: 0.08,
      volcanism: 0.18,
      windErosion: 0.62,
      starSpectralClass: 'G',
      reliefMultiplier: 1.12,
    },
    palette: {
      sandBright: '#f0ac6e',
      sandDark: '#ba6438',
      mareDark: '#2c3144',
      atmoTint: '#df9d72',
      sunsetTint: '#8ab8ea',
    },
  });
}
