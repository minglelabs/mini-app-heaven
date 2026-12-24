"""미니 앱 천국. 빛살을 등지고 로고가 솟고, 이름이 서면 지금까지 나온 것들이 글자 위와 구름 위에 모여 단체 사진을 찍는다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from props import cut, duck, jelly

sc = reset(150, samples=64)
DUCK, JELLY, FINAL = 41, 45, 60  # 오리와 젤리가 글자에 내려앉는 순간, 마지막 화음
ramp = world("#2f9dff", "#ffe6c4", 0.54, 0.24)
ramp.color_ramp.elements.new(0.52).color = lin("#a4dcff")
studio(0.66, 0.14, 0.6, warm=(1, 0.92, 0.8))
cam = camera(50, dof=9.3, fstop=2.0)
cam_path(cam, lambda f: (Vector((0.4 * math.sin(f * 0.02), -9.6 + 0.9 * (1 - out3(seg(f, 0, 40))) + 0.35 * io(seg(f, 60, 150)), 0.4 - 1.6 * (1 - out3(seg(f, 0, 34))))) + shake(f, 15, 0.08, 14) + shake(f, FINAL, 0.04, 12, 3), (0, 0, 0.25)))


def rays(at, size):
    """뒤에서 퍼지는 빛살. 카메라에만 보이고 다른 물건을 비추지는 않는다."""
    m = bpy.data.materials.new("rays")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new

    def op(kind, a, b=None, c=None):
        n = N("ShaderNodeMath")
        n.operation = kind
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]
    sep = N("ShaderNodeSeparateXYZ")
    L(N("ShaderNodeTexCoord").outputs["Object"], sep.inputs[0])
    x, z = sep.outputs["X"], sep.outputs["Z"]
    turn = op("ARCTAN2", z, x)
    wide, thin = op("SINE", op("MULTIPLY", turn, 9)), op("SINE", op("MULTIPLY_ADD", turn, 14, 1.3))
    ray = op("SMOOTH_MIN", op("SMOOTH_MAX", op("MULTIPLY_ADD", wide, 1.6, op("MULTIPLY_ADD", thin, 0.7, 0.35)), 0, 0.2), 1, 0.2)
    r = op("DIVIDE", op("SQRT", op("ADD", op("MULTIPLY", x, x), op("MULTIPLY", z, z))), size)
    fall = op("POWER", op("MAXIMUM", op("SUBTRACT", 1, r), 0), 2.2)
    core = op("EXPONENT", op("MULTIPLY", op("MULTIPLY", r, r), -34))
    alpha = op("MINIMUM", op("ADD", op("MULTIPLY", op("MULTIPLY", ray, fall), 0.42), op("MULTIPLY", core, 0.75)), 1)
    em, tr, mx, out = N("ShaderNodeEmission"), N("ShaderNodeBsdfTransparent"), N("ShaderNodeMixShader"), N("ShaderNodeOutputMaterial")
    em.inputs[0].default_value, em.inputs[1].default_value = lin("#fff4d4"), 1.25
    L(alpha, mx.inputs[0])
    L(tr.outputs[0], mx.inputs[1])
    L(em.outputs[0], mx.inputs[2])
    L(mx.outputs[0], out.inputs[0])
    o = mesh_obj("rays", [(-size, 0, -size), (size, 0, -size), (size, 0, size), (-size, 0, size)], [(0, 1, 2, 3)], m)
    o.visible_diffuse = o.visible_glossy = o.visible_transmission = o.visible_shadow = False
    move(o, lambda f: dict(loc=at, rot=(0, f * 0.007, 0), scale=mix(0.05, 1, out3(seg(f, 2, 26))) * (1 + 0.1 * math.exp(-max(0, f - FINAL) * 0.12) * (f >= FINAL))))


# 라틴 글자는 키가 낮아서, 그만큼 로고와 손님들을 키우고 내려 앉힌다
KO = LANG == "ko"
TOP, SEAT = (1.72, 1.0) if KO else (1.42, 1.14)  # 첫 줄 윗면의 높이, 거기 앉는 것들의 크기
LOGO, S = Vector((0, 0, TOP + 0.59 * SEAT)), 1.06 * SEAT
rays((0, 2.6, LOGO.z + 0.41), 5.2)

# 로고: 글자와 같은 풍선 세모와 천사 고리
lg = empty("logo")
tri = link(bpy.data.objects.new("tri", glyph("▲")), lg)
tri.rotation_euler = (math.pi / 2, 0, 0)
tri.material_slots[0].link = "OBJECT"
tri.material_slots[0].material = mat("orange", "#ff5410", 0.22, coat=1)
halo = torus(0.42, 0.078, mat("gold", "#ffb800", 0.18, coat=1, metal=0.25, emit="#ff9a00", emit_k=0.35), lg)
move(lg, lambda f: dict(loc=LOGO * spring((f + 2) / FPS, 1.0, 4.6) + Vector((0, 0, -4.5 * (1 - spring((f + 2) / FPS, 1.0, 4.6)) + 0.035 * math.sin(f * 0.09) + hop(f, FINAL, 0.1))),
                        rot=(0, 0, 2 * math.pi * (1 - out5(seg(f, -2, 34))) + 0.16 * math.sin(f * 0.05)), scale=S))
move(halo, lambda f: dict(loc=(0, 0, mix(3.4, 0.74, spring((f - 11) / FPS, 1.8, 5)) + 0.03 * math.sin(f * 0.14 + 1) + hop(f, FINAL + 2, -0.12)), rot=(0.42 + 0.05 * math.sin(f * 0.11), 0.06 * math.sin(f * 0.09), 0), show=f > 11))

# 이름: 두 줄을 같은 너비로 맞춘다. 오리와 젤리가 앉을 때마다 첫 줄이 눌린다
ink = mat("cap", "#2a1206", 0.22, coat=1)
row = empty("row")
move(row, lambda f: dict(loc=(0, 0, hop(f, DUCK, 0.05) + hop(f, JELLY, 0.05) + hop(f, FINAL, 0.04))))
pop(line("s8", 0, ink, row, -0.4), 27, min(2, 8 / len(SAY["s8"][0][0])), 0.6)
pop(line("s8", 1, ink, None, -0.4), 33, min(2, 4 / len(SAY["s8"][1][0])), 0.9)
pop(line("s8", 2, mat("cap2", "#ff5410", 0.24, coat=1), None, -0.55), 57, min(1.5, 12 / len(SAY["s8"][2][0])), 0.4)


def land(o, at, hit, size, yaw=0.0, tip=0.1, seed=0):
    """위에서 떨어져 hit 에 앉고, 눌렸다가 튄 뒤 살랑거린다."""
    at = Vector(at)

    def fn(f):
        t = (f - hit) / FPS
        z = 3.2 * (1 - clamp((f - hit + 7) / 7) ** 2) if t < 0 else 0.3 * math.exp(-5.5 * t) * abs(math.sin(9.5 * t))
        q = 1 + 0.12 * clamp(-t * 12) if t < 0 else 1 - 0.34 * math.exp(-9 * t) * math.cos(21 * t)
        q += hop(f, FINAL, 0.2)
        return dict(loc=at + Vector((0, 0, z)), scale=(size / math.sqrt(q), size / math.sqrt(q), size * q),
                    rot=(tip, 0.05 * math.sin(f * 0.11 + seed), yaw + 0.1 * math.sin(f * 0.07 + seed)), show=f > hit - 7)
    move(o, fn)


def rise(o, at, start, size, rot=(0, 0, 0), sway=0.05, seed=0):
    """구름 속에서 솟아 둥실거린다."""
    home = Vector(at)

    def fn(f):
        k = spring((f - start) / FPS, 1.7, 5.5)
        return dict(loc=home + Vector((0, 0, -2.2 * (1 - k) + 0.03 * math.sin(f * 0.1 + seed * 2) + hop(f, FINAL, 0.07))),
                    rot=(rot[0] + sway * math.sin(f * 0.07 + seed), rot[1] + sway * math.sin(f * 0.09 + seed * 1.3), rot[2] + sway * 2 * math.sin(f * 0.05 + seed) + 1.6 * (1 - k)), scale=size, show=f > start)
    move(o, fn)


g = empty("d"); land(g, (-1.0, -0.42, TOP), DUCK, 0.6 * SEAT, 0.3, 0.06, 1); duck(True, g)
g = empty("j"); land(g, (1.0, -0.42, TOP + 0.02), JELLY, 0.36 * SEAT, -0.22, 0.14, 2); jelly(g, "#ff2f7a", (0, 0, 0), 1.0, [(62, 78), (92, 106), (120, 150)], 54)

# 구름 위의 넷: 월요일, 김밥, 계단, 공
cells = json.load(open(os.path.join(WORK, "cells.json")))["tower"]
top = [c for c in cells if c["ch"] == max(c["ch"] for c in cells)]  # 맨 위 줄: "월", "MON"
mid = (min(c["y"] for c in top) + max(c["y"] for c in top)) / 2
g = empty("m"); rise(g, (-1.32, -0.5, -2.36), 6, 0.046 if KO else 0.037, (0.06, 0.05, 0.26), seed=5)
bm = bmesh.new()
for c in top:
    for d_ in (-1, 0, 1):
        bmesh.ops.create_cube(bm, size=0.95, matrix=Matrix.Translation((c["x"], d_, c["y"] - mid)))
from_bm("yo", bm, mat("brick", "#ff3a0a", 0.35, coat=0.5), g, False)
rise(cut(0.38, 0.24, 0, None), (-0.44, -0.55, -2.36), 8, 1.0, (0.12, 0, 0.3), seed=3)
g = empty("s"); rise(g, (0.47, -0.5, -2.36), 10, 0.52, (0.36, 0.05, 0.45), seed=4)
for i, c in enumerate(("#ff5f7a", "#ffb02e", "#3ddc84", "#3aa7ff")):
    rbox(1.05, 1.05, 0.26, 0.06, mat(f"sl{i}", c, 0.36, coat=0.6), g, (0.04 * (-1) ** i, 0, (i - 1.5) * 0.275), (0, 0, 0.12 * i))
rise(sphere(0.36, material=mat("ballm", "#120f16", 0.08, coat=1), seg_=64), (1.35, -0.55, -2.38), 12, 1.0, seed=6)

# 구름 바다
rnd = random.Random(8)
for i in range(46):
    y = rnd.uniform(-2.5, 13)
    x = rnd.uniform(-1, 1) * (2.6 + max(0, y + 2) * 0.42)
    z = -3.25 - 0.035 * y + rnd.uniform(-0.25, 0.12) - (1.1 if y < 0.8 else 0)
    o = cloud((x, y, z), rnd.uniform(0.75, 1.25) * (1 + max(0, y) * 0.05), i)
    move(o, lambda f, p=Vector((x, y, z)), i=i: dict(loc=p + Vector((0.0025 * f * (1 if i % 2 else -1), 0, 0.03 * math.sin(f * 0.05 + i) - 2.2 * (1 - out3(seg(f, -4, 22)))))))
for i, (x, z, s) in enumerate([(-1.55, -3.05, 0.42), (-0.5, -3.1, 0.4), (0.5, -3.12, 0.42), (1.5, -3.06, 0.44)]):  # 넷이 앉은 구름
    move(cloud((x, -0.95, z), s, i + 1), lambda f, p=Vector((x, -0.95, z)), i=i: dict(loc=p + Vector((0, 0, 0.02 * math.sin(f * 0.06 + i) - 1.6 * (1 - out3(seg(f, -2, 20)))))))
bsdf(cloud_mat()).inputs["Base Color"].default_value = lin("#eff2fb")  # 그늘에 하늘빛이 돌게
bsdf(cloud_mat()).inputs["Emission Color"].default_value = lin("#cfe0ff")
bsdf(cloud_mat()).inputs["Emission Strength"].default_value = 0.3
for i in range(26):  # 빛 알갱이
    a = sphere(rnd.uniform(0.012, 0.026), material=mat("dust", "#fff2c0", 0.5, emit="#ffe08a", emit_k=2.5), seg_=10)
    p = Vector((rnd.uniform(-2, 2), rnd.uniform(-0.2, 2), rnd.uniform(-1, 3.2)))
    move(a, lambda f, p=p, i=i: dict(loc=p + Vector((0.1 * math.sin(f * 0.04 + i), 0, 0.006 * f)), scale=0.5 + 0.5 * math.sin(f * 0.13 + i * 1.7) ** 2))

# 마지막 화음에 양옆에서 터지는 색종이. 확 솟았다가 팔랑거리며 내려온다
paper = rbox(1, 0.12, 0.62, 0.05)
paper.data.materials.append(None)
inks = [mat(f"pp{i}", c, 0.4, coat=0.4) for i, c in enumerate(("#ff5410", "#ffb800", "#ff2f7a", "#2f8dff", "#25c46b"))]
for i in range(130):
    s = -1 if i % 2 else 1
    o = link(bpy.data.objects.new("paper", paper.data))
    o.material_slots[0].link = "OBJECT"
    o.material_slots[0].material = inks[i % 5]
    v = Vector((-s * rnd.uniform(0.6, 5.4), rnd.uniform(-1.6, 3.4), rnd.uniform(5.5, 14.5)))
    w, big, drop, ph = [rnd.uniform(-7, 7) for _ in range(3)], rnd.uniform(0.075, 0.125), rnd.uniform(0.45, 0.9), rnd.uniform(0, 6)

    def fly(f, s=s, v=v, w=w, big=big, drop=drop, ph=ph):
        t = max(0.0, (f - FINAL + 1) / FPS)
        k = (1 - math.exp(-3.4 * t)) / 3.4
        p = Vector((s * 2.3, 0.3, -1.9)) + v * k + Vector((0.12 * math.sin(3 * t + ph) * min(1, t), 0, -drop * t * min(1, t)))
        return dict(loc=p, rot=[ph + x * (k * 2.2 + 0.32 * t) for x in w], scale=big, show=f >= FINAL)
    move(o, fly)
bpy.data.objects.remove(paper)
cli()
