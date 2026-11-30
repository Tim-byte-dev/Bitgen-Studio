#!/usr/bin/env python3
"""bitGen Studio 3.69.0 - a tiny glTF binary (.glb) for the tests (scripts/test-ie36900-ui.js): a box 2 x 1 x 0.5 with
its FRONT (+Z) face red and every other face grey (unlit-looking flat colours, no textures), so a turn of the model is
easy to see in pixels. struct only.

    python3 scripts/make_testglb.py out.glb
"""
import json
import struct
import sys


def box_faces(sx, sy, sz):
    x, y, z = sx / 2, sy / 2, sz / 2
    # (normal, 4 corners counter-clockwise seen from outside)
    return [
        ((0, 0, 1), [(-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]),
        ((0, 0, -1), [(x, -y, -z), (-x, -y, -z), (-x, y, -z), (x, y, -z)]),
        ((1, 0, 0), [(x, -y, z), (x, -y, -z), (x, y, -z), (x, y, z)]),
        ((-1, 0, 0), [(-x, -y, -z), (-x, -y, z), (-x, y, z), (-x, y, -z)]),
        ((0, 1, 0), [(-x, y, z), (x, y, z), (x, y, -z), (-x, y, -z)]),
        ((0, -1, 0), [(-x, -y, -z), (x, -y, -z), (x, -y, z), (-x, -y, z)]),
    ]


def build(out):
    faces = box_faces(2.0, 1.0, 0.5)
    groups = [faces[:1], faces[1:]]           # primitive 0: the front (red), primitive 1: the rest (grey)
    bin_ = b""
    views, accs, prims = [], [], []
    for gi, fs in enumerate(groups):
        pos, nor, idx = [], [], []
        for n, quad in fs:
            b = len(pos)
            pos += quad
            nor += [n] * 4
            idx += [b, b + 1, b + 2, b, b + 2, b + 3]
        pb = b"".join(struct.pack("<3f", *p) for p in pos)
        nb = b"".join(struct.pack("<3f", *v) for v in nor)
        ib = b"".join(struct.pack("<H", i) for i in idx)
        ib += b"\0" * ((4 - len(ib) % 4) % 4)
        for data, target in ((pb, 34962), (nb, 34962), (ib, 34963)):
            views.append({"buffer": 0, "byteOffset": len(bin_), "byteLength": len(data), "target": target})
            bin_ += data
        mn = [min(p[k] for p in pos) for k in range(3)]
        mx = [max(p[k] for p in pos) for k in range(3)]
        v0 = len(views) - 3
        accs.append({"bufferView": v0, "componentType": 5126, "count": len(pos), "type": "VEC3", "min": mn, "max": mx})
        accs.append({"bufferView": v0 + 1, "componentType": 5126, "count": len(nor), "type": "VEC3"})
        accs.append({"bufferView": v0 + 2, "componentType": 5123, "count": len(idx), "type": "SCALAR"})
        a0 = len(accs) - 3
        prims.append({"attributes": {"POSITION": a0, "NORMAL": a0 + 1}, "indices": a0 + 2, "material": gi})
    mats = [{"name": "front", "pbrMetallicRoughness": {"baseColorFactor": [1, 0, 0, 1], "metallicFactor": 0, "roughnessFactor": 1}, "emissiveFactor": [0.6, 0, 0]},
            {"name": "body", "pbrMetallicRoughness": {"baseColorFactor": [0.5, 0.5, 0.5, 1], "metallicFactor": 0, "roughnessFactor": 1}}]
    gltf = {"asset": {"version": "2.0", "generator": "bitGen test"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}],
            "meshes": [{"primitives": prims}], "materials": mats, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(bin_)}]}
    js = json.dumps(gltf, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    body = struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(bin_), 0x004E4942) + bin_
    with open(out, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body)


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "testbox.glb")
