import * as THREE from 'three';
import { opening, section } from './h02-state.js';

// Shared by the article's visual study and the native room. The ruled cross
// section comes from the approved single cantilever; no remote panorama.
export function addRainShell(parent, material) {
  const shell = new THREE.Group(), end = opening.halfLength;
  const n = 24, m = 12;
  shell.name = 'H02 / one tapered rain rib';
  parent.add(shell);
  function surface(point) {
    const a = [], faces = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      a.push(...point(i/n,j/m));
      const k = i*(m+1)+j;
      if (i < n && j < m) faces.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(a,3));
    g.setIndex(faces);g.computeVertexNormals();
    shell.add(new THREE.Mesh(g, material));
  }
  for(const top of [false,true]) surface((s,u)=>{
    const p=section(s);return [p.x,top?p.top:p.underside,(u*2-1)*end];
  });
  for(const z of [-end,end]) surface((s,u)=>{
    const p=section(s);return [p.x,p.underside+(p.top-p.underside)*u,z];
  });
  for(const s of [0,1]) surface((u,v)=>{
    const p=section(s);return[p.x,p.underside+(p.top-p.underside)*u,(v*2-1)*end];
  });
  return shell;
}
