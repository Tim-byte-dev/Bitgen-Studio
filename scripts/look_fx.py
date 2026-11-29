"""bitGen Studio — scripts/look_fx.py (3.37.0, EDITOR-GAP Round 2 item 5): 🎯 AI FOCUS (depth of field, rack focus) and
🙂 FACE RETOUCH on a video clip - frame by frame, all on this computer.

Tim: "ok lets do next" -> "AI focus / depth of field and face retouch on video". Run by lib/lookFx.js in the 🎯 Focus & face
retouch add-on's venv (lib/lookAddon.js: onnxruntime + OpenCV + numpy):

    python look_fx.py <src video> <out.mp4> <opts.json>
    opts = {focus: {x, y (0..1 - the point to keep sharp), amount 0..100 (the most blur), zone 0..100 (how deep the sharp
                    part is), keys [{t, x, y}] (rack focus: the point at source second t), every (depth every n frames)},
            retouch: {smooth 0..100, bright 0..100, warm -50..50},
            models: {depth: <model.onnx>, face: <yunet.onnx>}}

FOCUS: Depth Anything V2 Small (ONNX, relative inverse depth - bigger = nearer) on each n-th frame at ~392 px, its range
eased over time so it does not flicker; the depth at the focus point (a small patch's median) is what stays sharp, and
each pixel is blurred by how far its depth is from it beyond the sharp zone - four blur levels blended per pixel. The point
follows the keys (rack focus) and, between them, keeps to whatever is at that spot (a subject walking nearer stays sharp).
RETOUCH: YuNet (cv2.FaceDetectorYN) finds the faces each frame, their boxes eased over time; inside a feathered oval per face
AND a skin-tone mask (YCrCb), the skin is smoothed (edge-keeping bilateral filter), lifted and warmed - eyes, hair and the
background stay as they are.

The picture is read and written through ffmpeg (rawvideo pipes); the sound is the source's. Progress: "PROG <done> <total>".
Pure parts (scripts/test-lookfx.py): rack_point, focus_depth, blur_weight, dof, skin_mask, face_mask, ease_boxes, retouch,
depth_size. LOOK_TEST_FACES='[[x,y,w,h], ...]' stands in for YuNet in tests (the faces it would find, in pixels).
"""
import json
import os
import subprocess
import sys

import numpy as np

try:
    import cv2
except Exception:  # pragma: no cover - the add-on installs it
    cv2 = None

MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)


def clamp(v, a, b):
    return max(a, min(b, v))


# ------------------------------------------------------------------ pure
def rack_point(keys, t, x, y):
    """the focus point at source second t: the keys eased between (smoothstep), held before the first / after the last"""
    ks = sorted([k for k in (keys or []) if isinstance(k, dict) and "t" in k], key=lambda k: float(k["t"]))
    if not ks:
        return float(x), float(y)
    if t <= float(ks[0]["t"]):
        return float(ks[0].get("x", x)), float(ks[0].get("y", y))
    for a, b in zip(ks, ks[1:]):
        ta, tb = float(a["t"]), float(b["t"])
        if ta <= t <= tb:
            f = 0 if tb - ta < 1e-6 else (t - ta) / (tb - ta)
            f = f * f * (3 - 2 * f)
            return (float(a.get("x", x)) + (float(b.get("x", x)) - float(a.get("x", x))) * f,
                    float(a.get("y", y)) + (float(b.get("y", y)) - float(a.get("y", y))) * f)
    return float(ks[-1].get("x", x)), float(ks[-1].get("y", y))


def focus_depth(d, x, y, r=0.03):
    """the depth (0..1 map) at the point (x, y in 0..1): the median of a small patch around it"""
    h, w = d.shape[:2]
    cx, cy = int(round(clamp(x, 0, 1) * (w - 1))), int(round(clamp(y, 0, 1) * (h - 1)))
    rr = max(1, int(round(r * max(w, h))))
    p = d[max(0, cy - rr):cy + rr + 1, max(0, cx - rr):cx + rr + 1]
    return float(np.median(p)) if p.size else float(d[cy, cx])


def blur_weight(d, fd, zone):
    """0 (sharp) .. 1 (the most blur) per pixel: how far its depth is from the focus depth beyond the sharp zone"""
    z = clamp(zone, 0, 100) / 100.0 * 0.5          # zone 100 = half the depth range is sharp
    span = 0.35                                     # beyond the zone, this much more depth reaches the most blur
    return np.clip((np.abs(d - fd) - z) / span, 0, 1).astype(np.float32)


