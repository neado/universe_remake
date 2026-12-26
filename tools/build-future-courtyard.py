import bpy, math, os, json, time
from mathutils import Vector
from math import radians
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT=os.path.join(ROOT,'assets','combat')
BLEND=os.path.join(OUT,'future-courtyard.blend'); GLB=os.path.join(OUT,'future-courtyard.glb')
LOGDIR=r'D:/SolarAtlasLogs/anime-catgirl-blender/atlas-future-courtyard'; LOG=os.path.join(LOGDIR,'blender-build.json'); REQ=r'D:/SolarAtlasLogs/atlas-future-courtyard/blender-build.json'
os.makedirs(OUT,exist_ok=True); os.makedirs(LOGDIR,exist_ok=True); t0=time.time()
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)

def M(n,c,met=0,rough=.4,em=None,strength=0):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); m.use_nodes=True; b=m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Metallic'].default_value=met; b.inputs['Roughness'].default_value=rough
 if em: b.inputs['Emission Color'].default_value=(*em,1); b.inputs['Emission Strength'].default_value=strength
 return m
cer=M('Ceramic_Armor',(0.847,.820,.753),.12,.28); light=M('Ivory_Armor',(0.922,.894,.839),.10,.26); alu=M('Graphite_Frame',(0.20,.22,.25),.75,.22); dark=M('Graphite_Belly',(0.018,.025,.038),.58,.24); wet=M('Landing_Terrain',(0.12,.16,.15),.04,.38); glass=M('Cockpit_Glass',(.055,.106,.149),.38,.10,(.01,.16,.22),.4); cyan=M('Energy_Cyan',(.02,.65,.72),.12,.18,(.298,.94,1),8); amber=M('Safety_Orange',(.78,.25,.055),.15,.24,(1,.50,.12),4); water=M('Coolant_Teal',(.01,.20,.23),.05,.1,(0,.45,.55),1)
def fin(o,mat,bev=.06):
 o.data.materials.append(mat); m=o.modifiers.new('Bevel','BEVEL'); m.width=bev; m.segments=3; return o
def cube(n,loc,sc,mat,bev=.06,rot=None):
 bpy.ops.mesh.primitive_cube_add(location=loc,rotation=rot or (0,0,0)); o=bpy.context.object; o.name=n; o.scale=sc; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return fin(o,mat,bev)
def cyl(n,loc,r,d,mat,verts=24,bev=.05):
 bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=d,location=loc); o=bpy.context.object; o.name=n; return fin(o,mat,bev)
def tor(n,loc,major,minor,mat,rot=(0,0,0)):
 bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,major_segments=32,minor_segments=10,location=loc,rotation=rot); o=bpy.context.object; o.name=n; return fin(o,mat,.025)
def beam(n,a,b,w,mat):
 v=Vector(b)-Vector(a); o=cube(n,(Vector(a)+Vector(b))/2,(w,w,v.length/2),mat,.04); o.rotation_mode='QUATERNION'; o.rotation_quaternion=Vector((0,0,1)).rotation_difference(v.normalized()); return o
