#!/usr/bin/env python3
"""bitGen Studio 3.541.0 - CARRY ON against a REAL ComfyUI: bitGen's worker (misc/worker.py), bitGen's shipped workflows and bitGen's own nodes;
the MiniMax H3 model is ComfyUI's own class, tiny, with random weights (scripts/fixtures/tinyh3) - so what is held, cut and joined is measured, how
good a film looks is not. By hand, on the processor:  COMFY_DIR=<ComfyUI> COMFY_PY=<its python> python3 scripts/test-carryon541-live.py"""
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COMFY, PY, PORT = os.environ.get("COMFY_DIR", ""), os.environ.get("COMFY_PY", sys.executable), 8197
if not COMFY or not (Path(COMFY) / "main.py").exists():
    print("SKIP: set COMFY_DIR (a ComfyUI folder) and COMFY_PY (its Python)")
    sys.exit(0)
import numpy as np

N = {"p": 0, "f": 0}
T = Path(tempfile.mkdtemp(prefix="bgcarry-"))
W, H = 256, 192


def check(name, ok, got=None):
    N["p" if ok else "f"] += 1
    print(("PASS: " if ok else "FAIL: ") + name + ("" if ok or got is None else f"\n      got {str(got)[:1500]}"))


def pictures(f, w=W, h=H):
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(f), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    return np.frombuffer(r, np.uint8).reshape(-1, h, w, 3).astype(int)


def sound(f):
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(f), "-f", "f32le", "-ac", "1", "-ar", "32000", "-"], capture_output=True).stdout
    return np.frombuffer(r, np.float32)


