import * as T from 'three';
import { nearField } from './traveller-view.js';
import { ELYSANTHEM_PALETTE as palette } from './elysanthem-palette.js';

// The canopy is a close-focus layer. Keeping its own depth buffer prevents
// the kilometre-scale terrain camera cutting the frame into disconnected lines.
export function createEarthCockpit() {
  const view=nearField(60), root=new T.Group();
  root.name='ELYSANTHEM • garden bridge';
  root.visible=false;
  view.scene.add(root);
  const half=Math.tan(Math.PI/6), design=16/9;
  const at=(x,y,d)=>new T.Vector3(half*x*d*design,half*y*d,-d);
  const finish=(color,metalness,roughness)=>new T.MeshStandardMaterial({
    color,metalness,roughness,side:T.DoubleSide,
  });
  const pearl=finish(palette.pearlColor,.16,.24), gold=finish(palette.goldLiteColor,.36,.27);
  const spine=finish(palette.subframeColor,.26,.38), glass=finish(palette.azureGlassColor,.19,.16);
  const light=new T.MeshBasicMaterial({color:palette.guideCyanColor,side:T.DoubleSide});
  const inset=new T.MeshBasicMaterial({color:0x234963,side:T.DoubleSide});
  function mesh(geometry,material) {
    const obj=new T.Mesh(geometry,material);
    root.add(obj);
    return obj;
  }
  function strip(from,to,mat,n=84) {
    const positions=[],triangles=[];
    for (let i=0;i<=n;i++) {
      positions.push(...from(i/n).toArray(),...to(i/n).toArray());
      const j=i*2;
      if(i<n) triangles.push(j,j+2,j+1,j+1,j+2,j+3);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setIndex(triangles);
    g.computeVertexNormals();
    return mesh(g,mat);
  }
  function arch(side,f,depth) {
    return t=>{
      const a=-.38+t*1.75;
      const x=.933*Math.cos(a)+.019*Math.sin(a*3);
      const y=-.13+1.18*Math.sin(a);
      const width=.041+.081*(1-t)**3;
      return at(side*(x+Math.cos(a)*width*f),y+Math.sin(a)*width*design*f,
        depth+.58*t);
    };
  }
  for (const side of [-1,1]) {
    // Recessed cyan seam, gold reveal and broad ceramic window mullion.
    for (const [lo,hi,d1,d2,mat] of [
      [-.43,-.37,1.14,1.145,gold],[-.37,-.28,1.145,1.16,glass],
      [-.28,-.2,1.16,1.14,light],[-.2,.02,1.14,1.055,spine],
      [.02,.12,1.055,1.04,gold],[.12,.48,1.04,1,pearl],[.48,.94,1,1.05,pearl],
      [.94,1.08,1.05,1.09,gold],[1.08,1.52,1.09,1.11,spine],[1.52,1.6,1.11,1.12,light],
    ]) strip(arch(side,lo,d1),arch(side,hi,d2),mat);
  }
  const rim=(offset,d)=>t=>{
    const x=(t*2-1)*1.14;
    const y=-.621+.182*Math.abs(x)**2+.042*Math.cos(x*5.7);
    return at(x,y+offset,d-.25*x*x);
  };
  for(const [a,b,da,db,mat] of [
    [.061,.041,1.29,1.25,gold],[.041,.015,1.25,1.2,spine],[.015,0,1.2,1.185,light],
    [0,-.042,1.185,1.08,pearl],[-.042,-.07,1.08,1.03,pearl],[-.07,-.082,1.03,1.02,gold],
    [-.082,-.114,1.02,1.01,spine],[-.114,-.119,1.01,1,inset],[-.119,-1.7,1,.89,glass],
  ]) strip(rim(a,da),rim(b,db),mat);
  for(const side of [-1,1]){
    // Swept armrests shelter the dials, leaving the horizon open.
    const edge=(offset,d)=>t=>at(side*(.79+t*.27),-1.14+.1*Math.sin(t*1.45)+.32*t**5+offset,d-.23*t);
    strip(edge(-.24,.64),edge(.018,.77),spine);
    strip(edge(.018,.77),edge(.028,.79),gold);
    strip(edge(.028,.79),edge(.079,.82),pearl);
    strip(edge(.079,.82),edge(.088,.83),inset);
  }
  const bezel=mesh(new T.TorusGeometry(.047,.004,8,48),gold);
  bezel.position.copy(at(0,-.62,.86));
  const jewel=mesh(new T.OctahedronGeometry(.036),light);
  jewel.position.copy(at(0,-.62,.85));
  const facets=mesh(new T.OctahedronGeometry(.03),pearl);
  facets.position.copy(at(0,-.62,.84));
  let lift=0;
  return {
    ...view,root,
    update(p,dt,reduced,aspect) {
      if(!root.visible) lift=.055;
      root.visible=true;
      const ratio=aspect/design, tall=aspect<.98;
      root.scale.set(ratio,tall?.91:1,1);
      lift=reduced ? 0 : T.MathUtils.damp(lift,0,8,dt);
      root.position.y=-lift+(tall?.108:0);
      const strain=reduced ? 0 : T.MathUtils.clamp(p.vy/45,-1,1);
      root.rotation.x=reduced ? 0 : T.MathUtils.damp(root.rotation.x,-strain*.012,12,dt);
      const size=tall ? .7 : 1, round=size/ratio;
      bezel.scale.set(round,size,1);
      jewel.scale.set(round*.62,size*1.45,.62);
      facets.scale.set(round*1.38,size*.47,.6);
      light.color.set(p.pullUp ? 0xff9751 : palette.guideCyanColor);
      light.color.multiplyScalar(1+.65*(p.boost||0));
    },
  };
}
