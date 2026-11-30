"""bitGen Studio — scripts/raw_develop.py (3.57.0, IMAGE-EDITOR-GAP Round 3 item 11): CAMERA RAW FILES for the image editor.

Tim (verbatim): "continue please" (the Photoshop catch-up, Round 3: RAW files). Run by lib/rawImage.js in the 📷 RAW files
add-on's venv (lib/rawAddon.js - rawpy, LibRaw's Python wrapper, + numpy; downloaded only when a RAW is opened and the
user picks ⬇ Download):

    python raw_develop.py info    <in.raw> <out.json> <thumb file (no extension)>
    python raw_develop.py develop <in.raw> <out.png>  <opts.json>
    python raw_develop.py wbpick  <in.raw> <out.json> <x 0..1> <y 0..1>

develop's opts: {wb: shot | auto | custom, kelvin 2000..25000, tint -150..150, ev -5..5, auto (auto brightness), gain (a
fixed brightness instead of auto - the preview's, so Open matches what was seen), highlights: clip | blend | rebuild |
strong, noise: off | light | full, demosaic: ahd | dcb | dht | aahd | vng | ppg | linear, soft (soft highlights), space:
srgb | p3 | clay | prophoto | rec2020 (the image editor's working spaces - pcicc.js SPACES, the same curves), max (0 =
full size, else the long side for a preview - half-size decoding), bits 8 | 16}. Its stdout's last line is JSON:
{w, h, gain, mul}.

LibRaw develops to LINEAR 16 bits in the chosen space with the white balance and highlight mode asked; the brightness,
the soft shoulder and the space's own curve are done here. White balance from the RAW data: as shot (the camera's own
multipliers), auto (LibRaw's grey world), a colour temperature + tint (wb_from_kelvin - the light's white point through
the camera's own matrix), or 🎯 a neutral point picked in the picture (wbpick).
Pure parts (scripts/test-rawdevelop.py): kelvin_xy, xy_to_xyz, cam_response, wb_from_kelvin, kelvin_of, encode, shoulder,
auto_gain, box_down, png_bytes, wb_scale, SPACES, HIGHLIGHT, DEMOSAIC, NOISE.
"""
import json
import math
import os
import struct
import sys
import zlib

import numpy as np

# id -> (rawpy ColorSpace name, the curve - as pcicc.js curveFns)
SPACES = {"srgb": ("sRGB", "srgb"), "p3": ("P3D65", "srgb"), "clay": ("Adobe", "g563"), "prophoto": ("ProPhoto", "prophoto"),
          "rec2020": ("Rec2020", "rec2020")}
HIGHLIGHT = {"clip": 0, "blend": 2, "rebuild": 5, "strong": 8}
DEMOSAIC = {"linear": "LINEAR", "vng": "VNG", "ppg": "PPG", "ahd": "AHD", "dcb": "DCB", "dht": "DHT", "aahd": "AAHD"}
NOISE = {"off": "Off", "light": "Light", "full": "Full"}
XYZ_TO_SRGB = np.array([[3.2404542, -1.5371385, -0.4985314], [-0.9692660, 1.8760108, 0.0415560], [0.0556434, -0.2040259, 1.0572252]])
TINT_STOPS = 150.0          # tint 150 = the green multiplier halved (magenta), -150 = doubled (green)
K_MIN, K_MAX = 2000.0, 25000.0