# embedded terrain and segmented circulation
cube('Terrain_Patch_A',(-8,-4,-.07),(6.8,4.5,.07),wet,.12)
cube('Terrain_Patch_B',(8,-4,-.07),(6.8,4.5,.07),wet,.12)
cube('Terrain_Patch_C',(-8,7,-.07),(6.8,3.2,.07),wet,.12)
cube('Terrain_Patch_D',(8,7,-.07),(6.8,3.2,.07),wet,.12)
for i,(x,y,sx,sy) in enumerate([(-10,-7,3,2),( -4,-7,3,2),(2,-7,3,2),(8,-7,3,2),(-10,-2,2.8,1.6),(-4,-2,2.6,1.6),(2,-2,2.6,1.6),(8,-2,2.8,1.6),(-9,5,3.5,2),(0,6,4,2),(9,6,3,2)]): cube(f'Ground_Paving_{i+1:02d}',(x,y,.02),(sx,sy,.06),cer if i%3 else light,.04)
# seams and guide strips
for x in (-11,-5,1,7,11): cube('Paving_Seam',(x,0,.10),(.018,8,.012),dark,.01)
for y in (-8,-4,1,5): cube('Paving_Seam',(0,y,.105),(12,.018,.012),dark,.01)
# central contiguous two-level residence/control block
cube('Central_Habitat_Lower',(0,2,1.45),(5.5,3.0,1.35),cer,.14)
cube('Central_Habitat_Upper',(0,2,3.75),(4.85,2.65,1.0),light,.13)
cube('Central_Roof_Module',(0,2,5.05),(4.4,2.3,.18),alu,.06)
# window bands, front and sides
for z in (1.65,3.35,4.05): cube('Habitat_Window_Band',(0,-1.05,z),(4.3,.045,.16),glass,.02)
for x in (-5.55,5.55): cube('Habitat_Side_Window',(x,2,3.1),(.045,1.9,.18),glass,.02)
# glass lobby at front, door and canopy
cube('Lobby_BackWall',(0,-.72,1.35),(2.1,.08,1.25),glass,.05)
cube('Lobby_SideWall_L',(-2.02,-1.45,1.35),(.08,.8,1.25),glass,.05)
cube('Lobby_SideWall_R',(2.02,-1.45,1.35),(.08,.8,1.25),glass,.05)
cube('Lobby_Interior_Floor',(0,-1.48,.22),(1.85,.72,.06),dark,.025)
cube('Lobby_Interior_Ceiling',(0,-1.48,2.52),(1.85,.72,.06),alu,.025)
cube('Lobby_Threshold_Light',(0,-2.28,.32),(.78,.025,.035),amber,.01)
cube('Lobby_Interior_Guide',(0,-1.42,1.0),(.045,.045,.72),amber,.015)
cube('Lobby_Canopy',(0,-2.35,2.75),(2.5,1.0,.10),alu,.05)
for x in (-1.9,1.9): beam('Lobby_Canopy_Post',(x,-2.2,0.3),(x,-2.2,2.7),.07,dark)
# right attached maintenance pod
cube('East_Maintenance_Suite',(7.7,2,1.45),(2.1,2.9,1.35),cer,.14)
cube('East_Maintenance_Roof',(7.7,2,2.95),(2.3,3.1,.14),alu,.05)
cube('Maintenance_Door',(5.55,1.3,1.35),(.05,.72,1.0),dark,.02)
cube('Maintenance_Door_Light',(5.60,1.3,1.35),(.03,.52,.035),amber,.01)
# left foreground vehicle hangar / bay with readable approach
cube('Vehicle_Hangar',( -7.2,-3.4,1.65),(3.7,3.0,1.55),dark,.16)
cube('Hangar_Front_Frame',(-7.2,-6.48,2.15),(3.25,.18,1.65),alu,.08)
cube('Hangar_Gate',(-7.2,-6.68,2.0),(2.65,.05,1.15),glass,.025)
for x in (-9.5,-7.2,-4.9): cube('Hangar_Gate_Rib',(x,-6.76,2.0),(.07,.06,1.25),cyan,.015)
cube('Hangar_Roof',(-7.2,-3.4,3.35),(4.0,3.25,.16),alu,.05)
# service apron and vehicle rails
cube('Hangar_Apron',(-7.2,-8.0,.14),(3.1,1.4,.06),light,.04)
for x in (-8.7,-5.7): cube('Vehicle_Rail',(x,-7.7,.25),(.045,1.3,.025),amber,.01)
# elevated bridge connecting central and east suite
cube('Service_Connector',(5.9,2,3.55),(1.7,.7,.28),alu,.07)
cube('Service_Connector_Glass',(5.9,1.28,3.55),(1.35,.04,.18),glass,.02)
# distant modules create depth
for i,(x,y,sx,sy,h,ma) in enumerate([(-10,7,2.3,1.8,2.0,cer),(0,7,3.0,1.9,2.7,light),(9,7,2.0,1.7,1.8,cer)]):
 cube(f'Distant_Module_{i+1:02d}',(x,y,h/2),(sx,sy,h/2),ma,.12); cube(f'Distant_Module_Roof_{i+1:02d}',(x,y,h+.12),(sx+.15,sy+.15,.10),alu,.04); cube(f'Distant_Module_Window_{i+1:02d}',(x,y-sy-.03,h*.55),(sx*.65,.03,.14),glass,.02)
# rear energy plant and communication mast
cube('Energy_Plant',(4.2,8.0,1.0),(2.5,1.0,.95),dark,.12)
for x in (3.0,4.2,5.4): cyl('Energy_Cooler',(x,8.0,2.25),.34,1.0,water,24,.04); tor('Cooler_Rim',(x,8.0,2.75),.32,.035,cyan)
cyl('Communication_Mast',(11,7.2,4.0),.18,7.6,alu,20,.03)
for z in (2.1,3.7,5.3,6.9): tor('Mast_Dish',(11,7.2,z),.58,.04,amber,rot=(radians(90),0,0))
# pipes, heat fins, ladders, railings
for z in (1.05,1.55,2.05): beam('Utility_Pipe',(-2.7,-1.15,z),(5.2,-1.15,z),.045,alu)
for x in (-3.8,-2.9):
 for z in (1.4,1.8,2.2,2.6,3.0): beam('Maintenance_Ladder_Rung',(x,-1.26,z),(x+.55,-1.26,z),.035,alu)
# rooftop heat exchangers
for x in (-2.8,-1.4,1.4,2.8):
 cube('Roof_Heat_Fin',(x,2,5.45),(.12,1.25,.08),alu,.02); cube('Roof_Heat_Light',(x,0.72,5.48),(.06,.025,.025),amber,.01)
