"""휘젓고: 폰을 삼킨 은하. 별 가루는 promo/edit/stars.py 가 그려 앞뒤로 겹치므로, 여기서는 폰과 글자만 투명 배경으로 뽑는다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *

sc, cam, st, ph, cap, log = floor("galaxy", "galaxy", "#0a0a20", "#05050f", "#ffe2a0", "", last=False, light=0.05, studio_=dict(key=0.1, fill=0.04, rim=0.3))
sc.render.film_transparent = True
cam_path(cam, lambda f: (Vector((0.9 - 1.8 * io(seg(f, 0, 60)), -8.6 + 0.9 * seg(f, 0, 45) - 0.6 * out3(seg(f, 45, 60)), 1.5 - 0.5 * seg(f, 0, 60))) + shake(f, 45, 0.16, 15), (0, 0, 0.1)))
E = lambda f: io(seg(f, 9, 44))
move(ph, lambda f: dict(loc=(0, 0, PHONE_Z + 0.08 * math.sin(f * 0.17) + 0.2 * E(f) - hop(f, 45, 0.25)), rot=(-0.05 - 0.1 * E(f), 0.1 * math.sin(f * 0.12) + 0.06 * E(f), 0.3 * math.sin(f * 0.09 - 0.4))))
# 은하의 빛이 폰을 물들인다
for i, (c, r, z, k, w) in enumerate([((1.0, 0.62, 0.25), 2.6, 0.7, 0.9, 1.0), ((1.0, 0.22, 0.25), 2.8, -1.4, 0.6, 1.3), ((0.12, 0.55, 1.0), 3.2, 1.0, 0.8, -1.0), ((0.12, 0.55, 1.0), 3.0, -2.0, 0.5, 0.8)]):
    o = area((0, -2, 0), (0, 0, 0), 1.6, k, c, f"glow{i}")
    a = [2.2 + i * math.pi / 2 - 0.05 * w * f - 1.8 * w * E(f) for f in span()]
    fr = list(span())

    def fn(f, a=a, r=r, z=z):
        t = a[f - fr[0]]
        p = Vector((r * math.cos(t), r * math.sin(t), z))
        return dict(loc=p, rot=(Vector((0, 0, -0.2)) - p).to_track_quat("-Z", "Y").to_euler("XYZ"))
    o.rotation_mode = "QUATERNION"
    move(o, lambda f, g=fn: dict(loc=g(f)["loc"], quat=g(f)["rot"].to_quaternion()))
    base = o.data.energy
    drive(o.data, "energy", lambda f, base=base: base * (0.7 + 1.3 * E(f) + 9 * math.exp(-max(0, f - 45) * 0.3) * (f >= 45)))
m = mat("cap", "#ffd76a", 0.25, coat=1, emit="#ffc640", emit_k=0.42)
hs = line("s4e", 0, m, None, -0.2)
for i, h in enumerate(hs):
    home, c = h.location.copy(), 2 * i / (len(hs) - 1) - 1  # 왼쪽 끝 -1, 오른쪽 끝 1

    def fn(f, i=i, home=home, c=c):
        k = spring((f - 3 - i * 6 / len(hs)) / FPS, 2.4, 6.5)
        w = f * 0.16 + i * 2.1
        out = out3(seg(f, 45, 60))
        return dict(loc=home + Vector((0.05 * math.cos(w), -0.1 * E(f), 0.07 * math.sin(w))) + Vector((c * 1.6, -3.5, 0.5)) * out, rot=(0, 0.1 * math.sin(w) + c * 0.6 * out, 0.25 * math.sin(w * 0.7) * E(f)), scale=k, show=f > 2)
    move(h, fn)
# 별 가루가 같은 카메라로 그려지도록 적어 둔다
rows = []
for f in span():
    sc.frame_set(f)
    rows.append([list(r) for r in cam.matrix_world.inverted()])
json.dump({"start": span()[0], "view": rows, "lens": cam.data.lens, "shift": cam.data.shift_y, "phone": [list(ph.matrix_world.translation)]}, open(os.path.join(WORK, "s4e_cam.json"), "w"))
sc.frame_set(0)
cli()
