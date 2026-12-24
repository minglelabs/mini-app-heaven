"""0–4초. 월요일이 부서지고, 카메라가 물러나면 그게 폰 화면 속이었다.
폰 안과 밖을 따로 렌더해 화면 구멍으로 겹친다: PASS=in / PASS=out"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *

IN = os.environ.get("PASS", "in") == "in"
K = 60 / SCREEN_H  # 폰을 블록 세상 크기로 키우는 배율
GLASS = -9.0
sc = reset(120, samples=48)
PEACH, SKY = "#ffcf9f", "#9fdcff"

cam = camera(35)


def path(f):
    # 낮은 데서 올려다보다가, 천천히 밀고 들어간 뒤, 단숨에 물러난다
    a = io(seg(f, 0, 44))
    b = io(seg(f, 43, 88))
    late = seg(f, 80, 120)
    near = Vector((mix(-7, -4, a), mix(-45, -36, a), mix(9, 13, a)))
    look = Vector((0.2, 0, mix(23.2, 25.2, a)))
    far = Vector((mix(17, 11, io(late)), -117 - 3 * late, 34))
    look2 = Vector((0, GLASS, 37))
    p = near.lerp(far, b)
    p.x += math.sin(b * math.pi) * 16
    s = shake(f, 0, 0.9, 12) + shake(f, 15, 1.5, 26, 2) * (1 - b)
    return p + s, look.lerp(look2, b) + s * 0.6, mix(0.05, 0.0, b), mix(28, 35, b)


cam_path(cam, path)
drive(cam.data, "shift_y", lambda f: (SAFE + 0.01) * io(seg(f, 52, 84)))
blocks, ball = smash("monday", ["#ff2a04", "#ff3a0a", "#f02800", "#ff4a14"])

if IN:
    world(PEACH, PEACH, 0.5)
    # 바닥이 벽으로 둥글게 이어지는 방
    prof = [(-60, 0)] + [(74 + 36 * math.sin(a), 36 - 36 * math.cos(a)) for a in np.linspace(0, math.pi / 2, 16)] + [(110, 220)]
    v = [(x, y, z) for y, z in prof for x in (-260, 260)]
    m = mat("room", PEACH, 0.9, spec=0.05, emit=PEACH, emit_k=0.38)
    mesh_obj("room", v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)], m, smooth=True)
    area((-46, -44, 74), (0, 0, 22), 22, 0.62, (1, 0.95, 0.88), "key")
    area((50, -30, 20), (0, 0, 22), 30, 0.12, (1, 0.86, 0.72), "fill")
    area((14, 44, 70), (0, 0, 26), 18, 0.8, (1, 1, 1), "rim")
else:
    world("#6cc6ff", "#d3efff", 0.62)
    studio(0.58, 0.2, 0.6, (0, -9, 34), 13)
    p = phone(window=True)
    # 물러나기 전에는 테두리가 보이지 않게 폰을 키워 두었다가, 카메라와 함께 제 크기로 온다
    move(p, lambda f: dict(loc=(0, GLASS + K * PHONE_D / 2, 30), scale=K * mix(1.9, 1.0, io(seg(f, 45, 60)))))
    ui = bpy.data.materials["screen"].node_tree
    drive(ui, 'nodes["ui"].inputs[1].default_value', lambda f: io(seg(f, 72, 80)))
    sky = empty("sky")
    for i, (x, y, z, s) in enumerate([(-33, 26, -4, 12), (34, 34, 2, 13), (-30, 40, 58, 9), (33, 30, 66, 8), (0, 44, -16, 17), (-44, 20, 24, 8), (46, 20, 36, 7), (-20, -34, -12, 7), (24, -30, -14, 7)]):
        c = cloud((x, y, z), s, i, sky)
        move(c, lambda f, c0=c.location.copy(), i=i: dict(loc=c0 + Vector((0, 0, math.sin(f * 0.05 + i) * 0.8))))
    ink = mat("cap", "#ff5410", 0.25, coat=1)
    a = letters("이거,", 13.5, ink, None, (0, GLASS, 86.2))
    b = letters("앱이에요", 17.5, ink, None, (0, GLASS, 70.2))
    pop(a, 75, 2, 9)
    pop(b, 82, 2, 9)
cli()
