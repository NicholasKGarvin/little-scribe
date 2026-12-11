"""Props for Little Scribe's trace styles.

  Blender -b --factory-startup -P make_themes.py -- <outdir> <prop> [<prop> ...]
props: brush lantern mugunghwa gimbap subway
"""
import bpy, math, os, sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[sys.argv.index('--') + 1:]
sys.argv = [sys.argv[0], '--', args[0], 'none']
import make_assets as M   # noqa: E402
import make_words as W    # noqa: E402  (prim, cyl, cone, ball ...)  -- guarded: renders nothing without letters

OUT, PROPS = args[0], args[1:]
V, R, PI = Vector, math.radians, math.pi


def brush():
    """Korean calligraphy brush, tip at the origin, handle up and to the right."""
    bamboo = M.mat('bamboo', '#d9b77a', rough=0.45, coat=0.4)
    node = M.mat('node', '#b8925a', rough=0.5)
    hair = M.mat('hair', '#1e1a24', rough=0.55, sheen=0.6)
    ferrule = M.mat('ferrule', '#7a2d2d', rough=0.35, coat=0.6)
    d = V((0.55, 0, 0.84)).normalized()
    q = d.to_track_quat('Z', 'Y').to_euler()
    W.cone(d * 0.45, 0.02, 0.2, 0.9, hair, rot=q)                 # the hair tip
    W.cyl(d * 1.02, 0.21, 0.28, ferrule, rot=q, bevel=0.03)       # red band
    W.cyl(d * 2.2, 0.17, 2.1, bamboo, rot=q, bevel=0.03)          # handle
    for k in (1.6, 2.5):
        W.torus(d * k, 0.17, 0.025, node, rot=q)
    W.cyl(d * 3.3, 0.19, 0.12, ferrule, rot=q, bevel=0.03)
    M.tube('loop', [tuple(d * 3.36 + V((0, 0, 0))), tuple(d * 3.55 + V((0.12, 0, 0.1))), tuple(d * 3.62 + V((-0.05, 0, 0.18)))], 0.025, M.mat('cord', '#c0392b'))
    return V((0, 0, 0))


def lantern():
    """Lotus lantern: layered petals with a warm glow, and a little tassel."""
    glow = M.mat('glow', '#ff8fb8', rough=0.5, emit=0.0)
    for name, col, emit in (('p1', '#ff7fae', 0.5), ('p2', '#ffb3cf', 0.6), ('p3', '#ffe0ec', 0.8)):
        pass
    core = M.mat('core', '#fff3d6', rough=0.4, emit=2.5)
    W.ball('core', (0, 0, 0.1), (0.45, 0.45, 0.42), core)
    rings = [(8, 0.55, -0.15, 0.95, '#ff6f9f', 0.9), (8, 0.42, 0.15, 0.85, '#ff9cc0', 1.1), (6, 0.25, 0.45, 0.7, '#ffd0e2', 1.4)]
    for n, rad, z, sz, col, emit in rings:
        m = M.mat('pet', col, rough=0.5, emit=emit * 0.35)
        for i in range(n):
            a = 2 * PI * i / n + (0.3 if n == 6 else 0)
            p = V((math.cos(a) * rad, math.sin(a) * rad, z))
            o = W.ball('pet', p, (0.2 * sz, 0.09 * sz, 0.42 * sz), m)
            o.rotation_euler = (0, 0, 0)
            o.rotation_euler = (V((math.cos(a), math.sin(a), 0)).to_track_quat('Y', 'Z')).to_euler()
            o.rotation_euler.rotate_axis('X', R(-25 - (z + 0.2) * 30))
    green = M.mat('leaf', '#4fbf4a', rough=0.5)
    for i in range(6):
        a = 2 * PI * i / 6
        W.ball('leaf', (math.cos(a) * 0.55, math.sin(a) * 0.55, -0.42), (0.28, 0.12, 0.08), green, rot=(0, 0, a))
    M.tube('string', [(0, 0, 0.7), (0, 0, 1.4)], 0.02, M.mat('s', '#7a4a2a'))
    M.tube('tassel', [(0, 0, -0.45), (0, 0, -0.95)], 0.05, M.mat('t', '#ffc22e', rough=0.6))
    W.ball('bead', (0, 0, -0.5), (0.08,) * 3, M.mat('b', '#ff4d6d', rough=0.3))


