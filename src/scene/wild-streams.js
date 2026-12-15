import * as THREE from 'three';
import { noise } from './wild-sky.js';

export const light = {
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  toneMapped: false, side: THREE.DoubleSide,
};
export function disk(body,inner,outer,axis,uniforms,hot) {
  const geom = new THREE.RingGeometry(inner,outer,256,1);
  const material = new THREE.ShaderMaterial({
    ...light, blending: hot ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...uniforms, span: { value: [inner,outer] }, hot: { value: hot } },
    vertexShader: `varying vec3 loc;
      varying float depth;
      void main(){
        loc=position;
        vec4 v=modelViewMatrix*vec4(position,1.);
        depth=-v.z;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: noise+`
      varying vec3 loc;
      varying float depth;
      uniform vec2 span;
      uniform bool hot;
      void main(){
        float r=length(loc.xy), x=(r-span.x)/(span.y-span.x);
        float a=atan(loc.y,loc.x);
        float edge=smoothstep(0.,.035,x)*(1.-smoothstep(.91,1.,x));
        float nearFade=smoothstep(1.,hot?12.:32.,depth);
        if(hot){
          vec3 q=vec3(rot(-seconds*.39+x*5.)*normalize(loc.xy),x*6.);
          float streaks=fb(q*vec3(3.,3.,8.));
          float arm=.5+.5*sin(a*3.+x*13.-seconds*1.7);
          vec3 tint=mix(vec3(.52,.84,1.12),vec3(.74,.34,.92),x);
          float power=(.44+.54*arm)*streaks*streaks*1.62;
          gl_FragColor=vec4(tint,power*edge*nearFade*(1.45-x)*(1.+flash*.85));
        }else{
          float line=n3(vec3(r*4.2,1.,1.));
          float fine=n3(vec3(r*11.5,2.3,1.));
          float bands=fb(vec3(r*.35,0.,0.));
          float lane=smoothstep(3.6,5.2,abs(r-139.))*smoothstep(.55,1.1,abs(r-108.));
          float shade=.22+.78*smoothstep(-.48,.2,cos(a+.24));
          vec3 tint=mix(vec3(.45,.33,.27),vec3(1.08,.94,.74),bands+.14*line+.08*fine);
          gl_FragColor=vec4(tint*shade,(.34+.32*bands+.42*line+.18*fine)*edge*nearFade*lane*.92);
        }
      }`,
  });
  const ring=new THREE.Mesh(geom,material);
  ring.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),axis.clone().normalize());
  ring.position.copy(body.center);
  ring.renderOrder=1;
  return ring;
}

// Each particle has a phase, an azimuth, a transverse radius and an energy.
// Evaluate its actual 3-D position before projection, even when inside a tail.
const paths = {
  current: `
    float u=fract(seed.x+seconds*(.083+.031*seed.w));
    float k=1.-u;
    vec3 p=k*k*k*vec3(-30.,4.,-83.)+3.*k*k*u*vec3(-1.,1.,-84.)
      +3.*k*u*u*vec3(31.,26.,-64.)+u*u*u*vec3(54.,6.32,-72.);
    float theta=a+u*9.-seconds*.47;
    float width=(2.0+4.2*u+flash)*pow(seed.z,1.35);
    p+=vec3(.14*cos(theta),sin(theta),cos(theta))*width;
    color=mix(vec3(1.,.28,.06),vec3(.38,.72,1.),smoothstep(.26,.96,u));
    color+=vec3(.34,.30,.18)*(1.-seed.z);
    power=(.16+.36*seed.w)*(.34+flash*.48)*smoothstep(0.,.08,u)*(1.-smoothstep(.74,.98,u));
    radius=.038+.26*pow(seed.w,4.2);`,
  corona: `
    float u=fract(seed.x+seconds*.12);
    float b=floor(seed.w*7.);
    float theta=3.14159*u;
    float reach=3.+7.*fract(b*7.31);
    float side=cos(theta)*reach+sin(theta)*sin(b*32.)*4.;
    float height=sin(theta)*(2.+reach*.7+sin(b+seconds*.5));
    vec3 p=vec3(29.5+height,side,seed.z*3.);
    p+=vec3(1.1*sin(a),cos(a),sin(a*3.))*seed.z*(1.6+sin(theta));
    p.xy=rot(.98*b+.5*cos(b*4.)) * p.xy;
    p.z+=cos(b*17.)*10.;
    p+=vec3(-48.,5.,-106.);
    color=vec3(1.,.27,.036);
    radius=.28+.3*seed.z;
    power=.15*seed.z;`,
  tail: `
    bool ion=seed.w>.39;
    float u=fract(seed.x+seconds*(ion?.096:.055));
    float w=pow(seed.z,1.38);
    float beam=floor(a*2.);
    float fil=sin(beam*27.);
    float theta=a+u*1.3+seconds*.056;
    float spread=(ion?5.+u*14.:8.+u*32.)*w;
    vec3 p=vec3(-20.,-3.,-78.)+vec3(1.,.31,-.54)*u*182.;
    p.y+=ion?sin(u*12.-seconds*.81)*u*4.+fil*u*7.:-u*u*148.;
    p+=vec3(.35*sin(theta),sin(theta),cos(theta))*spread;
    p.z+=sin(beam*32.)*u*8.;
    color=ion?mix(vec3(.28,.80,1.),vec3(.13,.26,.96),u):vec3(1.,.69,.36);
    power=(ion?.065:.095)*(1.-smoothstep(.04,1.,u))*(.55+.42*flash+.45*w);
    radius=.11+.54*fract(seed.w*92.)*fract(seed.w*7.);`,
  jets: `
    float u=fract(seed.x+seconds*(.18+.19*seed.w));
    float b=floor(seed.w*8.);
    vec3 dir=normalize(vec3(-.8+.6*sin(3.*b),cos(b*8.2),.32+.6*sin(5.*b)));
    vec3 p=vec3(-20.,-3.,-78.)+dir*(6.+u*(13.+flash*14.))
        +vec3(1.,.22,-.54)*u*u*28.;
    p+=vec3(.64*sin(3.*a),sin(a),cos(a))*seed.z*(.8+6.*u);
    color=vec3(.34,.8,1.);
    power=.18*(1.-u)*(.48+flash);
    radius=.072+.4*seed.z;`,
  rings: `
    float r=91.+seed.x*92.;
    float theta=a+seconds*.017*pow(139./r,1.5);
    vec3 p=vec3(cos(theta)*r,0.,sin(theta)*r);
    p.y=.24*p.x-.15*p.z+(seed.z-.5)*5.;
    p+=vec3(48.,28.,-177.);
    color=mix(vec3(.58,.78,1.),vec3(1.,.88,.70),seed.z);
    power=smoothstep(3.8,6.,abs(r-139.))*(.18+.52*seed.w)*(.8+flash*.55);
    radius=.032+.11*pow(seed.w,3.4);`,
  dust: `
    vec3 p=seed.xyz*vec3(310.,210.,320.)-vec3(155.,105.,222.);
    color=vec3(.68,.82,1.);
    power=.69*seed.w;
    radius=.022+.1*pow(seed.w,6.);`,
};

export function stream(kind,count,uniforms,random) {
  const geom=new THREE.BufferGeometry();
  const seeds=new Float32Array(count*4);
  for(let i=0;i<seeds.length;i++)seeds[i]=random();
  geom.setAttribute('seed',new THREE.BufferAttribute(seeds,4));
  geom.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
  const points=new THREE.Points(geom,new THREE.ShaderMaterial({
    ...light, uniforms,
    vertexShader: `uniform float seconds,flash;
      uniform vec2 pixels;
      attribute vec4 seed;
      varying vec3 tint;
      mat2 rot(float t){return mat2(cos(t),sin(t),-sin(t),cos(t));}
      void main(){
        float a=seed.y*6.28318;
        float power=0.,radius=0.;
        vec3 color=vec3(0.);
        ${paths[kind]}
        vec4 v=modelViewMatrix*vec4(p,1.);
        float s=radius*pixels.y*projectionMatrix[1].y/max(.1,-v.z);
        gl_PointSize=clamp(s,1.,95.);
        tint=color*power*min(1.,s*s)*smoothstep(.5,5.,-v.z);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `varying vec3 tint;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(tint,exp(-dot(p,p)*4.)*(1.-smoothstep(.6,1.,length(p))));
      }`,
  }));
  points.frustumCulled=false;
  points.renderOrder=3;
  return points;
}

