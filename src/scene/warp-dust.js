import { createSignatureUniforms } from './warp-signatures.js';
import { warpCurrents } from './warp-currents.js';

// All four warp cameras use the same finite-shutter exposure. The vanishing
// point follows the flight vector. The near limit is the viewport edge, not
// the ship's origin (which can be 23 units ahead of the chase camera).
export function createWarpDust(THREE) {
  const geometry = new THREE.PlaneGeometry(1, 1, 1, 5);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...createSignatureUniforms(),
      uTravel: { value: 0 },
      // Last azimuth of the charged rim, in radians. Reset at every launch.
      uRelease: { value: 0 },
      uOpacity: { value: 0 },
      uStretch: { value: 0 },
      uAccent: { value: new THREE.Color(0.62, 0.79, 1.0) },
    },
    transparent: true, depthWrite: false, depthTest: false,
    toneMapped: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTravel, uStretch, uOpacity;
      uniform vec3 uAccent;
      ${warpCurrents}
      varying vec2 vLocal;
      varying vec3 vTint;
      varying float vTail, vEnergy, vNear;

      // Perspective travel through a shell of finite depth. Integrate the
      // previous position analytically, so shutter length is independent of FPS.
      float project(float age, float depth) {
        return age / (1. + depth * (1. - age));
      }
      void main() {
        vec3 seed = instanceMatrix[3].xyz;
        float size = instanceMatrix[0][0];
        float rate = instanceMatrix[1][1];
        float layer = instanceMatrix[2][2];
        float mid = step(.5,layer);
        float close = step(1.5,layer);
        float age = fract(seed.z + uTravel * rate);
        float depth = .65 + .85 * mid + .46 * close;
        float grain = fract(seed.z*71.31);
        float shutter = (.007 + .022 * mid + .044 * close) * uStretch * (.36 + .72 * grain*grain);
        float t = project(age,depth);
        float past = project(max(0.,age-rate*shutter),depth);

        // Use the actual distance to the edge along this ray, including on
        // portrait screens. Keep the velocity perpendicular to the cross-section.
        float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
        vec2 scale = vec2(1./aspect, 1.);
        float theta = atan(seed.y,seed.x);
        vec4 flow = currentAt(theta,t,uTravel,seed.z,layer);
        vec2 ray = flow.xy;
        vec2 ndc = ray * scale;
        vec3 back = modelViewMatrix[2].xyz;
        vec2 focus = clamp(-back.xy / max(.3,back.z) * projectionMatrix[1][1] * scale,
                           vec2(-.23,-.18),vec2(.23,.18));
        vec2 edge = (vec2(1.) - sign(ndc) * focus) / max(abs(ndc),vec2(.0001));
        float reach = min(edge.x,edge.y);
        float start = .035 + .058 * mid + .135 * close;
        float range = 1.27 + .22 * close - start;
        float radius = start + range*t;
        vec2 center = focus + ndc * (radius * reach);
        float distance = length((center-focus)/scale);
        float fade = smoothstep(.075,.38,distance) * smoothstep(0.,.17,age)
                   * (1.-smoothstep(.94,1.,age));
        // The free-flight scene draws dust over the opaque hull. Reserve the
        // projected silhouette while allowing close passes around the tips.
        vec4 ship = modelViewMatrix[3];
        if (ship.z < -2.) {
          vec2 fromShip = center/scale + ship.xy * projectionMatrix[1][1]/ship.z;
          fade *= smoothstep(.087,.185,length(fromShip));
        }
        float width = (.0054 + .0017*mid + .002*close) * size;
        float span = min(.42,reach*range*(t-past));
        vTail = max(.08,span / width);
        vLocal = vec2(position.x*2.,mix(-vTail-1.,1.,uv.y));
        // Sample along the real shutter arc; straight quads would snap off
        // the orbital stream or the pulse at the ends of a long exposure.
        float lag = clamp(-vLocal.y/vTail,-.16,1.);
        float track = t - lag*span/(range*reach);
        vec2 tangent = currentAt(theta,track,uTravel-shutter*lag,seed.z,layer).xy;
        vec2 normal = vec2(tangent.y,-tangent.x);
        vec2 path = tangent*(radius*reach + vLocal.y*width) + normal*vLocal.x*width;
        gl_Position = vec4(focus + path*scale,0.,1.);

        vNear = close;
        vec3 tint = mix(uTonesA,uTonesB,flow.w);
        vTint = mix(tint,mix(instanceColor,uAccent,.26),.13+.16*close);
        vEnergy = uOpacity * fade * (.32 + .34*mid + .28*close)
                * (.48+.54*size) * (.6+.54*min(1.,radius))
                * mix(.38+.62*grain,1.,close) * flow.z;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vLocal;
      varying vec3 vTint;
      varying float vTail, vEnergy, vNear;
      void main(){
        float d2 = dot(vLocal,vLocal);
        float x = vLocal.x;
        float behind = max(0.,-vLocal.y);
        float f = clamp(behind/vTail,0.,1.);
        float falloff = (1.-f)*(1.-f);
        float core = exp(-d2*19.);
        float glint = exp(-d2*4.5);
        float streak = exp(-x*x*(26.+36.*f));
        float scatter = exp(-x*x*5.6);
        float tail = falloff * smoothstep(0.,.32,behind);
        float light = core*1.42 + glint*.36 + tail*(streak*.68 + scatter*(.15+.11*vNear));
        if (light*vEnergy < .002) discard;
        vec3 tint = mix(vTint,vec3(1.,.99,.94),.62*core + .05*streak);
        gl_FragColor = vec4(tint*light, min(1.,vEnergy));
        // The chart blends straight into the display. The explorer blends
        // in a linear HDR buffer. Preserve low-energy tails on the former.
        gl_FragColor.rgb = mix(gl_FragColor.rgb,linearToOutputTexel(gl_FragColor).rgb,.52);
      }
    `,
  });

  let seed = 0x6d2b79f5;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Three depth populations in one static draw. Pack ray, starting phase,
  // size, speed and population into the instance attributes.
  const mesh = new THREE.InstancedMesh(geometry, material, 864);
  mesh.name = 'WarpStarDust';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const palette = [
    [0.16,0.50,1.0], [0.65,0.87,1.0], [1.0,0.67,0.32],
    [0.18,0.84,1.0], [0.63,0.51,1.0], [0.48,0.72,1.0],
  ].map(rgb => new THREE.Color(...rgb));
  const matrix = new THREE.Matrix4();
  for (let i=0;i<mesh.count;i++) {
    const layer = i < 448 ? 0 : i < 768 ? 1 : 2;
    const a = random()*Math.PI*2;
    const rate = [.34,.83,1.38][layer] * (.76 + .51*random());
    matrix.makeScale(.68 + .76*random()**2,rate,layer);
    matrix.setPosition(Math.cos(a),Math.sin(a),random());
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,palette[Math.floor(random()*palette.length)]);
  }
  return mesh;
}

// Do not slave dust to the galaxy backdrop's opacity. The drive breaks through
// early in cruise and coasts into the expanding exit wave without a jump cut.
export function stellarDrive(phase, p) {
  if (phase === 'charging') return .43*p*p;
  if (phase === 'exit') return .64*(1-p)**2.4;
  const ramp = Math.min(1,p/.12);
  const brake = Math.max(0,(p-.73)/.27);
  return .43 + .51*ramp*ramp*(3-2*ramp) + .16*Math.sin(Math.PI*p)
    + .28*Math.exp(-(((p-.135)/.071)**2)) - .30*brake*brake*(3-2*brake);
}

export function advanceWarpDust(mesh, dt, drive) {
  const { uTravel, uOpacity, uStretch } = mesh.material.uniforms;
  mesh.visible = drive > .008;
  uOpacity.value = Math.min(1.24,1.12 * Math.sqrt(Math.max(0,drive)));
  uStretch.value = .08 + 1.18 * drive * drive;
  if (mesh.visible) uTravel.value += Math.min(.08,Math.max(0,dt)) * (.085 + drive*1.05);
}
