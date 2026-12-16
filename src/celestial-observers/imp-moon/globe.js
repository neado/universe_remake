import {axes, LIGHTS} from './model.js';
import {TERRAIN,SURFACE} from './terrain.js';
const vs=`
varying vec3 pLocal,pEye;
${TERRAIN}
void main(){
 pLocal=normalize(position);
 mat3 B=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
 vec4 w=modelMatrix*vec4(position*(1.+.73*paleTerrain(pLocal).x),1.);
 vec3 eye=cameraPosition-w.xyz;
 pEye=vec3(dot(eye,B[0]),dot(eye,B[1]),dot(eye,B[2]));
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const fs=`
uniform vec3 uLamp;
uniform int uOptics;
varying vec3 pLocal,pEye;
${TERRAIN}${SURFACE}
void main() {
  vec3 c=paleShade(normalize(pLocal),normalize(uLamp),normalize(pEye),uOptics);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function buildPaleMoon(THREE,spec,starPos){
  const group=new THREE.Group();group.position.set(...spec.pos);group.name='pale-fortress-natural-moon';
  const g=new THREE.SphereGeometry(spec.radius,152,102);
  g.computeBoundingSphere();
  g.boundingSphere.radius=spec.radius*1.069;
  const uniforms={uLamp:{value:new THREE.Vector3(0,0,1)},uOptics:{value:0}};
  const body=new THREE.Mesh(g,new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms}));
  body.name='pale-fortress-registered-terrain';
  group.add(body);
  group.userData.planetBody=body;
  let current='natural';
  const update=(_elapsed,delta)=>{
    const {x,y,z}=axes(THREE,delta);
    body.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));
  };
  const basis=new THREE.Matrix4();
  update(0,starPos.clone().sub(group.position));
  group.userData.paleMoon={
    get mode(){return current;},
    setMode(key){
      if(!Object.hasOwn(LIGHTS,key))return false;
      current=key;
      uniforms.uOptics.value=['natural','west','east','reflectance'].indexOf(key);
      const lamp=uniforms.uLamp.value;
      if(key==='west')lamp.set(-.87,.17,.41).normalize();
      else if(key==='east')lamp.set(.87,.17,.41).normalize();
      else lamp.set(0,0,1);
      return true;
    },
  };
  return {group,body,update};
}
