import { Quaternion, Ray, Sphere, Vector3 } from 'three';

const finalLighting = 'gl_FragColor=vec4(light,1.);';
// Both versions of the natural stage expose an already tapered, static
// deposition mask. V2 feathers the cap instead of multiplying by it directly.
// Read the finished mask; never duplicate the renderer’s coverage calculation.
function hasDepositMask(shader) {
  return shader.includes('float stains=0.;')
    && shader.includes('stains=max(stains,deposition(')
    && (shader.includes('stains*=capDetail*')
        || shader.includes('stains*=smoothstep(0.,.24,capDetail)*'));
}
const streakCenter = new Vector3(-.58,-.55,.60).normalize();
// Place the procedural southern marks in the normally visible foreground
// limb without moving, steering or re-framing the player's actual camera.
const samples = [[-.16,-.56],[0,-.56],[.16,-.56],[0,-.73],[-.30,-.74],[.30,-.74],
                 [0,-.36],[0,0],[0,.35]];

function installModelView(primary) {
  const radius = primary.geometry.parameters.radius;
  const sphere = new Sphere();
  const ray = new Ray();
  const screen = new Vector3(), hit = new Vector3(), scale = new Vector3();
  const target = new Vector3(), original = new Vector3();
  const delta = new Quaternion(), originalOrientation = new Quaternion(), parentOrientation = new Quaternion();
  let saved = null;
  const before = primary.onBeforeRender;
  primary.onBeforeRender = function(renderer,scene,camera,...rest) {
    if (saved && camera.isPerspectiveCamera) {
      primary.getWorldPosition(sphere.center);
      primary.getWorldScale(scale);
      sphere.radius = radius*Math.max(scale.x,scale.y,scale.z);
      camera.getWorldPosition(ray.origin);
      for (const [x,y] of samples) {
        screen.set(x,y,.5).unproject(camera);
        ray.direction.copy(screen).sub(ray.origin).normalize();
        if (!ray.intersectSphere(sphere,hit)) continue;
        target.copy(hit).sub(sphere.center).normalize();
        if (primary.parent) target.applyQuaternion(primary.parent.getWorldQuaternion(parentOrientation).invert());
        originalOrientation.setFromEuler(saved);
        original.copy(streakCenter).applyQuaternion(originalOrientation);
        primary.quaternion.copy(delta.setFromUnitVectors(original,target)).multiply(originalOrientation);
        primary.updateMatrixWorld(true);
        break;
      }
    }
    before?.call(this,renderer,scene,camera,...rest);
  };
  primary.userData.tritonDepositView = {
    get active() { return Boolean(saved); },
    setActive(active) {
      if (Boolean(active) === Boolean(saved)) return false;
      if (active) saved=primary.rotation.clone();
      else {
        primary.rotation.copy(saved);
        saved=null;
        primary.updateMatrixWorld(true);
      }
      return true;
    },
  };
}

// Trace only the native static south-polar stain layer. This is a teaching
// view of model material, not a reconstructed deposit/vent survey.
export function enableTritonDepositObservation(primary) {
  const material = primary?.material;
  if (primary?.userData?.naturalTritonTerrain !== true || !primary.isMesh
      || primary.name !== 'grand-orbit-primary:triton' || !material?.isShaderMaterial
      || material.uniforms.uTritonDepositMode || !material.fragmentShader.includes(finalLighting)
      || !hasDepositMask(material.fragmentShader)) return primary;

  material.uniforms.uTritonDepositMode = { value: 0 };
  material.fragmentShader = 'uniform int uTritonDepositMode;\n' + material.fragmentShader.replace(finalLighting, /* glsl */ `
        if (uTritonDepositMode == 1) {
          // Wash out the modeled terrain/ice color without changing the
          // terminator or drawing markers for hypothetical active vents.
          float base= .32+.14*cap+.036*(mantle-.5);
          vec3 land=vec3(base*.958,base*.986,base);
          float darkPattern=smoothstep(.023,.52,stains);
          vec3 dryResidue=vec3(.035,.030,.030);
          light=mix(land,dryResidue,darkPattern*.97)
            * (.072+.928*smoothstep(-.041,.35,solar));
        }
        ${finalLighting}`);
  material.needsUpdate = true;
  installModelView(primary);
  return primary;
}
