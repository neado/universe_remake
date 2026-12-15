// Sirius B uses the ice-giant scale for flight, not as its spectral class.
// https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/
const SIRIUS_B = Object.freeze({
  kind: '白矮星伴星', en: 'White dwarf',
  aliases: Object.freeze(['天狼星 B', '天狼星B', 'Sirius B', 'SiriusB', 'white dwarf']),
});

export function companionLabel(systemId, bodyId) {
  return systemId === 'sirius' && bodyId === 'sirius-b-dwarf' ? SIRIUS_B : null;
}
