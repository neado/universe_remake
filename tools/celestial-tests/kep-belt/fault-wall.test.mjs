import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fractureMesh} from '../../../src/celestial-observers/kep-belt/fracture.mjs';
import {sampleTrack} from '../../../src/celestial-observers/kep-belt/model.mjs';
test('hero has no high-valence pinwheel; strata color and normals are continuous across adjacent triangles',tc=>{
 const mesh=fractureMesh(0),p=mesh.attributes.position,c=mesh.attributes.color,n=mesh.attributes.normal;
 const junctions=new Map(),key=(a,i)=>[a.getX(i),a.getY(i),a.getZ(i)].map(v=>v.toFixed(5)).join(',');
 for(let i=0;i<p.count;i++){
   const k=key(p,i),s=junctions.get(k)??{v:0,n:new Set(),c:new Set(),micro:0};s.v++;
   s.n.add(key(n,i));s.c.add(key(c,i));junctions.set(k,s);
 }
 const list=[...junctions.values()],max=Math.max(...list.map(j=>j.v)),smooth=list.filter(j=>j.n.size===1&&j.c.size===1).length/list.length;
 assert(max<=10,'no common centre with converging fan triangles');
 assert(smooth>.83,'most surface intersections share the same analytical color and weighted normal');
 let withGradient=0;for(let i=0;i<c.count;i+=3){if(key(c,i)!==key(c,i+1)||key(c,i)!==key(c,i+2))withGradient++;}
 assert(withGradient>c.count/3*.95,'not one random constant albedo per triangle');
 // Cross-section depth and back remain physical. Selecting a different grain never flattens the mother rock.
 mesh.computeBoundingBox();assert(mesh.boundingBox.max.z-mesh.boundingBox.min.z>1.5);mesh.dispose();
 tc.diagnostic('max junction valence '+max+'; smooth material/normal junctions '+(100*smooth).toFixed(1)+'%');
});
test('rail traverses the side of the landmark mid-tour and eases out without camera-locked rock',tc=>{
 const centre=new T.Vector3(-22,6,0),view=t=>new T.Vector3(...sampleTrack(t).eye).sub(centre).normalize();
 const deg=(a,b)=>T.MathUtils.radToDeg(view(a).angleTo(view(b)));
 const outward=deg(0,.55),egress=deg(.55,1);
 assert(outward>40&&egress>12,'useful off-axis incidence, not magnification');
 assert.equal(sampleTrack(0).fov,sampleTrack(.55).fov);
 const dist=t=>new T.Vector3(...sampleTrack(t).eye).distanceTo(centre);
 assert(dist(.55)>dist(0)*.80&&dist(.55)<dist(0)*1.15);
 tc.diagnostic('arrival to .55 incidence Δ '+outward.toFixed(2)+'°; egress Δ '+egress.toFixed(2)+'°');
});
