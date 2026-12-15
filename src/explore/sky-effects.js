import * as T from 'three';
import { sphereNoiseGLSL } from '../scene/exoplanet-surfaces.js';
import { skyFamily, skyFrame } from './sky-pass.js';

const V = (x,y,z) => new T.Vector3(x,y,z);
const tau = Math.PI*2;
const glow = { transparent:true, depthWrite:false, blending:T.AdditiveBlending };
const standardOutput = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

// A cloud of quadratic trajectories. Thin strands and the diffuse gas share
// the same volume, so a ship crossing the stream sees parallax in both.
function flow(layer, count, path, cold, hot, radius) {
  const { root, random, uniforms } = layer;
  const data = new Float32Array(count*13);
  for (let i=0; i<count; i++) {
    const [start,control,end] = path(i);
    const mist = random()<.12;
    data.set([...start,...control,...end,random(),.72+random()*.56,
      mist ? .016+random()*.051 : .0017+random()**3*.006, mist ? .062 : .32+random()*.62], i*13);
  }
  const geo = new T.BufferGeometry();
  const buffer = new T.InterleavedBuffer(data,13);
  for (const [name,offset] of [['position',0],['control',3],['endAt',6],['meta',9]]) {
    geo.setAttribute(name,new T.InterleavedBufferAttribute(buffer,offset===9?4:3,offset));
  }
  const mat = new T.ShaderMaterial({
    ...glow, uniforms:{...uniforms, cold:{value:new T.Color(cold)},hot:{value:new T.Color(hot)},radius:{value:radius}},
    vertexShader:`
      attribute vec3 control,endAt;
      attribute vec4 meta;
      uniform float t, surge, radius;
      uniform vec3 cold,hot;
      varying vec4 tint;
      void main(){
        float u=fract(meta.x+t*.23*meta.y);
        float f=4.*u*(1.-u);
        vec3 pos=mix(mix(position,control,u),mix(control,endAt,u),u);
        pos+=f*.008*sin(27.*pos.zxy+meta.x*8.+t*1.9);
        vec4 mv=modelViewMatrix*vec4(pos,1.);
        float dist=max(.001,-mv.z/radius);
        tint=vec4(mix(hot,cold,sqrt(u))*(1.4+surge),meta.w*f*smoothstep(.012,.09,dist));
        gl_PointSize=clamp(780.*meta.z/max(dist,.01),1.,76.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        gl_FragColor=vec4(tint.rgb,tint.a*max(0.,exp(-4.*d)-.019));
        ${standardOutput}
      }`,
  });
  const points = new T.Points(geo,mat);
  points.frustumCulled=false;
  points.renderOrder=6;
  root.add(points);
}

function vent(layer, kind, radius) {
  const {random}=layer;
  const ice=kind==='ice', dust=kind==='desert', rock=kind==='debris';
  const pole=ice ? V(0,-1,0) : V(.79,.33,.52).normalize();
  const east=V(1,0,0).cross(pole).normalize();
  const right=pole.clone().cross(east);
  const scatter=()=>(random()+random()-1);
  const colors=ice?['#429ae8','#d8ffff']:rock?['#90827e','#fff0c4']:dust?['#b75227','#ffe4a5']:['#f63509','#fff597'];
  flow(layer,8400,i=>{
    const n=(i%5)-2, spr=scatter(), a=tau*random(), spread=(dust?.78:.44)*Math.sqrt(random());
    const base=pole.clone().addScaledVector(right,n*.079+scatter()*.017).addScaledVector(east,.04*Math.sin(n)+scatter()*.015).normalize();
    const height=(ice?.95:dust?.45:.72)*(.9-.09*Math.abs(n))*(.32+.92*random());
    const ctrl=base.clone().multiplyScalar(1+height).addScaledVector(right,n*.077+spr*.18)
      .addScaledVector(east,.12*scatter());
    const end=base.clone().addScaledVector(right,Math.cos(a)*spread+(dust?1.:0)).addScaledVector(east,Math.sin(a)*spread);
    end.normalize().multiplyScalar(.99);
    if (ice) end.multiplyScalar(1.45+random()*.5).addScaledVector(right,n*.15);
    return [base,ctrl,end];
  },...colors,radius);
}

