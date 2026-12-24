"""홍보 영상 소리. 120BPM 오리지널 곡과 화면 프레임에 맞춘 효과음을 모두 코드로 합성한다.
  python3 promo/edit/score.py   →  promo/work/<언어>/score.wav (48kHz, 38초)"""
import json
import os
import sys
import numpy as np
from numba import njit
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR, F, BEAT = 48000, 1600, 24000  # 초당 표본, 한 프레임, 한 박(15프레임)
N = 38 * SR
S16 = BEAT // 4
rng = np.random.default_rng(12)
bus = {k: np.zeros((N + SR * 4, 2)) for k in ("kick", "drum", "bass", "music", "voice", "sfx", "lofi", "wet")}
hz = lambda m: 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)


# ── 기본 소리 ─────────────────────────────────────────────────────
@njit(cache=True)
def _saw(f, ph):
    y = np.empty(len(f))
    for i in range(len(f)):
        d = f[i] / 48000.0
        ph += d
        if ph >= 1:
            ph -= 1
        v = 2 * ph - 1
        if ph < d:
            t = ph / d
            v -= t + t - t * t - 1
        elif ph > 1 - d:
            t = (ph - 1) / d
            v -= t * t + t + t + 1
        y[i] = v
    return y


@njit(cache=True)
def _svf(x, fc, q, mode):
    a = b = 0.0
    y = np.empty(len(x))
    k = 1.0 / q
    for i in range(len(x)):
        g = np.tan(np.pi * min(fc[i], 21000.0) / 48000.0)
        h = 1.0 / (1 + g * (g + k))
        v3 = x[i] - b
        v1 = h * a + g * h * v3
        v2 = b + g * v1
        a, b = 2 * v1 - a, 2 * v2 - b
        y[i] = v2 if mode == 0 else (v1 * k if mode == 1 else x[i] - k * v1 - v2)
    return y


def full(v, n):
    return np.broadcast_to(np.asarray(v, float), (n,)).copy()


def T(sec):
    return np.arange(int(sec * SR)) / SR


saw = lambda f, n: _saw(full(f, n), rng.random())
lp = lambda x, f, q=0.7: _svf(x, full(f, len(x)), q, 0)
bp = lambda x, f, q=0.7: _svf(x, full(f, len(x)), q, 1)
hp = lambda x, f, q=0.7: _svf(x, full(f, len(x)), q, 2)
noise = lambda n: rng.standard_normal(n) * 0.5
sine = lambda f, n: np.sin(2 * np.pi * np.cumsum(full(f, n)) / SR)
tri = lambda f, n: 2 / np.pi * np.arcsin(np.sin(2 * np.pi * np.cumsum(full(f, n)) / SR))
sq = lambda f, n: np.tanh(4 * np.sin(2 * np.pi * np.cumsum(full(f, n)) / SR))


def env(n, a=0.002, d=0.2, hold=0.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.clip(t - a - hold, 0, None) / d)
    k = min(n, 240)
    e[-k:] *= np.linspace(1, 0, k)
    return e


def put(name, at, x, gain=1.0, pan=0.0, wet=0.0):
    """at 은 표본 번호. pan -1 왼쪽 … 1 오른쪽"""
    at = int(at)
    if x.ndim == 1:
        a = (pan + 1) * np.pi / 4 if np.ndim(pan) == 0 else (pan + 1) * np.pi / 4
        x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
    if at < 0:
        x, at = x[-at:], 0
    b = bus[name]
    n = min(len(x), len(b) - at)
    b[at:at + n] += x[:n] * gain
    if wet:
        bus["wet"][at:at + n] += x[:n] * gain * wet


fr = lambda f: f * F

# 손가락이 실제로 닿은 순간은 녹화 기록에서 읽는다. 다시 녹화해도 소리가 어긋나지 않는다
WORK = f"promo/work/{os.environ.get('FILM', 'en')}"
_log = lambda name: json.load(open(f"{WORK}/clips/{name}.json"))
STACK = [240 + h for h in _log("stairs")["hits"][:3]]
FEED = [570 + _log("feed")[k] for k in ("1", "2")]  # 김밥, 계단
bt = lambda b: b * BEAT


# ── 악기 ──────────────────────────────────────────────────────────
def kick(big=1.0):
    t = T(0.42)
    f = 47 + 150 * np.exp(-t / 0.028) + 60 * np.exp(-t / 0.007)
    y = sine(f, len(t)) * env(len(t), 0.0008, 0.13, 0.035)
    return np.tanh(2.1 * y) * 0.92 + hp(noise(len(t)), 2500) * np.exp(-t / 0.004) * 0.35 * big


def clap():
    t = T(0.32)
    e = sum(np.where(t >= d, np.exp(-np.clip(t - d, 0, None) / 0.006), 0) for d in (0, 0.011, 0.022)) * 0.6 + np.where(t > 0.026, np.exp(-(t - 0.026) / 0.07), 0)
    l, r = (bp(noise(len(t)), 1500, 0.8) + 0.5 * hp(noise(len(t)), 5000) for _ in (0, 1))
    return np.stack([l, r], 1) * e[:, None] * 0.9


def snare(f=190):
    t = T(0.2)
    return tri(f * (1 + 0.5 * np.exp(-t / 0.01)), len(t)) * np.exp(-t / 0.045) * 0.7 + hp(noise(len(t)), 1800) * np.exp(-t / 0.06) * 0.9


def hat(d=0.028):
    t = T(max(0.09, d * 5))
    m = sum(np.sign(np.sin(2 * np.pi * f * t + i)) for i, f in enumerate((5310, 6733, 8121, 9377))) * 0.12
    return hp(noise(len(t)) + m, 7800, 0.9) * env(len(t), 0.001, d)


def crash(d=0.9):
    t = T(d * 3)
    y = [hp(noise(len(t)), 4200) * np.exp(-t / d) + bp(noise(len(t)), 7000, 0.6) * np.exp(-t / (d * 0.5)) for _ in (0, 1)]
    return np.stack(y, 1) * 0.55


def bassnote(m, d, bright=1.0):
    n = int((d + 0.05) * SR)
    t = np.arange(n) / SR
    f = hz(m)
    x = saw(f, n) * 0.55 + sq(f, n) * 0.35 + saw(f * 1.006, n) * 0.3
    y = _svf(x, 170 + (1900 * bright) * np.exp(-t / 0.07), 1.3, 0)
    y = np.tanh(1.7 * y) * 0.6 + sine(f if f < 70 else f / 2 if f > 110 else f, n) * 0.55
    return y * np.minimum(1, t / 0.003) * np.clip((d + 0.03 - t) / 0.03, 0, 1)


