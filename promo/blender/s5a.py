"""보는 숏폼 말고 하는 숏폼. 회색 글자를 공이 쓸어 버리고 주황 글자가 내려앉으면 세상 색이 바뀐다.
영어판은 "A FEED YOU" 를 남겨 두고 WATCH 만 PLAY 로 바뀐다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *

sc = reset(90, samples=48)
HIT, SLAM = 30, 45
world("#b9bec6", "#a4aab3", 0.36)
studio(0.52, 0.1, 0.6, (0, 0, 16), 14)
cam = camera(50)
G, C = "#b3b8c0", "#ffd9a0"


def path(f):
    a = io(seg(f, 0, 90))
    dive = in3(seg(f, 74, 90))
    s = shake(f, HIT, 0.7, 12) + shake(f, SLAM, 1.6, 16, 3) + shake(f, 60, 0.35, 8, 1)
    return Vector((mix(-9, 7, a), -104 + 6 * a - 5 * out3(seg(f, SLAM, SLAM + 10)) + 3 * dive, 19 + 4 * a)) + s, Vector((0, 0, 19.5)) + s * 0.6


cam_path(cam, path)
# 바닥과 벽. 주황 글자가 떨어진 자리에서 색이 번져 나간다
prof = [(-140, 0)] + [(60 + 40 * math.sin(a), 40 - 40 * math.cos(a)) for a in np.linspace(0, math.pi / 2, 16)] + [(100, 260)]
v = [(x, y, z) for y, z in prof for x in (-260, 260)]
R = lambda f: 300 * out3(seg(f, SLAM - 1, SLAM + 16)) - 12


def waved(m, after, before, glow=0.0):
    """물결이 지나간 자리부터 색이 바뀌는 재질"""
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    geo, dist, cmp_, mx = N("ShaderNodeNewGeometry"), N("ShaderNodeVectorMath"), N("ShaderNodeMapRange"), N("ShaderNodeMix")
    dist.operation = "DISTANCE"
    dist.inputs[1].default_value = (0, 0, 12)
    cmp_.name = "wave"
    mx.data_type = "RGBA"
    mx.inputs[6].default_value, mx.inputs[7].default_value = lin(after), lin(before)
    L(geo.outputs["Position"], dist.inputs[0]); L(dist.outputs["Value"], cmp_.inputs["Value"]); L(cmp_.outputs[0], mx.inputs[0])
    L(mx.outputs[2], bsdf(m).inputs["Base Color"])
    if glow:
        L(mx.outputs[2], bsdf(m).inputs["Emission Color"])
        bsdf(m).inputs["Emission Strength"].default_value = glow
    drive(nt, 'nodes["wave"].inputs[1].default_value', R)
    drive(nt, 'nodes["wave"].inputs[2].default_value', lambda f: R(f) + 6)
    return m


m = waved(mat("room", G, 0.9, spec=0.05), C, G, 0.3)
mesh_obj("room", v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)], m, smooth=True)

smash("shorts", ["#8d939d", "#858b95", "#989ea8", "#7d838d"], rough=0.55)

ink = mat("cap", "#ff5410", 0.22, coat=1)
glow = mat("ring", "#fff3dc", 0.5, emit="#fff3dc", emit_k=0.8)
keep = waved(mat("keep", "#40454e", 0.3, coat=1), "#4a1c06", "#40454e")
for n in range(len(SAY["s5a_keep"])):  # 그대로 남는 말은 부딪힐 때마다 들썩인다
    for i, h in enumerate(line("s5a_keep", n, keep, None, -2, 1.2)):
        move(h, lambda f, home=h.location.copy(), i=i: dict(loc=home + Vector((0, 0, 9 * hop(f, HIT, 0.16) + 12 * hop(f, SLAM + 1 + i * 0.4, 0.2) + 5 * hop(f, 60, 0.12) + 5 * hop(f, 75, 0.1))),
                                                            rot=(0, 0.35 * hop(f, HIT, 0.3) * (-1) ** i, 0.02 * math.sin(f * 0.15 + i))))
for n in range(len(SAY["s5a"])):
    at = SLAM + 5 * n
    for i, h in enumerate(line("s5a", n, ink, None, -2, 1.2)):
        t0 = at + i * (2 if LANG == "ko" else 1.5)

        def fn(f, t0=t0, home=h.location.copy(), i=i):
            k = seg(f, t0 - 7, t0)
            sq = hop(f, t0, 0.2) + hop(f, 60, 0.12) + hop(f, 75, 0.1)
            return dict(loc=home + Vector((0, -34 * (1 - in3(k)), 26 * (1 - in3(k)) + sq * 14)), rot=(-0.7 * (1 - k), 0.3 * (1 - k) * (-1) ** i, 0.03 * math.sin(f * 0.15 + i)),
                        scale=(1 - sq * 0.4, 1, 1 + sq), show=f >= t0 - 7)
        move(h, fn)
r = torus(10, 0.55, glow, None, (0, -2, 0.4), a=120)
move(r, lambda f: dict(loc=(0, -2, 0.4), scale=(1 + 9 * out3(seg(f, SLAM, SLAM + 14)),) * 2 + (1 - seg(f, SLAM, SLAM + 14),), show=SLAM <= f < SLAM + 14))

# 폰이 달려 나와 화면을 가득 채운다. 카메라에 붙여 두면 마지막에 정확히 한가운데로 온다
p = phone(still=os.path.join(WORK, "clips", "tower", "0001.jpg"), parent=cam)
face_cam = Quaternion((1, 0, 0), -math.pi / 2)
move(p, lambda f: dict(loc=(mix(17, 0, out3(seg(f, 70, 85))), mix(-30, 0, out3(seg(f, 70, 84))), -mix(84, 27, in3(seg(f, 74, 90)))),
                       quat=face_cam @ Quaternion((0, 0, 1), mix(-2.2, 0, out3(seg(f, 70, 87)))) @ Quaternion((0, 1, 0), 0.12 * (1 - seg(f, 76, 90))), scale=9, show=f > 69))
cli()
