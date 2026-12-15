import * as THREE from 'three';
import { makeEnceladusPolarGeometry } from './enceladus-polar-relief.js';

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
  [f.u,f.len,f.bend,f.phase,f.vents[0][0],f.vents[1][0]].map(fmt).join(",")+");";

export function makeNaturalEnceladus(radius) {
  const sun={value:new THREE.Vector3(1,0,0)};
  const detailed=radius>=100;
  const shape=detailed ? makeEnceladusPolarGeometry(radius)
    : new THREE.SphereGeometry(radius,52,34);
  const ice=new THREE.Mesh(shape,new THREE.ShaderMaterial({
    uniforms:{uLight:sun},extensions:{derivatives:true},
    defines:detailed?{ENCELADUS_DETAIL_ICE:1,ENCELADUS_POLAR_RELIEF:1}:{},
    vertexShader:/* glsl */ `
      varying vec3 vLocal,vRadial,vEye;
      #ifdef ENCELADUS_POLAR_RELIEF
      uniform vec3 uLight;
      attribute vec4 aSouthHorizon;
      attribute vec3 aSouthLandform;
      varying vec3 vTerrainN,vLocalSun,vLandform;
      varying vec4 vSouthHorizon;
      #endif
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vLocal=normalize(position);
        vRadial=normalize(mat3(modelMatrix)*position);
        vEye=cameraPosition-w.xyz;
        #ifdef ENCELADUS_POLAR_RELIEF
        vTerrainN=normalize(mat3(modelMatrix)*normal);
        vec3 L=normalize(uLight);
        vLocalSun=vec3(dot(normalize(modelMatrix[0].xyz),L),
                      dot(normalize(modelMatrix[1].xyz),L),
                      dot(normalize(modelMatrix[2].xyz),L));
        vLandform=aSouthLandform;vSouthHorizon=aSouthHorizon;
        #endif
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:/* glsl */ `
      uniform vec3 uLight;
      varying vec3 vLocal,vRadial,vEye;
      #ifdef ENCELADUS_POLAR_RELIEF
      varying vec3 vTerrainN,vLocalSun,vLandform;
      varying vec4 vSouthHorizon;
      #endif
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
      // Gaussian of a signed offset. GLSL pow(x,2.) is undefined when
      // x is negative, even if the exponent happens to be an integer.
      float iceBell(float q){return exp(-q*q);}
      vec2 pit(vec3 p,vec3 c,float r){
        float d=length(p-c)/r;
        float rim=iceBell((d-1.)*7.);
        float bowl=1.-smoothstep(.58,1.,d);
        return vec2(rim*.004-bowl*.007,rim*.065-bowl*.16);
      }
      // Height, exposed trough, fractured wall and local ballistic fallout.
      // Unequal scarp shoulders and crustal flexure are intentionally fixed
      // geomorphology rather than an animation of a measured tidal phase.
      vec4 faultSection(float u,float v,float lane,float len,float bend,float phase,float ventA,float ventB){
        float off=u-(lane+bend*sin(v*9.+phase)+.006*sin(v*23.-phase));
        float end=1.-smoothstep(len*.68,len,abs(v+.019*sin(phase)));
        // Blend the two banks across the center; a hard sign switch
        // injects a one-pixel dotted derivative seam on oblique passes.
        float bankBlend=smoothstep(-.010,.010,off);
        float slope=mix(.014,.022,bankBlend);
        float basin=.65+.35*iceBell(off/.014);
        float trough=(1.-smoothstep(.008,.026,abs(off+slope*.13)))*basin;
        float ledge=.009*sin(v*12.+phase)+.003*sin(v*43.5+phase);
        float wall=iceBell((off-slope-ledge)/.008)*.83
                 +iceBell((off+.019-ledge*.4)/.006)*.68;
        float foot=.54*iceBell((abs(off)-.044)/.031);
        float offsetStrata=mix(-.26,.41,bankBlend);
        float steps=.5+.5*sin(v*66.+off*145.+phase+offsetStrata+1.7*sin(v*18.+phase));
        float cliff=wall*(.65+.35*steps);
        float mantle=iceBell((off-.039)/.083)
                     *(iceBell((v-ventA)/.071)+.76*iceBell((v-ventB)/.082));
        return vec4(-.013*trough+.0073*cliff+.0021*foot,
                    trough*.80+foot*.39,cliff,clamp(mantle,0.,1.))*end;
      }
      #ifdef ENCELADUS_DETAIL_ICE
      // Representative ice groups, averaged into the underlying rough
      // material once their projected footprint no longer resolves them.
      float cellFootprint(vec2 q){
        vec2 span=abs(dFdx(q))+abs(dFdy(q));
        return max(span.x,span.y);
      }
      vec2 iceBlocks(vec2 q,float px){
        vec2 c=floor(q);
        vec3 rnd=hash(vec3(c,1.513));
        vec2 off=fract(q)-.5+(.50-rnd.xy)*.20;
        vec2 turn=normalize(vec2(.77+.19*rnd.x,.28+.32*rnd.z));
        vec2 face=vec2(dot(off,turn),dot(off,vec2(-turn.y,turn.x)));
        float sd=max(abs(face.x),abs(face.y)*(.85+.19*rnd.y));
        float top=.12+.145*rnd.x;
        float softEdge=.037+min(.13,px*.60);
        float mask=(1.-smoothstep(top-softEdge,top+softEdge,sd))*smoothstep(.19,.49,rnd.y);
        float faceTone=clamp(.59+dot(face,vec2(.72,-.61)),.40,.84);
        float band=1.-smoothstep(.13,.48,px);
        // Reference mean keeps detail fade from darkening the entire slope.
        return band*vec2(mask*(.66+.34*faceTone),mask*(faceTone-.11)-.080);
      }
      #endif
      void main(){
        vec3 p=normalize(vLocal), n=normalize(vRadial),eye=normalize(vEye),L=normalize(uLight);
        float u=p.x*${fmt(C)}+p.z*${fmt(S)};
        float v=-p.x*${fmt(S)}+p.z*${fmt(C)};
        float young=1.-smoothstep(-.89,-.70,p.y+.035*sin(v*14.+u*4.));
        #ifdef ENCELADUS_POLAR_RELIEF
        young=max(young,.87*vLandform.z);
        #endif
        float d=dot(n,L);
        vec4 relief=vec4(0.);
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
          old*=smoothstep(-.64,.22,p.y+.13*sin(u*11.+v*8.))*(1.-young);
        }
        float back=grain(p*13.+vec3(2.,-4.,8.));
        float middle=grain(p*35.+vec3(9.,-1.,3.));
        float fine=grain(p*103.+vec3(10.,3.,-3.));
        // Crustal flexure and offset scarps, with the strongest lineation
        // on the rift margins. Outside the rifts the younger plains stay soft.
        float strain=u*.73-v*.47+.049*(back-.5)+.016*(middle-.5)+.021*sin(v*14.+back*2.6);
        float pressure=sin(strain*59.+4.8*back+2.1*middle);
        float interrupted=smoothstep(.41,.66,back*.59+middle*.41);
        float arc=iceBell((abs(pressure)-.8)/.19)*interrupted;
        float scar=clamp(relief.z+relief.y*.53,0.,1.);
        float frostFall=clamp(relief.w*(1.-.76*scar),0.,1.);
        float hardIce=clamp(1.07*relief.y+.86*relief.z+
                      (.16+.18*arc)*smoothstep(.46,.68,middle)*(1.-young)-.23*frostFall,0.,.94);
        float frost=clamp(.78-.75*hardIce+.31*frostFall+.060*(middle-.5),0.,1.);
        float height=relief.x+old.x+(back-.5)*mix(.0055,.002,young);
        vec3 baseSlope=n;
        float scarpVis=0.,terrainShadow=1.;
        #ifdef ENCELADUS_POLAR_RELIEF
        float polarBlend=1.-smoothstep(-.841,-.621,p.y);
        // The mesh supplies broad shape; keep only local relief in the
        // normal field here instead of shading the same scarp twice.
        baseSlope=normalize(mix(n,vTerrainN,polarBlend*.97));
        height-=relief.x*polarBlend*.79;
        scarpVis=clamp(vLandform.x+.22*vLandform.y,0.,1.);
        frost*=1.-scarpVis*.22;
        if(d>.0 && d<.36 && p.y<-.68){
          vec3 sunT=vLocalSun-dot(vLocalSun,p)*p;
          vec2 dirs=vec2(sunT.x*${fmt(C)}+sunT.z*${fmt(S)},-sunT.x*${fmt(S)}+sunT.z*${fmt(C)});
          vec2 w=abs(dirs);
          vec2 side=vec2(dirs.x>=0.?vSouthHorizon.x:vSouthHorizon.y,
                         dirs.y>=0.?vSouthHorizon.z:vSouthHorizon.w);
          float slope=dot(side,w)/max(.001,w.x+w.y);
          float altitude=d/max(.16,length(sunT));
          terrainShadow=mix(1.,.31+.69*smoothstep(slope-.014,slope+.023,altitude),
            smoothstep(.003,.029,slope)*(1.-smoothstep(.22,.35,d)));
        }
        #endif
        height+=arc*(.00039+.00240*scar)*(1.-.54*frostFall)+(.00042+.00049*hardIce)*(fine-.5);
        vec2 block=vec2(0.);
        #ifdef ENCELADUS_DETAIL_ICE
        // The broad geology is unchanged. The high-frequency component is
        // warped, area-filtered in each band, and never a cliff-width grain.
        vec2 striation=vec2(u+(middle-.5)*.0068+(back-.5)*.0021,
                            v+(back-.5)*.0063-(middle-.5)*.0027);
        vec2 grains=striation*vec2(1075.,740.);
        vec2 clasts=striation*vec2(341.,238.);
        float finePx=cellFootprint(grains),coarsePx=cellFootprint(clasts);
        if(coarsePx<.48 && hardIce>.12){
          float exposure=smoothstep(.12,.36,hardIce);
          float talus=smoothstep(.43,.86,hardIce)*smoothstep(.27,.66,.72*middle+.28*fine);
          vec2 fineFragments=iceBlocks(grains,finePx)*exposure*.56;
          vec2 coarseClusters=iceBlocks(clasts,coarsePx)*talus;
          block=fineFragments+coarseClusters;
          height+=fineFragments.x*.00024+coarseClusters.x*.00084;
        }
        #endif
        vec3 dx=dFdx(n),dy=dFdy(n);
        vec3 sx=cross(dy,n),sy=cross(n,dx);
        float area=dot(dx,sx);
        vec3 grad=(dFdx(height)*sx+dFdy(height)*sy)*sign(area);
        vec3 b=normalize(baseSlope-grad/max(abs(area),.000001)*.71);
        float mu=clamp(dot(b,L),0.,1.);
        float facing=clamp(dot(n,eye),0.,1.);
        float broad=clamp(2.*mu/max(.42,mu+facing+.27),0.,1.);
        float diffuseFrost=mix(mu,broad,.32);
        float diffuseHard=pow(mu,.92);
        float daylight=smoothstep(-.075,.14,d);
        float diff=mix(diffuseHard,diffuseFrost,frost)*daylight*terrainShadow;
        float frostValue=.78+(back-.5)*.21+(middle-.5)*.090+(fine-.5)*.045+old.y+.08*frostFall;
        float rockIce=.56+(back-.5)*.16+(fine-.5)*.088+.105*block.y+.030*arc-.038*scarpVis;
        vec3 snow=mix(vec3(.87,.913,.954)*rockIce,vec3(.961,.981,1.)*frostValue,frost);
        float forward=pow(max(0.,dot(-eye,L)),6.);
        float limb=pow(1.-facing,3.3);
        vec3 H=(L+eye)/max(length(L+eye),.00001);
        float lip=clamp(relief.z*(.52+.48*hardIce),0.,1.)*(1.-.55*frostFall);
        float rough=mix(.40,.88,frost);
        // Wider, bounded sheen on partially exposed facets. A lightly
        // filtered normal keeps grain-sized dents from becoming wet sparks.
        vec3 sheenN=normalize(mix(baseSlope,b,.61));
        float sunGate=smoothstep(.012,.24,d);
        float sheen=pow(max(0.,dot(sheenN,H)),mix(37.,10.,rough))
                    *(1.-rough)*(.21+.79*limb)*sunGate*(.047+.132*lip);
        // A local proxy for scattering through a thin broken ice edge, not
        // translucency across the globe or a coloured false-colour map.
        float edgeLight=lip*iceBell((d-.15)/.18)*smoothstep(-.03,.09,d);
        edgeLight*=.051*(.20+.80*pow(1.-facing,1.65));
        vec3 light=snow*(vec3(.008,.011,.017)+diff*(.90+.085*facing));
        light+=vec3(.91,.946,1.)*sheen*terrainShadow+vec3(.41,.59,.79)*edgeLight*terrainShadow;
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

