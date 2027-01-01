import { REMNANT_I, REMNANT_BANDS, REMNANT_GLSL, REMNANT_GRID, REMNANT_LAND, matchesRemnantI, remnantBandIndex } from './model.mjs';
export { matchesRemnantI };

const vertexShader=/* glsl */ `
uniform vec3 uLight;
uniform float uFine;
varying vec3 riLocal;
varying vec3 riWorld;
varying vec3 riNormal;
varying float riHorizon;
${REMNANT_LAND}
void main(){
  riLocal=normalize(position);
  vec4 world=modelMatrix*vec4(position*riRadius(riLocal),1.);
  riWorld=world.xyz;
  riNormal=mat3(modelMatrix)*normal;
  riHorizon=riClearance(riLocal,normalize(uLight*mat3(modelMatrix)),uFine);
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
varying float riHorizon;
${REMNANT_GLSL}
void main(){
  vec3 rgb=riShade(normalize(riLocal),normalize(riNormal),normalize(uLight),normalize(cameraPosition-riWorld),uBand,uFine,riHorizon);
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

export function createRemnantIObserver(THREE,{ scope,radius,lightingDirection,quality='high', lightOnlyRelief=false }={}){
  if(!matchesRemnantI(scope)) return null;
  if(!Number.isFinite(radius)||radius<=0) throw new RangeError('Remnant I radius must be finite and positive');
  const uniforms={
    uLight:{value:validDir(lightingDirection)?lightingDirection.clone().normalize():new THREE.Vector3(-.68,.48,.55).normalize()},
    uBand:{value:0},uFine:{value:quality==='low'?0:1}
  };
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,...REMNANT_GRID),
    new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms}));
  // Vertex displacement lives outside the undeformed radius. Keep the
  // sphere visible at the frustum edge without weakening global culling.
  if(mesh.geometry.computeBoundingSphere) {
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere.radius=radius*1.15;
  }
  mesh.name='remnant-i-globe';
  mesh.userData.celestialObserverId=REMNANT_I.id;
  mesh.userData.airless=true;
  let disposed=false, bandIndex=0;
  const listeners=new Set();
  const notify=()=>{
    for(const fn of [...listeners]) if(listeners.has(fn)) fn(REMNANT_BANDS[bandIndex]);
  };
  const selectBand = next => {
    if(next===bandIndex) return;
    bandIndex=next;
    // Native grazing compares the same material under a different key.
    // Standalone component relief still uses its original contrast channel.
    uniforms.uBand.value=lightOnlyRelief&&next===1 ? 0 : next;
    notify();
  };
  return {
    mesh,
    get disposed(){return disposed;},
    get band(){return REMNANT_BANDS[bandIndex];},
    setBand(id){
      const next=remnantBandIndex(id);
      if(disposed||next<0) return false;
      selectBand(next);
      return true;
    },
    cycleBand(){
      if(disposed) return false;
      selectBand((bandIndex+1)%REMNANT_BANDS.length);return true;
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


// Keep the native key's bearing around the arrival eye, but light the moon
// from about 81 degrees off that eye vector. Only this mesh is affected.
export function bindRemnantStageLight(observer,towardArrivalEye) {
  const key=observer?.mesh?.material?.uniforms?.uLight?.value;
  if(observer?.disposed || !validDir(key) || !validDir(towardArrivalEye)) return ()=>{};
  const arrival=key.clone(), eye=towardArrivalEye.clone().normalize();
  const tangent=arrival.clone().addScaledVector(eye,-arrival.dot(eye));
  if(!validDir(tangent)){
    if(Math.abs(eye.x)<.66)tangent.set(1,0,0);
    else tangent.set(0,1,0);
    tangent.addScaledVector(eye,-tangent.dot(eye));
  }
  const grazing=tangent.normalize().addScaledVector(eye,.16).normalize();
  return observer.subscribe(band=>key.copy(band.id==='relief' ? grazing : arrival));
}