def dof(img, wmap, amount):
    """the picture blurred per pixel by wmap (0..1) x amount (0..100): four Gaussian levels blended"""
    a = clamp(amount, 0, 100) / 100.0
    if a <= 1e-3:
        return img
    h, w = img.shape[:2]
    smax = max(0.5, a * 0.012 * max(w, h))         # amount 100 = sigma 1.2 % of the long side
    levels = [img.astype(np.float32)]
    for k in (1, 2, 3):
        s = smax * k / 3.0
        levels.append(cv2.GaussianBlur(img, (0, 0), sigmaX=s, sigmaY=s).astype(np.float32))
    # the map itself softened so a blur edge never shows a hard line
    wm = cv2.GaussianBlur(wmap, (0, 0), sigmaX=max(1.0, smax / 2)) if wmap.size else wmap
    pos = np.clip(wm * 3.0, 0, 3)
    lo = np.floor(pos).astype(np.int32)
    hi = np.minimum(lo + 1, 3)
    f = (pos - lo)[..., None]
    stack = np.stack(levels, 0)
    yy, xx = np.indices(lo.shape)
    out = stack[lo, yy, xx] * (1 - f) + stack[hi, yy, xx] * f
    return np.clip(out, 0, 255).astype(np.uint8)


def depth_size(w, h, short=392):
    """the size the depth model sees: the short side ~short, both sides a multiple of 14 (ViT patches)"""
    k = short / float(min(w, h))
    return max(14, int(round(w * k / 14.0)) * 14), max(14, int(round(h * k / 14.0)) * 14)


def skin_mask(img):
    """0..1: where the colour is skin-like (YCrCb - every skin tone sits in one Cr / Cb box)"""
    ycc = cv2.cvtColor(img, cv2.COLOR_BGR2YCrCb)
    cr, cb = ycc[..., 1].astype(np.float32), ycc[..., 2].astype(np.float32)
    m = ((cr > 133) & (cr < 180) & (cb > 77) & (cb < 135)).astype(np.float32)
    return cv2.GaussianBlur(m, (0, 0), sigmaX=2.0)


def face_mask(shape, boxes, feather=0.25):
    """0..1: a soft oval over each face box ([x, y, w, h] in pixels), a little taller than the box (the forehead)"""
    h, w = shape[:2]
    m = np.zeros((h, w), np.float32)
    for b in boxes or []:
        x, y, bw, bh = [float(v) for v in b[:4]]
        if bw <= 1 or bh <= 1:
            continue
        cx, cy = x + bw / 2, y + bh * 0.45
        ax, ay = bw * 0.62, bh * 0.72
        cv2.ellipse(m, (int(cx), int(cy)), (int(ax), int(ay)), 0, 0, 360, 1.0, -1)
    if feather > 0 and boxes:
        s = max(1.0, feather * max(min(float(b[2]) for b in boxes), 4))
        m = cv2.GaussianBlur(m, (0, 0), sigmaX=s)
    return np.clip(m, 0, 1)


def iou(a, b):
    ax2, ay2, bx2, by2 = a[0] + a[2], a[1] + a[3], b[0] + b[2], b[1] + b[3]
    iw, ih = max(0, min(ax2, bx2) - max(a[0], b[0])), max(0, min(ay2, by2) - max(a[1], b[1]))
    inter = iw * ih
    u = a[2] * a[3] + b[2] * b[3] - inter
    return inter / u if u > 0 else 0.0


def ease_boxes(prev, new, alpha=0.5, keep=6):
    """faces followed over time: each new box eased toward the one it overlaps last frame (no jitter); a face missed for a
    few frames is held (keep frames) so the retouch never blinks. prev / result = [{b: [x, y, w, h], miss: n}]"""
    out, used = [], set()
    for nb in new or []:
        best, bi = 0.0, -1
        for i, p in enumerate(prev or []):
            if i in used:
                continue
            v = iou(p["b"], nb)
            if v > best:
                best, bi = v, i
        if bi >= 0 and best > 0.2:
            used.add(bi)
            pb = prev[bi]["b"]
            out.append({"b": [pb[k] + (float(nb[k]) - pb[k]) * alpha for k in range(4)], "miss": 0})
        else:
            out.append({"b": [float(v) for v in nb[:4]], "miss": 0})
    for i, p in enumerate(prev or []):
        if i not in used and p["miss"] + 1 <= keep:
            out.append({"b": p["b"], "miss": p["miss"] + 1})
    return out


def retouch(img, mask, smooth=50, bright=0, warm=0):
    """the skin under mask (0..1): smoothed (bilateral - edges kept), lifted, warmed"""
    s, br, wa = clamp(smooth, 0, 100) / 100.0, clamp(bright, 0, 100) / 100.0, clamp(warm, -50, 50) / 50.0
    if mask is None or not mask.any() or (s <= 0 and br <= 0 and abs(wa) <= 0):
        return img
    h, w = img.shape[:2]
    out = img.astype(np.float32)
    if s > 0:
        d = int(clamp(round(min(w, h) / 90), 5, 15))
        sm = cv2.bilateralFilter(img, d, 20 + 60 * s, d * 1.5).astype(np.float32)
        out = out + (sm - out) * (mask[..., None] * (0.35 + 0.65 * s))
    if br > 0:
        lift = 255.0 * (1 - (1 - out / 255.0) ** (1 + 0.6 * br))       # a soft lift - the shadows most, white stays white
        out = out + (lift - out) * mask[..., None]
    if abs(wa) > 0:
        shift = np.array([-10 * wa, 0, 12 * wa], np.float32)           # BGR: warmer = more red, less blue
        out = out + shift * mask[..., None]
    return np.clip(out, 0, 255).astype(np.uint8)