/**
 * 连续体积等离子体流管与彗尾丝带层（与离散粒子流交融，告别“散落圆点”廉价感）。
 */
export function buildBinaryBridgeVolume(uniforms) {
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(-30, 4, -83),
    new THREE.Vector3(-1, 1, -84),
    new THREE.Vector3(31, 26, -64),
    new THREE.Vector3(53, 6.4, -73),
  );
  const segs = 96;
  const radialSegs = 20;
  const frames = curve.computeFrenetFrames(segs, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, p);
    n.copy(frames.normals[i]);
    b.copy(frames.binormals[i]);
    const r = (1.85 + 3.8 * Math.sin(Math.PI * Math.pow(u, 0.85)) + 1.4 * u);
    for (let j = 0; j <= radialSegs; j += 1) {
      const v = j / radialSegs;
      const a = v * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(
        p.x + (n.x * ca + b.x * sa) * r,
        p.y + (n.y * ca + b.y * sa) * r,
        p.z + (n.z * ca + b.z * sa) * r,
      );
      uvs.push(u, v);
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * stride + j;
      const c = a + stride;
      indices.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    ...light,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: noise + /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float ndv = abs(dot(normalize(vNormalW), viewDir));
        float softVol = pow(ndv, 1.35);
        float u = vUv.x;
        float v = vUv.y;
        float flow = fb(vec3(u * 9.5 - seconds * 0.72, sin(v * 6.28318) * 1.4, cos(v * 6.28318) * 1.4 + u * 3.0));
        float filament = smoothstep(0.24, 0.86, flow);
        float ends = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.76, 1.0, u));
        vec3 hotCol = mix(vec3(1.05, 0.38, 0.09), vec3(0.46, 0.82, 1.18), smoothstep(0.22, 0.90, u));
        hotCol += vec3(0.55, 0.46, 0.26) * pow(ndv, 2.0) * filament;
        float alpha = softVol * ends * (0.24 + 0.56 * filament) * (0.96 + flash * 0.55);
        gl_FragColor = vec4(hotCol * alpha, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Wild_BinaryBridgeVolume';
  mesh.renderOrder = 2;
  return mesh;
}

