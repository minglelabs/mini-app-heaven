"""렌더한 선형 EXR 을 화면 색으로 바꾼다. 앱 화면과 배경은 원래 색 그대로 두고, 1 을 넘는 빛만 흰색 쪽으로 부드럽게 눌러 준다.
  python3 promo/edit/grade.py <들어갈 폴더> <나올 폴더> [뒤에 깔 폴더]
  python3 promo/edit/grade.py --sheet <폴더> <시트.png> [가로 칸수] [한 칸 너비]"""
import os, sys
os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
import cv2
import numpy as np
from concurrent.futures import ProcessPoolExecutor

cv2.setNumThreads(2)


def load(p):
    return cv2.imread(p, cv2.IMREAD_UNCHANGED).astype(np.float32)


def tone(c, glow=0.16):
    h = c.shape[0]
    over = np.clip(c - 1.0, 0, 12)
    if glow and over.max() > 0.05:
        for s, k in ((0.006, 0.5), (0.02, 0.32), (0.06, 0.18)):
            c = c + cv2.GaussianBlur(over, (0, 0), h * s) * glow * k * 4
    peak = c.max(-1, keepdims=True)
    k = np.maximum(peak, 1.0)
    c = np.clip(c, 0, None) / k
    x = k - 1
    g = x * x / (x * x + 5)  # 살짝 넘친 색은 진한 채로 두고, 정말 밝은 반사만 희게
    c = c + (1 - c) * g
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-6), 1 / 2.4) - 0.055)
    return c


def one(a):
    src, dst, under = a
    im = load(src)
    if under:
        b = load(under)
        im = im[..., :3] + b[..., :3] * (1 - np.clip(im[..., 3:4], 0, 1))
    c = tone(im[..., :3])
    rng = np.random.default_rng(abs(hash(os.path.basename(src))) % 9999)
    c = c * 255 + (rng.random(c.shape, np.float32) - rng.random(c.shape, np.float32)) * 0.5
    cv2.imwrite(dst, np.clip(c + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1])


def folder(src, dst, under=None):
    os.makedirs(dst, exist_ok=True)
    jobs = [(os.path.join(src, f), os.path.join(dst, f[:-4] + ".png"), under and os.path.join(under, f)) for f in sorted(os.listdir(src)) if f.endswith(".exr")]
    with ProcessPoolExecutor(6) as ex:
        list(ex.map(one, jobs))
    return len(jobs)


def sheet(src, out, cols=8, w=270):
    names = [f for f in sorted(os.listdir(src)) if f.endswith(".png")]
    ims = []
    for f in names:
        im = cv2.imread(os.path.join(src, f))
        im = cv2.resize(im, (w, round(im.shape[0] * w / im.shape[1])), interpolation=cv2.INTER_AREA)
        cv2.putText(im, str(int(f[:-4])), (6, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 3)
        cv2.putText(im, str(int(f[:-4])), (6, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)
        ims.append(im)
    while len(ims) % cols:
        ims.append(np.zeros_like(ims[0]))
    cv2.imwrite(out, np.vstack([np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)]))


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "--sheet":
        sheet(a[1], a[2], *(int(x) for x in a[3:5]))
    else:
        print(folder(a[0], a[1], a[2] if len(a) > 2 else None), "장")
