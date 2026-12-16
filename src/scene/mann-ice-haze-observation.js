import { getStarSystemPreset } from '../data/star-systems-catalog.js';
import { createRayleighAtmosphere } from './solar-upgrades.js';

const id = 'gargantua-mann';
const canonical = getStarSystemPreset('gargantua').planets.find(p=>p.id===id);
const fields = ['name','kind','material','color','radius','realRadiusKm'];
export function isMannIceHazeTarget(raw,state={}) {
  const body = raw?.body ?? raw;
  const sources = [raw?.systemId,body?.systemId,state.systemSpec?.id];
  return body?.id === id && (raw?.id == null || raw.id === id)
    && sources.includes('gargantua') && sources.every(x=>x==null || x==='gargantua')
    && state.scaleId !== 7 && state.systemSpec?.isCatalogPreset !== false
    && ![raw?.isMoon,raw?.isStar,raw?.procedural,raw?.parentId,body.isMoon,body.isStar,
         body.procedural,body.parentId,state.procedural,state.systemSpec?.procedural].some(Boolean)
    && (body===canonical || fields.every(key=>body[key]===canonical[key]));
}

const worldRun = 'worldSurface(color,normalize(localP),normalize(worldN),normalize(uLight),';
const iceGlow = '+ vec3(.10,.22,.30)*edge*edge*day;';
function exactlyOnce(shader,marker) {
  return shader.indexOf(marker)>=0 && shader.indexOf(marker)===shader.lastIndexOf(marker);
}

export function enableMannIceHazeObservation(stage,raw,state={}) {
  const primary=stage?.primary;
  const material=primary?.material;
  const radius=primary?.geometry?.parameters?.radius;
  const base=material?.fragmentShader;
  if (!isMannIceHazeTarget(raw,state) || !primary?.isMesh || primary.name!==`grand-orbit-primary:${id}`
      || primary.userData.mannIceHazeObservation || !material?.isShaderMaterial || material.uniforms.uType?.value!==1
      || !(radius>0) || !exactlyOnce(base,worldRun) || !exactlyOnce(base,iceGlow)) return primary;

  const nativeShell=primary.getObjectByName('grand-orbit-atmosphere');
  const existing=nativeShell?.isMesh && nativeShell.material?.uniforms?.uSunWorldPos ? nativeShell : null;
  const fallback=!existing;
  // Some landing seed families suppress the standard haze renderer. A hidden
  // demonstration shell exists only to render the optional hypothetical layer.
  // It never changes the ambient system light, landing, or default route.
  const shell=existing ?? createRayleighAtmosphere(radius*1.018,'#c4d9ef',.65,3.6);
  if (fallback) {
    if (!stage.sunWorldPos?.isVector3) {
      shell.geometry.dispose();
      shell.material.dispose();
      return primary;
    }
    shell.name='mann-hypothetical-haze';
    shell.material.uniforms.uSunWorldPos.value.copy(stage.sunWorldPos);
    shell.visible=false;
    primary.add(shell);
  }

  const mode={value:0};
  const shader=base.replace(iceGlow,
    '+ (uMannIceHazeMode == 1 ? vec3(0.) : vec3(.10,.22,.30)*edge*edge*day);').replace(worldRun, /* glsl */ `
        if (uMannIceHazeMode == 2) {
          // The underlying solid globe still writes depth and preserves its
          // outline; dark neutral shading avoids implying another substance.
          float incidence = smoothstep(-.08,.8,dot(normalize(worldN),normalize(uLight)));
          color = vec3(.006,.009,.014) + vec3(.006,.009,.014)*incidence;
        } else ${worldRun}`);
  material.uniforms.uMannIceHazeMode=mode;
  material.fragmentShader='uniform int uMannIceHazeMode;\n'+shader;
  material.needsUpdate=true;
  let normalVisibility=shell.visible;
  primary.userData.mannIceHazeObservation={
    get mode(){return mode.value;},
    hypothetical:fallback,
    setMode(next) {
      if (![0,1,2].includes(next) || next===mode.value) return false;
      if (mode.value===0) normalVisibility=shell.visible;
      shell.visible=next===0 ? normalVisibility : next===2;
      mode.value=next;
      return true;
    },
  };
  return primary;
}
