"""은하 별 가루 30만 개를 빛으로 더해 그린다. 폰보다 뒤에 있는 별은 폰에 가리고, 앞에 있는 별은 위에 얹힌다.
  python3 promo/edit/stars.py <폰 렌더 EXR 폴더> <나올 PNG 폴더>"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from grade import cv2, load, tone

N = 260_000
cam = json.load(open(f"promo/work/{os.environ.get('FILM', 'en')}/s4e_cam.json"))
rng = np.random.default_rng(3)
u = rng.random(N)
r0 = 1.12 + 2.7 * rng.random(N) ** 1.25
arm = rng.integers(0, 2, N) * np.pi
th0 = arm + r0 * 1.7 + rng.normal(0, 1, N) * 0.42
h0 = rng.normal(0, 1, N) * 0.05
w = rng.random(N)
dirs = rng.normal(0, 1, (N, 3))
dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
big = w > 0.992
BOOM = 45  # 손끝에서 은하가 터지는 순간
burst = 0.4 + 9 * rng.random(N) ** 0.9  # 터질 때 저마다 날아가는 거리
spark = rng.random(N) < 0.045  # 끝까지 남아 불꽃이 되는 별
inner, mid, outer = np.array([1, 0.62, 0.22]), np.array([1, 0.16, 0.16]), np.array([0.05, 0.45, 0.95])


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


base = inner + (mid - inner) * smooth(1.0, 1.9, r0)[:, None]
base = base + (outer - base) * smooth(1.8, 3.0, r0)[:, None]
STEP = 8
E = lambda f: smooth(9, 44, f)
# 각도는 빨라졌다 느려지는 속도를 쌓아서 구한다
grid = np.arange(-1, 61, 1 / STEP)
spin = np.concatenate([[0], np.cumsum((0.9 + 5.2 * E(grid)) / (30 * STEP))])


def at(f):
    e = E(f)
    a = th0 - np.interp(f, grid, spin[:-1]) * 1.25 / (0.32 + r0 * 0.75)
    r = r0 * (1 - 0.22 * e) + 0.05 * np.sin(a * 3 + f * 0.2)
    lift = e * (w - 0.35) * 3.6 * np.exp(-((r0 - 1.1) / 1.1) ** 2)  # 휘저을수록 회오리로 솟는다
    p = np.stack([np.cos(a) * r, np.sin(a) * r, h0 * (1 + 2 * e) + lift + 0.12 * e * np.sin(a * 2 + r0 * 3)], -1)
    # 기울어진 은하 면
    c, s = np.cos(0.5 - 0.22 * e), np.sin(0.5 - 0.22 * e)
    y, z = p[:, 1] * c - p[:, 2] * s, p[:, 1] * s + p[:, 2] * c
    p = np.stack([p[:, 0], y, z - 0.3], -1)
    if f > BOOM:  # 제자리에서 손끝으로 빨려 들었다가 사방으로 날아간다
        t = (f - BOOM) / 30
        k = np.exp(-t * 14)
        p = p * k + (np.array([0, -0.3, -0.3]) + dirs * burst[:, None] * (1 - np.exp(-t * 3.4)) * np.array([1, 0.9, 1.35])) * (1 - k)
    heat = 0.05 + 0.8 * e * np.exp(-(r0 - 1.1) * 0.9) * (np.exp(-(f - BOOM) * 0.3) if f > BOOM else 1) + (0.7 * np.exp(-(f - BOOM) * 0.4) if f > BOOM else 0)
    dim = np.ones(N) if f <= BOOM else np.where(spark, 9.0, np.exp(-(f - BOOM) * 1.1))
    return p, heat, dim


def splat(buf, x, y, c, W, H):
    x0, y0 = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    fx, fy = x - x0, y - y0
    for dx, dy, k in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        i, j = x0 + dx, y0 + dy
        ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
        idx = (j * W + i)[ok]
        for ch in range(3):
            buf[..., ch] += np.bincount(idx, (c[:, ch] * k)[ok], W * H).reshape(H, W)


def frame(a):
    src, dst, f = a
    im = load(src)[..., :]
    H, W = im.shape[:2]
    rgb, al = im[..., 2::-1], np.clip(im[..., 3:4], 0, 1)
    S = H / 1920
    back, front, bigs = (np.zeros((H, W, 3)) for _ in range(3))
    subs, open_ = (6, 0.6) if f < BOOM else (22, 1.5)  # 터진 뒤에는 셔터를 오래 열어 꼬리를 길게 끈다
    for k in range(subs):
        ff = f + (k / (subs - 1) - 0.5) * open_
        p, heat, dim = at(ff)
        i = ff - cam["start"]
        i0 = int(np.floor(i))
        V = np.array(cam["view"][i0]) * (1 - i + i0) + np.array(cam["view"][min(i0 + 1, len(cam["view"]) - 1)]) * (i - i0)
        q = p @ V[:3, :3].T + V[:3, 3]
        d = -q[:, 2]
        ok = d > 0.35
        q, d, pp = q[ok], d[ok], p[ok]
        F = cam["lens"] / 36 * H
        x, y = W / 2 + q[:, 0] / d * F, H * (0.5 + cam["shift"]) - q[:, 1] / d * F
        hot = np.clip(heat[ok] if np.ndim(heat) else np.full(ok.sum(), heat), 0, 4)[:, None]
        c = base[ok] + (np.array([1, 0.86, 0.62]) - base[ok]) * np.clip(hot * 0.55, 0, 0.85)
        c = c * (0.5 + 1.5 * hot) * (7.5 / d[:, None]) ** 2 * np.where(big[ok], 7.0, 1.0)[:, None] * S * S / subs * 0.5 * dim[ok][:, None]
        near = pp[:, 1] < -0.02
        splat(back, x[~near], y[~near], c[~near], W, H)
        # 화면 앞을 지날 때는 게임이 보이도록 옅게
        px, pz = np.abs(pp[near, 0]), np.abs(pp[near, 2] + 0.2)
        thin = 1 - 0.78 * E(ff) * (1 - smooth(0.7, 1.5, px)) * (1 - smooth(1.4, 2.3, pz)) * (f < BOOM)
        splat(front, x[near], y[near], c[near] * thin[:, None], W, H)

    def bloom(b):
        b = b.astype(np.float32)
        o = cv2.GaussianBlur(b, (0, 0), 1.0 * S + 0.35) * 2.6
        for s, k in ((3.2, 1.5), (11, 1.3), (42, 1.7), (130, 1.3)):
            q = max(1, int(s * S / 4))
            sm = cv2.resize(b, (W // q, H // q), interpolation=cv2.INTER_AREA)
            o += cv2.resize(cv2.GaussianBlur(sm, (0, 0), s * S / q), (W, H)) * k
        return o
    yy = np.linspace(0, 1, H)[:, None, None]
    sky = np.array([0.0030, 0.0030, 0.0144]) * (1 - yy) + np.array([0.0015, 0.0015, 0.0048]) * yy
    out = rgb + (bloom(back) + sky) * (1 - al) + bloom(front)
    if f >= BOOM:  # 폰에서 터져 나오는 빛과 충격파
        rr = np.sqrt((np.linspace(-0.5, 0.5, W)[None, :, None] * W / H) ** 2 + (yy - 0.52 - cam["shift"]) ** 2)
        t = f - BOOM
        out = out + 16 * np.exp(-t * 0.62) * np.exp(-rr / (0.05 + 0.02 * t)) * np.array([1, 0.9, 0.74])
        out = out + 5 * np.exp(-t * 0.95) * np.exp(-rr / (0.2 + 0.05 * t)) * np.array([1, 0.55, 0.3])
        out = out + 0.16 * np.exp(-t * 0.2) * np.exp(-rr / 0.34) * np.array([0.42, 0.22, 1.0])
        reach = 0.78 * (1 - np.exp(-(t + 0.5) * 0.19))
        ring = np.exp(-((rr - reach * np.array([1.0, 0.985, 0.97])) / (0.007 + 0.0016 * t)) ** 2) + 0.35 * np.exp(-np.clip(reach - rr, 0, None) / 0.05) * (rr < reach)
        out = out + ring * 2.6 * np.exp(-t * 0.26) * np.array([1, 0.86, 0.72])
        swell = smooth(48, 58.5, f)  # 빛이 폰에서부터 번져 화면을 다 덮는다
        out = out + 22 * swell ** 2 * np.exp(-rr / (0.05 + 0.75 * swell ** 2)) * np.array([1, 0.95, 0.88]) + 12 * smooth(54, 59, f) ** 2
    c = tone(out.astype(np.float32), 0.05) * 255
    g = np.random.default_rng(f)
    c += (g.random(c.shape) - g.random(c.shape)) * 0.6
    cv2.imwrite(dst, np.clip(c[..., ::-1] + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1])


if __name__ == "__main__":
    src, dst = sys.argv[1:3]
    os.makedirs(dst, exist_ok=True)
    jobs = [(os.path.join(src, n), os.path.join(dst, n[:-4] + ".png"), int(n[:-4])) for n in sorted(os.listdir(src)) if n.endswith(".exr")]
    with ProcessPoolExecutor(5) as ex:
        list(ex.map(frame, jobs))
    print(len(jobs), "장")