def stab(ms, d, bright=1.0, rel=0.12, att=0.003):
    """톱니파 여러 겹의 화음"""
    n = int((d + rel * 4) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for m in ms:
        for k, c in enumerate((-13, -7, -2, 3, 8, 14)):
            s = saw(hz(m) * 2 ** (c / 1200), n)
            p = (k / 5 * 2 - 1) * 0.9
            out[:, 0] += s * np.sqrt((1 - p) / 2)
            out[:, 1] += s * np.sqrt((1 + p) / 2)
    e = np.minimum(1, t / att) * np.where(t < d, 1, np.exp(-(t - d) / rel))
    fc = 700 + bright * (8200 * np.exp(-t / 0.16) + 2800)
    for c in (0, 1):
        out[:, c] = hp(_svf(out[:, c], fc, 0.8, 0), 180)
    return out * e[:, None] * 0.16 / np.sqrt(len(ms))


def bell(m, d=0.5, hard=1.0):
    n = int(d * 4 * SR)
    t = np.arange(n) / SR
    f = hz(m)
    y = np.sin(2 * np.pi * f * t + 1.6 * hard * np.exp(-t / (d * 0.3)) * np.sin(2 * np.pi * f * 3.5 * t)) + 0.35 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / (d * 0.5))
    return y * env(n, 0.001, d) * 0.5


def marimba(m, d=0.16):
    n = int(d * 5 * SR)
    t = np.arange(n) / SR
    f = hz(m)
    y = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / 0.035) + 0.15 * np.sin(2 * np.pi * f * 9.8 * t) * np.exp(-t / 0.012)
    return y * env(n, 0.001, d) * 0.6


def ah(m, d, slide=0.0, att=0.02, rel=0.09, bright=1.0, vib=1.0, open_=0.05):
    """앱 속 젤리와 같은 목소리: 톱니파 셋을 입 모양 필터에 통과시킨다"""
    n = int((d + rel * 5) * SR)
    t = np.arange(n) / SR
    f = hz(m) * 2 ** ((slide * np.exp(-t / 0.035) + vib * 0.22 * np.sin(2 * np.pi * 5.4 * t) * np.clip(t / 0.25 - 0.4, 0, 1)) / 12)
    x = sum(saw(f * 2 ** (c / 1200), n) for c in (-9, 0, 8)) / 3 + 0.04 * noise(n)
    o = np.clip(t / open_, 0, 1)
    y = 1.0 * bp(x, 380 + 400 * o, 5) + 0.85 * bp(x, 820 + 380 * o, 7) + 0.5 * bright * bp(x, 2850, 8) + 0.28 * bright * bp(x, 3700, 9) + 0.25 * lp(x, 320)
    return y * np.minimum(1, t / att) * np.where(t < d, 1, np.exp(-(t - d) / rel)) * 0.95


def choir(ms, d, att=0.25, rel=0.5, gain=1.0):
    n = int((d + rel * 5) * SR)
    out = np.zeros((n, 2))
    for m in ms:
        for k in range(3):
            y = ah(m + rng.normal(0, 0.05), d, 0, att * rng.uniform(0.8, 1.2), rel, 0.7, 0.6, att)
            p, off = rng.uniform(-0.9, 0.9), int(rng.uniform(0, 0.02) * SR)
            y = np.concatenate([np.zeros(off), y])[:n]
            out[:len(y), 0] += y * np.sqrt((1 - p) / 2)
            out[:len(y), 1] += y * np.sqrt((1 + p) / 2)
    return out * gain * 0.42 / np.sqrt(len(ms) * 3)


# ── 효과음 재료 ───────────────────────────────────────────────────
def boom(f0=95, f1=32, d=0.5, drive=2.5):
    t = T(d * 4)
    return np.tanh(drive * sine(f1 + (f0 - f1) * np.exp(-t / (d * 0.22)), len(t)) * env(len(t), 0.001, d)) * 0.85


def crunch(at, n=60, span=1.0, lo=500, hi=3600, gain=0.5, slow=1.0, bias=0.0):
    """부서진 조각들이 부딪히는 소리"""
    for _ in range(n):
        u = rng.random() ** 2.0
        d = rng.uniform(0.012, 0.05) * slow
        t = T(d * 6)
        f = np.exp(rng.uniform(np.log(lo), np.log(hi))) / slow ** 0.6
        y = bp(noise(len(t)) * np.exp(-t / 0.004) * 3 + 0.0, f, 7) + 0.4 * np.sin(2 * np.pi * f * t)
        put("sfx", at + u * span * SR, y * env(len(t), 0.0005, d), gain * rng.uniform(0.25, 1) * (1 - 0.65 * u), np.clip(rng.uniform(-0.9, 0.9) + bias * u, -1, 1), 0.25)


def smash(at, big=1.0, slow=1.0, bias=0.0):
    put("sfx", at, boom(120, 34, 0.42 * slow ** 0.5), 1.0 * big, 0, 0.12)
    t = T(0.7)
    for s in (-0.5, 0.5):
        put("sfx", at, lp(noise(len(t)), 900 + 5200 * np.exp(-t / 0.05)) * env(len(t), 0.0005, 0.12), 1.5 * big, s, 0.35)
    t = T(0.05)
    put("sfx", at, hp(noise(len(t)), 3000) * np.exp(-t / 0.008), 1.1 * big, 0, 0.3)
    t = T(0.5)  # 휴대폰 스피커에서도 들리는 파열음
    for s in (-0.6, 0.6):
        y = np.tanh(6 * bp(noise(len(t)), 700 + 1700 * np.exp(-t / 0.04), 0.9)) * env(len(t), 0.0005, 0.085)
        put("sfx", at, y, 0.8 * big, s, 0.3)
    crunch(at + 400, int(110 * big), 1.1 * slow, slow=slow, gain=0.8 * big, bias=bias)


def whoosh(at, d=0.34, f0=500, f1=5200, gain=0.6, p0=0.0, p1=0.0, peak=0.45, q=1.1):
    n = int(d * SR)
    u = np.arange(n) / n
    y = bp(noise(n), f0 * (f1 / f0) ** u, q) + 0.4 * bp(noise(n), f0 * 2 * (f1 / f0) ** u, q)
    e = np.where(u < peak, (u / peak) ** 1.6, ((1 - u) / (1 - peak)) ** 1.4)
    put("sfx", at, y * e, gain * 1.6, p0 + (p1 - p0) * u, 0.25)


