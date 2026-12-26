import bpy, os, json, math, time
from mathutils import Vector
ROOT = r'D:/Projects/univee-remake2'
BLEND = os.path.join(ROOT, 'assets', 'combat', 'future-courtyard.blend')
OUT = os.path.join(ROOT, '.cache')
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=BLEND)

def mat(name, color, metallic=0.0, rough=0.4, emission=None, strength=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF') or m.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
    bs.inputs['Base Color'].default_value = (*color, 1)
    bs.inputs['Metallic'].default_value = metallic
    bs.inputs['Roughness'].default_value = rough
    if emission:
        bs.inputs['Emission Color'].default_value = (*emission, 1)
        bs.inputs['Emission Strength'].default_value = strength
    return m

ivory = mat('Interior_Ivory', (0.38, 0.46, 0.50), 0.12, 0.30)
graphite = mat('Interior_Graphite', (0.008, 0.014, 0.022), 0.72, 0.24)
glass = mat('Interior_DarkGlass', (0.008, 0.03, 0.055), 0.46, 0.12, (0.0, 0.08, 0.14), 0.35)
cyan = mat('Interior_EnergyCyan', (0.005, 0.18, 0.24), 0.15, 0.18, (0.02, 0.55, 0.72), 3.2)
amber = mat('Interior_SafetyAmber', (0.56, 0.11, 0.015), 0.1, 0.22, (0.9, 0.12, 0.015), 2.2)
green = mat('Interior_LifeGreen', (0.08, 0.42, 0.18), 0.0, 0.5, (0.03, 0.35, 0.1), 1.2)
warm = mat('Interior_WarmWhite', (0.52, 0.24, 0.06), 0.0, 0.28, (0.85, 0.18, 0.03), 1.0)

def finish(o, material, bevel=0.05):
    o.data.materials.append(material)
    if bevel:
        mod = o.modifiers.new('Soft_edge', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
    return o

def cube(name, loc, scale, material, bevel=0.05):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, material, bevel)

def cyl(name, loc, radius, depth, material, verts=32, bevel=0.04):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc)
    o = bpy.context.object
    o.name = name
    return finish(o, material, bevel)

def torus(name, loc, major, minor, material, rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=48, minor_segments=12, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    return finish(o, material, 0.02)

def beam(name, a, b, width, material):
    a, b = Vector(a), Vector(b)
    v = b - a
    o = cube(name, (a+b)/2, (width, width, v.length/2), material, 0.025)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0,0,1)).rotation_difference(v.normalized())
    return o

