import { DataTexture, LinearFilter, MathUtils } from 'three';

// Use the already built, welded landing mesh. Sampling its world coordinates
// also recovers the 4 m lattice where the finer rings replace coarse faces.
const side=191;
export function landingRelief(geometry) {
  const {position,color,normal}=geometry?.attributes ?? {};
  if (!position || !color) return null;
  const data=new Uint8Array(side*side*4);
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i), z=position.getZ(i);
    if (x%4 || z%4 || Math.abs(x)>380 || Math.abs(z)>380) continue;
    // Unused slots from the welded rings have colour too. Only the
    // actual centre vertex has a surface normal.
    if (!x && !z && normal && !normal.getY(i)) continue;
    const off=((x+380)/4+(380-z)/4*side)*4;
    data[off]=Math.round(255*Math.sqrt(MathUtils.clamp(color.getX(i),0,1)));
    data[off+1]=Math.round(255*Math.sqrt(MathUtils.clamp(color.getY(i),0,1)));
    data[off+2]=Math.round(255*Math.sqrt(MathUtils.clamp(color.getZ(i),0,1)));
    data[off+3]=MathUtils.clamp(Math.round(position.getY(i)*4+128),0,255);
  }
  const texture=new DataTexture(data,side,side);
  texture.minFilter=texture.magFilter=LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export const landingReliefGLSL=/* glsl */ `
uniform sampler2D padRelief;
uniform bool hasPadRelief;
vec3 landingSoil(vec3 ground,vec2 eastNorth,float footprint,vec3 light) {
  vec2 p=eastNorth-vec2(0.,7.);
  float edge=max(abs(p.x),abs(p.y));
  if(!hasPadRelief || edge>=376. || footprint>15.) return ground;
  vec2 uv=p/764.+.5;
  vec4 tile=textureLod(padRelief,uv,0.);
  vec2 dx=vec2(1./191.,0.);
  vec2 grade=vec2(textureLod(padRelief,uv+dx,0.).a-textureLod(padRelief,uv-dx,0.).a,
                  textureLod(padRelief,uv+dx.yx,0.).a-textureLod(padRelief,uv-dx.yx,0.).a);
  vec3 face=normalize(vec3(-grade.x,8./63.75,grade.y));
  float day=smoothstep(-.11,.10,light.y);
  vec3 soil=tile.rgb*(.086+.46*day+.58*sqrt(max(0.,dot(face,light))));
  float weight=(1.-smoothstep(255.,376.,edge))*(1.-smoothstep(4.,15.,footprint));
  return mix(ground,soil,weight*.87);
}
`;
