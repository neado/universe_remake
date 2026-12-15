import * as THREE from 'three';

const { lerp, smoothstep } = THREE.MathUtils;

// Two segments per finger. Eight instances share one draw call per glove.
function glove(wrist, side, material) {
  const parts = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.0098,.02,3,7), material, 8);
  parts.name = 'Articulated glove';
  parts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parts.frustumCulled = false;
  wrist.add(parts);
  const bone = new THREE.Object3D();
  const lengths = [.036,.04,.038,.029];
  let previous = -1, lastPoint = false;
  return (curl,point) => {
    if (Math.abs(previous - curl) < .002 && Math.abs(lastPoint - point) < .002) return;
    previous = curl;
    lastPoint = point;
    for (let i=0; i<4; i++) {
      const bend = curl * (i === 0 ? 1 - point : 1);
      const spread = (i - 1.5) * (.036 + (1-bend) * .089) * side;
      const length = lengths[i];
      let x = (i - 1.5) * .019 * side, y = -.061, z = -.043;
      for (let k=0; k<2; k++) {
        const angle = -.055 - bend * (k ? 2.34 : 1.05);
        const size = length * (k ? .90 : 1);
        const dx = Math.sin(spread) * Math.cos(angle) * size;
        const dy = -Math.cos(spread) * Math.cos(angle) * size;
        const dz = -Math.sin(angle) * size;
        bone.position.set(x+dx*.5, y+dy*.5, z+dz*.5);
        bone.rotation.set(angle,0,spread,'ZXY');
        bone.scale.set(k ? .86 : .97,(size+.006)/.0396,k ? .86 : .97);
        bone.updateMatrix();
        parts.setMatrixAt(i*2+k,bone.matrix);
        x += dx; y += dy; z += dz;
      }
    }
    parts.instanceMatrix.needsUpdate = true;
  };
}

export function createSurveyHands(root, arms, material) {
  const left = glove(arms[0].wrist,-1,material);
  const right = glove(arms[1].wrist,1,material);
  // A tiny orbital diagram anchored between the hands. Localise the wrist
  // positions so rotating or translating the traveller never moves it away.
  const signal = new THREE.Group();
  signal.name = 'Wrist hologram';
  const cyan = new THREE.MeshBasicMaterial({color:0x74f8ff,toneMapped:false});
  const amber = new THREE.MeshBasicMaterial({color:0xffcc79,toneMapped:false});
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.036),cyan);
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(.108,.004,5,48),cyan);
  const trace = new THREE.Mesh(new THREE.TorusGeometry(.137,.003,5,48,4.9),amber);
  const axis = new THREE.Mesh(new THREE.TorusGeometry(.071,.003,5,40),cyan);
  orbit.rotation.x = .58;
  trace.rotation.x = -.87;
  axis.rotation.y = 1.23;
  signal.add(gem,orbit,trace,axis);
  root.add(signal);
  const inverse = new THREE.Matrix4(), other = new THREE.Vector3();
  return (action,t,weight,drive,air,reduced) => {
    const mix = action ? weight * smoothstep(t,.1,.42) * (1-smoothstep(t,1.19,1.53)) : 0;
    const grip = lerp(.44,.90,drive) * (1 - air * .64);
    const collect = action === 'sample';
    const scan = action === 'scan';
    left(lerp(grip,scan ? .39 : .17,mix),0);
    right(lerp(grip,collect ? .06 + .80*smoothstep(t,.88,1.28) : scan ? .73 : .03,mix),scan ? mix : 0);
    signal.visible = mix > .01 && (collect || scan || action === 'tune');
    if (!signal.visible) return;
    root.updateWorldMatrix(true,false);
    inverse.copy(root.matrixWorld).invert();
    arms[1].wrist.getWorldPosition(signal.position);
    if (!collect) signal.position.lerp(arms[0].wrist.getWorldPosition(other),.5);
    signal.position.applyMatrix4(inverse);
    signal.position.z -= collect ? .145 : .115;
    signal.position.y += collect ? .067 : .133;
    const spin = reduced ? 0 : t;
    signal.rotation.set(.13,spin*1.64,spin*.48);
    signal.scale.setScalar(mix * (collect ? .66 : scan ? .86 : 1.34));
    trace.rotation.z = spin*2.5;
    gem.rotation.y = -spin*3.25;
  };
}
