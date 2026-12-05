#!/usr/bin/env python3
"""bitGen Studio — 🌊 FLUID FX (3.190.0): smoke, steam, fire, water, dust from painted keyframes - AInVFX's
ainvfx-fluid IC-LoRA on LTX 2.5 through ComfyUI. Started by lib/sceneTools.fluid; the clip goes onto a new timeline
layer (Screen) by ext/timelinedock/tlfluid.js.

Tim (verbatim): "please add these ... * The fluid-effects LoRA add-on."

    python scripts/fluid_make.py job.json
job = {output (the new clip, .mp4), width, height (the model card's sizes - multiples of 64), frames (8k+1, 121
       tested), keys [{file (a picture: flat colours on black), frame (0, 1 + 8k or the last)}], prompt, seed (-1 random),
       config}
  the control video built here (black frames, each keyframe resized NEAREST - flat colours stay flat - at its frame,
  lossless), uploaded; scripts/plate_graph.build_fluid; checked against THIS ComfyUI; rendered; -> output.
stdout: JSON lines {"p", "stage"}; the end {"ok", "file", "frames", "seed", "size"}
"""
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plate_fill as PF  # noqa: E402
import plate_graph as PG  # noqa: E402
import scene_io as sio  # noqa: E402

cv2 = PF.cv2
FLUID_RULE = (PG.FLUID_RE, "the ainvfx-fluid LoRA is not in ComfyUI's loras folder - Settings -> Add-ons -> 🌊 Fluid FX LoRA "
              "downloads it (huggingface.co/AInVFX/ainvfx-fluid)")
FLUID_HINT = {"LTXICLoRALoaderModelOnly": "ComfyUI-LTXVideo (update it)", "VAEDecodeTiled": "a newer ComfyUI (update it)"}


def read_key(path, w, h):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED) if cv2 is not None else None
    if im is None:
        raise SystemExit("cannot read the keyframe " + os.path.basename(path))
    if im.ndim == 2:
        im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    if im.shape[2] == 4:                         # see-through = black (no fluid)
        a = im[..., 3:4].astype(np.float32) / 255.0
        im = (im[..., :3].astype(np.float32) * a).astype(np.uint8)
    im = cv2.resize(im, (w, h), interpolation=cv2.INTER_NEAREST)
    return cv2.cvtColor(im, cv2.COLOR_BGR2RGB)


def control_video(path, keys, w, h, n):
    """black frames, each key at its frame, lossless (x264 qp 0, 4:4:4 - the colours exact)"""
    at = {}
    for k in keys:
        f = int(k["frame"])
        if not (f == 0 or f == n - 1 or (f - 1) % 8 == 0) or not 0 <= f < n:
            raise SystemExit(f"keyframe at frame {f}: ainvfx-fluid reads frame 0, 1, 9, 17 ... or the last ({n - 1})")
        at[f] = read_key(k["file"], w, h)
    if not at:
        raise SystemExit("paint at least one keyframe (flat colours on black)")
    black = np.zeros((h, w, 3), np.uint8)
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(PG.FPS),
                          "-i", "-", "-c:v", "libx264", "-qp", "0", "-preset", "veryfast", "-pix_fmt", "yuv444p", path],
                         stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    for i in range(n):
        p.stdin.write(np.ascontiguousarray(at.get(i, black)).tobytes())
    p.stdin.close()
    err = p.stderr.read().decode("utf8", "replace")
    if p.wait() != 0:
        raise SystemExit("ffmpeg could not write the control video: " + err.strip()[-200:])
    return sorted(at)


def main():
    job = json.load(open(sys.argv[1], "r", encoding="utf-8"))
    if cv2 is None:
        raise SystemExit("Fluid FX needs OpenCV (pip install opencv-python-headless)")
    try:
        import comfy_client as cc
        import comfy_progress as CP
    except Exception as e:  # noqa: BLE001
        raise SystemExit(f"the ComfyUI modules could not be imported: {e}")
    W, H, N = int(job.get("width") or 960), int(job.get("height") or 512), int(job.get("frames") or 121)
    out = job["output"]
    seed = int(job.get("seed") if job.get("seed") is not None else -1)
    if seed < 0:
        seed = random.randrange(0, 2 ** 31)
    cfg = job.get("config") or {}
    base = cc.base_url(cfg)
    try:
        cc.preflight(base)
    except cc.ComfyError as e:
        raise SystemExit(str(e))
    tmp = tempfile.mkdtemp(prefix="bg-fluid-")
    try:
        ctl = os.path.join(tmp, "fluid_control.mp4")
        frames = control_video(ctl, job.get("keys") or [], W, H, N)
        sio.say(p=0.03, stage="keyframes at " + ", ".join(str(f) for f in frames))
        try:
            name = cc.upload_image(base, ctl)
        except Exception as e:  # noqa: BLE001
            raise SystemExit(f"could not upload to ComfyUI: {e}")
        try:
            graph = PG.build_fluid({"control": name, "width": W, "height": H, "frames": N, "prompt": job.get("prompt"), "seed": seed})
        except ValueError as e:
            raise SystemExit(str(e))
        PF.check_graph(cc, base, graph, {}, rules=(FLUID_RULE,), hints=FLUID_HINT)
        for _nid, _key, _old, new in cc.canonicalise_combos(base, graph):
            PF.log(f"[fluid] matched ComfyUI's spelling -> {new}")

        def say(line):
            PF.log(line)
            if "[comfy] step " in line:
                try:
                    v, m = line.split("[comfy] step ", 1)[1].split()[0].split("/")
                    sio.say(p=round(0.05 + 0.85 * min(1.0, int(v) / max(1, int(m))), 3), stage="sampling")
                except (ValueError, IndexError):
                    pass
        sio.say(p=0.05, stage="sampling")
        try:
            cc.clear_before_gen(base, cfg, PF.log, graph)
            _pid, outputs = CP.run(cc, base, graph, say, "making the fluid")
        except cc.ComfyError as e:
            raise SystemExit(str(e))
        it = PF.first_video(outputs)
        if not it:
            raise SystemExit("ComfyUI finished but saved no video")
        raw = os.path.join(tmp, "fluid_raw" + (os.path.splitext(str(it.get("filename")))[1].lower() or ".mp4"))
        cc.download(base, it, raw)
        if not os.path.exists(raw) or os.path.getsize(raw) == 0:
            raise SystemExit(f"downloaded an empty file for {it.get('filename')}")
        sio.say(p=0.93, stage="saving")
        PF.run_ff(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-map", "0:v:0", "-an", "-frames:v", str(N), "-r", str(PG.FPS),
                   "-c:v", "libx264", "-crf", "14", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                   out + ".part.mp4"], "saving the fluid")
        os.replace(out + ".part.mp4", out)
        P = sio.probe(out)
        sio.say(ok=True, file=os.path.basename(out), frames=N, dur=round(P["dur"] or N / float(PG.FPS), 3), seed=seed,
                size=f"{W}x{H}", keys=frames)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    try:
        main()
    except SystemExit as e:
        if e.code not in (None, 0):
            sys.stderr.write(str(e.code) + "\n")
            sys.exit(2)
