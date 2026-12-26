import * as THREE from 'three';

// Both the sculpted GLB and the chart mesh have UVs around the circumference.
// Find the outward lip in the deformed cross-sections. The GLB has the 120°
// offsets baked into its vertices, while the chart rotates three copies.
const samples = 60;
function sampleLip(band, rail) {
  const uv = band.geometry.getAttribute('uv');
  const sections = new Map();
  for (let i = 0; i < uv.count; i++) {
    const u = Math.round(uv.getX(i) * 10000) % 10000;
    if (!sections.has(u)) sections.set(u, []);
    sections.get(u).push(band.getVertexPosition(i, new THREE.Vector3()));
  }
  const rows = Array.from(sections.keys()).sort((a,b) => a-b).map(k => sections.get(k));
  const centre = new THREE.Vector3();
  for (const row of rows) for (const point of row) centre.addScaledVector(point, 1 / (row.length * rows.length));
  for (let i = 0; i < samples; i++) {
    const row = rows[Math.floor(i * rows.length / samples)];
    const lip = row.reduce((a,b) => a.distanceToSquared(centre) > b.distanceToSquared(centre) ? a : b);
    rail[i].copy(lip).sub(centre).multiplyScalar(1.035).add(centre);
  }
}

const vertexShader = /* glsl */ `
  attribute vec4 aOrbit;
  uniform vec3 uRail[${samples}], uAft;
  uniform float uMotor, uDrive, uAngle;
  uniform vec4 uFlow;
  uniform float uBeat, uLobes;
  varying vec2 vUv;
  varying float vArc, vFade, vWarm;

  vec3 path(float phase, float life) {
    float slot = fract(phase) * ${samples}.;
    int k = int(floor(slot));
    vec3 rim = mix(uRail[k], uRail[(k+1)%${samples}], fract(slot));
    float exitAge = max(0., (life-.63)/.37);
    float enterAge = max(0., 1.-life/.29);
    // Tangential capture at the outer lip, then slip free down the ship axis.
    float lift = .018 + .11*aOrbit.x + .72*enterAge*enterAge + .36*exitAge;
    // Extend the same field beyond the rim. The tip still locks to the
    // sampled lip while released particles wind up in the drive current.
    float release = exitAge*exitAge + enterAge*enterAge;
    float twist = uFlow.y*release*(.7+.44*sin(uBeat+aOrbit.z));
    vec3 swirl = cross(uAft,rim);
    rim += swirl*sin(twist)+cross(uAft,swirl)*(1.-cos(twist));
    rim *= 1. + lift + .13*release*sin(uBeat+phase*6.283185*uLobes);
    return rim + uAft * (exitAge*exitAge*(3.+3.8*uDrive) - enterAge*enterAge*2.4);
  }
  void main(){
    vUv = uv;
    vArc = step(aOrbit.w,0.);
    vWarm = step(aOrbit.z,0.);
    float speed = .31 + .11*aOrbit.x;
    float age = fract(aOrbit.y + uMotor*speed);
    float life = mix(age,.46,vArc);
    float behind = 1.-uv.y;
    float wing = mix(.012+.026*aOrbit.w,.165,vArc);
    float phase = aOrbit.z*(uAngle + aOrbit.x*.31 - behind*wing) + vWarm*.49;
    float localLife = max(0.,life - behind*.034*(1.-vArc));
    vec3 p = path(phase,localLife);
    vec3 next = path(phase + aOrbit.z*.002,localLife+.002*(1.-vArc));
    vec4 eye = modelViewMatrix*vec4(p,1.);
    vec3 delta = mat3(modelViewMatrix)*(next-p);
    vec2 tangent = delta.xy + eye.xy*delta.z/max(.001,-eye.z);
    vec2 side = vec2(tangent.y,-tangent.x)/max(length(tangent),.00001);
    float scale = length(modelViewMatrix[0].xyz);
    float halfWidth = max(.0032*abs(eye.z),scale*(.044+.022*abs(aOrbit.w)));
    eye.xy += side * (uv.x*2.-1.) * halfWidth * (1.+vArc*1.7);
    gl_Position = projectionMatrix*eye;
    vFade = smoothstep(0.,.16,life)*(1.-smoothstep(.63,1.,life)) * uDrive;
    vFade *= mix(.16+.52*aOrbit.w,.85,vArc);
    float phaseBeat = uBeat+vWarm*3.141593;
    if (uFlow.x == 6.) phaseBeat = uBeat;
    if (uFlow.x == 3. || uFlow.x == 7. || uFlow.x == 8.) {
      float slot = .5+.5*cos(phase*uLobes*6.283185-phaseBeat);
      vFade *= mix(.3,1.38,slot);
    } else {
      vFade *= .82+.33*cos(phaseBeat);
    }
  }
`;
const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  varying float vArc, vFade, vWarm;
  uniform vec3 uTonesA, uTonesB;
  void main(){
    float x = 2.*vUv.x-1.;
    float s = vUv.y;
    float peak = exp(-pow(abs(s-.86)*9.,2.));
    float gate = s*s*smoothstep(0.,.11,1.-s);
    float ion = exp(-x*x*22.)*(gate+.88*peak);
    float glow = exp(-x*x*4.)*(.32*gate+.49*peak);
    vec3 gas = mix(uTonesA,uTonesB,vWarm);
    vec3 rgb = gas*(ion+glow) + vec3(.77,.92,1.)*peak*ion;
    gl_FragColor = vec4(rgb*(1.+.6*vArc),vFade);
    gl_FragColor.rgb = mix(gl_FragColor.rgb,linearToOutputTexel(gl_FragColor).rgb,.52);
  }