export function buildCometTailVolumes(uniforms) {
  const group = new THREE.Group();
  group.name = 'Wild_CometTailVolumes';
  const makeRibbon = ({ ion }) => {
    const segs = 72;
    const positions = [];
    const uvs = [];
    const indices = [];
    const planes = 2;
    for (let plane = 0; plane < planes; plane += 1) {
      const baseIndex = positions.length / 3;
      const rotAng = plane * Math.PI * 0.5 + (ion ? 0.15 : -0.2);
      const ca = Math.cos(rotAng), sa = Math.sin(rotAng);
      for (let i = 0; i <= segs; i += 1) {
        const u = i / segs;
        const cx = -20 + u * 182;
        const cy = -3 + u * 182 * 0.31 + (ion ? 0 : -u * u * 142);
        const cz = -78 - u * 182 * 0.54;
        const halfW = ion ? (4.8 + u * 15.5) : (7.5 + u * 34.0);
        // 垂直于尾轴的展开基向量
        const ux = 0.28 * ca - 0.12 * sa;
        const uy = 0.94 * ca + 0.24 * sa;
        const uz = 0.18 * ca + 0.96 * sa;
        for (const side of [-1, 1]) {
          positions.push(cx + ux * side * halfW, cy + uy * side * halfW, cz + uz * side * halfW);
          uvs.push(u, side < 0 ? 0 : 1);
        }
      }
      for (let i = 0; i < segs; i += 1) {
        const a = baseIndex + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mat = new THREE.ShaderMaterial({
      ...light,
      uniforms: { ...uniforms, uIon: { value: ion ? 1.0 : 0.0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: noise + /* glsl */ `
        uniform float uIon;
        varying vec2 vUv;
        void main() {
          float u = vUv.x;
          float across = abs(vUv.y * 2.0 - 1.0);
          float crossFade = pow(max(0.0, 1.0 - across), uIon > 0.5 ? 2.1 : 1.75);
          float flowSpeed = uIon > 0.5 ? 0.55 : 0.24;
          float streak = fb(vec3(u * 6.5 - seconds * flowSpeed, vUv.y * (uIon > 0.5 ? 9.5 : 5.0), uIon * 3.7));
          float wisps = smoothstep(0.20, 0.88, streak);
          float along = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.12, 0.98, u));
          vec3 col = uIon > 0.5
            ? mix(vec3(0.32, 0.84, 1.12), vec3(0.14, 0.34, 0.96), u)
            : mix(vec3(1.04, 0.78, 0.44), vec3(0.86, 0.48, 0.22), u);
          float alpha = crossFade * along * (0.22 + 0.48 * wisps) * (0.86 + flash * 0.50) * (uIon > 0.5 ? 0.95 : 0.76);
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  };
  group.add(makeRibbon({ ion: true }), makeRibbon({ ion: false }));
  return group;
}
