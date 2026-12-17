import { MODE, SECTOR, RADIUS, RISE, companion } from './model.js';

// Fixed model epoch: two stock stellar positions viewed from our sector at
// the catalog tilt. +X points away from the centre of the belt.
export const BLUE = [-.99593255,-.02080042,-.08766814];
export const RED  = [-.99424786, .02102989, .10501870];
function rand(seed){
  let x=seed;
  return ()=>{x=Math.imul(1664525,x)+1013904223|0;return (x>>>0)/4294967296;};
}
function noise(x,y,z) {
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  const f=t=>t*t*(3-2*t);
  const u=f(x-i),v=f(y-j),w=f(z-k);
  const hash=n=>{
    n=Math.imul(n^(n>>>16),0x7feb352d);
    n=Math.imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296-.5;
  };
  const row=n=>hash(n)*(1-u)+hash(n+1)*u;
  const slab=n=>row(n)*(1-v)+row(n+459)*v;
  const n=i+j*459+k*82901;
  return slab(n)*(1-w)+slab(n+82901)*w;
}
// Smoother hollows surrounded by shoulders and a partly broken equatorial ridge.
function relief(x,y,z,small) {
  const h=f=>noise(13+x*f,7+y*f,31+z*f);
  const slab=h(3),shale=h(8),grit=h(30);
  const rho=Math.abs(y-.087*z+.04*x+.05*shale);
  const rib=Math.exp(-rho*6)*(.109+.117*slab+.075*shale);
  const q=(a,b,c)=>Math.max(0,1-((y-a)**2+(z-b)**2)/(c*c));
  const floor=x<-.52?q(-.27,.41,.38)+.56*q(.54,-.25,.26)+.39*q(-.49,-.23,.16):0;
  const flank=x<-.52?q(-.27,.41,.49):0;
  const r=1+.105*h(1.9)+.139*slab+.069*shale+.049*h(16)+.023*grit+.014*h(61)
    + (small ? .18*h(4.5) : rib-.218*floor+.087*flank);
  return small?[2.11*(x-.16*y)*r,1.75*(y+.08*z)*r,2.38*(z-.11*x)*r,slab,0]
    :[10.9*(x-.12*y)*r,8.94*(y+.08*z)*r,12.46*(z+.064*x)*r,slab,floor];
}
function aggregate(T,small) {
  const r=rand(small?991:781);
  const sphere=new T.SphereGeometry(1,small?88:192,small?58:122);
  sphere.rotateZ(.21);sphere.rotateX(1.65);
  const base=sphere.attributes.position;
  const points=[], traits=[], index=Array.from(sphere.index.array);
  for(let i=0;i<base.count;i++){
    const [x,y,z,s,f]=relief(base.getX(i),base.getY(i),base.getZ(i),small);
    points.push(x,y,z);traits.push(s,f,0);
  }
  sphere.dispose();
  const stone=new T.DodecahedronGeometry(1,0), p=stone.attributes.position;
  const offset=new T.Vector3(), v=new T.Vector3(), rotate=new T.Quaternion(),e=new T.Euler();
  for(let i=0;i<(small?450:1160);i++){
    const a=r()*Math.PI*2,y=2*r()-1,t=Math.sqrt(1-y*y);
    const [X,Y,Z,high,low]=relief(t*Math.sin(a),y,t*Math.cos(a),small);
    if(!small&&(low>.33 || (Math.abs(y)<.29&&r()<.71)))continue;
    offset.set(X,Y,Z);
    const size=(.070+Math.pow(r(),5)*.62)*(small ? .36 : 1)*(.8+high*.77+.55*r());
    const sx=size*(.65+.54*r()), sz=size*(.73+.4*r()),sy=size*(.35+.43*r());
    offset.multiplyScalar(1-.008*size);
    rotate.setFromEuler(e.set(r()*6,r()*6,r()*6));
    const value=.14+.81*r(),id=points.length/3;
    for(let j=0;j<p.count;j++) {
      v.fromBufferAttribute(p,j);
      const s=1+.34*Math.sin(v.x*6+v.y*3+v.z*4+i*.77)+.08*Math.sin(v.x*12-v.z*9);
      v.set(s*sx*v.x,s*sy*v.y,s*sz*v.z).applyQuaternion(rotate).add(offset);
      points.push(v.x,v.y,v.z);traits.push(high,0,value);index.push(id+j);
    }
  }
  stone.dispose();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('traits',new T.Float32BufferAttribute(traits,3));
  geo.setIndex(index);geo.computeVertexNormals();geo.computeBoundingSphere();
  return geo;
}

