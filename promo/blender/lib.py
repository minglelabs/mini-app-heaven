"""홍보 영상 장면들이 함께 쓰는 도구. 단위: 폰 높이 3.2, 카메라는 -y 쪽에서 +y 를 본다. z 가 위."""
import bpy, bmesh, json, math, os, random, sys
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
WORK = os.path.join(ROOT, "promo", "work")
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
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGB"
    sc.view_settings.view_transform = "Khronos PBR Neutral"
    sc.view_settings.look = "None"
    r.engine = engine
    if engine == "CYCLES":
        p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = "METAL"
        p.get_devices()
        for d in p.devices:
            d.use = d.type == "METAL"
        c = sc.cycles
        c.device = "GPU"
        c.samples = samples
        c.use_adaptive_sampling = True
        c.adaptive_threshold = 0.03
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
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    return sc


def world(top, bottom, light=1.0, split=0.0):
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


def area(loc, target, size, power, color=(1, 1, 1), name="area", spread=None):
    d = bpy.data.lights.new(name, "AREA")
    d.shape, d.size, d.energy, d.color = "DISK", size, power, color
    if spread:
        d.spread = spread
    o = bpy.data.objects.new(name, d)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def studio(k=1.0, warm=(1, 0.94, 0.86)):
    area((-4.5, -6, 6.5), (0, 0, 0), 4.5, 900 * k, warm, "key")
    area((5.5, -3.5, 1.5), (0, 0, 0), 3.5, 260 * k, (0.9, 0.95, 1), "fill")
    area((2.5, 5, 6), (0, 0, 0), 3, 700 * k, (1, 1, 1), "rim")


def camera(lens=50, loc=(0, -12, 0), look=(0, 0, 0), dof=None, fstop=2.8):
    c = bpy.data.cameras.new("cam")
    c.lens, c.sensor_width, c.sensor_fit = lens, 36, "VERTICAL"
    c.sensor_height = 36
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


def phone(footage=None, first=0, still=None, body="#fff4e2", glow=1.0, parent=None):
    """앱 녹화 화면을 띄운 폰. footage 는 000.jpg 부터 이어지는 폴더."""
    root = empty("phone", parent)
    slab_rr(PHONE_W, PHONE_H, PHONE_D, 0.25, mat("shell", body, 0.28, coat=0.9), root, 0.05)
    slab_rr(PHONE_W - 0.05, PHONE_H - 0.05, 0.02, 0.232, mat("bezel", "#0b0a0c", 0.12, coat=1), root, 0.008, y=-PHONE_D / 2 - 0.004)
    pts = rrect(SCREEN_W, SCREEN_H, 0.17, 16)
    v = [(p[0], -PHONE_D / 2 - 0.0155, p[1]) for p in pts]
    uv = [(p[0] / SCREEN_W + 0.5, p[1] / SCREEN_H + 0.5) for p in pts]
    m = mat("screen", "#000000", 0.18, spec=0.25)
    if footage or still:
        nt = m.node_tree
        t = nt.nodes.new("ShaderNodeTexImage")
        t.extension = "EXTEND"
        if still:
            t.image = bpy.data.images.load(still)
        else:
            names = sorted(os.listdir(footage))
            t.image = bpy.data.images.load(os.path.join(footage, names[0]))
            t.image.source = "SEQUENCE"
            t.image_user.frame_duration = len(names)
            t.image_user.frame_start = first
            t.image_user.frame_offset = int(names[0].split(".")[0]) - 1
            t.image_user.use_auto_refresh = True
        nt.links.new(t.outputs[0], bsdf(m).inputs["Emission Color"])
        bsdf(m).inputs["Emission Strength"].default_value = glow
    scr = mesh_obj("screen", v, [tuple(range(len(v)))], m, root, False, uv)
    if scr.data.polygons[0].normal.y > 0:
        scr.data.flip_normals()
    cylinder(0.035, 0.006, mat("lens", "#050507", 0.05, coat=1), root, (0, -PHONE_D / 2 - 0.018, SCREEN_H / 2 - 0.11), (math.pi / 2, 0, 0))
    for z, h in ((0.62, 0.42), (0.1, 0.26)):  # 옆 버튼
        rbox(0.03, 0.07, h, 0.014, mat("btn", body, 0.3, coat=0.8), root, (PHONE_W / 2 + 0.008, 0, z))
    logo(root, (0, PHONE_D / 2 + 0.03, 0.25), 0.62, (0, 0, math.pi))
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
    o = from_bm("tri", bm, mat("orange", "#ff4a12", 0.3, coat=1), g)
    weighted(o)
    h = torus(0.42, 0.075, mat("gold", "#ffb800", 0.18, coat=1, metal=0.25, emit="#ff9a00", emit_k=0.35), g, (0, 0, 0.93), (0.42, 0, 0))
    g["halo"] = h.name
    return g