def look(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z','Y').to_euler()

# Habitation deck inside the landed starship. The proportions follow the exterior shell.
for o in list(bpy.data.objects):
    if o.name.startswith(('Interior_', 'HabDeck_', 'LifeSupport_', 'HabLight_', 'InteriorCamera', 'InteriorLight')):
        bpy.data.objects.remove(o, do_unlink=True)

# room envelope and floor
cube('Interior_Floor', (0, -0.2, 0.32), (4.65, 3.2, 0.10), graphite, 0.08)
cube('Interior_Floor_Inlay', (0, -0.15, 0.45), (3.55, 0.04, 0.025), cyan, 0.01)
cube('Interior_BackBulkhead', (0, 2.85, 2.55), (4.55, 0.12, 2.15), ivory, 0.10)
cube('Interior_LeftBulkhead', (-4.55, -0.1, 2.55), (0.12, 3.0, 2.15), ivory, 0.10)
cube('Interior_RightBulkhead', (4.55, -0.1, 2.55), (0.12, 3.0, 2.15), ivory, 0.10)
cube('Interior_CeilingSpine', (0, -0.05, 4.72), (3.75, 2.75, 0.10), graphite, 0.06)
for x in (-3.2, -1.6, 1.6, 3.2):
    beam('Interior_Ceiling_Rib', (x, -2.75, 4.56), (x, 2.55, 4.56), 0.055, ivory)
    cube('Interior_Ceiling_Light', (x, -0.1, 4.46), (0.07, 1.25, 0.025), cyan, 0.01)

# starship-style curved bulkhead and entry ring
torus('Interior_Entry_Ring', (0, -3.02, 2.55), 2.12, 0.12, ivory, rot=(math.radians(90),0,0))
torus('Interior_Entry_EnergyRing', (0, -3.07, 2.55), 1.88, 0.045, cyan, rot=(math.radians(90),0,0))
cube('Interior_Entry_Threshold', (0, -3.0, 0.53), (1.25, 0.16, 0.045), amber, 0.01)

# central command console with readable functional surfaces
cube('Interior_CommandConsole', (0, 1.1, 1.30), (1.35, 0.48, 0.85), graphite, 0.12)
cube('Interior_CommandConsole_Top', (0, 0.62, 2.02), (1.1, 0.08, 0.42), glass, 0.03)
cube('Interior_CommandConsole_CyanBand', (0, 0.53, 1.45), (1.05, 0.025, 0.04), cyan, 0.01)
cube('Interior_CommandConsole_AmberBand', (0, 0.54, 1.25), (0.82, 0.02, 0.025), amber, 0.01)
for x in (-0.78, 0.78):
    cyl('Interior_ConsoleKnob', (x, 0.62, 1.55), 0.07, 0.04, amber, 24, 0.01)

# life support spine and service pods
cube('LifeSupport_Spine', (3.35, 2.44, 2.55), (0.72, 0.12, 1.62), graphite, 0.08)
for z in (1.35, 2.0, 2.65, 3.3):
    cube('LifeSupport_CyanMeter', (3.35, 2.28, z), (0.48, 0.025, 0.045), cyan, 0.01)
    cube('LifeSupport_AmberMeter', (3.35, 2.26, z-0.18), (0.28, 0.02, 0.02), amber, 0.01)
for x in (-3.2, -1.95):
    cube('LifeSupport_ServicePod', (x, 2.25, 1.6), (0.48, 0.32, 0.95), ivory, 0.08)
    cube('LifeSupport_ServiceGlass', (x, 1.90, 1.85), (0.30, 0.025, 0.32), glass, 0.02)
    cube('LifeSupport_ServiceLight', (x, 1.86, 1.08), (0.22, 0.02, 0.025), cyan, 0.01)

# habitation furniture and bio-module
cube('HabDeck_Bench', (-2.05, -0.9, 1.0), (1.30, 0.45, 0.34), ivory, 0.12)
cube('HabDeck_BenchInset', (-2.05, -0.44, 1.12), (0.95, 0.025, 0.12), glass, 0.02)
cube('HabDeck_Table', (2.15, -0.55, 1.28), (0.90, 0.62, 0.08), ivory, 0.08)
for x in (1.45, 2.85):
    cyl('HabDeck_TableLeg', (x, -0.55, 0.78), 0.07, 0.85, graphite, 20, 0.02)
cyl('HabDeck_BioPlanter', (-3.25, -0.65, 0.86), 0.48, 0.42, graphite, 32, 0.04)
for i, x in enumerate((-3.48, -3.25, -3.02)):
    beam('HabDeck_BioLeaf', (x, -0.65, 1.06), (x + (i-1)*0.12, -0.65, 1.75 + i*0.10), 0.06, green)
    cyl('HabDeck_BioTip', (x + (i-1)*0.12, -0.65, 1.76 + i*0.10), 0.09, 0.20, cyan, 20, 0.02)

# window and a small docking view
cube('Interior_ViewPortFrame', (0, 2.70, 3.35), (2.25, 0.05, 0.60), graphite, 0.05)
cube('Interior_ViewPortGlass', (0, 2.64, 3.35), (1.92, 0.025, 0.38), glass, 0.02)
for x in (-1.35, 1.35):
    cube('Interior_ViewPortAmber', (x, 2.58, 3.35), (0.025, 0.02, 0.42), amber, 0.01)
    
# service lane and functional status beacons
cube('Interior_ServiceLane', (0, -1.88, 0.54), (2.3, 0.08, 0.025), amber, 0.01)
for x in (-3.65, 3.65):
    cyl('Interior_StatusBeacon', (x, -1.75, 2.0), 0.09, 0.42, cyan, 24, 0.02)
    torus('Interior_StatusRing', (x, -1.75, 2.24), 0.15, 0.025, amber)

# atmosphere inside the habitat
bpy.ops.object.light_add(type='AREA', location=(0, -0.2, 4.15))
key = bpy.context.object
key.name = 'InteriorLight_Key'
key.data.energy = 220
key.data.color = (0.36, 0.58, 1.0)
key.data.shape = 'RECTANGLE'
key.data.size = 5.5
look(key, (0, 0, 1.2))
bpy.ops.object.light_add(type='AREA', location=(-3.6, -1.0, 2.2))
fill = bpy.context.object
fill.name = 'InteriorLight_Fill'
fill.data.energy = 120
fill.data.color = (0.1, 0.85, 1.0)
fill.data.size = 2.5
look(fill, (0, 0.5, 1.4))
bpy.ops.object.light_add(type='AREA', location=(3.2, 2.2, 3.5))
warmL = bpy.context.object
warmL.name = 'InteriorLight_Warm'
warmL.data.energy = 90
warmL.data.color = (1.0, 0.22, 0.04)
warmL.data.size = 2.0
look(warmL, (0, 1.0, 1.5))



# Material pass: remove the plastic look with metallic response and micro surface breakup.
mat('Ceramic_Armor', (0.12, 0.18, 0.23), 0.78, 0.24)
mat('Ivory_Armor', (0.30, 0.39, 0.45), 0.86, 0.20)
mat('Graphite_Frame', (0.006, 0.012, 0.020), 0.90, 0.18)
mat('Graphite_Belly', (0.003, 0.008, 0.014), 0.92, 0.16)
mat('Safety_Orange', (0.38, 0.035, 0.006), 0.20, 0.26, (0.65, 0.025, 0.002), 0.7)
mat('Energy_Cyan', (0.003, 0.18, 0.24), 0.30, 0.16, (0.01, 0.58, 0.80), 3.4)

def micro_surface(material, scale=32.0, strength=0.10):
    if not material.use_nodes:
        material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    bs = nodes.get('Principled BSDF') or nodes.new('ShaderNodeBsdfPrincipled')
    noise = nodes.get(material.name + '_MicroNoise') or nodes.new('ShaderNodeTexNoise')
    noise.name = material.name + '_MicroNoise'
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 2.6
    noise.inputs['Roughness'].default_value = .58
    bump = nodes.get(material.name + '_MicroBump') or nodes.new('ShaderNodeBump')
    bump.name = material.name + '_MicroBump'
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = .06
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bs.inputs['Normal'])
    bs.inputs['Anisotropic'].default_value = .22
