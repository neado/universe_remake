import * as THREE from 'three';
import { mountSurveyLeaf } from './traveller-details.js';

const { clamp, smoothstep } = THREE.MathUtils;

// Keep the book, cuffs and fingers from the same GLB as the walker. Bake the
// authored relaxed grip once, on demand, before the locomotion mixer runs.
// Each side becomes a single vertex-coloured draw, independent of world depth.
function bakeGrip(model, side) {
  const name = 'J_Bip_' + side + '_Hand';
  const wrist = model.getObjectByName(name);
  if (!wrist) return null;
  const origin = wrist.getWorldPosition(new THREE.Vector3()), point = new THREE.Vector3();
  const positions = [], colours = [], indices = [];
  // Aim each sleeve down towards the near edge, retaining the authored grip.
  // Keep the entire cuff rigid, including its separate embroidered edge.
  const elbow = model.getObjectByName('J_Bip_' + side + '_LowerArm')
    .getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
  const basis = side === 'R' ? new THREE.Euler(.55,2.58,.68,'YXZ') : new THREE.Euler(2.18,.18,0,'YXZ');
  const direction = new THREE.Vector3(side === 'R' ? .44 : -.55,-1,.64).normalize()
    .applyQuaternion(new THREE.Quaternion().setFromEuler(basis).invert());
  const bend = new THREE.Quaternion().setFromUnitVectors(elbow,direction);
  const include = new RegExp('^J_Bip_' + side + '_(LowerArm|Hand|Index|Little|Middle|Ring|Thumb)');
  model.traverse(part => {
    if (!part.isSkinnedMesh) return;
    const { attributes, index } = part.geometry;
    const skin = attributes.skinIndex;
    if (!skin || !part.material.color) return;
    const selected = part.skeleton.bones.map(b => include.test(b.name));
    const map = new Int32Array(skin.count).fill(-1);
    const colour = part.material.color;
    for (let i=0; i<skin.count; ++i) {
      if (!selected[skin.getX(i)]) continue;
      map[i] = positions.length / 3;
      part.getVertexPosition(i,point).applyMatrix4(part.matrixWorld).sub(origin);
      if (part.skeleton.bones[skin.getX(i)].name.endsWith('_LowerArm')) {
        const along = point.dot(elbow);
        point.addScaledVector(elbow,Math.max(0,along-.073)*.46).applyQuaternion(bend);
      }
      positions.push(point.x,point.y,point.z);
      colours.push(colour.r,colour.g,colour.b);
    }
    const span = index?.count ?? skin.count;
    for (let i=0; i<span; i+=3) {
      const a = map[index ? index.getX(i) : i], b = map[index ? index.getX(i+1) : i+1];
      const c = map[index ? index.getX(i+2) : i+2];
      if (a>=0 && b>=0 && c>=0) indices.push(a,b,c);
    }
  });
  if (!indices.length) return null;
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shape.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  const grip = new THREE.Mesh(shape,new THREE.MeshPhongMaterial({
    vertexColors:true, shininess:16, specular:0x15191e, side:THREE.DoubleSide, toneMapped:false,
  }));
  const joint = new THREE.Group();
  joint.name = name;
  wrist.getWorldQuaternion(joint.quaternion);
  wrist.getWorldScale(joint.scale);
  grip.add(joint);
  grip.name = side === 'R' ? 'Field journal · leather and gilt' : 'Traveller · sampling hand';
  return grip;
}

// A near-field pass allows the reader to lean over a console without the
// scenery cutting through the pages. Preserve the renderer for the next view.
export function nearField(fov) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov,1,.018,8);
  scene.add(new THREE.HemisphereLight(0xfff9ee,0x9daccc,1.8));
  const key = new THREE.DirectionalLight(0xfff0d6,2.25);
  key.position.set(-2,3,2);
  scene.add(key);
  return {
    scene, camera,
    render(renderer,aspect) {
      if (camera.aspect !== aspect) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
      const clear = renderer.autoClear;
      try {
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(scene,camera);
      } finally { renderer.autoClear = clear; }
    },
    dispose() {
      const resources = new Set();
      scene.traverse(part => {
        if (part.geometry) resources.add(part.geometry);
        if (part.material) {
          resources.add(part.material);
          if (part.material.map) resources.add(part.material.map);
        }
      });
      for (const resource of resources) resource.dispose();
      scene.clear();
    },
  };
}

export function createJournalView(model) {
  model.updateMatrixWorld(true);
  const right = bakeGrip(model,'R'), left = bakeGrip(model,'L');
  if (!right) return null;
  const view = nearField(61);
  view.scene.add(right);
  if (left) view.scene.add(left);
  const chart = mountSurveyLeaf(right,true);
  return {
    ...view, right, left,
    update(motion,step,time,aspect,reduced,windmill) {
      const t = motion.gestureTime ?? 0;
      const weight = motion.gesture ? smoothstep(t,0,.18) * (1-smoothstep(t,.48,.82)) : 0;
      const read = motion.gesture === 'call' ? 0 : weight;
      const phase = motion.stride ?? 0;
      const gait = reduced || motion.airborne || motion.skating ? 0 : clamp(motion.speed/5,0,1);
      const pass = motion.traverse;
      const brace = Math.max(Math.abs(motion.wall),motion.glide*.68,pass ? Math.sin(Math.PI*pass.t) : 0);
      const swing = reduced ? 0 : .033*motion.carve + .015*motion.strafe;
      const sway = reduced ? 0 : Math.sin(phase)*gait*.015 + Math.sin(time*1.9)*.0028;
      const dip = reduced ? 0 : Math.abs(Math.sin(phase))*gait*.013 + .025*motion.landing + .04*motion.slide
        + .068*motion.dash + .043*motion.ski + .07*Math.sin(motion.roll*Math.PI) - .029*motion.pushOff;
      const size = clamp(aspect*.96,.36,.84), width = smoothstep(aspect,.45,1.76);
      const reach = .004+.123*width, x = .10+.13*width;
      right.scale.setScalar(size);
      right.position.set(reach*(1-.22*read)+sway+swing,-.179-.09*width+(.031+.05*width)*read-dip,-.625+.035*read);
      right.rotation.set(.55-.11*read,2.58-.15*read,.68+sway*2-.2*read+swing*3,'YXZ');
      chart?.({ gesture:motion.gesture, weight },step,reduced,windmill);
      if (!left) return;
      left.visible = (weight > .02 && motion.gesture !== 'scan') || brace > .04;
      if (left.visible) {
        const call = motion.gesture === 'call';
        left.scale.setScalar(size);
        left.position.set(-x*(call ? .82 : .4)-brace*.055,-.45+weight*(call ? .41 : .36)+brace*.36,-.46-.13*weight-.12*brace);
        left.rotation.set(call ? 3.14 : 2.18, .18, call && !reduced ? .34*Math.sin(t*14) : -.09, 'YXZ');
      }
    },
  };
}
