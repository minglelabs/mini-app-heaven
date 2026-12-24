"""홍보 영상 장면들이 함께 쓰는 도구. 단위: 폰 높이 3.2, 카메라는 -y 쪽에서 +y 를 본다. z 가 위."""
import json, math, os, random, sys

import bmesh, bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
LANG = os.environ.get("FILM", "en")  # 영어판이 기본. FILM=ko 는 한국어판
KIT = os.path.join(ROOT, "promo", "work")  # 글자 모양은 두 판이 함께 쓴다
WORK = os.path.join(KIT, LANG)
SAY = json.load(open(os.path.join(ROOT, "promo", "words.json")))[LANG]
FPS = 30
W, H = 1080, 1920


# ── 값 ────────────────────────────────────────────────────────────
def lin(hex_, a=1.0):
    h = hex_.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (a,)


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def mix(a, b, k):
    return a + (b - a) * k


def seg(f, a, b):
    """f 가 a→b 로 갈 때 0→1"""
    return clamp((f - a) / (b - a)) if b != a else float(f >= a)


def out3(k):
    return 1 - (1 - k) ** 3


def out5(k):
    return 1 - (1 - k) ** 5


def in3(k):
    return k ** 3


def io(k):
    return k * k * (3 - 2 * k)


def back(k, s=1.7):
    return 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2


def spring(t, freq=2.6, damp=5.5):
    """0 에서 1 로 튕기며 가는 값. t 는 초."""
    return 0.0 if t <= 0 else 1 - math.exp(-damp * t) * math.cos(2 * math.pi * freq * t)


