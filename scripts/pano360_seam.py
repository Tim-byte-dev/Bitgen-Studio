#!/usr/bin/env python3
"""bitGen Studio — scripts/pano360_seam.py (3.188.0): CLOSE THE SEAM OF A 360° VIDEO.

Tim: "yeh build it but make our own and try to fix the seam" - LTX 2.3 + the 360 LoRA (lib/ltx360.js) paints a 2:1
equirectangular video whose left and right edges should meet behind you. Its maker says they do not quite: "the ends
match but are cut at slightly different points" (the picture runs a little PAST 360° - the same strip of the world is at
both ends) and there is "a visible vertical line when turning around". This finds and closes that join, frame by frame:

  1. OVERRUN  a few frames, grey and small: for every candidate d (up to MAX_FRAC of the width) the strip that ENDS d
              columns before the right edge is compared with the strip at the left edge. Where the world repeats, they
              match: d = how far past 360° it ran. Taken when its error is clearly below the error of unrelated strips
              (BASE_RATIO) and small in itself (ABS_MAX) - else there is no repeat to cut.
  2. WRAP     with an overrun: the repeated columns at the right end are cross-faded onto the left start (the right
              copy fades out, the left copy fades in) and cut off - the classic panorama overlap blend - so the last
              column now runs straight into the first; the frame is W - d wide (scaled back to 2:1 at the end).
  3. FEATHER  with no overrun (or what is left after the wrap): the two edges are blended toward each other over a
              narrow band (BAND_FRAC) so the line at the back softens into a smooth change.
  4. The frames are written back at 2:1 (the original size), the sound copied, and the spherical v1 box put in
     (vr_swap.inject, mono 360) so players and headsets open it as a 360 video.

Pure numpy for 1-3 (find_overrun, wrap, feather, fix_frame - scripts/test-ltx360.py); fix_video streams the frames
through ffmpeg (rawvideo rgb24 in and out). No numpy -> the video is left as it is and the caller says so.
"""
import json
import subprocess

MAX_FRAC = 0.15        # the overrun searched: up to this share of the width
STRIP_FRAC = 0.025     # the compared strip's width (share of the width), at least 2 columns
BASE_RATIO = 0.55      # the repeat must be this much better than unrelated strips
ABS_MAX = 0.06         # … and its mean difference (0..1 grey) at most this
BAND_FRAC = 0.02       # the feather band at each edge
SAMPLE_H = 96          # the small grey frames' height for the search
SAMPLES = 12           # how many frames the search reads


def _np():
    import numpy as np
    return np