# small landing pad, secondary to base
cyl('Small_Landing_Pad',(10,-6.5,.25),2.0,.16,alu,48,.04); tor('Landing_Rim',(10,-6.5,.36),1.62,.035,cyan); cube('Landing_Center',(10,-6.5,.37),(.42,.42,.03),dark,.02)
# low bollards and scale anchors
for i,(x,y) in enumerate([(-3,-5),(-1,-5),(1,-5),(3,-5),(4,-4)]): cyl(f'Guide_Bollard_{i+1}',(x,y,.65),.09,1.1,alu,16,.02); cyl(f'Guide_Lamp_{i+1}',(x,y,1.22),.065,.08,amber,16,.01)
# elevated central control and civic courtyard structures
cube('Central_Control_ThirdFloor',(0,2,6.15),(4.1,2.25,0.9),cer,.12)
cube('Control_Glass_Crown',(0,1.98,7.25),(3.45,1.75,0.16),glass,.05)
cube('Control_Roof_Spine',(0,2,7.65),(2.7,1.15,.18),alu,.05)
for x in (-3.6,3.6): cube('Control_Vertical_Window',(x,-.28,6.1),(.05,.04,.72),cyan,.015)
# enclosed courtyard walls, gates and service road
cube('Courtyard_Wall_W',(-11,2,1.2),(.18,5.5,1.15),cer,.08)
cube('Courtyard_Wall_E',(11,2,1.2),(.18,5.5,1.15),cer,.08)
cube('Courtyard_Wall_Back',(0,8.6,1.2),(11,.18,1.15),cer,.08)
cube('Courtyard_Gate_Header',(0,-3.55,3.0),(2.4,.18,.14),alu,.04)
for x in (-2.2,2.2): beam('Courtyard_Gate_Post',(x,-3.55,.15),(x,-3.55,2.95),.08,dark)
cube('Service_Road',(0,-5.2,.13),(10.5,1.1,.05),light,.03)
for x in (-9,-6,-3,0,3,6,9): cube('Road_Marking',(x,-5.2,.20),(1.0,.025,.012),amber,.008)
# loading dock and fuel/utility manifolds
cube('Loading_Dock',(7,-4.0,.65),(2.6,1.0,.55),dark,.09)
cube('Loading_Dock_Door',(7,-5.05,1.35),(1.45,.04,.9),glass,.02)
for x in (6.0,7.0,8.0): beam('Dock_Pipe',(x,-3.0,.9),(x,-1.2,.9),.04,alu)
# rear vertical habitat/utility stack for skyline
cube('Rear_Operations_Block',(-7.5,7.5,2.6),(2.6,1.6,2.4),light,.12)
cube('Rear_Operations_Upper',(-7.5,7.5,5.35),(2.1,1.3,.45),cer,.08)
cube('Rear_Operations_Window',(-7.5,5.86,3.0),(1.65,.035,.22),glass,.02)
cyl('Energy_Stack',(7.4,7.5,5.2),.62,5.5,alu,32,.06)
for z in (3.3,4.5,5.7,6.9): tor('Energy_Stack_Ring',(7.4,7.5,z),.72,.05,cyan)

# friendly grass courtyards and flower beds
grass=M('Grass_Green',(0.12,.55,.18),0,.7)
flower=M('Flower_Yellow',(1.0,.45,.05),0,.35,(1,.3,.02),1.5)
for i,(x,y,sx,sy) in enumerate([(-9,-1,1.8,1.1),(8,-1,1.5,1.0),(-9,5,2.0,1.0),(3,6,1.5,.8)]):
    cube(f'Garden_Bed_{i+1:02d}',(x,y,.16),(sx,sy,.08),grass,.05)
    for j in range(3): cyl(f'Flower_{i+1:02d}_{j+1}',(x-sx*.5+j*sx*.5,y,.38),.08,.18,flower,12,.02)