# ── 장면 ──────────────────────────────────────────────────────────
def reset(frames, engine="CYCLES", samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 0, frames - 1
    r = sc.render
    r.fps, r.resolution_x, r.resolution_y = FPS, W, H
    r.use_motion_blur = True
    r.motion_blur_shutter = 0.5
    # 색은 선형 값 그대로 뽑고, 밝은 곳을 누르는 일은 promo/edit/grade.py 가 한다
    r.image_settings.file_format = "OPEN_EXR"
    r.image_settings.color_mode = "RGBA"
    r.image_settings.color_depth = "16"
    r.image_settings.exr_codec = "DWAA"
    sc.view_settings.view_transform = "Standard"
    r.engine = engine
    if engine == "CYCLES":
        p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = "METAL"
        p.get_devices()
        for d in p.devices:
            d.use = d.type == "METAL"
        c = sc.cycles
        c.device = "GPU"
        c.samples = min(samples, 32)  # 잡티는 디노이저가 지운다
        c.use_adaptive_sampling = True
        c.adaptive_threshold = 0.04
        c.use_denoising = True
        c.denoiser = "OPENIMAGEDENOISE"
        c.denoising_use_gpu = True
        c.max_bounces = 6
        c.diffuse_bounces = 3
        c.glossy_bounces = 3
        c.transmission_bounces = 5
        c.transparent_max_bounces = 8
        c.caustics_reflective = c.caustics_refractive = False
        r.use_persistent_data = True
    return sc


def world(top, bottom, light=0.5, split=0.0):
    """카메라에는 세로 그라데이션이 보이고, 물체에는 부드러운 스튜디오 빛이 닿는다."""
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    out = N("ShaderNodeOutputWorld")
    mixer = N("ShaderNodeMixShader")
    path = N("ShaderNodeLightPath")
    cam, env = N("ShaderNodeBackground"), N("ShaderNodeBackground")
    tc, sep = N("ShaderNodeTexCoord"), N("ShaderNodeSeparateXYZ")
    # 화면 좌표로 칠해서 카메라가 돌아도 배경은 그대로다
    ramp = N("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = lin(bottom)
    ramp.color_ramp.elements[1].color = lin(top)
    ramp.color_ramp.elements[0].position = split
    L(tc.outputs["Window"], sep.inputs[0])
    L(sep.outputs["Y"], ramp.inputs[0])
    L(ramp.outputs[0], cam.inputs[0])
    # 환경광: 위는 밝고 아래는 배경색이 비친다
    sep2 = N("ShaderNodeSeparateXYZ")
    ramp2 = N("ShaderNodeValToRGB")
    e = ramp2.color_ramp.elements
    e[0].color, e[0].position = tuple(x * 0.55 for x in lin(bottom)[:3]) + (1,), 0.25
    e[1].color, e[1].position = (1, 0.98, 0.95, 1), 0.85
    m = N("ShaderNodeMath")
    m.operation, m.inputs[1].default_value = "MULTIPLY_ADD", 0.5
    m.inputs[2].default_value = 0.5
    L(tc.outputs["Generated"], sep2.inputs[0])
    L(sep2.outputs["Z"], m.inputs[0])
    L(m.outputs[0], ramp2.inputs[0])
    L(ramp2.outputs[0], env.inputs[0])
    env.inputs[1].default_value = light
    L(path.outputs["Is Camera Ray"], mixer.inputs[0])
    L(env.outputs[0], mixer.inputs[1])
    L(cam.outputs[0], mixer.inputs[2])
    L(mixer.outputs[0], out.inputs[0])
    return ramp


def area(loc, target, size, level, color=(1, 1, 1), name="area", spread=None):
    """level 1 이면 target 에 놓인 흰 종이가 딱 흰색(1.0)으로 보이는 세기"""
    d = bpy.data.lights.new(name, "AREA")
    power = level * math.pi ** 2 * (Vector(target) - Vector(loc)).length_squared
    d.shape, d.size, d.energy, d.color = "DISK", size, power, color
    if spread:
        d.spread = spread
    o = bpy.data.objects.new(name, d)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def studio(key=0.62, fill=0.14, rim=0.7, at=(0, 0, 0), k=1.0, warm=(1, 0.95, 0.88)):
    """왼쪽 위 큰 빛, 오른쪽 채움 빛, 뒤에서 치는 빛. k 는 세상 크기"""
    at = Vector(at)
    area(at + Vector((-4.5, -6, 6.5)) * k, at, 4.5 * k, key, warm, "key")
    area(at + Vector((5.5, -3.5, 1.5)) * k, at, 3.5 * k, fill, (0.9, 0.95, 1), "fill")
    area(at + Vector((2.5, 5, 6)) * k, at, 3 * k, rim, (1, 1, 1), "rim")


# 틱톡·릴스·쇼츠의 위쪽 메뉴(약 7%)에 글자가 가리지 않게, 글자가 위에 있는 장면은 렌즈를 밀어 화면을 통째로 내린다
SAFE = 0.055


def camera(lens=50, loc=(0, -12, 0), look=(0, 0, 0), dof=None, fstop=2.8, shift=0.0):
    c = bpy.data.cameras.new("cam")
    c.lens, c.sensor_width, c.sensor_fit = lens, 36, "VERTICAL"
    c.sensor_height, c.shift_y = 36, shift
    o = bpy.data.objects.new("cam", c)
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o
    o.rotation_mode = "QUATERNION"
    aim(o, loc, look)
    if dof:
        c.dof.use_dof = True
        c.dof.focus_distance = dof
        c.dof.aperture_fstop = fstop
    return o


def aim(o, loc, look, roll=0.0):
    o.location = loc
    q = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y")
    if roll:
        q = q @ Quaternion((0, 0, 1), roll)
    if o.rotation_mode == "QUATERNION" and q.dot(o.rotation_quaternion) < 0:
        q.negate()
    o.rotation_quaternion = q


# ── 재질 ──────────────────────────────────────────────────────────
def mat(name, color="#ffffff", rough=0.35, coat=0.0, metal=0.0, emit=None, emit_k=1.0, trans=0.0, ior=1.45, sss=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(color) if isinstance(color, str) else color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["IOR"].default_value = ior
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.08
    b.inputs["Transmission Weight"].default_value = trans
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.3, 0.2, 0.15)
        b.inputs["Subsurface Scale"].default_value = 0.4
    if emit:
        b.inputs["Emission Color"].default_value = lin(emit)
        b.inputs["Emission Strength"].default_value = emit_k
    return m


def bsdf(m):
    return m.node_tree.nodes["Principled BSDF"]


def image_mat(name, path, rough=0.5, coat=0.0, bump=0.0, repeat=None):
    m = mat(name, rough=rough, coat=coat)
    nt = m.node_tree
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(path, check_existing=True)
    nt.links.new(t.outputs[0], bsdf(m).inputs["Base Color"])
    if repeat:
        mp, tc = nt.nodes.new("ShaderNodeMapping"), nt.nodes.new("ShaderNodeTexCoord")
        mp.inputs["Scale"].default_value = (*repeat, 1)
        nt.links.new(tc.outputs["UV"], mp.inputs[0])
        nt.links.new(mp.outputs[0], t.inputs[0])
    if bump:
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump
        b.inputs["Distance"].default_value = 0.02
        nt.links.new(t.outputs[0], b.inputs["Height"])
        nt.links.new(b.outputs[0], bsdf(m).inputs["Normal"])
    return m


# ── 모양 ──────────────────────────────────────────────────────────
def link(o, parent=None):
    bpy.context.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def empty(name="e", parent=None, loc=(0, 0, 0)):
    o = link(bpy.data.objects.new(name, None), parent)
    o.location = loc
    return o


def mesh_obj(name, verts, faces, material=None, parent=None, smooth=False, uvs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if uvs:
        layer = me.uv_layers.new()
        for p in me.polygons:
            for li, vi in zip(p.loop_indices, p.vertices):
                layer.data[li].uv = uvs[vi]
    if smooth:
        me.shade_smooth()
    if material:
        me.materials.append(material)
    return link(bpy.data.objects.new(name, me), parent)


def from_bm(name, bm, material=None, parent=None, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
    if material:
        me.materials.append(material)
    return link(bpy.data.objects.new(name, me), parent)


def sphere(r=1, loc=(0, 0, 0), scale=(1, 1, 1), material=None, parent=None, seg_=40, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg_, v_segments=seg_ // 2, radius=r)
    o = from_bm("sphere", bm, material, parent)
    o.location, o.scale, o.rotation_euler = loc, scale, rot
    return o


def torus(R, r, material=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), a=72, b=20):
    v, f = [], []
    for i in range(a):
        t = 2 * math.pi * i / a
        for j in range(b):
            p = 2 * math.pi * j / b
            v.append(((R + r * math.cos(p)) * math.cos(t), (R + r * math.cos(p)) * math.sin(t), r * math.sin(p)))
            f.append((i * b + j, ((i + 1) % a) * b + j, ((i + 1) % a) * b + (j + 1) % b, i * b + (j + 1) % b))
    o = mesh_obj("torus", v, f, material, parent, True)
    o.location, o.rotation_euler = loc, rot
    return o


def rbox(sx, sy, sz, r, material=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), seg_=4):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, min(sx, sy, sz) * 0.499), segments=seg_, profile=0.5, affect="EDGES")
    o = from_bm("rbox", bm, material, parent)
    o.location, o.rotation_euler = loc, rot
    weighted(o)
    return o


def weighted(o):
    m = o.modifiers.new("wn", "WEIGHTED_NORMAL")
    m.keep_sharp = False
    return o


def cylinder(r, depth, material=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, seg_=64):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg_, radius1=r, radius2=r, depth=depth)
    if bevel:
        e = [e for e in bm.edges if len(e.link_faces) == 2 and abs(e.link_faces[0].normal.dot(e.link_faces[1].normal)) < 0.2]
        bmesh.ops.bevel(bm, geom=e, offset=bevel, segments=4, profile=0.5, affect="EDGES")
    o = from_bm("cyl", bm, material, parent)
    o.location, o.rotation_euler = loc, rot
    weighted(o)
    return o