def flick(at, up=1.0):
    """위로 넘기는 소리: 휙 + 뾱"""
    whoosh(at - 0.02 * SR, 0.3, 420, 6500, 1.15 * up, 0.25, -0.1)
    t = T(0.13)
    put("sfx", at, sine(330 * (1 + 1.9 * (t / 0.13) ** 0.7), len(t)) * env(len(t), 0.004, 0.05), 0.95 * up, 0, 0.2)


def pop(at, m, gain=0.32, pan=0.0):
    t = T(0.16)
    f = hz(m)
    y = sine(f * (0.55 + 0.45 * np.minimum(1, t / 0.022)), len(t)) * env(len(t), 0.001, 0.035) + 0.25 * hp(noise(len(t)), 3500) * np.exp(-t / 0.003)
    put("sfx", at, y, gain * 1.5, pan, 0.22)


def riser(at, d, gain=0.5, f0=300, f1=9000):
    n = int(d * SR)
    u = np.arange(n) / n
    y = np.stack([bp(noise(n), f0 * (f1 / f0) ** u, 1.4) for _ in (0, 1)], 1) * 1.6
    s = _svf(sum(saw(hz(43) * 2 ** (u * 2 + c / 1200), n) for c in (-9, 9)), 400 + 5000 * u ** 2, 1.0, 0) * 0.16
    put("sfx", at, (y + s[:, None]) * (u ** 2.2)[:, None], gain, 0, 0.2)


def shine(at, ms, gap=0.05, gain=0.3, d=0.35):
    for i, m in enumerate(ms):
        put("sfx", at + i * gap * SR, bell(m, d), gain, (-1) ** i * 0.35, 0.5)


def click(at, f=1300, gain=0.3, pan=0.0):
    t = T(0.05)
    put("sfx", at, sine(f * (0.6 + 0.4 * np.exp(-t / 0.004)), len(t)) * env(len(t), 0.0005, 0.01) + 0.4 * bp(noise(len(t)), 3200, 1) * np.exp(-t / 0.004), gain, pan, 0.12)


def knife(at, k):
    t = T(0.16)
    put("sfx", at, bp(noise(len(t)), 2600, 0.7) * np.exp(-t / 0.018) * 2.4 + tri(90 + 120 * np.exp(-t / 0.03), len(t)) * env(len(t), 0.001, 0.05) * 1.3, 1.25, 0, 0.18)
    put("sfx", at, bp(noise(len(t)) * np.exp(-t / 0.002) * 4, 780, 9) * env(len(t), 0.0005, 0.04), 1.6, 0, 0.2)  # 도마
    t = T(0.5)
    put("sfx", at - 0.03 * SR, sum(np.sin(2 * np.pi * f * t) for f in (3140, 4730, 6210)) * env(len(t), 0.012, 0.06 + 0.05 * k) * 0.05, 0.8, 0.3, 0.4)
    shine(at + 0.03 * SR, [m + 0 for m in (72, 76, 79)] + ([84] if k == 2 else []), 0.045, 0.2 + 0.03 * k, 0.18)


# ── 곡: 화음과 한 마디 무늬 ───────────────────────────────────────
FA, SO, MI, RA, RE, DO = (41, (57, 60, 64, 67)), (43, (59, 62, 67, 69)), (40, (55, 59, 62, 67)), (45, (55, 60, 64, 69)), (38, (57, 60, 65, 69)), (36, (55, 60, 64, 67))
SI = (47, (55, 62, 65, 71))
kicks = []


def drums(b0, b1, level=1.0, hats=True, claps=True):
    for b in range(int(b0), int(b1)):
        kicks.append(bt(b))
        put("kick", bt(b), kick(), 0.95 * level)
        if claps and b % 2 == 1:
            put("drum", bt(b), clap(), 0.62 * level, 0, 0.16)
        if hats:
            put("drum", bt(b + 0.5), hat(0.07), 0.34 * level, 0.2, 0.05)
            for s in range(4):
                put("drum", bt(b + s / 4) + rng.uniform(0, 90), hat(0.018), (0.2, 0.1, 0.16, 0.12)[s] * level, -0.35 + 0.15 * s)


def groove(b0, chords, level=1.0, lead=None, stabs=(0, 0.75, 1.5, 2.5, 3.0), name="music"):
    """chords: [(박 수, 화음)] 을 이어 붙인다. 베이스는 통통 튀고 화음은 엇박에 찍는다."""
    b = b0
    for n, (root, ms) in chords:
        for i in range(int(n * 4)):
            s = (int(b * 4) + i) % 16
            if s in (0, 3, 6, 8, 11, 14):
                put("bass", bt(b + i / 4), bassnote(root + (0 if s in (0, 6, 8) else 12), 0.105, 1.0), 0.62 * level)
            if s / 4 in stabs:
                put(name, bt(b + i / 4), stab([m + 12 for m in ms] + [root + 12], 0.16, 1.0), 0.95 * level, 0, 0.14)
        b += n
    for s, m, d in lead or ():
        at = bt(b0 + s / 4)
        put("music", at, bell(m, 0.16, 0.8), 0.34 * level, 0.18, 0.3)
        put("music", at, marimba(m + 12, 0.1), 0.26 * level, -0.2, 0.25)
        put("voice", at, ah(m, d * 0.11, -1.5, 0.008, 0.04), 0.42 * level, 0, 0.22)


def fill(b0, b1, div=(2, 4, 8)):
    """점점 잘게 쪼개지는 북"""
    n = len(div)
    for i, k in enumerate(div):
        a, z = b0 + (b1 - b0) * i / n, b0 + (b1 - b0) * (i + 1) / n
        for j in range(int(round((z - a) * k))):
            u = (a + j / k - b0) / (b1 - b0)
            put("drum", bt(a + j / k), snare(180 + 120 * u), 0.22 + 0.34 * u, 0, 0.12)


