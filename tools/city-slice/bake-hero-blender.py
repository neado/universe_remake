import bpy,json,math,sys
from mathutils import Matrix,Vector
from pathlib import Path

root=Path(sys.argv[sys.argv.index('--')+1])
mode=sys.argv[sys.argv.index('--')+2]
# A proper right-handed rotation from the author's three.js Y-up axes.
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def mat(a):
 return Matrix([a[i:i+4] for i in range(0,16,4)]).transposed()
def vecs(a,k):return [a[i:i+k] for i in range(0,len(a),k)]
def new_world():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 s=bpy.context.scene
 s.render.engine='CYCLES'
 s.cycles.samples=38;s.cycles.use_denoising=False;s.cycles.max_bounces=3
 s.render.resolution_x=540;s.render.resolution_y=960;s.render.resolution_percentage=100
 s.render.threads_mode='FIXED';s.render.threads=6
 s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
 w=bpy.data.worlds.new('Soft native-stage sky approximation');s.world=w;w.use_nodes=True
 w.node_tree.nodes['Background'].inputs['Color'].default_value=(.38,.47,.55,1)
 w.node_tree.nodes['Background'].inputs['Strength'].default_value=.58
 return s
def camera(s,world,fov=43):
 cam=bpy.data.cameras.new('Native Shot');cam.sensor_fit='VERTICAL';cam.lens=cam.sensor_height/(2*math.tan(math.radians(fov)/2));cam.clip_start=.035;cam.clip_end=220
 co=bpy.data.objects.new(cam.name,cam);s.collection.objects.link(co);co.matrix_world=world;s.camera=co
 return co
def lamp(s,name,kind,pos,point,power,col,width):
 l=bpy.data.lights.new(name,kind);l.energy=power;l.color=col
 if kind=='AREA':l.shape='DISK';l.size=width
 if kind=='SUN':l.angle=width
 ob=bpy.data.objects.new(name,l);s.collection.objects.link(ob);ob.location=pos
 ob.rotation_euler=(Vector(point)-ob.location).to_track_quat('-Z','Y').to_euler()
def surfaces(proto):
 materials={}
 for mid,v in proto.items():
  m=bpy.data.materials.new(v['name']);m.use_nodes=True;materials[mid]=m
  m.diffuse_color=(*v['color'],v['alpha'])
  nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
  bs.inputs['Base Color'].default_value=(*v['color'],1);bs.inputs['Roughness'].default_value=v['roughness'];bs.inputs['Alpha'].default_value=v['alpha']
  bs.inputs['Metallic'].default_value=v['metalness'];bs.inputs['Sheen Weight'].default_value=v['sheen'];bs.inputs['Sheen Tint'].default_value=(*v['sheenColor'],1)
  bs.inputs['Specular IOR Level'].default_value=.5*v['specular']
  if v['weave']:
   nm=v['weave']
   def tex(title,kind):
    img=bpy.data.images.new(title+' '+v['name'],nm['w'],nm['h'],alpha=True)
    img.colorspace_settings.name='Non-Color'
    img.pixels.foreach_set([x/255 for x in nm[kind]])
    img.pack()
    n=nt.nodes.new('ShaderNodeTexImage');n.image=img
    return n
   nl=nt.nodes.new('ShaderNodeNormalMap');nl.inputs['Strength'].default_value=v['scale'][0]
   nt.links.new(tex('Nanotextile normal','normal').outputs['Color'],nl.inputs['Color'])
   nt.links.new(nl.outputs['Normal'],bs.inputs['Normal'])
   sep=nt.nodes.new('ShaderNodeSeparateColor')
   mult=nt.nodes.new('ShaderNodeMath');mult.operation='MULTIPLY';mult.inputs[1].default_value=v['roughness']
   nt.links.new(tex('Nanotextile roughness','rough').outputs['Color'],sep.inputs[0])
   nt.links.new(sep.outputs['Green'],mult.inputs[0]);nt.links.new(mult.outputs[0],bs.inputs['Roughness'])
  if v['vertexColors']:
   attr=nt.nodes.new('ShaderNodeVertexColor');attr.layer_name='col'
   t=nt.nodes.new('ShaderNodeMixRGB');t.blend_type='MULTIPLY';t.inputs[0].default_value=1;t.inputs[2].default_value=(*v['color'],1)
   nt.links.new(attr.outputs['Color'],t.inputs[1]);nt.links.new(t.outputs[0],bs.inputs['Base Color'])
  bs.inputs['Emission Color'].default_value=(*(v['color'] if v['flat'] else v['emissive']),1)
  bs.inputs['Emission Strength'].default_value=(.37 if v['flat'] else min(.20,v['intensity']))
 return materials
