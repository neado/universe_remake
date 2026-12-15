import * as THREE from 'three';

export const ENCELADUS_RADIUS_KM=252.1;
// Original morphology analogue, not mapped longitudinal coordinates. The
// surface fracture shader and its nearby plume origins use the same curve.
export const ENCELADUS_FAULTS=Object.freeze([
  Object.freeze({u:-.278,len:.331,bend:.028,phase:.40,vents:[[-.190,155,.74],[.116,108,.58]]}),
  Object.freeze({u:-.091,len:.326,bend:-.038,phase:1.37,vents:[[-.167,218,1.0],[.094,144,.81]]}),
  Object.freeze({u:.091,len:.378,bend:.031,phase:-.48,vents:[[-.052,191,.87],[.241,123,.63]]}),
  Object.freeze({u:.277,len:.282,bend:-.025,phase:2.45,vents:[[-.148,170,.9],[.088,112,.64]]}),
]);
const C=Math.cos(.51),S=Math.sin(.51);
const fmt=(n)=>n.toFixed(6);
const trough=(f,v)=>f.u+f.bend*Math.sin(v*9+f.phase)+.006*Math.sin(v*23-f.phase);
export function enceladusVentNormal(f,v){
  const u=trough(f,v),x=C*u-S*v,z=S*u+C*v;
  return new THREE.Vector3(x,-Math.sqrt(1-x*x-z*z),z);
}
const crossSection=(f)=>"relief+=faultSection(u,v,"+
  [f.u,f.len,f.bend,f.phase].map(fmt).join(",")+");";

