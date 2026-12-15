import { sky } from './light-chase-sky.js';

// A world-locked celestial sphere. Fade between two charts around their seams.
export const wildSky = sky + /* glsl */ `
  uniform mat3 axes;
  uniform vec2 frame;
  uniform vec3 sun;
  uniform float flash;
  void main(){
    vec2 xy=screen-.5;
    xy.x*=aspect;
    vec3 dir=normalize(axes*vec3(xy-vec2(0.,frame.y),-frame.x));
    float az=atan(dir.x,-dir.z);
    vec2 chart=vec2(az,asin(dir.y));
    float side=smoothstep(.4,.96,abs(dir.y)) + smoothstep(2.28,2.94,abs(az));
    vec2 offset=vec2(4.33,1.771)*float(site);
    vec3 col=vec3(0.);
    if(side<1.) col=heavens(chart*.81+offset)*(1.-side);
    if(side>0.) col+=heavens(vec2(dir.x,dir.y+dir.z*.7)*.88+offset)*min(side,1.);
    vec3 filterColor=site==0?vec3(.48,.87,1.18):site==1?vec3(1.08,.86,1.15):site==2?vec3(.88,1.,1.17):site==3?vec3(1.2,.94,.82):vec3(.74,.92,1.22);
    col*=filterColor*(site==0?.8:site==4?.96:1.1);
    if(site!=1){
      float r=length(dir-sun);
      vec3 tint=site==0?vec3(.41,.78,1.2):site==4?vec3(.76,.88,1.18):vec3(1.2,.77,.44);
      float size=site==2?.032:site==4?.010:.012;
      float glare=exp(-r*3.8)*.25+.0013/(r*r+.0004);
      glare+=.45*exp(-abs(dir.y-sun.y)*490.-r*5.);
      col+=tint*glare*(site==4?.72:1.)+vec3(1.2)*(1.-smoothstep(size*.87,size*1.1,r));
    }
    if(site==4 && flash>.01){
      vec3 gateAxis=normalize(vec3(0.,0.01,-1.));
      float gAng=acos(clamp(dot(dir,gateAxis),-1.,1.));
      float ringA=exp(-sq((gAng-.36)/.016))*.55;
      float ringB=exp(-sq((gAng-.58)/.022))*.38;
      float sweep=.65+.35*sin(atan(dir.y,dir.x)*12.-seconds*1.4);
      col+=mix(vec3(.46,.82,1.18),vec3(1.08,.86,.52),ringA)*flash*(ringA+ringB)*sweep*.72;
    }
    if(site==3 && flash>.01){
      vec2 s=turn(-.52)*chart;
      for(int j=0;j<3;j++){
        float layer=float(j);
        vec2 grid=vec2(s.x+seconds*(1.62+layer*.64),s.y)*vec2(1.7,17.)+layer*11.67;
        vec2 p=fract(grid);
        float seed=hash(floor(grid));
        float dash=exp(-abs(p.y-.15-.7*fract(seed*76.))*132.)*smoothstep(.06,.12,p.x)*exp(-6.*abs(p.x-.13));
        col+=vec3(.8,.91,1.)*flash*dash*step(.59,seed)*3.;
      }
    }
    col=1.16*(1.-exp(-col));
    col*=1.-.55*dot(screen-.5,screen-.5);
    gl_FragColor=vec4(warp>0.?jump(col,xy):col,1.);
  }
`;

// Tiled random 3D lattice with interpolation in all three directions. Using
// local coordinates keeps cloud patterns attached to spheres at any angle.
export const noise = /* glsl */ `
  uniform sampler2D field;
  uniform float seconds, flash;
  uniform vec3 sun;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  mat2 rot(float t){return mat2(cos(t),sin(t),-sin(t),cos(t));}
  float n3(vec3 x){
    vec3 i=floor(x), f=fract(x);
    f=f*f*(3.-2.*f);
    vec2 cell=(i.xy+f.xy+.5+vec2(37.,17.)*i.z)/256.;
    return mix(texture2D(field,cell).r,texture2D(field,cell+vec2(37.,17.)/256.).r,f.z);
  }
  float fb(vec3 p){
    float sum=0.,weight=.51;
    for(int i=0;i<5;i++){
      sum+=n3(p)*weight;
      p=vec3(p.yz,p.x)*2.08+vec3(2.11,7.8,9.3);
      weight*=.505;
    }
    return sum;
  }
`;

