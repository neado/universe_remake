import {MODE,SECTOR,RADIUS,OFFSET_Y} from './model.js';
// One continuous surface: [axis Z, radial width, polar thickness, center X,Y].
// Unequal bodies with a flattened shoulder, a short pinched saddle and an
// offset companion lobe. Endpoints are closed; the neck is not a decal.
const rib=[
 [-17.7,0,0,1,-.3],[-17.1,3.1,1.5,1,-.5],[-15,6.8,3.2,.8,-.2],
 [-11,9.1,4.3,.1,.4],[-7.7,9.45,4.7,-.5,.15],[-3.5,8.94,4.5,-1,-.1],
 [.5,6.84,3.8,-.5,.1],[2.55,4.1,3.1,-.3,.47],[3.6,2.98,2.4,-.12,.62],
 [4.4,3.2,2.64,.1,.68],[6.2,5.65,4.47,.43,.4],[9.4,6.9,5.38,.4,-.3],
 [12.5,6.53,5.26,1,-.2],[15.65,4.68,3.72,1.5,-.22],[17.3,2.5,1.96,1.2,-.23],[17.93,0,0,.8,-.27]
];
function section(t,i){
 const j=Math.min(rib.length-2,Math.floor(t)),f=t-j;
 const a=rib[Math.max(0,j-1)][i],b=rib[j][i],c=rib[j+1][i],d=rib[Math.min(rib.length-1,j+2)][i];
 return b+.5*f*((c-a)+f*((2*a-5*b+4*c-d)+f*(3*b-a-3*c+d)));
}
function rand(n){
 n = Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296;
}
const smooth=f=>f*f*(3-2*f),lerp=(a,b,f)=>a+(b-a)*f;
function noise(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),p=i+331*j+80713*k;
 const u=smooth(x-i),v=smooth(y-j),w=smooth(z-k);
 const layer=q=>lerp(lerp(rand(q),rand(q+1),u),lerp(rand(q+331),rand(q+332),u),v);
 return lerp(layer(p),layer(p+80713),w)-.5;
}
const hollows=[
 [-4.25,3.9,10.44,3.55,1.22],[-5.55,.42,8.07,1.01,.36],[-4.05,3.5,13.61,.64,.4],
 [-5.1,3.78,-4.5,1.83,.74],[-5.73,3.54,-6.4,.53,.22],[-5.46,3.75,-8.66,.97,.36],
 [-1.02,4.39,-10.9,1.17,.44],[-2.32,4.14,-11.4,.37,.17],[-8.86,-.4,-9.7,1.44,.48],
 [-6.21,2.6,-12.77,1.88,.61],[-7.05,1.77,-1.57,.68,.29],[4.08,3.1,-13.7,2.08,.53],[3.64,4.37,11.15,1.7,.44]
];
export function sculpt(T){
 const g=new T.BufferGeometry(),a=[],idx=[],tint=[],N=136,M=210;
 for(let j=0;j<=M;j++){
  const t=(rib.length-1)*j/M,z=section(t,0),rx=section(t,1),ry=section(t,2),cx=section(t,3),cy=section(t,4);
  for(let i=0;i<N;i++){
   const ang=i/N*2*Math.PI,x=rx*Math.cos(ang),y=ry*Math.sin(ang),X=x+cx,Y=y+cy;
   const n=f=>noise(f*X+5.23,f*Y+2.4,f*z+6.96);
   const texture=n(.68),chunks=n(.29),broad=n(.17),grain=n(2.88);
   let relief=1.07*broad+.74*chunks+.4*texture+.15*n(1.49)+.074*grain;
   const neck=Math.exp(-Math.pow((z-3.78+.48*chunks+.32*texture)/1.22,2));
   let ash=.12*broad+.18*chunks+.11*texture;
   for(const [h,k,l,r,depth] of hollows){
    const d2=(X-h)**2+(Y-k)**2+(z-l)**2;if(d2>2*r*r)continue;
    const q=Math.sqrt(d2)/r+.1*texture,wall=Math.exp(-((q-.91)**2)/.022);
    relief+=depth*(.26*wall-1.2*Math.max(0,1-q*q));
    ash+=.19*wall-.28*Math.max(0,1-q*q);
   }
   const f=relief*Math.min(1,rx*.32)*1.17;
   a.push(X+Math.cos(ang)*f,Y+Math.sin(ang)*f+.075*x,z+.35*chunks+.09*grain);
   tint.push(ash,neck,grain);
   if(j<M){
    const u=j*N+i,v=j*N+(i+1)%N;
    idx.push(u,v,u+N,u+N,v,v+N);
   }
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(a,3));
 g.setAttribute('patina',new T.Float32BufferAttribute(tint,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
const vertexShader=`
 attribute vec3 patina;
 varying vec3 rock,normalWorld,dirt,world,local;
 void main(){
   rock=position;dirt=patina;normalWorld=mat3(modelMatrix)*normal;
   local=mat3(modelMatrix)*position;world=(modelMatrix*vec4(rock,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`;
const fragmentShader=`
 uniform vec3 center;varying vec3 rock,normalWorld,dirt,world,local;
 float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+33.33);return fract((p.x+p.y)*p.z);}
 float field(vec3 p){
   vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
 }
 void main(){
   float pebble=field(rock*2.5+3.2),grit=field(rock*10.7+27.),dust=field(rock*32.1+7.);
   float rift=1.-smoothstep(.004,.057,abs(field(rock*.82+.20*pebble)-.49));
   float splash=smoothstep(.43,.84,field(rock*.45+2.8)+.24*grit-.25*pebble);
   float bruise=field(rock*.24+vec3(4.,2.,1.));
   float neck=clamp(dirt.y*(.72+pebble*.54+grit*.31),0.,1.);
   float textureHeight=(pebble-.5)*.086+(grit-.5)*.018+(dust-.5)*.004-rift*.023;
   vec3 N=normalize(normalWorld),sun=normalize(center-world);
   vec3 ds=dFdx(local),dt=dFdy(local),a=cross(dt,N),b=cross(N,ds);
   float det=dot(ds,a);
   vec3 slope=(a*dFdx(textureHeight)+b*dFdy(textureHeight))*sign(det)/max(.000001,abs(det));
   float mask=smoothstep(-.25,.62,dot(N,sun));
   N=normalize(N-slope*(.18+.53*mask));
   float mu=dot(N,sun),lam=max(0.,mu);
   float cavity=clamp(.9+dirt.x+.31*(pebble-.5)+.26*(grit-.5)-.24*rift,.29,1.31);
   vec3 body=mix(vec3(.104,.041,.038),vec3(.425,.186,.081),bruise);
   body=mix(body,vec3(.52,.392,.298),splash*.53);
   body=mix(body,vec3(.71,.553,.42),neck);
   vec3 ambient=vec3(.068,.093,.17)*(.65+.65*max(0.,N.y));
   vec3 key=vec3(1.32,1.21,1.08)*pow(lam,.73);
   vec3 color=body*max(.2,cavity+.35*dirt.x+.18*dirt.z+.32*(dust-.5))*(ambient+key);
   gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`;
export function attachOuterShape(T,group,stock,spec){
 const shell=new T.Group();shell.position.set(RADIUS*Math.cos(SECTOR),OFFSET_Y,RADIUS*Math.sin(SECTOR));
 shell.rotation.y=-SECTOR;shell.name='outer-belt-model-frame';stock.add(shell);
 const tilt=new T.Group(),spin=new T.Group();shell.add(tilt);tilt.rotation.z=-.78;tilt.add(spin);
 const geometry=sculpt(T);
 const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{center:{value:new T.Vector3(...spec.pos)}}});
 const body=new T.Mesh(geometry,material);body.name='outer-belt-contact-binary';body.rotation.z=.91;spin.add(body);
 // A sparse local clump in the same tilted belt, not a second global ring.
 const debris=new T.IcosahedronGeometry(1,3),p=debris.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=1+.68*noise(x*2,y*3,z*2.2)+.29*noise(x*4,y*5,z*5.7);
  p.setXYZ(i,x*r,y*.64*r,z*r*1.12);
 }
 debris.computeVertexNormals();debris.computeBoundingSphere();
 const matte=new T.MeshStandardMaterial({roughness:1,metalness:0,flatShading:true});
 const cluster=new T.InstancedMesh(debris,matte,108),dummy=new T.Object3D();
 for(let i=0;i<cluster.count;i++){
  const q=n=>rand(i*37+n+257),side=q(4)>.56?1:-1;
  let x=(q(1)-.48)*125,y=q(2)*31-33,z=side*(28+99*q(3));
  let s=.29+Math.pow(q(5),4)*3.2;
  if(i<16){x=27+56*q(1);z=side*(1+26*q(3));s*=.72;}
  dummy.position.set(x,y,z);dummy.scale.setScalar(s);dummy.rotation.set(q(7)*6,q(8)*6,q(9)*6);dummy.updateMatrix();
  cluster.setMatrixAt(i,dummy.matrix);cluster.setColorAt(i,new T.Color().setHSL(.063+q(11)*.038,.11+q(10)*.21,.052+q(12)*.14));
 }
 cluster.name='outer-belt-local-debris';shell.add(cluster);
 let mode='open';
 group.userData.outerShape={body,shell,cluster,spin,setMode(k){
   if(!Object.hasOwn(MODE,k))return false;
   mode=k;spin.rotation.y=MODE[k][2];return true;
  }, get mode(){return mode;}};
 return [geometry,material,debris,matte,cluster];
}
