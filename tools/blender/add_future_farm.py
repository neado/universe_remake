"""Build a separate, house-preserving Blender farm candidate from shared JSON."""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
out_dir = Path(args[0]).resolve() if args else Path(bpy.data.filepath).resolve().parent / 'farm'
out_dir.mkdir(parents=True, exist_ok=True)
layout_path = Path(__file__).resolve().parents[2] / 'src' / 'data' / 'courtyard-farm.json'
layout = json.loads(layout_path.read_text(encoding='utf-8'))
scene = bpy.context.scene
input_blend_path = Path(bpy.data.filepath).resolve()
agri = bpy.data.collections.get('92 Agriculture | windmills')
if agri:
    for obj in list(agri.objects): bpy.data.objects.remove(obj, do_unlink=True)
else:
    agri = bpy.data.collections.new('92 Agriculture | windmills')
    scene.collection.children.link(agri)

def mat(name, color, metallic=0, rough=.45, emission=None, alpha=1):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True; m.diffuse_color = (*color, alpha)
    n = m.node_tree.nodes.get('Principled BSDF')
    n.inputs['Base Color'].default_value = (*color, 1)
    n.inputs['Metallic'].default_value = metallic; n.inputs['Roughness'].default_value = rough
    if emission:
        (n.inputs.get('Emission Color') or n.inputs.get('Emission')).default_value = (*emission, 1)
        if n.inputs.get('Emission Strength'): n.inputs['Emission Strength'].default_value = 1.1
    if alpha < 1:
        m.surface_render_method = 'DITHERED'; n.inputs['Alpha'].default_value = alpha
    return m

pearl=mat('AGRI Pearl',(.74,.84,.84),.42,.27); shell=mat('AGRI Shell',(.12,.32,.42),.56,.25)
glass=mat('AGRI Ice Blue Glass',(.16,.72,.84),.15,.2,(.03,.18,.24),.52)
gold=mat('AGRI Champagne Filigree',(.96,.61,.24),.72,.22,(.25,.08,.015))
field=mat('AGRI Lawn',(.48,.74,.25),.03,.78); soil=mat('AGRI Soil',(.24,.36,.2),.02,.88)
crop_green=mat('AGRI Crop · meadow green',(.27,.46,.14),.02,.72,(.025,.055,.008))
crop_gold=mat('AGRI Crop · ripe wheat',(.65,.43,.12),.03,.67,(.08,.035,.006))
crop_sage=mat('AGRI Crop · sage green',(.46,.55,.19),.02,.74,(.025,.035,.005))
grain=mat('AGRI Crop · seed heads',(.78,.59,.24),.04,.62,(.08,.045,.008))
cyan=mat('AGRI Wayfinding Cyan',(.1,.9,.86),.15,.18,(.08,.8,.75))

def link(obj, name):
    for col in list(obj.users_collection): col.objects.unlink(obj)
    agri.objects.link(obj); obj.name=name; obj['asset_role']='agriculture'; return obj
def cube(name, loc, dims, material, bevel=.08):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o=link(bpy.context.object,name); o.dimensions=dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        b=o.modifiers.new('Soft machined edge','BEVEL'); b.width=bevel; b.segments=3
    o.data.materials.append(material); return o
def cylinder(name, loc, radius, depth, material, vertices=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=depth,location=loc)
    o=link(bpy.context.object,name); o.data.materials.append(material); return o
def torus(name, loc, major, minor, material):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,major_segments=40,minor_segments=8,location=loc)
    o=link(bpy.context.object,name); o.data.materials.append(material); return o

# Blender uses Z up and maps the game's negative Z depth to positive Y.
def plot(px, game_z, i):
    py=-game_z
    cube(f'AGRI Field {i:02d} · lawn',(px,py,.08),(5.8,7.2,.16),field,.2)
    cube(f'AGRI Field {i:02d} · soil',(px,py,.18),(4.9,6.25,.06),soil,.12)
    # Blender ground is XY, so leave the torus horizontal (the Three XZ version needs a quarter turn).
    t=torus(f'AGRI Field {i:02d} · cyan trim',(px,py,.23),2.68,.025,cyan); t.scale=(1,1.26,1)

def add_crop_tri(vertices, faces, points, material_index):
    start=len(vertices); vertices.extend(points); faces.append((tuple(range(start,start+len(points))),material_index))