def song():
    # 0–4초: 월요일이 부서진다
    put("sfx", 0, boom(80, 36, 0.6), 0.75, 0, 0.3)
    put("music", 0, stab([33, 45, 52, 57], 0.35, 0.35, 0.3), 1.0, 0, 0.4)
    t = T(0.4)
    put("sfx", 0, np.tanh(5 * bp(noise(len(t)), 420, 0.8)) * env(len(t), 0.001, 0.07), 0.7, 0, 0.5)
    for f in (7.5, 11.25, 13.1):
        click(fr(f), 1900, 0.4)
    whoosh(fr(8), 0.24, 200, 1800, 0.5)
    smash(fr(15), 1.25, 2.0)
    n = int(1.35 * SR)  # 느린 화면: 깊게 가라앉는 음
    put("sfx", fr(16), sine(np.linspace(78, 30, n), n) * env(n, 0.02, 0.6), 0.75, 0, 0.1)
    put("voice", fr(16), choir((57, 64, 69, 71, 76), 1.0, 0.3, 0.25), 1.1, 0, 0.6)
    crunch(fr(20), 60, 0.95, 400, 2200, 0.9, 1.8)
    whoosh(fr(38), 0.62, 180, 4200, 0.75, -0.3, 0.3, 0.8)
    put("drum", fr(60), crash(0.5), 0.35, 0, 0.2)
    drums(4, 8, 0.8, hats=False, claps=False)
    for b, c, k in ((4, FA, 0.12), (5, FA, 0.2), (6, SO, 0.4), (7, SO, 0.7)):
        put("bass", bt(b + 0.5), bassnote(c[0], 0.12, k), 0.55)
        put("bass", bt(b + 0.75), bassnote(c[0] + 12, 0.1, k), 0.45)
        put("music", bt(b), stab([m + 12 for m in c[1]], 0.2, k), 0.7, 0, 0.25)
    for i, m in enumerate((76, 79)):
        pop(fr(75 + 2 * i), m)
    for i, m in enumerate((72, 76, 79, 84)):
        pop(fr(82 + 2 * i), m)
    put("voice", fr(75), ah(76, 0.12, -2), 0.5, 0, 0.3)
    put("voice", fr(82), ah(79, 0.3, -3), 0.5, 0, 0.35)
    shine(fr(88), (84, 88, 91, 96), 0.05, 0.2)

    # 4–6초: 위로 넘기면 (감아올리기)
    drums(8, 10, 0.8, claps=False)
    fill(8, 11.5, (2, 4, 4, 8))
    riser(bt(8), 1.72, 0.62)
    for i in range(14):  # 한 음씩 올라가는 계단
        put("music", bt(8 + i / 4), stab([55 + (0, 2, 4, 5, 7, 9, 11)[i % 7] + 12 * (i // 7), 67], 0.06, 0.3 + i * 0.06, 0.05), 0.45, 0, 0.2)
    for i in range(5):
        pop(fr(116 + 2 * i), (72, 74, 76, 79, 81)[i])
    flick(fr(147), 1.35)
    whoosh(fr(150), 0.8, 350, 7000, 0.7, -0.5, 0.5, 0.75)
    put("sfx", bt(11.5), boom(60, 160, 0.2, 1.2) * 0.5, 0.5)

    # 6–16초: 썰고 쌓고 타고 부르고 휘젓고
    hook = [[(0, 69, 1), (2, 72, 1), (3, 76, 2), (6, 74, 1), (10, 72, 1), (14, 72, 1)],
            [(0, 71, 1), (2, 74, 1), (3, 79, 2), (6, 76, 1), (10, 79, 1), (14, 76, 1)],
            [(0, 72, 1), (2, 76, 1), (3, 81, 2), (6, 79, 1), (10, 79, 1), (11, 76, 1), (14, 74, 1)],
            [(0, 69, 1), (2, 72, 1)], [(0, 77, 1), (2, 81, 1), (3, 77, 2), (6, 76, 1)]]
    seq = [[(4, FA)], [(2, SO), (2, DO)], [(2, RA), (2, MI)], [(4, FA)], [(2, RE)]]
    for i in range(5):
        b = 12 + 4 * i
        put("drum", bt(b), crash(0.45), 0.34 if i else 0.6, 0, 0.2)
        groove(b, seq[i], 1.0, hook[i], (0, 0.75, 1.5, 2.5) if i != 3 else (0, 0.75))
        drums(b, b + (4 if i < 4 else 2))
        for j, m in enumerate(((72, 76), (74, 79), (76, 81), (72, 76, 79), (74, 77, 81))[i]):
            pop(bt(b) + fr(3 + 3 * j), m, 0.26, -0.2 + 0.2 * j)
    put("sfx", bt(12), boom(110, 40, 0.5), 0.7)
    for k, f in enumerate((195, 210, 225)):  # 썰고
        knife(fr(f), k)
    flick(fr(238))
    for k, f in enumerate(STACK):  # 쌓고
        t = T(0.7)
        g = hz((79, 84, 86)[k])
        put("sfx", fr(f), tri(g, len(t)) * env(len(t), 0.001, 0.16) * 0.8 + tri(g * 2, len(t)) * env(len(t), 0.001, 0.08) * 0.3, 0.85, 0, 0.35)
        t = T(0.12)
        put("sfx", fr(f), bp(noise(len(t)) * np.exp(-t / 0.003) * 4, 1100, 5) * env(len(t), 0.0005, 0.03) + sine(170 * np.exp(-t / 0.08) + 60, len(t)) * env(len(t), 0.001, 0.04), 1.4, 0, 0.15)
    shine(fr(STACK[1]), (72, 76, 79, 84, 88, 91), 0.06, 0.26, 0.4)
    put("voice", fr(STACK[1]), choir((72, 76, 79, 84), 0.35, 0.03, 0.2), 0.55, 0, 0.5)
    flick(fr(298))
    n = 2 * SR  # 타고: 물소리와 오리 줍는 소리
    wob = 900 + 500 * np.sin(2 * np.pi * 1.1 * np.arange(n) / SR) + 300 * np.sin(2 * np.pi * 2.7 * np.arange(n) / SR)
    e = np.clip(np.arange(n) / 9000, 0, 1) * np.clip((n - np.arange(n)) / 9000, 0, 1)
    put("sfx", fr(300), np.stack([bp(noise(n), wob * k, 0.6) for k in (1, 1.25)], 1) * e[:, None], 0.5)
    for i, f in enumerate((302, 308, 315, 332, 335, 341, 357)):
        t = T(0.12)
        g = hz((76, 79, 81, 84, 86, 88, 91)[i])
        put("sfx", fr(f), sq(g * (0.72 + 0.28 * np.minimum(1, t / 0.05)), len(t)) * env(len(t), 0.002, 0.05), 0.5, -0.4 + 0.13 * i, 0.3)
        pop(fr(f), (76, 79, 81, 84, 86, 88, 91)[i] - 12, 0.45)
    t = T(0.42)
    put("sfx", fr(330), _svf(saw(200 * 4.5 ** (t / 0.42), len(t)), 600 + 3000 * t / 0.42, 1.2, 0) * env(len(t), 0.02, 0.2) + bp(noise(len(t)), 900 + 3000 * t, 0.7) * env(len(t), 0.05, 0.15), 0.42, 0, 0.2)
    flick(fr(358))
    for f, ms in ((375, (72, 74, 76)), (390, (81, 79, 76)), (405, (69, 72, 74))):  # 부르고: 화면 속 젤리와 같은 음
        for i, m in enumerate(ms):
            put("voice", fr(f + 3.2 * i), ah(m, 0.26 if i < 2 else 0.34, -1.2, 0.015, 0.12), 0.85, (-0.5, 0, 0.5)[i] * (1 if f != 390 else -1), 0.4)
            put("voice", fr(f + 3.2 * i), ah(m + 12, 0.2, -1, 0.02, 0.1), 0.22, 0, 0.5)
            put("sfx", fr(f + 3.2 * i), bell(m + 12, 0.25), 0.16, 0, 0.5)
    put("voice", bt(24), choir((57, 60, 64, 67, 72), 1.7, 0.08, 0.2), 0.45, 0, 0.4)
    flick(fr(418))
    n = int(1.52 * SR)  # 휘젓고: 빨라지는 소용돌이
    u = np.arange(n) / n
    lfo = np.sin(2 * np.pi * np.cumsum(1.5 + 9 * u ** 2) / SR)
    sw = _svf(noise(n), 500 * 9 ** u * 2 ** (0.8 * lfo), 2.2, 1) * 1.6 + 0.5 * _svf(saw(110 * 2 ** (u * 2.0), n) + saw(165 * 2 ** (u * 2.0), n), 350 + 3800 * u ** 2, 1.4, 0)
    put("sfx", fr(420), sw * u ** 1.5, 0.62, 0.75 * lfo, 0.25)
    riser(bt(29), 1.0, 0.6, 500, 10000)
    fill(30, 31, (4, 8))
    put("sfx", fr(465), boom(100, 28, 0.9), 1.15, 0, 0.3)
    t = T(1.0)
    for s in (-0.8, 0.8):
        put("sfx", fr(465), lp(noise(len(t)), 500 + 9000 * np.exp(-t / 0.12)) * env(len(t), 0.001, 0.22), 1.35, s, 0.6)
    shine(fr(466), (72, 76, 79, 83, 88, 91, 96, 100), 0.03, 0.24, 0.6)
    put("voice", fr(465), choir((67, 71, 74, 79), 0.45, 0.01, 0.12), 0.6, 0, 0.8)

    # 16–19초: 보는 숏폼(작은 스피커) → 하는 숏폼
    for b in range(4):
        put("lofi", bt(32 + b / 2), kick(0.3), 0.5)
        put("lofi", bt(32.25 + b / 2), hat(0.05), 0.5)
    put("lofi", bt(33), clap(), 0.5)
    for s, m in ((0, 72), (2, 76), (3, 79), (4, 76), (6, 74), (7, 72)):
        put("lofi", bt(32 + s / 4), sq(hz(m), 4800) * env(4800, 0.002, 0.06), 0.35)
    for b in (32, 32.75, 33.5):
        put("lofi", bt(b), stab((60, 64, 67), 0.12, 0.4), 1.2)
    whoosh(fr(503), 0.28, 160, 2600, 0.7, -0.9, -0.3, 0.9)
    smash(fr(510), 1.0, 1.0, 0.9)
    whoosh(fr(514), 0.4, 6000, 300, 0.5, -0.2, 0.9, 0.2)
    riser(fr(513), 0.4, 0.55, 700, 9000)
    for f, g in ((525, 1.2), (530, 0.8)):
        put("sfx", fr(f), boom(130, 38, 0.45), g, 0, 0.15)
        put("drum", fr(f), clap(), 0.7 * g, 0, 0.4)
    put("drum", fr(525), crash(1.0), 0.75, 0, 0.3)
    put("voice", fr(525), choir((69, 72, 76, 81), 0.5, 0.02, 0.2), 0.7, 0, 0.5)
    drums(35, 38)
    groove(35, [(1, FA), (1, FA), (1, SO)], 1.0, [(0, 81, 2), (3, 79, 1), (4, 76, 1), (6, 79, 1), (7, 81, 1), (8, 83, 1), (10, 86, 1)], (3.0, 3.75, 0, 0.5, 1.0, 1.5))
    whoosh(fr(549), 0.72, 200, 6000, 0.85, 0.7, 0.0, 0.88)
    fill(37, 38, (4, 8))

    # 19–22초: 한 박에 한 층씩, 화음도 한 칸씩 올라간다
    ladder = [DO, RE, MI, FA, SO, RA]
    tops = [(72, 76), (74, 77), (76, 79), (77, 81), (79, 83), (81, 84)]
    put("drum", bt(38), crash(0.7), 0.55, 0, 0.2)
    put("sfx", bt(38), boom(120, 40, 0.4), 0.8)
    drums(38, 44)
    for i in range(6):
        b = 38 + i
        root, ms = ladder[i]
        for s, o in ((0, 0), (1, 12), (2, 0), (3, 12)):
            put("bass", bt(b + s / 4), bassnote(root + o + (12 if root < 38 else 0), 0.1), 0.6)
        put("music", bt(b), stab([m + 12 for m in ms] + [root + 24], 0.2, 1.2), 1.05, 0, 0.15)
        put("music", bt(b + 0.5), stab([m + 12 for m in ms], 0.1, 0.9), 0.7, 0, 0.15)
        for k, m in enumerate(tops[i]):
            at = bt(b + (0.0, 0.5)[k])
            put("voice", at, ah(m, 0.12, -2, 0.008, 0.04), 0.55, 0, 0.25)
            put("music", at, bell(m + 12, 0.14), 0.3, 0.2, 0.3)
        if i:
            flick(bt(b))
    for i, w in enumerate(((72, 76, 79), (76, 81), (76, 79, 84))):  # 넘기면 / 바로 / 플레이
        for j, m in enumerate(w):
            pop(bt(38 + i) + fr(4 + j), m)
    whoosh(fr(572), 0.3, 250, 1600, 0.4)
    knife(fr(FEED[0]), 0)
    t = T(0.6)
    put("sfx", fr(FEED[1]), tri(hz(83), len(t)) * env(len(t), 0.001, 0.14), 0.8, 0, 0.35)
    for f, m in ((619, 81), (623, 84), (627, 88)):
        pop(fr(f), m, 0.22, 0.3)
    for i, m in enumerate((69, 72, 74)):
        put("voice", fr(636 + 3 * i), ah(m, 0.14, -1.2, 0.012, 0.08), 0.7, (-0.5, 0, 0.5)[i], 0.35)
    whoosh(fr(650), 0.36, 500, 5000, 0.6, -0.6, 0.6, 0.8, 2.0)

    # 22–27초: 직접 만들어 바로 올리고
    put("drum", bt(44), crash(0.5), 0.35, 0, 0.3)
    for b, c in ((44, FA), (45, FA), (46, SO), (47, SO), (48, RE), (49, SO)):
        kicks.append(bt(b))
        put("kick", bt(b), kick(0.6), 0.7)
        put("bass", bt(b), bassnote(c[0], 0.2, 0.35), 0.5)
        for s, m in zip((0, 1, 2, 3), (c[1][0], c[1][2], c[1][3], c[1][1] + 12)):
            put("music", bt(b + s / 4), marimba(m + 12, 0.14), 0.42, (-0.4, 0.1, 0.4, -0.1)[s], 0.25)
        put("drum", bt(b + 0.5), hat(0.05), 0.25, 0.2)
        if b % 2:
            put("drum", bt(b), clap(), 0.35, 0, 0.2)
    for i, m in enumerate((72, 76, 79, 81, 84)):  # 직접 만들어
        pop(fr((658, 660, 663, 665, 667)[i]), m)
    whoosh(fr(653), 0.5, 300, 1700, 0.4, -0.8, -0.2, 0.6)
    whoosh(fr(675), 0.5, 400, 4500, 0.6, -0.5, 0.0, 0.92)
    put("sfx", fr(690), boom(150, 60, 0.22), 0.8, 0, 0.2)  # 파일이 쏙
    shine(fr(690), (67, 71, 74, 79, 83), 0.045, 0.28, 0.35)
    put("voice", fr(690), ah(79, 0.22, -5, 0.01), 0.55, 0, 0.4)
    for f in np.arange(702, 727, 2.3):
        click(fr(f + rng.uniform(-0.4, 0.4)), rng.uniform(1500, 2300), 0.13, rng.uniform(-0.3, 0.3))
    click(fr(735), 900, 0.6)  # 천국에 올리기
    put("sfx", fr(735), boom(200, 70, 0.16), 0.6)
    whoosh(fr(738), 0.62, 250, 9000, 0.95, 0.0, 0.0, 0.7)
    riser(fr(720), 1.0, 0.55, 300, 8000)
    fill(48.5, 50, (2, 4, 8))
    put("voice", fr(738), choir((67, 71, 74, 79), 0.35, 0.12, 0.1), 0.6, 0, 0.6)
    put("sfx", bt(50), boom(120, 40, 0.5), 0.9)
    put("drum", bt(50), crash(0.8), 0.65, 0, 0.25)
    drums(50, 54)
    groove(50, [(2, FA), (2, SO)], 1.0, [(0, 81, 1), (2, 84, 1), (3, 88, 2), (6, 86, 1)])
    for i, m in enumerate((74, 77, 79, 83, 86)):  # 바로 올리고
        pop(fr((751, 753, 755, 757, 759)[i]), m)
    for f, m, p in ((763, 72, -0.6), (767, 74, 0.6), (771, 76, -0.6), (775, 79, 0.6)):
        pop(fr(f), m - 5, 0.25, p)
        whoosh(fr(f - 3), 0.2, 500, 2500, 0.25, p, p)
    for f, m, p in ((780, 76, 0), (788, 79, -0.6), (795, 83, 0.6), (799, 86, -0.5), (802, 91, 0.5)):  # 한 명씩 탭
        click(fr(f), 1000, 1.1, p)
        put("sfx", fr(f), bell(m, 0.3), 1.0, p, 0.5)
        put("voice", fr(f), ah(m - 12, 0.12, -2, 0.008, 0.05), 0.5, p, 0.3)

    # 27–30초: 건너뛰는 광고 말고 (싸구려 광고 음악이 작은 스피커에서)
    for i in range(6):
        c = (60, 64, 67) if i < 3 else (59, 62, 67)
        put("lofi", bt(54 + i / 2), stab(c, 0.08, 0.3), 1.0)
        put("lofi", bt(54 + i / 2), sq(hz(48 if i % 2 == 0 else 43), 6000) * env(6000, 0.002, 0.08), 0.5)
    for s, m in ((0, 79), (1, 76), (2, 72), (3, 76), (4, 79), (6, 79), (7, 81), (8, 79), (10, 77), (11, 74)):
        put("lofi", bt(54 + s / 4), sq(hz(m), 5200) * env(5200, 0.002, 0.07), 0.4)
    for i in range(8):
        pop(fr((808, 810, 812, 814, 820, 822, 824, 826)[i]), (64, 65, 67, 69, 64, 65, 67, 69)[i], 0.16)
    for f in (825, 834, 840, 846):  # 눌러도 안 넘어간다
        click(fr(f), 420, 0.75, 0.3)
        put("sfx", fr(f) + 700, sq(np.array(138.0), 5000) * env(5000, 0.002, 0.05), 0.24, 0.3)
    whoosh(fr(847), 0.3, 150, 2200, 0.7, 0, 0, 0.92)
    smash(fr(855), 1.2, 1.7)
    n = int(0.75 * SR)
    put("sfx", fr(857), sine(np.linspace(85, 32, n), n) * env(n, 0.02, 0.4), 0.8, 0, 0.1)
    put("voice", fr(857), choir((59, 62, 67, 74), 0.7, 0.15, 0.12), 1.0, 0, 0.6)
    riser(fr(870), 1.0, 0.7)
    fill(58.5, 60, (4, 4, 8))

    # 30–33초: 플레이하는 광고
    put("sfx", bt(60), boom(120, 40, 0.5), 0.9)
    put("drum", bt(60), crash(0.7), 0.6, 0, 0.2)
    drums(60, 64)
    groove(60, [(2, FA), (2, SO)], 1.0, [(0, 81, 1), (2, 79, 1), (3, 76, 2), (6, 79, 1), (8, 83, 1), (10, 81, 1), (11, 79, 2)])
    knife(fr(900), 2)
    for i, m in enumerate((72, 74, 76, 79, 81, 84, 86)):
        pop(fr((898, 899.5, 901, 902.5, 904, 908, 909.5)[i]), m, 0.24)
    for i in range(9):  # 김밥이 착착 쌓인다
        t = T(0.08)
        put("sfx", fr(930 + i * 1.5), bp(noise(len(t)) * np.exp(-t / 0.003) * 4, 700 + 90 * i, 6) * env(len(t), 0.0005, 0.02), 0.6, -0.4 + 0.1 * i, 0.2)
    shine(fr(947), (79, 83, 86, 91), 0.05, 0.28, 0.4)
    click(fr(960), 900, 0.7)
    whoosh(fr(960), 0.25, 300, 5000, 0.6)
    put("sfx", fr(966), boom(170, 45, 0.35), 1.0, 0, 0.2)  # 가게가 솟는다
    put("drum", fr(966), crash(0.7), 0.5, 0, 0.3)
    shine(fr(966), (72, 76, 79, 84, 88, 91, 96), 0.045, 0.32, 0.5)
    t = T(0.9)  # 찰칵, 짤랑
    put("sfx", fr(969), sum(np.sin(2 * np.pi * f * t) for f in (2093, 2637, 3951, 5274)) * env(len(t), 0.001, 0.22) * 0.14, 0.9, 0.2, 0.5)
    put("voice", fr(966), choir((67, 72, 76, 79), 0.5, 0.015, 0.15), 0.75, 0, 0.5)
    for i, f in enumerate((976, 981, 984)):
        pop(fr(f), 91 - 3 * i, 0.3 - 0.07 * i, 0.4)
    for b, c in ((64, DO), (65, SO)):
        kicks.append(bt(b))
        put("kick", bt(b), kick(), 0.9)
        put("bass", bt(b + 0.25), bassnote(c[0] + 12, 0.18), 0.6)
        put("bass", bt(b + 0.75), bassnote(c[0] + 12, 0.1), 0.6)
        put("music", bt(b + 0.4), stab([m + 12 for m in c[1]], 0.2, 1.0), 0.8, 0, 0.2)
    fill(65, 66, (4, 8))
    riser(bt(65), 0.5, 0.5, 600, 9000)

    # 33–38초: 미니 앱 천국
    put("sfx", bt(66), boom(110, 32, 0.8), 1.0, 0, 0.3)
    put("drum", bt(66), crash(1.3), 0.7, 0, 0.35)
    whoosh(fr(988), 0.7, 250, 5000, 0.6, -0.4, 0.4, 0.6)
    for b, d, c in ((66, 1.0, FA), (68, 1.0, SO), (70, 3.2, DO)):
        v = [c[0] + 12] + [m for m in c[1]] + [c[1][1] + 12, c[1][2] + 12]
        put("voice", bt(b), choir(v, d, 0.06 if b != 66 else 0.12, 0.35 if b < 70 else 0.6), 0.95, 0, 0.6)
        put("music", bt(b), stab([m + 12 for m in c[1]] + [c[0] + 12], d * 0.95, 0.55, 0.3 if b < 70 else 0.7, 0.02), 0.8, 0, 0.35)
        put("bass", bt(b), bassnote(c[0] if b < 70 else 36, d, 0.3), 0.55)
    for b in range(66, 70):
        kicks.append(bt(b))
        put("kick", bt(b), kick(), 0.85)
        put("drum", bt(b + 0.5), hat(0.07), 0.3, 0.2)
        if b % 2:
            put("drum", bt(b), clap(), 0.5, 0, 0.25)
    put("sfx", fr(1005), boom(140, 50, 0.3), 0.7)
    put("sfx", fr(1008), bell(96, 1.0, 0.6), 0.42, 0, 0.8)  # 고리가 얹힌다
    put("sfx", fr(1008), bell(91, 1.2, 0.4), 0.3, 0, 0.8)
    for i in range(4):  # 월요일, 김밥, 계단, 공이 구름에서 솟는다
        pop(fr(998 + 2 * i), (64, 67, 69, 72)[i], 0.22, (-0.6, -0.2, 0.2, 0.6)[i])
    for i, m in enumerate((72, 74, 76, 79, 84)):  # 미니 앱 천국
        pop(fr(1018 + 2 * i), m, 0.34)
        put("sfx", fr(1018 + 2 * i), bell(m + 12, 0.3), 0.2, 0, 0.5)
    put("sfx", fr(1024), boom(130, 50, 0.3), 0.6)  # 큰 글자 "천국"
    for f, m, p in ((1031, 76, -0.5), (1035, 81, 0.5)):  # 오리와 젤리가 글자에 앉는다
        pop(fr(f), m, 0.36, p)
        put("sfx", fr(f), boom(210, 80, 0.12), 0.6, p)
    put("voice", fr(1036), ah(84, 0.2, -3, 0.01, 0.08), 0.5, 0.4, 0.4)
    whoosh(fr(1049), 0.3, 1500, 7000, 0.5, -0.5, 0.5, 0.15)  # 색종이
    for i, m in enumerate((76, 79, 81, 83, 84)):  # 올리면, 천국.
        pop(fr(1047 + 1.6 * i), m, 0.26)
    put("kick", bt(70), kick(), 1.0)
    kicks.append(bt(70))
    put("sfx", bt(70), boom(110, 33, 0.9), 0.9, 0, 0.3)
    put("drum", bt(70), crash(1.6), 0.6, 0, 0.4)
    for i, m in enumerate((72, 76, 79, 84, 88, 91, 96, 100)):
        put("sfx", bt(70 + i / 4), bell(m, 0.7, 0.6), 0.28, (-1) ** i * 0.5, 0.7)
    for i, m in enumerate((84, 91, 96)):  # 마지막 반짝
        put("sfx", bt(74) + i * 0.07 * SR, bell(m, 0.9, 0.5), 0.26, (-0.4, 0, 0.4)[i], 0.8)


GAIN = 0.74


# ── 섞기 ──────────────────────────────────────────────────────────
@njit(cache=True)
def _glue(x, thr, ratio, att, rel):
    g, out = 0.0, np.empty(len(x))
    for i in range(len(x)):
        over = max(0.0, 20 * np.log10(max(x[i], 1e-6)) - thr) * (1 - 1 / ratio)
        g += (over - g) * (att if over > g else rel)
        out[i] = 10 ** (-g / 20)
    return out


@njit(cache=True)
def _limit(peak, ceil, look, rel):
    n, g, out = len(peak), 1.0, np.empty(len(peak))
    for i in range(n):
        m = 0.0
        for j in range(i, min(n, i + look), 4):
            if peak[j] > m:
                m = peak[j]
        want = min(1.0, ceil / m) if m > 0 else 1.0
        g = min(want, g + (1 - g) * rel) if want < g else g + (want - g) * rel
        out[i] = g
    return out


def balance(x):
    """음역 균형을 보통의 팝에 가깝게 맞춘다 (차이의 70%만, 최대 ±7dB)"""
    c = np.array([40, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000])
    want = np.array([4, 7, 6.5, 4, 2, 0, 0, -1, -3.5, -10])
    f = np.fft.rfftfreq(len(x), 1 / SR)
    P = sum(np.abs(np.fft.rfft(x[:, k])) ** 2 for k in (0, 1))
    have = np.array([10 * np.log10(P[(f > k / 2 ** 0.5) & (f <= k * 2 ** 0.5)].sum() + 1e-9) for k in c])
    have -= have[5]
    g = np.clip((want - have) * 0.7, -7, 7)
    g -= g[4:7].mean()
    curve = 10 ** (np.interp(np.log2(np.maximum(f, 20)), np.log2(c), g) / 20)
    print("음역 보정(dB)", dict(zip(c.tolist(), g.round(1).tolist())))
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, k]) * curve, len(x)) for k in (0, 1)], 1)


