// Pure build staging: produce an independent registry overlay for esbuild,
// without editing the registry in the source checkout. Refuse ambiguous input.
export function wireLocal(source) {
  const sig='const targets = new Map([',id='arr-ice';
  if (source.split(sig).length!==2 || source.includes("['"+id+"',")) throw Error('Registry already wired or base changed');
  return "import { createNativeEffect as quasarArrIce } from '../celestial-observers/arr-ice/native.mjs';\n"+source.replace(sig,sig+"\n  ['arr-ice', ['arrakis-dune', quasarArrIce, '冰原双脊霜盖对照', null]],");
}
