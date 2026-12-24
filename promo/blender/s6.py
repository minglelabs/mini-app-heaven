"""직접 만들어 바로 올리고. HTML 파일 하나가 폰에 꽂혀 게임이 되고, 올리면 다른 폰들에도 바로 뜬다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *

sc = reset(150, samples=48)
DROP, PRESS, UP = 30, 75, 78
ramp = world("#ffe0ae", "#fff3df", 0.62)
el = ramp.color_ramp.elements
A, B = [lin("#fff3df"), lin("#ffe0ae")], [lin("#f3fff6"), lin("#7deda8")]
for i in (0, 1):
    for ch in range(3):
        drive(ramp.id_data, f'nodes["{ramp.name}"].color_ramp.elements[{i}].color', lambda f, i=i, ch=ch: mix(A[i][ch], B[i][ch], float(f >= UP + 6)), ch)
studio(0.62, 0.2, 0.7)
cam = camera(50, dof=8.6, fstop=2.4, shift=SAFE)
cam_path(cam, lambda f: (Vector((0.5 * math.cos(f * 0.03), -8.6 - 2.6 * io(seg(f, 96, 132)), 0.6 + 0.2 * seg(f, 0, 75))) + shake(f, DROP, 0.05, 10) + shake(f, PRESS, 0.05, 10, 2), Vector((0, 0, 0.12))))


def climb(f):  # 올리기를 누르면 폰이 솟는다
    t = max(0.0, f - UP) / FPS
    d = 13.0
    return d * io(clamp(t / 0.62))


old, new = empty("old"), empty("new")
move(old, lambda f: dict(loc=(0, 0, -climb(f)), show=f < UP + 14))
move(new, lambda f: dict(loc=(0, 0, 13 - climb(f)), show=f >= UP - 1))

ph = phone("create")
# 올리기 화면의 제목이 카메라 구멍과 겹친다. 피드로 돌아온 다음에야 구멍을 보인다
move(next(o for o in ph.children if o.name.startswith("lens")), lambda f: dict(show=f >= PRESS + 2))
move(ph, lambda f: dict(loc=(0, 0, PHONE_Z + hop(f, DROP, 0.16) + hop(f, PRESS, 0.09) + 0.55 * math.sin(math.pi * seg(f, UP, UP + 20)) + hop(f, 120, 0.1)),
                        rot=(-0.05 + hop(f, DROP, 0.12) - 0.25 * math.sin(math.pi * seg(f, UP, UP + 20)), 0.02 * math.sin(f * 0.13), -0.14 + 0.05 * math.sin(f * 0.06))))
log = json.load(open(os.path.join(WORK, "clips", "create.json")))["touch"]
# 파일은 저절로 꽂히므로 손은 "천국에 올리기" 부터 나온다
quiet = [[[t[0][0], t[0][1], 0 if i < 60 else t[0][2]]] for i, t in enumerate(log)]
hand_ = touch_hand(ph, quiet)
fix = empty("off", ph)
hand_.parent = fix
move(fix, lambda f: dict(loc=(1.7 * (1 - out3(seg(f, 56, 68))), -0.5 * (1 - out3(seg(f, 56, 68))), -1.9 * (1 - out3(seg(f, 56, 68))))))

# HTML 파일 카드
card = empty("card")
paper, orange, fold = mat("paper", "#fffdf7", 0.45, coat=0.3), mat("tag", "#ff5410", 0.28, coat=1), mat("fold", "#ffd9ad", 0.45)
w, h, c = 1.02, 1.3, 0.3
bm = bmesh.new()
pts = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2 - c), (w / 2 - c, h / 2), (-w / 2, h / 2)]
a_, b_ = [bm.verts.new((x, -0.05, z)) for x, z in pts], [bm.verts.new((x, 0.05, z)) for x, z in pts]
bm.faces.new(a_); bm.faces.new(b_[::-1])
for i in range(5):
    j = (i + 1) % 5
    bm.faces.new((a_[j], a_[i], b_[i], b_[j]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bmesh.ops.bevel(bm, geom=[e for e in bm.edges], offset=0.035, segments=3, profile=0.5, affect="EDGES")
weighted(from_bm("paper", bm, paper, card))
mesh_obj("fold", [(w / 2 - c, -0.062, h / 2 - 0.01), (w / 2 - c, -0.062, h / 2 - c), (w / 2 - 0.01, -0.062, h / 2 - c)], [(0, 1, 2)], fold, card)


def stroke(pts, r, material, parent):
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        a, b = Vector((x0, 0, z0)), Vector((x1, 0, z1))
        o = cylinder(r, (b - a).length, material, parent, tuple((a + b) / 2), seg_=24)
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = (b - a).to_track_quat("Z", "Y")
    for x, z in pts:
        sphere(r, (x, 0, z), material=material, parent=parent, seg_=24)


code = empty("code", card, (0, -0.075, 0.03))
stroke([(-0.17, 0.17), (-0.33, 0), (-0.17, -0.17)], 0.045, orange, code)
stroke([(0.17, 0.17), (0.33, 0), (0.17, -0.17)], 0.045, orange, code)
stroke([(0.06, 0.23), (-0.06, -0.23)], 0.045, orange, code)
letters("HTML", 0.25, orange, card, (0, -0.06, -0.43), depth=0.35)
slot = Vector((0, -PHONE_D / 2, PHONE_Z + (0.5 - 336 / 844) * SCREEN_H))


def fly(f):
    a = back(clamp(seg(f, -8, 12)), 1.2)
    k = in3(seg(f, 17, DROP))
    p = Vector((-3.4, -2.4, 0.2)).lerp(Vector((-0.42, -1.9, -1.0)), a) + Vector((0, 0, 0.06 * math.sin(f * 0.25)))
    p = p.lerp(Vector((-0.35, -2.6, 0.9)), math.sin(math.pi * k) * 0.6).lerp(slot, k)
    return dict(loc=p, rot=(0.12 * (1 - k), 0.2 * math.sin(f * 0.13) * (1 - k), mix(-0.35, 0, k) + 2 * math.pi * io(seg(f, 15, DROP))), scale=mix(1.12, 0.42, k), show=f < DROP + 1)


move(card, fly)
ring = mat("ring", "#ff5410", 0.4, emit="#ff7a2a", emit_k=0.8)
for d in (0, 4):
    r = torus(0.5, 0.028, ring, None, slot, (math.pi / 2, 0, 0))
    move(r, lambda f, d=d: dict(loc=slot + Vector((0, -0.06, 0)), rot=(math.pi / 2, 0, 0), scale=0.3 + 2.2 * out3(seg(f, DROP + d, DROP + d + 13)), show=DROP + d <= f < DROP + d + 11))
puff(old, slot + Vector((0, -0.2, 0)), DROP, 26, 3.6, 0.05, mat("bit1", "#2fd36f", 0.35, coat=0.6), 1, 1.0, spread=(1.4, 0.8, 1.2))
puff(old, slot + Vector((0, -0.2, 0)), DROP, 18, 3.2, 0.045, mat("bit2", "#ff5410", 0.35, coat=0.6), 2, 1.0, spread=(1.4, 0.8, 1.2))

ink = mat("cap", "#3a1a08", 0.24, coat=1)
row = lambda i, m, g, at, y=0.0: pop(line("s6", i, m, g, y), at, min(2, 6 / len(SAY["s6"][i][0])))
row(0, ink, old, -2, -0.1)
row(1, ink, old, 3, -0.1)
ink2 = mat("cap2", "#06331a", 0.24, coat=1)
sign = empty("sign", new)  # 카메라가 물러나도 글자는 작아지지 않게
move(sign, lambda f: dict(loc=(0, -0.1, 1.2), scale=1 + 0.2 * io(seg(f, 96, 132))))
row(2, ink2, sign, 90)
row(3, ink2, sign, 94)

for g, hue in ((old, 0), (new, 1)):
    rnd = random.Random(3 + hue)
    for i, (x, y, z, s) in enumerate([(-2.3, 2.2, -2.2, 1.0), (2.4, 2.6, -1.9, 1.05), (-2.7, 3.4, 0.9, 0.85), (3.7, 4, 1.2, 1.0), (0.2, 3.2, -3.1, 1.3)]):
        cloud((x, y, z), s, i + hue, g)
cloud_band(old, 6.5, 1)

# 올리자마자 다른 사람들 폰에도 같은 게임이 뜨고, 한 명씩 차례로 누른다
tapped = [[[t[0][0], t[0][1], t[0][2] if i >= 118 else 0]] for i, t in enumerate(log)]
for i, (x, y, z, rz, at, late, body, sleeve) in enumerate([
        (-1.72, 1.5, 0.1, 0.36, 103, 8, "#ffd5e3", "#ff3f7c"), (1.74, 1.5, 0.32, -0.36, 107, 15, "#cfe9ff", "#1f8bff"),
        (-1.5, 0.9, -3.25, 0.3, 111, 19, "#fff0b8", "#ffb300"), (1.62, 0.9, -3.05, -0.3, 115, 22, "#e3d6ff", "#8a4dff")]):
    q = phone("create", -late, body=body)
    touch_hand(q, tapped, -late, sleeve=sleeve, side=1 if x > 0 else -1)

    def fn(f, p=Vector((x, y, z)), rz=rz, at=at, i=i, late=late):
        k = spring((f - at) / FPS, 2.0, 6)
        return dict(loc=p + Vector((0, 0, -3.5 * (1 - k) + 0.05 * math.sin(f * 0.12 + i) + hop(f, 120 + late, 0.12))), rot=(0, 0.04 * math.sin(f * 0.1 + i), rz + (1 - k) * 2.5), scale=max(0, k) * 0.86, show=f > at)
    move(q, fn)
cli()
