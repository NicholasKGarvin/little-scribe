"""Render the 26 letter-word pictures (apple ... zebra) in Little Scribe's toy style.

Usage:
  Blender -b --factory-startup -P make_words.py -- <outdir> <letter> [<letter> ...]
Each letter is rendered to <outdir>/word_<letter>.png (transparent, 480x480).
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys_argv = sys.argv[sys.argv.index('--') + 1:]
sys.argv = [sys.argv[0], '--', sys_argv[0], 'none']   # make_assets reads OUT/ASSET at import
import make_assets as M   # noqa: E402  (helpers: lin, setup, mat, sphere, tube, camera, studio, ...)

OUT, LETTERS = sys_argv[0], sys_argv[1:]
V = Vector
PI = math.pi
R = math.radians


# ---------------------------------------------------------------- small helpers
def prim(kind, loc, scale=(1, 1, 1), m=None, rot=(0, 0, 0), smooth=True, bevel=0.0, **kw):
    getattr(bpy.ops.mesh, f'primitive_{kind}_add')(location=loc, rotation=rot, **kw)
    o = bpy.context.object
    o.scale = scale
    if bevel:
        b = o.modifiers.new('bev', 'BEVEL'); b.width = bevel; b.segments = 4
    if smooth:
        bpy.ops.object.shade_smooth()
    if m:
        o.data.materials.append(m)
    return o


def cyl(loc, r, depth, m, rot=(0, 0, 0), bevel=0.0, verts=48):
    return prim('cylinder', loc, m=m, rot=rot, bevel=bevel, radius=r, depth=depth, vertices=verts)


def cone(loc, r1, r2, depth, m, rot=(0, 0, 0), verts=32):
    return prim('cone', loc, m=m, rot=rot, radius1=r1, radius2=r2, depth=depth, vertices=verts)


def torus(loc, R1, r2, m, rot=(0, 0, 0), scale=(1, 1, 1)):
    return prim('torus', loc, scale=scale, m=m, rot=rot, major_radius=R1, minor_radius=r2, major_segments=64, minor_segments=24)


def ball(name, loc, scale, m, rot=(0, 0, 0)):
    return M.sphere(name, V(loc), scale, m, rot=rot)


def radial_mat(name, colors):
    """Colored wedges around the object's Z axis (beach ball, umbrella)."""
    m = M.mat(name, colors[0], rough=0.35, coat=0.6)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'RADIAL'
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'
    els = ramp.color_ramp.elements
    n = len(colors) * 2
    els[0].position, els[0].color = 0.0, (*M.lin(colors[0]), 1)
    els[1].position, els[1].color = 1 / n, (*M.lin(colors[1 % len(colors)]), 1)
    for i in range(2, n):
        e = els.new(i / n); e.color = (*M.lin(colors[i % len(colors)]), 1)
    nt.links.new(tc.outputs['Object'], gr.inputs[0])
    nt.links.new(gr.outputs['Fac'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs['Base Color'])
    return m


def stripes_z(name, c1, c2, freq, cut=0.6, axis='Z'):
    m = M.stripe_mat(name, c1, c2, freq=freq, cut=cut)
    for n in m.node_tree.nodes:
        if n.type == 'SEPXYZ':
            link = n.outputs['X'].links[0]
            m.node_tree.links.new(n.outputs[axis], link.to_socket)
    return m


INK = '#2e2a45'


def face(c, r, spread=0.36, up=0.12, size=0.2, smile=True, cheeks=True, sleepy=False, fwd=(0, -1, 0)):
    """Friendly toy face on the front (-Y) of a sphere of radius r centred at c:
    big glossy dark eyes with two highlights, soft cheeks and a small smile."""
    c = V(c)
    eye_m = M.mat('fe', '#2a2140', rough=0.08, coat=1.0)
    shine = M.emission_mat('fs', '#ffffff', 4.0)
    ink = M.mat('fi', INK, rough=0.4)
    up = up - 0.06                       # eyes sit a touch lower: younger, friendlier
    spread = spread + 0.04
    er = size * r * 0.85                 # eye radius
    for s in (-1, 1):
        d = V((s * spread, -1, up)).normalized()
        if sleepy:
            p = c + d * r * 1.0
            pts = [tuple(p + V((0.12 * r * math.cos(PI * i / 8), 0, -0.06 * r * math.sin(PI * i / 8)))) for i in range(9)]
            M.tube('eye', pts, 0.022 * r / 0.5, ink)
            continue
        p = c + d * (r * 0.97)
        e = ball('eye', p, (er * 0.9, er * 0.55, er * 1.12), eye_m)
        e.rotation_euler = d.to_track_quat('-Y', 'Z').to_euler()
        front = p + d * er * 0.5
        ball('hl1', front + V((-0.32 * er, -0.02, 0.38 * er)), (er * 0.3,) * 3, shine)
        ball('hl2', front + V((0.28 * er, -0.02, -0.3 * er)), (er * 0.14,) * 3, shine)
        if cheeks:
            q = c + V((s * (spread + 0.2), -1, up - 0.3)).normalized() * r * 0.99
            ball('ck', q, (0.11 * r, 0.05 * r, 0.07 * r), M.mat('ckm', '#ff9fb4', rough=0.7))
    if smile:
        md = V((0, -1, up - 0.38)).normalized()
        mc = c + md * r
        pts = []
        for i in range(11):
            a = -1.15 + 2.3 * i / 10
            q = mc + V((0.13 * r * math.sin(a), 0, -0.06 * r * math.cos(a)))
            q = c + (q - c).normalized() * (r * 1.01)
            pts.append(tuple(q))
        M.tube('smile', pts, 0.022 * r / 0.5, ink)


# ---------------------------------------------------------------- the 26 pictures
def w_apple():
    red = M.mat('apple', '#ff4b4b', rough=0.25, coat=0.8)
    ball('apple', (0, 0, 0), (1, 0.95, 0.92), red)
    ball('apple2', (0, 0, 0.55), (0.35, 0.35, 0.18), M.mat('dimple', '#d93636', rough=0.3))
    cyl((0.05, 0, 1.0), 0.06, 0.45, M.mat('stem', '#7a4a2a', rough=0.7), rot=(0, R(12), 0))
    ball('leaf', (0.35, -0.05, 1.05), (0.32, 0.07, 0.16), M.mat('leaf', '#4fbf4a', rough=0.5, sheen=0.4), rot=(0, R(-30), 0))


def w_ball():
    m = radial_mat('beach', ['#ff4d6d', '#ffffff', '#ffc22e', '#ffffff', '#2fa7f0', '#ffffff'])
    b = ball('ball', (0, 0, 0), (1, 1, 1), m, rot=(R(55), R(10), R(20)))
    ball('cap', b.matrix_world @ V((0, 0, 1)) * 0.98, (0.18, 0.18, 0.18), M.mat('cap', '#ffffff', rough=0.3))


def critter_head(color, scale=(1, 0.9, 0.92)):
    return ball('head', (0, 0, 0), scale, M.mat('fur', color, rough=0.6, sheen=0.7))


def w_cat():
    fur = '#ffa64d'
    critter_head(fur)
    for s in (-1, 1):
        cone((s * 0.55, 0.05, 0.75), 0.3, 0.02, 0.6, M.mat('ear', fur, rough=0.6), rot=(0, R(s * 22), 0))
        cone((s * 0.55, -0.08, 0.72), 0.17, 0.01, 0.4, M.mat('earin', '#ffb6c8', rough=0.6), rot=(R(-8), R(s * 22), 0))
        ball('muz', (s * 0.15, -0.84, -0.22), (0.2, 0.14, 0.15), M.mat('muz', '#fff3e2', rough=0.6))
        for k in (-1, 1):
            M.tube('wh', [(s * 0.3, -0.85, -0.2 + k * 0.05), (s * 0.75, -0.75, -0.18 + k * 0.12)], 0.012, M.mat('whm', INK))
    face((0, 0, 0), 0.92, spread=0.38, up=0.18, smile=False)
    ball('nose', (0, -0.95, -0.1), (0.08, 0.05, 0.06), M.mat('nose', '#ff7a9c', rough=0.3))
    for s in (-1, 1):   # stripes on the forehead
        M.tube('st', [(s * 0.12, -0.6, 0.72), (s * 0.15, -0.72, 0.55)], 0.035, M.mat('stm', '#e07e25'))


def w_dog():
    fur = '#c98b55'
    critter_head(fur, (1, 0.92, 0.95))
    for s in (-1, 1):
        ball('ear', (s * 0.92, 0.05, 0.05), (0.26, 0.16, 0.62), M.mat('ear', '#7a4a2a', rough=0.6, sheen=0.5), rot=(0, R(s * 18), 0))
    ball('snout', (0, -0.78, -0.25), (0.42, 0.32, 0.3), M.mat('snout', '#fff0dc', rough=0.6))
    ball('nose', (0, -1.08, -0.14), (0.14, 0.09, 0.1), M.mat('nose', '#2b2233', rough=0.2, coat=1))
    ball('tongue', (0, -0.95, -0.5), (0.12, 0.06, 0.13), M.mat('tongue', '#ff7a9c', rough=0.4))
    face((0, 0, 0.05), 0.92, spread=0.38, up=0.3, smile=False, cheeks=False)
    ball('spot', (0.38, -0.6, 0.48), (0.22, 0.1, 0.2), M.mat('spot', '#9c6236', rough=0.6))


def w_egg():
    ball('egg', (0, 0, 0.25), (0.62, 0.62, 0.82), M.mat('egg', '#fff6e6', rough=0.3, coat=0.5))
    cyl((0, 0, -0.55), 0.48, 0.42, M.mat('cup', '#2fa7f0', rough=0.35, coat=0.6), bevel=0.06)
    cyl((0, 0, -0.85), 0.36, 0.2, M.mat('cup', '#2fa7f0', rough=0.35, coat=0.6), bevel=0.04)
    for a in range(0, 360, 60):
        ball('dot', (0.49 * math.cos(R(a)), 0.49 * math.sin(R(a)), -0.55), (0.05,) * 3, M.mat('wd', '#ffffff'))


def w_fish():
    body = M.mat('fish', '#ff8a3d', rough=0.3, coat=0.7)
    ball('body', (0, 0, 0), (1.05, 0.45, 0.72), body)
    for x in (-0.25, 0.2):
        ball('band', (x, 0, 0), (0.12, 0.47, 0.7), M.mat('band', '#ffffff', rough=0.3))
    cone((-1.15, 0, 0), 0.55, 0.05, 0.6, body, rot=(0, R(90), 0), verts=4).scale = (1, 0.3, 1)
    cone((0.05, 0, 0.72), 0.3, 0.02, 0.4, body, rot=(0, R(-20), 0)).scale = (1, 0.25, 1)
    face((0.62, 0.02, 0.12), 0.38, spread=0.0, up=0.15, size=0.42, smile=False, cheeks=False)
    M.tube('mouth', [(0.95, -0.25, -0.1), (1.0, -0.2, -0.16), (0.93, -0.22, -0.22)], 0.025, M.mat('i', INK))
    for i, (x, z, r) in enumerate(((1.35, 0.5, 0.1), (1.55, 0.85, 0.07), (1.4, 1.15, 0.05))):
        ball('bub', (x, 0, z), (r,) * 3, M.mat('bub', '#bfe8ff', rough=0.05, alpha=0.6, coat=1))


def w_goat():
    critter_head('#f2efe9', (0.85, 0.85, 1.0))
    ball('snout', (0, -0.55, -0.55), (0.42, 0.38, 0.32), M.mat('sn', '#e3ddd3', rough=0.6))
    for s in (-1, 1):
        ball('nost', (s * 0.12, -0.86, -0.5), (0.04, 0.02, 0.03), M.mat('n', INK))
        ball('ear', (s * 0.95, 0.05, 0.15), (0.38, 0.12, 0.15), M.mat('ear', '#e3ddd3', rough=0.6), rot=(0, R(-s * 15), 0))
        M.tube('horn', [(s * 0.3, 0.1, 0.8), (s * 0.45, 0.25, 1.15), (s * 0.7, 0.35, 1.25), (s * 0.85, 0.3, 1.05)], 0.09, M.mat('horn', '#c8a37a', rough=0.5))
    cone((0, -0.45, -0.98), 0.14, 0.02, 0.4, M.mat('beard', '#e3ddd3', rough=0.7), rot=(R(180), 0, 0))
    face((0, 0, 0.1), 0.85, spread=0.42, up=0.2, smile=False)


def w_hat():
    hat = M.mat('hat', '#2fa7f0', rough=0.45, sheen=0.6)
    cyl((0, 0, -0.35), 1.25, 0.1, hat, bevel=0.04)
    cyl((0, 0, 0.1), 0.62, 0.85, hat, bevel=0.12)
    cyl((0, 0, -0.18), 0.645, 0.22, M.mat('rib', '#ff4d6d', rough=0.4))
    ball('flower', (0.5, -0.4, -0.12), (0.17, 0.1, 0.17), M.mat('fl', '#ffc22e', rough=0.5))


def w_igloo():
    ice = M.mat('ice', '#f4fbff', rough=0.35, sheen=0.5)
    me = bpy.data.meshes.new('dome')
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=1.0)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.001], context='VERTS')
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('dome', me); bpy.context.collection.objects.link(o)
    o.location = (0, 0, -0.6); o.scale = (1.15, 1.15, 1.0); o.data.materials.append(ice)
    for p in o.data.polygons: p.use_smooth = True
    line = M.mat('line', '#b7d9ee', rough=0.5)
    for z in (0.25, 0.5, 0.75):
        rr = math.sqrt(1 - z * z)
        torus((0, 0, -0.6 + z), 1.15 * rr, 0.02, line)
    cyl((0, -0.95, -0.25), 0.4, 0.7, ice, rot=(R(90), 0, 0), bevel=0.05).scale = (1, 1, 1)
    cyl((0, -1.31, -0.3), 0.28, 0.02, M.mat('door', '#3a5f86', rough=0.6), rot=(R(90), 0, 0))
    cyl((0, 0, -0.65), 1.6, 0.1, M.mat('snow', '#ffffff', rough=0.6), bevel=0.04)


