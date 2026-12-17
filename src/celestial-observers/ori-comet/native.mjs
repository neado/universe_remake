import * as THREE from 'three';
import {CASES,pitchKm,unroll,turns,seeded} from './shell-model.mjs';

const own = new WeakMap(), N=384,W=10,TAU=2*Math.PI;
function nucleus() {
  const geo=new THREE.IcosahedronGeometry(1,22), pos=geo.attributes.position, v=new THREE.Vector3();
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).normalize();const {x,y,z}=v;
    const neck=Math.exp(-((x+.16)**2)/.038);
    const weather=.027*Math.sin(12*x+8*y)*Math.cos(7*z-3*x)+.018*Math.sin(18*z-4*y);
    const bulk=.8+.083*Math.sin(4*x+3*y)*Math.cos(5*z-2*y)+weather;
    const taper=1-.27*neck;
    pos.setXYZ(i,1.37*x*bulk,(y*.86*taper+.13*x)*bulk,(z*.95*taper+.11*x*x)*bulk);
  }
  geo.computeVertexNormals();
  const mat=new THREE.ShaderMaterial({vertexShader:`varying vec3 p; varying vec3 n; varying vec3 viewD;
    void main(){p=position;n=normal;vec4 mv=modelViewMatrix*vec4(position,1.);viewD=normalize(-(mat3(modelViewMatrix)*normal));gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec3 p;varying vec3 n;varying vec3 viewD;
    float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    float noise3(vec3 p){vec3 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
      return mix(mix(mix(h(a),h(a+vec3(1,0,0)),b.x),mix(h(a+vec3(0,1,0)),h(a+vec3(1,1,0)),b.x),b.y),
      mix(mix(h(a+vec3(0,0,1)),h(a+vec3(1,0,1)),b.x),mix(h(a+vec3(0,1,1)),h(a+vec3(1)),b.x),b.y),b.z);}
    float field(vec3 q){return noise3(q)*.5+noise3(q*2.03+3.7)*.27+noise3(q*4.13+12.1)*.15+noise3(q*8.07)*.08;}
    float terrain(vec3 q){return .77*field(q*6.3)+.15*noise3(q*30.)+.08*noise3(q*70.);}
    void main(){vec3 q=p+vec3(.34,.91,2.71);float f=terrain(q);
      vec3 g=vec3(terrain(q+vec3(.006,0,0))-f,terrain(q+vec3(0,.006,0))-f,terrain(q+vec3(0,0,.006))-f)/.006;
      vec3 nn=normalize(normalize(n)-.16*g);vec3 sun=normalize(vec3(-.5,.82,.59));
      float light=max(0.,dot(nn,sun)),dust=field(q*4.);
      float terrace=q.y*16.+.9*sin(q.x*5.)+4.*field(q*2.1);
      float ledge=pow(.5+.5*sin(terrace*3.15),10.)*smoothstep(.35,.69,dust);
      float fine=noise3(q*115.);float pit=smoothstep(.05,.53,f);float depth=.64+.36*pit;
      float frost=smoothstep(.60,.76,f+.12*ledge+.075*max(0.,nn.y));
      vec3 regolith=mix(vec3(.079,.066,.055),vec3(.29,.24,.205),.65*dust+.35*fine);
      vec3 ice=vec3(.56,.63,.66)*(.66+.34*fine);
      vec3 c=mix(regolith,ice,frost*.80)*(.17+.99*light)*depth; c+=.031*ledge*light*vec3(1.,.87,.72);
      c+=.014*(1.-light)*vec3(.41,.55,1.);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const obj=new THREE.Mesh(geo,mat);obj.name='ori-comet/striated-double-lobed-nucleus';return obj;
}
function ribbon(k) {
  const geo=new THREE.BufferGeometry(),pts=new Float32Array((N+1)*(W+1)*3),uv=[],idx=[];
  for(let i=0;i<=N;i++)for(let j=0;j<=W;j++){uv.push(i/N,j/W);if(i<N&&j<W){const a=i*(W+1)+j;idx.push(a,a+1,a+W+1,a+1,a+W+2,a+W+1);}}
  geo.setIndex(idx);geo.setAttribute('position',new THREE.BufferAttribute(pts,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  // Side dependent, layered optically thin dust: the sharper sun-facing lip is
  // deliberately amber, diffuse reflected starlight on the far side is blue.
  const mat=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthTest:true,depthWrite:false,
    uniforms:{layer:{value:k}},vertexShader:'varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 t;uniform float layer;void main(){
      float u=t.x,v=t.y;float curl=.030*sin(44.*u)+.018*sin(153.*u+3.*v)+.01*sin(392.*u);
      float rim=exp(-pow((v-.66-curl)/(.104+.036*sin(25.*u)),2.)); float veil=pow(max(0.,sin(3.14159*v)),1.55);
      float flute=.72+.16*sin(150.*u+8.*v+layer)+.08*sin(307.*u-9.*v);
      float flare=.47+.53*pow(.5+.5*cos(15.4*u+layer*.21),.8);
      float strand=.55+.24*sin((v+curl)*27.+sin(u*64.)*.9)+.16*sin((v+curl)*63.+7.*u);float seam=.83+.17*sin(u*92.+6.*v);
      float a=(.51*rim+.26*veil*strand)*flute*flare*seam*(1.-smoothstep(.69,1.,u))*smoothstep(0.,.04,u);
      vec3 color=mix(vec3(.33,.47,.59),vec3(1.04,.77,.49),rim*.72+.2*flare);
      gl_FragColor=vec4(color,a*(layer<.5?1.:.52));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const mesh=new THREE.Mesh(geo,mat);mesh.name='ori-comet/fold-'+k;mesh.frustumCulled=false;mesh.renderOrder=3+k;
  function write(v){const a=geo.attributes.position;for(let i=0;i<=N;i++)for(let j=0;j<=W;j++){
    const t=(i/N)*turns, s=(j/W-.5)*2, az=.28*s+.15*k+.022*Math.cos(20*t+1.2*s);
    const p=unroll(t,v,az,s+.20*k);p[1]+=.07*k+.055*Math.sin(t*20+k+.8*s)*(1+t*.16);a.setXYZ(i*(W+1)+j,...p);
  }a.needsUpdate=true;geo.computeBoundingSphere();}
  return {mesh,write};
}
function particulate() {
  const rand=seeded(310),count=1750, pos=new Float32Array(3*count), cols=[],tags=[];
  for(let i=0;i<count;i++){const t=turns*Math.pow(rand(),1.35),a=(rand()+rand()+rand()-1.5)*.41,w=(rand()+rand()-1)*2, c=.43+.5*rand();tags.push([t,a,w]);cols.push(c*.94,c*.82,c*.69);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
  const mesh=new THREE.Points(geo,new THREE.PointsMaterial({size:.035,sizeAttenuation:true,vertexColors:true,transparent:true,opacity:.53,depthWrite:false}));mesh.name='ori-comet/dust-grains';mesh.frustumCulled=false;
  return {mesh,write(v){const p=geo.attributes.position;tags.forEach(([t,a,w],i)=>p.setXYZ(i,...unroll(t,v,a,w)));p.needsUpdate=true;geo.computeBoundingSphere();}};
}
export function createNativeEffect({body,id,radius,systemId,route}={}) {
  if(!body?.isObject3D||id!=='ori-comet'||systemId!=='ancient-gate'||route!=='deep-approach:ori-comet'||!Number.isFinite(radius)||radius<=0)return null;
  if(own.has(body))return own.get(body);
  const [base,coma,ion,dust]=body.children;
  const stock=base?.geometry?.type==='IcosahedronGeometry'&&coma?.geometry?.type==='PlaneGeometry'&&ion?.geometry?.type==='CylinderGeometry'&&dust?.geometry?.type==='CylinderGeometry'?[base,coma]:[];
  const saved=stock.map(o=>o.visible);stock.forEach(x=>{x.visible=false;}); // stock dual tail remains in the native scene
  const group=new THREE.Group(),spin=new THREE.Group(), core=nucleus(), shells=[ribbon(0),ribbon(1)],grain=particulate();
  group.name='ori-comet/native-dust-shells';group.scale.setScalar(radius);group.rotation.set(.63,.14,.47);
  spin.add(core,...shells.map(s=>s.mesh),grain.mesh);group.add(spin);body.add(group);
  let mode=0,closed=false;
  function write(){for(const obj of [...shells,grain])obj.write(CASES[mode].v);}
  write();
  const api={
    toggle(){if(!closed){mode=1-mode;write();}},
    update(dt){if(!closed&&Number.isFinite(dt)&&dt>0)spin.rotation.y=(spin.rotation.y+Math.min(.25,dt)*.053)%TAU;},
    getReadout(){if(closed)return null;
      const pos=shells[0].mesh.geometry.attributes.position,i=193*(W+1)+W/2;
      const xyz=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(x=>+x.toFixed(5));
      return {mode,id,channel:'main-renderer',pitchKm:pitchKm(CASES[mode].v),sampleVertex:i,vertexLocal:xyz,vertexRadius:+Math.hypot(...xyz).toFixed(5),grains:grain.mesh.geometry.attributes.position.count,label:'旋喷尘壳 · '+CASES[mode].name+' '+CASES[mode].v+' m/s · 模型壳距 '+pitchKm(CASES[mode].v).toFixed(1)+' km'};},
    dispose(){if(closed)return;closed=true;body.remove(group);for(const o of [core,...shells.map(s=>s.mesh),grain.mesh]){o.geometry.dispose();o.material.dispose();}stock.forEach((o,i)=>{o.visible=saved[i];});own.delete(body);}
  };own.set(body,api);return api;
}
