import * as THREE from 'three';
import {CASES,pitchKm,unroll,turns,seeded} from './shell-model.mjs';

const own = new WeakMap(), N=384,W=10,TAU=2*Math.PI;
function nucleus() {
  const geo=new THREE.IcosahedronGeometry(.72,5), pos=geo.attributes.position;
  const cols=[]; const v=new THREE.Vector3(); const col=new THREE.Color();
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).normalize();
    const {x,y,z}=v;
    const ridge=Math.sin(13*x+7*Math.sin(3*y)+9*z)*Math.sin(14*z-4*y);
    const valley=Math.exp(-Math.pow((x+.12)/.22,2));
    const fac=.78+.14*Math.sin(4*x+3*y)*Math.cos(5*z-2*y)+.065*ridge-.2*valley;
    pos.setXYZ(i,1.3*x*fac,.82*y*fac,.98*z*fac);
    const sun=Math.max(0,.23*x+.86*y+.45*z);
    const ice=Math.min(1,Math.max(0,(ridge+.53*sun-.42)*2.2));
    col.setRGB(.037+.22*sun+ice*.34,.035+.17*sun+ice*.4,.049+.17*sun+ice*.44);
    cols.push(col.r,col.g,col.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));geo.computeVertexNormals();
  const obj=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true}));
  obj.name='ori-comet/striated-double-lobed-nucleus';return obj;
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
      float u=t.x,v=t.y;float rim=exp(-pow((v-.68)/.13,2.));float veil=pow(max(0.,sin(3.14159*v)),1.55);
      float flute=.72+.16*sin(150.*u+8.*v+layer)+.08*sin(307.*u-9.*v);
      float flare=.47+.53*pow(.5+.5*cos(15.4*u+layer*.21),.8);
      float a=(.53*rim+.15*veil)*flute*flare*(1.-smoothstep(.69,1.,u))*smoothstep(0.,.04,u);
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