export const bodyVertex = /* glsl */ `
  varying vec3 local,world,normalW;
  void main(){
    local=position;
    mat4 transform=modelMatrix;
    #ifdef USE_INSTANCING
      transform*=instanceMatrix;
    #endif
    normalW=normalize(mat3(transform)*normal);
    vec4 p=transform*vec4(position,1.);
    world=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`;
export const bodyFragment = noise + /* glsl */ `
  varying vec3 local,world,normalW;
  uniform int kind;
  uniform vec3 tint;
  void main(){
    vec3 n=normalize(normalW), view=normalize(cameraPosition-world);
    float facing=sat(dot(n,view));
    float light=dot(n,sun);
    vec3 p=normalize(local);
    vec3 col=vec3(0.);
    if(kind==0){
      // A fractured, reflective ice surface beneath the curtains.
      float vein=fb(p*52.);
      float ridges=fb(p*198.+vein*3.);
      float frost=fb(p*920.+ridges*4.);
      float ice=pow(sat(vein*.67+ridges*.64+frost*.43-.31),2.);
      float line=exp(-abs(ridges-.48)*72.)*frost;
      float reflected=pow(sat(dot(reflect(-view,n),sun)),10.);
      col=mix(vec3(.008,.018,.065),vec3(.27,.50,.84),ice)*(.37+sat(light+.2)*.54);
      col+=vec3(.045,.49,.48)*(line*.28+ice*.28)*(.72+flash);
      col+=vec3(.54,.91,1.)*reflected*ice*.7;
      col+=vec3(.028,.17,.38)*pow(1.-facing,4.)+vec3(.18,.64,1.)*exp(-facing*22.);
    }else if(kind==1){
      // Tilted cloud belts. Swirl their coordinates into a long-lived storm.
      p.xy=rot(.242)*p.xy;
      p.xz=rot(-.014*seconds)*p.xz;
      vec2 q=(p.xy-vec2(-.39,-.22))*vec2(1.,1.85);
      float r=length(q);
      if(p.z>0.) p.xy+=(rot(exp(-r*9.)*8.)*q-q)/vec2(1.,1.85);
      float curl=fb(p*8.5);
      float cloud=fb(p*45.+curl*4.);
      float y=p.y+(curl-.5)*.088+(cloud-.5)*.016;
      float bands=.5+.3*sin(y*35.+.7*sin(y*19.))+.12*sin(y*93.+curl)+.08*sin(y*218.);
      float textureGas=fb(vec3(p.x*13.,y*128.,p.z*12.)+cloud*2.);
      vec3 low=vec3(.39,.165,.092),high=vec3(1.14,.90,.66);
      vec3 c=mix(low,high,smoothstep(.13,.89,bands*.83+.48*textureGas-.17));
      c=mix(c,vec3(.97,.36,.16)*(.65+.55*textureGas),(1.-smoothstep(.1,.171,r)) * step(0.,p.z));
      c+=.42*(cloud-.5)+.23*(textureGas-.5);
      float shadow=1.-.56*smoothstep(-.28,-.25,p.y)*(1.-smoothstep(-.08,-.066,p.y));
      col=c*(.047+.96*sqrt(sat(light)))*shadow;
      col+=vec3(.64,.7,.89)*pow(1.-facing,5.)*(.18+.95*sat(light));
    }else if(kind==2 || kind==3){
      p.xz=rot(seconds*.028)*p.xz;
      float cells=fb(p*8.3+seconds*.013);
      float dots=fb(p*58.+cells*4.);
      float lace=fb(p*154.+dots*3.3);
      float network=exp(-abs(cells-.5)*12.);
      float value=.18+.63*cells+.44*dots+.3*lace;
      float granules=smoothstep(.31,.68,dots)*.16+.17*network;
      if(kind==2){
        vec3 dark=vec3(.66,.058,.016);
        col=mix(dark,tint,sat(1.62*value-.98))+vec3(1.,.91,.66)*granules;
        col*=.68+.40*sqrt(facing);
        col+=tint*(.14+flash*.34)+vec3(1.,.82,.48)*exp(-facing*8.5);
      }else{
        // 收敛蓝白伴星过曝，保留高温对流丝缕与球体明暗层次
        vec3 dark=vec3(.07,.28,.78);
        vec3 coreBlue=vec3(.62,.86,1.08);
        col=mix(dark,coreBlue,sat(1.42*value-.84))+vec3(.86,.95,1.08)*granules*.72;
        col*=.58+.44*sqrt(facing);
        col+=vec3(.34,.68,1.08)*(.08+flash*.28)+vec3(.66,.90,1.12)*exp(-facing*9.5)*.65;
      }
    }else if(kind==7){
      // 水镜圣殿静谧海洋星：呼应 ELYSANTHEM 星门背景，深海镜面反射 + 极薄洁白云丝 + 清澈大气边
      p.xz=rot(seconds*.007)*p.xz;
      float swell=fb(p*11.);
      float wisps=fb(vec3(p.x*5.2,p.y*14.5,p.z*5.2)+swell*1.6);
      float cloud=smoothstep(.58,.86,wisps)*.52;
      float day=smoothstep(-.12,.72,light);
      float spec=pow(sat(dot(reflect(-view,n),sun)),28.)*(1.-cloud*.8);
      vec3 sea=mix(vec3(.018,.072,.17),vec3(.13,.44,.74),sat(.35+swell*.65));
      vec3 surface=mix(sea,vec3(.88,.94,1.),cloud);
      col=surface*(.035+.94*day)+vec3(.82,.92,1.05)*spec*.62*day;
      col+=vec3(.24,.64,1.02)*pow(1.-facing,4.2)*(.16+.88*sat(light+.15));
    }else{
      // 仅对连续平滑低频 n3 做有限差分计算柔和凹凸法线，彻底杜绝高频八度差分导致的雪花噪点
      float eps=.085;
      float f0=n3(p*5.4);
      float fx=n3((p+vec3(eps,0.,0.))*5.4);
      float fy=n3((p+vec3(0.,eps,0.))*5.4);
      float fz=n3((p+vec3(0.,0.,eps))*5.4);
      vec3 grad=(vec3(fx,fy,fz)-f0)/eps;
      float detailA=n3(p*11.5+f0*1.4);
      float detailB=n3(p*26.0+detailA*1.6);
      float bumpScale=kind==4?.09:kind==5?.16:.13;
      vec3 rough=normalize(n-grad*bumpScale);
      float day=sat(dot(rough,sun));
      float softDay=smoothstep(-.12,.92,dot(rough,sun));
      float rim=pow(1.-facing,3.2);
      float spec=pow(sat(dot(reflect(-view,rough),sun)),kind==6?22.:12.);
      if(kind==4){
        // 远景卫星：温润月海盆地与细微地形起伏 + 利落晨昏线与柔和冷边光（零白噪点）
        float basin=smoothstep(.24,.78,n3(p*3.1)*0.65+f0*0.35);
        float tone=sat(.46+.44*basin+.14*(detailA-.5)+.06*(detailB-.5));
        vec3 regolith=mix(tint*.44,tint*1.02,tone);
        col=regolith*(.026+.95*pow(day,.92))+vec3(.32,.52,.82)*rim*(.09+.36*day);
      }else if(kind==5){
        // 彗核：深炭蓝原始冰岩 + 受光面冰晶升华微蓝霜辉，过渡细腻自然
        float ridge=smoothstep(.22,.82,f0*.52+detailA*.34+detailB*.14);
        vec3 carbon=mix(vec3(.09,.14,.22),vec3(.34,.48,.66),ridge);
        float frost=smoothstep(.56,.86,detailA)*softDay;
        col=carbon*(.14+.90*softDay)+vec3(.42,.82,1.08)*(frost*.30+rim*(.26+.34*softDay))+vec3(.55,.88,1.)*spec*.22;
      }else{
        // 冰环碎冰岩（kind==6）：温润半透水冰晶 + 暖琥珀受光折射 + 清冷冰蓝次表面散射
        float crystal=smoothstep(.20,.86,f0*.48+detailA*.34+detailB*.18);
        vec3 iceBase=mix(vec3(.46,.55,.68),vec3(1.04,.96,.86),crystal);
        vec3 sss=vec3(.22,.42,.68)*pow(1.-day,1.7)*(.26+.36*crystal);
        col=iceBase*(.12+.94*softDay)+sss+vec3(1.,.94,.82)*spec*.42+vec3(.62,.82,1.)*rim*(.20+.32*softDay);
      }
    }
    gl_FragColor=vec4(max(col,vec3(0.)),1.);
  }
`;

