export const IO_RADIUS_KM = 1821.5;
export const IO_PELE = Object.freeze({ latitude: -18.71, longitudeWest: 255.28, plumeHeightKm: 300, falloutRadiusKm: 650 });
export const IO_PILLAN = Object.freeze({ latitude: -12.30, longitudeWest: 243.29, darkDepositRadiusKm: 200 });

// Absence of metadata is not proof of Sol. Only the caller that owns the
// atlas catalog or its selected route can establish that provenance.
export function isSolarIo(moon, {target, system, parent, parentId, procedural=false, canonical=false} = {}) {
  if (moon?.id !== 'io' || (target?.id != null && target.id !== moon.id)
      || procedural || moon.procedural || target?.procedural || system?.procedural || parent?.procedural) return false;
  const systems=[moon.systemId,target?.systemId,system?.id,parent?.systemId];
  const parents=[moon.parentId,target?.parentId,parentId,parent?.id];
  if (systems.some(id=>id != null && id !== 'sol')
      || parents.some(id=>id != null && id !== 'jupiter')) return false;
  return canonical || (systems.includes('sol') && parents.includes('jupiter'));
}

export function ioDirection({latitude,longitudeWest}) {
  const y=latitude*Math.PI/180, east=-longitudeWest*Math.PI/180;
  return [Math.cos(y)*Math.cos(east),Math.sin(y),Math.cos(y)*Math.sin(east)];
}
const glVec = place => 'vec3('+ioDirection(place).map(n=>n.toFixed(8)).join(',')+')';
const cord = km => (2*Math.sin(km/(2*IO_RADIUS_KM))).toFixed(8);

// Observed landmark dimensions and locations, with authored material/relief.
export const ioNaturalSurface = /* glsl */ `
void ioSurface(vec3 p, out vec3 albedo, out float height, out float lava) {
  vec3 pele = ${glVec(IO_PELE)};
  vec3 pillan = ${glVec(IO_PILLAN)};
  float pixel = length(fwidth(p));
  float microVis = 1.0 - smoothstep(.0025,.012,pixel);
  float terrain = noise3(p*4.25 + vec3(7.1,3.3,1.6));
  float small = noise3(p*17.0 + 1.9*terrain);
  float stipple = noise3(p*57.0 + small*3.);
  float rough = noise3(p*145. + terrain*7.);
  float grain = (rough-.5)*microVis;
  float dusty = .70*terrain + .34*small + .06*stipple;
  float latitude = smoothstep(.45,.98,abs(p.y));
  vec3 yellow = mix(vec3(.65,.43,.117),vec3(.53,.30,.125),latitude * .60);
  vec3 pale = mix(vec3(.72,.65,.47),vec3(.865,.808,.642),smoothstep(.44,.69,stipple+.31*terrain));
  float coldFrost = smoothstep(.48,.76,dusty + .055*(1.0-latitude));
  albedo = mix(yellow,pale,coldFrost) * (.82 + .18*small + .12*stipple + .075*grain);

  // Broad sulfurous fallout ring with an uneven soft edge.
  vec3 dp = p-pele;
  float b = dp.y+.28*dp.x;
  float offsetRadius = length(dp+vec3(.023,.050,.014));
  float fallout = ${cord(IO_PELE.falloutRadiusKm)} + .16*b + (small-.5)*.075 + (stipple-.5)*.030;
  float around = abs(offsetRadius-fallout);
  float innerFallout = 1.-smoothstep(.045,.126,around);
  float redRim = 1.-smoothstep(.014,.057,around);
  float breaks = mix(.40,.98,smoothstep(.18,.77,small+.20*stipple));
  vec3 sulfurRed = mix(vec3(.395,.123,.063),vec3(.64,.244,.095),smoothstep(.15,.89,stipple+.16*grain));
  albedo = mix(albedo,mix(vec3(.59,.29,.11),sulfurRed,.54),innerFallout * .52);
  albedo = mix(albedo,sulfurRed,redRim*breaks*.85);

  // Dark lobed deposits and compact paterae, not random luminous spots.
  vec3 dq = p-pillan;
  float q = length(dq + vec3(.024,-.006,.026)*smoothstep(.27,.59,stipple));
  float dist = length(dp);
  float core = 1.-smoothstep(.005,.018,dist+.003*(small-.5));
  float dark = 1.-smoothstep(.027,${cord(IO_PILLAN.darkDepositRadiusKm)}+.023,
    q + (small-.48)*.048 + (stipple-.5)*.036);
  float lavaChannel = 1.-smoothstep(.004,.020,abs(dq.y+.46*dq.x+.018*small));
  dark = min(.96,dark*(.86+.21*lavaChannel+.15*stipple));
  float localPaterae = (1.-smoothstep(.012,.063,abs(stipple-.50))) *
    smoothstep(.67,.82,noise3(p*23.0 + 6.1)) * .56;
  vec3 rock = mix(vec3(.065,.047,.037),vec3(.183,.113,.064),small);
  albedo = mix(albedo,rock,max(max(dark,core*.89),localPaterae));

  height = .075*terrain+.047*small+.012*stipple+.009*grain-.018*core-.013*dark;
  float peleGlow = 1.-smoothstep(.0023,.0075,dist);
  float pillanGlow = 1.-smoothstep(.0016,.005,q);
  lava = max(peleGlow,pillanGlow*.56) * (1.-smoothstep(.003,.011,pixel));
}
`;
