"""Render the app's art with Blender (headless).

Usage:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P make_assets.py -- <outdir> <asset>
asset: owl_a | owl_b | owl_happy | flower_pink | flower_orange | flower_purple | flower_blue | star | garden | icon
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, ASSET = argv[0], argv[1]


# ---------------------------------------------------------------- helpers
def lin(hexstr):
    h = hexstr.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup(w, h, transparent=True, samples=64, world=('#cfe8ff', 0.55)):
    sc = bpy.context.scene
    for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            sc.render.engine = eng
            break
        except TypeError:
            pass
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    try:
        sc.eevee.taa_render_samples = samples
    except Exception:
        pass
    for attr, val in (('use_raytracing', True), ('use_gtao', True), ('use_soft_shadows', True)):
        try:
            setattr(sc.eevee, attr, val)
        except Exception:
            pass
    wd = bpy.data.worlds.new('W')
    wd.use_nodes = True
    bg = wd.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*lin(world[0]), 1)
    bg.inputs[1].default_value = world[1]
    sc.world = wd


def mat(name, color, rough=0.45, alpha=1.0, metal=0.0, sheen=0.0, emit=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    col = lin(color) if isinstance(color, str) else color
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.15
    if emit:
        b.inputs['Emission Color'].default_value = (*col, 1)
        b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        for a, v in (('surface_render_method', 'BLENDED'), ('blend_method', 'BLEND')):
            try:
                setattr(m, a, v)
                break
            except Exception:
                pass
    return m


def emission_mat(name, color, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value = (*lin(color), 1)
    e.inputs[1].default_value = strength
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def gradient_mat(name, stops, axis='Y', strength=1.0):
    """Emission gradient along generated coords. stops: [(pos, '#hex'), ...]"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    e = nt.nodes.new('ShaderNodeEmission')
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs[axis], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], e.inputs[0])
    nt.links.new(e.outputs[0], o.inputs[0])
    e.inputs[1].default_value = strength
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = stops[0][0], (*lin(stops[0][1]), 1)
    els[1].position, els[1].color = stops[-1][0], (*lin(stops[-1][1]), 1)
    for p, c in stops[1:-1]:
        el = els.new(p)
        el.color = (*lin(c), 1)
    return m


def stripe_mat(name, c1, c2, freq=9.0, cut=0.6):
    """Bee stripes along the object's local X axis."""
    m = mat(name, c1, rough=0.5, sheen=0.4)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = freq
    sn = nt.nodes.new('ShaderNodeMath'); sn.operation = 'SINE'
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = -1; mr.inputs['From Max'].default_value = 1
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'EASE'
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = cut - 0.02, (*lin(c1), 1)
    els[1].position, els[1].color = cut + 0.02, (*lin(c2), 1)
    nt.links.new(tc.outputs['Object'], sep.inputs[0])
    nt.links.new(sep.outputs['X'], mul.inputs[0])
    nt.links.new(mul.outputs[0], sn.inputs[0])
    nt.links.new(sn.outputs[0], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs['Base Color'])
    return m


def sphere(name, loc, scale, m, seg=64, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.shade_smooth()
    o.data.materials.append(m)
    return o


def tube(name, pts, radius, m, nurbs=True):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 8
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS' if nurbs else 'POLY')
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q, 1)
    if nurbs:
        sp.use_endpoint_u = True
        sp.order_u = min(4, len(pts))
        sp.resolution_u = 24
    o = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(m)
    return o


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def camera(loc, target, ortho=None, lens=50):
    cd = bpy.data.cameras.new('Cam')
    if ortho:
        cd.type = 'ORTHO'
        cd.ortho_scale = ortho
    else:
        cd.lens = lens
    c = bpy.data.objects.new('Cam', cd)
    bpy.context.collection.objects.link(c)
    c.location = loc
    look_at(c, target)
    bpy.context.scene.camera = c
    return c