def kelvin_xy(t):
    """a colour temperature -> its white point (x, y): the Planckian locus (Kim et al.) below 4000 K, the CIE daylight
    locus from 4500 K, blended in between (no jump)"""
    t = min(K_MAX, max(K_MIN, float(t)))

    def planck(t):
        if t <= 4000:
            x = -0.2661239e9 / t ** 3 - 0.2343589e6 / t ** 2 + 0.8776956e3 / t + 0.179910
        else:
            x = -3.0258469e9 / t ** 3 + 2.1070379e6 / t ** 2 + 0.2226347e3 / t + 0.240390
        if t <= 2222:
            y = -1.1063814 * x ** 3 - 1.34811020 * x ** 2 + 2.18555832 * x - 0.20219683
        elif t <= 4000:
            y = -0.9549476 * x ** 3 - 1.37418593 * x ** 2 + 2.09137015 * x - 0.16748867
        else:
            y = 3.0817580 * x ** 3 - 5.87338670 * x ** 2 + 3.75112997 * x - 0.37001483
        return x, y

    def daylight(t):
        if t <= 7000:
            x = -4.6070e9 / t ** 3 + 2.9678e6 / t ** 2 + 0.09911e3 / t + 0.244063
        else:
            x = -2.0064e9 / t ** 3 + 1.9018e6 / t ** 2 + 0.24748e3 / t + 0.237040
        return x, -3.0 * x * x + 2.87 * x - 0.275

    if t <= 4000:
        return planck(t)
    if t >= 4500:
        return daylight(t)
    a, b, k = planck(t), daylight(t), (t - 4000) / 500.0
    return a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k


def xy_to_xyz(x, y):
    return np.array([x / y, 1.0, (1.0 - x - y) / y])


def cam_response(xyz, rgb_cam, pre_mul):
    """what the camera records for a white of that colour (XYZ, Y = 1): rgb_cam (LibRaw's camera -> linear sRGB, for the
    raw already scaled by the daylight multipliers pre_mul) turned round, then the daylight scaling taken off"""
    s = XYZ_TO_SRGB.dot(xyz)
    cam = np.linalg.solve(np.asarray(rgb_cam, np.float64)[:3, :3], s)
    pm = np.asarray(pre_mul, np.float64)[:3]
    return cam / pm


def wb_from_kelvin(t, tint, rgb_cam, pre_mul):
    """a temperature + tint -> the white balance multipliers [r, g, b, g] (green = 1 before the tint)"""
    r = cam_response(xy_to_xyz(*kelvin_xy(t)), rgb_cam, pre_mul)
    r = np.maximum(r, 1e-6)
    m = (1.0 / r) / (1.0 / r[1])
    g = 2.0 ** (-float(tint or 0) / TINT_STOPS)
    return [float(m[0]), float(g), float(m[2]), float(g)]


def kelvin_of(mul, rgb_cam, pre_mul):
    """white balance multipliers -> (kelvin, tint) - the temperature whose red / blue matches, then the green left over
    is the tint. Out of reach = the nearest end (2000 / 25000 K, tint ±150)"""
    m = np.asarray(mul, np.float64)[:3]
    if m[1] <= 0 or m[0] <= 0 or m[2] <= 0:
        return 5500, 0
    want = math.log(m[0] / m[2])
    f = lambda t: (lambda w: math.log(w[0] / w[2]))(wb_from_kelvin(t, 0, rgb_cam, pre_mul))
    lo, hi = math.log(K_MIN), math.log(K_MAX)
    flo, fhi = f(K_MIN), f(K_MAX)
    up = fhi > flo                                   # red / blue grows with the temperature (bluer light, less blue gain)
    if (want <= flo) == up and want != flo:
        t = K_MIN
    elif (want >= fhi) == up and want != fhi:
        t = K_MAX
    else:
        for _ in range(48):
            mid = (lo + hi) / 2
            if (f(math.exp(mid)) < want) == up:
                lo = mid
            else:
                hi = mid
        t = math.exp((lo + hi) / 2)
    w = wb_from_kelvin(t, 0, rgb_cam, pre_mul)
    # m = k x w on red / blue; the green relative to that k is the tint
    k = math.sqrt((m[0] / w[0]) * (m[2] / w[2])) / m[1]
    tint = max(-TINT_STOPS, min(TINT_STOPS, TINT_STOPS * math.log2(k))) if k > 0 else 0.0
    return int(round(t)), int(round(tint))


