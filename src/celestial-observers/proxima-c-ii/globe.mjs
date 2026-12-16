import { NOTUS_TERRAIN } from './terrain.mjs';

const vertexShader=`
uniform vec3 uLight;
varying vec3 vSurface;
varying vec3 vLight;
void main() {
  vSurface=normalize(position);
  mat3 objectAxes=mat3(modelMatrix);
  vLight=vec3(dot(normalize(objectAxes[0]),uLight),dot(normalize(objectAxes[1]),uLight),dot(normalize(objectAxes[2]),uLight));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
varying vec3 vSurface;
varying vec3 vLight;
${NOTUS_TERRAIN}
void main() {
  vec3 r=notusShade(normalize(vSurface),normalize(vLight),.56);
  gl_FragColor=vec4(r*.87,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function createNotusGlobe(THREE,radius) {
  if (!Number.isFinite(radius)||!(radius>0)) throw new RangeError('Notus radius must be positive');
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,92,58),new THREE.ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{uLight:{value:new THREE.Vector3(-.68,.48,.55).normalize()}},
  }));
  mesh.userData.notusBandedTerrain=true;
  return mesh;
}
