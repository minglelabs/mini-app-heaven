"""여러 장면에 나오는 소품: 김밥 토막, 오리, 젤리"""
from lib import *

_kept = {}


def keep(name, make):
    """장면마다 한 번만 만든다."""
    if name not in _kept:
        _kept[name] = make()
    return _kept[name]


def faces():
    return keep("faces", lambda: [image_mat(f"face{i}", f"{WORK}/tex/cut{i}.png", 0.5, 0.2, 0.14) for i in (1, 2, 3)])


def weed():
    return keep("weed", lambda: image_mat("weed", f"{WORK}/tex/seaweed.png", 0.34, 0.8, 0.25))


def cut(r, d, k, parent, loc=(0, 0, 0), rot=(0, 0, 0)):
    """앞면(-y)에 단면이 보이는 김밥 토막"""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=96, radius1=r, radius2=r, depth=d, matrix=Matrix.Rotation(math.pi / 2, 4, "X"))
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-5], offset=0.045 * r, segments=3, profile=0.5, affect="EDGES")
    uv = bm.loops.layers.uv.new()
    for f in bm.faces:
        flat = abs(f.normal.y) > 0.72
        f.material_index = 1 if flat else 0
        for l in f.loops:
            c = l.vert.co
            l[uv].uv = (c.x / r / 2 + 0.5, c.z / r / 2 + 0.5) if flat else (math.atan2(c.z, c.x) / math.pi * 2, c.y / r * 0.6)
    o = from_bm("cut", bm, weed(), parent)
    o.data.materials.append(faces()[k % 3])
    o.location, o.rotation_euler = loc, rot
    weighted(o)
    return o


def _duck_mats():
    return mat("duck", "#ffc814", 0.3, coat=0.8, sss=0.1), mat("beak", "#ff7a1a", 0.35, coat=0.6), mat("eye", "#17141c", 0.05, coat=1), mat("wh", "#ffffff", 0.3), mat("strap", "#ff3f6c", 0.3, coat=0.8)


def duck(goggles=False, parent=None):  # 앞은 -y
    Y, O, B, W, PK = keep("duck", _duck_mats)
    g = empty("duck", parent)
    sphere(1, (0, 0.05, 0.42), (0.52, 0.68, 0.44), Y, g)
    sphere(1, (0, 0.66, 0.62), (0.2, 0.26, 0.17), Y, g, 24, (0.7, 0, 0))
    sphere(1, (0, -0.32, 1.02), (0.41, 0.4, 0.39), Y, g)
    for x in (-1, 1):
        sphere(1, (0.46 * x, 0.12, 0.5), (0.13, 0.36, 0.24), Y, g, 24, (0.25, 0, 0.2 * x))
        sphere(0.062, (0.17 * x, -0.665, 1.1), (1, 0.6, 1.15), B, g, 20)
        sphere(0.02, (0.17 * x - 0.02, -0.71, 1.135), (1, 1, 1), W, g, 10)
    sphere(1, (0, -0.76, 0.97), (0.19, 0.17, 0.055), O, g, 24)
    sphere(1, (0, -0.74, 0.925), (0.15, 0.13, 0.04), O, g, 24)
    if goggles:
        torus(0.41, 0.055, PK, g, (0, -0.32, 1.16), (0.16, 0, 0))
        for x in (-1, 1):
            torus(0.135, 0.042, PK, g, (0.17 * x, -0.66, 1.12), (math.pi / 2, 0, 0.12 * x), 32, 12)
    return g


def springy(on, stiff=260, damp=7.5, kick=-7.5, goal=0.24):
    """앱의 젤리와 같은 용수철. on 은 (시작, 끝) 프레임 목록"""
    a = v = 0.0
    out = {}
    for f in span():
        for s, e in on:
            if f == s:
                v += kick
            if f == e:
                v += 3
        g = goal if any(s <= f < e for s, e in on) else math.sin(f * 0.07) * 0.012
        for _ in range(16):
            h = 1 / FPS / 16
            v += ((g - a) * stiff - v * damp) * h
            a = clamp(a + v * h, -0.42, 0.62)
        out[f] = a
    return out


# 몸통 옆선을 돌려 만든 젤리
P = [(0, 0), (0.8, 0), (0.97, 0.1), (1.01, 0.32), (0.97, 0.72), (0.86, 1.1), (0.66, 1.4), (0.38, 1.57), (0, 1.62)]
prof = []
for i in range(len(P) - 1):
    p0, p1, p2, p3 = (Vector(P[max(0, min(len(P) - 1, j))]) for j in (i - 1, i, i + 1, i + 2))
    for k in range(8):
        t = k / 8
        q = 0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
        prof.append((max(0, q.x), q.y))