def through_vae(x):
    """what the stand-in VAE makes of these frames: 16x16 blocks, groups of 1 + 4 + 4 + 4 + 4"""
    out, f, k = [], 0, 0
    b = x.reshape(len(x), x.shape[1] // 16, 16, x.shape[2] // 16, 16, 3).mean((2, 4))
    while f < len(b):
        g = (1, 4, 4, 4, 4)[k % 5]
        out += [b[f:f + g].mean(0)] * len(b[f:f + g])
        f, k = f + g, k + 1
    return np.array(out)


def blocks(x):
    return x.reshape(len(x), x.shape[1] // 16, 16, x.shape[2] // 16, 16, 3).mean((2, 4))


def workflow(name):
    g = {k: v for k, v in json.loads((ROOT / "comfy_workflows" / name).read_text(encoding="utf-8")).items() if not k.startswith("_")}
    for v in g.values():
        c, i = v["class_type"], v["inputs"]
        if c == "UNETLoader":
            i["unet_name"] = "tiny_h3.safetensors"
        elif c == "CLIPLoader":
            v.update(class_type="TinyWords", inputs={"name": "x"})
        elif c == "VAELoader":
            v.update(class_type="TinySound" if "audio" in i["vae_name"] else "TinyPictures", inputs={"name": "x"})
    f = T / ("wf_" + name)
    f.write_text(json.dumps(g), encoding="utf-8")
    return str(f)


def render(name, wf, frames, mode="t2va", refs=(), comfy=None, w=W, h=H, **kw):
    d = T / name
    (d / "out").mkdir(parents=True)
    params = dict({"mode": mode, "prompt": "a man walks along the beach", "video_style": {"name": "t", "kind": "video", "workflow": wf, "workflows": {}}, "width": w, "height": h,
                   "frames": frames, "steps": 2, "cfg": 1, "seed": 7, "format": "mp4", "pipeline": "auto", "trim_exact": True, "reference_files": [str(x) for x in refs],
                   "raw_master": True, "segment_frames": 362}, **kw)
    (d / "job.json").write_text(json.dumps({"params": params, "app_dir": str(ROOT), "output_dir": str(d / "out"), "raw_dir": str(d / "raw"), "models_dir": str(T),
                                            "config": {"sd_cli": "x", "engine": {"backend": "comfy", "comfy": dict({"url": f"http://127.0.0.1:{PORT}", "workflows": {}}, **(comfy or {}))},
                                                       "models": {}, "flags": {}, "defaults": {}}}))
    r = subprocess.run([sys.executable, str(ROOT / "misc" / "worker.py"), str(d / "job.json")], cwd=d, capture_output=True, text=True, timeout=900)
    m = list((d / "raw").glob("*.avi")) if (d / "raw").exists() else []
    return r.returncode == 0 and len(m) == 1, r.stdout + r.stderr, d, m[0] if m else None


srv = None
try:
    base = T / "base"
    for x in ("custom_nodes", "models/diffusion_models", "input", "output", "temp", "user"):
        (base / x).mkdir(parents=True)
    shutil.copytree(ROOT / "comfy_nodes" / "ComfyUI-bitGen-Studio", base / "custom_nodes" / "ComfyUI-bitGen-Studio", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copytree(ROOT / "scripts" / "fixtures" / "tinyh3", base / "custom_nodes" / "tinyh3", ignore=shutil.ignore_patterns("__pycache__"))
    # the song lock is a pack of somebody else: the same three lines here (the whole sound given, nothing of it made)
    (base / "custom_nodes" / "songlock.py").write_text('''import torch, comfy.nested_tensor
class L:
    INPUT_TYPES = classmethod(lambda c: {"required": {"model": ("MODEL",), "av_latent": ("LATENT",), "audio_vae": ("VAE",), "audio": ("AUDIO",)}})
    RETURN_TYPES = ("MODEL", "LATENT", "AUDIO"); FUNCTION = "go"; CATEGORY = "test"
    def go(self, model, av_latent, audio_vae, audio):
        v, a = av_latent["samples"].unbind()[:2]; z = audio_vae.encode(audio["waveform"][:1].movedim(1, -1))[..., :a.shape[-1]]
        z = torch.nn.functional.pad(z, (0, a.shape[-1] - z.shape[-1])); N = comfy.nested_tensor.NestedTensor
        return (model, dict(av_latent, samples=N((v, z)), noise_mask=N((torch.ones_like(v), torch.zeros_like(z)))), audio)
NODE_CLASS_MAPPINGS = {"MiniMaxH3NativeAudioLock": L}
''')
    (T / "front").mkdir()
    (T / "front" / "index.html").write_text("<html></html>")
    mk = f'''import sys; sys.path.insert(0, {COMFY!r}); sys.argv = ["x", "--cpu"]
import comfy.options; comfy.options.enable_args_parsing()
import torch, comfy.ops, comfy.utils
from comfy.ldm.minimax.model import MiniMaxH3Model
torch.manual_seed(1)
m = MiniMaxH3Model(hidden_size=64, num_layers=2, token_refiner_num_layers=1, num_attention_heads=2, attention_head_dim=32, ffn_hidden_size=64, text_dim=64, timestep_input_dim=32,
                   time_embed_hidden_size=32, time_embed_dim=32, rope_inv_freq_len=4, operations=comfy.ops.disable_weight_init, dtype=torch.float32)
sd = {{k: (torch.randn(v.shape) * 0.15 if v.ndim > 1 else torch.ones(v.shape)) for k, v in m.state_dict().items()}}
sd["rope.inv_freq"] = 1 / (100 ** (torch.arange(4) / 4))
comfy.utils.save_torch_file(sd, {str(base / "models/diffusion_models/tiny_h3.safetensors")!r})'''
    r = subprocess.run([PY, "-c", mk], capture_output=True, text=True, cwd=COMFY)
    assert r.returncode == 0, r.stderr[-2000:]
    words = T / "words.txt"
    log = open(T / "comfy.log", "w")
    srv = subprocess.Popen([PY, "main.py", "--cpu", "--port", str(PORT), "--base-directory", str(base), "--front-end-root", str(T / "front"), "--disable-api-nodes"],
                           cwd=COMFY, stdout=log, stderr=log, env=dict(os.environ, TINYH3_LOG=str(words)))
    for _ in range(120):
        try:
            info = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/api/object_info", timeout=5))
            break
        except OSError:
            time.sleep(1)
    check("a real ComfyUI loads bitGen's three nodes", all(k in info for k in ("BitGenH3KeepEnd", "BitGenH3CarryOn", "BitGenH3TrimStart")))
    for i, c in enumerate(("red", "blue")):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"testsrc2=s={W}x{H}:d=1,drawbox=c={c}:t=20", "-frames:v", "1", str(T / f"r{i}.png")], check=True)
    r0, r1 = T / "r0.png", T / "r1.png"
    song = T / "song.wav"                       # a slow curve: its value says where in the song it is
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "aevalsrc='0.15+0.3*sin(2*PI*t/7)':s=32000:d=60", "-c:a", "pcm_f32le", str(song)], check=True)

    # ---- one long take
    ok, o, d, m = render("long", workflow("fl2va.json"), 420)
    check("a take of 420 frames (17.5 s) in two runs", ok and "held at each start=[0, 39]" in o, o[-3000:])
    a, b, j = pictures(d / "chunk_01.raw.avi"), pictures(d / "chunk_02.raw.avi"), pictures(m)
    check("run 2 opens with the last 39 frames of run 1, the same to the last colour step", abs(a[-39:] - b[:39]).max() <= 1, abs(a[-39:] - b[:39]).max())
    check("then its own frames, not a copy", abs(a[-39:] - b[39:78]).mean() > 5)
    check("the take: run 1 whole, then run 2 from its 40th frame - 420 frames", len(j) == 420 and (j[:len(a)] == a).all() and (j[len(a):] == b[39:39 + 420 - len(a)]).all(), len(j))
    A, B, J = (sound(x) for x in (d / "chunk_01.raw.avi", d / "chunk_02.raw.avi", m))
    at, h = round(len(a) / 24 * 32000), round(39 / 24 * 32000)
    k = slice(at - 40000, at - 3000)
    check("run 2 has run 1's sound under the held part", abs(A[k] - B[k.start - at + h:k.stop - at + h]).max() < .01)
    check("the take's sound: as long as its picture, run 2 in its place", abs(len(J) / 32000 - 17.5) < .002 and abs(J[at + 100:at + 60000] - B[h + 100:h + 60000]).max() < .01)
    check("its own seed for run 2", '"seed":7' in o and '"seed":8' in o)
    LONG = m

    # ---- a song: First with a last picture, 20 s; the scene after it carries on
    ok, o, d, m = render("song1", workflow("MMH3_NativeAudio_MV_fl2va.json"), 480, mode="fl2va", refs=[r0, r1], ref_audios=[str(song)], audio_start=5.0, audio_dur=20.0)
    S = sound(m)
    want = lambda t0, n: 0.15 + 0.3 * np.sin(2 * math.pi * (t0 + np.arange(n) / 32000) / 7)
    e = abs(S - want(5, len(S)))[1000:-1000].max()
    check("a 20 s song scene: its stretch of the song from start to end, right through the join", ok and e < .01, (e, o[-1500:]))
    q = [json.loads(x) for x in words.read_text().splitlines()][-2:]
    check("the closing picture goes to the last run only; run 2 is given the frame its held part begins with", "slots filled: 1/2 image" in o and "slots filled: 2/2 image" in o and [x["pictures"] for x in q] == [1, 2], q)
    ok, o, d2, m2 = render("song2", workflow("MMH3_NativeAudio_MV_fl2va.json"), 240, mode="fl2va", refs=[r0], ref_audios=[str(song)], audio_start=25.0, audio_dur=10.0, carry_from={"file": str(m), "n": 1})
    c, src, S = pictures(d2 / "chunk_01.raw.avi"), pictures(m), sound(m2)
    e = abs(blocks(c[:39]) - through_vae(src[-39:])).max()
    check("the scene after it carries on: made with the end of scene 1 held", ok and "carries on from scene 1" in o and e < 4, (e, o[-1500:]))
    e = abs(S - want(25, len(S)))[1000:-1000].max()
    check("its take: 240 frames of its own, on its own stretch of the song", len(pictures(m2)) == 240 and (pictures(m2) == c[39:279]).all() and e < .01, e)

    # ---- pictures as references, from a frame picked in the middle, longer than one run, a size H3 does not have
    ok, o, d, m = render("refs", workflow("h3_scene_api.json"), 400, mode="ref2va", refs=[r0, r1], w=256, h=180, h3_fit="up", no_song=True, carry_from={"file": str(LONG), "n": 3, "end": 200},
                         prompt="The clip carries straight on from <Picture 1>, without a cut.\nThe clip ends on <Picture 2>.\nShe walks.")
    a, b = pictures(d / "chunk_01.raw.avi", 256, 180), pictures(d / "chunk_02.raw.avi", 256, 180)
    clip = pictures(d / "carry_from.avi")
    e = abs(blocks(a[:39, :176]) - through_vae(clip)[:, :11]).max()
    check("from the frame picked (the 200th), 400 frames, every run with the reference pictures", ok and "up to frame 200" in o and len(pictures(m, 256, 180)) == 400 and o.count("slots filled: 2/2 image") + o.count("slots filled: 2/1 image") >= 2, o[-2500:])
    check("held in both runs, at a size that is cropped back afterwards (256x180)", e < 4 and abs(a[-39:] - b[:39]).max() <= 1, (e, abs(a[-39:] - b[:39]).max()))
    q = [json.loads(x)["prompt"] for x in words.read_text().splitlines()][-2:]
    check("the words of the two runs", "ends on" not in q[0] and "ends on" in q[1], q)

    # ---- FastH3 Omni's own workflow, AnyFlow's
    for f in ("fasth3_omni_r2v.json", "h3_anyflow2_ref2va.json", "h3_singularity_ref2va.json"):
        ok, o, d, m = render("w_" + f[:6], workflow(f), 400, mode="ref2va", refs=[r0], no_song=True, lora_ok=True)
        why = re.findall(r"(?:rror|ERROR|FAILED).*", o)
        if not ok and re.search(r"lora_name|to_gate_compress|gate|anyflow2", o):
            print(f"note: {f} needs its real model files here - its place for the nodes is checked in test-carryon541.py")
            continue
        a, b = pictures(d / "chunk_01.raw.avi"), pictures(d / "chunk_02.raw.avi")
        check(f"{f}: run 2 holds the end of run 1", ok and abs(a[-39:] - b[:39]).max() <= 1, (why[:3], o[-1500:]))

    # ---- when it cannot
    ok, o, d, m = render("off", workflow("fl2va.json"), 420, comfy={"carry_on": False})
    check("switched off in Settings: joined on one frame as before, and said", ok and "join on one frame" in o and "carry on:" not in o, o[-1500:])
    ok, o, d, m = render("short", workflow("fl2va.json"), 200)
    check("a take of one run: nothing changes, nothing said", ok and "carry" not in o and "join on" not in o)
    Path(str(words) + ".oom").write_text("200")
    ok, o, d, m = render("oom", workflow("fl2va.json"), 330, comfy={"chunk_on_oom": True}, carry_from={"file": str(LONG), "n": 1})
    check("out of graphics memory: planned again in shorter runs, still carrying on", ok and "each carrying on from the one before" in o and len(pictures(m)) == 330, o[-2500:])
    Path(str(words) + ".oom").unlink()
    ok, o, d, m = render("gone", workflow("fl2va.json"), 200, carry_from={"file": str(T / "nowhere.avi"), "n": 1})
    check("the take before is gone: the scene is made, and it is said", ok and "not on disk" in o and len(pictures(m)) == 200, o[-1500:])
finally:
    if srv:
        srv.terminate()
        srv.wait(20)
    if N["f"]:
        print("kept:", T)
    else:
        shutil.rmtree(T, ignore_errors=True)
print(f"\nRESULT: {N['p']} passed, {N['f']} failed")
sys.exit(1 if N["f"] else 0)