# ── 글자 ──────────────────────────────────────────────────────────
_font = None


def letters(text, size=1.0, material=None, parent=None, loc=(0, 0, 0), depth=0.09, bevel=0.035, gap=0.0, ink=None):
    """한 글자씩 따로 움직일 수 있는 3D 글자. 가운데가 loc, 앞면이 -y. 돌려주는 것은 글자마다의 빈 손잡이."""
    global _font
    if _font is None or _font.name not in bpy.data.fonts:
        _font = bpy.data.fonts.load(os.path.join(WORK, "fonts", "BagelFatOne.ttf"))
    items, x = [], 0.0
    for ch in text:
        if ch == " ":
            x += 0.3 * size
            continue
        c = bpy.data.curves.new("t", "FONT")
        c.body, c.font, c.size = ch, _font, size
        c.extrude, c.bevel_depth, c.bevel_resolution, c.resolution_u = depth * size, bevel * size, 4, 8
        o = bpy.data.objects.new("t", c)
        link(o)
        bpy.context.view_layer.update()
        bb = [Vector(b) for b in o.bound_box]
        x0, x1 = min(b.x for b in bb), max(b.x for b in bb)
        y0, y1 = min(b.y for b in bb), max(b.y for b in bb)
        items.append((o, x - x0, x1 - x0, (y0 + y1) / 2))
        x += (x1 - x0) + (0.035 + gap) * size
    total = x - (0.035 + gap) * size
    mid = 0.36 * size
    hands = []
    for o, off, w, my in items:
        x0 = off - total / 2
        cx = x0 + w / 2
        hnd = empty("letter", parent, (loc[0] + cx, loc[1], loc[2]))
        o.parent = hnd
        o.rotation_euler = (math.pi / 2, 0, 0)
        o.location = (-cx + off - total / 2, 0, -mid)
        o.data.materials.append(material)
        if ink:  # 앞면은 material, 옆과 모서리는 ink
            o.data.materials.append(ink)
        hands.append(hnd)
    return hands


# ── 구름 ──────────────────────────────────────────────────────────
_clouds = {}


def cloud_mesh(kind, seed):
    key = f"cloud{kind}{seed}"
    if key in bpy.data.meshes:
        return bpy.data.meshes[key]
    rnd = random.Random(seed * 7 + 3)
    bm = bmesh.new()
    n = 9
    for i in range(n):
        t = (i / (n - 1) - 0.5) * 2
        r = (0.34 + 0.5 * math.sqrt(max(0, 1 - t * t))) * rnd.uniform(0.82, 1.16)
        m = Matrix.Translation((t * 1.55, rnd.uniform(-0.34, 0.34), r * 0.5 + rnd.uniform(-0.05, 0.2)))
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r, matrix=m)
    me = bpy.data.meshes.new(key)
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
    done.name = key
    done.shade_smooth()
    return done


def cloud_mat():
    m = bpy.data.materials.get("cloud")
    if not m:
        m = mat("cloud", "#ffffff", 0.95, spec=0.1, emit="#ffffff", emit_k=0.16)
    return m


def cloud(loc=(0, 0, 0), s=1.0, seed=0, parent=None, rot=0.0):
    me = cloud_mesh("a", seed % 5)
    if not me.materials:
        me.materials.append(cloud_mat())
    o = link(bpy.data.objects.new("cloud", me), parent)
    o.location, o.scale, o.rotation_euler = loc, (s, s, s), (0, 0, rot)
    return o


