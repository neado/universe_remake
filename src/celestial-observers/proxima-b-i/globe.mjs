import { CEN_MOON_MAP_GLSL, CEN_MOON_GLSL, CEN_MOON_ID, CEN_MOON_PARENT, CEN_MOON_MODES, CEN_MOON_SUN, CEN_MOON_MAX_PARENT_LIGHT, isCenMoon } from './model.mjs';
export { isCenMoon };

const vectorSource = /* glsl */ `
uniform vec3 uLight;
uniform vec3 uParentLightDir;
varying vec3 cmLocal, cmLight, cmToEye, cmParent;
`;
const vertexShader = /* glsl */ `
${vectorSource}
${CEN_MOON_MAP_GLSL}
void main() {
  cmLocal=normalize(position);
  mat3 basis=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));
  vec4 wp=modelMatrix*vec4(position*(1.+cmHeight(cmTexture(cmLocal))),1.);
  vec3 toEye=cameraPosition-wp.xyz;
  cmToEye=vec3(dot(toEye,basis[0]),dot(toEye,basis[1]),dot(toEye,basis[2]));
  cmLight=vec3(dot(uLight,basis[0]),dot(uLight,basis[1]),dot(uLight,basis[2]));
  cmParent=vec3(dot(uParentLightDir,basis[0]),dot(uParentLightDir,basis[1]),dot(uParentLightDir,basis[2]));
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;
const fragmentShader = /* glsl */ `
${vectorSource}
uniform float uParentLight;
uniform int uCenMode;
${CEN_MOON_MAP_GLSL}
${CEN_MOON_GLSL}
void main() {
  vec3 c=cmShade(normalize(cmLocal),normalize(cmLight),normalize(cmToEye),normalize(cmParent),uParentLight,uCenMode);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
function usableDirection(direction) {
  const mag=direction?.isVector3?direction.lengthSq():0;
  return Number.isFinite(mag)&&mag>1e-10;
}

// Reframe only this exact stage, without changing controller state or ship pose.
// Parent is context and a weak light source, rather than the dominant object.
export function frameCenMoonOrbit(stage,{originX=0,originZ=0,aspect=1.6}={}) {
  if(stage?.primary?.userData?.celestialObserverId!==CEN_MOON_ID)return false;
  const r=stage.scale.radius;
  // The native stage resolves its common star direction after the mesh factory.
  // Save that effective arrival vector as the exact reset, not our factory default.
  const arrivalLight=stage.primary.material.uniforms.uLight.value;
  if(usableDirection(arrivalLight)) stage.primary.userData.cenMoonNaturalLight.copy(arrivalLight);
  stage.primary.position.set(originX-.16*r,-.08*r,originZ-2.39*r);
  stage.primary.rotation.set(-.08,.15,-.11);
  // This instrument compares identical terrain locations across lighting modes.
  // Keep the selected longitude while the native stage updates every other object.
  if(typeof stage.update==='function'){
    const updateStage=stage.update;
    stage.update=(time,dt,ship,reduceEffects)=>{
      const selectedLongitude=stage.primary.rotation.y;
      updateStage(time,dt,ship,reduceEffects);
      stage.primary.rotation.y=selectedLongitude;
    };
  }
  const body=stage.group.getObjectByName('grand-orbit-parent:'+CEN_MOON_PARENT);
  if(body){
    const dist=Math.hypot(body.position.x-originX,body.position.y,body.position.z-originZ);
    body.scale.multiplyScalar(.49);
    stage.frameParent=ratio=>{
      const wide=Math.max(0,Math.min(1,(ratio-.55)/.99));
      const bearing=.22+.28*wide,elevation=.10+.045*wide;
      const depth=dist*Math.cos(elevation);
      body.position.set(originX+Math.sin(bearing)*depth,dist*Math.sin(elevation),originZ-Math.cos(bearing)*depth);
    };
    stage.frameParent(aspect);
  }
  return true;
}

// One mesh and stage-owned photo texture; no network or third-party image.
export function createCenMoonGlobe(THREE,radius,{lightingDirection}={}) {
  if(!Number.isFinite(radius)||radius<=0)throw new RangeError('Cen-Moon radius must be positive');
  const natural=usableDirection(lightingDirection)?lightingDirection.clone().normalize():new THREE.Vector3(...CEN_MOON_SUN.natural).normalize();
  const theta=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
    uLight:{value:natural.clone()},uParentLightDir:{value:new THREE.Vector3(0,0,1)},uParentLight:{value:0},
    uCenTerrain:{value:null},uCenReady:{value:0},uCenMode:{value:0},
  }});
  const globe=new THREE.Mesh(new THREE.SphereGeometry(radius,160,96),theta);
  // The explicit bounding sphere includes deformation for correct limb visibility.
  globe.geometry.computeBoundingSphere?.();
  if(globe.geometry.boundingSphere)globe.geometry.boundingSphere.radius=radius*1.029;
  globe.name='cen-moon-i-globe';
  globe.userData.celestialObserverId=CEN_MOON_ID;
  globe.userData.airless=true;
  globe.userData.cenMoonNaturalLight=natural;
  if(typeof globalThis.Image==='function'&&THREE.TextureLoader){
    let dead=false,tex=null;
    theta.addEventListener('dispose',()=>{dead=true;tex?.dispose();});
    import('./terrain-map.mjs').then(({TERRAIN_MAP})=>{
      if(dead)return;
      tex=new THREE.TextureLoader().load(TERRAIN_MAP,()=>{
        if(!dead)theta.uniforms.uCenReady.value=1;
      });
      tex.wrapS=THREE.RepeatWrapping;
      tex.minFilter=THREE.LinearMipmapLinearFilter;
      tex.colorSpace=THREE.NoColorSpace;
      theta.uniforms.uCenTerrain.value=tex;
    }).catch(()=>{});
  }
  return globe;
}
export function setCenMoonMode(globe,mode) {
  if(globe?.userData?.celestialObserverId!==CEN_MOON_ID||!CEN_MOON_MODES.includes(mode))return false;
  const u=globe.material.uniforms;
  u.uCenMode.value=CEN_MOON_MODES.indexOf(mode);
  if(mode==='grazing')u.uLight.value.set(...CEN_MOON_SUN.grazing).normalize();
  else u.uLight.value.copy(globe.userData.cenMoonNaturalLight);
  return true;
}
export function updateCenMoonParentLight(globe,direction,strength=0) {
  if(globe?.userData?.celestialObserverId!==CEN_MOON_ID)return false;
  const {uParentLightDir,uParentLight}=globe.material.uniforms;
  if(!usableDirection(direction)||!Number.isFinite(strength))uParentLight.value=0;
  else {
    uParentLightDir.value.copy(direction).normalize();
    uParentLight.value=Math.max(0,Math.min(CEN_MOON_MAX_PARENT_LIGHT,strength*.28));
  }
  return true;
}
