#!/usr/bin/env python3
"""bitGen Studio 3.188.0 - scripts/pano360_seam.py (the seam of a 360 video) + ltx_worker.py's 360 parts.
Tim: "yeh build it but make our own and try to fix the seam". Synthetic panoramas made from a texture that wraps exactly
at P columns: one that runs PAST 360 degrees (the maker's "ends match but are cut at slightly different points") and one
that stops short. Checked: the overrun found to the pixel, the repeat cross-faded so the last column runs into the first,
the short one feathered, a real mp4 through ffmpeg (2:1 kept, the sound kept, the join's error down), the spherical v1
box written by ltx_worker.pano_finish, and pano_lora_pick finding the LoRA in ComfyUI's list."""
import importlib.util
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
P = F = 0


def check(name, ok, got=None):
    global P, F
    if ok:
        P += 1
        print("PASS: " + name)
    else:
        F += 1
        print("FAIL: " + name + ("" if got is None else f"\n      got {got}"))


try:
    import numpy as np
except ImportError:
    print("SKIP: no numpy here")
    print("RESULT: 0 passed, 0 failed")
    sys.exit(0)
import pano360_seam as S

rng = np.random.default_rng(3)
PER, H = 400, 200
x = np.arange(PER)
y = np.arange(H)[:, None]
tex = np.zeros((H, PER, 3))
for c in range(3):
    for k in range(1, 9):
        tex[:, :, c] += np.sin(2 * np.pi * (k * x / PER) + rng.uniform(0, 6)) * np.cos(y / (10 + 5 * k) + rng.uniform(0, 6)) / k
tex = ((tex - tex.min()) / (tex.max() - tex.min()) * 255).astype(np.uint8)


def frame(width, shift=0):
    return tex[:, (np.arange(width) + shift) % PER, :]


over = [frame(440, 3 * t) for t in range(8)]
short = [frame(370, 3 * t) for t in range(8)]
ov = S.find_overrun([S.gray_small(f, 100) for f in over])
check("find_overrun: a picture 40 px past 360° -> d = 20 in the half-size search frames (= 40 px), a clear match", ov["ok"] and ov["d"] == 20 and ov["err"] < ov["base"] * 0.1, ov)
sh = S.find_overrun([S.gray_small(f, 100) for f in short])
check("…one that stops short of 360°: no repeat taken (d = 0)", not sh["ok"] and sh["d"] == 0, sh)
w = S.wrap(over[0], 40)
check("wrap: 40 columns off (400 wide = exactly 360°); the last column now runs into the first like the world does",
      w.shape == (200, 400, 3) and S.seam_error(w) < 0.01 and S.seam_error(over[0]) > 0.03, (w.shape, S.seam_error(w), S.seam_error(over[0])))
check("…away from the join nothing changes (the middle columns are the picture's own)", np.array_equal(w[:, 100:300], over[0][:, 100:300]))
f2 = S.feather(short[0], 8)
check("feather: the two edges meet half way (the line at the back gone), the middle untouched",
      S.seam_error(f2) < 0.01 < S.seam_error(short[0]) and np.array_equal(f2[:, 20:-20], short[0][:, 20:-20]), (S.seam_error(f2), S.seam_error(short[0])))
check("fix_frame: wrap then feather; d = 0 = feather only", S.fix_frame(short[0], 0, 8).shape == short[0].shape and S.fix_frame(over[0], 40, 8).shape == (200, 400, 3))

ff = shutil.which("ffmpeg") and shutil.which("ffprobe")
tmp = Path(tempfile.mkdtemp(prefix="ltx360_"))
if ff:
    def make(path, width, n=24):
        cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{width}x{H}", "-r", "24", "-i", "-",
               "-f", "lavfi", "-i", "sine=f=440:d=2", "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(path)]
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for t in range(n):
            p.stdin.write(frame(width, 2 * t).tobytes())
        p.stdin.close()
        p.wait()
    src = tmp / "over.mp4"
    make(src, 440)
    rep = S.fix_video(src, tmp / "over_fixed.mp4", say=lambda m: None)
    W2, H2, fps, has_a = S.probe(tmp / "over_fixed.mp4")
    check("fix_video (a real mp4 through ffmpeg): the overrun found (40 px), the join's error down 10x, every frame written",
          rep["overrun"] == 40 and rep["seam_after"] < rep["seam_before"] / 10 and rep["frames"] == 24, rep)
    check("…the size kept (440 x 200 - scaled back), the sound kept, 24 fps", (W2, H2, has_a, round(fps)) == (440, 200, True, 24), (W2, H2, has_a, fps))
    nf = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", str(tmp / "over_fixed.mp4")], capture_output=True, text=True).stdout.strip()
    check("…every frame kept (24 in, 24 out)", nf == "24", nf)
    # ltx_worker.pano_finish: the seam + the spherical box
    spec = importlib.util.spec_from_file_location("ltx_worker", ROOT / "misc" / "ltx_worker.py")
    LW = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(LW)
    except SystemExit:
        LW = None
    if LW:
        lines = []
        LW.say = lambda m: lines.append(m)
        out = tmp / "job_ltx.mp4"
        shutil.copy(src, out)
        LW.pano_finish(out, {"pano360": {"seam": True, "mode": "mono360"}})
        import vr_swap as VR
        data = out.read_bytes()
        check("ltx_worker.pano_finish: the seam closed (said with its numbers) and the spherical v1 box written (mono 360)",
              VR.SPHERICAL_UUID in data and any("seam closed" in l for l in lines) and any("360 metadata" in l for l in lines), lines)
        lines.clear()
        out2 = tmp / "plain.mp4"
        shutil.copy(src, out2)
        LW.pano_finish(out2, {})
        check("…not a 360 job: nothing touched", out2.read_bytes() == src.read_bytes() and not lines)
        names = ["LTX-2\\ltx-2.3-22b-distilled-lora-384.safetensors", "LTX-2\\LTX2.3_360vr.safetensors", "qwen_image_2_1_360_panorama_outpaint_lora_v0_1.safetensors"]
        check("pano_lora_pick: its own name in any folder (ComfyUI's spelling kept); else one named like it with ltx; none = None",
              LW.pano_lora_pick(names, "LTX2.3_360vr.safetensors", "360.?vr") == "LTX-2\\LTX2.3_360vr.safetensors"
              and LW.pano_lora_pick(["my/ltx23-360vr-v2.safetensors"], "LTX2.3_360vr.safetensors", "360.?vr|panoram") == "my/ltx23-360vr-v2.safetensors"
              and LW.pano_lora_pick(names[2:], "LTX2.3_360vr.safetensors", "360.?vr|panoram") is None)
    else:
        check("ltx_worker.py imports", False)
else:
    print("(no ffmpeg - the video legs skipped)")
shutil.rmtree(tmp, ignore_errors=True)
print(f"RESULT: {P} passed, {F} failed")
sys.exit(1 if F else 0)