def light(kind, loc, energy, size=4.0, target=(0, 0, 0), color='#ffffff'):
    ld = bpy.data.lights.new('L', kind)
    ld.energy = energy
    ld.color = lin(color)
    if kind == 'AREA':
        ld.size = size
    elif kind == 'SUN':
        ld.angle = math.radians(8)
    o = bpy.data.objects.new('L', ld)
    bpy.context.collection.objects.link(o)
    o.location = loc
    look_at(o, target)
    return o


def studio(scale=1.0, warm=True):
    light('AREA', (3 * scale, -5 * scale, 5 * scale), 650 * scale * scale, size=6 * scale, color='#fff4e0' if warm else '#ffffff')
    light('AREA', (-5 * scale, -3 * scale, 1.5 * scale), 260 * scale * scale, size=6 * scale, color='#dceeff')
    light('AREA', (-2 * scale, 5 * scale, 4 * scale), 600 * scale * scale, size=4 * scale, color='#ffffff')


def render(name):
    bpy.context.scene.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- the owl (mascot)
TEAL, CREAM, ORANGE, INK = '#4fa3a5', '#fff1d6', '#ff9a3c', '#2e2a45'


def build_pencil(base, tip_dir, length=1.15):
    """A small pencil from base (eraser end) toward tip_dir."""
    d = Vector(tip_dir).normalized()
    q = d.to_track_quat('Z', 'Y').to_euler()
    parts = [  # (start, end, radius1, radius2, color, verts)
        (0.00, 0.12, 0.10, 0.10, '#ff8fa8', 24),   # eraser
        (0.12, 0.20, 0.105, 0.105, '#c9ced6', 24), # metal band
        (0.20, 0.86, 0.10, 0.10, '#ffc93a', 6),    # body
        (0.86, 1.04, 0.10, 0.035, '#f3cf9c', 24),  # wood
        (1.04, 1.12, 0.035, 0.0, '#3a3550', 24),   # graphite
    ]
    for a, b, r1, r2, col, nv in parts:
        L = (b - a) * length
        c = Vector(base) + d * ((a + b) / 2 * length)
        bpy.ops.mesh.primitive_cone_add(vertices=nv, radius1=r1, radius2=r2, depth=L, location=c, rotation=q)
        o = bpy.context.object
        if nv > 6:
            bpy.ops.object.shade_smooth()
        o.data.materials.append(mat('pc', col, rough=0.4, metal=0.6 if col == '#c9ced6' else 0.0))


