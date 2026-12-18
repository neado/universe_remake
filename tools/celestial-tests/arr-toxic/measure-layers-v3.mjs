// Inspect actual mesh vertex radii and the actual baked upper-deck texture used
// by the production material. These are model measurements, not sky observations.
import * as T from 'three';
import {id,systemId,route,eyeAxis} from '../../../src/celestial-observers/arr-toxic/cloud.mjs';
import {createNativeEffect} from '../../../src/celestial-observers/arr-toxic/native.mjs';
const body=new T.Group(), planetBody=new T.Mesh(new T.SphereGeometry(16),new T.MeshBasicMaterial());body.add(planetBody);
const axis=new T.Vector3(...eyeAxis).normalize(),east=axis.clone().cross(new T.Vector3(0,1,0)).normalize(),north=east.clone().cross(axis);
body.userData={planetBody,sunDir:axis};const eff=createNativeEffect({body,id,systemId,route,radius:16});
const upper=body.getObjectByName('高层流丝'),lower=body.getObjectByName('云顶剪切边界'),p=upper.geometry.attributes.position,tmp=new T.Vector3(),height=[];
for(let i=0;i<p.count;i++)height.push(tmp.fromBufferAttribute(p,i).length()/16);
const tex=upper.material.uniforms.field.value.image,annuli=[];
for(const rad of [.23,.28,.35]){
 let empty=0,full=0,rmin=1,rmax=0;
 for(let i=0;i<360;i++){
  const th=i*Math.PI/180,x=rad*Math.cos(th)/1.02,y=rad*Math.sin(th)/1.54;
  const v=axis.clone().multiplyScalar(Math.sqrt(1-x*x-y*y)).addScaledVector(east,x).addScaledVector(north,y);
  let lon=Math.atan2(v.z,-v.x);if(lon<0)lon+=2*Math.PI;
  const u=Math.floor(lon/(2*Math.PI)*tex.width),j=Math.floor((Math.asin(v.y)/Math.PI+.5)*tex.height),k=4*(j*tex.width+u),mask=tex.data[k+2]/255;
  if(mask<.035){empty++;const dens=tex.data[k+1]/255;rmin=Math.min(rmin,dens);rmax=Math.max(rmax,dens);}
  if(mask>.65)full++;
 }
 annuli.push({localEllipticalRadius:rad,sectors:360,clearSectorsBelow0035:empty,thickSectorsAbove065:full,exposedLowDeckTracerRange:[rmin,rmax]});
}
console.log(JSON.stringify({method:'Read displaced vertices and nearest actual mip-0 field texels of production meshes; angular sectors at modeled ellipse in the eye tangent frame (not equal-area pixels); upper opacity additionally varies with grain, illumination and filtering. Not an astronomical measurement.',lowerRadiusR:lower.geometry.parameters.radius/16,minimumUpperMeshRadiusR:Math.min(...height),maximumUpperMeshRadiusR:Math.max(...height),heightSpanR:Math.max(...height)-Math.min(...height),fieldDimensions:[tex.width,tex.height],annuli},null,2));eff.dispose();
