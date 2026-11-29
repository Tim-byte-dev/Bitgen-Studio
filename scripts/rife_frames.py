"""bitGen Studio — AI IN-BETWEEN FRAMES for slow motion (3.30.0, EDITOR-GAP Round 1 item 7): a clip's Speed ▸ Frames ▸ AI.

Before clipfx_render builds a slowed clip, RIFE (rife-ncnn-vulkan, MIT - lib/binTools.js installs it) draws k-1 new
frames between every two the clip plays, so the source becomes k times as dense; the clip's ordinary speed / ramp /
remap graph then picks frames from that dense source (Frames = repeat) and every slowed frame is a real in-between.

  k = the slowest speed in the clip rounded up to a whole factor (50 % -> 2, 25 % -> 4, 12.5 % or slower -> 8, the most)
  1. the played stretch of the source -> PNG frames (tone-mapped first when it is HDR)
  2. rife-ncnn-vulkan -i <in> -o <out> -n <N*k> -m <rife-v4.6>   (its GPU through Vulkan; failing that once more on the CPU, -g -1)
  3. the frames -> FFV1 .mkv at fps*k with the stretch's own sound -> <project>/cache/rife/rife_<key>.mkv
     (the key: the file, its size and time, the stretch, k) - the same clip compiles again without a second run
Falls back to optical flow (minterpolate) - and says so - when RIFE is not installed, the clip is see-through (RIFE has
no alpha), or a step fails.
  factor(fx) -> k (1 = not slowed)            key(src, cin, src_len, k, tm) -> str      (pure)
  prepass(fx, info, src, cin, src_len, workdir, idx, say, run) -> {path, info, note} | {fallback: why} | None
"""
import hashlib
import math
import os
import shutil
from pathlib import Path

import hdr as _hdr

MAX_K = 8
MODEL = "rife-v4.6"


def factor(fx):
    """how many times denser the source must be (1 = nothing is slowed)"""
    segs = (fx or {}).get("segments") or []
    sp = [abs(float(s.get("s", 1))) for s in segs if abs(float(s.get("s", 1))) > 1e-6]
    if not sp or min(sp) >= 0.999:
        return 1
    return max(2, min(MAX_K, int(math.ceil(1.0 / min(sp) - 1e-6))))


def key(src, cin, src_len, k, tm=""):
    try:
        st = os.stat(src)
        sig = f"{st.st_size}:{int(st.st_mtime)}"
    except OSError:
        sig = "?"
    raw = f"{Path(src).resolve()}|{sig}|{float(cin):.4f}|{float(src_len):.4f}|{int(k)}|{MODEL}|{tm}"
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]


def _count(d):
    return len([f for f in os.listdir(d) if f.lower().endswith(".png")]) if os.path.isdir(d) else 0


def prepass(fx, info, src, cin, src_len, workdir, idx, say, run):
    """None = not needed (no AI frames picked, or nothing slowed); {fallback: why} = optical flow instead;
    {path, info, note} = the dense source to render from (in point 0)"""
    if (fx or {}).get("blend") != "ai" or not info.get("video"):
        return None
    k = factor(fx)
    if k <= 1:
        return None
    if fx.get("rife_missing") or not fx.get("rife"):
        return {"fallback": "RIFE is not installed - optical flow instead (Settings ▸ Add-ons ▸ RIFE)"}
    if info.get("alpha"):
        return {"fallback": "RIFE cannot keep see-through pixels - optical flow instead"}
    R = fx["rife"]
    exe, model = R.get("exe"), R.get("model")
    if not exe or not Path(exe).exists() or not model or not Path(model).is_dir():
        return {"fallback": "RIFE's program or model is missing - optical flow instead (reinstall it in Settings ▸ Add-ons)"}
    fps = float(info.get("fps") or 30.0)
    tm = _hdr.to_sdr({"hdr": info.get("hdr"), "primaries": info.get("primaries")})
    cache = Path(R.get("cache") or workdir)
    cache.mkdir(parents=True, exist_ok=True)
    out = cache / f"rife_{key(src, cin, src_len, k, ','.join(tm))}.mkv"
    note = f"AI frames (RIFE x{k})"
    if out.exists() and out.stat().st_size > 0:
        say(f"[worker] fx {Path(src).name}: {note} - from the cache")
        return {"path": out, "info": dict(info, fps=fps, hdr=None, alpha=False), "note": note + " (cached)"}
    d_in = Path(workdir) / f"rife_{idx:03d}_in"
    d_out = Path(workdir) / f"rife_{idx:03d}_out"
    for d in (d_in, d_out):
        shutil.rmtree(d, ignore_errors=True)
        d.mkdir(parents=True)
    try:
        vf = ",".join([f"fps={fps:.6f}"] + tm + ["format=rgb24"])
        r = run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{cin:.4f}", "-t", f"{src_len:.4f}", "-i", str(src),
                 "-map", "0:v:0", "-vf", vf, str(d_in / "%08d.png")], echo_cmd=False)
        n = _count(d_in)
        if r != 0 or n < 2:
            return {"fallback": "the frames could not be taken out for RIFE - optical flow instead"}
        say(f"[worker] fx {Path(src).name}: RIFE draws {n * k - n} in-between frames ({n} -> {n * k}) - this takes a while")
        cmd = [str(exe), "-i", str(d_in), "-o", str(d_out), "-n", str(n * k), "-m", str(model), "-f", "%08d.png"]
        r = run(cmd, echo_cmd=False)
        if r != 0 or _count(d_out) < n * k * 0.98:
            say(f"[worker] fx {Path(src).name}: RIFE on the graphics card failed - once more on the CPU (slow)")
            shutil.rmtree(d_out, ignore_errors=True)
            d_out.mkdir(parents=True)
            r = run(cmd + ["-g", "-1"], echo_cmd=False)
        m = _count(d_out)
        if r != 0 or m < n * k * 0.98:
            return {"fallback": "RIFE could not make the frames - optical flow instead"}
        shutil.rmtree(d_in, ignore_errors=True)
        tmp = Path(workdir) / f"rife_{idx:03d}.mkv"
        a = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", f"{fps * k:.6f}", "-i", str(d_out / "%08d.png")]
        if info.get("audio"):
            a += ["-ss", f"{cin:.4f}", "-t", f"{src_len:.4f}", "-i", str(src), "-map", "0:v", "-map", "1:a:0", "-c:a", "pcm_s16le"]
        else:
            a += ["-map", "0:v"]
        a += ["-c:v", "ffv1", "-level", "3", "-g", "1", "-pix_fmt", "yuv420p", "-t", f"{src_len:.4f}", str(tmp)]
        if run(a, echo_cmd=False) != 0 or not tmp.exists():
            return {"fallback": "RIFE's frames could not be put together - optical flow instead"}
        try:
            os.replace(tmp, out)
        except OSError:
            shutil.copyfile(tmp, out)
        return {"path": out, "info": dict(info, fps=fps, hdr=None, alpha=False), "note": note}
    finally:
        shutil.rmtree(d_in, ignore_errors=True)
        shutil.rmtree(d_out, ignore_errors=True)
