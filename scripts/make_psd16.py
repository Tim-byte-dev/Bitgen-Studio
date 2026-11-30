"""bitGen Studio — scripts/make_psd16.py (3.65.0): a small 16-bit RGB PSD with one layer, for the tests (scripts/test-ie35800-ui.js).
The layer is a grey ramp whose 16-bit values fall between the 8-bit steps (from 100.0 to 120.0 in 8-bit units).
    python3 scripts/make_psd16.py <out.psd> [width] [height]"""
import struct
import sys


def ramp(w, h):
    return [[round((100 + 20 * x / (w - 1)) * 257) for x in range(w)] for _ in range(h)]


def make(path, w=128, h=8):
    R = ramp(w, h)
    plane = b"".join(struct.pack(">%dH" % w, *row) for row in R)
    alpha = struct.pack(">H", 65535) * (w * h)
    chans = [(-1, alpha), (0, plane), (1, plane), (2, plane)]
    name = b"Ramp"
    pas = bytes([len(name)]) + name
    pas += b"\0" * ((4 - len(pas) % 4) % 4)
    extra = struct.pack(">I", 0) + struct.pack(">I", 0) + pas
    rec = struct.pack(">iiii", 0, 0, h, w) + struct.pack(">H", len(chans))
    for cid, data in chans:
        rec += struct.pack(">hI", cid, 2 + len(data))
    rec += b"8BIMnorm" + bytes([255, 0, 0, 0]) + struct.pack(">I", len(extra)) + extra
    img = b"".join(struct.pack(">H", 0) + data for _, data in chans)
    li = struct.pack(">h", 1) + rec + img
    if len(li) % 2:
        li += b"\0"
    lmi = struct.pack(">I", len(li)) + li + struct.pack(">I", 0)
    out = b"8BPS" + struct.pack(">H", 1) + b"\0" * 6 + struct.pack(">HIIHH", 3, h, w, 16, 3)
    out += struct.pack(">I", 0) + struct.pack(">I", 0) + struct.pack(">I", len(lmi)) + lmi
    out += struct.pack(">H", 0) + plane * 3
    open(path, "wb").write(out)


if __name__ == "__main__":
    make(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 128, int(sys.argv[3]) if len(sys.argv) > 3 else 8)
