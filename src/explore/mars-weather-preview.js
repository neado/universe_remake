// Local simulated conditions only. Neither a real forecast nor a saved world change.
export const marsWeatherModes = Object.freeze([
  Object.freeze(['auto', '自动模拟']),
  Object.freeze(['mars-clear', '低尘晴空']),
  Object.freeze(['mars-haze', '薄尘霭']),
  Object.freeze(['mars-storm', '沙尘暴']),
]);

export function canPreviewMarsWeather(state, enabled, active) {
  const body = state.surfaceTarget;
  return Boolean(enabled && active && state.view==='surface' && !state.approach && !state.player?.flying
    && body?.id==='mars' && body.systemId==='sol' && body.procedural===false && body.isMoon===false);
}

export function chooseMarsWeather(state, mode, enabled, active) {
  if (!canPreviewMarsWeather(state,enabled,active) || !marsWeatherModes.some(([id])=>id===mode)) return false;
  state.weatherMode=mode;
  return true;
}
