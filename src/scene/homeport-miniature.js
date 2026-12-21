import {createElysanthemCeramic,createElysanthemGoldTrim} from './elysanthem-palette.js';

// The ship scene owns the habitable surface. This view is a shallow, open
// annulus at chart scale; the 10:1 diameter/width ratio is preserved.
export function createHomeportMiniature(THREE) {
  const group = new THREE.Group();
  group.name = 'atlas-homeport-ring-miniature';
  const pearl = createElysanthemCeramic({emissive:0x889eb9,emissiveIntensity:.51});
  const gold = createElysanthemGoldTrim({emissive:0xffb655,emissiveIntensity:.58});
  const navy = new THREE.MeshStandardMaterial({color:0x13233b,metalness:.56,roughness:.36,emissive:0x081830});
  const cyan = new THREE.MeshBasicMaterial({color:0x8cffff});
  const amber = new THREE.MeshBasicMaterial({color:0xffde96});
  function surface(name, profile, material) {
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),224),material);
    mesh.name = name;
    group.add(mesh);
  }
  surface('pressure-hull',[[13,-1.26],[13.1,-1.45],[14.4,-1.45],[14.86,-1.2],
    [14.98,-.93],[14.98,.93],[14.86,1.2],[14.4,1.45],[13.1,1.45],[13,1.26]],navy);
  for (const side of [-1,1]) {
    // Front and back shoulders have separate normals and a recessed light well.
    const shoulder = (name,points,m)=>{
      const profile=points.map(([r,y])=>[r,y*side]);
      surface(name,side<0?profile.reverse():profile,m);
    };
    shoulder('porcelain-flange',[[15,.66],[15,.99],[14.81,1.33],[14.57,1.47],
      [14.22,1.54],[14.04,1.50],[14,1.446]],pearl);
    shoulder('promenade',[[13.64,1.446],[13.58,1.51],[13.28,1.54],[13.08,1.5],[12.94,1.33],[12.94,1.21]],pearl);
    shoulder('gold-coping',[[14.63,1.45],[14.59,1.493],[14.49,1.51]],gold);
    shoulder('sunline',[[13.1,1.53],[12.98,1.45],[12.91,1.36]],gold);
    shoulder('docking-beam',[[15.015,.55],[15.015,.63]],cyan);
    shoulder('transit-line',[[13.94,1.46],[13.88,1.46]],cyan);
  }
  // Cylindrical coordinates keep oceans and clouds continuous at the seam.
  const habitat = new THREE.ShaderMaterial({
    side:THREE.BackSide,
    vertexShader:`
      varying vec3 localPos;
      void main(){
        localPos=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 localPos;
      float hash21(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise2(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
          mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);
      }
      float terrain(vec2 p) {
        return .55*noise2(p)+.28*noise2(p*2.1)+.17*noise2(p*5.7);
      }
      void main(){
        vec2 p=localPos.xz*(.75+.084*localPos.y);
        float h=terrain(p+vec2(0.,localPos.y*.45));
        float foam=smoothstep(.39,.5,h);
        vec3 water=mix(vec3(.006,.083,.21),vec3(.065,.53,.54),foam);
        vec3 land=mix(vec3(.71,.65,.32),vec3(.08,.32,.12),smoothstep(.50,.59,h));
        vec3 col=mix(water,land,smoothstep(.49,.51,h));
        float cloud=smoothstep(.55,.83,terrain(p*3.+vec2(localPos.y*.5,0.)));
        col=mix(col,vec3(.9,.97,1.),cloud*.81);
        col=mix(col,vec3(.68,.95,1.),.42*smoothstep(.96,1.29,abs(localPos.y)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  surface('inland-seas',[[13,-1.31],[13,1.31]],habitat);
  const slot = new THREE.Object3D();
  function batch(name, count, geometry, material, place) {
    const instances = new THREE.InstancedMesh(geometry,material,count);
    instances.name = name;
    for (let i=0;i<count;i++) {
      const [a,r,y,length=1] = place(i);
      slot.rotation.set(0,-a,0);
      slot.position.set(Math.cos(a)*r,y,Math.sin(a)*r);
      slot.scale.set(1,1,length);
      slot.updateMatrix();
      instances.setMatrixAt(i,slot.matrix);
    }
    group.add(instances);
  }
  const tau = Math.PI*2;
  // Twin port decks, mooring spines, luminous approach slots, raised ferries.
  batch('berths',48,new THREE.BoxGeometry(.72,.26,.7),pearl,
    i=>[i*tau/24,13.84,i<24?1.48:-1.48,i%3===0?1.75:.65]);
  batch('lane-markers',288,new THREE.BoxGeometry(.11,.03,.24),amber,
    i=>[(i+.5)*tau/144,13.76,i<144?1.486:-1.486,i%3===0?.48:1]);
  batch('keel-ribs',48,new THREE.BoxGeometry(.25,2.4,.18),pearl,
    i=>[i*tau/48,14.98,0,i%3===0?2:.6]);
  batch('orbital-docks',16,new THREE.SphereGeometry(1,16,8).scale(.39,.74,1.17),pearl,
    i=>[i*tau/16,15.07,0,i%2===0?1:.58]);
  batch('docking-slots',16,new THREE.BoxGeometry(.06,.12,.94),cyan,
    i=>[i*tau/16,15.46,0,i%2===0?1:.58]);
  batch('habitat-lights',192,new THREE.BoxGeometry(.052,.19,.27),amber,
    i=>[(i+.5)*tau/192,15,0,i%3===0?.42:.85]);
  return {group,update(time){group.rotation.y=time*.012;}};
}
