"""README 에 쓸 그림을 뽑는다. FILM=ko 면 이름에 .ko 가 붙는다.
  python3 promo/edit/media.py        →  docs/media/apps.webp (녹화한 앱 화면 여섯)
  python3 promo/edit/media.py film   →  docs/media/film.webp (영상 장면 여섯), docs/media/poster.jpg (표지) 까지"""
import os, sys
import cv2
import numpy as np

FILM = os.environ.get("FILM", "en")
SRC, OUT, TAG = f"promo/work/{FILM}", "docs/media", "" if FILM == "en" else "." + FILM
SHOTS = [("s1", 108), ("s4a", 20), ("s5a", 62), ("s6", 142), ("s7b", 84), ("s8", 100)]
APPS = [("smash", 1), ("gimbap", 40), ("stairs", 44), ("duck", 50), ("jelly", 52), ("galaxy", 34)]
W, GAP, R, FINE = 400, 28, 40, 4


def strip(paths, h, name):
    """둥근 모서리 그림을 나란히 놓는다. 바깥은 투명"""
    mask = np.zeros((h * FINE, W * FINE), np.uint8)
    r = R * FINE
    cv2.rectangle(mask, (r, 0), (W * FINE - r, h * FINE), 255, -1)
    cv2.rectangle(mask, (0, r), (W * FINE, h * FINE - r), 255, -1)
    for x in (r, W * FINE - r - 1):
        for y in (r, h * FINE - r - 1):
            cv2.circle(mask, (x, y), r, 255, -1)
    mask = cv2.resize(mask, (W, h), interpolation=cv2.INTER_AREA)
    out = np.zeros((h, len(paths) * (W + GAP) - GAP, 4), np.uint8)
    for i, p in enumerate(paths):
        out[:, i * (W + GAP):i * (W + GAP) + W] = np.dstack([cv2.resize(cv2.imread(p), (W, h), interpolation=cv2.INTER_AREA), mask])
    cv2.imwrite(f"{OUT}/{name}{TAG}.webp", out, [cv2.IMWRITE_WEBP_QUALITY, 88])


strip([f"{SRC}/clips/{c}/{f:04d}.jpg" for c, f in APPS], 866, "apps")
if "film" in sys.argv:
    strip([f"{SRC}/final/{s}/{f:04d}.png" for s, f in SHOTS], 711, "film")
    cv2.imwrite(f"{OUT}/poster{TAG}.jpg", cv2.imread(f"{SRC}/final/s8/0100.png"), [cv2.IMWRITE_JPEG_QUALITY, 90])
