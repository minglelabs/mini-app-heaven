"""글자를 풍선처럼 부풀린 3D 모양으로 만든다. 옆에서 본 두께만 둥글고 앞에서 본 윤곽은 글꼴 그대로라, "르"나 "들"의 틈도 메워지지 않는다.
  python3 promo/edit/glyphs.py   →  promo/work/glyphs/<글자 코드>[-늘인 정도].npz, promo/work/<언어>/tex/skip.png
이미 있는 모양은 건너뛴다. 쓰는 말은 promo/words.json 에서 읽는다."""
import json, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt, gaussian_filter

FONT, OUT = "promo/work/fonts/BagelFatOne.ttf", "promo/work/glyphs"
EM, Q = 1000, 5  # 글자 크기(픽셀)와 줄이는 배율: 한 칸이 0.005em
STEP = Q / EM
R, DEPTH, PUFF = 0.05, 0.075, 0.035  # 모서리 둥글기, 반 두께, 가운데가 더 부푸는 정도
RIM = 0.06  # 흰 테두리 두께


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def net(s, origin):
    """표면 그물(naive surface nets): s < 0 이 안쪽"""
    inside = s < 0
    n = np.zeros([k - 1 for k in s.shape], np.int8)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n += inside[dx:s.shape[0] - 1 + dx, dy:s.shape[1] - 1 + dy, dz:s.shape[2] - 1 + dz]
    cell = np.argwhere((n > 0) & (n < 8))
    idx = np.full(n.shape, -1, np.int32)
    idx[tuple(cell.T)] = np.arange(len(cell))
    acc, cnt = np.zeros((len(cell), 3)), np.zeros(len(cell))
    corners = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    for a in corners:
        for ax in range(3):
            if a[ax]:
                continue
            b = tuple(1 if i == ax else a[i] for i in range(3))
            va, vb = s[tuple((cell + a).T)], s[tuple((cell + b).T)]
            hit = (va < 0) != (vb < 0)
            t = va[hit] / (va[hit] - vb[hit])
            p = cell[hit] + np.array(a, float)
            p[:, ax] += t
            acc[hit] += p
            cnt[hit] += 1
    v = acc / cnt[:, None] * STEP + origin
    quads = []
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3
        sl = [slice(1, -1)] * 3
        sl[ax] = slice(0, -1)
        lo = inside[tuple(sl)]
        sl[ax] = slice(1, None)
        hi = inside[tuple(sl)]
        e = np.argwhere(lo != hi)
        flip = lo[tuple(e.T)]
        e = e + 1
        e[:, ax] -= 1
        du, dw = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[w]
        q = np.stack([idx[tuple((e - d).T)] for d in (du * 0, du, du + dw, dw)], 1)
        q[~flip] = q[~flip][:, ::-1]
        quads.append(q)
    q = np.concatenate(quads)
    return v.astype(np.float32), q[(q >= 0).all(1)].astype(np.int32)


def solid(d, soft, half, r, puff, fall=0.05):
    """둥근 모서리로 뽑아낸 입체의 거리장. d 는 윤곽까지의 거리(안쪽이 +)"""
    lift = puff * (1 - np.exp(-np.clip(soft, 0, None) / fall))
    top = half + r + puff + 4 * STEP
    z = np.arange(-top, top + STEP, STEP)
    w0 = (r - np.where(d > 0.012, soft, d))[..., None]
    w1 = np.abs(z) - (half + lift)[..., None]
    f = np.minimum(np.maximum(w0, w1), 0) + np.hypot(np.clip(w0, 0, None), np.clip(w1, 0, None)) - r
    return f.astype(np.float32), z[0]


def path(ch, tall):
    return f"{OUT}/{ord(ch):x}" + ("" if tall == 1 else f"-{round(tall * 100)}") + ".npz"


