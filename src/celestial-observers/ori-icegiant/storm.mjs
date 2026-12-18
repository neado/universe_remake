// Cloud features are functions of body-fixed latitude/longitude, not camera-facing decals.
// Coordinates / chosen colours / circulation are fictional; a Neptune analogy is not a retrieval.
export const stormShader = `
uniform vec2 shifts,jetLatitude;
uniform vec3 star,localStar;
varying vec3 localP,worldN,worldP;
float sq(float x){return x*x;}
float wrapA(float x){return atan(sin(x),cos(x));}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
// Cylindrical embedding: x/z join at ±pi. Latitude stretch resolves fine streaks without a pole seam.
float fleck(float lon,float lat,float k,float stretch){
 vec3 p=vec3(cos(lon)*k,lat*stretch,sin(lon)*k);
 return .54*noise3(p)+.29*noise3(p*2.07+7.3)+.17*noise3(p*4.2-8.1);
}
float gapPattern(float r){
 return smoothstep(.018,.045,abs(r-.58))*smoothstep(.008,.018,abs(r-.36))*smoothstep(.004,.014,abs(r-.86));
}
void main(){
 vec3 p=normalize(localP),n=normalize(worldN),v=normalize(cameraPosition-worldP);
 float lon=atan(p.z,p.x),lat=asin(clamp(p.y,-1.,1.));
 float jetN=lon-shifts.x,jetS=lon-shifts.y;
 float curl0=fleck(lon,lat,2.7,9.);
 float deepLat=lat+.091*(curl0-.45)+.035*sin(3.*lon+5.*lat);
 float vort=fleck(lon+.23*sin(deepLat*7.),deepLat,6.,34.);
 float lace=fleck(lon+vort*.31,deepLat+vort*.031,17.,136.);
 float trough=.5+.5*sin(13.*deepLat+2.7*vort+.56*sin(5.*lon+deepLat*6.));
 vec3 deep=mix(vec3(.005,.016,.051),vec3(.033,.127,.207),(.24+.76*trough)*(.54+.85*vort));
 deep+=vec3(.007,.032,.051)*smoothstep(.46,.76,lace);
 // A single broad northern vortex: off-axis centre, scalloped eye wall and a missing sector.
 float x=wrapA(jetN+2.14),y=lat-jetLatitude.x+.062*sin(x*3.)+.038*x;
 vec2 q=vec2(x/.51,y/.238);
 float r=length(q),ang=atan(q.y,q.x+.00001);
 float scallop=.062*sin(3.*ang+.35)+.046*sin(5.*ang+1.27)+.036*sin(2.*ang-1.1);
 float ring=r-scallop-.13*cos(ang-.78),twist=ang+3.6*exp(-.72*r*r);
 float wool=fleck(jetN+.08*cos(twist)*exp(-r*r),lat+.05*sin(twist)*exp(-r*r),18.,72.);
 ring+=.093*(wool-.5);
 float lid=1.-smoothstep(.43,1.19,ring);
 vec3 floorC=mix(vec3(.002,.008,.025),vec3(.012,.049,.103),smoothstep(.23,1.,ring)+.11*wool);
 deep=mix(deep,floorC,.94*lid);
 // Richardson-like folds are a visual model, not measured velocities.
 float spiral=cos(15.*ring+2.*ang-3.6*cos(ang+.4)+5.5*wool+1.35*sin(3.*ang+9.*ring));
 float ridges=pow(.5+.5*spiral,2.6);
 float shelf=exp(-sq((ring-.99)/.39));
 float opening=.13+.87*smoothstep(-.62,.54,cos(ang+.72)+.36*sin(3.*ang));
 float eyeWall=shelf*opening*(.28+.74*ridges)*(.58+.68*wool);
 float skirts=exp(-sq((ring-1.50)/.40))*smoothstep(.26,.72,spiral)*opening*.33;
 // Swept, broken companion clouds on the downstream side; nonperiodic neighbourhood.
 float tail=lat-jetLatitude.x+.104+.156*sin(1.52*x+.46)+.065*sin(3.15*x-.36);
 float tailZone=smoothstep(-.17,.48,x)*(1.-smoothstep(1.82,2.5,x));
 float corr=fleck(jetN,lat,15.,82.);
 float pennants=(exp(-sq((tail+.052*(corr-.5))/.032))+.55*exp(-sq((tail+.061+.045*(corr-.5))/.018)))*tailZone;
 pennants*=smoothstep(.24,.62,corr+.17*cos(x*8.6));
 // Southern jet: cold, oblique charcoal windows cut through a torn glacial-blue streamer.
 float sy=lat-jetLatitude.y-.067*sin(2.*jetS+.5)-.034*sin(5.*jetS-1.8);
 float grain=fleck(jetS+.20*sin(9.*lat),lat,9.,51.);
 float sw=sy+.059*(grain-.48);
 float fold=sin(4.*jetS-11.*sy+.8*cos(2.*jetS+.9));
 float split=sw-.056*fold;
 float braid=(.85*exp(-sq(split/.043))+.56*exp(-sq((sw+.052*fold+.07)/.022)))*(.15+.85*smoothstep(.26,.67,grain+.15*cos(7.*jetS)));
 float pockets=exp(-sq((sw+.028)/.081))*smoothstep(.10,.78,fold)*(.48+.52*grain);
 deep=mix(deep,vec3(.004,.017,.070),.79*pockets);
 float north=clamp(eyeWall+.52*skirts+.65*pennants,0.,1.);
 vec3 bright=mix(vec3(.19,.36,.43),vec3(.82,.79,.63),.73*smoothstep(.21,.79,wool)+.19*ridges);
 float ndl=dot(n,star),mu=max(0.,dot(n,v));
 // Split illumination at two effective cloud heights; warm sunward crests, cool shadowed skirts.
 float deepLight=.041+.95*pow(max(0.,ndl),.73),highLight=.091+1.18*pow(max(0.,ndl+.055),.72);
 float s=abs(localStar.y)>.0001?-p.y/localStar.y:-1.,rad=length((p+s*localStar).xz),u=(rad-1.32)/1.10;
 float shadow=(s>0.?1.:0.)*smoothstep(0.,.07,u)*(1.-smoothstep(.88,1.,u))*gapPattern(u)*(.22+.11*cos(70.*u));
 vec3 col=deep*deepLight*(1.-.26*north)*(1.-shadow);
 col=mix(col,vec3(.20,.55,.69)*highLight*(1.-shadow),clamp(braid*.76,0.,.92));
 col=mix(col,bright*highLight*(1.-shadow),north);
 // Thin forward-scattered broken cloud edges are permitted only near the illuminated limb.
 float rim=pow(1.-mu,2.6)*smoothstep(-.40,.46,ndl);
 col+=vec3(.012,.046,.070)*rim+vec3(.084,.15,.16)*rim*clamp(pennants+eyeWall*.6+braid,0.,1.);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Separate, concentric high-cloud shell. Wisps can occult the deep surface and
// are still visible just beyond the solid limb, where a single globe shader cannot draw.
export const cirrusShader=stormShader.slice(0,stormShader.indexOf('void main()'))+`
void main(){
 vec3 p=normalize(localP),n=normalize(worldN),v=normalize(cameraPosition-worldP);
 float lon=atan(p.z,p.x),lat=asin(clamp(p.y,-1.,1.)),a=lon-shifts.x;
 float x=wrapA(a+2.14);
 float down=smoothstep(-.10,.42,x)*(1.-smoothstep(1.94,2.46,x));
 float gap=fleck(a+.12*sin(4.*lat),lat,12.,76.);
 float top=lat-jetLatitude.x+.112+.152*sin(1.52*x+.46)+.056*sin(3.15*x-.39)+.054*(gap-.5);
 float crest=(exp(-sq(top/.016))+.44*exp(-sq((top+.056+.011*sin(x*18.))/.012)))*down;
 float s=lon-shifts.y,sy=lat-jetLatitude.y-.068*sin(2.*s+.50)-.031*sin(5.*s-1.8);
 float south=exp(-sq((sy-.068*sin(4.*s-9.*sy)-.035+.051*(gap-.5))/.014));
 float strands=(crest+.44*south)*smoothstep(.33,.70,gap+.12*sin(7.*a+.6));if(strands<.025)discard;
 float ndl=dot(n,star),rim=pow(1.-max(0.,dot(n,v)),2.2);
 float light=.08+1.02*pow(max(0.,ndl+.105),.70);
 vec3 col=mix(vec3(.24,.56,.70),vec3(.74,.77,.66),clamp(crest,0.,1.))*light;
 col+=vec3(.05,.17,.21)*rim*smoothstep(-.34,.32,ndl);
 gl_FragColor=vec4(col,min(.83,strands*(.61+.34*rim)));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
