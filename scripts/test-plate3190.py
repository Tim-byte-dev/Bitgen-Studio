#!/usr/bin/env python3
"""3.190.0: 🎨 Repaint through the shot (scripts/plate_carry.py - Tim's Ripple workflow per chunk) and 🌊 Fluid FX
(scripts/fluid_make.py - the control video, scripts/plate_graph.build_fluid) end to end with a FAKE ComfyUI
(comfy_client / comfy_progress swapped in sys.modules), + their pure parts."""
import io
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
ch = PG.carry_chunks(250)
check(ch == [(0, 120, 121), (119, 120, 121), (238, 12, 17)], f"carry chunks {ch}")
check(all(r >= k + 1 and r % 8 == 1 for _, k, r in PG.carry_chunks(1000)), "each render holds the still + the kept frames")
check([PG.fluid_key_frame(w, 121) for w in ("start", "middle", "end")] == [0, 57, 120], "the fluid keyframes on the grid")
check(PG.fluid_key_frame("middle", 49) == 25 and PG.fluid_key_frame(100, 121) == 97, "the grid point nearest")
check(PG.fluid_prompt("") == "ainvfxfluid, smoke plume" and PG.fluid_prompt("AINVFXFLUID, fire") == "ainvfxfluid, fire", "the trigger once")
g = PG.build_fluid({"control": "c.mp4", "width": 960, "height": 512, "frames": 121, "seed": 3})
links = [x for v in g.values() for x in v["inputs"].values() if isinstance(x, list) and len(x) == 2 and isinstance(x[0], str)]
check(all(x[0] in g for x in links), "fluid links resolve")
check(g["8"]["class_type"] == "LTXICLoRALoaderModelOnly" and g["17"]["inputs"]["latent_downscale_factor"] == ["8", 1], "the IC-LoRA loader's downscale factor feeds the guide")
check(g["20"]["inputs"]["model"] == ["8", 0] and g["13"]["inputs"]["text"].startswith("ainvfxfluid, "), "the LoRA model + the trigger")
for bad in ({"width": 960, "height": 544}, {"width": 960, "height": 512, "frames": 120}):
    try:
        PG.build_fluid({"control": "c", "frames": 121, **bad})
        check(False, f"refused {bad}")
    except ValueError:
        check(True, "")

if not shutil.which("ffmpeg"):
    print("skip e2e: no ffmpeg")
    print(f"test-plate3190: {ok} ok, {fail} failed")
    sys.exit(1 if fail else 0)

import numpy as np  # noqa: E402
import scene_io as sio  # noqa: E402

T = tempfile.mkdtemp(prefix="t-plate3190-")
seen = {"graphs": [], "uploads": []}
cc = types.ModuleType("comfy_client")


class ComfyError(Exception):
    pass


cc.ComfyError = ComfyError
cc.base_url = lambda cfg: "http://fake"
cc.preflight = lambda base: None
LISTS = {"UNETLoader": ("unet_name", [PG.UNET]), "CLIPLoader": ("clip_name", [PG.CLIP]), "VAELoader": ("vae_name", [PG.VVAE, PG.AVAE]),
         "VAELoaderKJ": ("vae_name", [PG.VVAE, PG.AVAE]), "LoraLoaderModelOnly": ("lora_name", ["LTX25_Ripple_v11.safetensors"]),
         "LTXICLoRALoaderModelOnly": ("lora_name", ["fx/ainvfx-fluid.safetensors"])}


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
cc.download = lambda base, it, dst: shutil.copy(it["_path"], dst)
cp = types.ModuleType("comfy_progress")
RENDER = {"colour": "0xD02020", "n": 121}


def run(c, base, graph, say, label=""):
    seen["graphs"].append(graph)
    outp = os.path.join(T, f"render{len(seen['graphs'])}.mp4")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=c={RENDER['colour']}:s=320x192:r=24",
                    "-frames:v", str(RENDER["n"]), "-c:v", "libx264", "-pix_fmt", "yuv420p", outp], check=True)
    say("[comfy] step 3/8")
    return "pid", {"99": {"gifs": [{"filename": "x_00001.mp4", "subfolder": "", "type": "output", "_path": outp}]}}


cp.run = run
sys.modules["comfy_client"], sys.modules["comfy_progress"] = cc, cp


def go(mod, job):
    jf = os.path.join(T, "job.json")
    json.dump(job, open(jf, "w"))
    buf, old = io.StringIO(), sys.stdout
    sys.argv = ["x.py", jf]
    sys.stdout = buf
    err = ""
    try:
        mod.main()
    except SystemExit as e:
        err = str(e.code)
    finally:
        sys.stdout = old
    lines = [json.loads(x) for x in buf.getvalue().splitlines() if x.startswith("{")]
    return err, lines, [x for x in lines if x.get("ok")]


src = os.path.join(T, "shot.mp4")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=gray:s=320x180:r=30:d=6", "-f", "lavfi",
                "-i", "sine=f=440:d=6", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src], check=True)
f1 = os.path.join(T, "paint1.png")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=red:s=320x180", "-frames:v", "1", f1], check=True)
hole = os.path.join(T, "hole.mp4")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=black:s=320x180:r=30:d=6",
                "-vf", "drawbox=x=120:y=60:w=80:h=60:color=white:t=fill", "-c:v", "libx264", "-pix_fmt", "yuv420p", hole], check=True)