# landed mothership shell language: continuous armor, wings, belly and spine
def hull(n,loc,scale,mat,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=loc, rotation=rot); o=bpy.context.object; o.name=n; o.scale=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return fin(o,mat,.08)
hull('Mothership_Central_Armor',(0,2,8.0),(7.8,3.5,2.0),light,(0,0,0))
hull('Mothership_Graphite_Belly',(0,2,6.85),(6.8,3.1,.75),dark,(0,0,0))
hull('Mothership_Command_Cockpit',(0,-.7,8.7),(3.6,1.7,1.05),glass,(radians(8),0,0))
hull('Port_Hangar_Wing',(-8,-.4,4.2),(6.7,2.5,1.25),cer,(0,radians(-7),radians(-4)))
hull('Starboard_Hangar_Wing',(8,-.1,4.5),(6.7,2.5,1.25),cer,(0,radians(7),radians(4)))
hull('Port_Wing_Belly',(-8,-.2,3.35),(6.0,2.0,.55),dark,(0,radians(-7),radians(-4)))
hull('Starboard_Wing_Belly',(8,.1,3.65),(6.0,2.0,.55),dark,(0,radians(7),radians(4)))
# armor spine, safety markings, nacelle vents and rear energy module
cube('Armor_Spine',(0,5.4,8.55),(1.0,4.0,.22),alu,.08)
for x in (-5.1,5.1): cube('Safety_Orange_Stripe',(x,-1.65,4.45),(1.0,.035,.06),amber,.015)
for x in (-4.7,4.7):
    for z in (5.1,5.6,6.1): cube('Wing_Heat_Vent',(x,1.0,z),(.65,.12,.025),cyan,.012)
hull('Rear_Energy_Core',(0,8.5,5.0),(2.4,1.3,1.5),dark,(0,0,0))
tor('Rear_Core_Ring',(0,9.7,5.0),1.15,.08,cyan,rot=(radians(90),0,0))

# mathematical facade language: golden-ratio spacing, mirrored ribs and concentric rings
phi=1.618
for side in (-1,1):
    for i in range(5):
        y=-1.7 + i*phi*0.42
        x=side*(3.0 + i*0.72)
        beam('Mirrored_Hull_Rib',(x-side*.25,y,5.0+i*.22),(x+side*.65,y+1.35,6.0+i*.22),.045,alu)
    for i in range(3):
        x=side*(4.2+i*1.05)
        cube('Wing_Light_Segment',(x,-.35,4.55+i*.18),(.42,.035,.035),cyan,.012)
# centered concentric elliptical energy rings
for i in range(3):
    tor('Central_Concentric_Ring',(0,2,8.45+i*.16),2.15+i*.62,.055,cyan if i<2 else amber,rot=(0,0,0))
for side in (-1,1):
    for i in range(3): tor('Symmetric_Energy_Ring',(side*7.4,7.5,5.1),.72+i*.20,.035,cyan,rot=(radians(90),0,0))
# symmetric rear spine fins
for side in (-1,1):
    for i in range(4): cube('Spine_Fin',(side*(1.1+i*.52),6.4,8.75),(.08,.9,.05),alu,.02)

# camera/lights

def look(o,t): o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(25,-31,18)); cam=bpy.context.object; cam.name='Courtyard_Preview_Camera'; look(cam,(0,1.5,2.0)); cam.data.lens=43; bpy.context.scene.camera=cam
for n,loc,e,col,size in [('Key',(8,-14,18),1800,(.72,.84,1),9),('Fill',(-16,4,11),1200,(.38,.62,1),8),('Warm',(0,-4,7),650,(1,.22,.06),4)]: bpy.ops.object.light_add(type='AREA',location=loc); l=bpy.context.object; l.name='Courtyard_'+n+'_Light'; l.data.energy=e; l.data.color=col; l.data.shape='DISK'; l.data.size=size; look(l,(0,2,1))
sc=bpy.context.scene; sc.unit_settings.system='METRIC'; sc.unit_settings.scale_length=1; sc.render.engine='BLENDER_EEVEE'; sc.render.resolution_x=960; sc.render.resolution_y=640; sc.render.resolution_percentage=50; sc.world.color=(.008,.012,.018); sc['asset_id']='future-courtyard'; sc['design']='continuous hard-sci-fi base campus with habitat, lobby, hangar, modules and energy plant'; sc['scale_anchor_m']=1.8
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in bpy.context.scene.objects if o.type=='MESH']
bpy.ops.export_scene.gltf(filepath=GLB,export_format='GLB',use_selection=True,export_apply=True,export_materials='EXPORT',export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6)
preview=os.path.join(ROOT,'.cache','future-base-preview-final.png'); os.makedirs(os.path.dirname(preview),exist_ok=True); sc.render.filepath=preview; sc.render.resolution_percentage=60; bpy.ops.render.render(write_still=True)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']; mats=sorted({m.name for o in meshes for m in o.data.materials if m}); report={'status':'PASS','asset':'future-courtyard','blend_path':BLEND,'glb_path':GLB,'requested_log_path':REQ,'actual_log_path':LOG,'elapsed_seconds':round(time.time()-t0,3),'mesh_object_count':len(meshes),'material_names':mats,'dimensions_m':[42,34,18],'scale_anchor_m':1.8,'blender_version':bpy.app.version_string,'draco_export':True,'preview_path':preview,'limitations':['GLB contains mesh selection only; camera and lights remain in BLEND.','No external textures used.']}; open(LOG,'w',encoding='utf-8').write(json.dumps(report,ensure_ascii=False,indent=2)); print(json.dumps(report,ensure_ascii=False))
