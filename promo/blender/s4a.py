"""썰고: 폰 뒤에 해처럼 떠 있는 거대한 김밥. 박자마다 칼이 내려오고 앞 조각이 떨어진다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from props import cut, faces

sc, cam, st, ph, cap, log = floor("gimbap", "gimbap", "#ffd02e", "#ffb400", "#17251a", "", first=1, light=0.62, studio_=dict(key=0.72, fill=0.24, rim=0.6))
BEATS = (15, 30, 45)
cam_path(cam, lambda f: (Vector((0.35 * math.sin(f * 0.035), -8.6, 0.5)) + sum((shake(f, b, 0.07, 9, b) for b in BEATS), Vector()), (0, 0, 0.12)))
move(ph, lambda f: dict(loc=(0, 0, PHONE_Z + sum(hop(f, b, 0.09) for b in BEATS)), rot=(-0.04 + sum(hop(f, b, 0.05) for b in BEATS), 0.02 * math.sin(f * 0.1), 0.16 + 0.04 * math.sin(f * 0.08))))

R, T = 1.72, 0.46
roll = empty("roll", st, (0, 0.62, -0.2))
roll.rotation_euler = (-0.16, 0, -0.3)


def shove(f):  # 한 조각 떨어질 때마다 다음 단면이 앞으로 밀려 나온다
    return -sum(T * back(clamp((f - b - 3) / 8), 1.2) for b in BEATS)


for i in range(3):
    b = BEATS[i]
    o = cut(R, T - 0.02, i, roll)
    v = (-1, 1, -1)[i]

    def fn(f, i=i, b=b, v=v):
        t = max(0, f - b) / FPS
        return dict(loc=(v * 0.9 * t, shove(min(f, b)) + i * T - 0.1 * t, -9 * t * t - 0.2 * t), rot=(0, v * 1.9 * t, 0))
    move(o, fn)
rest = cut(R, 5, 0, roll)
move(rest, lambda f: dict(loc=(0, shove(f) + 3 * T - T / 2 + 2.5, 0)))
rest.data.materials[1] = faces()[0]

# 칼
kn = empty("knife", roll)
steel, red = mat("steel", "#9db0bd", 0.4, metal=0.3, coat=0.25), mat("grip", "#ff3d22", 0.3, coat=1)
prof = [(-2.55, 0.62), (-2.45, 0.32), (-2.1, 0.08), (-1.5, 0), (1.75, 0), (1.75, 1.35), (-1.7, 1.35), (-2.2, 1.12)]
bm = bmesh.new()
a, c = [bm.verts.new((x, -0.028, z)) for x, z in prof], [bm.verts.new((x, 0.028, z)) for x, z in prof]
for v in (a, c):  # 날은 얇게
    for k in (0, 1, 2, 3, 4):
        v[k].co.y *= 0.12
bm.faces.new(a); bm.faces.new(c[::-1])
for i in range(len(prof)):
    j = (i + 1) % len(prof)
    bm.faces.new((a[j], a[i], c[i], c[j]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
from_bm("blade", bm, steel, kn, False)
edge_ = mat("edge", "#f4fbff", 0.3, metal=0.2, coat=0.6)  # 갈아 놓은 날
mesh_obj("edge", [(-2.45, -0.031, 0.33), (-2.1, -0.031, 0.1), (-1.5, -0.031, 0.015), (1.75, -0.031, 0.015), (1.75, -0.031, 0.17), (-1.45, -0.031, 0.17), (-2.0, -0.031, 0.26)], [(0, 1, 6), (1, 2, 5, 6), (2, 3, 4, 5)], edge_, kn)
rbox(1.7, 0.2, 0.42, 0.1, red, kn, (2.55, 0, 1.08), (0, 0.03, 0))
for x in (2.1, 2.6, 3.1):
    sphere(0.055, (x, -0.095, 1.07), (1, 0.5, 1), mat("rivet", "#fff3e0", 0.3), kn, 16)


UP = 1.98  # 쉬는 동안 칼은 글자 뒤에 걸려 있다


def chop(f):
    z = UP
    for b in BEATS:
        if b - 5 <= f <= b:
            z = mix(UP, -1.62, in3(seg(f, b - 5, b)))
        elif b < f <= b + 3:
            z = -1.62
        elif b + 3 < f <= b + 9:
            z = mix(-1.62, UP, io(seg(f, b + 3, b + 9)))
    return z


move(kn, lambda f: dict(loc=(-0.62, -T / 2 + T - 0.0 + 0.0, chop(f)), rot=(0, -0.09 + 0.05 * seg(chop(f), -1.6, UP), 0)))
rice, seed_ = mat("rice", "#fff7e6", 0.5), mat("seed", "#ffe9b0", 0.4)
for i, b in enumerate(BEATS):
    puff(st, (0.0, -0.1, -1.5), b, 34, 4.4, 0.045, rice, i, 2.4, spread=(1.5, 0.5, 0.8))
    puff(st, (0.1, 0.1, 1.2), b, 20, 3.4, 0.035, seed_, i + 9, 1.2, spread=(1.6, 0.6, 0.5))

# 앞뒤로 떠다니는 작은 조각들
for i, (x, y, z, r, rx, ry) in enumerate([(-1.32, -1.3, -2.15, 0.52, 0.5, 0.3), (1.42, -0.9, -2.35, 0.5, 0.2, -0.5), (1.5, -2.2, 1.0, 0.3, 0.9, 0.2), (-1.75, 1.2, 1.35, 0.42, 0.4, 0.7), (1.85, 1.5, 2.45, 0.4, 0.3, 0.9)]):
    o = cut(r, r * 0.55, i + 1, st)
    move(o, lambda f, p=Vector((x, y, z)), i=i, rx=rx, ry=ry: dict(loc=p + Vector((0, 0, 0.07 * math.sin(f * 0.1 + i) + sum(hop(f, b, 0.12) for b in BEATS))), rot=(rx + 0.012 * f, ry, -0.35 + 0.01 * f * (-1) ** i)))

# 글자는 마지막 칼질에 두 동강 난다
ink = mat("ink", "#17251a", 0.24, coat=1)
hs = line("s4a", 0, ink, st, -0.35)
dg = bpy.context.evaluated_depsgraph_get()
TILT = 0.34 if LANG == "ko" else 0.24  # 낮고 넓은 글자는 덜 비스듬히
up = Vector((-TILT, 0, 1)).normalized()
for i, h in enumerate(hs):
    src = h.children[0]
    me = bpy.data.meshes.new_from_object(src.evaluated_get(dg))
    me.transform(src.matrix_local)
    bpy.data.objects.remove(src)
    for side in (1, -1):
        bm = bmesh.new()
        bm.from_mesh(me)
        co = Vector((0, 0, 0.0)) + Vector((-h.location.x, 0, 0))  # 모든 글자를 지나는 한 평면
        cutp = bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=co, plane_no=up, clear_inner=side > 0, clear_outer=side < 0)
        bmesh.ops.holes_fill(bm, edges=[e for e in cutp["geom_cut"] if isinstance(e, bmesh.types.BMEdge)], sides=0)
        part = from_bm("half", bm, ink, h, False)
        part.data.shade_smooth()
        part.data.set_sharp_from_angle(angle=0.6)
        along = Vector((1, 0, TILT)).normalized()

        def fn(f, side=side):
            k = out5(seg(f, 45, 52))
            return dict(loc=(along * 0.2 + up * 0.05) * side * k, rot=(0, -0.035 * side * k, 0))
        move(part, fn)
pop(hs, 3, 6 / len(hs))
cli()