function wind(layer, kind, radius) {
  const {random}=layer;
  const spread=()=>random()+random()-1;
  if(kind==='comet') {
    flow(layer,9200,i=>{
      const y=spread(), z=spread(), angle=i%4===0?1:0;
      return [V(-.29,.21*y,.21*z),V(-1.6,y*.43+angle*.21,z*.44),V(-7,y*1.2+angle*1.85,z*1.4)];
    },'#3384cc','#c2f7ff',radius);
    return;
  }
  if(kind==='star') {
    // Both feet are buried in the photosphere. Many neighbouring arches
    // outline a porous magnetised loop rather than a single glowing tube.
    const groups=[[.79,.36,.50,.42,.67],[-.62,.67,.39,.27,.42],[.33,-.91,.21,.22,.32]];
    const fieldLine=i=>{
      const [x,y,z,w,h]=groups[i%5<3?0:i%5-2];
      const normal=V(x,y,z).normalize();
      const side=V(-y,x,.18).normalize();
      const lane=i%29, skew=Math.sin(lane*5.42), depth=Math.cos(lane*2.73);
      const v=normal.clone().cross(side).normalize();
      const reach=w*(.9+.25*skew+spread()*.065);
      const foot=sign=>normal.clone().addScaledVector(side,sign*reach).addScaledVector(v,.04*depth+spread()*.024).normalize();
      return [foot(-1),normal.clone().multiplyScalar(1+2*h*(.85+.22*skew)+spread()*.06)
        .addScaledVector(side,depth*.16).addScaledVector(v,depth*.28+spread()*.065),foot(1)];
    };
    flow(layer,14600,fieldLine,'#ff5312','#ffdb70',radius);
    // Fine continuous filaments connect the footpoints between the moving
    // knots of plasma. Batch all loops into a single line draw.
    const vertices=[], phases=[];
    for (let i=0;i<320;i++) {
      const [a,b,c]=fieldLine(i);
      const curve=new T.QuadraticBezierCurve3(a,b,c);
      for(let n=0;n<48;n++) {
        for(const u of [n/48,(n+1)/48]) {
          vertices.push(...curve.getPoint(u));
          phases.push(u,i);
        }
      }
    }
    const lines=new T.BufferGeometry();
    lines.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    lines.setAttribute('phase',new T.Float32BufferAttribute(phases,2));
    const strands=new T.LineSegments(lines,new T.ShaderMaterial({
      ...glow,uniforms:layer.uniforms,
      vertexShader:`
        attribute vec2 phase;
        uniform float t;
        varying float power;
        void main(){
          float u=phase.x;
          float rise=sin(3.14159*u);
          vec3 p=position+rise*.012*sin(19.*position.yzx+t*1.2+phase.y);
          power=(.048+.094*pow(.5+.5*cos(28.*u-2.7*t+phase.y),3.))*(.42+rise);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying float power;
        void main(){gl_FragColor=vec4(1.,.28,.023,power);
          ${standardOutput}
        }`,
    }));
    strands.renderOrder=5;
    layer.root.add(strands);
    return;
  }
  const pulse=kind==='pulse';
  flow(layer,6500,i=>{
    const a=random()*tau, r=(pulse?.42:1.05)+random()*.25, y=spread()*.09;
    const p=angle=>V(r*Math.sin(angle),y+.16*Math.cos(angle),r*Math.cos(angle));
    if(pulse && i%3===0) {
      const sign=random()<.5?1:-1;
      return [V(0,0,0),V(.13*spread(),sign*1.1,.12*spread()),V(.4*spread(),sign*2.74,.4*spread())];
    }
    return [p(a),p(a+.29).multiplyScalar(1.056),p(a+.57)];
  },kind==='lens'?'#dc4816':'#477bfa',kind==='lens'?'#ffd99a':'#c1f5ff',radius);
}