WF = os.path.join(os.path.dirname(HERE), "comfy_workflows", "LTX_Ripple_FFAF_Edit_v11_api.json")
import plate_carry  # noqa: E402

red = lambda f: float(f[..., 0].mean()) - float(f[..., 1].mean())  # noqa: E731
for where in ("frame", "cut"):
    seen["graphs"].clear()
    out = os.path.join(T, f"shot_paint_{where}.mp4")
    err, lines, end = go(plate_carry, {"input": src, "output": out, "from": 0.5, "to": 5.8, "frame1": {"file": f1}, "where": where,
                                       "hole": {"file": hole, "kind": "grey", "t0": 0} if where == "cut" else None, "grow": 0, "feather": 0,
                                       "workflow": WF, "ltx": {"prompt": "warm light", "short": 544, "seed": 4, "strength": 1.2, "config": {}}})
    check(not err and end, f"{where}: the repaint finished {err}")
    check(len(seen["graphs"]) == 2, f"{where}: 5.3 s = 2 Ripple chunks ({len(seen['graphs'])})")
    if len(seen["graphs"]) == 2:
        imgs = [v["inputs"].get("image") for gr in seen["graphs"] for v in gr.values() if v.get("class_type") == "LoadImage"]
        check(any(str(i).startswith("up_paint1") for i in imgs) and any(str(i).startswith("up_frame1_1") for i in imgs), f"{where}: frame 1, then the chunk before's last frame {imgs}")
        loras = [v["inputs"].get("lora_name") for v in seen["graphs"][0].values() if v.get("class_type") == "LoraLoaderModelOnly"]
        check(loras == ["LTX25_Ripple_v11.safetensors"], f"{where}: the Ripple LoRA as listed {loras}")
    if end:
        P = sio.probe(out)
        check(abs(P["fps"] - 30) < 0.1 and abs(P["dur"] - 6) < 0.15, f"{where}: the clip's own fps + length")
        fr = {i: f for i, f in sio.frames(out, 0, 6, 320, 180, "rgb24") if i in (8, 60, 150, 177)}
        mid = lambda f: f[85:95, 155:165]  # noqa: E731
        edge = lambda f: f[5:15, 5:15]  # noqa: E731
        check(abs(red(mid(fr[8]))) < 12 and abs(red(mid(fr[177]))) < 12, f"{where}: outside the range untouched")
        check(red(mid(fr[60])) > 60 and red(mid(fr[150])) > 60, f"{where}: the range repainted (the hole / the frame)")
        check((red(edge(fr[60])) > 60) == (where == "frame"), f"{where}: the frame's edge {'repainted' if where == 'frame' else 'kept'}")

# ---- fluid
import fluid_make  # noqa: E402
k1 = os.path.join(T, "key_start.png")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "color=c=black:s=480x256", "-vf",
                "drawbox=x=200:y=100:w=80:h=60:color=0xC0C0C0:t=fill", "-frames:v", "1", k1], check=True)
seen["graphs"].clear()
seen["uploads"].clear()
RENDER.update(colour="0x808080", n=49)
out = os.path.join(T, "fluid_x.mp4")
err, lines, end = go(fluid_make, {"output": out, "width": 960, "height": 512, "frames": 49, "keys": [{"file": k1, "frame": 0}, {"file": k1, "frame": 48}],
                                  "prompt": "smoke plume", "seed": 9, "config": {}})
check(not err and end and os.path.exists(out), f"the fluid finished {err}")
if end:
    check(end[0]["keys"] == [0, 48] and end[0]["seed"] == 9, "the end line")
    gr = seen["graphs"][0]
    check(gr["8"]["inputs"]["lora_name"] == "fx/ainvfx-fluid.safetensors", "ainvfx-fluid as ComfyUI lists it")
    ctl = [p for p in seen["uploads"] if p.endswith("fluid_control.mp4")]
    check(len(ctl) == 1, "the control video uploaded")
    cf = dict(sio.frames(os.path.join(T, "up_fluid_control.mp4"), 0, 3, 960, 512, "rgb24"))
    check(len(cf) == 49, f"the control video has 49 frames ({len(cf)})")
    check(abs(int(cf[0][220:300, 420:540].mean()) - 192) < 4 and int(cf[0][10:40, 10:40].max()) < 3, "frame 0 = the key, exact (light grey on black)")
    check(int(cf[5].max()) < 3 and abs(int(cf[48][220:300, 420:540].mean()) - 192) < 4, "black between, the key again on the last")
    P = sio.probe(out)
    check(abs(P["dur"] - 49 / 24.0) < 0.1, "the fluid's length")
err, _, _ = go(fluid_make, {"output": out, "width": 960, "height": 512, "frames": 49, "keys": [{"file": k1, "frame": 5}], "config": {}})
check("8-frame" in err or "frame 0, 1, 9" in err, f"off the grid refused: {err}")
shutil.rmtree(T, ignore_errors=True)
print(f"test-plate3190: {ok} ok, {fail} failed")
sys.exit(1 if fail else 0)
