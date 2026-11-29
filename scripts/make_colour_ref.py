#!/usr/bin/env python3
"""bitGen Studio - scripts/make_colour_ref.py (3.41.0): the REFERENCE values static/colourmgmt.js is held to.

OpenColorIO 2.6 (pip install opencolorio - in a test sandbox, never shipped with bitGen) is asked, through its built-in
ACES 2.0 studio config, for:
  inputs : code values -> ACES2065-1 linear, for every camera input bitGen offers
  cct    : ACEScg linear -> ACEScct
  output : ACES2065-1 linear -> the display code values of "ACES 2.0 - SDR 100 nits (Rec.709)" on the Rec.1886 Rec.709
           and the sRGB displays
and writes scripts/fixtures/colour-ref-34100.json. scripts/test-colour-34100.js compares bitGen's maths with it.

  python3 scripts/make_colour_ref.py            (run again only when an input or the output transform changes)
"""
import json
import os
import random

import PyOpenColorIO as O

CFG = "studio-config-v4.0.0_aces-v2.0_ocio-v2.5"
CFG_NEW = "studio-config-v5.0.0_aces-v2.1_ocio-v2.6"   # Apple Log 2 is only in this one
INPUTS = {
    "rec709": "Camera Rec.709", "srgb": "sRGB Encoded Rec.709 (sRGB)", "applelog": "Apple Log", "applelog2": "Apple Log 2",
    "logc3": "ARRI LogC3 (EI800)", "logc4": "ARRI LogC4", "bmdfilm5": "BMDFilm WideGamut Gen5",
    "davinci": "DaVinci Intermediate WideGamut", "clog2": "CanonLog2 CinemaGamut D55", "clog3": "CanonLog3 CinemaGamut D55",
    "dlog": "D-Log D-Gamut", "vlog": "V-Log V-Gamut", "log3g10": "Log3G10 REDWideGamutRGB", "slog3": "S-Log3 S-Gamut3",
    "slog3c": "S-Log3 S-Gamut3.Cine", "slog3v": "S-Log3 Venice S-Gamut3", "slog3vc": "S-Log3 Venice S-Gamut3.Cine",
}


def run(proc, rows):
    cpu = proc.getDefaultCPUProcessor()
    return [[round(float(v), 7) for v in cpu.applyRGB([float(x) for x in r])] for r in rows]


def main():
    cfg = O.Config.CreateFromBuiltinConfig(CFG)
    new = O.Config.CreateFromBuiltinConfig(CFG_NEW)
    rnd = random.Random(34100)
    greys = [[v / 20, v / 20, v / 20] for v in range(21)]
    colours = [[rnd.random(), rnd.random(), rnd.random()] for _ in range(24)]
    codes = greys + colours
    out = {"ocio": O.__version__, "config": CFG, "inputs": {}, "codes": codes}
    for k, name in INPUTS.items():
        c = new if k == "applelog2" else cfg
        out["inputs"][k] = run(c.getProcessor(name, "ACES2065-1"), codes)
    lin = [[2 ** (e / 2) * 0.18] * 3 for e in range(-20, 13)] + [[rnd.uniform(-0.01, 4)] * 1 + [rnd.uniform(-0.01, 4), rnd.uniform(-0.01, 4)] for _ in range(16)]
    out["cct"] = {"lin": lin, "out": run(cfg.getProcessor("ACEScg", "ACEScct"), lin)}
    # the output: greys over 14 stops, the cube's corners and edges at three levels, and scattered colours (AP0 linear)
    ap0 = [[0.18 * 2 ** (e / 2)] * 3 for e in range(-16, 13)]
    for lvl in (0.05, 0.18, 1.0, 6.0):
        for r in (0, 0.5, 1):
            for g in (0, 0.5, 1):
                for b in (0, 0.5, 1):
                    if r or g or b:
                        ap0.append([r * lvl, g * lvl, b * lvl])
    ap0 += [[rnd.uniform(0, 3) ** 2, rnd.uniform(0, 3) ** 2, rnd.uniform(0, 3) ** 2] for _ in range(60)]
    view = "ACES 2.0 - SDR 100 nits (Rec.709)"
    res = {"ap0": ap0}
    for key, disp in (("rec709", "Rec.1886 Rec.709 - Display"), ("srgb", "sRGB - Display")):
        t = O.DisplayViewTransform(src="ACES2065-1", display=disp, view=view)
        res[key] = run(cfg.getProcessor(t), ap0)
    out["output"] = res
    dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "colour-ref-34100.json")
    with open(dst, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print("wrote", dst, os.path.getsize(dst), "bytes")


if __name__ == "__main__":
    main()
