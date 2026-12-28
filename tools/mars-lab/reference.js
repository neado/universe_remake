import * as T from 'three';
import { ejectaGLSL, impactProfileGLSL } from './ejecta.js';

// Use the image centre as the regional locator. The experiment deliberately
// enlarges the crater to be resolvable on a global sphere.
export const impact = [163.138, .512, 7];
export function direction(lon, lat) {
  return new T.Vector3().setFromSphericalCoords(1, (90-lat)*Math.PI/180, lon*Math.PI/180);
}

// Three SphereGeometry has +Z at u=.25. Both global source rasters begin
// at 0 E and proceed EAST. Never take fract before computing the color LOD.
const surface = /* glsl */ `
varying vec2 mapUV;
varying vec3 point;
varying vec3 eye;
uniform sampler2D elevation;
uniform sampler2D generated;
uniform sampler2D colorMap;
uniform vec3 epicentre;
uniform float amount;
uniform int source;
const float radius = 3390000.;
const float pi = 3.14159265359;
const float crater = .016;
${impactProfileGLSL}
float metres(vec2 st) {
    return dot(textureLod(elevation, st, 0.).rg, vec2(65280.,255.))-10000.;
}
float heightAt(vec2 st) {
    if(source==0)return metres(st);
    return dot(textureLod(generated,st,0.).rg,vec2(261120.,1020.))-12000.;
}
`;
const vertexShader = /* glsl */ `
${surface}
void main() {
    point = normalize(position);
    mapUV = uv-vec2(.25,0.);
    float delta = heightAt(mapUV)/radius;
    if (amount>0.) delta += amount*crater*impactProfile(length(point-epicentre)/crater);
    vec3 local = point*(1.+delta);
    eye = cameraPosition*mat3(modelMatrix)-local;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(local,1.);
}
`;
const fragmentShader = /* glsl */ `
${surface}
${ejectaGLSL}
uniform vec3 sun;
uniform int mode;
uniform bool darkRays;
vec3 heightRamp(float h) {
    vec3 cold = mix(vec3(.016,.038,.13),vec3(.038,.31,.36),smoothstep(-8200.,-2400.,h));
    vec3 warm = mix(vec3(.8,.42,.17),vec3(.51,.105,.043),smoothstep(0.,6500.,h));
    return mix(mix(cold,warm,smoothstep(-2900.,1400.,h)),vec3(1.,.95,.83),smoothstep(6000.,19600.,h));
}
void main() {
    vec3 p = normalize(point), v = normalize(eye);
    float size = max(length(dFdx(p)),length(dFdy(p)));
    float stride = clamp(size*.58, pi/(source==0 ? 2880. : 2350.),.009);
    vec3 east = normalize(vec3(p.z,0.,-p.x));
    vec3 north = cross(p,east);
    vec2 stepUV = stride / (pi*vec2(2.*max(.01,length(p.xz)),1.));
    float h = heightAt(mapUV);
    float e = heightAt(mapUV+vec2(stepUV.x,0.)), w = heightAt(mapUV-vec2(stepUV.x,0.));
    float n = heightAt(mapUV+vec2(0.,stepUV.y)), s = heightAt(mapUV-vec2(0.,stepUV.y));
    vec3 gradient = ((e-w)*east+(n-s)*north)/(2.*stride*radius);
    vec4 field = vec4(0.);
    if(amount>0.) field = impactField(p,epicentre,crater,size)*amount;
    vec3 radial = dot(epicentre,p)*p-epicentre;
    gradient += field.y*radial/max(1.e-6,length(radial));
    float rock = 0.;
    vec4 pits=vec4(0.);
    if(source!=0){
        rock=basalt(p,size);
        // Large craters already displace the mesh. Reserve fragment relief for
        // features below the baked grid, fading with the actual footprint.
        float fine=1.-smoothstep(.00032,.0019,size);
        if(fine>0.){
            pits=(pitField(p,115.,size)*.39+pitField(p,263.,size)*.38)
                 *fine*(.14+.86*(1.-smoothstep(-.38,.26,p.y)))*smoothstep(.04,.21,length(p-epicentre));
            gradient+=pits.xyz*.27;
        }
    }
    float rangeR=length(p-epicentre)/crater;
    // The regional demonstration is sub-grid at global scale. Feather it out
    // with projected pixel size to avoid a camera-facing pale patch on the limb.
    float local=(1.-smoothstep(12.,18.,rangeR))*(1.-smoothstep(.00063,.0021,size));
    if(source==2 && local>0.){
        vec3 ex=normalize(cross(vec3(0.,1.,0.),epicentre));
        vec2 xy=vec2(dot(p,ex),dot(p,cross(epicentre,ex)))/crater;
        float rStep=max(.013,size/crater*.6);
        vec2 dxR=vec2(rStep,0.);
        vec2 dyR=dxR.yx;
        vec2 slope=vec2(pressureRidges(xy+dxR,size/crater)-pressureRidges(xy-dxR,size/crater),
                        pressureRidges(xy+dyR,size/crater)-pressureRidges(xy-dyR,size/crater));
        gradient+=local*.0035*(ex*slope.x+cross(epicentre,ex)*slope.y)/rStep;
        vec3 smallPit=craterPatch(xy*1.39+12.,size/crater*1.39);
        smallPit*=smoothstep(1.3,1.97,rangeR)*smoothstep(.55,.86,grain(xy*.83+.12));
        gradient+=local*.23*(ex*smallPit.x+cross(epicentre,ex)*smallPit.y);
        pits.w+=smallPit.z*local;
        rock=mix(rock,rock*.59,local);
    }
    // Screen-space gradient projected back onto the surface. The input is
    // anchored to p, not to the viewport, so rotation does not slide the grain.
    vec3 dx=dFdx(p), dy=dFdy(p);
    float det=dot(dx,cross(dy,p));
    float relief=rock+field.w*2.2+field.z*.083;
    vec3 detail=(dFdx(relief)*cross(dy,p)+dFdy(relief)*cross(p,dx))*sign(det)/max(1.e-10,abs(det));
    // The calibrated mosaic already carries slope contrast. An independent
    // diffuse synthesis needs a little more relief under the same light.
    float boost=source==2?mix(2.24+.77*smoothstep(.07,.28,length(gradient)),2.05,local)
                         :(source==1?1.52:2.05);
    vec3 normal = normalize(p - gradient*boost - detail*.00049*smoothstep(.12,.52,dot(p,v)));
    float mu = clamp(dot(p,v),.0,1.);
    float incidence = dot(p,sun);
    float lit = max(0.,dot(normal,sun));
    float vis = smoothstep(-.045,.045,incidence);
    // Trace a short horizon along the projected sun direction, with curvature.
    float shadow = 1.;
    if (incidence>-.04 && incidence<.36 && mode==0) {
        vec2 azimuth = vec2(dot(east,sun),dot(north,sun));
        float dist = stride;
        for(int i=0;i<9;i++) {
            float rise = heightAt(mapUV+azimuth*stepUV*(dist/stride))-h;
            float above = rise/(radius*dist)-.5*dist-incidence;
            shadow = min(shadow,1.-smoothstep(.0,.036,above)*.88);
            dist *= 1.52;
        }
    }
    vec3 rgb;
    if (source==2) {
        // Longitude becomes arbitrarily compressed at a pole. Estimate the
        // footprint on the sphere so the ice cap is not blurred into one mip.
        float dust=textureLod(generated,mapUV,clamp(log2(size*474.),0.,9.)).b;
        float cliffs=smoothstep(.065,.42,length(gradient));
        dust+=clamp((4.*h-n-e-w-s)/(stride*radius),-.46,.43)*.155;
        dust-=.066*cliffs;
        dust=max(.02,dust);
        vec3 tint=mix(vec3(.66,.46,.41),vec3(1.16,.475,.233),smoothstep(.13,.55,dust));
        tint=mix(tint,vec3(1.04,.98,.94),smoothstep(.62,.78,dust)*smoothstep(.935,.976,abs(p.y)));
        rgb=(.022+pow(dust,1.61))*tint;
        rgb=mix(rgb,vec3(.432,.262,.166),local*.91);
    } else {
        vec3 mosaic = texture2D(colorMap,mapUV).rgb;
        // Viking MDIM is an enhanced mosaic. Neutralise magenta shadows,
        // retain dark basalt and bring the frost back towards neutral.
        float dust = dot(mosaic,vec3(.70,.25,.05));
        vec3 tint = mix(vec3(.66,.46,.41),vec3(1.19,.472,.224),smoothstep(.13,.55,dust));
        tint = mix(tint,vec3(1.04,.98,.94),smoothstep(.42,.78,min(mosaic.g,mosaic.b)));
        rgb = (.022+pow(dust,1.61))*tint;
        if(mode==1) rgb = pow(mosaic,vec3(2.2));
    }
    float occlusion = clamp((4.*h-n-e-w-s)/(stride*radius),-.34,.27);
    float grit = (grain(p.xy*1970.+p.z*1827.)-.5)*(1.-smoothstep(.00021,.00098,size));
    if(darkRays && amount>0.){
        rgb=mix(rgb,vec3(.20,.215,.206),clamp(.38*amount*(1.-smoothstep(.55,1.,rangeR)),0.,1.));
        field.x -= field.z*(.76+.24*grit);
    }
    if(source==2) rgb=mix(rgb,rgb*vec3(.79,.93,1.12),local);
    rgb *= max(.10,1.+field.x*1.58+field.z*grit*.55+.13*rock+pits.w*.8);
    if(mode==2) rgb=heightRamp(h+field.w*radius*crater);
    if(mode!=1) {
        float reflectance = .63*lit + .58*lit/(lit+mu+.13);
        float haze = pow(1.-mu,3.8)*max(.0,.19+incidence);
        rgb *= (.012 + vis*shadow*reflectance*1.13)*(1.+occlusion*.55);
        rgb += vec3(.42,.21,.113)*haze;
        rgb += vec3(.05,.068,.10)*pow(1.-mu,8.)*vis;
    }
    gl_FragColor=vec4(rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
`;

export function makeSurface(color, dem, procedural) {
  const uniforms = {
    colorMap:{value:color}, elevation:{value:dem}, generated:{value:procedural},
    epicentre:{value:direction(...impact)}, sun:{value:new T.Vector3()},
    mode:{value:0}, amount:{value:0}, source:{value:0}, darkRays:{value:false},
  };
  const material = new T.ShaderMaterial({uniforms,vertexShader,fragmentShader});
  return new T.Mesh(new T.SphereGeometry(1,768,384),material);
}