prof.append((0, 1.62))
A = 64
v = [(r * math.cos(2 * math.pi * i / A), r * math.sin(2 * math.pi * i / A), z) for r, z in prof[1:-1] for i in range(A)]
f_ = [(j * A + i, j * A + (i + 1) % A, (j + 1) * A + (i + 1) % A, (j + 1) * A + i) for j in range(len(prof) - 3) for i in range(A)]
n0 = len(v)
v += [(0, 0, 0), (0, 0, 1.62)]
last = (len(prof) - 3) * A
f_ += [(n0, (i + 1) % A, i) for i in range(A)] + [(n0 + 1, last + i, last + (i + 1) % A) for i in range(A)]
def _jelly_mats():
    return (mat("ink2", "#2a0613", 0.08, coat=1), mat("shine", "#ffffff", 0.3, emit="#ffffff", emit_k=0.6), mat("tongue", "#ff6b81", 0.5),
            mat("gold", "#ffbe1a", 0.16, coat=1, metal=0.35, emit="#ff9d00", emit_k=0.3))


def jelly(parent, color, at, size, on, blink=20, yaw=0.0):
    ink, wh, tongue, gold = keep("jelly", _jelly_mats)
    g = empty("jelly", parent, at)
    m = mat("jel" + color, color, 0.08, coat=1, trans=0.5, ior=1.34, emit=color, emit_k=0.2)
    mesh_obj("dome", v, f_, m, g, True)
    eyes = [sphere(1, (0.33 * s, -0.83, 0.98), (0.1, 0.07, 0.135), ink, g, 24) for s in (-1, 1)]
    for s in (-1, 1):
        sphere(0.034, (0.33 * s + 0.03, -0.895, 1.03), (1, 0.6, 1), wh, g, 12)
        sphere(1, (0.56 * s, -0.79, 0.76), (0.11, 0.03, 0.07), mat("cheek", "#ff5d8a", 0.6), g, 16)
    smile = torus(0.13, 0.035, ink, g, (0, -0.945, 0.83), (math.pi / 2, 0, 0), 40, 12)
    # 위쪽 반을 잘라 웃는 입으로
    bm = bmesh.new()
    bm.from_mesh(smile.data)
    bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_outer=True)
    bm.to_mesh(smile.data)
    bm.free()
    mouth, lick = sphere(1, material=ink, parent=g, seg_=28), sphere(1, material=tongue, parent=g, seg_=20)
    halo = torus(0.56, 0.075, gold, g, (0, 0, 2.05), (0.25, 0, 0))
    a = springy(on)
    sing, o = {}, 0.0
    for f in span():
        o += ((1.0 if any(s <= f < e for s, e in on) else 0.0) - o) * 0.55
        sing[f] = o
    move(g, lambda f: dict(scale=(size / math.sqrt(1 + a[f]), size / math.sqrt(1 + a[f]), size * (1 + a[f])), rot=(0, 0.05 * math.sin(f * 0.21 + at[0]) * (1 + 2 * sing[f]), yaw), loc=at))
    wob = lambda f: 1 + 0.06 * math.sin(f * 2.1)
    move(mouth, lambda f: dict(loc=(0, -0.93, 0.68), scale=(0.17 * sing[f], 0.06, 0.24 * sing[f] * wob(f)), show=sing[f] > 0.06))
    move(lick, lambda f: dict(loc=(0, -0.965, 0.58), scale=(0.1 * sing[f], 0.045, 0.075 * sing[f]), show=sing[f] > 0.06))
    move(smile, lambda f: dict(loc=(0, -0.945, 0.83), scale=1 if sing[f] < 0.25 else 0, show=sing[f] < 0.25))
    for e in eyes:
        move(e, lambda f, x=e.location.copy(): dict(loc=x, scale=(0.1, 0.07, 0.135 * (0.12 if abs(f - blink) < 2 else 1 - 0.75 * sing[f] * (blink % 2)))))
    move(halo, lambda f: dict(loc=(0, 0, 1.75 + 0.45 * sing[f] + 0.04 * math.sin(f * 0.3)), scale=back(clamp(sing[f]), 2.5), rot=(0.25, 0.1 * math.sin(f * 0.25), 0), show=sing[f] > 0.05))
    return g
