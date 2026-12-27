import { Group, Scene, Vector4 } from 'three';

// compile() links shaders but never binds the real vertex/index buffers,
// VAOs or the light's depth programs. Exercise one primitive before the
// regular full-frame clear. A render target would select the wrong output
// colour space and tone mapping. Never parent a live mesh to the scratch scene.
export function primeSurface(renderer,camera,scene) {
  const stage=new Scene(), rect=new Vector4(), depthVariants=new Set();
  stage.matrixWorldAutoUpdate=false;
  const noop=()=>{};
  return ({source,material,variant})=>{
    const item=Object.create(source), geometry=source.geometry;
    item.material=material;
    item.children=[];
    item.visible=true;
    item.frustumCulled=false;
    item.onBeforeRender=item.onAfterRender=item.onBeforeShadow=item.onAfterShadow=noop;
    if(source.isInstancedMesh) {
      // Keep disposal of instance buffers on their real owner.
      item.addEventListener=source.addEventListener.bind(source);
      item.hasEventListener=source.hasEventListener.bind(source);
      item.count=1;
      if(!source.boundingSphere)source.computeBoundingSphere();
    }
    stage.environment=scene.environment;
    stage.fog=scene.fog;
    scene.traverseVisible(o=>{if(o.isLight)stage.children.push(o);});
    stage.children.push(item);
    const shadow=renderer.shadowMap;
    const auto=shadow.autoUpdate,needs=shadow.needsUpdate;
    const scissor=renderer.getScissorTest();
    renderer.getScissor(rect);
    const {start,count}=geometry.drawRange;
    // Prop shadows are disabled until final approach. The real directional
    // light and its normal PCF depth pass must see each instance layout once.
    // Three uses the previous light layout when rendering shadow maps.
    // The jets and contact discs go first and establish that layout. A
    // textured terrain or a transparent effect is not a plain PCF caster.
    const depthKey=variant+':'+(material.shadowSide ?? material.side);
    const primeDepth=shadow.enabled && auto && source.isMesh && (source.castShadow || source.receiveShadow)
      && !material.map && !depthVariants.has(depthKey);
    item.castShadow=primeDepth;
    try {
      shadow.autoUpdate=primeDepth;
      shadow.needsUpdate=false;
      renderer.setScissor(0,0,1,1);
      renderer.setScissorTest(true);
      geometry.setDrawRange(0,3);
      renderer.render(stage,camera);
      if(primeDepth)depthVariants.add(depthKey);
    } finally {
      geometry.setDrawRange(start,count);
      renderer.setScissor(rect);
      renderer.setScissorTest(scissor);
      shadow.autoUpdate=auto;
      shadow.needsUpdate=needs;
      stage.children.length=0;
    }
  };
}

export function landingPreflight(renderer,camera,scene,roots) {
  const queue=[],seen=new Set(),pending=[],linked=new Set();
  const prime=renderer.render ? primeSurface(renderer,camera,scene) : null;
  const uploads=[],buffers=new Set();
  for (const root of roots) root?.traverse(object=>{
    if (!object.material) return;
    const materials=Array.isArray(object.material)?object.material:[object.material];
    // A single station finish is used by ordinary meshes and instanced
    // supports. They need distinct vertex programs, even with one material.
    const variant=object.isSkinnedMesh?'skin':object.isInstancedMesh
      ? (object.instanceColor?'tinted':'instances'):'mesh';
    const keys=materials.map(m=>m.id+':'+variant);
    if(prime && object.geometry?.attributes.position && (object.isMesh || object.isPoints || object.isLine)) {
      // Each group needs its own binding even when it starts past index 3.
      // Use the same geometry with each single finish on its shallow proxy.
      const id=object.isInstancedMesh?'i'+object.id:'g'+object.geometry.id;
      for(let i=0;i<materials.length;i++) {
        const key=id+':'+keys[i];
        if(buffers.has(key))continue;
        buffers.add(key);
        uploads.push({source:object,material:materials[i],variant});
      }
    }
    if (keys.every(key=>seen.has(key))) return;
    keys.forEach(key=>seen.add(key));
    // Meshes can have whole subtrees. Only ask compile() for this item.
    const item=Object.create(object);
    item.children=[];
    queue.push(item);
  });
  const batch=new Group();
  let cursor=0,frames=0,upload=0;
  return function advance() {
    if (++frames<5) return false;
    // KHR_parallel_shader_compile allows a short queue of links to run
    // in the driver. Do the reflection work only on completed programs.
    const end=performance.now()+1.8;
    const ready=pending.findIndex(program=>program.isReady());
    if (ready>=0) {
      const [program]=pending.splice(ready,1);
      program.getUniforms();
      program.getAttributes();
    }
    for (let i=0;i<3 && cursor<queue.length && pending.length<6 && performance.now()<end;i++) {
      const item=queue[cursor++];
      batch.children[0]=item;
      const materials=renderer.compile(batch,camera,scene);
      for(const material of materials) {
        // Double-sided transparent meshes may have linked two programs.
        const properties=renderer.properties.get(material);
        for(const program of properties.programs?.values() ?? [properties.currentProgram]) {
          if (!program || linked.has(program))continue;
          linked.add(program);
          pending.push(program);
        }
      }
    }
    if(cursor<queue.length || pending.length)return false;
    if(upload<uploads.length) {
      if(renderer.getRenderTarget() || !renderer.autoClear || !renderer.autoClearColor)return false;
      // Even at low refresh rates finish the queue before the cloud base.
      for(let i=0;i<3 && upload<uploads.length && performance.now()<end;i++)prime(uploads[upload++]);
    }
    return upload===uploads.length;
  };
}