def build_owl(pose='a', origin=(0, 0, 0)):
    """pose: 'a' wings down, 'b' left wing waving, 'happy' eyes closed + wing up."""
    O = Vector(origin)
    body_m = mat('body', TEAL, rough=0.55, sheen=0.7)
    belly_m = mat('belly', CREAM, rough=0.6, sheen=0.5)
    ring_m = mat('ring', '#e6f5f2', rough=0.5)
    white = mat('white', '#ffffff', rough=0.2, coat=0.7)
    black = mat('pupil', '#221d36', rough=0.15, coat=1.0)
    shine = emission_mat('shine', '#ffffff', 3.0)
    beak_m = mat('beak', ORANGE, rough=0.35, coat=0.5)
    cheek = mat('cheek', '#ff9fb4', rough=0.6)
    ink = mat('ink', INK, rough=0.4)

    sphere('body', O + Vector((0, 0, 0)), (0.95, 0.85, 1.05), body_m)
    sphere('belly', O + Vector((0, -0.42, -0.28)), (0.62, 0.46, 0.66), belly_m)
    # little feather marks on the belly
    for (x, z) in ((-0.2, -0.15), (0.2, -0.15), (0, -0.42), (-0.25, -0.6), (0.25, -0.6)):
        pts = []
        for i in range(7):
            a = math.pi * (0.15 + 0.7 * i / 6)
            pts.append((x + 0.1 * math.cos(a), -0.9, z - 0.06 * math.sin(a)))
        o = tube('mark', pts, 0.022, mat('mk', '#e8c9a0', rough=0.6))
        # push onto belly surface
        for pnt in o.data.splines[0].points:
            v = Vector(pnt.co[:3]) - Vector((0, -0.42, -0.28))
            v = Vector((v.x / 0.62, v.y / 0.46, v.z / 0.66))
            v = v.normalized() * 1.01
            v = Vector((v.x * 0.62, v.y * 0.46, v.z * 0.66)) + Vector((0, -0.42, -0.28))
            pnt.co = (*v, 1)
        o.location = O

    for s in (-1, 1):
        sphere('ring', O + Vector((s * 0.36, -0.7, 0.42)), (0.34, 0.14, 0.34), ring_m)
        if pose == 'happy':
            pts = [(s * 0.36 + 0.15 * math.cos(math.pi * i / 8), -0.86, 0.40 + 0.11 * math.sin(math.pi * i / 8)) for i in range(9)]
            o = tube('eye', pts, 0.04, ink)
            o.location = O
        else:
            sphere('eyeW', O + Vector((s * 0.36, -0.76, 0.44)), (0.25, 0.25, 0.25), white)
            pp = O + Vector((s * 0.34, -0.93, 0.41))
            sphere('pupil', pp, (0.185, 0.12, 0.2), black)
            sphere('shine', pp + Vector((-0.06, -0.11, 0.07)), (0.055, 0.055, 0.055), shine, seg=24)
            sphere('shine2', pp + Vector((0.05, -0.11, -0.06)), (0.025, 0.025, 0.025), shine, seg=16)
        c = sphere('cheek', O + Vector((s * 0.55, -0.68, 0.08)), (0.1, 0.05, 0.07), cheek)
        # ear tufts
        bpy.ops.mesh.primitive_cone_add(radius1=0.2, depth=0.5, location=O + Vector((s * 0.5, 0.02, 0.98)),
                                        rotation=(0, s * math.radians(28), 0))
        bpy.ops.object.shade_smooth()
        bpy.context.object.data.materials.append(body_m)
        # feet
        sphere('foot', O + Vector((s * 0.32, -0.42, -1.02)), (0.21, 0.2, 0.08), beak_m)

    bpy.ops.mesh.primitive_cone_add(radius1=0.11, depth=0.28, location=O + Vector((0, -0.93, 0.2)),
                                    rotation=(math.radians(150), 0, 0))
    bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(beak_m)

    # wings: right wing (+x) holds the pencil; left wing (-x) waves in poses b/happy
    sphere('wingR', O + Vector((0.86, -0.1, -0.08)), (0.2, 0.45, 0.6), body_m, rot=(math.radians(-10), math.radians(-18), 0))
    if pose == 'a':
        sphere('wingL', O + Vector((-0.86, -0.1, -0.08)), (0.2, 0.45, 0.6), body_m, rot=(math.radians(-10), math.radians(18), 0))
    else:
        sphere('wingL', O + Vector((-1.12, -0.05, 0.42)), (0.2, 0.42, 0.6), body_m, rot=(0, math.radians(-55), 0))
    build_pencil(O + Vector((1.02, -0.66, 0.6)), (-0.32, -0.12, -1.0), 1.15)


def asset_owl(kind):
    reset()
    setup(1000, 1000, transparent=True, samples=160)
    build_owl({'owl_a': 'a', 'owl_b': 'b', 'owl_happy': 'happy'}[kind])
    studio()
    cam = camera((2.2, -9.5, 2.0), (0.05, 0, 0.0), ortho=3.3)
    from bpy_extras.object_utils import world_to_camera_view
    tip = Vector((1.02, -0.66, 0.6)) + Vector((-0.32, -0.12, -1.0)).normalized() * (1.12 * 1.15)
    bpy.context.view_layer.update()
    v = world_to_camera_view(bpy.context.scene, cam, tip)
    print('PENCIL_TIP', round(v.x, 4), round(1 - v.y, 4))
    render(kind)


# ---------------------------------------------------------------- flower
def build_flower(color, origin=(0, 0, 0), s=1.0):
    O = Vector(origin)
    pet = mat('petal', color, rough=0.55, sheen=0.6)
    mid = mat('mid', '#ffc93a', rough=0.6)
    for i in range(5):
        a = math.radians(90 + i * 72)
        p = O + Vector((math.cos(a) * 0.58, 0.06, math.sin(a) * 0.58)) * s
        sphere('pet', p, (0.5 * s, 0.13 * s, 0.34 * s), pet, rot=(0, -a, 0))
    sphere('mid', O + Vector((0, -0.08, 0)) * s, (0.36 * s, 0.2 * s, 0.36 * s), mid)


