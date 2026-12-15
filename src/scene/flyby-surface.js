import { noise } from './wild-sky.js';

// Each program only compiles the selected material family. The 3D noise
// coordinates rotate with the globe, while the world-space lighting stays put.
export const flybyFragment = noise + /* glsl */ `
  varying vec3 local,world,normalW;
  uniform vec3 low,high,skyTint;
  uniform float seed;
  uniform int trait;
  float band(vec3 p,float scale,float rate){
    return fb(vec3(p.x*scale*.14+seconds*rate,p.y*scale,p.z*scale*.14));
  }
  void main(){
    vec3 n=normalize(normalW),v=normalize(cameraPosition-world);
    float face=sat(dot(n,v)), rim=1.-face;
    float nl=dot(n,sun);
    float sunlit=smoothstep(-.08,.06,nl)*sqrt(sat(.09+.91*nl));
    float shine=pow(sat(dot(reflect(-v,n),sun)),18.);
    vec3 p=normalize(local);
    p.xy=rot(.148)*p.xy;
    vec3 original=p;
    p.xz=rot(.004*seconds)*p.xz;
    vec3 col=vec3(0.);
    float haze=.44;
    #if defined(STORM)
      vec2 q=(p.xy-vec2(-.2,.018))*vec2(1.,1.63);
      float d=length(q);
      float swirl=exp(-d*8.6)*12.+.46*sin(seconds*.23);
      float oval=(1.-smoothstep(.21,.41,d))*step(0.,p.z);
      if(trait==1 || trait==2 || trait==3) {
        p.xy+=(rot(swirl*oval)*q-q)/vec2(1.,1.63);
      }
      float fold=fb(6.1*p+seed);
      float cloud=fb(p*38.+fold*5.5);
      float y=p.y+.093*(fold-.5)+.027*(cloud-.5);
      vec3 flow=vec3(p.x,y,p.z);
      float fine=band(flow,213.,.017);
      float density=band(flow,52.,-.039);
      float stripe=.57+.15*sin(y*19.+seed)+.22*sin(y*44.+.9*sin(y*9.))
        +.8*(density-.5)+.42*(fine-.5)+.3*(cloud-.5);
      if(trait==4 || trait==5)stripe=.5+(stripe-.5)*.55;
      float eye=(1.-smoothstep(.132,.199,d+cloud*.054-.028))*step(0.,p.z);
      vec3 weather=mix(low,high,smoothstep(.06,1.,stripe))*(.74+.56*fine);
      if(trait==1 || trait==2){
        vec3 spiral=trait==1 ? vec3(1.14,.41,.18) : vec3(.056,.105,.32);
        weather=mix(weather,spiral*(.35+.67*density+.42*fine),eye);
        weather+=high*.35*exp(-abs(d-.2)*33.)*oval*cloud;
      }
      if(trait==3)weather=mix(weather,high,.15+cloud*.34);
      col=weather*(.046+.98*sunlit);
      if(trait<=3){
        float cell=fb(original*9.+vec3(2.,-3.,4.));
        float stroke=exp(-abs(original.x+.24*(cloud-.48)-.34)*288.)*exp(-sq((original.y-.27)*6.));
        float pulse=.53+.47*sin(seconds*3.1);
        col+=vec3(.58,.77,1.)*flash*(.42+pulse)*(stroke*2.2+pow(sat(cell*1.34),14.)*.7);
      }else{
        float strip=trait==4 ? original.y : (original.x+.11*original.y);
        col*=1.-.48*smoothstep(.076,.092,strip)*(1.-smoothstep(.17,.19,strip));
      }
    #elif defined(OCEAN)
      float continent=fb(p*3.9+seed);
      float inland=fb(p*15.+2.4*continent);
      float terrain=.69*continent+.31*inland+.065*(fb(p*90.)-.5);
      float shore=smoothstep(.487,.502,terrain);
      vec3 ocean=low*(.47+.76*inland)+high*exp(-abs(terrain-.496)*56.)*.39;
      vec3 land=mix(high*vec3(.3,.48,.3),vec3(.78,.62,.38),sat((terrain-.5)*4.+.35*inland));
      vec3 ground=mix(ocean,land,shore);
      float ice=smoothstep(.76,.94,abs(p.y)+.15*inland);
      if(trait==9 || trait==11){ground=ocean;ice*=.4;}
      ground=mix(ground,vec3(.8,.95,1.),ice);
      vec3 vapour=p;vapour.xz=rot(-seconds*.009)*vapour.xz;
      float weather=fb(vapour*6.);
      float cloud=fb(vapour*24.+weather*3.6);
      float highCloud=fb(vapour*91.+cloud*5.);
      float cover=smoothstep(.41,.74,weather*.49+cloud*.48+.18*(highCloud-.5));
      if(trait==8)cover=.61+cover*.36;
      vec3 clouds=trait==8?vec3(1.,.59,.18):vec3(.94,.99,1.08);
      col=mix(ground,clouds*(.62+.74*highCloud),cover)*(.048+sunlit);
      col+=high*shine*(1.-cover)*(.27+.5*(1.-shore));
      if(trait==6)col+=vec3(1.2,.56,.12)*pow(sat(fb(p*196.)*1.35),11.)*shore*(1.-sunlit)*(1.-ice)*.7;
      if(trait==9)col+=high*flash*.6*exp(-sq((sin(p.y*39.+weather*4.-seconds*.67)) * 6.));
      if(trait==7)col+=vec3(1.,.24,.05)*exp(-abs(nl)*14.)*(.31+flash);
      haze=.69;
    #else
      float plate=fb(p*5.2+seed);
      float ridge=fb(p*18.+plate*3.8);
      float grain=fb(p*93.+ridge*2.);
      float basins=fb(p*36.+grain*.34);
      float relief=.42*plate+.34*ridge+.16*grain+.11*basins;
      float fault=ridge+.089*(grain-.5)+.08*(basins-.51);
      float lines=exp(-abs(fault-.504)*112.);
      float cracks=exp(-abs(plate+.17*(ridge-.5)-.46)*85.);
      vec3 rock=mix(low,high,smoothstep(.27,.73,relief));
      float contrast=sat(.55+(grain-.5)*.77+(basins-.5)*.56);
      col=rock*(.49+.86*contrast)*(.047+sunlit);
      haze=.13;
      #if defined(ICE)
        col*=1.-.55*lines-.17*cracks;
        col+=high*(.15*cracks+.76*shine)*grain;
        col+=vec3(.16,.69,1.)*lines*flash*grain;
      #elif defined(LAVA)
        float lava=pow(sat((relief-.46)*5.8),2.);
        float fissures=(lines*.88+cracks*1.64)*smoothstep(.28,.64,basins);
        col=mix(col*.48,high*vec3(1.,.49,.13),lava);
        col+=high*(fissures+lava*.42)*(.76+.42*flash+.19*sin(seconds*.91+plate*21.));
        col+=vec3(1.,.72,.29)*pow(sat(fissures),3.);
        haze=.45;
      #else
        float pit=length(p.xy-vec2(-.22,.1));
        float depression=1.-smoothstep(.12,.142,pit+grain*.031);
      if(p.z>0. && trait!=12)col*=1.-.34*depression+.55*exp(-abs(pit-.126)*113.);
      if(trait==12){
        float y=p.y+.042*sin(p.x*6.)+.145+.079*(grain-.5)+.11*(ridge-.5);
        float pass=exp(-sq((p.x-.058)*2.42))*max(0.,p.z);
        float wall=exp(-abs(y)*52.)+.54*exp(-abs(y+.064)*70.);
        float peak=length(p.xy-vec2(-.38,.23))+.035*(grain-.5);
        col*=1.-pass*wall*.89+.46*pass*exp(-abs(y-.038)*71.);
        col+=high*sunlit*max(0.,p.z)*.56*exp(-abs(peak-.056)*28.);
        float storm=fb(6.*original+vec3(seconds*.12,0.,2.));
        col=mix(col,vec3(.93,.48,.23)*sunlit,.79*flash*smoothstep(.27,.69,storm));
        col=mix(col,vec3(.87,.89,.96)*sunlit,smoothstep(.81,.94,abs(p.y)+.17*grain)*.88);
      }
        col+=high*.14*flash*contrast;
      #endif
    #endif
    col+=skyTint*(.36+.84*sunlit)*haze*(pow(rim,3.)*.62+pow(rim,10.)*.83);
    gl_FragColor=vec4(max(vec3(0.),col),1.);
  }
`;
