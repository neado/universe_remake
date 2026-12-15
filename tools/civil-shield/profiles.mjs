// Editor-only recommendations from CIVIL_SHIELD_ARCHITECTURE.md.
// These IDs are review targets, not live scene IDs, flags or gameplay states.
const choice = (ambient, layer, fallback, phi, readiness='candidate') => Object.freeze({
  ambient, layer, fallback, extraNearTransparent: phi,
  extraNearOpaque: layer==='reuse-sill' ? 1 : 2, readiness,
  makeGameplayState: false, blocksExistingRoute: false, fullEnvelope: false,
});

export const CIVIL_SHIELD_DESIGN = Object.freeze({
  'mars-eco': choice('thin-dust-atmosphere','door-seam','sealed-return-path',0),
  'folded-tide': choice('managed-city-air','gate-seam','public-turnback',0),
  h02: choice('managed-rain-corridor','reuse-sill','unblocked-dry-aisle',0),
  'moon-l1': choice('surface-vacuum','equipment-coaming','keep-suit-on-and-return',0),
  'atlas-imp-station': choice('orbital-vacuum','cargo-handoff-seam','clear-ship-lane',1),
  'earth-observatory': choice('orbital-vacuum','instrument-service-edge','physical-service-cover',0),
  'vela-outpost': choice('outer-vacuum','isolated-berth-seam','local-sealed-refuge',1),
  'jupiter-orbital': choice('gas-planet-orbit','isolated-instrument-edge','sealed-orbital-compartment',0,'proposal'),
});

export const SCREEN_PX = Object.freeze({nearAt:120,farBelow:96});

export function civilShieldReview(profileId, projectedPx, opts={}) {
  if(!Object.hasOwn(CIVIL_SHIELD_DESIGN,profileId)) throw new TypeError('Unknown civil shield review profile');
  const p=CIVIL_SHIELD_DESIGN[profileId];
  const {wasNear=false,reducedMotion=false,phase='normal'}=opts;
  if(!['normal','handoff','maintenance'].includes(phase)) throw new TypeError('Invalid visual review phase');
  const near=Number.isFinite(projectedPx) && projectedPx>=(wasNear?SCREEN_PX.farBelow:SCREEN_PX.nearAt);
  // A proposal is never an installed renderer or enabled review layer.
  const permitted=near && p.readiness==='candidate';
  return {
    near, fallback:p.fallback,
    extraOpaque:permitted?p.extraNearOpaque:0,
    extraTransparent:permitted && !reducedMotion && phase==='handoff'?p.extraNearTransparent:0,
  };
}
