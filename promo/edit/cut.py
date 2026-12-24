"""장면 PNG 와 소리를 이어 붙여 영상을 만든다.
  python3 promo/edit/cut.py                     →  promo/mini-app-heaven-promo.mp4 (1080×1920, FILM=ko 면 .ko.mp4)
  python3 promo/edit/cut.py --draft <출력.mp4>  →  지금까지 나온 장면만 작게 이어 본다"""
import os, subprocess, sys
import cv2
import numpy as np

SHOTS = [("s1", 120), ("s3", 60), ("s4a", 60), ("s4b", 60), ("s4c", 60), ("s4d", 60), ("s4e", 60), ("s5a", 90), ("s5b", 90), ("s6", 150), ("s7a", 90), ("s7b", 90), ("s8", 150)]
FILM = os.environ.get("FILM", "en")
SRC, SOUND = f"promo/work/{FILM}/final", f"promo/work/{FILM}/score.wav"


def frames(size, draft):
    for shot, n in SHOTS:
        for f in range(n):
            p = f"{SRC}/{shot}/{f:04d}.png"
            im = cv2.imread(p) if os.path.exists(p) else None
            if im is None:
                if not draft:
                    sys.exit(f"빠진 프레임: {p}")
                im = np.zeros((size[1], size[0], 3), np.uint8)
                cv2.putText(im, f"{shot} {f}", (size[0] // 3, size[1] // 2), 0, size[0] / 500, (90, 90, 90), 2)
            if im.shape[1] != size[0]:
                im = cv2.resize(im, size, interpolation=cv2.INTER_AREA)
            if shot == "s5a" and f < 7:  # 은하가 터진 흰빛이 걷히며 넘어온다
                im = cv2.addWeighted(im, f / 7, np.full_like(im, 255), 1 - f / 7, 0)
            yield im


def main():
    draft = "--draft" in sys.argv
    out = sys.argv[-1] if draft else "promo/mini-app-heaven-promo" + ("" if FILM == "en" else f".{FILM}") + ".mp4"
    size = (540, 960) if draft else (1080, 1920)
    enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "24"] if draft else ["-c:v", "libx264", "-preset", "slow", "-crf", "18", "-profile:v", "high", "-tune", "animation", "-maxrate", "6M", "-bufsize", "12M"]
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{size[0]}x{size[1]}", "-r", "30", "-i", "-", "-i", SOUND,
                           "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", *enc, "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
                           "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    n = 0
    for im in frames(size, draft):
        ff.stdin.write(im.tobytes())
        n += 1
    ff.stdin.close()
    if ff.wait():
        sys.exit("ffmpeg 실패")
    print(out, n, "프레임", f"{os.path.getsize(out) / 1e6:.1f}MB")


if __name__ == "__main__":
    main()
