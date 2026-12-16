import * as THREE from 'three';

export const TRITON_RADIUS_KM = 1353.4;
// Presentation axes for the Voyager-inspired side, not IAU coordinates or a
// boundary of the spacecraft's actual survey. Nine locally aligned *deposits*.
export const TRITON_STREAK_PROFILES=Object.freeze([
  [-.56,-.381,.058,.0057,.73],
  [-.36,-.421,.087,.0051,.91],
  [-.21,-.508,.054,.0041,.66],
  [ .045,-.438,.067,.0041,.84],
  [ .176,-.477,.087,.0055,.88],
  [ .298,-.579,.076,.0046,.62],
  [-.411,-.597,.064,.0037,.60],
  [ .076,-.683,.060,.0044,.66],
  [-.103,-.759,.081,.0047,.68],
].map(Object.freeze));
const scalar=v=>v.toFixed(6);
const marks=TRITON_STREAK_PROFILES.map(([x,y,length,width,m])=>
  "stains=max(stains,deposition(q,vec2("+scalar(x)+","+scalar(y)+"),"+
    [length,width,m].map(scalar).join(",")+"));").join("\n          ");

export function makeNaturalTritonGlobe(radius){
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,88,60),new THREE.ShaderMaterial({
    uniforms:{uLight:{value:new THREE.Vector3(1,0,0)}},extensions:{derivatives:true},
    vertexShader:/* glsl */ `
      varying vec3 vHome,vNormal,vEye;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        vHome=normalize(position);
        vNormal=normalize(mat3(modelMatrix)*normal);
        vEye=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:/* glsl */ `
      uniform vec3 uLight;
      varying vec3 vHome,vNormal,vEye;
      float square(float x){return x*x;}
      vec2 hash22(vec2 q){
        vec3 a=fract(vec3(q.xyx)*vec3(.1031,.11369,.13787));
        a+=dot(a,a.yzx+19.19);
        return fract((a.xx+a.yz)*a.zy);
      }
      float grain(vec2 uv){
        vec2 b=floor(uv),f=fract(uv);
        f=f*f*(3.-2.*f);
        float a=mix(hash22(b).x,hash22(b+vec2(1,0)).x,f.x);
        float c=mix(hash22(b+vec2(0,1)).x,hash22(b+vec2(1,1)).x,f.x);
        return mix(a,c,f.y);
      }
      // Shallow closed depressions with shared raised collars, not impact
      // craters with central peaks. Cells are in a single geological province.
      vec3 cantaloupe(vec2 q){
        vec2 id=floor(q),f=fract(q);
        float collar=0.,depth=0.,rough=0.;
        for(int j=-1;j<=1;j++){
          for(int i=-1;i<=1;i++){
            vec2 offset=vec2(float(i),float(j));
            vec2 r=hash22(id+offset);
            vec2 pos=offset+.5+(r-.5)*.53-f;
            vec2 axis=normalize(vec2(.71+r.x*.38,(r.y-.5)*1.85));
            vec2 d=vec2(dot(pos,axis),dot(pos,vec2(-axis.y,axis.x)));
            d.y+=d.x*d.x*(r.y-.5)*.84;
            d.x*=.75+.52*r.y;
            // Lopsided, partly coalesced lows. A gentle interior shelf on
            // one face and a broken scarp on the other, not a row of bowls.
            d.y*=1.+d.x*(r.x-.5)*1.5;
            d.x+=.48*d.y*abs(d.y)*(r.x-.5);
            float distanceToFloor=length(d);
            float reach=.405+.215*r.x;
            // Vary the oval floor and interrupt collars instead of drawing
            // the straight borders of a Voronoi grid like cracks in a tile.
            float wall=smoothstep(-.22,.20,d.y+.42*d.x+(r.x-.5)*.31);
            float openNotch=1.-smoothstep(.033,.123,abs(d.x+(r.y-.5)*.31));
            float shoulder=reach*(.74+.13*wall+.07*r.y);
            float floor=reach*(.34+.24*wall+.12*r.x);
            float cup=(1.-smoothstep(floor,shoulder*1.06,distanceToFloor))*(.52+.48*r.y);
            float capWidth=reach*(.31-.13*wall);
            float rim=exp(-square((distanceToFloor-shoulder)/capWidth));
            float ridge=rim*(.26+.52*wall)*(1.-.43*wall*openNotch);
            collar=max(collar,ridge);
            depth=max(depth,cup);
            rough=max(rough,ridge*(.51+.46*r.x));
          }
        }
        return vec3(collar,depth,rough);
      }
      float deposition(vec2 q,vec2 origin,float run,float width,float weight){
        vec2 d=q-origin;
        if(dot(d,d)>square(run+.018))return 0.;
        // Local oriented deposit, not raised relief or an airborne trail.
        const vec2 wind=vec2(-.965,.262);
        float x=dot(d,wind),t=dot(d,vec2(-wind.y,wind.x));
        float a=clamp(x/run,0.,1.);
        float path=width*a*(.58*sin(4.7*a+origin.x*17.)+.64*a);
        float fanWidth=width*(.50+2.0*a);
        float core=exp(-square((t-path)/(fanWidth*(.65+.26*a))));
        float feather=exp(-square((t-path+fanWidth*.42*a)/(fanWidth*1.21)))
          *(.77+.23*cos(a*15.+origin.y*19.));
        float depositAlpha=smoothstep(-width*.3,width*1.55,x)*(1.-smoothstep(.11,1.,a));
        float source=exp(-square(x/(width*.82))-square(t/(width*.55)));
        return weight*clamp(.94*source+depositAlpha*(.68*core+.43*feather),0.,1.);
      }
      void main(){
        vec3 p=normalize(vHome),N=normalize(vNormal),L=normalize(uLight),V=normalize(vEye);
        const vec3 surveyFace=vec3(-.611,0.,.791);
        const vec3 east=vec3(.791,0.,.611);
        vec2 q=vec2(dot(p,east),p.y);
        float seenSide=smoothstep(.07,.48,dot(p,surveyFace));
        float coldFrost=.52+.22*sin(6.1*p.x-2.84*p.y+4.07*p.z)+.116*sin(6.*p.z+1.7*p.y-1.6*p.x);
        float young=grain(q*6.6+vec2(3.8,11.2));
        vec2 globe=vec2(dot(p,vec3(.73,.27,-.62)),dot(p,vec3(.34,.79,.53)));
        float mottled=grain(globe*7.0+vec2(-3.,11.));
        float slabs=grain(globe*19.3+vec2(8.4,1.6));
        float fineIce=grain(globe*vec2(46.,35.)+vec2(4.4,2.9));
        float mantle=smoothstep(.23,.77,.53*mottled+.36*young+.11*slabs);
        float fadeFoot=max(length(dFdx(q)),length(dFdy(q)));
        float frostGrainFade=1.-smoothstep(.0026,.013,fadeFoot);
        float lighterEquator=exp(-square((q.y+.035+.052*sin(q.x*5.4))/.185));
        // Nitrogen-rich frost looks like a thin, uneven screen over another
        // geological unit. Its perimeter need not coincide with the relief.
        float quietEdge=-.315+.083*sin(q.x*7.1+.52)+.030*sin(q.x*19.7)+.129*(young-.5)+.07*(slabs-.5);
        float quietCap=1.-smoothstep(quietEdge-.063,quietEdge+.040,p.y);
        float frostEdge=-.320+.100*sin(q.x*7.1+.52)+.032*sin(q.x*19.7)+.18*(young-.5)+.103*(slabs-.5);
        float cap=(1.-smoothstep(frostEdge-.070,frostEdge+.054,p.y));
        float capInterior=1.-smoothstep(frostEdge-.130,frostEdge-.021,p.y);
        // Irregular islands of exposed substrate among pale frost. Break up
        // the granular boundary without drawing a solid painted border.
        float frostMask=smoothstep(.385,.67,.56*slabs+.28*young+.16*mantle);
        float frostCoverage=cap*mix(.15+.84*frostMask,.73+.27*frostMask,capInterior);
        float edgeShoulder=smoothstep(frostEdge-.086,frostEdge-.018,p.y)
          *(1.-smoothstep(frostEdge+.041,frostEdge+.112,p.y));
        float lagSediment=seenSide*edgeShoulder*(1.-frostMask)*(.70+.30*mottled);
        float capDetail=cap*seenSide;
        float facing=clamp(dot(N,V),0.,1.);
        float solar=dot(N,L);
        vec2 maskP=(q-vec2(-.255,.128))/vec2(.493,.326);
        float province=(1.-smoothstep(.739,1.132,length(maskP)+.24*(young-.5)))*seenSide;
        float resolution=1.-smoothstep(.092,.383,fadeFoot*37.);
        float localFrequency=1.-smoothstep(.019,.078,fadeFoot*37.);
        vec2 bend=vec2(grain(q*10.4+vec2(7.,4.)),grain(q*10.8+vec2(-4.,8.)))-.5;
        vec3 cellular=vec3(.29,.22,.42);
        if(province*resolution>.003 && solar>-.15){
          vec2 local=q+vec2(.46*q.y,-.18*q.x)*.29+bend*.035;
          // Interleave a nearly periodic arrangement with noncircular local
          // distortion, then resolve it only when the footprint allows.
          cellular=mix(cellular,cantaloupe(local*vec2(33.5,35.2)),resolution);
        }
        float tonalDetail=grain(q*37.8+vec2(16.,7.))-.5;
        // Make the ridges readable by lighting, and vary their heights
        // across the interleaved province. No silhouette or collision change.
        float relief=province*(cellular.x*(.00084+.00039*slabs)
          -cellular.y*(.00072+.00049*young));
        relief+=province*((slabs-.5)*.00076+(tonalDetail-.09)*.00031*localFrequency);
        relief*=1.-.28*frostCoverage*seenSide;
        // A nearly quiet remote side, not made-up mapped features.
        relief+=seenSide*(young-.5)*.00061+seenSide*tonalDetail*.00021;
        // The unsurveyed side has general frosted-ice texture, but no
        // named, globe-spanning or fingerprint-like geological mapping.
        relief+=(fineIce-.5)*(.00021+.00022*seenSide)*frostGrainFade;
        relief+=(slabs-.5)*(.00033+.00028*seenSide);
        vec3 dx=dFdx(N),dy=dFdy(N),sx=cross(dy,N),sy=cross(N,dx);
        float area=dot(dx,sx);
        vec3 stepGrad=(dFdx(relief)*sx+dFdy(relief)*sy)*sign(area);
        vec3 surface=normalize(N-stepGrad/max(abs(area),.000001)*.92);
        float mu=max(0.,dot(surface,L));
        float groundLight=mix(mu,min(1.,2.*mu/max(.26,mu+facing+.27)),.38)
          *smoothstep(-.039,.164,solar);
        vec3 unchartedIce=mix(vec3(.61,.626,.627),vec3(.85,.855,.832),
            clamp(.16+.51*mantle+.19*slabs+.12*coldFrost+.10*(fineIce-.5),0.,1.));
        vec3 mottledIce=mix(vec3(.52,.57,.572),vec3(.87,.865,.816),
            clamp(.12+.79*mantle+.13*tonalDetail,0.,1.));
        vec3 shelf=mix(unchartedIce,mottledIce,seenSide);
        shelf=mix(shelf,vec3(.686,.753,.756),.36*lighterEquator*seenSide);
        // Some crests retain slightly darker substrate; others are bright.
        // Tilted shadow is still computed from height, never painted black.
        float exposedCrest=cellular.z*resolution*smoothstep(.38,.76,slabs);
        float ridgeGrade=clamp(.60-.23*exposedCrest+.12*cellular.y
          +.25*tonalDetail*localFrequency+.53*(slabs-.5),0.,1.);
        vec3 hardIce=mix(vec3(.44,.486,.493),vec3(.78,.794,.751),ridgeGrade);
        vec3 crust=mix(shelf,hardIce,province*.77);
        // Exposed gray-warm substrate shows through only at patchy frost
        // margins; the surrounding mantle stays predominantly whitish.
        crust=mix(crust,vec3(.485,.435,.397),lagSediment*.63);
        // Restrained variation inside the nitrogen-rich frosts; the regional
        // material changes are visible without Voyager's artificial colors.
        float pale=smoothstep(.28,.72,.46*mantle+.32*slabs+.11*young
          +.11*mix(.5,fineIce,frostGrainFade));
        vec3 polar=mix(vec3(.693,.563,.525),vec3(.929,.879,.810),.30+.68*pale);
        vec3 albedo=mix(crust,polar,.94*seenSide*frostCoverage);
        // The unmapped side preserves the original quiet frost and brightness.
        float quietPale=smoothstep(.24,.76,.45*mantle+.27*slabs+.11*young+.17*fineIce);
        vec3 quietFrost=mix(vec3(.736,.593,.568),vec3(.881,.826,.781),.25+.72*quietPale);
        albedo=mix(albedo,quietFrost,.21*(1.-seenSide)*quietCap);
        albedo*=.952+.086*young*seenSide+.045*(1.-seenSide)*coldFrost;
        albedo*=1.+.085*(fineIce-.5)*frostGrainFade;
        float stains=0.;
        if(capDetail>.045 && fadeFoot<.021){
          ${marks}
        }
        stains*=smoothstep(0.,.24,capDetail)*(1.-smoothstep(.006,.021,fadeFoot));
        albedo=mix(albedo,vec3(.22,.196,.181),stains*(.63+.20*frostCoverage));
        float quietRim=1.-facing;
        vec3 H=(L+V)/max(length(L+V),.00001);
        float broadReflection=pow(max(0.,dot(surface,H)),12.);
        float sheen=.022*broadReflection*smoothstep(.08,.40,solar);
        vec3 light=albedo*(vec3(.009,.011,.014)+groundLight*(.964+.036*facing));
        light+=vec3(.90,.947,.955)*sheen*(.6+.4*quietRim)
          *mix(1.-.4*quietCap,.48+.33*(1.-frostCoverage),seenSide);
        gl_FragColor=vec4(light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name='triton-voyager-inspired-surface';
  mesh.userData.naturalTritonTerrain=true;
  return mesh;
}

