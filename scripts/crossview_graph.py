"""bitGen Studio — scripts/crossview_graph.py (3.409.0): 🎥 NEW ANGLE - the pure part (no ComfyUI, no files).

Tim (verbatim): "https://huggingface.co/Cseti/MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1 is this lora worth adding?" ->
"great please add it and add a visual aid to show camera movements".

Cseti's CrossView-Warp LoRA for MiniMax H3 Ref2VA re-shoots a clip from another camera position: the clip goes in as
H3's reference video (<Video 1>), and cseti007's CrossViewWarp node (ComfyUI-CrossViewWarp, Apache-2.0) reprojects it
into the new viewpoint with MoGe-2 geometry - that warp (magenta where the source never saw anything) is anchored at
frame 0 with MiniMax H3 Add Guide, and the LoRA (trigger "crossview", strength 0.8) paints the new view.

The graph (comfy_workflows/h3_crossview_warp.json) is built from verified sources only - ComfyUI's own node schemas
(nodes_minimax_h3.py, nodes_moge.py, nodes_video.py), the CrossViewWarp node's source (v0.11.0) and bitGen's own
ref2va.json - because the LoRA card's example workflow file could not be downloaded here.

    frames_for(seconds)          -> H3's frame count: 17k + 5, MIN_FRAMES..MAX_FRAMES (ValueError when too short)
    size(w, h, short)            -> (W, H) multiples of 32 at the clip's shape
    clean_pose(p)                -> {az, el, dist} clamped to the node's ranges
    zone(az, el)                 -> {az: checked | trained | invented, el: ok | weak}  (the card's coverage)
    keyframes(start, end, n)     -> the node's keyframe JSON (f counted from 1)
    prompt_for(text)             -> "crossview" + the user's words
    patch(template, o)           -> (graph, notes)  o = {video, width, height, frames, seed, quality, prompt, move,
                                                         pose, start, end, interp, hfov, pivot_z, strength, prefix}
"""
import copy
import json
import math
import re

FPS = 24
MIN_FRAMES = 56            # 17*3 + 5 - H3 reads a reference video of 2 s or more
MAX_FRAMES = 141           # 17*8 + 5 (5.9 s) - the card's example renders 124
BEST_FRAMES = 124
LORA = "MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1_3500.safetensors"
LORA_RE = re.compile(r"cross.?view", re.I)
LORA_RULE = (LORA_RE, "the CrossView-Warp LoRA is not in ComfyUI's loras folder - Settings -> Add-ons -> 🎥 New angle "
             "(MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1_3500.safetensors, huggingface.co/Cseti/MiniMax-H3_Ref2VA-LoRA-CrossView-Warp_v1)")
DMD = "minimax_h3_dmd_ref2va_8step_turbo_pruned.safetensors"
DMD_RE = re.compile(r"dmd.*ref2va|ref2va.*dmd", re.I)
DMD_RULE = (DMD_RE, "the H3 DMD Ref2VA 8-step turbo LoRA is not in ComfyUI's loras folder - Settings -> Add-ons -> 🎥 New angle "
            "(or pick Quality: Full, which runs without it)")
MOGE = "moge_2_vitl_normal_fp16.safetensors"
TRIGGER = "crossview"
STRENGTH = 0.8
INTERPS = ("linear", "ease_in", "ease_out", "ease_in_out", "smooth")
QUALITY = {"fast": {"steps": 8, "dmd": True}, "full": {"steps": 20, "dmd": False}}
SHORTS = (384, 448, 544, 640, 720)
SOURCE = {"az": 0.0, "el": 0.0, "dist": 1.0}           # the source camera: where every move can start
SHARPS = (0, 1.5, 2.0)     # 3.410.0: ✨ Sharper - a second pass (16 GB mode's latent upscale + 2 refine steps, scripts/h3_16gb.py)
OUTS = ("clip", "range")   # 3.410.0: the whole clip with the range re-shot | only the range (a cut-away on its own layer)

MODELS = {
    "UNETLoader": ("unet_name", r"minimax.?h3.*ref2va|ref2va", "the MiniMax H3 Ref2VA model",
                   "Settings -> Models -> Model catalog -> MiniMax H3 Ref2VA (int8) into ComfyUI/models/diffusion_models"),
    "VAELoader": ("vae_name", r"minimax.?h3.*(video|audio).?vae", "a MiniMax H3 VAE",
                  "Model catalog -> MiniMax H3 video VAE + audio VAE into ComfyUI/models/vae"),
    "CLIPLoader": ("clip_name", r"qwen3.?vl.*minimax|minimax.?h3", "the MiniMax H3 text encoder",
                   "Model catalog -> MiniMax H3 text encoder into ComfyUI/models/text_encoders"),
    "LoadMoGeModel": ("model_name", r"moge.?2", "the MoGe-2 geometry model",
                      "Settings -> Add-ons -> 🎥 New angle (moge_2_vitl_normal_fp16.safetensors into ComfyUI/models/geometry_estimation)"),
}
HINTS = {"CrossViewWarp": "ComfyUI-CrossViewWarp - Settings -> Add-ons -> 🎥 New angle",
         "LoadMoGeModel": "a newer ComfyUI (its own MoGe nodes - update it)",
         "MoGeInference": "a newer ComfyUI (its own MoGe nodes - update it)",
         "MiniMaxH3AddGuide": "a newer ComfyUI with MiniMax H3 (update it)",
         "MiniMaxH3SigmaShift": "a newer ComfyUI with MiniMax H3 (update it)",
         "MiniMaxH3ReferenceToVideo": "a ComfyUI with MiniMax H3 (update it)"}


