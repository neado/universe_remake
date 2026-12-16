// Fictional Atlas moon. Galileo's Europa data motivate form, not scale or chemistry.
export const M2_ID='ctitan-ii', M2_SYSTEM='crab-nebula', M2_MOTHER='crab-titan';
export const M2_MODES=Object.freeze(['west','east','albedo']);
export const M2_LIGHTS=Object.freeze({
 west:Object.freeze([-.89,.33,.30]),
 east:Object.freeze([.89,-.11,.31]),
 albedo:Object.freeze([0,0,1]),
});
export function resolveNebulaM2Mother(system,target) {
 const body=target?.body??target;
 if(system?.id!==M2_SYSTEM || system.procedural || body?.id!==M2_ID
  || (target?.id!=null && target.id!==M2_ID) || target?.isMoon!==true
  || target?.isStar || body?.isStar || target.procedural || body.procedural
  || ![target.systemId,body.systemId].every(x=>x==null||x===M2_SYSTEM)
  || (target.parentId??body.parentId)!==M2_MOTHER
  || ![target.parentId,body.parentId].every(x=>x==null||x===M2_MOTHER))return null;
 const host=system.planets?.find(p=>p.id===M2_MOTHER);
 return host?.moons?.some(m=>m.id===M2_ID)?host:null;
}
export function createNebulaM2Globe(THREE,radius) {
 if(!Number.isFinite(radius)||radius<=0)throw new RangeError('Nebula M2 radius');
 const light=new THREE.Vector3(...M2_LIGHTS.west).normalize();
 const material=new THREE.ShaderMaterial({
  uniforms:{uLight:{value:light},uAlbedo:{value:0}},
  vertexShader:`
   varying vec3 vLocal,vPos,vA,vB,vC;
   void main(){
    mat3 m=mat3(modelMatrix);vLocal=normal;
    vA=normalize(m[0]);vB=normalize(m[1]);vC=normalize(m[2]);
    vPos=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);
   }`,
  fragmentShader:`
   uniform vec3 uLight;
   uniform int uAlbedo;
   varying vec3 vLocal,vPos,vA,vB,vC;
   float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
   float gradNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1)),f.x),f.y),f.z);
   }
   vec4 terrains(vec2 p){
    vec2 i=floor(p);float d=9.,s=9.;vec2 pick=vec2(0.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 cell=i+vec2(float(x),float(y)), off=.65*vec2(h2(cell+3.15),h2(cell+17.41))+.175;
      vec2 dxy=(cell+off)-p;float g=dot(dxy,dxy);
      if(g<d){s=d;d=g;pick=cell;}else if(g<s)s=g;
    }
    return vec4(d,s,pick);
   }
   void main(){
    vec3 n=normalize(vLocal);
    float macro=gradNoise(n*4.7+vec3(6,2,3)), weather=gradNoise(n*12.8+vec3(1,8,2));
    float fine=gradNoise(n*58.+vec3(9,4,1)), pollen=gradNoise(n*142.+vec3(4,6,11));
    // Three lobes join along a diagonal. Surface geometry is locked to the
    // globe and never follows the instrument or camera.
    vec2 uv=vec2(n.x,n.y);
    vec2 belt=vec2(dot(uv,vec2(.69,.724)),dot(uv,vec2(-.724,.69)));
    float edge=length(vec2(belt.x*.91,belt.y*1.96))+.075*sin(belt.x*11.)+.19*(weather-.5);
    float west=-.072+smoothstep(-.44,-.23,n.z);
    float province=(1.-smoothstep(.57,.74,edge))*smoothstep(.18,.45,west);
    float halo=(1.-smoothstep(.67,.82,edge))*smoothstep(.13,.50,n.z);
    vec2 cells=uv*7.9+vec2(.58*sin(11.*uv.y+1.8*uv.x),.58*sin(10.*uv.x+3.2*uv.y))+.26*(weather-.5);
    vec4 cell=terrains(cells);
    float ch=h2(cell.zw+2.7), a=h2(cell.zw+8.85)*3.1416;
    vec2 band=vec2(cos(a),sin(a));
    float d=sqrt(cell.y)-sqrt(cell.x);
    float aa=clamp(.50*fwidth(d),.008,.044);
    float face=smoothstep(.055-aa*.37,.174+aa,d), rim=smoothstep(.038-aa*.42,.073,d)*(1.-smoothstep(.084,.174+aa,d));
    float grooves=smoothstep(.22,.40,ch)*smoothstep(.24,.46,weather);
    float inner=sin(dot(cells-cell.zw,band)*(12.0+5.*ch)+1.25*fine);
    float lane=sin(16.*n.x+25.*n.y-6.*n.z+1.3*weather);
    float lane2=sin(-17.*n.x+12.*n.y+18.*n.z+1.1*macro);
    float line=max((1.-smoothstep(.039,.21,abs(lane)))*smoothstep(.34,.62,weather),(1.-smoothstep(.031,.16,abs(lane2)))*smoothstep(.43,.68,macro)*.52);
    float offset=dot(cells-cell.zw-.5,band)*(.008+.010*ch);
    float matrixH=(fine-.5)*.008+(pollen-.5)*.002;
    float raftH=.015+.009*ch+offset+.00069*inner*grooves;
    float height=mix(.002*(weather-.5)+.0018*line,mix(matrixH,raftH,face)+.0015*rim,province);
    // Spatially differentiated albedo is independent of lighting geometry.
    vec3 frost=mix(vec3(.19,.28,.33),vec3(.46,.57,.60),macro);
    frost*=1.-.095*line;
    vec3 matrix=mix(vec3(.064,.115,.144),vec3(.155,.219,.237),weather);
    matrix+=vec3(.031,.012,.003)*(1.-fine);
    vec3 raft=mix(vec3(.22,.34,.39),vec3(.53,.61,.62),.65*ch+.35*weather);
    raft *= .97 + .08*inner*grooves + .105*(fine-.5);
    vec3 color=mix(frost*(1.-.14*halo),mix(matrix,raft,face)+.019*rim,province);
    color*=.94+.135*fine+.067*pollen;
    vec3 xn=dFdx(n),yn=dFdy(n),sx=cross(yn,n),sy=cross(n,xn);
    float det=dot(xn,sx);
    vec3 g=(sx*dFdx(height)+sy*dFdy(height))/((det<0.?-1.:1.)*max(abs(det),1e-10));
    g*=.61/max(1.,length(g)*1.27);
    vec3 bump=normalize(n-g);
    vec3 L=normalize(vec3(dot(uLight,vA),dot(uLight,vB),dot(uLight,vC)));
    vec3 view=normalize(cameraPosition-vPos);
    vec3 V=vec3(dot(view,vA),dot(view,vB),dot(view,vC));
    float ks=max(0.,dot(bump,L)), kv=max(0.,dot(bump,V));
    float d0=dot(n,L);
    float direct=(.65*ks+.36*ks/(.15+ks+.72*kv))*smoothstep(-.085,.10,d0);
    vec3 outColor=color*(.055+.027*max(0.,dot(n,V))+1.18*direct)*vec3(1.06,1.01,.96);
    if(uAlbedo==1)outColor=color*(.70+.23*max(0.,dot(n,V)));
    gl_FragColor=vec4(outColor,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 const globe=new THREE.Mesh(new THREE.SphereGeometry(radius,96,64),material);
 globe.userData.nebulaM2=true;
 globe.userData.setNebulaM2=(mode)=>{
  if(!M2_MODES.includes(mode))return false;
  light.fromArray(M2_LIGHTS[mode]).normalize();material.uniforms.uAlbedo.value=mode==='albedo'?1:0;
  return true;
 };
 return globe;
}
export function frameNebulaM2(THREE,stage,{originX,originZ,aspect}) {
 if(!stage?.primary?.userData.nebulaM2)return false;
 const R=stage.scale.radius,p=stage.primary;
 const home=stage.group.getObjectByName('grand-orbit-parent:'+M2_MOTHER);
 if(!home)return false;
 p.position.set(originX+.26*R,-.16*R,originZ-2.31*R);
 p.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(-.11,.15,.977).normalize());
 // Independent parent remains an actual scene body with its existing rings.
 const range=R*22.8;
 stage.frameParent=ratio=>{
  const wide=THREE.MathUtils.smoothstep(ratio,.46,1.6), bearing=.16+wide*.43,el=.24+wide*.03,dist=range*Math.cos(el);
  home.position.set(originX-Math.sin(bearing)*dist,Math.sin(el)*range,originZ-Math.cos(bearing)*dist);
 };
 stage.frameParent(aspect);
 stage.nebulaM2Lens={near:false};
 return true;
}
export function nebulaM2Fov(stage,first,aspect) {
 if(!stage?.nebulaM2Lens)return null;
 if(stage.nebulaM2Lens.near)return aspect<.70?60:(first?44:47);
 return aspect<.70?83:null;
}
