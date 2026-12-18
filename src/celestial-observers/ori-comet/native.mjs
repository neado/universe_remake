import * as THREE from 'three';
import {CASES,pitchKm,seeded} from './shell-model.mjs';

import {vents,jetPoint} from './outflow.mjs';
const own = new WeakMap(), N=120,W=28,TAU=2*Math.PI;
function nucleus() {
  const geo=new THREE.IcosahedronGeometry(1,22), pos=geo.attributes.position, v=new THREE.Vector3();
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).normalize();const {x,y,z}=v;
    const neck=Math.exp(-((x+.16)**2)/.038);
    const weather=.027*Math.sin(12*x+8*y)*Math.cos(7*z-3*x)+.018*Math.sin(18*z-4*y);
    const bulk=.8+.10*Math.sin(4*x+3*y)*Math.cos(5*z-2*y)+weather;
    const taper=1-.37*neck;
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
      vec3 nn=normalize(normalize(n)-.057*g);vec3 sun=normalize(vec3(-.5,.82,.59));
      float mu=dot(nn,sun),light=max(0.,mu),dust=field(q*3.1),fine=noise3(q*82.);
      // Outcrops are local, irregular patches, not planet-wide painted bands.
      float face=field(q*2.7+vec3(3.1,1.7,8.)),rubble=field(q*8.0+8.);
      float seam=1.-smoothstep(.008,.077,abs(face+.13*(rubble-.5)-.48));
      float coarse=smoothstep(.22,.79,face*.58+f*.42);
      float pit=smoothstep(.18,.67,f);float frost=.22*smoothstep(.63,.80,f+.03*max(0.,nn.y));
      vec3 soil=mix(vec3(.090,.084,.077),vec3(.31,.285,.25),.44*coarse+.36*dust+.20*fine);
      vec3 c=mix(soil,vec3(.56,.59,.59),frost)*(.32+.83*light+.21*max(0.,.5+.5*mu))*(.72+.28*pit);
      c+=vec3(.047,.043,.039)*seam*(.36+.64*light)*smoothstep(.22,.69,rubble);
      c+=.012*(1.-light)*vec3(.41,.55,1.);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const obj=new THREE.Mesh(geo,mat);obj.name='ori-comet/striated-double-lobed-nucleus';return obj;
}
// Three-dimensional, overlapping optically thin fans. Variation in lateral emission
// and grain age breaks density ridges into short arcs; neither geometry nor UVs wrap.
function ribbon(k) {
 const geo=new THREE.BufferGeometry(),uv=[],idx=[],pos=new Float32Array((N+1)*(W+1)*3);
 for(let i=0;i<=N;i++)for(let j=0;j<=W;j++){uv.push(i/N,j/W);if(i<N&&j<W){const a=i*(W+1)+j;idx.push(a,a+1,a+W+1,a+1,a+W+2,a+W+1);}}
 geo.setIndex(idx);geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{weight:{value:vents[k].weight},seed:{value:vents[k].phase},tm:{value:0}},
 vertexShader:`varying vec2 st;varying vec3 eye;varying vec3 norm;void main(){st=uv;vec4 q=modelViewMatrix*vec4(position,1.);eye=normalize(-q.xyz);norm=normalMatrix*normal;gl_Position=projectionMatrix*q;}`,
 fragmentShader:`varying vec2 st;varying vec3 eye;varying vec3 norm;uniform float weight,seed,tm;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(h(a),h(a+vec2(1,0)),b.x),mix(h(a+vec2(0,1)),h(a+vec2(1)),b.x),b.y);}
 void main(){float u=st.x,v=2.*st.y-1.;float q=n(vec2(5.*u+seed,3.4*v))+n(vec2(13.*u,9.*v+seed))*.43;
 float feather=pow(max(0.,1.-v*v),1.7)*(1.-smoothstep(.56,1.,u));float lip=1.-abs(dot(normalize(norm),normalize(eye)));
 float lanes=.5+.5*cos(18.*v+1.8*sin(6.*u+seed)+2.4*q);
 float pulse=.64+.36*cos(18.*u-2.6*v*v+1.7*n(vec2(v*4.,u*3.))-.16*tm+seed);
 float fronts=pow(max(0.,.5+.5*cos(29.*u+4.8*v*v+2.*q+seed-.13*tm)),5.);float den=weight*feather*(.09+.31*pow(lanes,4.)+.30*fronts)*(.35+.65*q)*(.70+.30*lip)*pow(1.-u,.84);
 vec3 dust=mix(vec3(.33,.39,.46),vec3(.76,.67,.54),.24+.46*pulse+.20*lip);
 gl_FragColor=vec4(dust,min(.70,den));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Mesh(geo,mat);mesh.name='ori-comet/fold-'+k;mesh.frustumCulled=false;mesh.renderOrder=3+k;
 return {mesh,write(v){const a=geo.attributes.position;for(let i=0;i<=N;i++)for(let j=0;j<=W;j++){const t=i/N,x=2*j/W-1;
 a.setXYZ(i*(W+1)+j,...jetPoint(k,t,x,.32*Math.sin(x*3.8+t*7+k),v));}a.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();}};
}
// Volume built from discrete 3D parcels, not a billboard of a comet. Soft projected
// splats resolve the close vent throat, accelerating wisps, delaminated outer pulses
// and broad low-density grains. Camera motion exposes their distinct depths.
function particulate() {
 const rand=seeded(310),tags=[],diam=[],power=[],tone=[],life=[],puffed=3400, trails=2500, fine=1250;
 for(let i=0;i<puffed+trails+fine;i++){const rr=rand(),k=rr<.59?0:rr<.87?1:2;
 const t=Math.pow(rand(),i<puffed?1.28:.84),fan=rand(),d=(rand()+rand()+rand()-1.5)*.90;
 let x=(rand()+rand()-1);if(i>=puffed&&i<puffed+trails){const strand=[-.66,-.31,.04,.38,.69][Math.floor(rand()*5)];
 x=strand+.13*Math.sin(5.4*t+strand*3+vents[k].phase)+(rand()-.5)*(.035+.19*t);}
 const pulse=.55+.45*Math.cos(24*t-2*x*x+vents[k].phase);
 const grain=i>=puffed+trails, filament=i>=puffed&&!grain;
 tags.push([k,t,x,d]);
 diam.push(grain?.011+.018*rand():(filament?.014:.046)+(filament?.16:.32)*t*(.4+.7*rand()));
 const wake=.23+.77*Math.pow(pulse,1.8), strandBias=.72+.28*Math.sin(24*x+t*7+vents[k].phase);power.push((grain?.30:(filament?.11:.050))*vents[k].weight*Math.pow(1-.91*t,1.35)*wake*strandBias*(.59+.41*fan));
 tone.push(.32+.35*rand()+.14*(1-t));life.push(rand()*6.28);}
 const count=tags.length,geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(count*3),3));
 for(const [name,val] of Object.entries({diam,power,tone,life}))geo.setAttribute(name,new THREE.Float32BufferAttribute(val,1));
 const mat=new THREE.ShaderMaterial({transparent:true,depthTest:true,depthWrite:false,uniforms:{tm:{value:0}},
 vertexShader:`attribute float diam,power,tone,life;uniform float tm;varying float a,b;
 void main(){vec3 p=position; p+=sin(life+tm*.33+position.zxy*1.2)*min(.045,diam*.20);vec4 q=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*q; gl_PointSize=clamp(760.*projectionMatrix[1][1]*length(modelViewMatrix[0].xyz)*diam/max(.05,-q.z),1.,160.);
 vec3 sun=normalize(mat3(modelViewMatrix)*vec3(-.50,.82,.59));float scatter=.67+.33*pow(max(0.,dot(sun,normalize(q.xyz))),3.);
 a=power*scatter;b=tone;}`,
 fragmentShader:`varying float a,b;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;
 float g=exp(-3.8*d)*(1.-smoothstep(.34,1.,d));gl_FragColor=vec4(mix(vec3(.30,.38,.46),vec3(.82,.77,.68),b),a*g);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Points(geo,mat);mesh.name='ori-comet/dust-grains';mesh.frustumCulled=false;mesh.renderOrder=8;
 return {mesh,write(v){const p=geo.attributes.position;tags.forEach(([k,t,a,w],i)=>p.setXYZ(i,...jetPoint(k,t,a,w,v)));p.needsUpdate=true;geo.computeBoundingSphere();}};
}
export function createNativeEffect({body,id,radius,systemId,route}={}) {
  if(!body?.isObject3D||id!=='ori-comet'||systemId!=='ancient-gate'||route!=='deep-approach:ori-comet'||!Number.isFinite(radius)||radius<=0)return null;
  if(own.has(body))return own.get(body);
  const [base,coma,ion,dust]=body.children;
  const stock=base?.geometry?.type==='IcosahedronGeometry'&&coma?.geometry?.type==='PlaneGeometry'&&ion?.geometry?.type==='CylinderGeometry'&&dust?.geometry?.type==='CylinderGeometry'?[base,coma]:[];
  const saved=stock.map(o=>o.visible);stock.forEach(x=>{x.visible=false;}); // stock dual tail remains in the native scene
  const group=new THREE.Group(),spin=new THREE.Group(), core=nucleus(), shells=vents.map((_,k)=>ribbon(k)),grain=particulate();
  group.name='ori-comet/native-dust-shells';group.scale.setScalar(radius);group.rotation.set(.63,.14,.47);
  spin.add(core,...shells.map(s=>s.mesh),grain.mesh);group.add(spin);body.add(group);
  let mode=0,closed=false,elapsed=0;
  function write(){for(const obj of [...shells,grain])obj.write(CASES[mode].v);}
  write();
  const api={
    toggle(){if(!closed){mode=1-mode;write();}},
    resetDefault(){if(!closed && mode!==0){mode=0;write();}},
    update(dt){if(!closed&&Number.isFinite(dt)&&dt>0){elapsed+=Math.min(.25,dt);spin.rotation.y=elapsed*.032%TAU;for(const o of [...shells,grain])o.mesh.material.uniforms.tm.value=elapsed;}},
    getReadout(){if(closed)return null;
      const pos=shells[0].mesh.geometry.attributes.position,i=58*(W+1)+W/2;
      const xyz=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(x=>+x.toFixed(5));
      return {mode,id,channel:'main-renderer',geometryMounted:group.parent===body&&core.parent===spin,nucleusVertices:core.geometry.attributes.position.count,stockCoreHidden:stock.length===2&&!stock[0].visible&&!stock[1].visible,pitchKm:pitchKm(CASES[mode].v),sampleVertex:i,vertexLocal:xyz,vertexRadius:+Math.hypot(...xyz).toFixed(5),grains:grain.mesh.geometry.attributes.position.count,vents:vents.length,label:'局部活动喷口 · '+CASES[mode].name+' '+CASES[mode].v+' m/s · 模型壳距 '+pitchKm(CASES[mode].v).toFixed(1)+' km'};},
    dispose(){if(closed)return;closed=true;body.remove(group);for(const o of [core,...shells.map(s=>s.mesh),grain.mesh]){o.geometry.dispose();o.material.dispose();}stock.forEach((o,i)=>{o.visible=saved[i];});own.delete(body);}
  };own.set(body,api);return api;
}
