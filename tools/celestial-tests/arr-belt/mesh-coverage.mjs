// Geometric attribution *in addition to* original native framebuffer measurements.
// Cast through 6px-grid sample centres within a declared native-viewport rectangle,
// reconstructing draw geometry at the camera and body orientations actually recorded.
// This does not render or generate any acceptance frame.
import fs from 'node:fs';import assert from 'node:assert/strict';import * as T from 'three';
import {shell} from '../../../src/celestial-observers/arr-belt/native.mjs';
import {fitClosePass,CLOSE_INDEX} from '../../../src/celestial-observers/arr-belt/close-pass.mjs';
const [newFile,oldFile]=process.argv.slice(2),a=JSON.parse(fs.readFileSync(newFile)),b=JSON.parse(fs.readFileSync(oldFile));
const k=CLOSE_INDEX,fract=x=>Math.abs(x)%1,s1=fract(Math.sin(k*12.9898+4.1414)*43758.5453),s2=fract(Math.sin(k*78.233+1.7182)*24634.6345),s3=fract(Math.sin(k*39.425+9.2131)*19532.3123),ang=k/460*Math.PI*2+(s1-.5)*.25,r=1520+s2*360,size=2.1+s1**2.2*8.2;
const g=new T.DodecahedronGeometry(1,1),p=g.attributes.position,stockShape=new T.Object3D();
for(let j=0;j<p.count;j++){let x=p.getX(j),y=p.getY(j),z=p.getZ(j),n=.78+.36*Math.sin(x*5.2+y*3.7)*Math.cos(z*4.3);p.setXYZ(j,x*n,y*n*.86,z*n);}g.computeVertexNormals();
stockShape.position.set(Math.cos(ang)*r,(s3-.5)*57.6,Math.sin(ang)*r);stockShape.rotation.set(s1*6.28,s2*6.28,s3*6.28);stockShape.scale.set(size*(.8+s2*.5),size*(.7+s3*.4),size);stockShape.updateMatrix();
const mat=new T.MeshBasicMaterial(),inst=new T.InstancedMesh(g,mat,460);inst.setMatrixAt(k,stockShape.matrix);
const oldRock=new T.Mesh(g,mat);inst.getMatrixAt(k,oldRock.matrix);oldRock.matrix.decompose(oldRock.position,oldRock.quaternion,oldRock.scale);
const correction=fitClosePass(inst);assert(correction);
const hero=new T.Group();hero.position.set(1620,69,101);hero.scale.setScalar(32);hero.rotation.set(-.10,.45,-.19,'YXZ');const [back,lid]=shell(17);hero.add(new T.Mesh(back,mat),new T.Mesh(lid,mat));hero.updateMatrixWorld();
const scene=new T.Group();scene.position.set(0,14,-260);scene.add(oldRock,inst);
const rc=new T.Raycaster();const roi=[505,313,756,477],grid=6;
function coverage(row,cam,rotation,rock){
 scene.rotation.set(.07,rotation,.05);scene.updateMatrixWorld(true);
 const camera=new T.PerspectiveCamera(cam[7],1280/800,.1,1e6);camera.position.fromArray(cam);camera.quaternion.fromArray(cam,3);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 const c=rock.getWorldPosition(new T.Vector3()).project(camera);const fragmentCentrePx=[+(640*(c.x+1)).toFixed(2),+(400*(1-c.y)).toFixed(2)];
 let n=0,visibleHero=0,blocked=0;
 for(let y=roi[1]+grid/2;y<roi[3];y+=grid)for(let x=roi[0]+grid/2;x<roi[2];x+=grid){n++;
  rc.setFromCamera({x:2*x/1280-1,y:1-2*y/800},camera);let h=rc.intersectObjects(hero.children,false)[0];if(!h)continue;visibleHero++;
  let d=rc.intersectObject(rock,false)[0];if(d&&d.distance<h.distance)blocked++;
 }return {fragmentCentrePx,centreWithinViewport:c.z>=-1&&c.z<=1&&Math.abs(c.x)<=1&&Math.abs(c.y)<=1,sampleRays:n,raysOnHero:visibleHero,blockedByFragment12:blocked,fraction:blocked/Math.max(1,visibleHero)};
}
const rows=a.frames.map((row,i)=>{let cam=row.before.camera;assert.deepEqual(b.frames[i].before.camera,cam);return {phase:row.phase,old:coverage(row,cam,b.inspection.rotationY,oldRock),new:coverage(row,cam,a.inspection.rotationY,correction.chip),old_at_v3_rotation:coverage(row,cam,a.inspection.rotationY,oldRock)}});
assert(rows.filter(x=>[35,37].includes(x.phase)).some(x=>x.old.fraction>.20));assert(rows.every(x=>x.new.blockedByFragment12===0));
console.log(JSON.stringify({roi,grid_step_px:grid,geometry:'v2 original #12 and v3 replacement, depth ordered in front of unchanged sample #17 outward shell',rows},null,2));
