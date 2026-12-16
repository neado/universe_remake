import { REMNANT_I, REMNANT_BANDS, REMNANT_GLSL, matchesRemnantI, remnantBandIndex } from './model.mjs';
export { matchesRemnantI };

const vertexShader=/* glsl */ `
varying vec3 riLocal;
varying vec3 riWorld;
varying vec3 riNormal;
void main(){
  riLocal=normalize(position);
  vec4 world=modelMatrix*vec4(position,1.);
  riWorld=world.xyz;
  riNormal=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`;
const fragmentShader=/* glsl */ `
uniform vec3 uLight;
uniform int uBand;
uniform float uFine;
varying vec3 riLocal;
varying vec3 riWorld;
varying vec3 riNormal;
${REMNANT_GLSL}
void main(){
  vec3 rgb=riShade(normalize(riLocal),normalize(riNormal),normalize(uLight),normalize(cameraPosition-riWorld),uBand,uFine);
  gl_FragColor=vec4(rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function validDir(v){
  if (!v?.isVector3) return false;
  const a=v.lengthSq();
  return Number.isFinite(a)&&a>1.e-10;
}

export function createRemnantIObserver(THREE,{ scope,radius,lightingDirection,quality='high' }={}){
  if(!matchesRemnantI(scope)) return null;
  if(!Number.isFinite(radius)||radius<=0) throw new RangeError('Remnant I radius must be finite and positive');
  const uniforms={
    uLight:{value:validDir(lightingDirection)?lightingDirection.clone().normalize():new THREE.Vector3(-.68,.48,.55).normalize()},
    uBand:{value:0},uFine:{value:quality==='low'?0:1}
  };
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,112,72),
    new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms}));
  mesh.name='remnant-i-globe';
  mesh.userData.celestialObserverId=REMNANT_I.id;
  mesh.userData.airless=true;
  let disposed=false;
  const listeners=new Set();
  const notify=()=>{
    for(const fn of [...listeners]) if(listeners.has(fn)) fn(REMNANT_BANDS[uniforms.uBand.value]);
  };
  return {
    mesh,
    get disposed(){return disposed;},
    get band(){return REMNANT_BANDS[uniforms.uBand.value];},
    setBand(id){
      const next=remnantBandIndex(id);
      if(disposed||next<0) return false;
      if(next!==uniforms.uBand.value){uniforms.uBand.value=next;notify();}
      return true;
    },
    cycleBand(){
      if(disposed) return false;
      uniforms.uBand.value=(uniforms.uBand.value+1)%REMNANT_BANDS.length;notify();return true;
    },
    setKeyLight(dir){
      if(disposed||!validDir(dir)) return false;
      uniforms.uLight.value.copy(dir).normalize();return true;
    },
    setQuality(level){
      if(disposed||(level!=='low'&&level!=='high')) return false;
      uniforms.uFine.value=level==='low'?0:1;return true;
    },
    subscribe(listener){
      if(disposed||typeof listener!=='function') return ()=>{};
      listeners.add(listener);return ()=>listeners.delete(listener);
    },
    // use releaseMesh:false when ownership remains with the stage disposer.
    dispose({releaseMesh=true,retireMaterial}={}){
      if(disposed) return false;
      disposed=true;listeners.clear();
      if(releaseMesh){
        mesh.removeFromParent();
        mesh.geometry.dispose();
        if(typeof retireMaterial==='function') retireMaterial(mesh.material);
        else mesh.material.dispose();
      }
      return true;
    }
  };
}
