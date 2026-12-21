import * as THREE from 'three';

// Each seed starts at a fixed radius. As the shock passes, fragments lift
// out of the sheet and curl in the two opposing currents of the drive.
export function createWaveSparks(uniforms) {
  const count = 512;
  const geometry = new THREE.PlaneGeometry(1,1);
  const seeds = new Float32Array(count*4);
  let state = 0x51a7;
  function random() {
    state = (Math.imul(state,1664525)+1013904223) >>> 0;
    return state/4294967296;
  }
  for (let i=0;i<count;i++) {
    seeds.set([(i+random())/count*Math.PI*2,random(),random(),random()],i*4);
  }
  geometry.setAttribute('aSpray',new THREE.InstancedBufferAttribute(seeds,4));
  const material = new THREE.ShaderMaterial({
    uniforms, transparent:true, blending:THREE.AdditiveBlending, toneMapped:false,
    depthWrite:false, depthTest:false,
    vertexShader: `
      uniform float uFront,uProgress,uStrength,uAspect,uLobes,uTurn;
      uniform vec4 uFlow;
      uniform vec3 uTonesA,uTonesB;
      attribute vec4 aSpray;
      varying vec3 vColor;
      varying float vEnergy,vTail;
      varying vec2 vUV;
      void main() {
        float theta = aSpray.x;
        float launch = .065+aSpray.y*1.64;
        float age = uFront-launch;
        float t = clamp(age,0.,.59);
        float hand = step(.5,aSpray.z)*2.-1.;
        float radius = launch+t*(.42+.82*aSpray.w);
        float angle = theta + hand*uFlow.y*t*t*.49;
        float pulse = .5+.5*cos((angle-uTurn)*uLobes);
        float size = (.0042+.008*aSpray.z*aSpray.z)*(.79+.4*pulse);
        vec2 ray = vec2(cos(angle),sin(angle));
        vec2 tangent = vec2(-ray.y,ray.x);
        float curl = hand*uFlow.y*t*radius;
        vec2 dir = normalize(ray+curl*tangent);
        vTail = .42 + t*(7.+28.*pow(aSpray.w,4.));
        vUV = vec2(mix(-1.-vTail,1.,uv.x),position.y*2.);
        vec2 point = radius*ray + size*(dir*vUV.x + vec2(-dir.y,dir.x)*vUV.y);
        gl_Position = vec4(point/vec2(uAspect,1.),0.,1.);
        vEnergy = smoothstep(-.04,.02,age)*(1.-smoothstep(.08,.53,age))
                * smoothstep(.0,.11,uProgress)*(1.-smoothstep(.67,.96,uProgress))
                * (.41+.65*pulse)*uStrength;
        vColor = mix(uTonesA,uTonesB,step(0.,hand));
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vEnergy,vTail;
      varying vec2 vUV;
      void main(){
        float core = exp(-dot(vUV,vUV)*8.);
        float tail = exp(-vUV.y*vUV.y*16.)*pow(clamp(1.+vUV.x/vTail,0.,1.),2.)
                   * smoothstep(0.,.22,-vUV.x);
        if ((core+tail)*vEnergy < .003) discard;
        gl_FragColor = vec4(vColor*(core+tail*.83)+.72*core,vEnergy);
      }
    `,
  });
  const sparks = new THREE.InstancedMesh(geometry,material,count);
  sparks.name = 'WarpWaveSparks';
  sparks.frustumCulled = false;
  sparks.renderOrder = 1001;
  return sparks;
}
