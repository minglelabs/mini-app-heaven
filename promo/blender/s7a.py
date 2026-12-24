"""건너뛰는 광고 말고. 커다란 건너뛰기 단추를 공이 뚫고 나온다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *

sc = reset(90, samples=48)
HIT = 45
world("#8a93a3", "#59616f", 0.45)
studio(0.62, 0.16, 0.8, (0, 0, 0), 12)
cam = camera(50)
cam_path(cam, lambda f: (Vector((mix(-10, 3, io(seg(f, 0, 90))), -82 + 5 * seg(f, 0, 45), 4)) + shake(f, HIT, 1.1, 16) + shake(f, 15, 0.25, 6), Vector((0, 0, 5.5))))
face = mat("skip", "#33363d", 0.42, coat=0.3)
nt = face.node_tree
t = nt.nodes.new("ShaderNodeTexImage")
t.image = bpy.data.images.load(f"{WORK}/tex/skip.png")
nt.links.new(t.outputs[0], bsdf(face).inputs["Base Color"])
bar = empty("bar")
o, ball = smash("skip", ["#33363d"], bar, size=0.995, bevel=0.03, uv=(-17, -5.5, 34, 11), material=face)
move(bar, lambda f: dict(loc=(0, 0, -4), rot=(0, 0, 0), scale=1 + sum(hop(f, b, 0.035) for b in (15, 24, 30, 36))))
ink = mat("cap", "#ffffff", 0.25, coat=1)
A = letters("건너뛰는", 8.9, ink, None, (0, -1, 24.2))
B = letters("광고 말고", 7.7, ink, None, (0, -1, 15.9))
pop(A, -3, 2, 5)
pop(B, 9, 2, 5)
# 아무리 눌러도 안 넘어간다
h = hand(None, 7.4)


def tap(f):
    k = 1.0
    for b in (15, 24, 30, 36):
        k = min(k, abs(f - b) / 5 if f <= b else (f - b) / 4)
    gone = in3(seg(f, HIT, HIT + 14))
    return dict(loc=Vector((8.5, -1.7, -6.2)) + Vector((1.2, -4.5, -1.2)) * clamp(k) + Vector((0, 0, -26)) * (1 - out3(seg(f, 2, 13))) + Vector((46, -40, -30)) * gone,
                rot=(math.radians(-38 - 10 * clamp(k)), math.radians(-20) - 2.4 * gone, 0))


move(h, tap)
cli()