def rrect(w, h, r, n=12):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def slab_rr(w, h, d, r, material, parent=None, bevel=0.03, y=0.0):
    """xz 평면의 둥근 네모를 y 방향으로 두께 d 만큼 뽑는다. 앞면이 -y."""
    pts = rrect(w, h, r)
    n = len(pts)
    bm = bmesh.new()
    a = [bm.verts.new((p[0], y - d / 2, p[1])) for p in pts]
    b = [bm.verts.new((p[0], y + d / 2, p[1])) for p in pts]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(n):
        bm.faces.new((a[(i + 1) % n], a[i], b[i], b[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        rim = [e for e in bm.edges if (e.verts[0].co.y == e.verts[1].co.y)]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=4, profile=0.5, affect="EDGES")
    o = from_bm("slab", bm, material, parent)
    weighted(o)
    return o


# ── 폰 ────────────────────────────────────────────────────────────
PHONE_H, PHONE_W, PHONE_D = 3.2, 1.566, 0.17
SCREEN_H = 3.04
SCREEN_W = SCREEN_H * 390 / 844


def phone(footage=None, first=0, still=None, body="#fff4e2", glow=1.0, parent=None, window=False):
    """앱 녹화 화면을 띄운 폰. footage 는 promo/work/clips 의 이름, first 는 0 프레임에 보일 장.
    window 면 화면 자리를 뚫어 뒤에 다른 렌더를 겹칠 수 있게 한다."""
    root = empty("phone", parent)
    slab_rr(PHONE_W, PHONE_H, PHONE_D, 0.25, mat("shell", body, 0.28, coat=0.9), root, 0.05)
    slab_rr(PHONE_W - 0.05, PHONE_H - 0.05, 0.02, 0.232, mat("bezel", "#0b0a0c", 0.12, coat=1), root, 0.008, y=-PHONE_D / 2 - 0.004)
    pts = rrect(SCREEN_W, SCREEN_H, 0.17, 16)
    v = [(p[0], -PHONE_D / 2 - 0.0155, p[1]) for p in pts]
    uv = [(p[0] / SCREEN_W + 0.5, p[1] / SCREEN_H + 0.5) for p in pts]
    m = mat("screen", "#000000", 0.4, spec=0.0)
    if window:
        nt = m.node_tree
        hole = nt.nodes.new("ShaderNodeHoldout")
        ui, em, mx, mu = (nt.nodes.new(k) for k in ("ShaderNodeTexImage", "ShaderNodeEmission", "ShaderNodeMixShader", "ShaderNodeMath"))
        ui.image = bpy.data.images.load(os.path.join(WORK, "clips", "chrome", "0001.png"))
        ui.extension = "EXTEND"
        mu.operation, mu.name = "MULTIPLY", "ui"  # 앱 단추들이 나타나는 정도
        nt.links.new(ui.outputs[0], em.inputs[0])
        nt.links.new(ui.outputs[1], mu.inputs[0])
        nt.links.new(mu.outputs[0], mx.inputs[0])
        nt.links.new(hole.outputs[0], mx.inputs[1])
        nt.links.new(em.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], nt.nodes["Material Output"].inputs[0])
    elif footage or still:
        nt = m.node_tree
        t = nt.nodes.new("ShaderNodeTexImage")
        t.extension = "EXTEND"
        if still:
            t.image = bpy.data.images.load(still)
        else:
            folder = os.path.join(WORK, "clips", footage)
            n = len(os.listdir(folder))
            t.image = bpy.data.images.load(os.path.join(folder, "0001.jpg"))
            t.image.source = "SEQUENCE"
            t.image_user.frame_duration = n
            t.image_user.frame_start = 0  # 장면 프레임 f 에는 f + 1 + frame_offset 번째 그림
            t.image_user.frame_offset = first
            t.image_user.use_auto_refresh = True
        nt.links.new(t.outputs[0], bsdf(m).inputs["Emission Color"])
        bsdf(m).inputs["Emission Strength"].default_value = glow
    scr = mesh_obj("screen", v, [tuple(range(len(v)))], m, root, False, uv)
    if scr.data.polygons[0].normal.y > 0:
        scr.data.flip_normals()
    cylinder(0.035, 0.006, mat("lens", "#050507", 0.05, coat=1), root, (0, -PHONE_D / 2 - 0.018, SCREEN_H / 2 - 0.11), (math.pi / 2, 0, 0)).name = "lens"
    for z, h in ((0.62, 0.42), (0.1, 0.26)):  # 옆 버튼
        rbox(0.03, 0.07, h, 0.014, mat("btn", body, 0.3, coat=0.8), root, (PHONE_W / 2 + 0.008, 0, z))
    back = logo(root, (0, PHONE_D / 2 + 0.062, 0.1), 0.95, (0, 0, math.pi))
    back.scale.y = 0.16  # 뒷면 로고는 납작한 돋을새김
    return root


def logo(parent=None, loc=(0, 0, 0), size=1.0, rot=(0, 0, 0), depth=0.16):
    """위를 보는 재생 버튼과 천사 고리"""
    g = empty("logo", parent, loc)
    g.rotation_euler = rot
    g.scale = (size,) * 3
    # 모서리가 둥근 세모
    pts, r = [], 0.2
    tri = [(0, 0.62), (-0.62, -0.42), (0.62, -0.42)]
    for i in range(3):
        p, a, b = Vector(tri[i]), Vector(tri[i - 1]), Vector(tri[(i + 1) % 3])
        da, db = (a - p).normalized(), (b - p).normalized()
        half = da.angle(db) / 2
        c = p + (da + db).normalized() * (r / math.sin(half))
        s = p + da * (r / math.tan(half)) - c
        e = p + db * (r / math.tan(half)) - c
        a0, a1 = math.atan2(s.y, s.x), math.atan2(e.y, e.x)
        d = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        for k in range(13):
            t = a0 + d * k / 12
            pts.append((c.x + r * math.cos(t), c.y + r * math.sin(t)))
    bm = bmesh.new()
    f = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    k = [bm.verts.new((x, depth / 2, z)) for x, z in pts]
    n = len(pts)
    bm.faces.new(f)
    bm.faces.new(k[::-1])
    for i in range(n):
        bm.faces.new((f[(i + 1) % n], f[i], k[i], k[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.verts[0].co.y == e.verts[1].co.y], offset=min(0.07, depth * 0.42), segments=5, profile=0.5, affect="EDGES")
    o = from_bm("tri", bm, mat("orange", "#ff5a14", 0.3, coat=1), g)
    weighted(o)
    h = torus(0.42, 0.075, mat("gold", "#ffb800", 0.18, coat=1, metal=0.25, emit="#ff9a00", emit_k=0.35), g, (0, 0, 0.93), (0.42, 0, 0))
    g["halo"] = h.name
    return g


# ── 글자 ──────────────────────────────────────────────────────────


def glyph(ch, kind="face", tall=1.0):
    """promo/edit/glyphs.py 가 만들어 둔 통통한 글자 모양 (글자 크기 1). tall 은 세로로 늘인 정도"""
    name = f"{ord(ch):x}" + ("" if tall == 1 else f"-{round(tall * 100)}")
    key = kind + name
    if key in bpy.data.meshes:
        return bpy.data.meshes[key]
    z = np.load(os.path.join(KIT, "glyphs", name + ".npz"))
    v, q = z[kind + "_v"], z[kind + "_q"]
    me = bpy.data.meshes.new(key)
    me.vertices.add(len(v))
    me.vertices.foreach_set("co", v.ravel())
    me.loops.add(q.size)
    me.loops.foreach_set("vertex_index", q.ravel())
    me.polygons.add(len(q))
    me.polygons.foreach_set("loop_start", np.arange(0, q.size, 4))
    me.update(calc_edges=True)
    me.shade_smooth()
    me.materials.append(None)
    return me


def letters(text, size=1.0, material=None, parent=None, loc=(0, 0, 0), depth=1.0, gap=0.06, kind="face", tall=1.0):
    """한 글자씩 따로 움직일 수 있는 3D 글자. 가운데가 loc, 앞면이 -y. 돌려주는 것은 글자마다의 빈 손잡이. depth 는 두께 배율"""
    items, x = [], 0.0
    for ch in text:
        if ch == " ":
            x += 0.26 * size
            continue
        me = glyph(ch, "face", tall)
        xs = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", xs)
        x0, x1 = float(xs[0::3].min()) * size, float(xs[0::3].max()) * size
        items.append((ch, x - x0, x + (x1 - x0) / 2))
        x += (x1 - x0) + gap * size
    total = x - gap * size
    hands = []
    for ch, off, cx in items:
        hnd = empty("letter", parent, (loc[0] + cx - total / 2, loc[1], loc[2]))
        o = link(bpy.data.objects.new("t", glyph(ch, kind, tall)), hnd)
        o.rotation_euler = (math.pi / 2, 0, 0)
        o.scale = (size, size, size * depth)
        o.location = (off - cx, 0, -0.36 * size * tall)
        o.material_slots[0].link = "OBJECT"
        o.material_slots[0].material = material
        hands.append(hnd)
    return hands


def line(shot, i, material, parent=None, y=0.0, depth=1.0):
    """promo/words.json 에 적힌 글자 한 줄: [글, 크기, 세로로 늘인 정도, 높이]"""
    text, size, tall, z = SAY[shot][i]
    return letters(text, size, material, parent, (0, y, z), depth, tall=tall)


def sticker(text, size, material, parent=None, loc=(0, 0, 0), back="#ffffff", tall=1.0):
    """흰 테를 두른 글자. 어떤 화면 위에서도 읽힌다."""
    front = letters(text, size, material, parent, loc, 0.6, tall=tall)
    white = letters(text, size, mat("rimmat", back, 0.35, coat=0.6), None, (0, 0, 0), 1.0, kind="rim", tall=tall)
    for a, b in zip(front, white):
        b.parent = a
        b.location = (0, 0.08 * size, 0)
    return front


# ── 구름 ──────────────────────────────────────────────────────────
_clouds = {}


def cloud_mesh(seed):
    name = f"cloud{seed}"
    if name in bpy.data.meshes:
        return bpy.data.meshes[name]
    rnd = random.Random(seed * 7 + 3)
    bm = bmesh.new()
    n = 9
    for i in range(n):
        t = (i / (n - 1) - 0.5) * 2
        r = (0.34 + 0.5 * math.sqrt(max(0, 1 - t * t))) * rnd.uniform(0.82, 1.16)
        m = Matrix.Translation((t * 1.55, rnd.uniform(-0.34, 0.34), r * 0.5 + rnd.uniform(-0.05, 0.2)))
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r, matrix=m)
    me = bpy.data.meshes.new("tmp")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("tmp", me)
    link(o)
    rm = o.modifiers.new("r", "REMESH")
    rm.mode, rm.voxel_size = "VOXEL", 0.055
    sm = o.modifiers.new("s", "SMOOTH")
    sm.factor, sm.iterations = 0.6, 5
    dg = bpy.context.evaluated_depsgraph_get()
    done = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    done.name = name
    done.shade_smooth()
    return done


def cloud_mat():
    m = bpy.data.materials.get("cloud")
    if not m:
        m = mat("cloud", "#ffffff", 0.95, spec=0.1, emit="#ffffff", emit_k=0.15)
    return m


def cloud(loc=(0, 0, 0), s=1.0, seed=0, parent=None, rot=0.0):
    me = cloud_mesh(seed % 5)
    if not me.materials:
        me.materials.append(cloud_mat())
    o = link(bpy.data.objects.new("cloud", me), parent)
    o.location, o.scale, o.rotation_euler = loc, (s, s, s), (0, 0, rot)
    return o


# ── 움직임 ────────────────────────────────────────────────────────
def _bag(o):
    ad = o.animation_data_create()
    if ad.action is None:
        act = bpy.data.actions.new(o.name)
        slot = act.slots.new(id_type=o.id_type, name=o.name)
        act.layers.new("L").strips.new(type="KEYFRAME")
        ad.action, ad.action_slot = act, slot
    return ad.action.layers[0].strips[0].channelbag(ad.action_slot, ensure=True)


def curve(o, path, values, index=0, start=0):
    """프레임마다 하나씩 값이 있는 곡선을 통째로 넣는다."""
    fc = _bag(o).fcurves.new(path, index=index)
    n = len(values)
    fc.keyframe_points.add(n)
    co = np.empty(n * 2)
    co[0::2], co[1::2] = np.arange(start, start + n), values
    fc.keyframe_points.foreach_set("co", co)
    fc.keyframe_points.foreach_set("interpolation", [1] * n)
    fc.update()


def span():
    sc = bpy.context.scene
    return range(sc.frame_start - 1, sc.frame_end + 2)


def move(o, fn):
    """fn(프레임) → {loc, rot, scale, show} 가운데 있는 것만. 모든 프레임을 구워 둔다."""
    fr = span()
    rows = [fn(f) for f in fr]
    for k, path in (("loc", "location"), ("rot", "rotation_euler"), ("quat", "rotation_quaternion"), ("scale", "scale")):
        if k not in rows[0]:
            continue
        v = np.array([(r[k],) * 3 if k == "scale" and np.isscalar(r[k]) else tuple(r[k]) for r in rows], float)
        if k == "scale":
            v = np.maximum(v, 1e-4)
        if k == "quat":
            o.rotation_mode = "QUATERNION"
            for i in range(1, len(v)):
                if v[i] @ v[i - 1] < 0:
                    v[i] *= -1
        for i in range(v.shape[1]):
            curve(o, path, v[:, i], i, fr[0])
    if "show" in rows[0]:
        for x in [o, *o.children_recursive]:
            curve(x, "hide_render", [0.0 if r["show"] else 1.0 for r in rows], 0, fr[0])
    return o


def drive(idb, path, fn, index=0):
    fr = span()
    curve(idb, path, [fn(f) for f in fr], index, fr[0])


def cam_path(cam, fn):
    """fn(프레임) → (자리, 보는 곳[, 기울기]) 또는 렌즈까지 네 개"""
    def g(f):
        v = fn(f)
        aim(cam, v[0], v[1], v[2] if len(v) > 2 else 0.0)
        return {"loc": tuple(cam.location), "quat": tuple(cam.rotation_quaternion)}
    move(cam, g)
    if len(fn(0)) > 3:
        drive(cam.data, "lens", lambda f: fn(f)[3])


def shake(f, at, amp, length=14, seed=0):
    k = f - at
    if k < 0 or k > length:
        return Vector((0, 0, 0))
    a = amp * (1 - k / length) ** 2
    return Vector((math.sin(k * 2.9 + seed) * a, 0, math.cos(k * 3.7 + seed * 2) * a))


def pop(hands, start, stagger=2, drop=0.55, turn=0.45, out=None, dirz=1):
    """글자가 튀어나와 제자리에 앉고, out 프레임부터 한꺼번에 날아간다."""
    for i, h in enumerate(hands):
        home = h.location.copy()
        def fn(f, i=i, home=home):
            t = (f - start - i * stagger) / FPS
            k = spring(t, 2.7, 7.5)
            wob = math.sin((f + i * 9) * 0.12) * 0.018
            z = -drop * (1 - k) + wob
            if out is not None and f > out:
                z += dirz * 9 * in3(clamp((f - out) / 8))
            return dict(loc=home + Vector((0, 0, z)), rot=(0, (1 - k) * turn * (-1 if i % 2 else 1), math.sin((f + i * 13) * 0.09) * 0.045),
                        scale=clamp(k, 0, 1.3) if t > 0 else 0, show=t > 0 and (out is None or f <= out + 9))
        move(h, fn)


# ── 층 바꾸기: 화면을 미는 만큼 세상도 통째로 위로 넘어간다 ────────
FLOOR = 11.0  # 한 층의 높이


def stage(first=-1, last=True):
    """세상을 담는 손잡이. 장면이 시작되면 아래(first=-1)나 위(1)에서 와서 앉고, 끝나기 전에 위로 빠진다."""
    sc = bpy.context.scene
    n = sc.frame_end + 1
    g = empty("stage")

    def fn(f):
        z = 0.0
        if first:
            z += first * FLOOR * 0.62 * (1 - out5(seg(f, -1.5, 13)))
        if last:
            z += FLOOR * 0.62 * in3(seg(f, n - 7, n - 0.5))
        return dict(loc=(0, 0, z))
    move(g, fn)
    return g


def cloud_band(parent, z, seed=0, y=1.5):
    """층과 층 사이를 채우는 구름. 위아래가 이어지도록 두 장면이 같은 구름을 쓴다."""
    rnd = random.Random(seed)
    for row in range(7):
        for i in range(5):
            cloud(((i - 2) * 1.5 + rnd.uniform(-0.3, 0.3), y + 0.5 * (row % 2) + rnd.uniform(0, 0.5), z + (row - 3) * 1.0 + rnd.uniform(-0.15, 0.15)),
                  rnd.uniform(0.85, 1.15), rnd.randrange(5), parent, rnd.uniform(-0.2, 0.2))
    for i, x in enumerate((-2.3, 2.2, -1.9, 2.4)):  # 폰 앞을 스치는 몇 덩이
        cloud((x, -1.6, z + (i - 1.5) * 1.3), 0.7, i, parent)


# ── 손 ────────────────────────────────────────────────────────────
def glove():
    """검지 끝이 원점인 만화 장갑"""
    if "glove" in bpy.data.meshes:
        return bpy.data.meshes["glove"]
    bm = bmesh.new()

    def cap(a, b, r1, r2, n=14):
        a, b = Vector(a), Vector(b)
        for i in range(n + 1):
            bmesh.ops.create_icosphere(bm, subdivisions=3, radius=mix(r1, r2, i / n), matrix=Matrix.Translation(a.lerp(b, i / n)))
    cap((0, 0, -0.13), (0, 0, -0.62), 0.128, 0.145)
    cap((0, 0, -0.62), (0.03, 0, -1.05), 0.145, 0.165)
    for k, (x, z) in enumerate(((0.27, -0.93), (0.51, -0.99), (0.71, -1.09))):
        r = 0.145 - 0.012 * k
        cap((x, 0.02, z - 0.12), (x, 0.14, z + 0.02), r + 0.01, r)
        cap((x, 0.14, z + 0.02), (x - 0.01, 0.28, z - 0.2), r, r - 0.01)
    for x in (0.08, 0.24, 0.4, 0.56, 0.66):
        cap((x, 0.03, -1.14), (0.18 + x * 0.52, 0.05, -1.72), 0.19, 0.2)
    cap((0.14, 0.08, -1.62), (-0.2, 0.12, -1.28), 0.18, 0.15)
    cap((-0.2, 0.12, -1.28), (-0.27, 0.14, -1.02), 0.15, 0.125)
    me = bpy.data.meshes.new("h")
    bm.to_mesh(me)
    bm.free()
    o = link(bpy.data.objects.new("tmp", me))
    rm = o.modifiers.new("r", "REMESH")
    rm.mode, rm.voxel_size = "VOXEL", 0.022
    sm = o.modifiers.new("s", "SMOOTH")
    sm.factor, sm.iterations = 0.5, 7
    done = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    done.shade_smooth()
    done.materials.clear()
    done.materials.append(mat("glove", "#fff3e4", 0.42, sss=0.15, coat=0.15))
    done.name = "glove"
    return done


def hand(parent=None, scale=0.62, sleeve="#ff5410"):
    g = empty("hand", parent)
    body = empty("palm", g)
    body.scale = (scale,) * 3
    link(bpy.data.objects.new("glove", glove()), body)
    torus(0.3, 0.085, mat("cuff", "#ffffff", 0.35, coat=0.6), body, (0.47, 0.05, -1.93), (0, 0.22, 0))
    cylinder(0.29, 4.4, mat("sleeve", sleeve, 0.4, coat=0.5), body, (0.95, 0.05, -4.1), (0, -0.22, 0), 0.05)
    return g


def touch_hand(phone_root, log, first=0, flick_out=None, view=(390, 844), size=0.62, width=SCREEN_W, sleeve="#ff5410", side=1):
    """녹화할 때 남긴 손가락 좌표를 3D 손이 그대로 짚는다.
    flick_out: 이 프레임에 다음 장면으로 넘기는 손짓이 시작된다. side=-1 이면 왼쪽에서 들어온다."""
    h = hand(phone_root, size, sleeve)
    h.scale.x = side
    n = len(log)
    y0 = -PHONE_D / 2 - 0.02

    def at(px, py):
        return Vector(((px / view[0] - 0.5) * width, y0, (0.5 - py / view[1]) * SCREEN_H))
    raw, cur, lift = [], at(*log[max(0, min(n - 1, first))][0][:2]) if n else Vector((0, y0, 0)), 0.0
    fr = list(span())
    for f in fr:
        i = f + first
        x, y, d = log[max(0, min(n - 1, i))][0] if n else (195, 422, 0)
        press = bool(d) and 0 <= i < n
        # 닿기 네 프레임 전에 다음 자리로 미리 간다
        nxt = next((log[j][0] for j in range(max(0, i), min(n, i + 6)) if log[j][0][2]), None) if n else None
        goal = at(*nxt[:2]) if nxt else at(x, y)
        if flick_out is not None and f >= flick_out - 5:
            k = f - flick_out
            goal = at(215, 784 - (0 if k < 0 else 40 * k))
            press = k >= 0
        cur = goal if press and (not raw or raw[-1][1] < 0.3) else cur.lerp(goal, 1.0 if press else 0.45)
        lift += ((0.0 if press else 1.0) - lift) * (0.75 if press else 0.35)
        raw.append((cur.copy(), lift))

    def fn(f):
        p, l = raw[f - fr[0]]
        q = p + Vector((0.05 * side, -0.34, -0.04)) * l
        q += Vector((math.sin(f * 0.13) * 0.012, 0, math.cos(f * 0.17) * 0.012)) * l
        return dict(loc=q, rot=(math.radians(-38 - 9 * l), side * math.radians(-20 - 3 * l), side * math.radians(-3 * l)))
    move(h, fn)
    return h


# ── 부서지는 블록 ─────────────────────────────────────────────────
def smash_data(name):
    meta = json.load(open(os.path.join(WORK, "sim", name + ".json")))
    d = np.fromfile(os.path.join(WORK, "sim", name + ".f32"), "<f4").reshape(meta["frames"], meta["n"], 7)
    return meta, d


def _rot(q):
    w, x, y, z = q.T
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
                     2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(-1, 3, 3)


def smash(name, colors, parent=None, size=0.955, bevel=0.07, first=0, uv=None, material=None, rough=0.34):
    """계산해 둔 블록 움직임을 메시 하나에 정점 캐시로 싣는다. (블록 메시, 공 손잡이) 를 돌려준다."""
    meta, d = smash_data(name)
    n = meta["n"] - 1
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=size * meta["size"])
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel * meta["size"], segments=2, profile=0.5, affect="EDGES")
    bm.verts.ensure_lookup_table()
    base = np.array([v.co[:] for v in bm.verts])
    faces = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    m = len(base)
    R = _rot(d[:, :n, 3:7].reshape(-1, 4)).reshape(meta["frames"], n, 3, 3)
    P = (np.einsum("fnij,vj->fnvi", R, base) + d[:, :n, None, :3]).reshape(meta["frames"], n * m, 3).astype("<f4")
    path = os.path.join(WORK, "sim", f"{name}.pc2")
    with open(path, "wb") as fh:
        fh.write(b"POINTCACHE2\0" + np.array([1, n * m], "<i4").tobytes() + np.array([0, 1], "<f4").tobytes() + np.array([meta["frames"]], "<i4").tobytes())
        P.tofile(fh)
    allf = [tuple(i + k * m for i in f) for k in range(n) for f in faces]
    if material is None:
        material = mat(name, "#ffffff", rough, coat=0.5)
        nt = material.node_tree
        at = nt.nodes.new("ShaderNodeAttribute")
        at.attribute_name = "tint"
        nt.links.new(at.outputs["Color"], bsdf(material).inputs["Base Color"])
    o = mesh_obj(name, [tuple(v) for v in P[0]], allf, material, parent, True)
    rnd = random.Random(3)
    tint = np.repeat(np.array([lin(rnd.choice(colors)) for _ in range(n)], "f4"), m, 0)
    ca = o.data.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
    ca.data.foreach_set("color", tint.ravel())
    if uv:  # 앞면에 그림을 나눠 붙인다
        home = np.repeat(np.array(meta["home"]), m, 0) + np.tile(base, (n, 1))
        lay = o.data.uv_layers.new()
        li = np.empty(len(o.data.loops), "i4")
        o.data.loops.foreach_get("vertex_index", li)
        lay.data.foreach_set("uv", np.stack([(home[:, 0] - uv[0]) / uv[2], (home[:, 2] - uv[1]) / uv[3]], -1)[li].astype("f4").ravel())
    c = o.modifiers.new("cache", "MESH_CACHE")
    c.cache_format, c.filepath, c.frame_start, c.interpolation = "PC2", path, first, "LINEAR"
    weighted(o)
    b = empty("ball", parent)
    sphere(meta["ball"], material=mat("ballmat", "#120f16", 0.08, coat=1), parent=b, seg_=96)
    last = meta["frames"] - 1

    def fn(f):
        i = f - first
        v = d[clamp(i, 0, last) if i >= 0 else 0, n]
        p = Vector(v[:3].tolist())
        if i < 0:
            p += (Vector(d[0, n, :3].tolist()) - Vector(d[1, n, :3].tolist())) * -i
        return dict(loc=p, quat=v[3:7])
    move(b, fn)
    return o, b