def asset_flower(kind):
    reset()
    setup(320, 320, transparent=True, samples=64)
    color = {'flower_pink': '#ff7aa2', 'flower_orange': '#ff9a3c', 'flower_purple': '#b67cf2', 'flower_blue': '#4fb6ff'}[kind]
    build_flower(color)
    studio(0.6)
    camera((0.6, -8, 1.6), (0, 0, 0), ortho=2.6)
    render(kind)


# ---------------------------------------------------------------- star
def build_star(origin=(0, 0, 0), s=1.0, color='#ffc22e'):
    me = bpy.data.meshes.new('star')
    bm = bmesh.new()
    ctr = bm.verts.new((0, 0, 0))
    ring = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        r = 1.0 if i % 2 == 0 else 0.46
        ring.append(bm.verts.new((math.cos(a) * r, 0, math.sin(a) * r)))
    for i in range(10):
        bm.faces.new((ctr, ring[i], ring[(i + 1) % 10]))
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('star', me)
    bpy.context.collection.objects.link(o)
    o.location = origin
    o.scale = (s, s, s)
    sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.32; sol.offset = 0
    bev = o.modifiers.new('bev', 'BEVEL'); bev.width = 0.09; bev.segments = 5; bev.limit_method = 'ANGLE'
    o.data.materials.append(mat('gold', color, rough=0.28, metal=0.35, coat=0.8))
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def asset_star():
    reset()
    setup(320, 320, transparent=True, samples=64)
    st = build_star()
    st.rotation_euler = (math.radians(12), 0, math.radians(-14))
    studio(0.6)
    camera((0, -8, 0.8), (0, 0, 0), ortho=2.4)
    render('star')


# ---------------------------------------------------------------- garden backdrop
def tree(loc, s, leaf):
    trunk_m = mat('trunk', '#a8724a', rough=0.7)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.18 * s, depth=1.6 * s, location=Vector(loc) + Vector((0, 0, 0.8 * s)))
    bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(trunk_m)
    m = mat('leaf', leaf, rough=0.65, sheen=0.5)
    sphere('crown', Vector(loc) + Vector((0, 0, 2.1 * s)), (1.05 * s, 1.0 * s, 1.1 * s), m)
    sphere('crown2', Vector(loc) + Vector((0.6 * s, -0.2 * s, 1.75 * s)), (0.7 * s, 0.7 * s, 0.7 * s), m)
    sphere('crown3', Vector(loc) + Vector((-0.6 * s, -0.25 * s, 1.8 * s)), (0.65 * s, 0.65 * s, 0.65 * s), m)


def cloud(loc, s):
    m = mat('cloud', '#ffffff', rough=0.9, sheen=0.3)
    for dx, dz, r in ((0, 0, 1.0), (1.1, -0.25, 0.75), (-1.1, -0.3, 0.7), (0.5, 0.45, 0.7), (-0.5, 0.3, 0.6)):
        sphere('cl', Vector(loc) + Vector((dx * s, 0, dz * s)), (r * s, r * s * 0.8, r * s * 0.85), m, seg=32)


