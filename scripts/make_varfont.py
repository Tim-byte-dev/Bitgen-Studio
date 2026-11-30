#!/usr/bin/env python3
"""bitGen Studio 3.66.0 - a small VARIABLE FONT for the tests (scripts/test-ie36600*.js): family "Bitgen Var Test",
axes wght 100-900 (default 400: the stems), wdth 50-200 (default 100: the letters' width and advance) and a font's own
axis BLOB 0-100 (default 0: the counter grows down - ink only), named instances Light / Regular / Bold / Condensed /
Wide Bold. Every letter A-Z a-z 0-9 is the same box glyph (outer square, one counter) so ink and widths are easy to
measure. Needs fontTools (pip install fonttools).

    python3 scripts/make_varfont.py out.ttf
"""
import sys

from fontTools.designspaceLib import AxisDescriptor, DesignSpaceDocument, InstanceDescriptor, SourceDescriptor
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools import varLib

FAMILY = "Bitgen Var Test"
CHARS = [chr(c) for c in range(0x41, 0x5B)] + [chr(c) for c in range(0x61, 0x7B)] + [chr(c) for c in range(0x30, 0x3A)]


def box(stem, width, blob):
    p = TTGlyphPen(None)
    w, h = width, 700
    p.moveTo((40, 0)); p.lineTo((40, h)); p.lineTo((40 + w, h)); p.lineTo((40 + w, 0)); p.closePath()      # outer (clockwise)
    top = h - stem - blob * 2
    p.moveTo((40 + stem, stem)); p.lineTo((40 + w - stem, stem)); p.lineTo((40 + w - stem, top)); p.lineTo((40 + stem, top)); p.closePath()
    return p.glyph()


def master(stem, width, blob):
    names = [".notdef", "space"] + ["g%d" % ord(c) for c in CHARS]
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap({0x20: "space", **{ord(c): "g%d" % ord(c) for c in CHARS}})
    glyphs = {".notdef": box(60, 400, 0), "space": TTGlyphPen(None).glyph()}
    for c in CHARS:
        glyphs["g%d" % ord(c)] = box(stem, width, blob)
    fb.setupGlyf(glyphs)
    adv = width + 80
    fb.setupHorizontalMetrics({n: ((adv if n.startswith("g") else 480 if n == ".notdef" else 250), 40 if n != "space" else 0) for n in names})
    fb.setupHorizontalHeader(ascent=800, descent=-200)
    fb.setupNameTable({"familyName": FAMILY, "styleName": "Regular"})
    fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200, usWeightClass=400)
    fb.setupPost()
    return fb.font


def build(out):
    ds = DesignSpaceDocument()
    for tag, name, lo, df, hi in (("wght", "Weight", 100, 400, 900), ("wdth", "Width", 50, 100, 200), ("BLOB", "Blob", 0, 100, 100)):
        a = AxisDescriptor(); a.tag, a.name, a.minimum, a.default, a.maximum = tag, name, lo, df if tag != "BLOB" else 0, hi
        ds.addAxis(a)
    def src(loc, stem, width, blob, default=False):
        s = SourceDescriptor(); s.font = master(stem, width, blob); s.location = loc; s.familyName = FAMILY
        if default: s.copyInfo = True
        ds.addSource(s)
    src({"Weight": 400, "Width": 100, "Blob": 0}, 80, 500, 0, True)
    src({"Weight": 100, "Width": 100, "Blob": 0}, 20, 500, 0)
    src({"Weight": 900, "Width": 100, "Blob": 0}, 200, 500, 0)
    src({"Weight": 400, "Width": 50, "Blob": 0}, 80, 250, 0)
    src({"Weight": 400, "Width": 200, "Blob": 0}, 80, 1000, 0)
    src({"Weight": 400, "Width": 100, "Blob": 100}, 80, 500, 100)
    for style, loc in (("Light", {"Weight": 300, "Width": 100, "Blob": 0}), ("Regular", {"Weight": 400, "Width": 100, "Blob": 0}),
                       ("Bold", {"Weight": 700, "Width": 100, "Blob": 0}), ("Condensed", {"Weight": 400, "Width": 50, "Blob": 0}),
                       ("Wide Bold", {"Weight": 700, "Width": 200, "Blob": 0})):
        i = InstanceDescriptor(); i.familyName = FAMILY; i.styleName = style; i.location = loc
        ds.addInstance(i)
    vf, _, _ = varLib.build(ds)
    vf.save(out)


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "BitgenVarTest.ttf")
