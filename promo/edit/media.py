"""완성된 장면에서 README 에 쓸 그림을 뽑는다.
  python3 promo/edit/media.py   →  docs/media/film.webp (영상 장면 여섯), docs/media/poster.jpg (표지)"""
import cv2
import numpy as np

SRC, OUT = "promo/work/final", "docs/media"
PICK = [("s1", 108), ("s4a", 20), ("s5a", 62), ("s6", 142), ("s7b", 84), ("s8", 100)]
W, H, GAP, R, FINE = 400, 711, 28, 40, 4

mask = np.zeros((H * FINE, W * FINE), np.uint8)
r = R * FINE
cv2.rectangle(mask, (r, 0), (W * FINE - r, H * FINE), 255, -1)
cv2.rectangle(mask, (0, r), (W * FINE, H * FINE - r), 255, -1)
for x in (r, W * FINE - r - 1):
    for y in (r, H * FINE - r - 1):
        cv2.circle(mask, (x, y), r, 255, -1)
mask = cv2.resize(mask, (W, H), interpolation=cv2.INTER_AREA)

film = np.zeros((H, len(PICK) * (W + GAP) - GAP, 4), np.uint8)
for i, (shot, f) in enumerate(PICK):
    im = cv2.imread(f"{SRC}/{shot}/{f:04d}.png")
    film[:, i * (W + GAP):i * (W + GAP) + W] = np.dstack([cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA), mask])
cv2.imwrite(f"{OUT}/film.webp", film, [cv2.IMWRITE_WEBP_QUALITY, 88])
cv2.imwrite(f"{OUT}/poster.jpg", cv2.imread(f"{SRC}/s8/0100.png"), [cv2.IMWRITE_JPEG_QUALITY, 90])
