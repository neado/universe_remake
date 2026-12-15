import * as THREE from 'three';

// Cassini T85 sub-specular point, not a whole map of the shoreline.
export const KIVU_IR=Object.freeze({
  latitude:87.4, longitudeEast:241.1, widthKm:77.5, titanRadiusKm:2575,
  bandMicrometers:5, displayGateDegrees:5.2,
});
const deg=THREE.MathUtils.degToRad;
const lat=deg(KIVU_IR.latitude), lon=deg(KIVU_IR.longitudeEast);
const center=[Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon)];
const radius=2*Math.sin((KIVU_IR.widthKm/2)/(2*KIVU_IR.titanRadiusKm));
const n=center.map(v=>v.toFixed(10)).join(',');
const lim=Math.cos(deg(KIVU_IR.displayGateDegrees)).toFixed(10);

export function kivuUnitNormal(out=new THREE.Vector3()){
  return out.fromArray(center);
}

export const KIVU_INSTRUMENT_GLSL=/* glsl */ `
vec3 kivuInstrument(vec3 local, vec3 n, vec3 sun, vec3 eye) {
  float solar=dot(n,sun), facing=dot(n,eye);
  float day=pow(max(0.,solar),.63), limb=1.-clamp(facing,0.,1.);
  vec3 veil=vec3(.011,.021,.037)+vec3(.034,.060,.108)*day
    +vec3(.015,.022,.037)*pow(limb,2.8)*smoothstep(-.09,.44,solar);
  float rad=${radius.toFixed(10)};
  float d=length(normalize(local)-vec3(${n}));
  float pixel=length(fwidth(normalize(local)));
  if (solar<=.035 || facing<=.035 || d>2.8*rad) return veil;
  // Light only goes into the detector when the true flight camera is
  // facing the Sun's mirror direction from this particular lake.
  float mirror=max(0.,dot(reflect(-sun,n),eye));
  float alignment=pow(smoothstep(${lim},.9998476952,mirror),3.65);
  float visibility=smoothstep(.035,.14,solar)*smoothstep(.035,.14,facing);
  float feather=clamp(pixel*.6,.12*rad,.75*rad);
  // Model a limited bright footprint inside the 77.5-km site plus a
  // small local scattering wing; no complete lake or terrain map.
  float site=1.-smoothstep(rad-feather,rad+feather,d);
  float core=site*exp(-3.7*d*d/(rad*rad));
  float wing=(1.-smoothstep(rad*.4,rad*2.8,d));
  return veil+visibility*alignment*(vec3(4.4,4.12,3.7)*core
     +vec3(.39,.281,.204)*wing*wing);
}
`;