def encode(lin, curve):
    """linear 0..1 -> the space's curve (pcicc.js curveFns' fromLin)"""
    v = np.clip(lin, 0.0, 1.0)
    if curve == "srgb":
        return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)
    if curve == "g563":
        return np.power(v, 256.0 / 563.0)
    if curve == "prophoto":
        return np.where(v < 1 / 512, v * 16, np.power(v, 1 / 1.8))
    if curve == "rec2020":
        a, b = 1.09929682680944, 0.018053968510807
        return np.where(v < b, 4.5 * v, a * np.power(v, 0.45) - (a - 1))
    return v


def shoulder(lin, knee=0.8):
    """soft highlights: above the knee the brightness rolls off towards 1 instead of clipping (by luminance - the colour
    keeps its hue)"""
    y = lin[..., 0] * 0.2126 + lin[..., 1] * 0.7152 + lin[..., 2] * 0.0722
    over = y > knee
    if not np.any(over):
        return lin
    span = 1.0 - knee
    y2 = np.where(over, knee + span * (1.0 - np.exp(-(y - knee) / span)), y)
    k = np.where(y > 1e-9, y2 / np.maximum(y, 1e-9), 1.0)
    return lin * k[..., None]


def auto_gain(lin):
    """auto brightness, as LibRaw's own: the gain that puts the brightest 1 % at white (only brightens, at most x 8)"""
    a = np.asarray(lin)
    step = max(1, int(math.sqrt(a.shape[0] * a.shape[1] / 250000.0)))
    mx = a[::step, ::step].max(axis=2)
    p = float(np.percentile(mx, 99.0)) if mx.size else 1.0
    return float(min(8.0, max(1.0, 1.0 / p))) if p > 0 else 1.0


def box_down(a, long_side):
    """shrink by a whole factor so the long side is at most long_side (the mean of each block)"""
    h, w = a.shape[:2]
    f = int(math.ceil(max(h, w) / float(long_side))) if long_side and max(h, w) > long_side else 1
    if f <= 1:
        return a
    h2, w2 = h // f, w // f
    b = a[:h2 * f, :w2 * f].reshape(h2, f, w2, f, a.shape[2]).mean(axis=(1, 3))
    return b


def png_bytes(rgb, bits=8, level=6):
    """(h, w, 3) 0..1 floats -> an RGB PNG of 8 or 16 bits (no other library)"""
    h, w = rgb.shape[:2]
    if bits == 16:
        px = np.round(np.clip(rgb, 0, 1) * 65535.0).astype(">u2")
    else:
        px = np.round(np.clip(rgb, 0, 1) * 255.0).astype(np.uint8)
    raw = np.concatenate([np.zeros((h, 1), np.uint8), px.reshape(h, -1).view(np.uint8)], axis=1).tobytes()

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", w, h, bits, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, level)) + chunk(b"IEND", b"")


def wb_scale(mul, highlight):
    """LibRaw scales the white balance multipliers so the SMALLEST is 1 (Clip) or the LARGEST is 1 (a highlight recovery
    mode - it keeps what would clip); this takes the picture to green = 1 instead, so the brightness stays the same whatever
    the white balance or the highlight mode (a missing second green = the green)"""
    m = [float(v) for v in (mul or [])][:4]
    if len(m) < 3 or m[1] <= 0:
        return 1.0
    if len(m) < 4 or m[3] <= 0:
        m = m[:3] + [m[1]]
    lo, hi = min(m), max(m)
    if lo <= 0:
        return 1.0
    return (hi if highlight else lo) / m[1]


def _matrices(raw):
    rgb_cam = np.asarray(raw.color_matrix, np.float64)[:3, :3]
    pre = np.asarray(raw.daylight_whitebalance, np.float64)[:3]
    if not np.all(pre > 0):
        pre = np.array([1.0, 1.0, 1.0])
    if not np.isfinite(rgb_cam).all() or abs(np.linalg.det(rgb_cam)) < 1e-9:
        rgb_cam = np.eye(3)
    return rgb_cam, pre