def render(path, frames=None, pct=100, samples=None):
    sc = bpy.context.scene
    r = sc.render
    r.resolution_percentage = pct
    if samples and r.engine == "CYCLES":
        sc.cycles.samples = samples
    os.makedirs(path, exist_ok=True)
    if frames is None or len(frames) > 1 and frames == list(range(frames[0], frames[-1] + 1)):
        if frames:
            sc.frame_start, sc.frame_end = frames[0], frames[-1]
        r.use_overwrite = False  # 끊겼다 다시 돌리면 이미 그린 장은 건너뛴다
        r.filepath = os.path.join(path, "")
        bpy.ops.render.render(animation=True)
        return
    for f in frames:
        sc.frame_set(f)
        r.filepath = os.path.join(path, f"{f:04d}")
        bpy.ops.render.render(write_still=True)


def cli():
    """blender -b --python shot.py -- <출력폴더> [프레임목록|all] [해상도%] [샘플]"""
    a = sys.argv[sys.argv.index("--") + 1:]
    out = a[0]
    which = a[1] if len(a) > 1 else "all"
    pct = int(a[2]) if len(a) > 2 else 100
    smp = int(a[3]) if len(a) > 3 else None
    if which == "all":
        fr = None
    elif "-" in which:
        x, y = which.split("-")
        fr = list(range(int(x), int(y) + 1))
    else:
        fr = [int(x) for x in which.split(",")]
    render(out, fr, pct, smp)