def w_jam():
    glass = M.mat('jam', '#c0265f', rough=0.12, coat=1.0)
    cyl((0, 0, -0.15), 0.72, 1.3, glass, bevel=0.12)
    cyl((0, 0, -0.15), 0.735, 0.55, M.mat('label', '#fff3dc', rough=0.6))
    cyl((0, 0, 0.62), 0.78, 0.26, radial_mat('lid', ['#ff4d6d', '#ffffff']), bevel=0.06)
    ball('berry', (0, -0.74, -0.15), (0.2, 0.08, 0.22), M.mat('st', '#ff4d6d', rough=0.4))
    ball('leafl', (0, -0.76, 0.06), (0.12, 0.05, 0.06), M.mat('lf', '#4fbf4a', rough=0.5))


def w_kite():
    me = bpy.data.meshes.new('kite')
    bm = bmesh.new()
    t, r, b, l, c = (bm.verts.new(v) for v in ((0, 0, 1.0), (0.7, 0, 0.15), (0, 0, -1.0), (-0.7, 0, 0.15), (0, 0, 0.15)))
    for tri in ((t, r, c), (r, b, c), (b, l, c), (l, t, c)):
        bm.faces.new(tri)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('kite', me); bpy.context.collection.objects.link(o)
    cols = [M.mat('k1', '#ff4d6d', rough=0.4, coat=0.5), M.mat('k2', '#ffc22e', rough=0.4, coat=0.5)]
    for m in cols: o.data.materials.append(m)
    for i, p in enumerate(o.data.polygons): p.material_index = i % 2
    sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.06
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = 0.02
    o.rotation_euler = (0, R(-18), 0); o.location = (0.15, 0, 0.25)
    pts = [(0.45, 0, -0.7), (0.2, 0, -1.0), (0.45, 0, -1.25), (0.15, 0, -1.5)]
    M.tube('tail', pts, 0.02, M.mat('str', INK))
    for (x, z), col in zip(((0.3, -0.95), (0.33, -1.25)), ('#2fa7f0', '#45bf4f')):
        ball('bow', (x, 0, z), (0.12, 0.05, 0.06), M.mat('bw', col))


