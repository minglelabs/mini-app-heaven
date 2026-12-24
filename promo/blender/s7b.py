"""플레이하는 광고. 한 판 끝난 자리의 버튼을 누르면, 폰 화면에서 진짜 가게가 솟아오른다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from props import cut

sc = reset(90, samples=48)
TAP = 60
world("#ffd02e", "#ffb400", 0.62)
studio(0.66, 0.22, 0.65)
cam = camera(50, dof=8.4, fstop=2.4, shift=SAFE)
lie = lambda f: spring((f - TAP - 3) / FPS, 1.5, 6.5)


def path(f):
    z = io(seg(f, 30, 55)) * (1 - out3(seg(f, TAP + 2, TAP + 12)))  # 버튼으로 바짝
    u = out3(seg(f, TAP + 2, TAP + 18))
    p = Vector((0.3, -8.6, 0.5)).lerp(Vector((0.55, -5.2, -0.75)), z).lerp(Vector((0.0, -9.0, 3.0)), u)
    return p + shake(f, TAP + 5, 0.08, 12), Vector((0, 0, 0.12)).lerp(Vector((0.18, 0, -0.9)), z).lerp(Vector((0, 0, 0.42)), u)


cam_path(cam, path)
ph = phone("ad")
move(ph, lambda f: dict(loc=Vector((0, 0, PHONE_Z + hop(f, 0, 0.1) + hop(f, TAP, 0.06))).lerp(Vector((0, 0.1, -1.35)), lie(f)), rot=(mix(-0.03, -1.12, lie(f)), 0, mix(0.1 + 0.03 * math.sin(f * 0.1), -0.12, lie(f)))))
log = json.load(open(os.path.join(WORK, "clips", "ad.json")))["touch"]
hd = touch_hand(ph, log)
out = empty("out", ph)
hd.parent = out
move(out, lambda f: dict(loc=Vector((1.5, -0.6, -2.2)) * in3(seg(f, TAP + 6, TAP + 15)), show=f < TAP + 15))

ink = mat("cap", "#17251a", 0.24, coat=1)
A = letters("플레이하는", 0.7, ink, None, (0, -0.1, 2.66))
B = letters("광고", 1.02, ink, None, (0, -0.1, 1.86))
for hs, at in ((A, -3), (B, 7)):
    for i, h in enumerate(hs):
        def fn(f, home=h.location.copy(), at=at, i=i):
            k = spring((f - at - i * 1.5) / FPS, 2.7, 7.5)
            z = io(seg(f, 30, 50)) * (1 - out3(seg(f, TAP + 2, TAP + 14)))
            u = out3(seg(f, TAP + 2, TAP + 18))
            return dict(loc=home + Vector((0, 0.6 * u, -0.5 * (1 - k) + 1.2 * z + 0.34 * u + 0.018 * math.sin(f * 0.12 + i))), rot=(-0.3 * u, (1 - k) * 0.4 * (-1) ** i, 0.04 * math.sin(f * 0.09 + i)), scale=clamp(k, 0, 1.3), show=f > at + i * 1.5)
        move(h, fn)

# 김밥집: 폰 화면 가운데서 솟는다
shop = empty("shop", None, (0, 0.05, -1.22))
cream, red, white, wood, glass, green = mat("wall", "#fff0d2", 0.5, coat=0.2), mat("awn", "#ff3d22", 0.35, coat=0.6), mat("awn2", "#fffaf0", 0.35, coat=0.6), mat("wood", "#c97a3a", 0.5), mat("pane", "#ffe9a8", 0.2, emit="#ffd66b", emit_k=0.7), mat("sign", "#17251a", 0.3, coat=0.8)
rbox(1.7, 1.1, 0.14, 0.05, wood, shop, (0, 0, 0.07))
rbox(1.5, 0.95, 1.2, 0.07, cream, shop, (0, 0.03, 0.72))
rbox(0.38, 0.06, 0.72, 0.04, wood, shop, (-0.42, -0.46, 0.5))
sphere(0.03, (-0.29, -0.51, 0.5), material=mat("knob", "#ffc928", 0.2, metal=0.5), parent=shop, seg_=16)
rbox(0.68, 0.06, 0.46, 0.04, wood, shop, (0.3, -0.46, 0.62))
rbox(0.58, 0.07, 0.36, 0.03, glass, shop, (0.3, -0.47, 0.62))
for i in range(8):  # 줄무늬 차양
    o = rbox(1.62 / 8 + 0.002, 0.52, 0.07, 0.03, red if i % 2 == 0 else white, shop, (-0.81 + 1.62 / 16 + i * 1.62 / 8, -0.62, 1.1), (0.45, 0, 0))
rbox(1.62, 1.08, 0.12, 0.05, red, shop, (0, 0.03, 1.36))
rbox(1.24, 0.14, 0.5, 0.08, green, shop, (0, -0.3, 1.68))
letters("김밥", 0.42, mat("signt", "#ffd23f", 0.3, coat=0.8, emit="#ffc21a", emit_k=0.35), shop, (0, -0.4, 1.68), depth=0.6)
for i, x in enumerate((0.12, 0.3, 0.48)):  # 창가에 놓인 김밥
    cut(0.085, 0.06, i, shop, (x, -0.55, 0.49), (0, 0, 0))
move(shop, lambda f: dict(loc=(0, 0.05, -1.3), rot=(0, 0, -0.16 + 0.9 * (1 - spring((f - TAP - 5) / FPS, 1.6, 6))), scale=np.array([1, 1, 1]) * clamp(spring((f - TAP - 5) / FPS, 2.3, 6.2), 0, 1.4) * 1.12, show=f > TAP + 5))

# 지도 핀
pin = empty("pin")
pm = mat("pinm", "#ff3d22", 0.18, coat=1)
bm = bmesh.new()
prof = [(0.0, -0.62)] + [(0.36 * math.sin(a), 0.36 * -math.cos(a)) for a in np.linspace(0.62, math.pi, 26)]
bm.verts.ensure_lookup_table()
AA = 48
rows = [[bm.verts.new((max(r, 1e-4) * math.cos(2 * math.pi * i / AA), max(r, 1e-4) * math.sin(2 * math.pi * i / AA), z)) for i in range(AA)] for r, z in prof]
for a_, b_ in zip(rows, rows[1:]):
    for i in range(AA):
        bm.faces.new((a_[i], a_[(i + 1) % AA], b_[(i + 1) % AA], b_[i]))
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
from_bm("pin", bm, pm, pin)
sphere(0.15, (0, -0.27, 0), (1, 0.6, 1), mat("dot", "#ffffff", 0.3), pin)
move(pin, lambda f: dict(loc=(1.12, -0.35, mix(4.2, 0.95, spring((f - TAP - 12) / FPS, 1.7, 5.5)) + 0.07 * math.sin(f * 0.25)), rot=(0, 0.1, 0.4 * math.sin(f * 0.12)), scale=0.8, show=f > TAP + 11))
cols = ["#ff3d22", "#2fd36f", "#ffffff", "#17251a", "#1f8bff"]
for i, c in enumerate(cols):
    puff(None, (0, -0.2, -0.5), TAP + 5, 15, 5.0, 0.05, mat(f"conf{i}", c, 0.4, coat=0.5), i, 2.6, spread=(1.3, 0.8, 1.1), life=34)
for i, (x, y, z, r, rx) in enumerate([(-1.75, 1.2, 0.6, 0.45, 0.4), (1.8, 1.5, 0.1, 0.4, 0.7), (-1.5, -1.6, -2.5, 0.42, 0.3), (1.7, -1.2, -2.6, 0.4, 0.5)]):
    o = cut(r, r * 0.55, i, None)
    move(o, lambda f, p=Vector((x, y, z)), i=i, rx=rx: dict(loc=p + Vector((0, 0, 0.08 * math.sin(f * 0.1 + i) + hop(f, 0, 0.1) + hop(f, TAP + 5, 0.2))), rot=(rx + 0.012 * f, 0.3, -0.35 + 0.01 * f * (-1) ** i)))
for i, (x, y, z, s) in enumerate([(-2.4, 3, -2.9, 1.2), (2.4, 3.2, -2.7, 1.2), (0, 3.6, -3.4, 1.5)]):
    cloud((x, y, z), s, i)
cli()