def curtain(cam, enter=None, leave=None, frames=8, depth=5.0, seed=1):
    """넘길 때 화면을 덮고 지나가는 구름 떼. leave: 이 프레임부터 걷힌다, enter: 이 프레임에 완전히 덮인다.
    폰이 위로 솟으니 구름은 위에서 아래로 흐른다."""
    rnd = random.Random(seed)
    c = cam.data
    half = depth * (c.sensor_height / 2) / c.lens
    for mode, at in (("leave", leave), ("enter", enter)):
        if at is None:
            continue
        g = empty("curtain", cam)
        for i in range(34):
            row = i // 4
            x = ((i % 4) - 1.5) * half * 0.42 + rnd.uniform(-0.2, 0.2)
            z = (row / 8 - 0.5) * half * 3.1 + rnd.uniform(-0.12, 0.12)
            k = cloud((x, z, -depth + rnd.uniform(-0.9, 0.9)), half * rnd.uniform(0.33, 0.46), rnd.randrange(5), g)
            k.rotation_euler = (-math.pi / 2 + math.pi, 0, 0) if False else (math.pi / 2 * 0 - 0, 0, 0)
            k.rotation_euler = Euler((-math.pi / 2, 0, 0)).to_matrix().inverted().to_euler() if False else Euler((0, 0, 0))
            # 카메라 공간에서는 y 가 위라서 구름을 세운다
            k.rotation_euler = Euler((-math.pi / 2, 0, 0))
        span = half * 3.4
        for f in range(at - 1, at + frames + 2) if mode == "leave" else range(at - frames - 1, at + 2):
            t = seg(f, at, at + frames) if mode == "leave" else seg(f, at - frames, at)
            y = -span * in3(t) if mode == "leave" else span * (1 - out3(t))
            g.location = (0, y, 0)
            key(g, f, "location")
        if mode == "leave":
            hide(g, at + frames + 1, None)
        else:
            hide(g, None, at - frames)


def hide(root, after=None, before=None):
    """after 프레임부터 숨기거나, before 프레임까지 숨긴다."""
    for o in [root, *root.children_recursive]:
        if after is not None:
            for f, v in ((after - 1, False), (after, True)):
                o.hide_render = v
                o.keyframe_insert("hide_render", frame=f)
        if before is not None:
            for f, v in ((before, True), (before + 1, False)):
                o.hide_render = v
                o.keyframe_insert("hide_render", frame=f)


# ── 움직임 ────────────────────────────────────────────────────────
def key(o, f, *paths):
    for p in paths or ("location", "rotation_euler", "scale"):
        o.keyframe_insert(p, frame=f)


def pop_letters(hands, start, stagger=2, rise=0.55, turn=0.5, hold=None):
    """글자가 튀어 오르며 제자리로 온다. hold 부터는 한꺼번에 위로 날아간다."""
    sc = bpy.context.scene
    for i, h in enumerate(hands):
        home = h.location.copy()
        for f in range(sc.frame_start, sc.frame_end + 1):
            t = (f - start - i * stagger) / FPS
            s = spring(t, 2.7, 7.5)
            wob = math.sin((f + i * 9) * 0.12) * 0.022
            h.location = home + Vector((0, 0, -rise * (1 - s) + wob))
            h.rotation_euler = (0.0, (1 - s) * turn * (-1 if i % 2 else 1), math.sin((f + i * 13) * 0.09) * 0.05)
            k = max(0.0001, min(1.35, s)) if t > 0 else 0.0001
            if hold is not None and f >= hold:
                e = in3(seg(f, hold, hold + 8))
                h.location.z += e * 7
            h.scale = (k, k, k)
            key(h, f)


def render(path, frames=None, pct=100, samples=None):
    sc = bpy.context.scene
    r = sc.render
    r.resolution_percentage = pct
    if samples and r.engine == "CYCLES":
        sc.cycles.samples = samples
    os.makedirs(path, exist_ok=True)
    if frames is None:
        r.filepath = os.path.join(path, "")
        bpy.ops.render.render(animation=True)
        return
    for f in frames:
        sc.frame_set(f)
        r.filepath = os.path.join(path, f"{f:04d}.png")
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