`;

// Each draw follows its actual moving band. No per-frame buffer uploads.
export function createRibbonFlow(pivot, aftSign, hull) {
  const {uFlow,uLobes,uTonesA,uTonesB,uRibbonPulse} = hull;
  const beat = {value:0};
  const drive = { value:0 };
  const motor = { value:0 };
  const angle = { value:0 };
  const inverse = new THREE.Quaternion();
  const streams = pivot.children.filter(b => b.isMesh && b.name.startsWith('Starship_Ribbon_')).map((band,index) => {
    const rail = Array.from({length:samples}, () => new THREE.Vector3());
    const aft = new THREE.Vector3();
    const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1,1,6));
    const count = 74;
    const seeds = new Float32Array(count*4);
    for (let i=0;i<count;i++) {
      const head = i<2;
      seeds.set([head ? 0 : (i*.618034)%1, (i*.417+index*.37)%1,
        i%2 ? -1 : 1, head ? -1 : (i*.75488)%1],i*4);
    }
    geometry.setAttribute('aOrbit',new THREE.InstancedBufferAttribute(seeds,4));
    geometry.instanceCount = count;
    const material = new THREE.ShaderMaterial({
      uniforms: { uRail:{value:rail}, uAft:{value:aft}, uMotor:motor, uDrive:drive, uAngle:angle,
        uFlow,uLobes,uTonesA,uTonesB,uBeat:beat },
      vertexShader, fragmentShader, transparent:true, depthWrite:false,
      blending:THREE.AdditiveBlending, toneMapped:false,
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = 'RibbonIonStream';
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.visible = false;
    band.add(mesh);
    sampleLip(band,rail);
    return {mesh,band,rail,aft};
  });
  return {
    resample() { for (const {band,rail} of streams) sampleLip(band,rail); },
    update(amount,field) {
      if (field && amount>0) {
        uFlow.value.copy(field.uFlow.value);
        uTonesA.value.copy(field.uTonesA.value);
        uTonesB.value.copy(field.uTonesB.value);
        uLobes.value = field.uLobes.value;
      }
      drive.value = Math.min(1,Math.max(0,amount));
      motor.value = pivot.userData.motor?.phase ?? 0;
      beat.value = (field?.uTravel.value ?? 0)*uFlow.value.w;
      angle.value = (motor.value*.26+.054*uFlow.value.y*Math.sin(beat.value))%1;
      uRibbonPulse.value.set(angle.value-.165*.14,drive.value);
      if (field && drive.value>.48) field.uRelease.value = uRibbonPulse.value.x*Math.PI*2;
      for (const { mesh, band, aft } of streams) {
        mesh.visible = drive.value > .015;
        if (mesh.visible) {
          inverse.multiplyQuaternions(pivot.quaternion,band.quaternion).invert();
          aft.set(0,0,aftSign).applyQuaternion(inverse);
        }
      }
    },
  };
}
