"""부르고: 폰을 둘러싼 젤리 성가대. 손가락이 쓸고 지나가면 하프처럼 차례로 노래한다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from props import jelly, springy

sc, cam, st, ph, cap, log = floor("jelly", "jelly", "#ffa3c4", "#ff7fae", "#4d0a2c", "", light=0.62, studio_=dict(key=0.66, fill=0.24, rim=0.85))
NOTES = [(f0 + k * 4, n) for n, (f0, *_) in enumerate(log["song"]) for k in range(3)]
BEATS = [s[0] for s in log["song"]]
cam_path(cam, lambda f: (Vector((-0.4 + 0.8 * seg(f, 0, 60), -8.6, 1.1)), (0, 0, 0.1)))
move(ph, lambda f: dict(loc=(0, -0.55, PHONE_Z + 0.06 * math.sin(f * 0.2) + sum(hop(f, b, 0.06) for b in BEATS)), rot=(-0.03, 0.06 * math.sin(f * math.pi / 15), 0.12 * math.sin(f * 0.08 + 0.6))))


steps = ["#ff8fb6", "#ffa6c6", "#ffbdd5", "#ffd2e3"]
ROW = [(-2.62, -0.35), (-1.42, 0.75), (-0.2, 1.85), (1.02, 2.95)]
for i, (z, y) in enumerate(ROW):
    o = rbox(7, 1.25, 6, 0.16, mat(f"step{i}", steps[i], 0.5, coat=0.3), st, (0, y + 0.05, z - 3), (0, 0, 0), 6)
    if i == 0:  # 맨 앞 단은 세상이 넘어갈 때 폰을 가리지 않게 뒤로 물러난다
        move(o, lambda f, y=y, z=z: dict(loc=(0, y + 0.05 + 1.05 * io(seg(f, 53, 57)), z - 3)))
b0, b1, b2 = BEATS
END = 58
jelly(st, "#ff2f55", (-1.28, ROW[0][1] - 0.1, ROW[0][0]), 0.62, [(b0, b0 + 10), (b2 + 3, END)], 24, 0.22)
jelly(st, "#ff7a1a", (1.3, ROW[0][1] - 0.1, ROW[0][0]), 0.62, [(b0 + 6, b0 + 15), (b2 + 5, END)], 9, -0.22)
jelly(st, "#ffb400", (-1.42, ROW[1][1], ROW[1][0]), 0.56, [(b0 + 3, b0 + 12), (b1 + 6, b1 + 14), (b2 + 1, END)], 40, 0.2)
jelly(st, "#19b35b", (1.42, ROW[1][1], ROW[1][0]), 0.56, [(b1, b1 + 10), (b2 + 2, END)], 21, -0.2)
jelly(st, "#6b3dff", (-1.5, ROW[2][1], ROW[2][0]), 0.56, [(b1 + 3, b1 + 12), (b2, END)], 33, 0.16)
jelly(st, "#1f8bff", (1.5, ROW[2][1], ROW[2][0]), 0.56, [(b0 + 8, b0 + 16), (b2 + 4, END)], 50, -0.16)
jelly(st, "#ff4fa0", (0.0, ROW[2][1], ROW[2][0]), 0.56, [(b1 + 5, b1 + 13), (b2 + 3, END)], 12)

# 음표
nm = mat("note", "#ffffff", 0.3, coat=0.8, emit="#ffffff", emit_k=0.25)


def note(at, start, vx, seed, s=0.2):
    g = empty("note", st)
    sphere(1, (-0.32, 0, 0), (0.42, 0.2, 0.3), nm, g, 24, (0, -0.35, 0))
    cylinder(0.065, 1.7, nm, g, (0.04, 0, 0.8))
    sphere(1, (0.3, 0, 1.38), (0.36, 0.1, 0.17), nm, g, 20, (0, 0.8, 0))

    def fn(f):
        t = (f - start) / FPS
        k = 0 if t <= 0 else back(clamp(t * 5), 2) * (1 - seg(t, 0.75, 1.0))
        t = max(0, t)
        return dict(loc=Vector(at) + Vector((vx * t + 0.12 * math.sin(t * 6 + seed), -0.5 * t, 2.6 * t)), rot=(0, 0.35 * math.sin(t * 5 + seed), 0.5 * math.sin(t * 3)), scale=s * k, show=k > 0)
    move(g, fn)


rnd = random.Random(2)
for i, (fr, n) in enumerate(NOTES + [(47, 3), (49, 3), (51, 3), (52, 3)]):
    x = rnd.choice((-1, 1)) * rnd.uniform(0.95, 1.45)
    note((x, -0.9, rnd.uniform(-1.6, 0.4)), fr, rnd.uniform(-0.5, 0.5), i, rnd.uniform(0.17, 0.26))

hs = line("s4d", 0, mat("ink", "#4d0a2c", 0.2, coat=1), st, -0.2)
for i, h in enumerate(hs):
    b = BEATS[i * 3 // len(hs)]
    a = springy([(b, b + 10), (b2 + i, END)], kick=-5, goal=0.12)
    home = h.location.copy()
    k = {f: spring((f - 3 - i * 2) / FPS, 2.6, 7) for f in span()}
    move(h, lambda f, a=a, home=home, k=k: dict(loc=home + Vector((0, 0, 0.3 * a[f])), scale=(k[f] / math.sqrt(1 + a[f]), k[f], k[f] * (1 + a[f])), show=k[f] > 0))
cli()
