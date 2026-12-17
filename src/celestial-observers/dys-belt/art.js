import {RADIUS,SECTOR,RISE,MODE} from './model.js';

function rand(n) {
  return ()=>{n=Math.imul(n,1664525)+1013904223|0;return (n>>>0)/4294967296;};
}
function noise(x,y,z) {
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  const s=t=>t*t*(3-2*t),a=s(x-i),b=s(y-j),c=s(z-k);
  const hash=n=>{
    n=Math.imul(n^(n>>>16),0x7feb352d);
    n=Math.imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296-.5;
  };
  const row=n=>hash(n)*(1-a)+hash(n+1)*a;
  const plane=n=>row(n)*(1-b)+row(n+379)*b;
  const n=i+j*379+k*83201;
  return plane(n)*(1-c)+plane(n+83201)*c;
}

// One rough triaxial block. The hollow is true displaced relief; the
// incomplete lip, small superposed bowls and slabs break its circularity.
function shape(x,y,z){
  const n=f=>noise(21+f*x,41+f*y,27+f*z);
  const lump=n(2.9),fault=n(6.7),chip=n(17.6),grit=n(39);
  const u=x+.035*fault,v=y+.03*chip;
  const pit=(a,b,r)=>{
    if(z<.28)return 0;
    const d=Math.hypot(u-a,v-b)/r;
    return .235*Math.max(0,1-d*d)-(.048+.069*fault+.037*chip)*Math.exp(-56*(d-1.04)**2);
  };
  const scar=pit(-.29,.22,.36)+.49*pit(.31,-.44,.175)+.28*pit(-.51,-.26,.118);
  const bulge=1+.206*n(1.72)+.158*lump+.113*fault+.069*chip+.028*grit+.016*n(79)-scar;
  const x1=x+.03*y-.084*z+.12*(y*y-.54);
  return [10.35*x1*bulge,6.76*(y+.16*x+.064*z)*bulge,7.13*(z-.11*y)*bulge,lump,scar];
}
function makeStone(T) {
  const mesh=new T.SphereGeometry(1,236,148);
  mesh.rotateX(1.3);mesh.rotateY(1.66);
  const p=mesh.attributes.position,pts=[],traits=[],idx=Array.from(mesh.index.array);
  for(let i=0;i<p.count;i++){
    const [x,y,z,h,s]=shape(p.getX(i),p.getY(i),p.getZ(i));
    pts.push(x,y,z);traits.push(h,s,0);
  }
  mesh.dispose();
  const seed=rand(4647),stone=new T.IcosahedronGeometry(1),v=new T.Vector3();
  const q=stone.attributes.position,rot=new T.Quaternion(),e=new T.Euler();
  for(let k=0;k<1890;k++){
    const a=6.2831853*seed(),y=seed()*2-1,r=Math.sqrt(1-y*y);
    const [X,Y,Z,h,s]=shape(r*Math.cos(a),y,r*Math.sin(a));
    if(s>.083||h<-.24)continue;
    const radius=(.040+.34*seed()**6)*(.77+.75*seed()+h);
    const zscale=.5+.42*seed(),id=pts.length/3,val=.16+.72*seed();
    rot.setFromEuler(e.set(seed()*6,seed()*6,seed()*6));
    for(let j=0;j<q.count;j++){
      v.fromBufferAttribute(q,j);v.x*=1.52;v.z*=zscale*.87;
      v.multiplyScalar(1+.26*Math.sin(v.x*6+v.z*3+v.y*7+k*2.34));
      v.multiplyScalar(radius*(1+.24*Math.cos(v.x*3+v.z*8+k))).applyQuaternion(rot);
      pts.push(X+v.x,Y+v.y,Z+v.z);idx.push(id+j);traits.push(h,s,val);
    }
  }
  stone.dispose();
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('traits',new T.Float32BufferAttribute(traits,3));
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

// A fixed local rake light in the observer model. Project from the left
// onto the yz plane once: deepest -x determines shadowing by actual faces.
function rockShadow(T,g){
  const size=640,span=28,p=g.attributes.position,ids=g.index.array;
  const data=new Uint8Array(size*size);
  const u=new Float32Array(p.count),v=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    u[i]=size*(.5+(p.getZ(i)+.48*p.getX(i))/span)-.5;
    v[i]=size*(.5+(p.getY(i)+.29*p.getX(i))/span)-.5;
  }
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2];
    const dx=u[b]-u[a],dy=v[b]-v[a],ex=u[c]-u[a],ey=v[c]-v[a],det=dx*ey-ex*dy;
    if(Math.abs(det)<1e-8)continue;
    const x0=Math.max(0,Math.ceil(Math.min(u[a],u[b],u[c]))),x1=Math.min(size-1,Math.floor(Math.max(u[a],u[b],u[c])));
    const y0=Math.max(0,Math.ceil(Math.min(v[a],v[b],v[c]))),y1=Math.min(size-1,Math.floor(Math.max(v[a],v[b],v[c])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const j=((x-u[a])*ey-(y-v[a])*ex)/det,k=((y-v[a])*dx-(x-u[a])*dy)/det;
      if(j<0||k<0||j+k>1)continue;
      const side=p.getX(a)*(1-j-k)+p.getX(b)*j+p.getX(c)*k;
      data[x+size*y]=Math.max(data[x+size*y],Math.round((.5-side/span)*255));
    }
  }
  const t=new T.DataTexture(data,size,size,T.RedFormat);
  t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}