def mesh(out,parts,sinks):
 g=bpy.data.meshes.new(parts['n'] or parts['id']);points=vecs(parts['p'],3)
 faces=vecs(parts['ix'] if parts['ix'] is not None else list(range(len(points)//3*3)),3)
 g.from_pydata(points,[],faces);g.update()
 ob=bpy.data.objects.new(g.name,g);out.objects.link(ob);ob.matrix_world=C@mat(parts['w'])
 for mid in parts['mats']:g.materials.append(sinks[mid])
 for k in parts['groups']:
  for j in range(k['start']//3,(k['start']+k['count'])//3):g.polygons[j].material_index=k['materialIndex']
 if parts['normals'] is not None:
  for face in g.polygons:face.use_smooth=True
  g.normals_split_custom_set_from_vertices(vecs(parts['normals'],3))
 if 'uv' in parts and parts['uv'] is not None:
  uv=g.uv_layers.new(name='UVMap');p=vecs(parts['uv'],2)
  for v in g.loops:uv.data[v.index].uv=p[v.vertex_index]
 if parts['colors'] is not None:
  c=g.color_attributes.new(name='col',type='FLOAT_COLOR',domain='POINT')
  for j,color in enumerate(vecs(parts['colors'],parts['colorSize'] or 3)):
   c.data[j].color=(*color,1) if len(color)==3 else color
 return ob

if mode=='model':
 s=new_world();src=json.loads((root/'civic-hero-motion.json').read_text())
 s.render.fps=src['fps'];human=bpy.data.collections.new('01 / Civic protagonist mesh and animated garment');s.collection.children.link(human)
 sources=surfaces(src['mats'])
 objects={k:mesh(human,v,sources) for k,v in src['parts'].items()}
 ref=bpy.data.objects.new('Travel offset (meters) • disabled track',None);s.collection.objects.link(ref);ref.empty_display_size=.14
 ref['note']='Absolute station distance deliberately stripped from the model. Guide empty holds per-shot travel delta. W and board playback uses native driver.'
 bones={id:obj for id,obj in objects.items() if 'Continuous' in obj.name}
 base={k:o.shape_key_add(name='Mesh Base',from_mix=False) for k,o in bones.items()}
 frame=1;prev={}
 for clip in src['clips']:
  s.timeline_markers.new(clip['name'],frame=frame)
  frames=clip['frames'];first=frames[0]['walkDelta'];prev.clear()
  for f in frames:
   i=frame+f['i'];ref.location=(f['walkDelta'][0]-first[0],-(f['walkDelta'][1]-first[1]),0);ref.keyframe_insert('location',frame=i)
   for p in f['parts']:
    obj=objects[p['id']]
    loc,rot,scale=(C@mat(p['w'])).decompose()
    obj.rotation_mode='QUATERNION'
    if obj.rotation_quaternion.dot(rot)<0:rot.negate()
    obj.location=loc;obj.rotation_quaternion=rot;obj.scale=scale
    for k in ('location','rotation_quaternion','scale'):obj.keyframe_insert(k,frame=i,group='Source pose')
    if p['p'] is not None:
     key=obj.shape_key_add(name='Exact cloth t%03d'%i,from_mix=False)
     key.data.foreach_set('co',p['p'])
     for sample,val in [(i-3,0),(i,1),(i+3,0)]:
      key.value=val;key.keyframe_insert('value',frame=sample,group='Soft textile samples')
     prev[p['id']]=key
  frame+=len(frames)+7
 s.frame_start=1;s.frame_end=frame-8
 heading=Vector((1.2,-4.1,1.56));cam=camera(s,Matrix.Identity(4),41);cam.location=heading;cam.rotation_euler=(Vector((0,0,1.05))-heading).to_track_quat('-Z','Y').to_euler()
 lamp(s,'Daylight key','AREA',(2,-2,4),(0,0,1),205,(1,.90,.75),2.2)
 lamp(s,'Open sky fill','AREA',(-2.5,-1.8,2.4),(0,0,1),126,(.77,.86,1),2.4)
 s.frame_set(15)
 bpy.ops.wm.save_as_mainfile(filepath=str(root/'ATLAS-DRIFT-A03-Civic-Protagonist.blend'),compress=True)
 s.frame_set(1)
 # Static game-scale interchange model; the Blender file retains the animation,
 # editable deformation poses and procedural authoring delivered as source.
 for object in bpy.context.selected_objects:object.select_set(False)
 for object in objects.values():object.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(root/'ATLAS-DRIFT-A03-Civic-Protagonist.glb'),export_format='GLB',
      use_selection=True,export_vertex_color="ACTIVE",export_animations=False,export_morph=False,export_yup=True)
else:
 for key in sys.argv[sys.argv.index('--')+3:]:
  s=new_world();src=json.loads((root/(key+'.json')).read_text())
  m=surfaces(src['mats']);section=bpy.data.collections.new('Actual A03 render hook');s.collection.children.link(section)
  for p in src['buffers']:mesh(section,p,m)
  c=camera(s,C@mat(src['camera']),src['fov'])
  floor=s.world.node_tree.nodes['Background'];floor.inputs['Strength'].default_value=.55
  if 'cabin' in key:
   lamp(s,'Cabin window key','AREA',(0,3.1,2.45),(0,.45,1.03),123,(.77,.88,1),3.3)
   lamp(s,'Seat reflected fill','AREA',(1.9,-.6,2.15),(0,0,1.26),63,(1,.83,.67),2.2)
  else:
   lamp(s,'Station sunlight','SUN',(-3,-.9,4),(0,3,.3),1.53,(1,.90,.75),.16)
   lamp(s,'Station bounce for readable eyes','AREA',(1,-.2,3.5),(0,7,1.4),112,(.79,.87,1),5.2)
  if key=='a03-glance':
   eye=c.matrix_world.translation.copy()
   lamp(s,'Face front • soft reference fill','AREA',eye+(Vector((.08,-.25,.65))),eye+(c.matrix_world.to_quaternion()@Vector((0,0,-1.8))),42,(1,.86,.72),2.4)
  s.render.image_settings.file_format='PNG';s.render.filepath=str(root/(key+'.png'))
  bpy.ops.render.render(write_still=True)