export function makeNaturalEnceladus(radius) {
  const sun={value:new THREE.Vector3(1,0,0)};
  const detailed=radius>=100;
  const ice=new THREE.Mesh(new THREE.SphereGeometry(radius,detailed?92:52,detailed?64:34),new THREE.ShaderMaterial({
    uniforms:{uLight:sun},extensions:{derivatives:true},
    vertexShader:/* glsl */ `
      varying vec3 vLocal,vRadial,vEye;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vLocal=normalize(position);
        vRadial=normalize(mat3(modelMatrix)*position);
        vEye=cameraPosition-w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:/* glsl */ `
      uniform vec3 uLight;
      varying vec3 vLocal,vRadial,vEye;
      vec3 hash(vec3 v){
        v=fract(v*vec3(.1031,.11369,.13787));
        v+=dot(v,v.yxz+19.19);
        return fract(vec3(v.x*v.y,v.y*v.z,v.z*v.x)*17.1567);
      }
      float grain(vec3 p){
        vec3 d=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        vec2 low=mix(vec2(hash(d).x,hash(d+vec3(0,1,0)).x),
                       vec2(hash(d+vec3(1,0,0)).x,hash(d+vec3(1,1,0)).x),f.x);
        d.z+=1.;
        vec2 high=mix(vec2(hash(d).x,hash(d+vec3(0,1,0)).x),
                        vec2(hash(d+vec3(1,0,0)).x,hash(d+vec3(1,1,0)).x),f.x);
        return mix(mix(low.x,low.y,f.y),mix(high.x,high.y,f.y),f.z);
      }
      // Differentiated older impact terrain and the young polar fractures.
      vec2 pit(vec3 p,vec3 c,float r){
        float d=length(p-c)/r;
        float rim=exp(-pow((d-1.)*7.,2.));
        float bowl=1.-smoothstep(.58,1.,d);
        return vec2(rim*.004-bowl*.007,rim*.065-bowl*.16);
      }
      vec3 faultSection(float u,float v,float lane,float len,float bend,float phase){
        float off=u-(lane+bend*sin(v*9.+phase)+.006*sin(v*23.-phase));
        float end=1.-smoothstep(len*.68,len,abs(v+.019*sin(phase)));
        float canyon=exp(-pow(off/.012,2.));
        float banks=exp(-pow((abs(off)-.024)/.010,2.));
        float pack=exp(-pow((abs(off)-.051)/.041,2.));
        float fractureSide=.6+.4*sin(v*76.+phase*6.+off*41.);
        return vec3((-.011*canyon+.007*banks+.002*pack)*end,
                    (canyon*.37+pack*.074)*end,banks*end*fractureSide);
      }
      void main(){
        vec3 p=normalize(vLocal), n=normalize(vRadial),eye=normalize(vEye),L=normalize(uLight);
        float u=p.x*${fmt(C)}+p.z*${fmt(S)};
        float v=-p.x*${fmt(S)}+p.z*${fmt(C)};
        float young=1.-smoothstep(-.89,-.70,p.y+.035*sin(v*14.+u*4.));
        float d=dot(n,L);
        vec3 relief=vec3(0.);
        if(p.y<-.61){
          ${ENCELADUS_FAULTS.map(crossSection).join('\n          ')}
          relief*=young;
        }
        vec2 old=vec2(0.);
        if(p.y>-.74){
          old=pit(p,normalize(vec3(-.81,.38,.62)),.189)
             +pit(p,normalize(vec3(-.45,.24,.86)),.104)
             +pit(p,normalize(vec3(-.59,.61,.47)),.074)
             +pit(p,normalize(vec3(.84,.02,.43)),.171)
             +pit(p,normalize(vec3(.54,.51,.64)),.125)
             +pit(p,normalize(vec3(.64,.50,-.65)),.139)
             +pit(p,normalize(vec3(-.70,.35,-.66)),.084)
             +pit(p,normalize(vec3(-.91,.5,-.35)),.124)
             +pit(p,normalize(vec3(-.25,.88,.39)),.086)
             +pit(p,normalize(vec3(.19,.04,.95)),.077);
          old*=1.-young;
        }
        float back=grain(p*13.+vec3(2.,-4.,8.));
        float middle=grain(p*35.+vec3(9.,-1.,3.));
        float wrinkle=sin(38.*(u*.6-v*.8)+6.1*back+.88*middle);
        float fold=sin((u*92.+v*45.)+4.2*back+1.8*middle);
        float fine=grain(p*103.+vec3(10.,3.,-3.));
        float fractures=max(0.,abs(fold)-.8)*5.*(.28+young*.43)*(.36+.64*middle);
        float height=relief.x+old.x+(back-.5)*.009 + wrinkle*(.0014+.0033*young)
                     + (fine-.5)*.0009 + fractures*.0017;
        // Vary tangent shading without spherical UV seams or an emissive shell.
        vec3 dx=dFdx(n),dy=dFdy(n);
        vec3 sx=cross(dy,n),sy=cross(n,dx);
        float area=dot(dx,sx);
        vec3 grad=(dFdx(height)*sx+dFdy(height)*sy)*sign(area);
        vec3 b=normalize(n-grad/max(abs(area),.000001)*.64);
        float diff=pow(max(0.,dot(b,L)),.83)*smoothstep(-.10,.13,d);
        float snowValue=.74+(back-.5)*.34+(middle-.5)*.15+(fine-.5)*.072+old.y-relief.y-.080*fractures;
        vec3 snow=vec3(.94,.978,1.0)*snowValue;
        snow=mix(snow,vec3(.59,.73,.80)*max(0.,snowValue),clamp(relief.z*.43+young*.048,0.,.48));
        float facing=max(0.,dot(n,eye));
        float forward=pow(max(0.,dot(-eye,L)),6.);
        float limb=pow(1.-facing,3.3);
        vec3 light=snow*(vec3(.008,.011,.017)+diff*(.90+.085*facing));
        light+=vec3(.11,.15,.20)*limb*forward*smoothstep(-.02,.36,d);
        gl_FragColor=vec4(light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));

  // A single merged draw of fine translucent ice columns. Native depth
  // masks their far side against the opaque globe.
  const vertices=[],ribbons=[],indices=[];
  for(let lane=0;lane<ENCELADUS_FAULTS.length;lane++){
    const f=ENCELADUS_FAULTS[lane];
    for(let j=0;j<f.vents.length;j++){
      const [v,height,power]=f.vents[j],n=enceladusVentNormal(f,v);
      const start=vertices.length/3,drift=(lane*2+j-3.7)*.056;
      for(let i=0;i<=14;i++){
        const t=i/14,tail=Math.pow(t,1.74);
        const a=n.clone().multiplyScalar(1.0015+height/ENCELADUS_RADIUS_KM*t);
        a.add(new THREE.Vector3(.37*drift*tail,0,drift*tail)).multiplyScalar(radius);
        for(const side of [-1,1]){
          vertices.push(a.x,a.y,a.z);
          ribbons.push(side,t,power,(lane*2+j+1)*1.934);
        }
        if(i<14){
          const k=start+i*2;
          indices.push(k,k+1,k+2,k+1,k+3,k+2);
        }
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('aIceFilament',new THREE.Float32BufferAttribute(ribbons,4));
  geo.setIndex(indices);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),radius*1.96);
  const fg=new THREE.Mesh(geo,new THREE.ShaderMaterial({
    uniforms:{uLight:sun,uTime:{value:0},uBodyRadius:{value:radius}},
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:/* glsl */ `
      uniform float uBodyRadius;
      attribute vec4 aIceFilament;
      varying vec4 vPath;
      varying vec3 vP,vEye;
      varying float vEyeRadius;
      void main(){
        vec3 origin=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;
        vec3 core=mat3(modelMatrix)*position;
        vec3 axis=normalize(core);
        float R=uBodyRadius*length(mat3(modelMatrix)[0]);
        vec3 localEye=cameraPosition-origin;
        vec3 viewDir=normalize(localEye-core+vec3(.00001,0.,0.));
        vec3 bank=cross(axis,viewDir);
        float edge=length(bank);
        vec3 ref=abs(axis.y)>.96?vec3(1.,0.,0.):vec3(0.,1.,0.);
        vec3 across=edge<.001?normalize(cross(axis,ref)):bank/edge;
        float t=aIceFilament.y;
        float width=(.004+.095*t)*(1.+aIceFilament.z*.32);
        vec3 p=core+across*aIceFilament.x*width*R;
        vP=p/R;
        vEye=localEye/R-vP;
        vEyeRadius=length(localEye)/R;
        vPath=aIceFilament;
        vPath.z*=.14+.86*smoothstep(0.,.23,edge);
        gl_Position=projectionMatrix*viewMatrix*vec4(origin+p,1.);
      }`,
    fragmentShader:/* glsl */ `
      uniform vec3 uLight;
      uniform float uTime;
      varying vec4 vPath;
      varying vec3 vP,vEye;
      varying float vEyeRadius;
      void main(){
        if(vEyeRadius<=1. || length(vP)<1.) discard;
        vec3 L=normalize(uLight),viewRay=-normalize(vEye+vec3(.00001,0.,0.));
        float t=vPath.y,edge=abs(vPath.x);
        float axis=dot(vP,L);
        float tangent=sqrt(max(0.,dot(vP,vP)-axis*axis));
        float sunlight=axis>=0.?1.:smoothstep(.995,1.026,tangent);
        float phase=pow(max(0.,dot(viewRay,L)),10.);
        float transparentEdge=(1.-smoothstep(.03,1.,edge))*exp(-edge*edge*2.);
        float broad=sin(30.*t+vPath.w*1.34+2.6*sin(13.*t+vPath.w)-uTime*1.05);
        float fine=sin(93.*t+vPath.w*.91+edge*3.2+2.*broad-uTime*.71);
        float filigree=.88+.085*broad+.034*fine;
        float mist=transparentEdge*(1.-smoothstep(.53,1.,t))*exp(-2.1*t);
        float alpha=clamp(vPath.z*mist*filigree*sunlight*(.070+phase*2.65),0.,.76);
        if(alpha<.0019) discard;
        gl_FragColor=vec4(vec3(.60,.78,.96)*(.88+.12*phase),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  ice.userData.naturalEnceladus=true;
  ice.userData.updateEnceladusJets=(t,reduceEffects,sunDir)=>{
    if(!reduceEffects && Number.isFinite(t)) fg.material.uniforms.uTime.value=t;
    if(sunDir) sun.value.copy(sunDir);
  };
  ice.name='enceladus-natural-water-ice';
  fg.name='enceladus-south-polar-ice-filaments';
  ice.add(fg);
  return ice;
}