def w_leaf():
    g = M.mat('leaf', '#45bf4f', rough=0.45, sheen=0.6)
    ball('leaf', (0, 0, 0.1), (0.62, 0.12, 1.05), g, rot=(0, R(-25), 0))
    M.tube('rib', [(0.4, -0.13, -0.75), (0.05, -0.13, 0.1), (-0.38, -0.11, 0.95)], 0.035, M.mat('rib', '#2f9a3a'))
    M.tube('stem', [(0.4, -0.05, -0.75), (0.5, -0.05, -1.05)], 0.05, M.mat('stem', '#7a4a2a'))


def w_moon():
    y = M.mat('moon', '#ffd84a', rough=0.4, emit=0.15)
    a = ball('moon', (0, 0, 0), (1, 0.6, 1), y)
    b = ball('cut', (0.55, -0.1, 0.35), (0.9, 1.2, 0.9), y)
    bm = a.modifiers.new('cut', 'BOOLEAN'); bm.operation = 'DIFFERENCE'; bm.object = b
    b.hide_render = True; b.hide_viewport = True
    face((-0.35, 0.05, -0.1), 0.55, spread=0.4, up=0.1, size=0.16, sleepy=True)
    for (x, z, r) in ((0.85, 0.9, 0.16), (1.1, 0.2, 0.1), (0.6, -0.75, 0.12)):
        st = M.build_star(origin=(x, 0, z), s=r, color='#ffc22e')