def _num(v, d, lo, hi):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return d
    if not math.isfinite(x):
        return d
    return max(lo, min(hi, x))


def frames_for(seconds):
    """seconds -> H3's frame count (17k + 5), at most MAX_FRAMES; too short -> ValueError"""
    n = int(round(max(0.0, float(seconds or 0)) * FPS))
    n = min(n, MAX_FRAMES)
    if n < MIN_FRAMES:
        raise ValueError(f"a new angle needs at least {MIN_FRAMES / FPS:.1f} s of the clip "
                         f"(H3 reads a reference video of 2 s or more) - this range is {n / FPS:.2f} s")
    return 5 + 17 * ((n - 5) // 17)


def size(w, h, short=544):
    """the render size: multiples of 32 at the clip's shape, short side ~ `short` (stretched, never cropped)"""
    w, h = max(1, int(w)), max(1, int(h))
    s = int(short) if int(short or 0) in SHORTS else 544
    k = s / float(min(w, h))
    r = lambda v: max(256, min(1920, int(round(v * k / 32.0)) * 32))  # noqa: E731
    return r(w), r(h)


def clean_pose(p, dflt=None):
    p = p if isinstance(p, dict) else {}
    d = dflt or {"az": -30.0, "el": 20.0, "dist": 1.0}
    return {"az": round(_num(p.get("az"), d["az"], -180, 180), 1), "el": round(_num(p.get("el"), d["el"], -90, 90), 1),
            "dist": round(_num(p.get("dist"), d["dist"], 0.1, 3.0), 2)}


def zone(az, el):
    """the card's coverage: |az| <= 45 checked, <= 90 trained evenly, past 90 the hidden side is invented;
    below -20 elevation is the weak direction (3.1 % of the training set)"""
    a = abs(_num(az, 0, -180, 180))
    return {"az": "checked" if a <= 45 else "trained" if a <= 90 else "invented",
            "el": "weak" if _num(el, 0, -90, 90) < -20 else "ok"}


def keyframes(start, end, n):
    """two poses -> the node's keyframes JSON (frame 1 and the last frame)"""
    a, b = clean_pose(start, SOURCE), clean_pose(end)
    n = max(2, int(n))
    return json.dumps([{"f": 1, "az": a["az"], "el": a["el"], "dist": a["dist"]},
                       {"f": n, "az": b["az"], "el": b["el"], "dist": b["dist"]}], separators=(",", ":"))


def sharp_of(v):
    """the ✨ Sharper scale: 0 (off), 1.5 or 2"""
    try:
        x = float(v)
    except (TypeError, ValueError):
        return 0
    return min(SHARPS, key=lambda s: abs(s - x)) if x > 1 else 0


def sharp_patch(graph, apply, opt):
    """✨ Sharper: scripts/h3_16gb.apply's pass 2 (latent upscale x scale, the last 2 of 8 steps with the DMD + 2K refiner
    LoRAs) on the new-angle graph, its pass 1 left as it is (turbo off). Pass 2's model chain starts at the CrossView
    LoRA (not after this graph's own turbo + sigma shift - h3_16gb adds its own). -> (graph, notes, done)"""
    o = dict(opt or {}, turbo=False, upscale_stage=False)
    g, notes = apply(graph, o)
    done = any(k.startswith("h16samp") for k in g)
    if done:
        cv = [k for k, v in g.items() if v.get("class_type") == "LoraLoaderModelOnly" and LORA_RE.search(str(v["inputs"].get("lora_name")))]
        first = next((k for k in ("h16p2be", "h16p2l0") if k in g), None)
        if cv and first:
            g[first]["inputs"]["model"] = [cv[0], 0]
    notes = [n.replace("16 GB mode: ", "✨ sharper: ") for n in notes if "text encoder" not in n or done]
    return g, notes, done


def prompt_for(text):
    t = re.sub(r"\s+", " ", str(text or "")).strip()[:600]
    if re.match(r"(?i)^crossview\b", t):
        return t
    return TRIGGER + (", " + t if t else "")


def _by_class(g, cls):
    return [k for k, v in g.items() if isinstance(v, dict) and v.get("class_type") == cls]


def _one(g, cls):
    ks = _by_class(g, cls)
    if len(ks) != 1:
        raise ValueError(f"the new-angle workflow needs exactly one {cls} node (it has {len(ks)})")
    return ks[0]


def patch(template, o):
    """the new-angle workflow filled in -> (graph, notes); ValueError when the template is not one"""
    g = {k: copy.deepcopy(v) for k, v in (template or {}).items() if not str(k).startswith("_") and isinstance(v, dict)}
    o = o or {}
    notes = []
    n = int(o.get("frames") or 0)
    if n < MIN_FRAMES or n > MAX_FRAMES or (n - 5) % 17:
        raise ValueError(f"{n} frames is not an H3 length (17k + 5, {MIN_FRAMES}..{MAX_FRAMES})")
    W, H = int(o.get("width") or 0), int(o.get("height") or 0)
    if W % 32 or H % 32 or W < 256 or H < 256:
        raise ValueError(f"{W}x{H} is not a render size (multiples of 32, 256 or more)")
    g[_one(g, "LoadVideo")]["inputs"]["file"] = str(o.get("video") or "")
    # the warp
    w = g[_one(g, "CrossViewWarp")]["inputs"]
    move = o.get("move") == "move"
    pose = clean_pose(o.get("pose"))
    w.update({"azimuth": pose["az"], "elevation": pose["el"], "distance": pose["dist"],
              "hfov": _num(o.get("hfov"), 50.0, 20.0, 120.0) if o.get("hfov") not in (0, "0") else 0.0,
              "pivot_z": round(_num(o.get("pivot_z"), 1.05, 0.05, 50.0), 2),
              "use_keyframes": bool(move), "keyframes": keyframes(o.get("start"), o.get("end"), n) if move else "",
              "interp_motion": o.get("interp") if o.get("interp") in INTERPS else "ease_in_out"})
    if move:
        a, b = clean_pose(o.get("start"), SOURCE), clean_pose(o.get("end"))
        notes.append(f"camera move: az {a['az']:g} el {a['el']:g} dist {a['dist']:g} -> az {b['az']:g} el {b['el']:g} "
                     f"dist {b['dist']:g} over {n} frames ({w['interp_motion']})")
        poses = [a, b]
    else:
        notes.append(f"new angle: az {pose['az']:g} el {pose['el']:g} dist {pose['dist']:g}")
        poses = [pose]
    for p in poses:
        z = zone(p["az"], p["el"])
        if z["az"] == "invented":
            notes.append(f"azimuth {p['az']:g} is past 90 - the side the source never saw is invented")
        if z["el"] == "weak":
            notes.append(f"elevation {p['el']:g} looks up from below - the LoRA's weak direction")
    # H3
    r = g[_one(g, "MiniMaxH3ReferenceToVideo")]["inputs"]
    r.update({"prompt": prompt_for(o.get("prompt")), "width": W, "height": H, "length": n})
    q = QUALITY.get(o.get("quality"), QUALITY["fast"])
    sch = g[_one(g, "BasicScheduler")]["inputs"]
    sch["steps"] = int(o.get("steps") or q["steps"])
    noise = g[_one(g, "RandomNoise")]["inputs"]
    noise["noise_seed"] = int(o.get("seed") or 0) % (2 ** 53)
    loras = _by_class(g, "LoraLoaderModelOnly")
    cv = [k for k in loras if LORA_RE.search(str(g[k]["inputs"].get("lora_name")))]
    dm = [k for k in loras if DMD_RE.search(str(g[k]["inputs"].get("lora_name")))]
    if len(cv) != 1:
        raise ValueError("the new-angle workflow needs one CrossView-Warp LoRA loader")
    g[cv[0]]["inputs"]["strength_model"] = round(_num(o.get("strength"), STRENGTH, 0.3, 1.5), 2)
    if dm and not q["dmd"]:
        k = dm[0]
        src = g[k]["inputs"]["model"]
        for v in g.values():
            for key, val in list(v.get("inputs", {}).items()):
                if val == [k, 0]:
                    v["inputs"][key] = src
        del g[k]
        notes.append(f"quality full: no turbo LoRA, {sch['steps']} steps")
    elif dm:
        notes.append(f"quality fast: the DMD 8-step turbo LoRA, {sch['steps']} steps")
    pre = re.sub(r"[^\w/-]+", "_", str(o.get("prefix") or "bitgen_angle/take"))[:60]
    for k in _by_class(g, "SaveVideo"):
        p = g[k]["inputs"]
        p["filename_prefix"] = pre.replace("take", "warp") if "warp" in str(p.get("filename_prefix", "")) else pre
    return g, notes