const stoneVertex=`
  attribute vec3 traits;
  varying vec3 P,N,F;
  void main(){
    P=position;N=normal;F=traits;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const stoneFragment=`
  uniform sampler2D uDustRockDepth;
  varying vec3 P,N,F;
  float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.71);return fract((p.x+p.y)*p.z);}
  float grain(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
  }
  void main(){
    vec3 n=normalize(N);
    float grit=grain(P*6.2),dust=grain(P*19.6),chips=grain(P*2.27),silt=grain(P*47.);
    vec3 bent=P*vec3(.43,.61,.37)+.18*grit+.081*dust;
    float joint=1.-smoothstep(.005,.032,abs(grain(bent)-.44));
    float stratum=grain(bent+P*vec3(.47,1.,.59));
    float relief=.135*chips+.055*grit+.019*dust+.006*silt-.036*joint;
    vec3 a=dFdx(P),b=dFdy(P),t=cross(b,n),s=cross(n,a);
    float da=dot(a,t);
    n=normalize(n-.78*(t*dFdx(relief)+s*dFdy(relief))*sign(da)/max(abs(da),1.e-8));
    float light=pow(max(0.,dot(n,normalize(vec3(-1.,.29,.48)))),.74);
    vec2 uv=.5+(P.zy+P.x*vec2(.48,.29))/28.;
    float dist=(texture2D(uDustRockDepth,uv).r-.5)*28.+P.x;
    float shadow=smoothstep(.075,.255,dist);
    float vein=grain(bent*.73+.23*stratum+.13*chips);
    vec3 rock=mix(vec3(.088,.104,.128),vec3(.286,.202,.126),smoothstep(.20,.74,vein+.22*F.x));
    rock=mix(rock,vec3(.15,.137,.121)*(.35+1.61*F.z),.75*step(.1,F.z));
    float ao=clamp(.91+dot(vec4(silt,dust,grit,chips)-.5,vec4(.5,.72,.56,.49))+.42*F.x-1.18*F.y-.47*joint,.15,1.84);
    vec3 fill=vec3(.082,.119,.19)*(.68+.42*n.y+.17*stratum);
    gl_FragColor=vec4(rock*ao*(vec3(1.55,1.41,1.25)*light*(1.-.97*shadow)+fill),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// Emit structured, soft *3D* streams rather than camera-facing images. Fine
// grains thread through a broad halo. The grains stay put when dimming; only
// the scattered-light weight and optional diagnostic component change.
function makeDust(T){
  const seed=rand(3258),pos=[],scatter=[],sizes=[];
  const normal=()=>seed()+seed()+seed()+seed()-2;
  for(const [sign,count,brightness] of [[1,55,1],[-1,43,.72],[0,28,.71]]){
    for(let j=0;j<count;j++){
      const spine=!sign,fine=j%5===0,streak=seed()<.27;
      const amplitude=(1+.18*normal())*(sign===-1?.88:1),bend=normal()*4;
      const tMax=.78+.24*seed(),drift=normal()*(spine?2.8:10);
      const width=streak?.15:.52+seed()*.69;
      const tint=seed(),bias=.48+seed()*.85;
      const countPer=fine?125:290;
      for(let i=0;i<countPer;i++){
        const t=tMax*seed(),jitter=width*(spine?.44:1)*(.32+1.5*t);
        const x=spine?5+43*t:-5-12*t+(sign>0?51:40)*t*t+bend*t+1.34*normal()*(1-t);
        const y=spine?1.25*t+drift*t*.64:sign*(2.4+amplitude*(54*t-39*t*t));
        const z=spine?-1+drift*t:sign*(-1+18*t-15*t*t)+drift*t;
        pos.push(x+normal()*jitter,y+normal()*jitter,(z+normal()*jitter*1.46));
        const fade=(.36+.93*Math.min(1,t*(spine?3.7:2.15)))*Math.pow(1-t/tMax,.61);
        const weight=brightness*fade*bias*(fine?.18:.034)*(streak?.91:1);
        scatter.push(spine?1:0,tint*.29+.71*t,weight);
        sizes.push(fine?.074+.20*seed():.81+(streak?.6:1.32)*seed());
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('scatter',new T.Float32BufferAttribute(scatter,3));
  g.setAttribute('diameter',new T.Float32BufferAttribute(sizes,1));
  g.computeBoundingSphere();
  const uniforms={uFanLuminosity:{value:1},uFanLayer:{value:0},uFanHeight:{value:600}};
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      uniform float uFanLuminosity,uFanLayer,uFanHeight;
      attribute vec3 scatter;
      attribute float diameter;
      varying vec4 dust;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        float keep=uFanLayer<.5?1.:(uFanLayer<1.5?1.-scatter.x:scatter.x);
        vec3 color=mix(vec3(1.,.848,.67),vec3(.48,.75,1.),smoothstep(.08,.92,scatter.y));
        dust=vec4(color,keep*scatter.z*uFanLuminosity);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(.5*uFanHeight*projectionMatrix[1][1]*diameter/max(-eye.z,1.),1.2,56.);
      }`,
    fragmentShader:`
      varying vec4 dust;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        float r2=dot(p,p);
        gl_FragColor=vec4(dust.rgb,dust.a*max(0.,exp(-5.*r2)-.00674));
      }`,
  });
  const volume=new T.Points(g,m),v=new T.Vector2();
  volume.name='dyson-dust-scatter';
  volume.onBeforeRender=renderer=>{uniforms.uFanHeight.value=renderer.getDrawingBufferSize(v).y;};
  return volume;
}

export function attachDustFan(T,group,stock){
  const frame=new T.Group();frame.name='dyson-belt-plumes';frame.visible=false;
  frame.position.set(RADIUS*Math.cos(SECTOR),RISE,RADIUS*Math.sin(SECTOR));
  frame.rotation.y=-SECTOR;
  stock.add(frame);
  const dispose=[];
  group.userData.dustFan={
    frame,ensure(){
      if(this.rock)return this;
      const stone=makeStone(T),tex=rockShadow(T,stone);
      const rock=new T.Mesh(stone,new T.ShaderMaterial({
        vertexShader:stoneVertex,fragmentShader:stoneFragment,uniforms:{uDustRockDepth:{value:tex}},
      }));
      const dust=makeDust(T);frame.add(rock,dust);
      Object.assign(this,{rock,dust,mode:'full'});
      dispose.push(stone,tex,rock.material,dust.geometry,dust.material);
      return this;
    },
    setMode(k){
      if(!this.dust||!Object.hasOwn(MODE,k))return false;
      const u=this.dust.material.uniforms;
      this.mode=k;u.uFanLuminosity.value=MODE[k][2];u.uFanLayer.value=MODE[k][3];
      return true;
    },
  };
  return [{dispose(){for(const obj of dispose.splice(0))obj.dispose();}}];
}
