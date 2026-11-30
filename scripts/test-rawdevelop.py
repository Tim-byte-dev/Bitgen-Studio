"""bitGen Studio — scripts/test-rawdevelop.py (3.57.0): scripts/raw_develop.py - camera RAW files for the image editor's
📷 Camera Raw. The pure parts (white points, white balance both ways, curves, the shoulder, auto brightness, the PNG
writer), then the whole program on a REAL RAW file: a DNG made here (make_dng - a camera whose colours are linear sRGB, an
RGGB mosaic, a grey patch shot under a greenish-warm light, a red patch, a blown-out patch) and developed by LibRaw.
Needs numpy + rawpy (the 📷 RAW files add-on's two packages): python3 scripts/test-rawdevelop.py
    python3 scripts/test-rawdevelop.py --dng <out.dng>     only writes that DNG (test-ie35700-ui.js opens it)
"""
import json
import os
import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
import raw_develop as R  # noqa: E402

P = F = 0
XYZ2SRGB = [3.2404542, -1.5371385, -0.4985314, -0.9692660, 1.8760108, 0.0415560, 0.0556434, -0.2040259, 1.0572252]
NEUTRAL = (0.5, 1.0, 0.8)          # the light's colour as the camera saw it (AsShotNeutral) -> as-shot multipliers 2, 1, 1.25


def check(name, ok, got=None):
    global P, F
    if ok:
        P += 1
        print("PASS: " + name)
    else:
        F += 1
        print("FAIL: " + name + ("" if got is None else "\n      got " + repr(got)[:400]))


def make_dng(path, w=96, h=64, white=4095):
    """a small real DNG: left third grey under the as-shot light, middle third red, right third blown out"""
    cam = np.zeros((h, w, 3))
    t = w // 3
    g = 0.4
    cam[:, :t] = [g * NEUTRAL[0], g * NEUTRAL[1], g * NEUTRAL[2]]
    cam[:, t:2 * t] = [0.5 * NEUTRAL[0] * 1.6, 0.1, 0.1 * NEUTRAL[2]]
    cam[:, 2 * t:] = [1.0, 1.0, 1.0]
    pat = [[0, 1], [1, 2]]
    m = np.zeros((h, w), np.uint16)
    for y in range(h):
        for x in range(w):
            m[y, x] = int(round(min(1, max(0, cam[y, x, pat[y % 2][x % 2]])) * white))
    data = m.astype("<u2").tobytes()
    E = []
    E += [(254, 4, [0]), (256, 4, [w]), (257, 4, [h]), (258, 3, [16]), (259, 3, [1]), (262, 3, [32803]), (271, 2, b"bitGen\0"),
          (272, 2, b"Test Camera\0"), (273, 4, [0]), (274, 3, [1]), (277, 3, [1]), (278, 4, [h]), (279, 4, [len(data)]), (284, 3, [1]),
          (33421, 3, [2, 2]), (33422, 1, [0, 1, 1, 2]), (50706, 1, [1, 4, 0, 0]), (50708, 2, b"bitGen Test Camera\0"), (50714, 4, [0]),
          (50717, 4, [white]), (50721, 10, [(int(round(v * 10000)), 10000) for v in XYZ2SRGB]),
          (50728, 5, [(int(round(v * 10000)), 10000) for v in NEUTRAL]), (50778, 3, [21])]
    E.sort()
    n = len(E)
    extra_off = 8 + 2 + 12 * n + 4
    extra, ent = b"", []
    for tag, typ, vals in E:
        if typ == 2:
            blob, cnt = vals, len(vals)
        elif typ in (5, 10):
            cnt = len(vals)
            blob = b"".join(struct.pack("<ii" if typ == 10 else "<II", a, b) for a, b in vals)
        else:
            cnt = len(vals)
            blob = struct.pack("<" + {1: "B", 3: "H", 4: "I"}[typ] * cnt, *vals)
        off = None
        if len(blob) > 4:
            off = extra_off + len(extra)
            extra += blob + (b"\0" if len(blob) % 2 else b"")
        ent.append((tag, typ, cnt, blob, off))
    data_off = extra_off + len(extra)
    buf = bytearray(b"II*\0" + struct.pack("<I", 8) + struct.pack("<H", n))
    for tag, typ, cnt, blob, off in ent:
        if tag == 273:
            blob = struct.pack("<I", data_off)
        buf += struct.pack("<HHI", tag, typ, cnt) + (blob.ljust(4, b"\0") if off is None else struct.pack("<I", off))
    buf += struct.pack("<I", 0) + extra + data
    with open(path, "wb") as f:
        f.write(bytes(buf))
    return path


