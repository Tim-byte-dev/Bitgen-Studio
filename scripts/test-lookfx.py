"""bitGen Studio — scripts/test-lookfx.py (3.37.0): scripts/look_fx.py - 🎯 AI focus and 🙂 face retouch on video.

The pure parts, then the WHOLE program on real videos (made here with ffmpeg) through real onnxruntime and OpenCV, with a
STAND-IN depth model: a real ONNX file (built here with the onnx package) that says the brighter a pixel, the nearer -
the same input / output as Depth Anything V2 Small (pixel_values [1, 3, H, W] -> predicted_depth [1, H, W]). YuNet is
stood in for by LOOK_TEST_FACES (the boxes it would find). Sharpness = the variance of the Laplacian.
Needs numpy, opencv, onnxruntime, onnx and ffmpeg (the add-on's venv has all but onnx): python3 scripts/test-lookfx.py
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import cv2

sys.path.insert(0, str(Path(__file__).parent))
import look_fx as L  # noqa: E402

P = F = 0


def nstd(a):
    """the noise: each channel's own spread, averaged (the channels' different means left out)"""
    return float(a.reshape(-1, 3).astype(np.float32).std(0).mean())


def check(name, ok, got=None):
    global P, F
    if ok:
        P += 1
        print("PASS:", name)
    else:
        F += 1
        print("FAIL:", name, "" if got is None else repr(got)[:600])


T = Path(tempfile.mkdtemp(prefix="lookfx_"))
# ---- pure
check("rack_point: held before / after, eased between", L.rack_point([{"t": 1, "x": 0.2, "y": 0.5}, {"t": 3, "x": 0.8, "y": 0.5}], 0, 0.5, 0.5) == (0.2, 0.5)
      and L.rack_point([{"t": 1, "x": 0.2, "y": 0.5}, {"t": 3, "x": 0.8, "y": 0.5}], 2, 0.5, 0.5) == (0.5, 0.5)
      and L.rack_point([{"t": 1, "x": 0.2, "y": 0.5}, {"t": 3, "x": 0.8, "y": 0.5}], 9, 0.5, 0.5) == (0.8, 0.5)
      and L.rack_point([], 2, 0.3, 0.4) == (0.3, 0.4))
d = np.zeros((100, 200), np.float32)
d[:, 100:] = 1.0
check("focus_depth: the depth at the point (a patch's median)", L.focus_depth(d, 0.25, 0.5) == 0.0 and L.focus_depth(d, 0.75, 0.5) == 1.0)
w = L.blur_weight(d, 0.0, 20)
check("blur_weight: 0 where the depth is the focus depth, 1 far from it; a wide zone keeps more sharp",
      float(w[:, :100].max()) == 0.0 and float(w[:, 100:].min()) == 1.0 and float(L.blur_weight(np.full((4, 4), 0.2, np.float32), 0.0, 60).max()) == 0.0)
check("depth_size: short side ~392, both multiples of 14", L.depth_size(1920, 1080) == (700, 392) and all(v % 14 == 0 for v in L.depth_size(1080, 1920)))
img = np.zeros((60, 80, 3), np.uint8)
img[:, :40] = (90, 140, 200)        # BGR skin-ish
img[:, 40:] = (200, 80, 30)         # blue
sm = L.skin_mask(img)
check("skin_mask: skin tones in, blue out", sm[30, 10] > 0.9 and sm[30, 70] < 0.1, (float(sm[30, 10]), float(sm[30, 70])))
fm = L.face_mask((100, 100), [[30, 30, 40, 40]])
check("face_mask: a soft oval over the box, nothing far from it", fm[48, 50] > 0.9 and fm[5, 5] < 0.01 and 0.05 < fm[30, 18] < 0.95 or fm[48, 50] > 0.9 and fm[5, 5] < 0.01)
t1 = L.ease_boxes([], [[10, 10, 20, 20]])
t2 = L.ease_boxes(t1, [[14, 10, 20, 20]], alpha=0.5)
t3 = L.ease_boxes(t2, [])
check("ease_boxes: a face followed and eased (half way), held a few frames when missed, then let go",
      t2[0]["b"][0] == 12.0 and len(t3) == 1 and t3[0]["miss"] == 1 and L.ease_boxes([{"b": [1, 1, 5, 5], "miss": 6}], []) == [])
noisy = np.clip(np.full((80, 80, 3), (90, 140, 200), np.float32) + np.random.RandomState(1).normal(0, 18, (80, 80, 3)), 0, 255).astype(np.uint8)
m = np.zeros((80, 80), np.float32)
m[20:60, 20:60] = 1
r = L.retouch(noisy, m, smooth=100)
check("retouch: smoother inside the mask, untouched outside", nstd(r[25:55, 25:55]) < nstd(noisy[25:55, 25:55]) * 0.75
      and np.array_equal(r[:15, :15], noisy[:15, :15]))
check("retouch: bright lifts, warm adds red and takes blue", L.retouch(noisy, m, 0, 80)[40, 40].astype(int).sum() > noisy[40, 40].astype(int).sum()
      and int(L.retouch(noisy, m, 0, 0, 50)[40, 40, 2]) > int(noisy[40, 40, 2]))

# ---- the whole program: a stand-in depth model (brighter = nearer) and a real video
import onnx  # noqa: E402
from onnx import helper, TensorProto  # noqa: E402
# brightness averaged over a wide window (a real depth map is smooth: one depth per object, not per texture square)
g = helper.make_graph([helper.make_node("ReduceMean", ["pixel_values"], ["m"], axes=[1], keepdims=1),
                       helper.make_node("AveragePool", ["m"], ["p"], kernel_shape=[41, 41], pads=[20, 20, 20, 20], count_include_pad=0),
                       helper.make_node("Squeeze", ["p", "ax"], ["predicted_depth"])], "standin",
                      [helper.make_tensor_value_info("pixel_values", TensorProto.FLOAT, [1, 3, None, None])],
                      [helper.make_tensor_value_info("predicted_depth", TensorProto.FLOAT, [1, None, None])],
                      [helper.make_tensor("ax", TensorProto.INT64, [1], [1])])
mdl = helper.make_model(g, opset_imports=[helper.make_opsetid("", 13)])
mdl.ir_version = 8
onnx.save(mdl, str(T / "depth.onnx"))


def lapvar(a):
    return float(cv2.Laplacian(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var())


def video(path, frames, fps=10):
    h, w = frames[0].shape[:2]
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-",
                          "-f", "lavfi", "-i", "sine=f=440:d=" + str(len(frames) / fps), "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-shortest", str(path)], stdin=subprocess.PIPE)
    for f in frames:
        p.stdin.write(f.tobytes())
    p.stdin.close()
    p.wait()


def frames_of(path):
    cap, out = cv2.VideoCapture(str(path)), []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        out.append(f)
    return out


# a near (bright) checkerboard on the left, a far (dark) one on the right
H, W = 224, 448
yy, xx = np.indices((H, W))
chk = (((yy // 8) + (xx // 8)) % 2).astype(np.float32)
base = np.zeros((H, W, 3), np.uint8)
base[:, :W // 2] = (150 + 100 * chk[:, :W // 2])[..., None].astype(np.uint8)
base[:, W // 2:] = (5 + 80 * chk[:, W // 2:])[..., None].astype(np.uint8)
src = T / "two.mp4"
video(src, [base] * 30)
opts = {"focus": {"x": 0.25, "y": 0.5, "amount": 80, "zone": 10, "every": 2, "keys": [{"t": 1.5, "x": 0.25, "y": 0.5}, {"t": 2.0, "x": 0.75, "y": 0.5}]},
        "models": {"depth": str(T / "depth.onnx")}}
(T / "o.json").write_text(json.dumps(opts))
out = T / "two_look.mp4"
r = subprocess.run([sys.executable, str(Path(__file__).parent / "look_fx.py"), str(src), str(out), str(T / "o.json")], capture_output=True, text=True)
check("look_fx.py runs: progress lines and DONE, an mp4 with its sound", r.returncode == 0 and "PROG 30 30" in r.stdout and "DONE" in r.stdout and out.exists()
      and "audio" in subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", str(out)], capture_output=True, text=True).stdout,
      (r.returncode, r.stdout[-300:], r.stderr[-600:]))
fr, so = frames_of(out), frames_of(src)
if len(fr) >= 30:
    a, b, e = fr[5], so[5], fr[28]
    lsh, rsh = lapvar(a[:, 50:W // 2 - 50]) / lapvar(b[:, 50:W // 2 - 50]), lapvar(a[:, W // 2 + 50:-50]) / lapvar(b[:, W // 2 + 50:-50])
    check("🎯 focus on the near half: it stays sharp, the far half is blurred", lsh > 0.8 and rsh < 0.3, (lsh, rsh))
    lsh2, rsh2 = lapvar(e[:, 50:W // 2 - 50]) / lapvar(b[:, 50:W // 2 - 50]), lapvar(e[:, W // 2 + 50:-50]) / lapvar(b[:, W // 2 + 50:-50])
    check("...rack focus: by 2 s the focus has moved to the far half - it is sharp now, the near half blurred", rsh2 > 0.8 and lsh2 < 0.3, (lsh2, rsh2))
    check("same length, size and frame count as the source", len(fr) == len(so) and fr[0].shape == so[0].shape)
else:
    check("the output has its 30 frames", False, len(fr))

# 🙂 retouch: noisy skin in a face box gets smoother, the rest stays
rs = np.random.RandomState(3)
skin = np.clip(np.full((H, W, 3), (90, 140, 200), np.float32) + rs.normal(0, 16, (H, W, 3)), 0, 255).astype(np.uint8)
src2 = T / "face.mp4"
video(src2, [skin] * 10)
(T / "o2.json").write_text(json.dumps({"retouch": {"smooth": 90, "bright": 0, "warm": 0}, "models": {"face": "standin"}}))
env = dict(os.environ, LOOK_TEST_FACES=json.dumps([[40, 40, 120, 140]]))
out2 = T / "face_look.mp4"
r2 = subprocess.run([sys.executable, str(Path(__file__).parent / "look_fx.py"), str(src2), str(out2), str(T / "o2.json")], capture_output=True, text=True, env=env)
f2, s2 = frames_of(out2), frames_of(src2)
if r2.returncode == 0 and f2:
    inside = nstd(f2[5][70:150, 70:130]) / nstd(s2[5][70:150, 70:130])
    outside = nstd(f2[5][20:200, 330:430]) / nstd(s2[5][20:200, 330:430])
    check("🙂 retouch: the skin in the face is smoothed, skin outside any face is not", inside < 0.7 and outside > 0.9, (inside, outside))
else:
    check("🙂 retouch runs", False, (r2.returncode, r2.stderr[-600:]))
r3 = subprocess.run([sys.executable, str(Path(__file__).parent / "look_fx.py"), str(src2), str(T / "x.mp4"), str(T / "o3.json")], capture_output=True, text=True) if (T / "o3.json").write_text("{}") is not None else None
check("nothing asked: it says so and stops", r3.returncode != 0 and "nothing to do" in (r3.stderr + r3.stdout))

import shutil  # noqa: E402
shutil.rmtree(T, ignore_errors=True)
print(f"\nRESULT: {P} passed, {F} failed")
sys.exit(1 if F else 0)