def w_nest():
    torus((0, 0, -0.3), 0.85, 0.38, M.mat('nest', '#a8724a', rough=0.8, sheen=0.4), scale=(1, 1, 0.75))
    straw = M.mat('straw', '#c99463', rough=0.8)
    for i in range(10):
        a = R(i * 36)
        M.tube('tw', [(math.cos(a) * 1.15, math.sin(a) * 1.15, -0.2), (math.cos(a + .4) * 1.05, math.sin(a + .4) * 1.05, 0.0)], 0.03, straw)
    egg = M.mat('egg', '#8fd3ff', rough=0.3, coat=0.6)
    for (x, y) in ((-0.3, 0.1), (0.3, 0.12), (0, -0.25)):
        ball('egg', (x, y, -0.05), (0.3, 0.3, 0.38), egg)


def w_octopus():
    m = M.mat('oct', '#b768ef', rough=0.45, sheen=0.6)
    ball('head', (0, 0, 0.35), (0.85, 0.8, 0.85), m)
    for i in range(8):
        a = R(200 + i * 20) if i < 4 else R(-20 - (i - 4) * 20)
        a = R(-160 + i * (140 / 7))
        x0, y0 = math.cos(a) * 0.55, math.sin(a) * 0.35
        pts = [(x0, y0, -0.2), (x0 * 1.5, y0 * 1.3, -0.65), (x0 * 2.1, y0 * 1.4, -0.75), (x0 * 2.3, y0 * 1.2, -0.5)]
        M.tube('arm', pts, 0.14, m)
    face((0, 0, 0.35), 0.82, spread=0.36, up=0.1)