def make(job):
    ch, tall = job
    f = ImageFont.truetype(FONT, EM)
    pad = 150
    im = Image.new("L", (EM + 2 * pad, EM + 2 * pad), 0)
    ImageDraw.Draw(im).text((pad, pad + EM * 0.8), ch, font=f, fill=255, anchor="ls")
    if tall != 1:  # 윤곽부터 세로로 늘여야 모서리 둥글기와 두께가 그대로다
        im = im.resize((im.width, round(im.height * tall / Q) * Q), Image.BICUBIC)
    a = np.asarray(im) > 127
    sd = (distance_transform_edt(a) - distance_transform_edt(~a)) / EM
    sd = gaussian_filter(sd, 1.6)[Q // 2::Q, Q // 2::Q][::-1].T  # x 는 오른쪽, y 는 위
    soft = gaussian_filter(sd, 0.013 / STEP)
    k = smooth(0.0, 0.05, sd)
    soft = sd * (1 - k) + soft * k  # 획 한가운데 능선만 부드럽게
    x0, y0 = -pad / EM, -(pad + EM * 0.2) / EM * im.height / (EM + 2 * pad)
    out = {}
    for name, d, half, r, puff in (("face", soft * 0 + sd, DEPTH, R, PUFF), ("rim", sd + RIM, 0.02, 0.03, 0.0)):
        s, z0 = solid(d, soft if name == "face" else d, half, r, puff)
        v, q = net(s, np.array([x0, y0, z0]))
        out[name + "_v"], out[name + "_q"] = v, q
    np.savez(path(ch, tall), **out)
    return ch, len(out["face_v"]), len(out["rim_v"])


def badge():
    """로고의 세모. 글자와 같은 풍선으로 만들어 "▲" 자리에 둔다. 크기는 lib.logo 의 납작한 세모와 같다."""
    x, y = np.arange(-0.9, 0.9, STEP), np.arange(-0.7, 0.9, STEP)
    P = np.stack(np.meshgrid(x, y, indexing="ij"), -1)
    r = 0.2
    tri = np.array([(0, 0.62), (-0.62, -0.42), (0.62, -0.42)])
    mid = tri.mean(0)
    n = [np.array([a[1] - b[1], b[0] - a[0]]) / np.hypot(*(b - a)) for a, b in zip(tri, np.roll(tri, -1, 0))]
    lines = [(k if (mid - a) @ k < 0 else -k, a) for k, a in zip(n, tri)]  # 바깥을 보는 변
    side = np.stack([(P - a) @ k + r for k, a in lines], -1)  # 모서리 반지름만큼 안으로 들인 세모까지의 거리
    inner = []
    for i in range(3):  # 들인 세모의 꼭짓점 = 이웃한 두 변의 교점
        (k0, a0), (k1, a1) = lines[i - 1], lines[i]
        inner.append(np.linalg.solve([k0, k1], [k0 @ a0 - r, k1 @ a1 - r]))
    far = np.full(P.shape[:2], np.inf)
    for a, b in zip(inner, inner[1:] + inner[:1]):
        t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        far = np.minimum(far, np.linalg.norm(P - a - t[..., None] * (b - a), axis=-1))
    d = r - np.where(side.max(-1) > 0, far, side.max(-1))
    soft = gaussian_filter(d, 0.06 / STEP)
    k = smooth(0.0, 0.16, d)
    s, z0 = solid(d, d * (1 - k) + soft * k, 0.03, 0.14, 0.2, 0.17)
    v, q = net(s, np.array([x[0], y[0], z0]))
    np.savez(f"{OUT}/{ord('▲'):x}.npz", face_v=v, face_q=q)
    print("로고", len(v), v.min(0), v.max(0))


def skip_button(lang, text):
    """"건너뛰기" 단추 그림. 블록 34×11 개에 나눠 입힌다."""
    w, h, s = 34 * 60, 11 * 60, 108
    im = Image.new("RGB", (w, h), "#33363d")
    g = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, 330)
    b = g.textbbox((0, 0), text, font=f)
    x, c = (w - (b[2] - b[0]) - 290) // 2, h // 2
    g.text((x - b[0], (h - (b[3] - b[1])) // 2 - b[1]), text, font=f, fill="#ffffff")
    x += b[2] - b[0] + 70
    g.polygon([(x, c - s), (x, c + s), (x + 170, c)], fill="#ffffff")
    g.rounded_rectangle((x + 176, c - s, x + 214, c + s), 8, fill="#ffffff")
    os.makedirs(f"promo/work/{lang}/tex", exist_ok=True)
    im.save(f"promo/work/{lang}/tex/skip.png")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    want = {(ch, 1) for ch in "HTML"}
    for lang, say in json.load(open("promo/words.json")).items():
        skip_button(lang, say["skip"])
        for rows in say.values():
            want |= {(ch, r[2]) for r in rows if isinstance(r, list) for ch in r[0] if ch != " "}
    if not os.path.exists(path("▲", 1)):
        badge()
    want = sorted(w for w in want if not os.path.exists(path(*w)))
    with ProcessPoolExecutor(6) as ex:
        for ch, a, b in ex.map(make, want):
            print(ch, end=" ", flush=True)
    print(len(want), "글자")