def asset_garden():
    reset()
    setup(2400, 1350, transparent=False, samples=64, world=('#d6ecff', 0.9))
    # sky
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 60, 12), rotation=(math.pi / 2, 0, 0))
    sky = bpy.context.object
    sky.scale = (220, 90, 1)
    sky.data.materials.append(gradient_mat('sky', [(0.0, '#fff7e6'), (0.45, '#d9f0ff'), (0.75, '#9fd6ff'), (1.0, '#7cc4f5')], 'Y', 1.0))
    # sun
    sphere('sun', (26, 55, 26), (5, 1, 5), emission_mat('sunm', '#fff1a8', 2.0))
    # hills (back to front)
    hills = [((-30, 40, -12), (34, 12, 15), '#8fcf6e'), ((22, 36, -13), (36, 12, 15.5), '#9ad677'),
             ((-14, 22, -10), (24, 10, 11.2), '#76c25a'), ((18, 18, -9.5), (22, 9, 10.3), '#6cb852'),
             ((0, 6, -9), (40, 8, 9.2), '#5fae47')]
    for loc, sc, col in hills:
        sphere('hill', loc, sc, mat('h', col, rough=0.8, sheen=0.6))
    # trees
    tree((-26, 30, 2.2), 1.6, '#4fa83e')
    tree((-21, 33, 2.4), 1.2, '#5cb648')
    tree((25, 27, 2.2), 1.5, '#4fa83e')
    tree((30.5, 31, 1.6), 1.1, '#62bb4b')
    # clouds
    cloud((-22, 45, 18), 2.6)
    cloud((10, 50, 22), 2.0)
    cloud((32, 46, 13), 1.6)
    # flowers on the front hill
    cols = ['#ff7aa2', '#ff9a3c', '#b67cf2', '#4fb6ff', '#ffffff']
    import random
    random.seed(7)
    for i in range(70):
        x = random.uniform(-34, 34)
        if abs(x) < 9 and random.random() < 0.7:
            continue
        y = random.uniform(0, 4)
        # height of the front hill surface at (x, y)
        hx, hy, hz = 0, 6, -9
        sx, sy, sz = 40, 8, 9.2
        k = 1 - ((x - hx) / sx) ** 2 - ((y - hy) / sy) ** 2
        if k <= 0:
            continue
        z = hz + sz * math.sqrt(k)
        s = random.uniform(0.28, 0.45)
        build_flower(random.choice(cols), origin=(x, y - 0.3, z + 0.15), s=s)
    light('SUN', (10, -10, 20), 3.2, target=(0, 10, 0), color='#fff2dc')
    light('AREA', (-20, -20, 10), 3000, size=30, target=(0, 10, 0), color='#e6f2ff')
    camera((0, -24, 1.2), (0, 20, 3.2), lens=30)
    render('garden')


# ---------------------------------------------------------------- app icon
def asset_icon():
    reset()
    setup(1024, 1024, transparent=False, samples=96, world=('#d6ecff', 0.7))
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 6, 0), rotation=(math.pi / 2, 0, 0))
    bg = bpy.context.object
    bg.scale = (14, 14, 1)
    bg.data.materials.append(gradient_mat('bgm', [(0.0, '#fff4dc'), (0.5, '#d4efff'), (1.0, '#8fd0ff')], 'Y', 1.0))
    sphere('hill', (0, 1.5, -4.6), (5.5, 2.0, 2.6), mat('h1', '#7cc65a', rough=0.8, sheen=0.5))
    path_m = mat('path', '#ff8a3d', rough=0.35, coat=0.6)
    pts = [(-2.2, 1.0, -1.7), (-2.3, 1.0, 0.6), (-1.0, 1.0, 2.3), (1.0, 1.0, 2.3), (2.3, 1.0, 0.8)]
    tube('path', pts, 0.3, path_m)
    sphere('start', (-2.2, 0.85, -1.75), (0.45, 0.45, 0.45), mat('go', '#2fbf71', rough=0.35, coat=0.6))
    for (x, z) in ((2.45, 0.1), (2.5, -0.5), (2.5, -1.1)):
        sphere('dot', (x, 1.0, z), (0.12, 0.12, 0.12), mat('d', '#ffffff', rough=0.4))
    build_owl('a', origin=(0.0, -0.3, -0.75))
    studio(1.1)
    camera((1.0, -12, 0.9), (0, 0, 0.05), ortho=6.0)
    render('icon')


if ASSET.startswith('owl'):
    asset_owl(ASSET)
elif ASSET.startswith('flower'):
    asset_flower(ASSET)
elif ASSET == 'star':
    asset_star()
elif ASSET == 'garden':
    asset_garden()
elif ASSET == 'icon':
    asset_icon()
