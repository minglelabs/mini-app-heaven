"""4–6초. 손가락이 밀어 올리면 폰이 통째로 하늘로 솟는다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *

sc = reset(60, samples=48)
ramp = world("#6cc6ff", "#d3efff", 0.6)
studio(0.6, 0.18, 0.7)
cam = camera(50, dof=8, fstop=2.2, shift=SAFE)
GO = 30  # 손끝이 화면을 놓는 순간


def climb(f):
    t = max(0, f - GO) / FPS
    return 24 * t * t if t < 0.6 else 8.64 + (t - 0.6) * 28.8


cam_path(cam, lambda f: (Vector((mix(0.8, 0, io(seg(f, 0, 44))), -8.3 - 0.8 * io(seg(f, GO, 46)), mix(-0.6, 0.15, io(seg(f, 14, 48))))) + shake(f, GO, 0.05, 16),
                         Vector((0, 0, 0.1 - 0.55 * math.sin(math.pi * seg(f, GO, 54)))), 0.0))
world_ = empty("world")
move(world_, lambda f: dict(loc=(0, 0, -climb(f))))

ph = phone("monday")
log = json.load(open(os.path.join(WORK, "clips", "monday.json")))


def fly(f):
    k = io(seg(f, GO + 1, 59))
    wind = math.sin(math.pi * seg(f, GO - 6, GO + 1)) * 0.14  # 튀기 전에 한 번 눌린다
    return dict(loc=(0, 0, PHONE_Z - wind + 0.95 * math.sin(math.pi * seg(f, GO, 58)) ** 1.5),
                rot=(-0.05 - 0.3 * math.sin(math.pi * seg(f, GO, 57)), 0.18 * math.sin(math.pi * 2 * seg(f, GO, 59)), 0.2 + 2 * math.pi * k - 0.2 * k))


move(ph, fly)
# 손은 폰을 놓치고 아래에 남는다
spot = empty("spot", world_, (0, 0, PHONE_Z))
move(spot, lambda f: dict(loc=(0, 0, PHONE_Z - math.sin(math.pi * seg(f, GO - 6, GO + 1)) * 0.14), rot=(-0.05, 0, 0.2)))
touch_hand(spot, log["touch"])

ink = mat("cap", "#ff5410", 0.25, coat=1)
pop(letters("위로", 1.02, ink, world_, (0, -0.3, 2.46)), -5, 2)
pop(letters("넘기면", 1.02, ink, world_, (0, -0.3, 1.57)), -1, 2)

rnd = random.Random(5)
z = -3.2
i = 0
while z < climb(60) + 3:
    side = -1 if i % 2 else 1
    y = rnd.choice((-2.0, 1.2, 2.4, 4.5, 7))
    x = side * rnd.uniform(1.6, 2.6 + max(y, 0) * 0.35)
    if -1.6 < z < 4.2:  # 글자 둘레는 비워 둔다
        x, y = side * rnd.uniform(2.6, 3.4), max(y, 2.4)
    cloud((x, y, z), rnd.uniform(0.7, 1.15) * (1 + max(y, 0) * 0.08), i, world_, rnd.uniform(-0.3, 0.3))
    z += rnd.uniform(0.5, 0.95)
    i += 1
cloud_band(world_, climb(60), 1)
cli()