def crop_mesh():
    vertices=[]; faces=[]; count=0
    mats=[crop_green,crop_gold,crop_sage,grain]
    for gz in layout['plots']['z']:
        for px in layout['plots']['x']:
            for row in range(-2,3):
                for j in range(12):
                    seed=count+17; jitter=math.sin(seed*12.9898)*.11; base_x=px+row*.89+jitter*.32
                    base_y=-gz+(j/11-.5)*5.6+jitter; scale=.83+((count*23)%17)/100; leaf_mat=count%3
                    for blade in range(7):
                        a=blade*2.399963; dx,dy=math.cos(a),math.sin(a); pxp,pyp=-dy,dx
                        def center(r,h): return (base_x+dx*r*scale,base_y+dy*r*scale,.235+h*scale)
                        def edge(r,h,w,side):
                            c=center(r,h); return (c[0]+pxp*w*scale*side,c[1]+pyp*w*scale*side,c[2])
                        bl=edge(.035,.06,.035,-1); br=edge(.035,.06,.035,1); ml=edge(.15,.25,.045,-1); mr=edge(.15,.25,.045,1); tip=center(.28,.48)
                        add_crop_tri(vertices,faces,(bl,br,mr,ml),leaf_mat); add_crop_tri(vertices,faces,(ml,mr,tip),leaf_mat)
                        add_crop_tri(vertices,faces,(br,bl,ml,mr),leaf_mat); add_crop_tri(vertices,faces,(mr,ml,tip),leaf_mat)
                    for spike in range(3):
                        a=spike*math.tau/3+.25; cx=base_x+math.cos(a)*.045*scale; cy=base_y+math.sin(a)*.045*scale
                        y0=.3*scale; h=(.27-spike*.025)*scale; ring=[]
                        for q in range(5):
                            t=q*math.tau/5; ring.append((cx+math.cos(t)*.045*scale,cy+math.sin(t)*.045*scale,.235+y0))
                        tip=(cx+math.cos(a)*.055*scale,cy+math.sin(a)*.055*scale,.235+y0+h)
                        for q in range(5): add_crop_tri(vertices,faces,(ring[q],ring[(q+1)%5],tip),3)
                    count+=1
    mesh=bpy.data.meshes.new('AGRI · merged organic crop bundles'); mesh.from_pydata(vertices,[],[f for f,_ in faces])
    for material in mats: mesh.materials.append(material)
    for poly,(_,material_index) in zip(mesh.polygons,faces): poly.material_index=material_index
    obj=bpy.data.objects.new(f'AGRI Crop Bundles · {count} merged plants',mesh); agri.objects.link(obj); obj['crop_instances']=count; obj['asset_role']='agriculture'
    return obj,count

def windmill(spec, i):
    px,py,k=spec['x'],-spec['z'],spec['scale']
    cylinder(f'AGRI Windmill {i} · mast',(px,py,3.2*k),.34*k,6.4*k,pearl,20)
    t=torus(f'AGRI Windmill {i} · foot light',(px,py,.28*k),.48*k,.055*k,cyan)
    cylinder(f'AGRI Windmill {i} · collar',(px,py,6.27*k),.42*k,.42*k,gold)
    cube(f'AGRI Windmill {i} · nacelle',(px,py-.12*k,6.4*k),(.9*k,.75*k,.53*k),shell,.13)
    rotor=bpy.data.objects.new(f'AGRI Windmill {i} · rotating five-leaf rotor',None); agri.objects.link(rotor)
    rotor.location=(px,py-.55*k,6.4*k); rotor.empty_display_type='SPHERE'; rotor.empty_display_size=.32*k; rotor['windmill']=True
    for j in range(5):
        a=j*math.tau/5
        # Tapered leaf polygon, extruded across the rotor plane (local Y).
        verts=[(-.14*k,0,.08*k),(-.22*k,0,.78*k),(-.34*k,0,1.9*k),(.02*k,0,2.08*k),(.16*k,0,1.0*k),(.14*k,0,.08*k),
               (-.14*k,.07*k,.08*k),(-.22*k,.07*k,.78*k),(-.34*k,.07*k,1.9*k),(.02*k,.07*k,2.08*k),(.16*k,.07*k,1.0*k),(.14*k,.07*k,.08*k)]
        faces=[(0,1,2,3,4,5),(11,10,9,8,7,6),(0,6,7,1),(1,7,8,2),(2,8,9,3),(3,9,10,4),(4,10,11,5),(5,11,6,0)]
        mesh=bpy.data.meshes.new(f'AGRI five-leaf blade geometry {j+1}'); mesh.from_pydata(verts,[],faces); mesh.materials.append(gold)
        blade=bpy.data.objects.new(f'AGRI Windmill {i} · blade {j+1}',mesh); agri.objects.link(blade); blade.parent=rotor; blade.rotation_euler.y=a
        bevel=blade.modifiers.new('Rounded blade edge','BEVEL'); bevel.width=.035*k; bevel.segments=3
    hub=cylinder(f'AGRI Windmill {i} · hub',(0,0,0),.27*k,.2*k,cyan,20); hub.parent=rotor; hub.location=(0,-.08*k,0); hub.rotation_euler.x=math.pi/2
    ring=torus(f'AGRI Windmill {i} · hub ring',(0,0,0),.31*k,.045*k,pearl); ring.parent=rotor; ring.location=(0,-.19*k,0); ring.rotation_euler.x=math.pi/2
    driver=rotor.driver_add('rotation_euler',1).driver; driver.expression=f'{spec["speed"]:.5f}*frame/24'

