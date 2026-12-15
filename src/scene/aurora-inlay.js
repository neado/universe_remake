import * as THREE from 'three';

// Low-relief cutouts on the breastplate, open at both ends.
export function createSuitBadge(finishes) {
  const badge=new THREE.Group();
  badge.name='Twin arc badge';
  for(const side of [-1,1]){
    const shape=new THREE.Shape();
    shape.moveTo(0,-.022);
    shape.bezierCurveTo(.032,-.017,.032,.017,0,.022);
    shape.bezierCurveTo(.023,.013,.023,-.013,0,-.022);
    const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{
      depth:.0018,bevelEnabled:false,curveSegments:18,
    }), finishes.gold);
    mesh.rotation.z=side>0?0:Math.PI;
    mesh.position.set(.0015*side,.001*side,.004);
    badge.add(mesh);
  }
  return badge;
}