# ── 층마다 같은 무대: 가운데 폰, 위쪽 글자, 오른쪽 아래에서 들어오는 손 ──
PHONE_Z = -0.34


def floor(name, clip, top, bottom, ink, caption, first=-1, last=True, size=1.5, light=0.5, hands=True, samples=48, dots=False, cap_z=2.12, cap_y=0.25, studio_=None):
    """세계 하나. 폰·손·무대·글자를 차려 놓고 돌려준다."""
    sc = reset(60, samples=samples)
    world(top, bottom, light)
    studio(**(studio_ or {}))
    cam = camera(50, dof=8.6, fstop=2.2, shift=SAFE)
    st = stage(first, last)
    if first:
        cloud_band(st, -first * FLOOR * 0.62, 1)
    if last:
        cloud_band(st, -FLOOR * 0.62, 1)
    log = json.load(open(os.path.join(WORK, "clips", clip + ".json")))
    ph = phone(clip, 0)
    if hands:
        touch_hand(ph, log["touch"], flick_out=58 if last else None)
    cap = letters(caption, size, mat("ink", ink, 0.24, coat=1), st, (0, cap_y, cap_z)) if caption else []
    return sc, cam, st, ph, cap, log


def hop(f, at, h=0.1, n=7):
    """at 에 부딪혀 눌렸다가 튀는 값"""
    k = f - at
    return 0.0 if k < 0 or k > n * 2 else -h * math.exp(-k * 0.28) * math.cos(k * 0.62)


