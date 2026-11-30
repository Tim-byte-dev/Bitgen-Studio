"""bitGen Studio — scripts/image_depth.py (3.52.0, IMAGE-EDITOR-GAP Round 2 item 6): the DEPTH OF ONE PICTURE, for the
image editor's ✨ Relight.

Tim (verbatim): "continue please" (the Photoshop catch-up, Round 2: Relight). Run by lib/imageEditAi.js depthImage in
the 🎯 Focus & face retouch add-on's venv (lib/lookAddon.js - onnxruntime + OpenCV + numpy, the Depth Anything V2 Small
model it downloads when it is picked):

    python image_depth.py <in picture> <out.png> <model.onnx>

The model is look_fx.py's own Depth (one place for it), here at ~518 px on the short side (a still gets the model's full
size, video frames get 392). The out PNG is the picture's size; the depth (0..1, NEARER = BIGGER) is kept to 16 bits over
two channels so the light's shading has no steps: R = the high byte, G = the low byte, B = 0 (decode16 reads it back).
IMAGE_DEPTH_TEST=1 stands in for the model in tests (nearer toward the bottom, brighter = a little nearer).
Pure parts (scripts/test-imagedepth.py): still_size, encode16, decode16, test_depth.
"""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)


def still_size(w, h):
    """the size the model sees for a still: the short side ~518 (its own training size), sides a multiple of 14"""
    import look_fx
    return look_fx.depth_size(w, h, 518)


def encode16(n):
    """0..1 float (h, w) -> uint8 (h, w, 3) in OpenCV's BGR order: B = 0, G = the low byte, R = the high byte"""
    v = np.clip(np.round(np.asarray(n, np.float64) * 65535.0), 0, 65535).astype(np.uint16)
    hi = (v >> 8).astype(np.uint8)
    lo = (v & 255).astype(np.uint8)
    return np.dstack([np.zeros_like(hi), lo, hi])


def decode16(bgr):
    """encode16's picture back to 0..1"""
    b = np.asarray(bgr)
    return (b[..., 2].astype(np.float64) * 256.0 + b[..., 1].astype(np.float64)) / 65535.0


def test_depth(img):
    """the stand-in (IMAGE_DEPTH_TEST=1): nearer toward the bottom of the picture, brighter = a little nearer"""
    h, w = img.shape[:2]
    rows = np.linspace(0.0, 1.0, h)[:, None] * np.ones((1, w))
    lum = img.astype(np.float64).mean(axis=2) / 255.0
    return np.clip(rows * 0.8 + lum * 0.2, 0, 1)


def main(src, out, model):
    import cv2
    img = cv2.imread(src, cv2.IMREAD_COLOR)
    if img is None:
        raise SystemExit("could not read the picture " + src)
    if os.environ.get("IMAGE_DEPTH_TEST"):
        d = test_depth(img)
    else:
        import look_fx
        base = look_fx.depth_size
        look_fx.depth_size = lambda w, h, short=518: base(w, h, short)   # a still: the model's full size
        d = look_fx.Depth(model)(img)
    if not cv2.imwrite(out, encode16(d)):
        raise SystemExit("could not write " + out)
    h, w = img.shape[:2]
    print("DONE %d %d" % (w, h), flush=True)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print("usage: image_depth.py <in picture> <out.png> <model.onnx>", file=sys.stderr)
        sys.exit(2)
    main(sys.argv[1], sys.argv[2], sys.argv[3])
