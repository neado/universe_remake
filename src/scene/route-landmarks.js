import * as THREE from 'three';
import { applyElysanthemStargateDialect, createSharedStargateAsset, getSharedStargateLoader } from './elysanthem-stargate.js';

// Keep the illuminated windows and trim independent from the hull. In a
// system view the star is at the origin and the planet moves with its pivot.
function shadeHomeport(scene, station, city) {
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    for (const mat of [mesh.material].flat()) {
      if (!mat?.name.includes('PearlSilk')) continue;
      mat.roughness = .38;
      mat.metalness = .32;
      mat.emissiveIntensity = .055;
      mat.customProgramCacheKey = () => 'AtlasHomeportHull';
      mat.onBeforeCompile = shader => {
        shader.uniforms.portFrame = {value:station.matrixWorld};
        shader.uniforms.planetFrame = {value:city.spinPivot.matrixWorld};
        shader.uniforms.planetSize = {value:city.body.radius * 1.10};
        const varyings = 'varying vec3 portOffset, portSun; varying vec2 portPlane;\n';
        shader.vertexShader = varyings + 'uniform mat4 portFrame, planetFrame; uniform float planetSize;\n'
          + shader.vertexShader.replace('#include <project_vertex>', `
            #include <project_vertex>
            vec3 centre = planetFrame[3].xyz;
            vec3 delta = (modelMatrix*vec4(transformed,1.)).xyz - centre;
            portOffset = delta/(planetSize*length(planetFrame[0].xyz));
            portSun = normalize(-centre);
            portPlane = vec2(dot(delta,portFrame[0].xyz),dot(delta,portFrame[2].xyz));
          `);
        shader.fragmentShader = varyings + shader.fragmentShader.replace('#include <opaque_fragment>', `
          float clearance = length(portOffset - portSun*min(0.,dot(portOffset,portSun)));
          float light = smoothstep(.93,1.07,clearance);
          float sector = atan(portPlane.y,portPlane.x)*15.278875;
          float seam = abs(fract(sector+.5)-.5);
          float edge = clamp(fwidth(sector),.001,.5);
          float joint = (1.-smoothstep(.008,.008+edge,seam))*(1.-smoothstep(.16,.46,edge));
          float panel = .86+.085*cos(floor(sector+.5)*2.749);
          outgoingLight *= mix(vec3(.035,.068,.135),vec3(panel),light)*(1.-.48*joint);
          #include <opaque_fragment>
        `);
      };
    }
  });
}

// A chart-sized counterpart to the flyable megastructures. Keep the aperture
// open, and let the planet and the ring occlude each other in depth.
export function createRouteLandmark(id, planets, disk, retireMaterial) {
  if (id === 'ancient-gate') {
    const gate = createSharedStargateAsset({radius:8.6, opacityScale:.85, retireMaterial});
    gate.group.rotation.set(-.38, .45, .32);
    disk.add(gate.group);
    return {
      update(time, dt, focused) {
        gate.group.visible = !focused;
        const a = time*.027 + .44;
        gate.group.position.set(112*Math.cos(a), 10*Math.sin(2*a), 112*Math.sin(a));
        gate.update(time,dt);
      },
      dispose() { gate.dispose(); },
    };
  }
  if (id !== 'imperial-core') return null;
  const city = planets.find(p=>p.body.id==='imp-ecum');
  const station = new THREE.Group();
  station.name = 'Imperial homeport · split orbital habitat';
  // Match the twin arcs in flight. Decode on entry only. Ignore late results
  // when the player has already moved on to another system.
  let retired = false;
  const url = typeof window !== 'undefined' && (window.__ATLAS_STATION_URL__
    || (window.location?.protocol !== 'file:' && './assets/combat/atlas-station.glb'));
  station.rotation.set(.34,.21,-.29);
  city.spinPivot.add(station);
  if (url) getSharedStargateLoader().load(url, ({scene}) => {
    if (retired) return;
    const bounds = new THREE.Box3().setFromObject(scene);
    const size = bounds.getSize(new THREE.Vector3());
    scene.position.sub(bounds.getCenter(new THREE.Vector3()));
    station.scale.setScalar(city.body.radius * 4.3 / Math.max(size.x,size.z));
    applyElysanthemStargateDialect(scene, {pearlEmissive:.29, pearlEnv:1.12, goldEmissive:.37});
    shadeHomeport(scene, station, city);
    station.add(scene);
  }, undefined, error => console.warn('Atlas station unavailable',error));
  return {
    update(time) { station.rotation.y = .21 + time*.025; },
    dispose() { retired = true; },
  };
}
