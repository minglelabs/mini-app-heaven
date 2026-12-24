"""쌓고: 박자마다 층이 하나씩 밀려 들어와 폰을 떠받쳐 올린다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *

sc, cam, st, ph, cap, log = floor("stairs", "stairs", "#48b2ff", "#bfe7ff", "#0f2f57", "", light=0.55, studio_=dict(key=0.62, fill=0.2, rim=0.7))
HITS = log["hits"][:3]
TH = 0.36
FOOT = PHONE_Z - PHONE_H / 2 - 0.02


def hue(i):  # 앱과 같은 무지개 순서
    import colorsys
    r, g, b = colorsys.hls_to_rgb(((i * 27 + 330) % 360) / 360, 0.64, 0.92)
    return "#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255))


def sink(f):  # 한 층 올라갈 때마다 탑이 한 칸 내려앉는다(카메라가 따라 올라간다)
    return -sum(TH * back(seg(f, h, h + 7), 1.4) for h in HITS)


cam_path(cam, lambda f: (Vector((-0.5 + 0.35 * seg(f, 0, 60), -8.6, 1.0 - 0.25 * seg(f, 0, 60))) + sum((shake(f, h, 0.05, 9, h) for h in HITS), Vector()), (0, 0, 0.1)))


def jump(f):
    z = 0
    for h in HITS:
        if h - 9 <= f <= h:
            k = seg(f, h - 9, h)
            z = 0.5 * 4 * k * (1 - k)
    return z + sum(hop(f, h, 0.07) for h in HITS)


move(ph, lambda f: dict(loc=(0, 0, PHONE_Z + jump(f)), rot=(-0.03 - 0.06 * jump(f), 0.05 * math.sin(f * 0.21) * min(1, jump(f) * 3), -0.14 + 0.05 * math.sin(f * 0.07))))

tower = empty("tower", st)
move(tower, lambda f: dict(loc=(0, 0, sink(f))))
BASE = 12
for i in range(9):  # 이미 쌓인 층
    m = mat(f"s{i}", hue(BASE - i), 0.36, coat=0.5)
    rbox(2.5, 1.5, TH - 0.025, 0.075, m, tower, (0, 0.7, FOOT - TH / 2 - i * TH), (0, 0, 0), 5)
glow = mat("glow", "#ffffff", 0.4, emit="#ffffff", emit_k=2.2)
for n, h in enumerate(HITS):
    m = mat(f"n{n}", hue(BASE + 1 + n), 0.36, coat=0.5)
    o = rbox(2.5, 1.5, TH - 0.025, 0.075, m, tower, (0, 0, 0), (0, 0, 0), 5)
    side = -1 if n % 2 else 1

    def fn(f, n=n, h=h, side=side):
        k = seg(f, h - 13, h)
        x = side * 4.6 * (1 - io(k) * 0.35 - 0.65 * k)
        sq = hop(f, h, 0.1)
        return dict(loc=(x if f < h else 0, 0.7, FOOT + TH / 2 + n * TH + sq * 0.3), scale=(1 - sq * 0.35, 1 - sq * 0.35, 1 + sq), show=f >= h - 13)
    move(o, fn)
    # 딱 맞으면 퍼지는 네모 물결
    pts = [Vector((p[0], p[1])) for p in rrect(2.5, 1.5, 0.12, 6)]
    v, fc = [], []
    for j, p in enumerate(pts):
        d = p.normalized()
        v += [(p.x, p.y, 0), (p.x + d.x * 0.035, p.y + d.y * 0.035, 0), (p.x + d.x * 0.035, p.y + d.y * 0.035, 0.03), (p.x, p.y, 0.03)]
    N = len(pts)
    for j in range(N):
        a, b = j * 4, (j + 1) % N * 4
        fc += [(a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2), (a + 2, b + 2, b + 3, a + 3), (a + 3, b + 3, b, a)]
    ring = mesh_obj("ring", v, fc, glow, tower)
    move(ring, lambda f, h=h, n=n: dict(loc=(0, 0.7, FOOT + n * TH), scale=(1.0 + 0.6 * out3(seg(f, h, h + 12)),) * 2 + (max(0.02, 1 - seg(f, h, h + 12)),), show=h <= f < h + 12))
    puff(tower, (side * -0.6, -0.7, FOOT + n * TH), h, 16, 2.6, 0.045, mat("spark", "#fff6d8", 0.4, emit="#fff1c0", emit_k=0.8), n, 0.8, spread=(1.7, 0.5, 0.4), life=20)

# 천국 도착: 고리가 폰 위로 내려온다
gold = mat("gold", "#ffbe1a", 0.16, coat=1, metal=0.35, emit="#ff9d00", emit_k=0.3)
halo = torus(0.72, 0.08, gold, None)
move(halo, lambda f: dict(loc=(0, 0, mix(4.4, 1.5, spring((f - HITS[1] + 3) / FPS, 1.9, 5)) + 0.5 * jump(f) + 7 * in3(seg(f, 53, 60))), rot=(0.3 + 0.06 * math.sin(f * 0.2), 0.05 * math.cos(f * 0.17), 0), show=f > HITS[1] - 4))

for i, (x, y, z, s) in enumerate([(-2.5, 3, -1.1, 0.9), (2.7, 4, 0.5, 1.0), (-2.9, 5, 2.4, 1.1), (2.4, 2.6, -2.7, 0.8), (3.2, 6, 3.4, 1.2), (-1.8, -1.9, -2.75, 0.45), (1.75, -2.1, 2.2, 0.28)]):
    o = cloud((x, y, z), s, i, st)
    move(o, lambda f, p=Vector((x, y, z)), i=i: dict(loc=p + Vector((0.004 * f * (-1) ** i, 0, sink(f) * (0.9 if y < 3 else 0.5)))))

# 글자도 하나씩 떨어져 쌓인다
hs = line("s4b", 0, mat("ink", "#0f2f57", 0.24, coat=1), st, 0.1)
for i, h in enumerate(hs):
    at = 4 + round(i * 12 / len(hs))
    home = h.location.copy()
    move(h, lambda f, at=at, home=home, i=i: dict(loc=home + Vector((0, 0, 3.4 * (1 - in3(seg(f, at - 6, at)) if f < at else 0) + (hop(f, at, 0.16) if f >= at else 0) + sum(hop(f, x, 0.05) for x in HITS))),
                                               rot=(0, (0.05 if i % 2 else -0.04) * seg(f, at, at + 3), 0), scale=(1 - 1.2 * hop(f, at, 0.12), 1, 1 + 1.6 * hop(f, at, 0.12)), show=f >= at - 6))
cli()