// A folded 3D curtain follows a magnetic oval. Height, fine vertical rays
// and the folds have independent phases.
function curtains({root,uniforms}) {
  const geo=new T.PlaneGeometry(1,1,400,18);
  const material=new T.ShaderMaterial({...glow,side:T.DoubleSide,forceSinglePass:true,uniforms,
    vertexShader:`
      uniform float t;
      varying vec2 v;
      void main(){
        v=uv;
        float a=uv.x*6.283185;
        float bend=sin(7.*a+t*.35)+.46*sin(21.*a-t*.8)+.17*sin(68.*a+t);
        float u=.62+.055*bend+.12*uv.y;
        vec3 n=vec3(sin(a)*sin(u),cos(u),cos(a)*sin(u));
        vec3 p=n*(1.009+uv.y*(.26+.06*bend));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 v; uniform float t,surge;
      void main(){
        float a=v.x*6.283185;
        float rays=.57+.21*sin(119.*a+sin(a*17.-t)*8.)+.22*sin(319.*a+t*1.3);
        vec3 c=mix(vec3(.04,1.55,1.02),vec3(.58,.14,1.35),smoothstep(.1,.79,v.y));
        float f=smoothstep(0.,.14,v.y)*pow(1.-v.y,1.8);
        gl_FragColor=vec4(c,f*rays*(.62+.3*surge));
        ${standardOutput}
      }`});
  const mesh=new T.Mesh(geo,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=5;
  root.add(mesh);
}

function storm({root,uniforms},kind) {
  // Localised spiral cells on a spherical patch above the moving cloud deck.
  const geo=new T.SphereGeometry(1.024,83,54,Math.PI*.5-.73,1.46,.91,1.1);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{...uniforms,cool:{value:kind==='polar'?1:0}},
    vertexShader:`varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      ${sphereNoiseGLSL}
      varying vec3 p;
      uniform float t,surge,cool;
      void main(){
        vec2 q=(p.xy-vec2(.08,.17))*vec2(1.,1.58);
        float r=length(q);
        float v=5.8*exp(-8.*r*r)+.19*t;
        q=mat2(cos(v),sin(v),-sin(v),cos(v))*q;
        vec3 uv=vec3(q*vec2(9.,16.),t*.045);
        float f=field3(uv);
        f+=.49*field3(uv*2.6+f*2.);
        f+=.23*field3(uv*6.4+f*4.);
        f+=.12*field3(uv*17.+f*4.);
        float spiral=sin(88.*r-7.*f+t*.57);
        float wall=smoothstep(.08,.16,r+.04*f)*(1.-smoothstep(.15,.42,r));
        vec3 tone=mix(vec3(.84,.24,.075),vec3(.05,.35,.95),cool);
        vec3 cloud=mix(tone*.14,tone,clamp((f-.7)*1.1+.38+.12*spiral,0.,1.));
        cloud+=vec3(1.,.89,.76)*(.44+.25*spiral)*wall*f;
        cloud*=.38+.62*smoothstep(.025,.105,r);
        float flash=pow(max(0.,cos(2.38*t+sin(5.1*t))),18.);
        cloud+=vec3(.38,.74,1.9)*flash*(1.+surge)*smoothstep(1.07,1.44,f);
        gl_FragColor=vec4(cloud,.92*(1.-smoothstep(.18,.49,r+.05*f)));
        ${standardOutput}
      }`});
  const mesh=new T.Mesh(geo,mat);
  mesh.renderOrder=2;
  root.add(mesh);
}

function ringIce({root,random,updates},kind) {
  const geo=new T.IcosahedronGeometry(1,0);
  const mat=new T.MeshStandardMaterial({color:kind==='polar'?0x9fdcff:kind==='desert'?0xbe7646:0xf6ddc5,roughness:.58,flatShading:true});
  const count=7200;
  const rocks=new T.InstancedMesh(geo,mat,count);
  const dummy=new T.Object3D();
  for(let i=0;i<count;i++){
    let r=1.36+random()*.99;
    if (Math.abs(r-1.958)<.038) r+=.086;
    const a=tau*random();
    const size=.0014+random()**7*.011;
    dummy.position.set(Math.sin(a)*r,(random()+random()-1)*.055,Math.cos(a)*r);
    dummy.rotation.set(a,r,random()*tau);
    dummy.scale.set(size*.93,size*.68,size*1.2);
    dummy.updateMatrix();
    rocks.setMatrixAt(i,dummy.matrix);
    rocks.setColorAt(i,new T.Color().setScalar(.3+random()*.77));
  }
  updates.push(t=>{rocks.rotation.y=t*.019;});
  root.add(rocks);
}

export function buildSkyEffects(item, star, frame=skyFrame(item,star)) {
  const {spec,mesh}=item;
  const kind=skyFamily(spec);
  const root=new T.Group();
  root.name='sky-pass-'+spec.id;
  root.quaternion.copy(frame);
  const radius=mesh.userData.skyRadius ?? spec.radius;
  root.scale.setScalar(radius);
  let seed=127;
  for (const c of spec.id) seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const uniforms={t:{value:0},surge:{value:0}};
  const updates=[];
  const layer={root,random,uniforms,updates};
  if(spec.ring) ringIce(layer,kind);
  if(kind==='polar'||kind==='ocean') curtains(layer);
  if(['ring','cloud','polar'].includes(kind)) storm(layer,kind);
  if(['ice','lava','debris','desert'].includes(kind)) vent(layer,kind,spec.radius);
  if(['star','comet','pulse','lens','dyson','pair'].includes(kind)) wind(layer,kind,radius);
  mesh.add(root);
  return {item,root,update(time,burst){
    uniforms.t.value=time;
    uniforms.surge.value=burst;
    for(const update of updates) update(time);
  },dispose(){
    root.removeFromParent();
    root.traverse(obj=>{
      if(obj.isInstancedMesh) obj.dispose();
      obj.geometry?.dispose();
      obj.material?.dispose();
    });
  }};
}