def greenhouse(spec, i):
    px,py,k=spec['x'],-spec['z'],spec['scale']
    cube(f'AGRI Greenhouse {i} · foundation',(px,py,.12*k),(5.8*k,3.2*k,.22*k),shell,.22)
    verts=[]; faces=[]; rings=10; segments=32
    for r in range(rings+1):
        a=(math.pi/2)*r/rings
        for j in range(segments):
            t=math.tau*j/segments
            verts.append((px+3*k*math.cos(a)*math.cos(t),py+1.62*k*math.cos(a)*math.sin(t),.23*k+1.58*k*math.sin(a)))
    for r in range(rings):
        for j in range(segments):
            a=r*segments+j; b=r*segments+(j+1)%segments
            faces.append((a,b,b+segments,a+segments))
    mesh=bpy.data.meshes.new(f'AGRI Greenhouse {i} · upper dome geometry'); mesh.from_pydata(verts,[],faces); mesh.materials.append(glass)
    dome=bpy.data.objects.new(f'AGRI Greenhouse {i} · ice shell',mesh); agri.objects.link(dome); dome['asset_role']='agriculture'
    solid=dome.modifiers.new('Glass skin thickness','SOLIDIFY'); solid.thickness=.035*k
    for j in range(-2,3):
        x=px+j*.74*k
        rib=cylinder(f'AGRI Greenhouse {i} · frame rib {j+3}',(x,py,1.02*k),.035*k,2.7*k,pearl,8); rib.rotation_euler.y=j*.27
    for h in (.58,1.02,1.42):
        hoop=torus(f'AGRI Greenhouse {i} · crown hoop {h}',(px,py,h*k),1.5*k,.025*k,gold); hoop.scale=(1.78,1,1)
    cube(f'AGRI Greenhouse {i} · cyan sign',(px,py-1.62*k,.52*k),(4.35*k,.045*k,.06*k),cyan,.015)

for i,(px,gz) in enumerate([(x,z) for z in layout['plots']['z'] for x in layout['plots']['x']],1): plot(px,gz,i)
crop_object,crop_count=crop_mesh()
# One raised, edged farm plinth joins the individual pads and keeps the installation visibly grounded.
cube('AGRI Farm foundation · raised monolithic plinth',(0,25,-.18),(38,35,.36),shell,.28)
for py in (7.6,42.4): cube('AGRI Farm foundation · gold end inlay',(0,py,.015),(37,.055,.035),gold,.015)
for px in (-18.9,18.9): cube('AGRI Farm foundation · cyan side inlay',(px,25,.015),(.055,34,.035),cyan,.015)
cz=-(layout['canal']['zStart']+layout['canal']['zEnd'])/2
cube('AGRI Irrigation canal',(0,cz,.15),(layout['canal']['width'],abs(layout['canal']['zEnd']-layout['canal']['zStart']),.1),glass,.12)
for i,gz in enumerate(layout['bridges'],1):
    py=-gz; cube(f'AGRI Canal bridge {i} · deck',(0,py,.28),(8.2,.8,.22),pearl,.12)
    for px in (-3.6,3.6): cube(f'AGRI Canal bridge {i} · rail',(px,py,.51),(.08,.95,.34),gold,.035)
for i,spec in enumerate(layout['windmills'],1): windmill(spec,i)
for i,spec in enumerate(layout['greenhouses'],1): greenhouse(spec,i)

# Give the Blender review the same readable landscape context as the game.
# The authored house remains on its own water terrace, while this low matte
# meadow catches the farm shadows and prevents an isolated navy void.
cube('AGRI Review environment meadow',(0,25,-.42),(150,96,.18),field,.35)

scene['agriculture_revision']=layout['revision']; scene['agriculture_style']='ice-blue glass / champagne filigree / cyan wayfinding'
scene['agriculture_source']=str(layout_path); scene['agriculture_source_blend']=str(input_blend_path)
# Wide, elevated three-quarter view preserves the original house objects while making the full farm legible.
cam=bpy.data.objects.get('01  Crystal Terrace') or scene.camera
if cam:
    cam.location=(58,-38,48); target=Vector((0,14,3)); cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=42
scene.camera=cam
scene.render.engine='BLENDER_EEVEE'; scene.render.resolution_x=1600; scene.render.resolution_y=1000; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.filepath=str(out_dir/'farm-overview.png')
blend_path=out_dir/'future-courtyard.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
scene.frame_set(1); bpy.ops.render.render(write_still=True)
rotors=[o for o in agri.objects if o.get('windmill')]
before=[o.matrix_world.copy() for o in rotors]; scene.frame_set(19); after=[o.matrix_world.copy() for o in rotors]
animated=sum(1 for a,b in zip(before,after) if (a.translation-b.translation).length<1e-5 and abs(a.to_euler().y-b.to_euler().y)>.05)
report={'blend':str(blend_path),'render':str(out_dir/'farm-overview.png'),'source':str(input_blend_path),'layout':str(layout_path),'objects':len(agri.objects),'cropObjects':1,'cropInstances':crop_count,'windmills':len(rotors),'animatedRotors':animated,'fields':sum(1 for o in agri.objects if '· lawn' in o.name),'greenhouses':sum(1 for o in agri.objects if '· ice shell' in o.name),'frameCheck':[1,19]}
(out_dir/'farm-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print('AGRI_AUDIT '+json.dumps(report,ensure_ascii=False),flush=True)