def mix():
    duck = np.ones(N + SR * 4)
    t = np.arange(int(0.26 * SR)) / SR
    shape = 1 - 0.72 * np.clip(1 - t / 0.24, 0, 1) ** 1.5
    for k in kicks:
        duck[k:k + len(shape)] = np.minimum(duck[k:k + len(shape)], shape)
    t = T(1.9)
    ir = np.stack([lp(noise(len(t)), 9000 * np.exp(-t / 0.7) + 700) * np.exp(-t / 0.42) for _ in (0, 1)], 1)
    ir[:int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))[:, None]
    ir /= np.sqrt((ir ** 2).sum(0))
    sos = butter(2, 220, "hp", fs=SR, output="sos")
    w = sosfilt(sos, bus["wet"], axis=0)
    wet = np.stack([fftconvolve(w[:, c], ir[:, c])[:len(duck)] for c in (0, 1)], 1)
    # 작은 스피커: 가운데로 모으고 위아래를 잘라 찌그러뜨린다
    l = bus["lofi"].mean(1)
    l = sosfilt(butter(3, (480, 2700), "bp", fs=SR, output="sos"), l)
    lofi = np.repeat((np.tanh(l * 2.2) * 0.42)[:, None], 2, 1)
    fx = bus["sfx"]
    loud = np.sqrt(sosfilt(butter(1, 9, fs=SR, output="sos"), (fx ** 2).mean(1)).clip(0))
    duck *= 1 - 0.42 * np.clip((loud - 0.05) / 0.2, 0, 1)  # 효과음이 크게 날 때는 음악이 살짝 비켜 준다
    d = duck[:, None]
    low = sosfilt(butter(2, 130, "lp", fs=SR, output="sos"), fx, axis=0)
    fx = fx - 0.5 * low  # 쿵 소리의 아주 낮은 부분은 덜어낸다
    parts = dict(kick=bus["kick"] * 0.46, drum=bus["drum"] * 1.15, bass=bus["bass"] * 0.7 * d, music=bus["music"] * 1.5 * d,
                 voice=bus["voice"] * 1.5 * (0.45 + 0.55 * d), sfx=fx * 0.5, lofi=lofi * 0.8, wet=wet * 0.5 * (0.5 + 0.5 * d))
    # "보는 숏폼" 동안은 다른 소리를 다 끊어서, 작은 스피커 소리만 덩그러니 남긴다
    hush = np.interp(np.arange(len(duck)), np.array([478, 486, 501, 505]) * F, [1, 0.03, 0.03, 1])[:, None]
    parts = {k: v if k == "lofi" else v * hush for k, v in parts.items()}
    x = sum(parts.values())[:N]
    x = balance(sosfilt(butter(2, 28, "hp", fs=SR, output="sos"), x, axis=0))
    side = sosfilt(butter(1, 250, "hp", fs=SR, output="sos"), (x[:, 0] - x[:, 1]) / 2) * 0.8  # 좌우로 조금 더 넓게
    x = x + np.stack([side, -side], 1)
    env_ = np.sqrt(sosfilt(butter(1, 18, fs=SR, output="sos"), (x ** 2).mean(1)).clip(0))
    x *= _glue(env_, -14.0, 1.7, 0.004, 0.0002)[:, None]
    x = np.tanh(x * GAIN * 0.8) / 0.8
    x *= _limit(np.abs(x).max(1), 0.8, 240, 0.0006)[:, None]
    n = int(0.45 * SR)
    x[-n:] *= (np.linspace(1, 0, n) ** 1.5)[:, None]
    return x * 0.87, parts  # AAC 로 줄일 때 봉우리가 넘치지 않게 1dB 남긴다