export const coronaFragment = noise + /* glsl */ `
  varying vec3 local,world,normalW;
  uniform vec3 tint;
  uniform float shell, strength;
  void main(){
    vec3 view=normalize(cameraPosition-world);
    vec3 n=normalize(normalW);
    float a=dot(n,view);
    float h=(sqrt(max(0.,1.-a*a))*shell-1.)/(shell-1.);
    float coverage=smoothstep(-.07,.015,h)*(1.-smoothstep(.56,1.,h));
    float noiseRay=fb(normalize(n-a*view)*18.+seconds*.04);
    float intensity=exp(-max(0.,h)*(6.+7.*noiseRay));
    gl_FragColor=vec4(tint,coverage*intensity*strength*(.44+1.08*noiseRay));
  }
`;

export const curtainVertex = /* glsl */ `
  uniform float seconds,flash,layer;
  varying vec2 st;
  varying float depth;
  void main(){
    st=uv;
    float x=(uv.x-.5)*286.;
    float t=seconds*.33+layer*1.4;
    float u=uv.y;
    float k=.5+.5*sin(.087*x+t);
    float z=-53.-layer*32.+sin(.057*x+.7+t*.4)*13.+sin(.139*x-t*.5)*5.;
    float base=-12.+layer*2.6+6.3*sin(x*.071+t*.47)+1.8*sin(x*.19+t);
    float y=base+u*(32.+layer*6.+9.*k+flash*11.);
    vec3 p=vec3(x-.18*y,y,z+u*4.*sin(.062*x+t));
    vec4 v=modelViewMatrix*vec4(p,1.);
    depth=-v.z;
    gl_Position=projectionMatrix*v;
  }
`;
export const curtainFragment = noise + /* glsl */ `
  varying vec2 st;
  varying float depth;
  uniform float layer;
  void main(){
    float t=seconds*(.22+.14*flash)+layer*4.;
    float x=st.x*23.+t*.14, h=st.y;
    float folds=fb(vec3(x*.81,t*.19,layer));
    float line=x*6.+folds*6.+.1*sin(h*4.+x+t);
    float ray=n3(vec3(line*2.,t,layer));
    float streak=n3(vec3(line*8.,h*1.45,t*.39));
    float threads=.23+.74*ray+.44*streak;
    float y=h-.036*folds;
    float light=exp(-abs(y-.087)*6.)+.57*exp(-sq((y-.11)*4.6));
    float edge=exp(-abs(y-.079)*38.);
    float strength=pow(sat(folds*1.43-.16),1.45)*threads;
    vec3 cold=mix(vec3(.048,1.14,.32),vec3(.019,.59,.93),sat(.22*layer+.13*folds+y*.4));
    vec3 color=mix(cold,vec3(.82,.11,.74),smoothstep(.18,.61,h));
    vec3 c=color*(light+.47*exp(-sq((y-.47)*3.3))) + edge*vec3(.49,1.,.65)*.63;
    float fade=smoothstep(0.,.092,h)*(1.-smoothstep(.57,1.,h))*smoothstep(0.,.12,min(st.x,1.-st.x))*smoothstep(0.,9.,depth);
    gl_FragColor=vec4(c,strength*fade*(.47+.24*flash));
  }
`;
