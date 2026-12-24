"""타고: 폰을 휘감고 내려오는 물 미끄럼틀. 오리 가족이 앞을 지나간다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from props import duck

sc, cam, st, ph, cap, log = floor("duck", "duck", "#35dbe0", "#b9f7f0", "#06343a", "", light=0.6, studio_=dict(key=0.66, fill=0.22, rim=0.7))
cam_path(cam, lambda f: (Vector((0.5 - 0.5 * seg(f, 0, 60), -8.6, 1.0)), (0, 0, 0.05)))
move(ph, lambda f: dict(loc=(0, 0.05, PHONE_Z + 0.05 + 0.05 * math.sin(f * 0.2)), rot=(-0.05 + 0.03 * math.sin(f * 0.2 + 1), 0.05 * math.sin(f * 0.16), 0.16 - 0.3 * seg(f, 0, 60))))

# 길: 왼쪽 뒤 하늘에서 내려와 폰 뒤를 돌아 앞으로 나온다
ctrl = [(-7, 9, 5.6), (-3.6, 6, 3.6), (-1.7, 3.2, 1.9), (0.2, 1.75, 0.85), (1.75, 1.0, 0.0), (2.05, -0.5, -0.9), (0.95, -1.75, -1.78), (-0.7, -2.0, -2.3), (-2.5, -1.9, -2.7), (-5, -1.6, -3.1)]
pts = []
for i in range(1, len(ctrl) - 2):
    p0, p1, p2, p3 = (Vector(c) for c in ctrl[i - 1:i + 3])
    for k in range(40):
        t = k / 40
        pts.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
L = [0.0]
for a, b in zip(pts, pts[1:]):
    L.append(L[-1] + (b - a).length)
TOTAL = L[-1]


def on(s):
    s = clamp(s, 0, TOTAL - 1e-4)
    i = max(0, np.searchsorted(L, s, "right") - 1)
    i = min(i, len(pts) - 2)
    p = pts[i].lerp(pts[i + 1], (s - L[i]) / (L[i + 1] - L[i]))
    a, b = pts[max(0, i - 5)], pts[min(len(pts) - 1, i + 6)]
    fwd = (b - a).normalized()
    c = pts[min(len(pts) - 1, i + 12)] - pts[i] * 2 + pts[max(0, i - 12)]
    side = fwd.cross(Vector((0, 0, 1))).normalized()
    bank = clamp(c.dot(side) * 1.1, -0.6, 0.6)  # 굽은 쪽으로 기운다
    up = (Quaternion(fwd, bank) @ side.cross(fwd)).normalized()
    return p, fwd, up


R = 0.56


def sweep(name, prof, material, n=260, closed=False, uv=None):
    v, f, tex = [], [], []
    m = len(prof)
    for i in range(n):
        s = TOTAL * i / (n - 1)
        p, fw, up = on(s)
        sd = fw.cross(up)
        for j, (a, b) in enumerate(prof):
            v.append(p + sd * a + up * b)
            tex.append((s, j / (m - 1)))
    for i in range(n - 1):
        for j in range(m if closed else m - 1):
            k = (j + 1) % m
            f.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
    return mesh_obj(name, v, f, material, st, True, tex)


def arc(r, a, b, n=22, lift=0.0):
    return [(r * math.sin(t), lift + r * (1 - math.cos(t))) for t in np.linspace(a, b, n)]


A = 1.75
pink = mat("tube", "#ff4f72", 0.26, coat=0.9)
wall = arc(R, -A, A, 28) + [(x * 1.09, y * 1.09 - 0.05) for x, y in arc(R, -A, A, 28)][::-1]
sweep("tube", wall, pink, closed=True)
white = mat("rim", "#ffffff", 0.22, coat=1)
for sgn in (-1, 1):
    cx, cy = R * 1.045 * math.sin(A) * sgn, R * 1.045 * (1 - math.cos(A)) - 0.025
    sweep("rim", [(cx + 0.075 * math.cos(t), cy + 0.075 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14, endpoint=False)], white, closed=True)

# 물: 길을 따라 흐르는 흰 줄무늬
wm = mat("water", "#1fb6ff", 0.1, coat=1)
nt = wm.node_tree
N, K = nt.nodes.new, nt.links.new
tc, mp, no, rp = N("ShaderNodeTexCoord"), N("ShaderNodeMapping"), N("ShaderNodeTexNoise"), N("ShaderNodeValToRGB")
mp.inputs["Scale"].default_value = (0.75, 9, 1)
no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = 1.6, 2
e = rp.color_ramp.elements
e[0].position, e[0].color = 0.52, lin("#22b4ff")
e[1].position, e[1].color = 0.62, lin("#f4fdff")
K(tc.outputs["UV"], mp.inputs[0]); K(mp.outputs[0], no.inputs[0]); K(no.outputs[0], rp.inputs[0]); K(rp.outputs[0], bsdf(wm).inputs["Base Color"])
SPEED = 4.3
drive(nt, f'nodes["{mp.name}"].inputs[1].default_value', lambda f: -SPEED * 0.75 * f / FPS, 0)
sweep("water", arc(R * 0.985, -1.05, 1.05, 18, 0.035), wm)

HEAD0 = TOTAL * 0.45
for i in range(15):
    big = i == 0
    d = duck(big, st)
    size = 0.62 if big else 0.36
    gap = 0 if big else 0.72 + (i - 1) * 0.44

    def fn(f, i=i, size=size, gap=gap):
        s = HEAD0 + SPEED * (f / FPS) * 0.86 - gap
        p, fw, up = on(s)
        sway = 0.13 * math.sin(s * 2.3 + 0.6)
        up = Quaternion(fw, -sway * 1.6) @ up
        sd = fw.cross(up)
        q = p + sd * sway * 1.4 + up * (0.05 + 0.02 * math.sin(f * 0.7 + i * 1.7))
        rot = Matrix((sd, -fw, up)).transposed()  # x 옆, -y 앞, z 위
        if rot.determinant() < 0:
            rot = Matrix((-sd, -fw, up)).transposed()
        rot = rot @ Matrix.Rotation(0.12 * math.sin(f * 0.55 + i * 1.3), 3, "Y")
        return dict(loc=q, quat=rot.to_quaternion(), scale=size, show=0.05 < s < TOTAL - 0.05)
    move(d, fn)

# 머리 오리가 가르는 물보라
rnd = random.Random(4)
foam = mat("foam", "#ffffff", 0.35, emit="#ffffff", emit_k=0.2)
drop = sphere(1, material=foam, seg_=14)
dm = drop.data
bpy.data.objects.remove(drop)
for i in range(170):
    born = rnd.uniform(-14, 60)
    s0 = HEAD0 + SPEED * 0.86 * born / FPS + rnd.uniform(-0.5, 0.1)
    if not 0 < s0 < TOTAL:
        continue
    p, fw, up = on(s0)
    sd = fw.cross(up) * rnd.choice((-1, 1))
    v = fw * SPEED * 0.55 + sd * rnd.uniform(0.7, 2.0) + up * rnd.uniform(1.2, 3.0)
    p0 = p + sd * 0.2 + up * 0.1
    r = rnd.uniform(0.02, 0.065)
    o = link(bpy.data.objects.new("drop", dm), st)

    def fn(f, born=born, p0=p0, v=v, r=r):
        t = (f - born) / FPS
        k = 0 if t <= 0 else max(0, 1 - (t / 0.75) ** 2)
        t = max(0, t)
        return dict(loc=p0 + v * t + Vector((0, 0, -4.6 * t * t)), scale=r * k, show=k > 0)
    move(o, fn)

# 비치볼
ballm = mat("beach", "#ffffff", 0.25, coat=1)
nt = ballm.node_tree
tc, sp, at, mu, fr_, rp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeMath"), nt.nodes.new("ShaderNodeMath"), nt.nodes.new("ShaderNodeMath"), nt.nodes.new("ShaderNodeValToRGB")
at.operation, mu.operation, fr_.operation = "ARCTAN2", "MULTIPLY_ADD", "FRACT"
mu.inputs[1].default_value, mu.inputs[2].default_value = 1 / (2 * math.pi), 0.5
rp.color_ramp.interpolation = "CONSTANT"
cols = ["#ff3b4e", "#ffffff", "#ffc61a", "#ffffff", "#2f74ff", "#ffffff"]
el = rp.color_ramp.elements
el[0].color, el[0].position = lin(cols[0]), 0
el[1].color, el[1].position = lin(cols[1]), 1 / 6
for i in range(2, 6):
    x = el.new(i / 6)
    x.color = lin(cols[i])
L_ = nt.links.new
L_(tc.outputs["Object"], sp.inputs[0]); L_(sp.outputs["Y"], at.inputs[0]); L_(sp.outputs["X"], at.inputs[1]); L_(at.outputs[0], mu.inputs[0]); L_(mu.outputs[0], fr_.inputs[0]); L_(fr_.outputs[0], rp.inputs[0]); L_(rp.outputs[0], bsdf(ballm).inputs["Base Color"])
for i, (x, y, z, r) in enumerate([(-1.5, -0.6, 0.75, 0.42), (1.95, 2.4, 2.35, 0.5)]):
    o = sphere(r, material=ballm, parent=st, seg_=64)
    move(o, lambda f, p=Vector((x, y, z)), i=i: dict(loc=p + Vector((0.1 * math.sin(f * 0.09 + i), 0, 0.34 * abs(math.sin(f * math.pi / 30 + i * 0.8)))), rot=(0.5 + f * 0.07, 0.3 + i, f * 0.05)))
for i, (x, y, z, s) in enumerate([(-2.6, 5, 0.3, 1.0), (3.0, 6, 0.9, 1.1)]):
    cloud((x, y, z), s, i + 2, st)

# 글자는 물결을 탄다
hs = line("s4c", 0, mat("ink", "#06343a", 0.24, coat=1), st, 0.1)
for i, h in enumerate(hs):
    home = h.location.copy()

    def fn(f, i=i, home=home):
        k = spring((f - 3 - i * 6 / len(hs)) / FPS, 2.2, 6)
        w = f * 0.23 - i * max(0.75, 2.2 / len(hs))
        return dict(loc=home + Vector((-(1 - k) * 3.2, 0, 0.11 * math.sin(w))), rot=(0, 0.13 * math.cos(w) - (1 - k) * 0.7, 0), show=f > 2)
    move(h, fn)
cli()
