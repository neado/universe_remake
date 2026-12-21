import { Color, Vector4 } from 'three';

// Art direction for the drive, not a simulation of the material between stars.
// The same profile drives the dust, the two hull reflections and the exit front.
const disk=1, binary=2, resonance=3, pillars=4, lens=5, pulsar=6, lattice=7,
  gate=8, port=9, sand=10, ember=11, tide=12, remnant=13;
const signature = (kind,a,b,bend,tilt,beat,lobes) => Object.freeze({kind,a,b,bend,tilt,beat,lobes});
const profiles = new Map(Object.entries({
  //                         leading / returning light, curl, axis, cadence, symmetry
  sol: signature(disk,0x80ceff,0xffcc71,.22,-.23,2.6,4),
  'alpha-centauri': signature(binary,0xff7655,0xffe3ad,.28,.31,3.2,3),
  'trappist-1': signature(resonance,0xff9559,0x87ffe8,.43,.16,3.4,7),
  sirius: signature(binary,0x76a8ff,0xd6fcff,-.41,-.65,4.4,2),
  vega: signature(disk,0x587aff,0xa0faff,-.46,.37,3.1,6),
  carina: signature(pillars,0x489cff,0xd691ff,.48,.81,2.3,5),
  gargantua: signature(lens,0xff701b,0xffdf97,1.58,.13,3.3,3),
  'vela-pulsar': signature(pulsar,0x557aff,0x77faff,.27,1.04,7.8,2),
  'cygnus-binary': signature(binary,0x6799ff,0xff7731,.72,.12,4.8,2),
  'dyson-horizon': signature(lattice,0xffac28,0xffefac,.32,.33,3.3,12),
  'crab-nebula': signature(remnant,0x38f5ea,0xff663d,.77,-.42,3.8,9),
  'elysian-sanctum': signature(gate,0xb5dfff,0xffce7b,-.37,.28,2.2,3),
  'flight-imperial-core': signature(port,0x33eac8,0xf8cb79,.44,-.22,3.6,6),
  'flight-carina-pillars': signature(pillars,0x25c1fa,0xff894d,-.63,1.24,2.1,4),
  'flight-gargantua-bh': signature(lens,0xff561c,0xffda75,-1.86,-.18,3.9,2),
  'flight-dyson-horizon': signature(lattice,0xff952c,0x57ffce,-.26,-.36,4.5,8),
  'flight-cygnus-binary': signature(binary,0xff6934,0x48beff,-.83,-.28,4.1,2),
  'flight-ancient-gate': signature(gate,0x2dffee,0x7d87ff,.55,.52,3.7,6),
  'flight-arrakis-dune': signature(sand,0xff7426,0xffdd78,.39,.12,2.9,5),
  'flight-vela-pulsar': signature(pulsar,0x32eaff,0xa779ff,-.36,-1.28,9.2,2),
  'flight-betelgeuse-supergiant': signature(ember,0xff3911,0xffb132,.52,-.18,2.2,5),
  'flight-trappist-seven': signature(resonance,0xff6c47,0x6ce0ff,-.61,.46,4.7,7),
  'flight-kepler-oceanica': signature(tide,0x247dff,0x38ffcf,.38,.04,3.2,4),
}));

export function warpSignature(id, native=false) {
  if (id === 'homeport-interior') return profiles.get('flight-imperial-core');
  const sector = profiles.get('flight-'+id);
  return (native && sector) || profiles.get(id) || sector || profiles.get('sol');
}

export function createSignatureUniforms() {
  const uniforms = {
    uFlow: {value:new Vector4()}, uTonesA: {value:new Color()},
    uTonesB: {value:new Color()}, uLobes: {value:0},
  };
  applySignature(uniforms,warpSignature());
  return uniforms;
}

export function applySignature(uniforms, profile) {
  const {kind,a,b,bend,tilt,beat,lobes} = profile;
  uniforms.uFlow.value.set(kind,bend,tilt,beat);
  uniforms.uTonesA.value.setHex(a);
  uniforms.uTonesB.value.setHex(b);
  uniforms.uLobes.value = lobes;
}