def read_png(b):
    i, idat = 8, b""
    while i < len(b):
        n = struct.unpack(">I", b[i:i + 4])[0]
        k, d = b[i + 4:i + 8], b[i + 8:i + 8 + n]
        i += 12 + n
        if k == b"IHDR":
            w, h, bits, ct = struct.unpack(">IIBB", d[:10])
        elif k == b"IDAT":
            idat += d
    bpp = 3 * (bits // 8)
    rows = np.frombuffer(zlib.decompress(idat), np.uint8).reshape(h, 1 + w * bpp)
    assert not rows[:, 0].any(), "filter 0 only"
    px = rows[:, 1:].copy()
    a = px.view(">u2").reshape(h, w, 3) if bits == 16 else px.reshape(h, w, 3)
    return a, bits, ct


def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--dng":
        make_dng(sys.argv[2])
        print("wrote " + sys.argv[2])
        return 0
    # ---- pure: white points
    x, y = R.kelvin_xy(6504)
    check("kelvin_xy(6504) = D65 (0.3127, 0.3290) on the daylight locus", abs(x - 0.3127) < 0.001 and abs(y - 0.3290) < 0.001, (x, y))
    x, y = R.kelvin_xy(2856)
    check("kelvin_xy(2856) = illuminant A (0.4476, 0.4074) on the Planckian locus", abs(x - 0.4476) < 0.002 and abs(y - 0.4074) < 0.002, (x, y))
    xs = [R.kelvin_xy(t)[0] for t in range(3900, 4610, 10)]
    check("…no jump between the two loci (3900 - 4600 K: x only falls, in small steps)", all(b < a and a - b < 0.002 for a, b in zip(xs, xs[1:])))
    check("…clamped to 2000 - 25000 K", R.kelvin_xy(100) == R.kelvin_xy(2000) and R.kelvin_xy(99999) == R.kelvin_xy(25000))
    # a camera that sees linear sRGB: rgb_cam = identity, daylight multipliers 1
    I3, ONE = np.eye(3), [1.0, 1.0, 1.0]
    m65 = R.wb_from_kelvin(6504, 0, I3, ONE)
    check("wb_from_kelvin: D65 on a linear-sRGB camera = no correction (1, 1, 1, 1)", all(abs(v - 1) < 0.01 for v in m65), m65)
    m28 = R.wb_from_kelvin(2850, 0, I3, ONE)
    check("…tungsten: red turned down, blue turned up", m28[0] < 0.6 and m28[2] > 2.0 and m28[1] == 1 and m28[3] == 1, m28)
    mt = R.wb_from_kelvin(6504, 75, I3, ONE)
    check("…tint +75 (magenta) halves the green gain's stop: green x 2^-0.5", abs(mt[1] - 2 ** -0.5) < 1e-9 and abs(mt[0] - m65[0]) < 1e-9, mt)
    ok = True
    for t, tint in [(2400, 0), (3300, 40), (5000, -30), (6500, 10), (9000, 120), (15000, -100)]:
        k, tt = R.kelvin_of(R.wb_from_kelvin(t, tint, I3, ONE), I3, ONE)
        ok = ok and abs(k - t) <= max(5, t * 0.002) and abs(tt - tint) <= 1
    check("kelvin_of(wb_from_kelvin(T, tint)) = (T, tint) across 2400 - 15000 K", ok)
    check("kelvin_of: out of reach = the nearest end, tint held to ±150", R.kelvin_of([9, 1, 0.1, 1], I3, ONE)[0] == 25000 and R.kelvin_of([0.05, 1, 30, 1], I3, ONE)[0] == 2000
          and abs(R.kelvin_of([1, 50, 1, 1], I3, ONE)[1]) == 150)
    # ---- curves (pcicc.js curveFns' fromLin)
    v = np.array([0.0, 0.002, 0.18, 1.0])
    check("encode srgb: 0.18 -> 0.4614, the linear toe below 0.0031308", abs(R.encode(v, "srgb")[2] - 0.46135) < 1e-4 and abs(R.encode(v, "srgb")[1] - 0.02584) < 1e-5)
    check("encode g563 (the 1998 wide-gamut space): 0.18 ^ (256/563)", abs(R.encode(v, "g563")[2] - 0.18 ** (256 / 563)) < 1e-9)
    check("encode prophoto: x16 below 1/512, ^(1/1.8) above", abs(R.encode(np.array([0.001]), "prophoto")[0] - 0.016) < 1e-9 and abs(R.encode(v, "prophoto")[2] - 0.18 ** (1 / 1.8)) < 1e-9)
    check("encode rec2020: 4.5 x below 0.018054, the BT.2020 curve above; clipped to 0..1", abs(R.encode(np.array([0.01]), "rec2020")[0] - 0.045) < 1e-9 and R.encode(np.array([2.0]), "rec2020")[0] <= 1.0000001)
    # ---- the shoulder, auto brightness, shrinking
    a = np.array([[[0.5, 0.5, 0.5], [0.9, 0.9, 0.9], [3.0, 3.0, 3.0], [2.0, 1.0, 0.5]]], np.float32)
    s = R.shoulder(a)
    check("shoulder: below the knee untouched; above it rolls off under 1 (3.0 -> < 1), keeping order", abs(s[0, 0, 0] - 0.5) < 1e-6 and 0.85 < s[0, 1, 0] < 0.9 and s[0, 2, 0] < 1.0 and s[0, 2, 0] > s[0, 1, 0])
    check("…by luminance: a colour keeps its channel ratios (2 : 1 : 0.5)", abs(s[0, 3, 0] / s[0, 3, 1] - 2) < 1e-4 and abs(s[0, 3, 1] / s[0, 3, 2] - 2) < 1e-4)
    dark = np.full((100, 100, 3), 0.2, np.float32)
    check("auto_gain: a dim picture is lifted (brightest 1 % to white), a bright one left (x 1), at most x 8",
          abs(R.auto_gain(dark) - 5.0) < 0.01 and R.auto_gain(np.ones((50, 50, 3), np.float32)) == 1.0 and R.auto_gain(np.full((50, 50, 3), 0.01, np.float32)) == 8.0)
    b = R.box_down(np.arange(8 * 6 * 3, dtype=np.float32).reshape(6, 8, 3), 4)
    check("box_down: 8 x 6 to a long side of 4 = 4 x 3, each the mean of a 2 x 2 block", b.shape == (3, 4, 3) and abs(b[0, 0, 0] - np.mean([0, 3, 24, 27])) < 1e-6, b.shape)
    pb = R.png_bytes(np.array([[[1.0, 0.5, 0.0], [0.0, 0.0, 1.0]]]), 16)
    px, bits, ct = read_png(pb)
    check("png_bytes: a 16-bit RGB PNG (colour type 2) that reads back", bits == 16 and ct == 2 and list(px[0, 0]) == [65535, 32768, 0] and list(px[0, 1]) == [0, 0, 65535], list(px[0, 0]))
    px, bits, _ = read_png(R.png_bytes(np.array([[[1.0, 0.5, 0.0]]]), 8))
    check("…and 8 bits", bits == 8 and list(px[0, 0]) == [255, 128, 0])
    check("wb_scale: to green = 1 from LibRaw's smallest = 1 (Clip) or largest = 1 (recovery); a missing second green = the green",
          R.wb_scale([2, 1, 1.25, 0], 0) == 1.0 and R.wb_scale([1, 0.5, 0.625, 0], 2) == 2.0 and abs(R.wb_scale([0.375, 1, 5.5, 1], 0) - 0.375) < 1e-9
          and abs(R.wb_scale([0.375 / 5.5, 1 / 5.5, 1, 1 / 5.5], 2) - 5.5) < 1e-9 and R.wb_scale(None, 2) == 1.0)
    check("the options' tables: five spaces with pcicc's ids, four highlight modes, seven demosaics, three noise levels",
          sorted(R.SPACES) == ["clay", "p3", "prophoto", "rec2020", "srgb"] and R.HIGHLIGHT == {"clip": 0, "blend": 2, "rebuild": 5, "strong": 8} and len(R.DEMOSAIC) == 7 and len(R.NOISE) == 3)

    # ---- the whole program on a real RAW file, through LibRaw
    try:
        import rawpy  # noqa: F401
    except Exception as e:
        check("rawpy is importable here (pip install rawpy) - the LibRaw legs NEED it", False, str(e))
        print("\nRESULT: %d passed, %d failed" % (P, F))
        return 1
    tmp = tempfile.mkdtemp()
    dng = make_dng(os.path.join(tmp, "t.dng"))
    run = lambda *a: subprocess.run([sys.executable, str(HERE / "raw_develop.py")] + list(a), capture_output=True, text=True)
    r = run("info", dng, os.path.join(tmp, "i.json"), os.path.join(tmp, "th"))
    info = json.load(open(os.path.join(tmp, "i.json"))) if r.returncode == 0 else {}
    check("info: the size, three colours, the as-shot multipliers (2, 1, 1.25) from the DNG", info.get("w") == 96 and info.get("h") == 64 and info.get("colors") == 3
          and [round(v, 3) for v in info["shot"]["mul"]] == [2.0, 1.0, 1.25, 1.0], r.stderr or info)
    k, t = info["shot"]["kelvin"], info["shot"]["tint"]
    back = R.wb_from_kelvin(k, t, np.eye(3), [1, 1, 1])
    check("…and as a temperature + tint that give those multipliers back (in proportion)", all(abs(a / back[1] - b) < 0.02 for a, b in zip(back[:3], [2.0, 1.0, 1.25])), (k, t, back))

    def dev(o, name):
        oj = os.path.join(tmp, name + ".json")
        json.dump(o, open(oj, "w"))
        out = os.path.join(tmp, name + ".png")
        rr = run("develop", dng, out, oj)
        if rr.returncode != 0:
            return None, rr.stderr, None
        meta = json.loads(rr.stdout.strip().splitlines()[-1])
        return read_png(open(out, "rb").read())[0], meta, out
    px, meta, _ = dev({"wb": "shot", "auto": False, "soft": False}, "shot")
    g = px[30, 10] if px is not None else None
    check("develop As shot, no auto brightness: the grey patch is grey (0.4 linear = 170 sRGB)", g is not None and all(abs(int(c) - 170) <= 2 for c in g), (g, meta))
    check("…the red patch red, the blown patch white; meta = the size and the multipliers used", px[30, 48][0] > 200 and px[30, 48][1] < 100 and all(int(c) >= 250 for c in px[30, 85])
          and meta["w"] == 96 and meta["mul"][:3] == [2.0, 1.0, 1.25])
    px2, meta2, _ = dev({"wb": "custom", "kelvin": 6504, "tint": 0, "auto": False, "soft": False}, "d65")
    g2 = px2[30, 10]
    check("develop Custom 6504 K: no correction, so the grey patch keeps the light's cast (more green than red / blue)", int(g2[1]) > int(g2[0]) + 30 and int(g2[1]) > int(g2[2]) + 10, list(g2))
    pxa, _, _ = dev({"wb": "auto", "auto": False, "soft": False}, "auto")
    check("develop Auto white balance runs (LibRaw's grey world)", pxa is not None and pxa.shape == (64, 96, 3))
    pxe, _, _ = dev({"wb": "shot", "auto": False, "soft": False, "ev": -1}, "ev")
    check("Exposure -1 EV: the grey patch at half the light (0.2 linear = 124 sRGB)", all(abs(int(c) - 124) <= 2 for c in pxe[30, 10]), list(pxe[30, 10]))
    pxg, metag, _ = dev({"wb": "shot", "auto": True, "soft": False, "gain": 0.5}, "gain")
    check("a fixed gain (the preview's) wins over auto brightness", metag["gain"] == 0.5 and all(abs(int(c) - 124) <= 2 for c in pxg[30, 10]))
    pxp, metap, outp = dev({"wb": "shot", "auto": False, "max": 40, "bits": 16, "space": "prophoto", "highlights": "rebuild", "noise": "light", "demosaic": "dcb"}, "pre")
    gp = pxp[10, 3] if pxp is not None else None
    check("a preview (max 40): half-size, shrunk to a long side of 40 or less, 16 bits, ProPhoto's curve on the grey (0.4 -> 0.6011)",
          pxp is not None and max(pxp.shape[:2]) <= 40 and read_png(open(outp, "rb").read())[1] == 16 and all(abs(int(c) / 65535 - 0.4 ** (1 / 1.8)) < 0.01 for c in gp), (metap, gp))
    same = []
    for hm in ("clip", "blend", "rebuild", "strong"):
        q, _, _ = dev({"wb": "shot", "auto": False, "soft": False, "highlights": hm}, "hl" + hm)
        same.append(int(q[30, 10][1]))
    check("every highlight recovery mode keeps the same brightness (the grey patch 170 in each)", all(abs(v - 170) <= 2 for v in same), same)
    qb, _, _ = dev({"wb": "shot", "auto": False, "soft": True, "highlights": "blend"}, "hlsoft")
    check("Blend + soft highlights: the blown patch is kept above white by LibRaw and rolled off under it (< 255, > 230)", all(230 < int(c) < 255 for c in qb[30, 85]), list(qb[30, 85]))
    q1, _, _ = dev({"wb": "custom", "kelvin": 2850, "tint": 0, "auto": False, "soft": False, "highlights": "clip"}, "tc")
    check("a white balance that turns red DOWN (Tungsten on this test camera, whose daylight multipliers are 1, 1, 1): green keeps its brightness (the grey patch's green 170), blue far above red",
          abs(int(q1[30, 10][1]) - 170) <= 2 and int(q1[30, 10][2]) > int(q1[30, 10][0]) + 60, list(q1[30, 10]))
    _, mauto, _ = dev({"wb": "auto", "auto": False, "highlights": "blend"}, "hlauto")
    check("Auto white balance reports the multipliers LibRaw used", isinstance(mauto.get("mul"), list) and len(mauto["mul"]) == 4, mauto)
    _, meta_ln, _ = dev({"wb": "shot", "demosaic": "linear", "highlights": "strong", "noise": "full", "space": "rec2020"}, "misc")
    check("every demosaic / highlight / noise / space choice is accepted by this LibRaw", isinstance(meta_ln, dict) and meta_ln.get("w") == 96, meta_ln)
    r = run("wbpick", dng, os.path.join(tmp, "w.json"), "0.15", "0.5")
    wj = json.load(open(os.path.join(tmp, "w.json"))) if r.returncode == 0 else {}
    check("wbpick on the grey patch: the multipliers that make it grey (2, 1, 1.25) + its temperature / tint", wj.get("ok") and abs(wj["mul"][0] - 2) < 0.02 and abs(wj["mul"][2] - 1.25) < 0.02
          and abs(wj["kelvin"] - k) < 30 and abs(wj["tint"] - t) <= 2, r.stderr or wj)
    r = run("wbpick", dng, os.path.join(tmp, "w2.json"), "0.9", "0.5")
    w2 = json.load(open(os.path.join(tmp, "w2.json"))) if r.returncode == 0 else {}
    check("wbpick on the blown-out patch: refused (pick a mid grey)", w2.get("ok") is False and "grey" in w2.get("error", ""), w2)
    bad = os.path.join(tmp, "x.nef")
    open(bad, "wb").write(b"not a raw file at all" * 10)
    r = run("info", bad, os.path.join(tmp, "b.json"), os.path.join(tmp, "bt"))
    check("not a RAW file: exit 2 and one short line on stderr", r.returncode == 2 and len(r.stderr.strip().splitlines()) == 1, r.stderr)
    print("\nRESULT: %d passed, %d failed" % (P, F))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