# ------------------------------------------------------------------ the models
class Depth:
    def __init__(self, path):
        import onnxruntime as ort
        self.s = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
        self.inp = self.s.get_inputs()[0].name
        self.lo = None
        self.hi = None

    def __call__(self, img):
        h, w = img.shape[:2]
        dw, dh = depth_size(w, h)
        x = cv2.cvtColor(cv2.resize(img, (dw, dh), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        x = ((x - MEAN) / STD).transpose(2, 0, 1)[None]
        d = np.asarray(self.s.run(None, {self.inp: x})[0], np.float32).reshape(-1, dh, dw)[0]
        lo, hi = float(np.percentile(d, 2)), float(np.percentile(d, 98))
        # the range eased over time: one frame's outlier never makes the whole picture jump in or out of focus
        self.lo = lo if self.lo is None else self.lo * 0.8 + lo * 0.2
        self.hi = hi if self.hi is None else self.hi * 0.8 + hi * 0.2
        n = np.clip((d - self.lo) / max(1e-6, self.hi - self.lo), 0, 1)
        return cv2.resize(n, (w, h), interpolation=cv2.INTER_LINEAR)


class Faces:
    def __init__(self, path):
        test = os.environ.get("LOOK_TEST_FACES")
        self.test = json.loads(test) if test else None
        self.d = None if self.test is not None else cv2.FaceDetectorYN.create(path, "", (320, 320), 0.8, 0.3, 50)
        self.track = []

    def __call__(self, img):
        if self.test is not None:
            found = self.test
        else:
            h, w = img.shape[:2]
            self.d.setInputSize((w, h))
            _, f = self.d.detect(img)
            found = [] if f is None else [list(map(float, r[:4])) for r in f]
        self.track = ease_boxes(self.track, found)
        return [t["b"] for t in self.track]


# ------------------------------------------------------------------ the run
def probe(src):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate,nb_frames",
                        "-show_entries", "format=duration", "-of", "json", src], capture_output=True, text=True)
    j = json.loads(r.stdout or "{}")
    st = (j.get("streams") or [{}])[0]
    num, den = (st.get("r_frame_rate") or "25/1").split("/")
    fps = float(num) / max(1.0, float(den or 1))
    dur = float((j.get("format") or {}).get("duration") or 0)
    return int(st["width"]), int(st["height"]), fps if 1 <= fps <= 240 else 25.0, dur


def run(src, out, opts):
    fo, ro, mo = opts.get("focus") or None, opts.get("retouch") or None, opts.get("models") or {}
    if not fo and not ro:
        raise SystemExit("nothing to do - neither focus nor retouch")
    w, h, fps, dur = probe(src)
    total = max(1, int(round(dur * fps)))
    depth = Depth(mo["depth"]) if fo else None
    faces = Faces(mo.get("face", "")) if ro else None
    every = int(clamp(int((fo or {}).get("every") or 3), 1, 12))
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", src, "-an", "-vf", f"fps={fps:.6f}", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"],
                           stdout=subprocess.PIPE)
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-r", f"{fps:.6f}", "-i", "-",
                            "-i", src, "-map", "0:v", "-map", "1:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p",
                            "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    size = w * h * 3
    i, dmap = 0, None
    while True:
        buf = dec.stdout.read(size)
        if len(buf) < size:
            break
        img = np.frombuffer(buf, np.uint8).reshape(h, w, 3).copy()
        t = i / fps
        if ro:
            boxes = faces(img)
            if boxes:
                m = face_mask(img.shape, boxes) * skin_mask(img)
                img = retouch(img, m, ro.get("smooth", 50), ro.get("bright", 0), ro.get("warm", 0))
        if fo:
            if dmap is None or i % every == 0:
                dmap = depth(img)
            x, y = rack_point(fo.get("keys"), t, fo.get("x", 0.5), fo.get("y", 0.5))
            img = dof(img, blur_weight(dmap, focus_depth(dmap, x, y), fo.get("zone", 20)), fo.get("amount", 60))
        enc.stdin.write(img.tobytes())
        i += 1
        if i % 10 == 0 or i == total:
            print(f"PROG {i} {total}", flush=True)
    enc.stdin.close()
    dec.wait()
    if enc.wait() != 0 or i == 0:
        raise SystemExit("ffmpeg could not write " + out + ("" if i else " (no frames were read)"))
    print(f"PROG {i} {i}", flush=True)
    print("DONE " + json.dumps({"frames": i, "w": w, "h": h, "fps": round(fps, 3)}), flush=True)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print("usage: look_fx.py <src> <out.mp4> <opts.json>", file=sys.stderr)
        sys.exit(2)
    with open(sys.argv[3], "r", encoding="utf-8") as fh:
        run(sys.argv[1], sys.argv[2], json.load(fh))
