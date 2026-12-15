const ID_RE = /^[\p{L}\p{N}_:.\-]{1,80}$/u;
const MAX_LENGTH = 2048;
const ORBIT_MODES = new Set(['readable', 'au']);
const BODY_SCALE_MODES = new Set(['balanced', 'realistic']);

function validId(value) {
  return typeof value === 'string' && ID_RE.test(value) ? value : null;
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function cleanObservation(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { zoom: 1 };
  const result = { zoom: finite(value.zoom) ?? 1 };
  if (Array.isArray(value.pan) && value.pan.length === 3 && value.pan.every(Number.isFinite)) {
    result.pan = value.pan;
  }
  for (const key of ['yaw', 'pitch']) {
    const number = finite(value[key]);
    if (number !== null) result[key] = number;
  }
  return result;
}

function cleanState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return null;
  const scaleId = state.scaleId;
  if (state.view === 'galaxy') {
    if (!Number.isInteger(scaleId) || scaleId < 0 || (scaleId > 6 && scaleId !== 10)) return null;
  } else if (state.view === 'solar') {
    if (scaleId !== 7 && scaleId !== 8) return null;
  } else return null;

  const result = { scaleId };
  const systemSelectionAllowed = state.view === 'galaxy' && [5, 6, 10].includes(scaleId);
  if (systemSelectionAllowed) result.selectedSystemId = validId(state.selectedSystemId);
  if (state.view === 'solar') {
    if (scaleId === 7) {
      result.selectedSystemId = validId(state.selectedSystemId);
      if (!result.selectedSystemId) return null;
      result.selectedSystemPlanet = validId(state.selectedSystemPlanet);
    } else {
      result.selectedPlanet = validId(state.selectedPlanet);
    }
    result.selectedMoon = validId(state.selectedMoon);
    result.orbitMode = ORBIT_MODES.has(state.orbitMode) ? state.orbitMode : null;
    result.bodyScaleMode = BODY_SCALE_MODES.has(state.bodyScaleMode) ? state.bodyScaleMode : null;
    result.timeScale = finite(state.timeScale);
    result.catalogOpen = typeof state.catalogOpen === 'boolean' ? state.catalogOpen : false;
  }
  result.observation = cleanObservation(state.observation);
  return result;
}

function pack(clean) {
  // Fixed-position compact tuple. Version is first so future formats can be rejected safely.
  return JSON.stringify([
    1, clean.scaleId, clean.selectedSystemId ?? null, clean.selectedPlanet ?? null,
    clean.selectedSystemPlanet ?? null, clean.selectedMoon ?? null,
    clean.observation, clean.orbitMode ?? null, clean.bodyScaleMode ?? null,
    clean.timeScale ?? null, clean.catalogOpen ?? false,
  ]);
}

export function encodeAtlasReturn(state) {
  const clean = cleanState(state);
  if (!clean) return '';
  const encoded = pack(clean);
  return encoded.length <= MAX_LENGTH ? encoded : '';
}

export function decodeAtlasReturn(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_LENGTH) return null;
  let tuple;
  try { tuple = JSON.parse(value); } catch { return null; }
  if (!Array.isArray(tuple) || tuple.length !== 11 || tuple[0] !== 1) return null;
  const [, scaleId, selectedSystemId, selectedPlanet, selectedSystemPlanet,
    selectedMoon, observation, orbitMode, bodyScaleMode, timeScale, catalogOpen] = tuple;
  const solar = scaleId === 7 || scaleId === 8;
  if (!Number.isInteger(scaleId) || scaleId < 0 || (scaleId > 8 && scaleId !== 10)) return null;
  if (!solar && (selectedPlanet !== null || selectedSystemPlanet !== null || selectedMoon !== null)) return null;
  if (scaleId === 7 && (selectedPlanet !== null || !validId(selectedSystemId))) return null;
  if (scaleId === 8 && selectedSystemPlanet !== null) return null;
  const systemSelectionAllowed = [5, 6, 7, 10].includes(scaleId);
  if (selectedSystemId !== null && (!systemSelectionAllowed || !validId(selectedSystemId))) return null;
  for (const id of [selectedPlanet, selectedSystemPlanet, selectedMoon]) {
    if (id !== null && !validId(id)) return null;
  }
  if (orbitMode !== null && !ORBIT_MODES.has(orbitMode)) return null;
  if (bodyScaleMode !== null && !BODY_SCALE_MODES.has(bodyScaleMode)) return null;
  if (timeScale !== null && finite(timeScale) === null) return null;
  if (typeof catalogOpen !== 'boolean') return null;
  if (!observation || typeof observation !== 'object' || Array.isArray(observation)) return null;
  const zoom = observation.zoom === undefined ? 1 : finite(observation.zoom);
  if (zoom === null) return null;
  const cleanObs = { zoom };
  if (observation.pan !== undefined) {
    if (!Array.isArray(observation.pan) || observation.pan.length !== 3 || !observation.pan.every(Number.isFinite)) return null;
    if (Math.hypot(...observation.pan) > 221) return null;
    cleanObs.pan = observation.pan;
  }
  for (const key of ['yaw', 'pitch']) {
    if (observation[key] !== undefined) {
      const number = finite(observation[key]);
      if (number === null) return null;
      cleanObs[key] = number;
    }
  }
  // Reject unknown observation properties and enforce the returned public allowlist.
  if (Object.keys(observation).some(key => !['zoom', 'pan', 'yaw', 'pitch'].includes(key))) return null;
  return {
    scaleId,
    selectedSystemId: systemSelectionAllowed ? selectedSystemId : null,
    selectedPlanet: solar ? selectedPlanet : null,
    selectedSystemPlanet: solar ? selectedSystemPlanet : null,
    selectedMoon: solar ? selectedMoon : null,
    observation: cleanObs,
    orbitMode: solar ? orbitMode : null,
    bodyScaleMode: solar ? bodyScaleMode : null,
    timeScale: solar ? timeScale : null,
    catalogOpen: solar ? catalogOpen : false,
  };
}