for material in (bpy.data.materials.get('Refined_Titanium'), bpy.data.materials.get('Refined_TitaniumLight'), bpy.data.materials.get('Refined_Panel'), bpy.data.materials.get('Ceramic_Armor'), bpy.data.materials.get('Ivory_Armor')):
    if material:
        micro_surface(material, 28.0, .075)

# Replace the old smooth toy-like shell with an angular hard-surface starship.
old_prefixes = ('Mothership_', 'Port_Hangar_Wing', 'Starboard_Hangar_Wing', 'Port_Wing_Belly', 'Starboard_Wing_Belly', 'Rear_Energy_Core', 'Central_Concentric_Ring', 'Symmetric_Energy_Ring', 'Armor_Spine', 'Mirrored_Hull_Rib', 'Wing_Light_Segment', 'Spine_Fin', 'Safety_Orange_Stripe', 'Wing_Heat_Vent')
for obj in bpy.data.objects:
    if obj.name.startswith(old_prefixes):
        obj.hide_render = True
for obj in list(bpy.data.objects):
    if obj.name.startswith('RefinedShip_'):
        bpy.data.objects.remove(obj, do_unlink=True)

titanium = mat('Refined_Titanium', (0.24, 0.31, 0.36), 0.92, 0.20)
titanium_light = mat('Refined_TitaniumLight', (0.46, 0.55, 0.59), 0.84, 0.18)
panel = mat('Refined_Panel', (0.008, 0.014, 0.022), 0.88, 0.18)
cockpit = mat('Refined_Cockpit', (0.005, 0.035, 0.065), 0.72, 0.08, (0.0, 0.08, 0.14), 0.45)
ship_cyan = mat('Refined_Cyan', (0.004, 0.22, 0.28), 0.2, 0.16, (0.02, 0.68, 0.88), 4.2)
ship_amber = mat('Refined_Amber', (0.50, 0.06, 0.008), 0.18, 0.22, (0.9, 0.08, 0.01), 1.7)