// Rasterise the actual triangles along each light direction once.
// x decreases towards both lights; yz are the coordinates on x=0.
// No global shadow-map, lighting change or screen-space decal.
function project(geo,side,span,L){
  const p=geo.attributes.position,ix=geo.index.array;
  const u=new Float32Array(p.count),v=new Float32Array(p.count);
  const depths=new Float32Array(side*side);depths.fill(-span);
  for(let i=0;i<p.count;i++){
    u[i]=(.5+(p.getZ(i)-p.getX(i)*L[2]/L[0])/span)*side-.5;
    v[i]=(.5+(p.getY(i)-p.getX(i)*L[1]/L[0])/span)*side-.5;
  }
  for(let i=0;i<ix.length;i+=3) {
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    const ux=u[b]-u[a],uy=v[b]-v[a],vx=u[c]-u[a],vy=v[c]-v[a];
    const det=ux*vy-vx*uy;
    if(Math.abs(det)<1e-7)continue;
    const x0=Math.max(0,Math.ceil(Math.min(u[a],u[b],u[c]))),x1=Math.min(side-1,Math.floor(Math.max(u[a],u[b],u[c])));
    const y0=Math.max(0,Math.ceil(Math.min(v[a],v[b],v[c]))),y1=Math.min(side-1,Math.floor(Math.max(v[a],v[b],v[c])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const dx=x-u[a],dy=y-v[a],j=(dx*vy-dy*vx)/det,k=(dy*ux-dx*uy)/det;
      if(j<0||k<0||j+k>1)continue;
      const d=-p.getX(a)*(1-j-k)-p.getX(b)*j-p.getX(c)*k;
      const px=y*side+x;
      if(d>depths[px])depths[px]=d;
    }
  }
  return depths;
}
// Separable blur of the opaque footprint. Fixed penumbral widths are
// approximations, not the angular radii of real stars.
function soften(arr,side,radius){
  let a=arr.map(d=>d>-9?1:0),b=new Float32Array(a.length);
  for(let j=0;j<4;j++){
    const along=j%2?side:1,across=j%2?1:side;
    for(let i=0;i<side;i++){
      const base=i*across;
      let acc=0;
      for(let k=-radius;k<side;k++){
        if(k+radius<side)acc+=a[base+(k+radius)*along];
        if(k-radius-1>=0)acc-=a[base+(k-radius-1)*along];
        if(k>=0)b[base+k*along]=acc/(2*radius+1);
      }
    }
    [a,b]=[b,a];
  }
  return a;
}
function maps(T,geo,transit){
  const side=transit?128:512,span=transit?12:36;
  const data=new Uint8Array(4*side*side);
  for(const [j,light] of [BLUE,RED].entries()){
    const projected=project(geo,side,span,light);
    const tex=transit?soften(projected,side,j===0?5:7):projected;
    for(let i=0;i<tex.length;i++)data[4*i+j]=Math.round(255*(transit?tex[i]:Math.max(0,.5+tex[i]/span)));
  }
  const tex=new T.DataTexture(data,side,side,T.RGBAFormat);
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}
const vertexShader=`
  attribute vec3 traits;
  varying vec3 N, P, face;
  void main(){
    N=normal; P=position; face=traits;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  varying vec3 N, P, face;
  uniform vec3 uTwinMoon, uTwinRed, uTwinBlue;
  uniform sampler2D uTwinRelief, uTwinFootprint;
  uniform float uTwinShadow;
  float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zxy+33.33);return fract((p.x+p.y)*p.z);}
  float noise3d(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
  }
  vec2 uvOf(vec3 q,vec3 light,float span){return .5+(q.zy-q.x*light.zy/light.x)/span;}
  void main(){
    vec3 p=P;
    #ifdef MOONLET
      p*=2.93;
    #endif
    vec3 n=normalize(N);
    float slab=noise3d(p*.79+4.),chip=noise3d(p*2.74),grit=noise3d(p*9.1),fine=noise3d(p*31.);
    float vein=abs(noise3d(p*vec3(.5,.7,.33)+.33*chip+.085*grit)-.54);
    float joint=1.-smoothstep(.008,.055,vein);
    float h=.09*chip+.037*grit+.012*fine-.042*joint;
    vec3 a=dFdx(p),b=dFdy(p),t=cross(b,n),v=cross(n,a);
    float d=dot(a,t);
    vec3 g=(t*dFdx(h)+v*dFdy(h))*sign(d)/max(abs(d),1.e-8);
    vec3 bump=normalize(n-.73*g);
    float lightB=pow(max(dot(bump,uTwinBlue),0.),.79);
    float lightR=pow(max(dot(bump,uTwinRed),0.),.79);
    #ifndef MOONLET
      float db=(texture2D(uTwinRelief,uvOf(P,uTwinBlue,36.)).r-.5)*36.+P.x;
      float dr=(texture2D(uTwinRelief,uvOf(P,uTwinRed,36.)).g-.5)*36.+P.x;
      lightB*=1.-.91*smoothstep(.11,.29,db);
      lightR*=1.-.91*smoothstep(.11,.29,dr);
      vec3 offset=P-uTwinMoon;
      float shadeB=texture2D(uTwinFootprint,uvOf(offset,uTwinBlue,12.)).r;
      float shadeR=texture2D(uTwinFootprint,uvOf(offset,uTwinRed,12.)).g;
      lightB*=1.-uTwinShadow*shadeB;
      lightR*=1.-uTwinShadow*shadeR;
    #endif
    float composition=smoothstep(.26,.79,slab+.32*face.x+.17*chip);
    vec3 tint=mix(vec3(.081,.085,.094),vec3(.169,.143,.116),composition);
    float block=step(.1,face.z);
    tint=mix(tint,vec3(.135,.129,.117)*(.32+face.z*1.04),.64*block);
    float ao=clamp(.86+.46*face.x+.48*(chip-.5)+.52*(grit-.5)+.55*(fine-.5)-.36*joint-.41*face.y,.16,1.45);
    vec3 light=vec3(.28,.57,.79)*lightB+vec3(.94,.53,.31)*lightR;
    vec3 fill=vec3(.063,.085,.125)*(.75+.55*n.y);
    gl_FragColor=vec4(tint*ao*(light+fill),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
function debris(T){
  const seed=rand(2526),g=new T.DodecahedronGeometry(1,1);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), n=.87+.67*noise(x*3,y*3,z*2);
    p.setXYZ(i,x*n*.84,y*n*.62,z*n*1.26);
  }
  g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.MeshStandardMaterial({color:0x998e80,roughness:1,metalness:0,flatShading:true});
  const rocks=new T.InstancedMesh(g,m,156),d=new T.Object3D();
  for(let i=0;i<rocks.count;i++){
    const side=seed()>.5?1:-1;
    d.position.set(23+126*seed(),-38+54*seed(),side*(10+101*seed()));
    d.rotation.set(seed()*6,seed()*6,seed()*6);d.scale.setScalar(.29+3.7*seed()**3);
    d.updateMatrix();rocks.setMatrixAt(i,d.matrix);rocks.setColorAt(i,new T.Color().setHSL(.06+.04*seed(),.11+.17*seed(),.16+.47*seed()));
  }
  return rocks;
}
export function attachTwinTransit(T,group,stock) {
  const frame=new T.Group();
  frame.name='cygnus-local-binary';frame.visible=false;
  frame.position.set(RADIUS*Math.cos(SECTOR),RISE,RADIUS*Math.sin(SECTOR));
  frame.rotation.y=-SECTOR;
  stock.add(frame);
  // Build only on first observation. No global per-frame lighting pass.
  const allocated=[];
  group.userData.twinTransit={
    frame,ensure(){
      if(this.body)return this;
      const primary=aggregate(T,false),secondary=aggregate(T,true);
      const reliefMap=maps(T,primary,false),footprint=maps(T,secondary,true);
      const moonPos=new T.Vector3(...companion(0));
      const uniforms={
        uTwinMoon:{value:moonPos},uTwinShadow:{value:1},
        uTwinBlue:{value:new T.Vector3(...BLUE)},uTwinRed:{value:new T.Vector3(...RED)},
        uTwinRelief:{value:reliefMap},uTwinFootprint:{value:footprint},
      };
      const body=new T.Mesh(primary,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms}));
      const moon=new T.Mesh(secondary,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines:{MOONLET:1}}));
      moon.position.copy(moonPos);
      const cluster=debris(T);
      frame.add(body,moon,cluster);Object.assign(this,{body,moon,cluster,mode:'middle'});
      allocated.push(primary,secondary,reliefMap,footprint,body.material,moon.material,cluster,cluster.geometry,cluster.material);
      return this;
    },
    setMode(key){
      if(!Object.hasOwn(MODE,key))return false;
      this.mode=key;
      this.moon.position.set(...companion(MODE[key][2]));
      this.body.material.uniforms.uTwinMoon.value.copy(this.moon.position);
      this.body.material.uniforms.uTwinShadow.value=key==='clear'?0:1;
      return true;
    },
  };
  return [{dispose(){for(const o of allocated.splice(0))o.dispose();}}];
}