def w_pig():
    pink = M.mat('pig', '#ffb3c6', rough=0.5, sheen=0.7)
    critter_head('#ffb3c6')
    cyl((0, -0.92, -0.18), 0.3, 0.2, M.mat('snout', '#ff94b0', rough=0.4), rot=(R(90), 0, 0), bevel=0.06)
    for s in (-1, 1):
        ball('nos', (s * 0.11, -1.03, -0.18), (0.05, 0.02, 0.08), M.mat('n', '#c25a7a'))
        cone((s * 0.55, -0.05, 0.75), 0.28, 0.03, 0.5, pink, rot=(R(-35), R(s * 25), 0))
    face((0, 0, 0.12), 0.9, spread=0.42, up=0.2, smile=False)


def w_queen():
    skin = M.mat('skin', '#ffd8b8', rough=0.5, sheen=0.4)
    ball('hair', (0, 0.4, 0.12), (1.0, 0.8, 1.0), M.mat('hair', '#7a4a2a', rough=0.5, sheen=0.6))
    ball('face', (0, -0.25, -0.05), (0.85, 0.8, 0.88), skin)
    face((0, -0.25, -0.05), 0.82, spread=0.36, up=0.08)
    gold = M.mat('gold', '#ffc22e', rough=0.25, metal=0.5, coat=0.8)
    cyl((0, 0, 0.82), 0.55, 0.25, gold, bevel=0.03)
    for i in range(5):
        a = R(-90 + (i - 2) * 32)
        x, y = 0.53 * math.cos(a), 0.53 * math.sin(a)
        cone((x, y, 1.1), 0.12, 0.0, 0.35, gold)
        ball('ball', (x, y, 1.3), (0.06,) * 3, gold)
    for i, col in enumerate(('#ff4d6d', '#2fa7f0', '#45bf4f')):
        a = R(-90 + (i - 1) * 32)
        ball('gem', (0.56 * math.cos(a), 0.56 * math.sin(a), 0.82), (0.07, 0.04, 0.07), M.mat('gem', col, rough=0.1, coat=1))