if __name__ == "__main__":
    song()
    x, parts = mix()
    out = sys.argv[1] if len(sys.argv) > 1 else f"{WORK}/score.wav"
    wavfile.write(out, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    rms = lambda v: 20 * np.log10(np.sqrt((v ** 2).mean()) + 1e-9)
    print("최대", round(float(np.abs(x).max()), 3))
    print("초    전체  " + "  ".join(f"{k:>5}" for k in parts))
    for s in range(0, 38, 2):
        a, b = s * SR, (s + 2) * SR
        print(f"{s:2d}  {rms(x[a:b]):6.1f}  " + "  ".join(f"{rms(v[a:b]):5.0f}" for v in parts.values()))
    # 화면 속 사건의 소리가 음악에 묻히지 않는지: 그 순간 0.12초의 효과음/나머지 (dB)
    back = sum(v for k, v in parts.items() if k != "sfx")
    for name, fs in dict(부서짐=(15, 510, 855), 넘기기=(147, 238, 298, 358, 418, 585, 600, 615, 630, 645), 칼=(195, 210, 225, FEED[0]), 쌓기=(*STACK, FEED[1]), 오리=(302, 308, 315, 332, 341), 폭발=(465,),
                         파일=(690,), 올리기=(735,), 탭=(780, 788, 795, 799, 802), 건너뛰기=(825, 834, 840, 846), 가게=(966,), 고리=(1008,), 앉기=(1031, 1035)).items():
        lv = []
        for f in fs:
            a, b = f * F, f * F + int(0.12 * SR)
            lv.append(round(rms(parts["sfx"][a:b]) - rms(back[a:b])))
        print(f"{name} {lv}", end="  ")
    print()
    # 음역별 균형 (1kHz 옥타브 기준). 보통의 팝: 63 +8, 125 +7, 250 +4, 500 +2, 2k -2, 4k -4, 8k -7, 16k -13
    bands = (63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000)
    print("       " + " ".join(f"{b:>6}" for b in bands))
    for nm, a, b in (("도입", 0, 4), ("드롭", 6, 14), ("앱연속", 19, 22), ("올리기", 22, 27), ("광고", 30, 33), ("끝", 33, 38)):
        P = np.abs(np.fft.rfft(x[a * SR:b * SR].mean(1))) ** 2
        fq = np.fft.rfftfreq((b - a) * SR, 1 / SR)
        lv = [10 * np.log10(P[(fq > c / 2 ** 0.5) & (fq <= c * 2 ** 0.5)].sum() + 1e-9) for c in bands]
        print(f"{nm:<5}  " + " ".join(f"{v - lv[4]:6.1f}" for v in lv))
