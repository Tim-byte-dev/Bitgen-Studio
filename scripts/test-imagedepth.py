"""bitGen Studio — scripts/test-imagedepth.py (3.52.0): scripts/image_depth.py - the depth of one picture for the image
editor's ✨ Relight. The pure parts, then the whole program on a real picture with IMAGE_DEPTH_TEST (the stand-in for
the model - the model's own path is look_fx.py's Depth, tested by scripts/test-lookfx.py).
Needs numpy + opencv: python3 scripts/test-imagedepth.py
"""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import cv2

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
import image_depth as D  # noqa: E402

P = F = 0


def check(name, ok, got=None):
    global P, F
    if ok:
        P += 1
        print("PASS: " + name)
    else:
        F += 1
        print("FAIL: " + name + ("" if got is None else "\n      got " + repr(got)[:400]))


n = np.linspace(0, 1, 300).reshape(15, 20)
e = D.encode16(n)
check("encode16: uint8 BGR, B = 0, R = the high byte, G = the low byte", e.dtype == np.uint8 and e.shape == (15, 20, 3) and int(e[..., 0].max()) == 0 and int(e[-1, -1, 2]) == 255 and int(e[-1, -1, 1]) == 255)
back = D.decode16(e)
check("decode16(encode16(x)) = x to 1/65535 (no steps in the shading)", float(np.abs(back - n).max()) <= 1.0 / 65535 + 1e-12, float(np.abs(back - n).max()))
check("encode16 clips outside 0..1", D.encode16(np.array([[-1.0, 2.0]]))[0, 0, 2] == 0 and D.encode16(np.array([[-1.0, 2.0]]))[0, 1, 2] == 255)
w, h = D.still_size(1920, 1080)
check("still_size: the short side ~518, both sides multiples of 14", w % 14 == 0 and h % 14 == 0 and abs(h - 518) <= 7 and abs(w / h - 1920 / 1080) < 0.02, (w, h))
img = np.zeros((40, 30, 3), np.uint8)
td = D.test_depth(img)
check("the stand-in: nearer toward the bottom", td.shape == (40, 30) and td[-1, 0] > td[0, 0] + 0.5)

tmp = tempfile.mkdtemp()
src, out = os.path.join(tmp, "in.png"), os.path.join(tmp, "out.png")
pic = np.full((48, 64, 3), 90, np.uint8)
pic[10:20, 10:20] = 250
cv2.imwrite(src, pic)
r = subprocess.run([sys.executable, str(HERE / "image_depth.py"), src, out, "none.onnx"], capture_output=True, text=True, env=dict(os.environ, IMAGE_DEPTH_TEST="1"))
ok = r.returncode == 0 and os.path.exists(out)
d = D.decode16(cv2.imread(out)) if ok else None
check("the program: the picture's size, DONE w h, nearer at the bottom, the bright patch a little nearer than around it",
      ok and d.shape == (48, 64) and "DONE 64 48" in r.stdout and d[-1, 30] > d[0, 30] and d[15, 15] > d[15, 40], (r.returncode, r.stdout, r.stderr[-300:]))
r2 = subprocess.run([sys.executable, str(HERE / "image_depth.py"), os.path.join(tmp, "missing.png"), out, "none.onnx"], capture_output=True, text=True, env=dict(os.environ, IMAGE_DEPTH_TEST="1"))
check("a picture that cannot be read: a clear error, not a crash", r2.returncode != 0 and "could not read" in (r2.stderr + r2.stdout))
r3 = subprocess.run([sys.executable, str(HERE / "image_depth.py")], capture_output=True, text=True)
check("wrong arguments: the usage line, exit 2", r3.returncode == 2 and "usage" in r3.stderr)
print("\nRESULT: %d passed, %d failed" % (P, F))
sys.exit(1 if F else 0)
