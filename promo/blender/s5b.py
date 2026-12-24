"""실제 앱을 화면 가득. 한 박에 한 층씩, 손가락 하나로 여섯 앱을 넘기며 논다."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import *

sc = reset(90, samples=32)
world("#000000", "#000000", 0.6)
studio(0.6, 0.2, 0.4)
cam = camera(50, (0, -8, 0), (0, 0, 0))
FH = 8 * 36 / 50
FW = FH * 9 / 16
sw, sh = SCREEN_W, SCREEN_H
m = mat("feed", "#000000", 1, spec=0)
t = m.node_tree.nodes.new("ShaderNodeTexImage")
d = os.path.join(WORK, "clips", "feed")
t.image = bpy.data.images.load(os.path.join(d, "0001.jpg"))
t.image.source = "SEQUENCE"
t.image_user.frame_duration, t.image_user.frame_start, t.image_user.use_auto_refresh = 90, 0, True
m.node_tree.links.new(t.outputs[0], bsdf(m).inputs["Emission Color"])
bsdf(m).inputs["Emission Strength"].default_value = 1
mesh_obj("feed", [(-FW / 2, 0, -FH / 2), (FW / 2, 0, -FH / 2), (FW / 2, 0, FH / 2), (-FW / 2, 0, FH / 2)], [(0, 1, 2, 3)], m, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
log = json.load(open(os.path.join(WORK, "clips", "feed.json")))["touch"]
# 손은 폰 화면 좌표를 쓰므로, 화면 가득한 크기에 맞춰 키운 손잡이에 붙인다
k = FH / sh
root = empty("root")
root.scale = (k, k, k)
root.location = (0, PHONE_D / 2 * k, 0)
touch_hand(root, log, view=(405, 720), size=0.34, width=sh * 9 / 16)
org = mat("cap", "#ff5410", 0.24, coat=1)
# 한 박에 한 단어. 층이 넘어갈 때 글자도 같이 위로 밀려난다
for i, (word, size, tall, z) in enumerate(SAY["s5b"]):
    pop(sticker(word, size, org, None, (0, -0.55, z), tall=tall), 15 * i + 4, min(1, 3 / len(word)), 0.5, 0.3, out=15 * i + 15)
cli()