def puff(parent, at, frame, n=24, speed=3.2, size=0.05, material=None, seed=0, up=1.4, life=26, g=7.5, spread=(1, 0.6, 1), shape=None):
    """한순간에 튀는 알갱이들"""
    rnd = random.Random(seed)
    me = shape or sphere(1, material=material, seg_=12)
    data = me.data
    if shape is None:
        bpy.data.objects.remove(me)
    for _ in range(n):
        o = link(bpy.data.objects.new("bit", data), parent)
        v = Vector((rnd.gauss(0, 1) * spread[0], rnd.gauss(0, 1) * spread[1], abs(rnd.gauss(0, 1)) * spread[2] + 0.3)).normalized() * speed * rnd.uniform(0.4, 1.2)
        v.z += up
        s, w = size * rnd.uniform(0.6, 1.4), [rnd.uniform(-9, 9) for _ in range(3)]
        p0 = Vector(at) + Vector((rnd.uniform(-0.2, 0.2), rnd.uniform(-0.1, 0.1), 0))

        def fn(f, v=v, s=s, w=w, p0=p0):
            t = (f - frame) / FPS
            k = 0 if t <= 0 else max(0.0, 1 - (t * FPS / life) ** 3)
            t = max(t, 0)
            return dict(loc=p0 + v * t + Vector((0, 0, -0.5 * g * t * t)), rot=[x * t for x in w], scale=s * k, show=k > 0)
        move(o, fn)
