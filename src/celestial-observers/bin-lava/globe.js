import {axes,STAGES} from './model.js';
import {lithology,bake,roughness,SIDE,SPAN} from './terrain.js';
const vertexShader=`
  attribute float ashLoad;
  varying vec3 vLocal,vNormalRock;
  varying float vAsh;
  void main(){
    vLocal=position;vNormalRock=normal;vAsh=ashLoad;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  varying vec3 vLocal,vNormalRock;
  varying float vAsh;
  uniform sampler2D uPlate,uLake;
  uniform vec3 uBlue,uRed;
  uniform float uIslandTime;
  vec4 grit(vec3 p,vec3 w){
    vec3 a=texture2D(uPlate,p.yz).xyz-.5;
    vec3 b=texture2D(uPlate,p.zx).xyz-.5;
    vec3 c=texture2D(uPlate,p.xy).xyz-.5;
    return w.x*vec4(0.,a.xy,a.z)+w.y*vec4(b.y,0.,b.x,b.z)+w.z*vec4(c.xy,0.,c.z);
  }
  float lamp(vec3 p,vec3 n,vec3 d){
    return smoothstep(-.10,.12,dot(p,d))*pow(max(.0,dot(n,d)),.91);
  }
  void main(){
    vec3 p=normalize(vLocal),w=p*p;w*=w;w/=dot(w,vec3(1.));
    vec4 b=grit(p*.91+.33,w),a=grit(p*3.07+.19,w),c=grit(p*9.22-.03,w);
    vec4 lake=texture2D(uLake,p.xy/${SPAN}+.5);
    float inside=lake.g*step(.86,p.z);
    vec3 n=normalize(vNormalRock+(1.-inside*.74)*(2.27*b.xyz+1.85*a.xyz+1.66*c.xyz));
    float fine=.38*a.w+.51*c.w;
    float value=clamp(vAsh+.51*b.w+fine*.55,.0,1.);
    float mantle=smoothstep(.24,.74,value);
    vec3 rock=mix(vec3(.021,.019,.025),vec3(.145,.061,.027),mantle);
    rock=mix(rock,vec3(.215,.202,.199),smoothstep(.42,.91,value+b.w*.33));
    rock*=clamp(.98+fine,.51,1.4);
    rock=mix(rock,vec3(.028,.03,.039)*(.82+.37*lake.b+.55*a.w+.36*c.w),inside);
    vec3 light=vec3(.046,.054,.077)+lamp(p,n,uRed)*vec3(.78,.365,.205)+lamp(p,n,uBlue)*vec3(.56,.78,1.02);
    // The arrival map is premultiplied by mobile area, so fractional coast
    // texels cannot look like a second, younger wave on the far shore.
    float arrival=lake.r/max(.01,lake.g);
    float age=uIslandTime-arrival+.052*b.w+.032*a.w;
    float front=smoothstep(-.027,.011,age)*exp(-max(age,.0)*11.6);
    float vents=clamp(.52+.42*lake.b+.15*lake.a+.43*b.w+.77*a.w+.92*c.w,.04,1.23);
    float fractured=smoothstep(.20,.63,.61+.52*b.w+.88*a.w+.48*c.w-.59*lake.a);
    float fresh=inside*front*(.15+.85*fractured);
    float hot=fresh*vents;
    vec3 heat=vec3(2.27*hot+.29*fresh,.58*hot*hot+.038*fresh,.125*pow(hot,3.7));
    gl_FragColor=vec4(light*rock+heat,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// Variable tessellation on a continuous mesh, no shell or decal layer.
function geometry(T,radius){
  const arc=(q,inner,max,limit)=>Math.sign(q)*(Math.abs(q)<=inner
    ? .414*Math.abs(q)/inner : .414+(limit-.414)*(Math.abs(q)-inner)/(max-inner));
  const width=370,height=230,geo=new T.PlaneGeometry(2,2,width,height);
  const p=geo.attributes.position,ash=new Float32Array(p.count);
  for(let j=0;j<=height;j++){
    const lat=arc(height/2-j,69,height/2,Math.PI/2),cy=Math.cos(lat),y=Math.sin(lat);
    for(let i=0;i<=width;i++){
      const lon=arc(i-width/2,72,width/2,Math.PI),x=cy*Math.sin(lon),z=cy*Math.cos(lon);
      const [elevation,albedo]=lithology(x,y,z),d=radius*elevation,k=j*(width+1)+i;
      p.setXYZ(k,d*x,d*y,d*z);ash[k]=albedo;
    }
  }
  geo.computeVertexNormals();
  const normal=geo.attributes.normal;
  for(let i=0;i<=width;i++){
    normal.setXYZ(i,0,1,0);normal.setXYZ(p.count-1-i,0,-1,0);
  }
  const v=new T.Vector3(),w=new T.Vector3();
  for(let j=1;j<height;j++){
    const start=j*(width+1),end=start+width;
    v.fromBufferAttribute(normal,start).add(w.fromBufferAttribute(normal,end)).normalize();
    normal.setXYZ(start,v.x,v.y,v.z);normal.setXYZ(end,v.x,v.y,v.z);
  }
  geo.setAttribute('ashLoad',new T.BufferAttribute(ash,1));
  return geo;
}
export function buildAshIsland(T,spec,star,pair){
  const group=new T.Group();group.position.set(...spec.pos);group.name='bin-lava-ash-island';
  const plate=new T.DataTexture(roughness(),256,256,T.RGBAFormat);
  plate.wrapS=plate.wrapT=T.RepeatWrapping;
  const lake=new T.DataTexture(bake().pixels,SIDE,SIDE,T.RGBAFormat);
  for(const t of [plate,lake]){
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
    t.generateMipmaps=true;t.needsUpdate=true;
  }
  const uniforms={uLake:{value:lake},uPlate:{value:plate},uIslandTime:{value:STAGES.split[0]},
    uBlue:{value:new T.Vector3()},uRed:{value:new T.Vector3()}};
  const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader});
  const geo=geometry(T,spec.radius),body=new T.Mesh(geo,mat);
  body.name='bin-lava-basalt';group.add(body);group.userData.planetBody=body;
  const matrix=new T.Matrix4(),inverse=new T.Quaternion();
  let locked=false,basis;
  function update(_time,light){
    if(locked)return;
    basis=axes(T,light);
    body.quaternion.setFromRotationMatrix(matrix.makeBasis(basis.x,basis.y,basis.z));
    inverse.copy(body.quaternion).invert();
    uniforms.uBlue.value.copy(pair.bluePos).sub(group.position).normalize().applyQuaternion(inverse);
    uniforms.uRed.value.copy(pair.redPos).sub(group.position).normalize().applyQuaternion(inverse);
  }
  const live=()=>update(0,star.clone().sub(group.position));
  live();
  group.userData.ashIsland={
    get basis(){return basis;},
    setObservation(flag){
      locked=flag;
      if(!flag){uniforms.uIslandTime.value=STAGES.split[0];live();}
    },
    setTime(t){
      if(!(t===-1||Number.isFinite(t)&&t>=0&&t<=1))return false;
      uniforms.uIslandTime.value=t;return true;
    },
  };
  return {group,body,update,disposables:[geo,mat,plate,lake]};
}