def mugunghwa():
    """Rose of Sharon: five broad pink petals, a deep red heart and a white stamen."""
    petal = M.mat('petal', '#f2a3d0', rough=0.55, sheen=0.7)
    heart = M.mat('heart', '#b0124f', rough=0.6)
    for i in range(5):
        a = R(90 + i * 72)
        p = V((math.cos(a) * 0.55, 0.05, math.sin(a) * 0.55))
        W.ball('pet', p, (0.6, 0.1, 0.42), petal, rot=(0, -a, 0))
        W.ball('ht', V((math.cos(a) * 0.22, -0.02, math.sin(a) * 0.22)), (0.22, 0.06, 0.1), heart, rot=(0, -a, 0))
    W.ball('c', (0, -0.05, 0), (0.18, 0.08, 0.18), heart)
    M.tube('stamen', [(0, -0.08, 0), (0.08, -0.45, 0.12), (0.12, -0.7, 0.22)], 0.04, M.mat('st', '#fff7e8', rough=0.5))
    W.ball('pollen', (0.12, -0.72, 0.23), (0.09,) * 3, M.mat('po', '#ffe27a', rough=0.6))


def gimbap():
    """One slice of gimbap seen from above: seaweed, rice and five fillings."""
    W.cyl((0, 0, 0), 1.0, 0.5, M.mat('nori', '#1f2b22', rough=0.6), bevel=0.04, verts=64)
    rice = M.mat('rice', '#e9e2d2', rough=0.85, sheen=0.3)
    W.cyl((0, 0, 0.02), 0.9, 0.5, rice, bevel=0.06, verts=64)
    for i in range(70):   # rice grains
        a, r = i * 2.39996, 0.35 + 0.5 * ((i * 37) % 70) / 70
        W.ball('g', (math.cos(a) * r, math.sin(a) * r, 0.27), (0.07, 0.04, 0.035), rice, rot=(0, 0, a * 1.7))
    fill = [('#ffd23f', (-0.18, 0.18)), ('#ff8a3d', (0.2, 0.2)), ('#3fa34d', (0.22, -0.18)), ('#ff8fb0', (-0.2, -0.2)), ('#a0522d', (0.0, 0.0))]
    for col, (x, y) in fill:
        W.prim('cube', (x * 1.15, y * 1.15, 0.27), (0.17, 0.17, 0.04), M.mat('f', col, rough=0.5), bevel=0.05)
    W.ball('sesame', (0.55, -0.55, 0.3), (0.04, 0.025, 0.015), M.mat('se', '#f3e3b8'))


def subway():
    """A little subway car seen from above, facing +X."""
    body = M.mat('body', '#c9d3de', rough=0.35, coat=0.6)
    stripe = M.mat('stripe', '#2fbf71', rough=0.4)
    W.prim('cube', (0, 0, 0), (1.3, 0.48, 0.32), body, bevel=0.22)
    W.prim('cube', (0, 0, 0.3), (1.1, 0.2, 0.05), stripe, bevel=0.04)
    for x in (-0.6, 0.0, 0.6):
        W.prim('cube', (x, 0, 0.34), (0.16, 0.12, 0.05), M.mat('ac', '#b9c3cf', rough=0.4), bevel=0.03)
    W.prim('cube', (1.25, 0, 0.08), (0.1, 0.36, 0.18), M.mat('win', '#2f4f6f', rough=0.1, coat=1), bevel=0.06)
    for y in (-0.3, 0.3):
        W.ball('lamp', (1.33, y, -0.05), (0.04, 0.07, 0.05), M.emission_mat('l', '#fff1a8', 3))


BUILD = {'brush': brush, 'lantern': lantern, 'mugunghwa': mugunghwa, 'gimbap': gimbap, 'subway': subway}
VIEW = {  # camera direction (from target) and size
    'brush': ((0, -10, 0), 4.4), 'lantern': ((0, -10, 1.6), 2.9), 'mugunghwa': ((0.4, -10, 1.2), 2.6),
    'gimbap': ((0, -2.2, 10), 2.3), 'subway': ((0, -0.001, 10), 3.0),
}

for P in PROPS:
    M.reset()
    M.setup(512, 512, transparent=True, samples=128)
    BUILD[P]()
    M.studio(0.9)
    if P in ('gimbap', 'subway'):
        bpy.context.scene.view_settings.exposure = -1.3
    off, size = VIEW[P]
    W.fit_camera()
    cam = bpy.context.scene.camera
    if P == 'brush':
        # keep the tip at a known place: report it
        from bpy_extras.object_utils import world_to_camera_view
        bpy.context.view_layer.update()
        v = world_to_camera_view(bpy.context.scene, cam, V((0, 0, 0)))
        print('BRUSH_TIP', round(v.x, 4), round(1 - v.y, 4))
    if P in ('gimbap', 'subway'):
        c = V((0, 0, 0))
        cam.location = c + V(off)
        M.look_at(cam, c)
        cam.data.ortho_scale = size
        cam.data.shift_x = cam.data.shift_y = 0
    M.render(P)