def w_rabbit():
    fur = M.mat('fur', '#f4f0f6', rough=0.6, sheen=0.7)
    critter_head('#f4f0f6')
    for s in (-1, 1):
        ball('ear', (s * 0.32, 0.05, 1.2), (0.2, 0.12, 0.62), fur, rot=(0, R(s * 12), 0))
        ball('earin', (s * 0.32, -0.04, 1.2), (0.11, 0.06, 0.48), M.mat('ein', '#ffb6c8', rough=0.6), rot=(0, R(s * 12), 0))
        ball('muz', (s * 0.13, -0.85, -0.25), (0.18, 0.13, 0.14), fur)
    ball('nose', (0, -0.96, -0.12), (0.08, 0.05, 0.06), M.mat('nose', '#ff7a9c', rough=0.3))
    prim('cube', (0, -0.9, -0.42), (0.1, 0.03, 0.09), M.mat('teeth', '#ffffff', rough=0.3), bevel=0.02, smooth=False)
    face((0, 0, 0), 0.92, spread=0.4, up=0.22, smile=False)


def w_sun():
    y = M.mat('sun', '#ffd23f', rough=0.4, emit=0.25)
    ball('sun', (0, 0, 0), (0.78, 0.7, 0.78), y)
    ray = M.mat('ray', '#ff9a3c', rough=0.4)
    for i in range(10):
        a = R(i * 36)
        cone((math.cos(a) * 1.02, 0.05, math.sin(a) * 1.02), 0.16, 0.02, 0.4, ray, rot=(0, R(90) - a, 0))
    face((0, 0, 0), 0.72, spread=0.38, up=0.12)


def w_top():
    body = stripes_z('top', '#ff4d6d', '#ffc22e', freq=7.5, cut=0.55)
    ball('top', (0, 0, 0.1), (0.95, 0.95, 0.6), body)
    cone((0, 0, -0.55), 0.6, 0.02, 0.75, M.mat('tip', '#2fa7f0', rough=0.35), rot=(R(180), 0, 0))
    cyl((0, 0, 0.85), 0.12, 0.6, M.mat('h', '#2fa7f0', rough=0.35), bevel=0.04)
    ball('knob', (0, 0, 1.17), (0.16,) * 3, M.mat('h2', '#2fa7f0', rough=0.35))


def w_umbrella():
    me = bpy.data.meshes.new('canopy')
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8 * 8, v_segments=32, radius=1.0)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.001], context='VERTS')
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('canopy', me); bpy.context.collection.objects.link(o)
    o.location = (0, 0, 0.1); o.scale = (1.3, 1.3, 0.75)
    o.data.materials.append(radial_mat('umb', ['#2fa7f0', '#ffc22e', '#ff4d6d', '#45bf4f']))
    sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.04
    for p in o.data.polygons: p.use_smooth = True
    o.rotation_euler = (R(10), R(-12), 0)
    h = M.mat('handle', '#7a4a2a', rough=0.4)
    M.tube('handle', [(0.05, 0, 0.95), (0, 0, 0.0), (-0.1, 0, -1.0), (-0.15, 0, -1.25), (-0.35, 0, -1.3), (-0.45, 0, -1.12)], 0.06, h)
    ball('tipb', (0.06, 0.1, 0.95), (0.08,) * 3, h)