def prism(name, sections, z0, z1, material, bevel=0.08):
    verts = []
    for y, w in sections:
        verts.extend([(-w, y, z0), (w, y, z0), (w, y, z1), (-w, y, z1)])
    faces = []
    n = len(sections)
    faces.append((0, 1, 2, 3))
    faces.append(((n-1)*4+3, (n-1)*4+2, (n-1)*4+1, (n-1)*4))
    for i in range(n-1):
        a, b = i*4, (i+1)*4
        faces.extend([(a, b, b+1, a+1), (a+3, a+2, b+2, b+3), (a, a+3, b+3, b), (a+1, b+1, b+2, a+2)])
    mesh = bpy.data.meshes.new(name + '_Mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return finish(obj, material, bevel)

# Primary ship mass with a tapered nose and a raised dorsal spine.
prism('RefinedShip_CoreHull', [(-4.2,1.7),(-2.6,3.8),(1.8,4.9),(4.7,3.9),(6.2,2.5)], 7.30, 8.72, titanium, .12)
prism('RefinedShip_Keel', [(-3.4,1.35),(-1.4,3.0),(2.5,3.55),(5.5,2.15)], 6.78, 7.35, panel, .08)
prism('RefinedShip_DorsalSpine', [(-2.4,1.15),(-1.0,2.25),(1.4,2.30),(4.2,1.42)], 8.72, 9.22, titanium_light, .08)
prism('RefinedShip_CockpitGlass', [(-2.2,.95),(-1.1,1.75),(0.9,1.95),(2.2,1.25)], 9.17, 9.72, cockpit, .07)

# swept wings and graphite undersides
for side in (-1, 1):
    wing = cube('RefinedShip_Wing_' + str(side), (side*5.9, 1.5, 7.75), (3.55, 2.45, .36), titanium_light, .12)
    wing.rotation_euler = (0, math.radians(side * 7), math.radians(side * 5))
    belly = cube('RefinedShip_WingKeel_' + str(side), (side*5.8, 1.9, 7.20), (3.20, 2.05, .22), panel, .08)
    belly.rotation_euler = (0, math.radians(side * 7), math.radians(side * 5))
    tip = cube('RefinedShip_WingTip_' + str(side), (side*8.9, 1.75, 7.88), (1.0, 1.3, .16), titanium, .08)
    tip.rotation_euler = (0, math.radians(side * 11), math.radians(side * 7))
    stripe = cube('RefinedShip_WingSignal_' + str(side), (side*6.0, -0.62, 8.13), (1.45, .035, .035), ship_cyan, .01)
    stripe.rotation_euler.z = math.radians(side * 4)

# cockpit armour frame and front chevron
cube('RefinedShip_CockpitFrame', (0, -1.35, 8.95), (2.0, .15, .12), panel, .04)
cube('RefinedShip_NoseChevron', (0, -3.45, 8.03), (1.15, .05, .07), ship_amber, .02)
for side in (-1, 1):
    cube('RefinedShip_NoseLight_' + str(side), (side*1.28, -3.18, 8.18), (.34, .035, .035), ship_cyan, .01)

# engine nacelles with nested energy rings and dark exhaust mouths
for side in (-1, 1):
    cyl('RefinedShip_Engine_' + str(side), (side*4.45, 6.25, 7.05), .58, 2.25, panel, 40, .05).rotation_euler.x = math.radians(90)
    torus('RefinedShip_EngineRing_' + str(side), (side*4.45, 7.38, 7.05), .62, .07, ship_cyan, rot=(math.radians(90),0,0))
    torus('RefinedShip_EngineRing2_' + str(side), (side*4.45, 7.62, 7.05), .38, .04, ship_amber, rot=(math.radians(90),0,0))
    cyl('RefinedShip_Exhaust_' + str(side), (side*4.45, 7.82, 7.05), .34, .06, ship_cyan, 32, .01).rotation_euler.x = math.radians(90)

# disciplined panel seams and service glyphs
for y in (-1.2, .2, 1.7, 3.2):
    cube('RefinedShip_PanelSeam_' + str(y), (0, y, 8.76), (3.3, .018, .018), panel, .005)
for side in (-1, 1):
    for i in range(3):
        x = side * (2.6 + i * 1.05)
        cube('RefinedShip_PanelMark_' + str(side) + '_' + str(i), (x, 1.3 + i*.72, 8.80), (.46, .025, .025), ship_cyan, .005)

# a restrained dorsal communications blade
blade = cube('RefinedShip_CommBlade', (0, 4.8, 9.55), (.16, 1.15, .08), titanium, .04)
blade.rotation_euler.y = math.radians(12)


# Replace slab wings with swept, tapered hard-surface wings.
for obj in bpy.data.objects:
    if obj.name.startswith(('RefinedShip_Wing_', 'RefinedShip_WingKeel_', 'RefinedShip_WingTip_', 'RefinedShip_WingSignal_')):
        obj.hide_render = True

def swept_wing(name, side, material, z0, z1):
    xs = [1.6, 4.0, 7.4, 9.5]
    fronts = [-2.2, -1.4, .2, 1.6]
    backs = [3.2, 4.15, 4.45, 3.1]
    verts = []
    for x, f, b in zip(xs, fronts, backs):
        x *= side
        verts.extend([(x, f, z0), (x, b, z0), (x, b, z1), (x, f, z1)])
    faces = [(0,3,2,1), (12,13,14,15)]
    for i in range(3):
        a, b = i*4, (i+1)*4
        faces += [(a,a+1,b+1,b), (a+3,b+3,b+2,a+2), (a,a+3,b+3,b), (a+1,b+1,b+2,a+2)]
    mesh = bpy.data.meshes.new(name + '_Mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return finish(obj, material, .12)

for side in (-1, 1):
    swept_wing('RefinedShip_SweptWing_' + str(side), side, titanium_light, 7.36, 8.28)
    swept_wing('RefinedShip_SweptWingKeel_' + str(side), side, panel, 6.96, 7.34)
    for i, x in enumerate((4.2, 6.0, 7.8)):
        mark = cube('RefinedShip_SweptSignal_' + str(side) + '_' + str(i), (side*x, -.4 + i*.82, 8.34), (.34, .035, .025), ship_cyan, .008)
        mark.rotation_euler.z = math.radians(side * 5)


# Crystal glass and colored scattering pass.
violet = mat('Refined_Violet', (0.12, 0.015, 0.24), 0.25, 0.12, (0.32, 0.02, 0.72), 2.2)
crystal = mat('Refined_CrystalGlass', (0.008, 0.055, 0.11), 0.28, 0.045, (0.005, 0.12, 0.24), 0.65)
def crystal_finish(material, transmission=.58, ior=1.46):
    material.use_nodes = True
    bs = material.node_tree.nodes.get('Principled BSDF') or material.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
    socket = bs.inputs.get('Transmission Weight') or bs.inputs.get('Transmission')
    if socket:
        socket.default_value = transmission
    if bs.inputs.get('IOR'):
        bs.inputs['IOR'].default_value = ior
    if bs.inputs.get('Coat Weight'):
        bs.inputs['Coat Weight'].default_value = .55
    if bs.inputs.get('Coat Roughness'):
        bs.inputs['Coat Roughness'].default_value = .08
    bs.inputs['Roughness'].default_value = .055
crystal_finish(crystal, .72, 1.46)
crystal_finish(bpy.data.materials.get('Refined_Cockpit'), .48, 1.46)
crystal_finish(bpy.data.materials.get('Interior_DarkGlass'), .30, 1.42)

# Faceted canopy ribs catch the colored light without adding visual clutter.
for obj in list(bpy.data.objects):
    if obj.name.startswith('RefinedShip_Crystal'):
        bpy.data.objects.remove(obj, do_unlink=True)
for side in (-1, 1):
    facet = cube('RefinedShip_CrystalFacet_' + str(side), (side*1.35, -.10, 9.58), (.72, .62, .025), crystal, .025)
    facet.rotation_euler = (math.radians(13), math.radians(side*9), math.radians(side*4))
    strip = cube('RefinedShip_CrystalStrip_' + str(side), (side*2.12, .35, 9.42), (.04, .82, .018), violet, .01)
    strip.rotation_euler.y = math.radians(side*10)

for name, loc, color, energy, size, target in [
    ('Crystal_Cyan', (-4.0, -1.2, 11.0), (0.02, 0.45, 1.0), 180, 4.0, (0, 1, 8.6)),
    ('Crystal_Violet', (4.8, 0.8, 10.4), (0.46, 0.04, 1.0), 150, 3.0, (0, 1, 8.8)),
    ('Crystal_Amber', (0.0, -5.0, 8.6), (1.0, 0.12, 0.02), 120, 2.5, (0, 2, 7.5)),
]:
    bpy.ops.object.light_add(type='AREA', location=loc)
    light = bpy.context.object
    light.name = 'RefinedShip_' + name
    light.data.energy = energy
    light.data.color = color
    light.data.shape = 'DISK'
    light.data.size = size
    look(light, target)

# camera helpers and hero render
def make_camera(name, loc, target, lens=42):
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.object
    cam.name = name
    cam.data.lens = lens
    look(cam, target)
    return cam

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 1200
scene.render.resolution_y = 760
scene.render.resolution_percentage = 100
scene.world.color = (0.001, 0.003, 0.008)
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.image_settings.file_format = 'PNG'
hero = make_camera('InteriorCamera_Hero', (0, -6.6, 2.8), (0, 0.8, 2.1), 30)
scene.camera = hero
# isolate the habitation deck for a clean interior presentation
for obj in bpy.data.objects:
    obj.hide_render = not obj.name.startswith(('Interior_', 'LifeSupport_', 'HabDeck_', 'InteriorLight_'))
scene.render.filepath = os.path.join(OUT, 'future-base-interior-final.png')
bpy.ops.render.render(write_still=True)
for obj in bpy.data.objects:
    obj.hide_render = False

ext = make_camera('ExteriorCamera_Hero', (29, -38, 16), (0, 1.4, 6.0), 52)
for obj in bpy.data.objects:
    if obj.name.startswith(old_prefixes):
        obj.hide_render = True
scene.camera = ext
scene.render.filepath = os.path.join(OUT, 'future-base-hero-final.png')
bpy.ops.render.render(write_still=True)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)

# Export the same final exterior used by the web scene.
bpy.ops.object.select_all(action='DESELECT')
for obj in bpy.data.objects:
    if obj.type == 'MESH' and not obj.hide_render and not obj.name.startswith(('Interior_', 'LifeSupport_', 'HabDeck_')):
        obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'combat', 'future-courtyard.glb'), export_format='GLB', use_selection=True, export_apply=True, export_materials='EXPORT', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6)

report = {
    'status':'PASS',
    'blend':BLEND,
    'interior_preview':os.path.join(OUT,'future-base-interior-final.png'),
    'exterior_preview':os.path.join(OUT,'future-base-hero-final.png'),
    'objects':len([o for o in bpy.data.objects if o.type=='MESH']),
    'materials':len([m for m in bpy.data.materials]),
    'blender':bpy.app.version_string,
    'interior_features':['command console','life support spine','service pods','habitation bench','table','bio planter','viewport','status beacons']
}
with open(os.path.join(OUT,'future-courtyard-refine.json'),'w',encoding='utf-8') as f:
    json.dump(report,f,ensure_ascii=False,indent=2)
print(json.dumps(report,ensure_ascii=False))
