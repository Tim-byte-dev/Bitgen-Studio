#!/usr/bin/env python3
"""3.189.0 🧽 AI plate: scripts/plate_graph.py (pure) + scripts/plate_fill.py end to end with a fake ComfyUI
(comfy_client / comfy_progress swapped in sys.modules: the "render" paints the chunk green) - the chunks join, the
hole is filled with the render, the rest of the frame stays, the clip keeps its length, fps and sound."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import types

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import plate_graph as PG  # noqa: E402

ok = fail = 0


def check(cond, what):
    global ok, fail
    if cond:
        ok += 1
    else:
        fail += 1
        print("FAIL", what)


# ---- pure
check(PG.pad81(1) == 9 and PG.pad81(9) == 9 and PG.pad81(10) == 17 and PG.pad81(121) == 121 and PG.pad81(500) == 121, "pad81")
ch = PG.chunks(300)
check(ch[0][0] == 0 and all(c[1] <= 121 and c[2] % 8 == 1 and c[2] >= c[1] for c in ch), "chunks fit 8k+1")
check(all(ch[i + 1][0] == ch[i][0] + ch[i][1] - 1 for i in range(len(ch) - 1)), "each chunk starts on the last frame of the one before")
check(ch[-1][0] + ch[-1][1] == 300, "the chunks cover the range")
check(PG.chunks(50) == [(0, 50, 57)], "one short chunk")
w, h = PG.size(1920, 1080, 544)
check(w % 32 == 0 and h % 32 == 0 and h == 544 and abs(w / h - 16 / 9) < 0.03, f"size {w}x{h}")
w2, h2 = PG.size(1080, 1920, 704)
check(w2 == 704 and h2 % 32 == 0, f"portrait size {w2}x{h2}")
a = PG.cut_args("in.mp4", "out.mp4", 2.5, 57, 960, 544)
check("-frames:v" in a and a[a.index("-frames:v") + 1] == "57" and "-an" in a and "scale=960:544" in a[a.index("-vf") + 1], "cut args")
try:
    PG.build({"video": "v", "mask": "m", "width": 961, "height": 544, "frames": 57})
    check(False, "a size off the grid is refused")
except ValueError:
    check(True, "")
try:
    PG.build({"video": "v", "mask": "m", "width": 960, "height": 544, "frames": 56})
    check(False, "8k+1 enforced")
except ValueError:
    check(True, "")


def links_ok(g):
    for nid, v in g.items():
        for k, x in v["inputs"].items():
            if isinstance(x, list) and len(x) == 2 and isinstance(x[0], str):
                if x[0] not in g:
                    return f"{nid}.{k} -> {x[0]} missing"
    return ""


g = PG.build({"video": "v.mp4", "mask": "m.mp4", "width": 960, "height": 544, "frames": 57, "seed": 5, "grow": 3})
check(links_ok(g) == "", "every link resolves " + links_ok(g))
cts = [v["class_type"] for v in g.values()]
check("LTXVImgToVideoInplace" not in cts and "LoadImage" not in cts, "no frame 1 -> no image node")
check(g["34"]["inputs"]["latent"] == ["30", 0], "the empty latent goes to the guide")
check(g["21"]["inputs"]["lora_name"] == PG.LORA and g["21"]["inputs"]["strength_model"] == 1.0, "the in-outpainting LoRA @1")
check(g["7"]["inputs"]["expand"] == 3 and g["9"]["inputs"]["scale_by"] == 0.03125, "grow + the 32 px grid")
check(g["16"]["class_type"] == "LTXVInpaintPreprocess" and g["34"]["inputs"]["image"] == ["16", 0], "the inpaint guide")
check(g["44"]["inputs"]["samples"] == ["43", 2] and g["45"]["inputs"]["images"] == ["44", 0], "crop guides -> decode -> combine")
check(g["1"]["inputs"]["frame_load_cap"] == 57 and g["3"]["inputs"]["frame_load_cap"] == 57, "both videos load the chunk")
g2 = PG.build({"video": "v.mp4", "mask": "m.mp4", "width": 960, "height": 544, "frames": 57, "hero": "f1.png", "hero_strength": 0.85})
check(links_ok(g2) == "" and g2["33"]["inputs"]["strength"] == 0.85 and g2["34"]["inputs"]["latent"] == ["33", 0], "frame 1 in place")
check(PG.ring_shift([100, 100, 100], [90, 150, 100]) == [10.0, -24.0, 0.0], "colour shift clamped")
check(set(PG.MODELS) == {"UNETLoader", "VAELoader", "CLIPLoader"}, "the loaders matched")

# ---- end to end with a fake ComfyUI
if not shutil.which("ffmpeg"):
    print("skip e2e: no ffmpeg")
else:
    import numpy as np
    import scene_io as sio
    T = tempfile.mkdtemp(prefix="t-plate-")
    src = os.path.join(T, "shot.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=gray:s=320x180:r=30:d=6", "-f", "lavfi",
                    "-i", "sine=f=440:d=6", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src], check=True)
    # the hole: a white box in the middle of a grey mask video (the ✒ masks' bake), from 1 s
    hole = os.path.join(T, "hole.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=black:s=320x180:r=30:d=6",
                    "-vf", "drawbox=x=120:y=60:w=80:h=60:color=white:t=fill", "-c:v", "libx264", "-pix_fmt", "yuv420p", hole], check=True)
    seen = {"uploads": [], "graphs": [], "steps": 0}
    cc = types.ModuleType("comfy_client")

    class ComfyError(Exception):
        pass
    cc.ComfyError = ComfyError
    cc.base_url = lambda cfg: "http://fake"
    cc.preflight = lambda base: None
    LISTS = {"UNETLoader": ("unet_name", ["sub/" + PG.UNET]), "CLIPLoader": ("clip_name", [PG.CLIP]),
             "VAELoader": ("vae_name", [PG.VVAE, PG.AVAE]), "LoraLoaderModelOnly": ("lora_name", ["ltx/" + PG.LORA])}

    def object_info(base, ct):
        if ct in LISTS:
            k, ls = LISTS[ct]
            return {ct: {"input": {"required": {k: [ls]}}}}
        return {ct: {"input": {"required": {}}}}
    cc.object_info = object_info

    def upload_image(base, p):
        seen["uploads"].append(p)
        dst = os.path.join(T, "up_" + os.path.basename(p))
        shutil.copy(p, dst)
        return os.path.basename(dst)
    cc.upload_image = upload_image
    cc.canonicalise_combos = lambda base, g: []
    cc.clear_before_gen = lambda base, cfg, say, g=None: False

    def download(base, it, dst):
        shutil.copy(it["_path"], dst)
    cc.download = download
    cp = types.ModuleType("comfy_progress")

    def run(c, base, graph, say, label=""):
        seen["graphs"].append(graph)
        N = graph["1"]["inputs"]["frame_load_cap"]
        W, H = graph["30"]["inputs"]["width"], graph["30"]["inputs"]["height"]
        check(os.path.exists(os.path.join(T, graph["1"]["inputs"]["video"])), "the plate was uploaded")
        outp = os.path.join(T, f"render{len(seen['graphs'])}.mp4")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=c=0x20C020:s={W}x{H}:r=24",
                        "-frames:v", str(N), "-c:v", "libx264", "-pix_fmt", "yuv420p", outp], check=True)
        say("[comfy] step 4/8 — SamplerCustomAdvanced")
        seen["steps"] += 1
        return "pid", {"45": {"gifs": [{"filename": "clean_00001.mp4", "subfolder": "", "type": "output", "_path": outp}]}}
    cp.run = run
    sys.modules["comfy_client"], sys.modules["comfy_progress"] = cc, cp
    import plate_fill
    out = os.path.join(T, "shot_fill.mp4")
    ref = os.path.join(T, "frame1.png")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=green:s=320x180", "-frames:v", "1", ref], check=True)
    jf = os.path.join(T, "job.json")
    json.dump({"input": src, "output": out, "from": 0.5, "to": 5.6, "hole": {"file": hole, "kind": "grey", "t0": 0},
               "grow": 2, "feather": 2, "ref": {"file": ref, "t": 0.5},
               "ltx": {"prompt": "", "short": 544, "seed": 7, "config": {}}}, open(jf, "w"))
    import io
    buf, old = io.StringIO(), sys.stdout
    sys.argv = ["plate_fill.py", jf]
    sys.stdout = buf
    err = ""
    try:
        plate_fill.main()
    except SystemExit as e:
        err = str(e.code)
    finally:
        sys.stdout = old
    lines = [json.loads(x) for x in buf.getvalue().splitlines() if x.startswith("{")]
    end = [x for x in lines if x.get("ok")]
    check(not err and end, "the plate finished " + err)
    check(any("chunk" in str(x.get("stage")) for x in lines) and any(0.03 < (x.get("p") or 0) < 0.84 for x in lines), "progress lines")
    check(len(seen["graphs"]) == 2, f"5.1 s at 24 fps = 2 chunks ({len(seen['graphs'])})")
    if len(seen["graphs"]) == 2:
        g1, g2 = seen["graphs"]
        check(g1["31"]["inputs"]["image"].startswith("up_frame1") and g1["33"]["inputs"]["strength"] == 0.7, "chunk 1's frame 1 = the painted frame")
        check(g2["31"]["inputs"]["image"].startswith("up_frame1_1") and g2["33"]["inputs"]["strength"] == 0.85, "chunk 2's frame 1 = chunk 1's last frame")
        check(g1["20"]["inputs"]["unet_name"] == "sub/" + PG.UNET and g1["21"]["inputs"]["lora_name"] == "ltx/" + PG.LORA, "names as this ComfyUI lists them")
        check(g1["36"]["inputs"]["noise_seed"] == 7 and g2["36"]["inputs"]["noise_seed"] == 8, "the seed per chunk")
    if end:
        e = end[0]
        check(e["chunks"] == 2 and e["seed"] == 7, "the end line")
        P = sio.probe(out)
        check(abs(P["fps"] - 30) < 0.1 and abs(P["dur"] - 6) < 0.15 and (P["w"], P["h"]) == (320, 180), f"the clip's own size, fps, length {P}")
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type", "-of", "csv=p=0", out], capture_output=True, text=True)
        check("audio" in r.stdout, "the sound kept")
        fr = {i: f for i, f in sio.frames(out, 0, 6, 320, 180, "rgb24") if i in (8, 60, 120, 172)}
        mid = lambda f: f[85:95, 155:165].mean(0).mean(0)  # noqa: E731
        edge = lambda f: f[5:15, 5:15].mean(0).mean(0)  # noqa: E731
        check(abs(float(mid(fr[8])[1]) - float(mid(fr[8])[0])) < 12, "before the range: untouched")
        for k in (60, 120):
            m = mid(fr[k])
            check(m[1] > m[0] + 40, f"frame {k}: the hole is filled from the render {m}")
            check(abs(float(edge(fr[k])[1]) - float(edge(fr[k])[0])) < 12, f"frame {k}: outside the hole untouched")
        check(abs(float(mid(fr[172])[1]) - float(mid(fr[172])[0])) < 12, "after the range: untouched")
    shutil.rmtree(T, ignore_errors=True)

print(f"test-plate: {ok} ok, {fail} failed")
sys.exit(1 if fail else 0)
