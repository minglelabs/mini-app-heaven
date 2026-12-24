"""미니 앱 천국. 구름 바다 위로 로고가 떠오르고, 지금까지 나온 것들이 둘레를 돈다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from props import cut, duck, jelly

sc = reset(150, samples=64)
world("#3ea9ff", "#ffe0b8", 0.54, 0.3)
studio(0.66, 0.14, 0.6, warm=(1, 0.92, 0.8))
cam = camera(50, dof=9.6, fstop=2.0)
cam_path(cam, lambda f: (Vector((0.5 * math.sin(f * 0.02), -9.6 + 0.9 * (1 - out3(seg(f, 0, 40))) - 0.004 * f, 0.4 - 1.6 * (1 - out3(seg(f, 0, 34))))) + shake(f, 15, 0.08, 14), (0, 0, 0.25)))

lg = logo(None, (0, 0, 0.9), 1.25, depth=0.3)
halo = bpy.data.objects[lg["halo"]]
move(lg, lambda f: dict(loc=(0, 0, mix(-4.5, 0.78, spring((f + 2) / FPS, 1.0, 4.6)) + 0.05 * math.sin(f * 0.09) + hop(f, 60, 0.12)), rot=(0, 0, 2 * math.pi * (1 - out5(seg(f, -2, 34))) + 0.12 * math.sin(f * 0.05)), scale=1.25))
move(halo, lambda f: dict(loc=(0, 0, mix(3.6, 0.95, spring((f - 11) / FPS, 1.8, 5)) + 0.035 * math.sin(f * 0.14 + 1)), rot=(0.42 + 0.05 * math.sin(f * 0.11), 0.06 * math.sin(f * 0.09), 0), show=f > 11))

ink = mat("cap", "#2a1206", 0.22, coat=1)
name = letters("미니 앱 천국", 0.8, ink, None, (0, -0.4, -0.72))
pop(name, 27, 2, 0.6)
tag = letters("올리면, 천국.", 0.54, mat("cap2", "#ff5410", 0.24, coat=1), None, (0, -0.4, -1.56))
pop(tag, 57, 1.5, 0.4)


def around(o, at, start, size, rot=(0, 0, 0), sway=0.12, seed=0):
    """로고 뒤에서 튀어나와 둘레에 자리 잡고 둥실거린다."""
    home = Vector(at)

    def fn(f):
        k = spring((f - start) / FPS, 1.5, 4.8)
        p = Vector((0, 1.2, 0.9)).lerp(home, k) + Vector((0.03 * math.sin(f * 0.06 + seed), 0, 0.07 * math.sin(f * 0.1 + seed * 2))) * clamp(k)
        return dict(loc=p, rot=(rot[0] + sway * math.sin(f * 0.07 + seed), rot[1] + sway * math.sin(f * 0.09 + seed * 1.3), rot[2] + sway * 2 * math.sin(f * 0.05 + seed) + 3 * (1 - k)), scale=size * clamp(k, 0, 1.3), show=f > start)
    move(o, fn)


g = empty("d"); around(g, (-1.3, 0.2, 2.35), 15, 0.62, (0.05, 0, 0.35), seed=1); duck(True, g)
g = empty("j"); around(g, (1.32, 0.3, 2.2), 17, 0.5, (0, 0, -0.3), 0.06, 2); jelly(g, "#ff2f7a", (0, 0, 0), 1.0, [(60, 76), (90, 104), (120, 150)], 44)
around(cut(0.5, 0.28, 0, None), (-1.48, 0.1, 0.72), 19, 1.0, (0.25, 0, 0.35), seed=3)
g = empty("s"); around(g, (1.5, 0.2, 0.62), 21, 0.66, (0.42, 0.1, 0.3), seed=4)
for i, c in enumerate(("#ff5f7a", "#ffb02e", "#3ddc84", "#3aa7ff")):
    rbox(1.05, 1.05, 0.2, 0.06, mat(f"sl{i}", c, 0.36, coat=0.6), g, (0.04 * (-1) ** i, 0, (i - 1.5) * 0.215), (0, 0, 0.12 * i))
cells = json.load(open(os.path.join(WORK, "cells.json")))["월요일"]
g = empty("m"); around(g, (-1.2, -0.6, -2.35), 23, 0.052, (0.1, 0.12, 0.3), seed=5)
bm = bmesh.new()
for c in cells:
    if c["ch"] == 2:  # 맨 위 글자 "월"
        for d_ in (-1, 0, 1):
            bmesh.ops.create_cube(bm, size=0.95, matrix=Matrix.Translation((c["x"], d_, c["y"] - 39.3)))
from_bm("yo", bm, mat("brick", "#ff3a0a", 0.35, coat=0.5), g, False)
around(sphere(0.4, material=mat("ballm", "#120f16", 0.08, coat=1), seg_=64), (1.3, -0.7, -2.3), 25, 1.0, seed=6)

# 구름 바다
rnd = random.Random(8)
for i in range(46):
    y = rnd.uniform(-2.5, 13)
    x = rnd.uniform(-1, 1) * (2.6 + max(0, y + 2) * 0.42)
    z = -3.0 - 0.02 * y + rnd.uniform(-0.25, 0.12) - (1.35 if y < 0.8 else 0)
    o = cloud((x, y, z), rnd.uniform(0.75, 1.25) * (1 + max(0, y) * 0.05), i)
    move(o, lambda f, p=Vector((x, y, z)), i=i: dict(loc=p + Vector((0.0025 * f * (1 if i % 2 else -1), 0, 0.03 * math.sin(f * 0.05 + i) - 2.2 * (1 - out3(seg(f, -4, 22)))))))
bsdf(cloud_mat()).inputs["Base Color"].default_value = lin("#eff2fb")  # 그늘에 하늘빛이 돌게
bsdf(cloud_mat()).inputs["Emission Color"].default_value = lin("#cfe0ff")
bsdf(cloud_mat()).inputs["Emission Strength"].default_value = 0.3
for i in range(30):  # 빛 알갱이
    a = sphere(rnd.uniform(0.012, 0.03), material=mat("dust", "#fff2c0", 0.5, emit="#ffe08a", emit_k=2.5), seg_=10)
    p = Vector((rnd.uniform(-2, 2), rnd.uniform(-2.5, 2), rnd.uniform(-2, 3)))
    move(a, lambda f, p=p, i=i: dict(loc=p + Vector((0.1 * math.sin(f * 0.04 + i), 0, 0.006 * f)), scale=0.5 + 0.5 * math.sin(f * 0.13 + i * 1.7) ** 2))
cli()