def w_van():
    body = M.mat('van', '#2f9496', rough=0.35, coat=0.8)
    prim('cube', (0, 0, 0.05), (1.25, 0.6, 0.62), body, bevel=0.25)
    win = M.mat('win', '#bfe8ff', rough=0.1, coat=1)
    prim('cube', (1.24, 0, 0.32), (0.04, 0.5, 0.26), win, bevel=0.06)
    for x in (-0.6, 0.0, 0.62):
        prim('cube', (x, -0.6, 0.32), (0.26, 0.03, 0.22), win, bevel=0.06)
    prim('cube', (0, -0.61, -0.18), (1.1, 0.02, 0.06), M.mat('st', '#ffffff', rough=0.4), bevel=0.02)
    tyre, hub = M.mat('t', '#2b2233', rough=0.6), M.mat('hub', '#d7dde6', rough=0.3, metal=0.6)
    for x in (-0.75, 0.75):
        for y in (-0.58, 0.58):
            cyl((x, y, -0.55), 0.3, 0.22, tyre, rot=(R(90), 0, 0), bevel=0.06)
            cyl((x, y * 1.2, -0.55), 0.14, 0.04, hub, rot=(R(90), 0, 0))
    ball('light', (1.27, -0.38, -0.12), (0.03, 0.1, 0.08), M.emission_mat('l', '#fff1a8', 2.0))
    ball('light2', (1.27, 0.38, -0.12), (0.03, 0.1, 0.08), M.emission_mat('l', '#fff1a8', 2.0))


def w_web():
    silk = M.mat('silk', '#ffffff', rough=0.3, coat=0.5)
    for i in range(8):
        a = R(i * 45)
        M.tube('spoke', [(0, 0, 0), (math.cos(a) * 1.25, 0, math.sin(a) * 1.25)], 0.025, silk, nurbs=False)
    for r in (0.3, 0.6, 0.9, 1.2):
        pts = [(math.cos(R(i * 45)) * r, 0, math.sin(R(i * 45)) * r) for i in range(9)]
        M.tube('ring', pts, 0.02, silk, nurbs=False)
    M.tube('thread', [(0.45, -0.05, 1.3), (0.45, -0.05, -0.15)], 0.012, silk, nurbs=False)
    ball('spider', (0.45, -0.12, -0.35), (0.22,) * 3, M.mat('sp', '#3a3550', rough=0.4, sheen=0.5))
    face((0.45, -0.12, -0.35), 0.22, spread=0.38, up=0.1, size=0.28, cheeks=False)
    for s in (-1, 1):
        for k in range(3):
            M.tube('leg', [(0.45 + s * 0.18, -0.1, -0.38 + k * 0.08), (0.45 + s * 0.42, -0.1, -0.3 + k * 0.08 - 0.1), (0.45 + s * 0.5, -0.1, -0.5 + k * 0.1)], 0.025, M.mat('l', '#3a3550'))


def w_fox():
    orange = M.mat('fox', '#ff8a3d', rough=0.55, sheen=0.7)
    critter_head('#ff8a3d', (1.0, 0.85, 0.85))
    white = M.mat('fw', '#fff6ea', rough=0.6)
    for s in (-1, 1):
        cone((s * 0.55, 0.05, 0.78), 0.32, 0.02, 0.7, orange, rot=(0, R(s * 25), 0))
        cone((s * 0.68, 0.05, 1.04), 0.1, 0.0, 0.22, M.mat('tip', '#3a3550'), rot=(0, R(s * 25), 0))
        ball('cheek', (s * 0.45, -0.55, -0.38), (0.4, 0.3, 0.3), white)
    cone((0, -0.85, -0.25), 0.26, 0.05, 0.55, white, rot=(R(90), 0, 0))
    ball('nose', (0, -1.13, -0.25), (0.08,) * 3, M.mat('nose', '#2b2233', rough=0.2, coat=1))
    face((0, 0, 0.05), 0.85, spread=0.42, up=0.25, smile=False, cheeks=False)