def _shot(raw):
    m = [float(v) for v in raw.camera_whitebalance][:4]
    if len(m) < 3 or m[1] <= 0 or m[0] <= 0 or m[2] <= 0:
        return None
    return [m[0] / m[1], 1.0, m[2] / m[1], 1.0]


def info(src, out, thumb):
    import rawpy
    with rawpy.imread(src) as raw:
        s = raw.sizes
        w, h = (s.height, s.width) if s.flip in (5, 6) else (s.width, s.height)
        rgb_cam, pre = _matrices(raw)
        shot = _shot(raw)
        kt = kelvin_of(shot, rgb_cam, pre) if shot else (5500, 0)
        o = {}
        try:
            ot = raw.other
            o = {"iso": float(ot.iso_speed), "shutter": float(ot.shutter_speed), "aperture": float(ot.aperture),
                 "focal": float(ot.focal_length), "artist": str(ot.artist or "")}
            try:
                o["time"] = int(ot.timestamp.timestamp()) if ot.timestamp and ot.timestamp.year > 1970 else 0
            except Exception:
                o["time"] = 0
        except Exception:
            o = {}
        try:
            ln = raw.lens
            o["lens"] = " ".join(x for x in [str(ln.make or ""), str(ln.model or "")] if x).strip()
        except Exception:
            pass
        th = ""
        try:
            t = raw.extract_thumb()
            if t.format == rawpy.ThumbFormat.JPEG:
                th = thumb + ".jpg"
                with open(th, "wb") as f:
                    f.write(t.data)
            elif t.format == rawpy.ThumbFormat.BITMAP:
                th = thumb + ".png"
                with open(th, "wb") as f:
                    f.write(png_bytes(np.asarray(t.data, np.float64) / 255.0))
        except Exception:
            th = ""
        res = {"w": int(w), "h": int(h), "flip": int(s.flip), "colors": int(raw.num_colors), "desc": raw.color_desc.decode("ascii", "replace"),
               "shot": {"mul": shot, "kelvin": kt[0], "tint": kt[1]}, "thumb": os.path.basename(th) if th else "", "meta": o}
    with open(out, "w", encoding="utf-8") as f:
        json.dump(res, f)
    return res


def params(o, rawpy, raw):
    o = o or {}
    wb = o.get("wb", "shot")
    p = {"output_bps": 16, "gamma": (1, 1), "no_auto_bright": True,
         "highlight_mode": HIGHLIGHT.get(o.get("highlights", "clip"), 0),
         "fbdd_noise_reduction": getattr(rawpy.FBDDNoiseReductionMode, NOISE.get(o.get("noise", "off"), "Off")),
         "output_color": getattr(rawpy.ColorSpace, SPACES.get(o.get("space", "srgb"), SPACES["srgb"])[0])}
    dm = DEMOSAIC.get(o.get("demosaic", "ahd"), "AHD")
    p["demosaic_algorithm"] = getattr(rawpy.DemosaicAlgorithm, dm)
    if o.get("max"):
        p["half_size"] = True
    mul = None
    if wb == "auto":
        p["use_auto_wb"] = True
    elif wb == "custom":
        rgb_cam, pre = _matrices(raw)
        mul = wb_from_kelvin(o.get("kelvin", 5500), o.get("tint", 0), rgb_cam, pre)
        p["user_wb"] = mul
    else:
        shot = _shot(raw)
        if shot:
            p["use_camera_wb"] = True
            mul = shot
        else:
            p["use_auto_wb"] = True
    return p, mul