def gray_small(frame, h=SAMPLE_H):
    """an RGB uint8 frame (H, W, 3) -> grey float 0..1 at height h (width keeps the ratio), by block averaging"""
    np = _np()
    f = frame.astype(np.float32).mean(axis=2) / 255.0
    H, W = f.shape
    k = max(1, H // h)
    hh, ww = (H // k) * k, (W // k) * k
    return f[:hh, :ww].reshape(hh // k, k, ww // k, k).mean(axis=(1, 3))


def find_overrun(grays, max_frac=MAX_FRAC, strip_frac=STRIP_FRAC):
    """grey frames (same size) -> {d, err, base, ok}: d = columns the picture ran past 360° (in these frames' width)"""
    np = _np()
    G = np.stack([g for g in grays], 0)                 # (N, h, w)
    w = G.shape[2]
    s = max(2, int(round(w * strip_frac)))
    left = G[:, :, :s]
    errs = {}
    for d in range(s, max(s + 1, int(w * max_frac)) + 1):
        a = w - d
        errs[d] = float(np.abs(G[:, :, a:a + s] - left).mean())
    # unrelated strips: the left strip against strips across the middle of the picture
    mids = [float(np.abs(G[:, :, x:x + s] - left).mean()) for x in range(int(w * 0.3), int(w * 0.7), max(1, s))]
    base = float(np.median(mids)) if mids else 1.0
    d = min(errs, key=errs.get)
    e = errs[d]
    ok = e <= ABS_MAX and e <= base * BASE_RATIO
    return {"d": d if ok else 0, "err": e, "base": base, "ok": bool(ok), "strip": s}


def wrap(frame, d):
    """cut the d repeated columns off the right end, cross-fading them onto the left start -> (H, W - d, 3)"""
    np = _np()
    if d <= 0:
        return frame
    f = frame.astype(np.float32)
    W = f.shape[1]
    right = f[:, W - d:, :]                              # the world again, past 360°
    left = f[:, :d, :]
    t = (np.arange(d, dtype=np.float32) + 0.5) / d       # 0 at the join behind you -> 1 further in
    mix = right * (1 - t)[None, :, None] + left * t[None, :, None]
    out = np.concatenate([mix, f[:, d:W - d, :]], axis=1)
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)


def feather(frame, band):
    """blend the two edges toward each other over `band` columns (at the join they meet half way)"""
    np = _np()
    if band <= 0:
        return frame
    f = frame.astype(np.float32)
    W = f.shape[1]
    b = min(band, W // 4)
    L = f[:, :b, :].copy()
    R = f[:, W - b:, :][:, ::-1, :].copy()               # R[:, k] = the k-th column from the right edge
    a = 0.5 * (1 - (np.arange(b, dtype=np.float32) + 0.5) / b)   # 0.5 at the edge -> 0 inside
    f[:, :b, :] = L * (1 - a)[None, :, None] + R * a[None, :, None]
    f[:, W - b:, :] = (R * (1 - a)[None, :, None] + L * a[None, :, None])[:, ::-1, :]
    return np.clip(f + 0.5, 0, 255).astype(np.uint8)


def fix_frame(frame, d, band):
    return feather(wrap(frame, d), band)


def seam_error(frame):
    """the mean grey difference between the last and the first column (0..1) - how much the join shows"""
    np = _np()
    f = frame.astype(np.float32).mean(axis=2) / 255.0
    return float(np.abs(f[:, -1] - f[:, 0]).mean())


# ---------------- the video (ffmpeg)
def probe(path, ffprobe="ffprobe"):
    r = subprocess.run([ffprobe, "-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate,nb_frames",
                        "-of", "json", str(path)], capture_output=True, text=True)
    st = (json.loads(r.stdout or "{}").get("streams") or [])
    v = next((x for x in st if x.get("codec_type") == "video"), {})
    num, _, den = str(v.get("r_frame_rate") or "24/1").partition("/")
    fps = float(num) / float(den or 1) if float(den or 1) else 24.0
    return int(v.get("width") or 0), int(v.get("height") or 0), fps, any(x.get("codec_type") == "audio" for x in st)


def _frames(path, w, h, ffmpeg="ffmpeg", every=1):
    np = _np()
    vf = [] if every <= 1 else ["-vf", f"select=not(mod(n\\,{every}))", "-vsync", "0"]
    p = subprocess.Popen([ffmpeg, "-v", "error", "-i", str(path)] + vf + ["-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         stdout=subprocess.PIPE)
    n = w * h * 3
    try:
        while True:
            b = p.stdout.read(n)
            if len(b) < n:
                break
            yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
    finally:
        p.stdout.close()
        p.wait()


def fix_video(src, dst, ffmpeg="ffmpeg", ffprobe="ffprobe", say=print, frames_hint=0):
    """src mp4 -> dst mp4 with the seam closed, 2:1, its sound kept. -> report dict (also when nothing was cut)"""
    W, H, fps, has_a = probe(src, ffprobe)
    if not (W and H):
        raise RuntimeError(f"could not read the size of {src}")
    every = max(1, int(frames_hint or 0) // SAMPLES) if frames_hint else 8
    grays = [gray_small(f) for f in _frames(src, W, H, ffmpeg, every)][:SAMPLES * 2]
    if not grays:
        raise RuntimeError(f"could not read the frames of {src}")
    ov = find_overrun(grays)
    scale = W / grays[0].shape[1]
    d = int(round(ov["d"] * scale))
    band = max(2, int(round(W * BAND_FRAC)))
    w2 = W - d
    say(f"[360] seam: " + (f"the picture runs {d} px ({100 * d / W:.1f} %) past 360° - the repeat cross-faded onto the start"
                           if d else "no repeated strip at the ends - the join is feathered") + f", feather {band} px"
        + f" (match {ov['err']:.3f} vs {ov['base']:.3f} for unrelated strips)")
    cmd = [ffmpeg, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w2}x{H}", "-r", f"{fps:g}", "-i", "-"]
    if has_a:
        cmd += ["-i", str(src), "-map", "0:v", "-map", "1:a", "-c:a", "copy"]
    cmd += ["-vf", f"scale={W}:{H}:flags=lanczos", "-c:v", "libx264", "-crf", "17", "-preset", "veryfast", "-pix_fmt", "yuv420p",
            str(dst)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    before = after = 0.0
    n = 0
    try:
        for f in _frames(src, W, H, ffmpeg):
            g = fix_frame(f, d, band)
            if n % 12 == 0:
                before += seam_error(f)
                after += seam_error(g)
            p.stdin.write(g.tobytes())
            n += 1
    finally:
        p.stdin.close()
        p.wait()
    if p.returncode != 0:
        raise RuntimeError("ffmpeg could not write the fixed video")
    k = max(1, (n + 11) // 12)
    return {"frames": n, "width": W, "height": H, "overrun": d, "band": band, "seam_before": before / k, "seam_after": after / k,
            "match": ov["err"], "base": ov["base"]}


if __name__ == "__main__":
    import sys
    print(json.dumps(fix_video(sys.argv[1], sys.argv[2])))