def w_yoyo():
    red = M.mat('yo', '#ff4d6d', rough=0.25, coat=0.9)
    for y in (-0.22, 0.22):
        cyl((0, y, 0), 0.85, 0.3, red, rot=(R(90), 0, 0), bevel=0.12)
    for y in (-0.38, 0.38):
        cyl((0, y, 0), 0.4, 0.04, M.mat('c', '#ffc22e', rough=0.3), rot=(R(90), 0, 0))
    cyl((0, 0, 0), 0.12, 0.2, M.mat('ax', '#ffffff'), rot=(R(90), 0, 0))
    M.tube('string', [(0, 0, 0.1), (0.05, 0, 0.9), (0.15, 0, 1.4)], 0.025, M.mat('s', '#ffffff'))
    torus((0.15, 0, 1.5), 0.1, 0.025, M.mat('s2', '#ffffff'), rot=(R(90), 0, 0))
    bpy.context.scene.objects
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVE'):
            o.rotation_euler.z += R(-25)


def w_zebra():
    st = stripes_z('zeb', '#ffffff', '#2e2a45', freq=9.0, cut=0.62)
    ball('head', (0, 0, 0.2), (0.72, 0.72, 0.95), st)
    ball('muzzle', (0, -0.42, -0.6), (0.5, 0.45, 0.4), M.mat('mz', '#6b6580', rough=0.5))
    for s in (-1, 1):
        ball('nost', (s * 0.16, -0.85, -0.58), (0.05, 0.02, 0.06), M.mat('n', INK))
        cone((s * 0.42, 0.05, 1.08), 0.16, 0.02, 0.5, M.mat('ear', '#ffffff', rough=0.6), rot=(0, R(s * 28), 0))
    for i in range(5):
        cone((0, 0.15 + i * 0.05, 1.12 - i * 0.18), 0.12, 0.0, 0.32, M.mat('mane', INK), rot=(R(-25 - i * 12), 0, 0))
    face((0, 0, 0.3), 0.74, spread=0.48, up=0.12, smile=False, cheeks=False)


WORDS = {'a': w_apple, 'b': w_ball, 'c': w_cat, 'd': w_dog, 'e': w_egg, 'f': w_fish, 'g': w_goat, 'h': w_hat,
         'i': w_igloo, 'j': w_jam, 'k': w_kite, 'l': w_leaf, 'm': w_moon, 'n': w_nest, 'o': w_octopus, 'p': w_pig,
         'q': w_queen, 'r': w_rabbit, 's': w_sun, 't': w_top, 'u': w_umbrella, 'v': w_van, 'w': w_web, 'x': w_fox,
         'y': w_yoyo, 'z': w_zebra}


def fit_camera():
    """Frame everything that renders, from the same 3/4 front angle."""
    from bpy_extras.object_utils import world_to_camera_view
    pts = []
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    for o in bpy.context.scene.objects:
        if o.hide_render or o.type not in ('MESH', 'CURVE'):
            continue
        ev = o.evaluated_get(deps)
        try:
            me = ev.to_mesh()
        except Exception:
            continue
        pts += [ev.matrix_world @ v.co for v in list(me.vertices)[::3]]
        ev.to_mesh_clear()
    lo = V((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = V((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    c = (lo + hi) / 2
    cam = M.camera(c + V((2.0, -9.5, 2.2)), c, ortho=1.0)
    bpy.context.view_layer.update()
    xs, ys = [], []
    for p in pts:
        v = world_to_camera_view(bpy.context.scene, cam, p)
        xs.append(v.x); ys.append(v.y)
    span = max(max(xs) - min(xs), max(ys) - min(ys))
    cx, cy = (max(xs) + min(xs)) / 2 - 0.5, (max(ys) + min(ys)) / 2 - 0.5
    cam.data.ortho_scale = span * 1.12
    cam.data.shift_x, cam.data.shift_y = cx / span / 1.12, cy / span / 1.12


for L in [x for x in LETTERS if x in WORDS]:
    M.reset()
    M.setup(900, 900, transparent=True, samples=160)
    WORDS[L]()
    M.studio(0.9)
    M.light('AREA', (-3, 4, 3), 400, size=3, target=(0, 0, 0), color='#fff1dc')
    fit_camera()
    M.render(f'word_{L}')