def develop(src, out, o):
    import rawpy
    o = o or {}
    with rawpy.imread(src) as raw:
        p, mul = params(o, rawpy, raw)
        try:
            img = raw.postprocess(**p)
        except Exception as e:          # a demosaic this LibRaw build lacks -> AHD
            if "demosaic" in str(e).lower() or type(e).__name__ == "NotSupportedError":
                p["demosaic_algorithm"] = rawpy.DemosaicAlgorithm.AHD
                img = raw.postprocess(**p)
            else:
                raise
        if mul is None:                 # auto: the multipliers LibRaw worked out
            try:
                mul = [float(v) for v in raw.auto_whitebalance][:4]
            except Exception:
                mul = None
    lin = img.astype(np.float32) / 65535.0
    lin *= np.float32(wb_scale(mul, p.get("highlight_mode")))
    if o.get("max"):
        lin = box_down(lin, int(o["max"]))
    gain = float(o["gain"]) if o.get("gain") else (auto_gain(lin) if o.get("auto", True) else 1.0)
    lin = lin * np.float32(gain * 2.0 ** max(-5.0, min(5.0, float(o.get("ev", 0) or 0))))
    if o.get("soft", True):
        lin = shoulder(lin)
    curve = SPACES.get(o.get("space", "srgb"), SPACES["srgb"])[1]
    bits = 16 if int(o.get("bits", 8) or 8) == 16 else 8
    with open(out, "wb") as f:
        f.write(png_bytes(encode(lin, curve), bits, 1 if o.get("max") else 6))
    return {"w": int(lin.shape[1]), "h": int(lin.shape[0]), "gain": round(gain, 5), "mul": mul}


def wbpick(src, out, x, y):
    """a neutral point -> the multipliers that make it grey (the camera's own numbers there, half size, clipped ones left out)"""
    import rawpy
    with rawpy.imread(src) as raw:
        img = raw.postprocess(half_size=True, output_bps=16, gamma=(1, 1), no_auto_bright=True, user_wb=[1.0, 1.0, 1.0, 1.0],
                              output_color=rawpy.ColorSpace.raw)
        rgb_cam, pre = _matrices(raw)
    h, w = img.shape[:2]
    cx, cy = int(min(w - 1, max(0, float(x) * w))), int(min(h - 1, max(0, float(y) * h)))
    r = max(2, int(min(w, h) * 0.01))
    a = img[max(0, cy - r):cy + r + 1, max(0, cx - r):cx + r + 1].reshape(-1, 3).astype(np.float64)
    a = a[(a.max(axis=1) < 64000) & (a.min(axis=1) > 64)]
    if not len(a):
        res = {"ok": False, "error": "that spot is too dark or too bright - pick a mid grey"}
    else:
        c = np.median(a, axis=0)
        mul = [float(c[1] / c[0]), 1.0, float(c[1] / c[2]), 1.0]
        kt = kelvin_of(mul, rgb_cam, pre)
        res = {"ok": True, "mul": mul, "kelvin": kt[0], "tint": kt[1]}
    with open(out, "w", encoding="utf-8") as f:
        json.dump(res, f)
    return res


def main(argv):
    if len(argv) < 4:
        raise SystemExit("usage: raw_develop.py info|develop|wbpick <in> <out> …")
    cmd, src, out = argv[1], argv[2], argv[3]
    if cmd == "info":
        r = info(src, out, argv[4] if len(argv) > 4 else os.path.splitext(out)[0] + "_thumb")
    elif cmd == "develop":
        with open(argv[4], encoding="utf-8") as f:
            r = develop(src, out, json.load(f))
    elif cmd == "wbpick":
        r = wbpick(src, out, float(argv[4]), float(argv[5]))
    else:
        raise SystemExit("unknown command " + cmd)
    print(json.dumps(r if cmd != "info" else {"w": r["w"], "h": r["h"]}))


if __name__ == "__main__":
    try:
        main(sys.argv)
    except SystemExit:
        raise
    except Exception as e:  # one short line for the page
        sys.stderr.write("%s: %s\n" % (type(e).__name__, str(e).splitlines()[0] if str(e) else ""))
        sys.exit(2)
