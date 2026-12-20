#!/usr/bin/env python3
"""bitGen Studio — 💎 Fine detail on Direct3D-V3 1.1 (3.477.0): mode "d3v311".

Tim: "can you update direct 3d in sketcher please, https://github.com/pixelartistry/PixelArtistry-Direct3D-V3-1.1". Direct3D-V3 1.1 is
built into ComfyUI 0.49.0+, so this is a plain ComfyUI job (lib/d3v311Graph.js built its graph; lib/d3v311Addon.js the files):

  1. ComfyUI has the nodes (0.49.0+) and the files (Settings ▸ Add-ons ▸ 💎 Fine detail 1.1);
  2. the picture is uploaded to input/, the rough model to input/3d/ (Load 3D (Advanced) reads it there);
  3. the graph is queued and waited on (the stages' steps as live lines);
  4. the .glb is downloaded into models3d/<name>_detail.glb (+ a link in the output folder).

params: mode "d3v311", picture, coarse (abs paths), name, resolution, graph (API, "{{PICTURE}}" / "{{MODEL}}" in it), classes, files
{dino, bg, unet}, models_dir, notes. "[worker] step i/4" lines for the queue's card.
"""
import json
import os
import shutil
import sys
import urllib.request
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
try:
    import comfy_client as _comfy
except Exception as _e:                                    # noqa: BLE001
    _comfy, _comfy_err = None, _e
import comfy_progress as _CP
import swap_graph as SG

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8", errors="replace")
    except Exception:                                      # noqa: BLE001
        pass

STAGES = 4
HELP = "Settings ▸ Add-ons ▸ 💎 Fine detail 1.1 (ComfyUI)"


def say(line):
    try:
        print(line, flush=True)
    except UnicodeEncodeError:
        print(line.encode("ascii", "replace").decode("ascii"), flush=True)


def fail(msg):
    say("[worker] ERROR: " + msg)
    sys.exit(1)


def stage(i, what):
    say(f"[worker] step {i}/{STAGES} - {what}")


def upload(base, path, subfolder=""):
    """ComfyUI's /upload/image takes any file; subfolder "3d" = where Load 3D (Advanced) lists models. -> "3d/name.glb" """
    boundary = uuid.uuid4().hex
    name = Path(path).name
    parts = [(f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{name}\"\r\n"
              f"Content-Type: application/octet-stream\r\n\r\n").encode() + Path(path).read_bytes() + b"\r\n"]
    for k, v in (("overwrite", "true"), ("type", "input"), ("subfolder", subfolder)):
        parts.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode())
    body = b"".join(parts) + f"--{boundary}--\r\n".encode()
    req = urllib.request.Request(base + "/upload/image", data=body, headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    with urllib.request.urlopen(req, timeout=300) as r:
        j = json.loads(r.read().decode() or "{}")
    sub = j.get("subfolder") or ""
    return (sub + "/" if sub else "") + (j.get("name") or name)


def fill(graph, picture, model):
    """the uploads' names where the graph says {{PICTURE}} / {{MODEL}} (pure)"""
    out = json.loads(json.dumps(graph))
    for n in out.values():
        for k, v in list((n.get("inputs") or {}).items()):
            if v == "{{PICTURE}}":
                n["inputs"][k] = picture
            elif v == "{{MODEL}}":
                n["inputs"][k] = model
    return out


def listed(info, cls, key):
    spec = ((info.get(cls) or {}).get("input") or {})
    for g in ("required", "optional"):
        if key in (spec.get(g) or {}):
            return SG.combo_list(spec[g][key])
    return []


def missing_files(info, files, graph):
    """the model files the graph names that ComfyUI does not list (pure on object_info)"""
    miss = []
    unets = listed(info, "UNETLoader", "unet_name")
    for n in graph.values():
        if n.get("class_type") == "UNETLoader" and n["inputs"].get("unet_name") not in unets:
            miss.append("diffusion_models/" + n["inputs"]["unet_name"])
    if files.get("dino") not in listed(info, "CLIPVisionLoader", "clip_name"):
        miss.append("clip_vision/" + str(files.get("dino")))
    if files.get("bg") not in listed(info, "LoadBackgroundRemovalModel", "bg_removal_name"):
        miss.append("background_removal/" + str(files.get("bg")))
    return miss


def glb_of(outputs):
    for node_out in (outputs or {}).values():
        for key in ("3d", "meshes", "files"):
            for it in (node_out or {}).get(key) or []:
                if isinstance(it, dict) and str(it.get("filename") or "").lower().endswith(".glb"):
                    return it
    return None


def free_name(d, stem, ext):
    name, k = f"{stem}{ext}", 1
    while (d / name).exists():
        k += 1
        name = f"{stem}_{k}{ext}"
    return name


def main():
    if len(sys.argv) != 2:
        fail("usage: d3v311_worker.py <job.json>")
    try:
        job = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        fail(f"cannot read job file: {e}")
    params, cfg = job["params"], job["config"]
    output_dir = Path(job["output_dir"])
    output_dir.mkdir(parents=True, exist_ok=True)
    if params.get("mode") != "d3v311":
        fail(f"d3v311_worker.py only runs mode=d3v311 (got {params.get('mode')!r})")
    pic, coarse = Path(str(params.get("picture") or "")), Path(str(params.get("coarse") or ""))
    if not pic.is_file():
        fail(f"the picture is gone: {pic}")
    if not coarse.is_file():
        fail(f"the rough model is gone: {coarse}")
    models_dir = Path(str(params.get("models_dir") or output_dir.parent / "models3d"))
    models_dir.mkdir(parents=True, exist_ok=True)
    stem = "".join(ch if ch.isalnum() or ch in "_-" else "_" for ch in str(params.get("name") or coarse.stem))[:60] or "model"
    say(f"[worker] d3v311_worker.py {coarse.name} + {pic.name} -> models3d/{stem}_detail.glb ({params.get('resolution')})")
    for n in params.get("notes") or []:
        say(f"[worker] note: {n}")
    if _comfy is None:
        fail(f"the ComfyUI modules could not be imported: {_comfy_err}")
    base = _comfy.base_url(cfg)
    try:
        _comfy.preflight(base)
    except _comfy.ComfyError as e:
        fail(str(e))

    # 1. nodes + files
    stage(1, "checking ComfyUI has Direct3D-V3 1.1")
    info = {}
    for c in params.get("classes") or []:
        try:
            info.update(_comfy.object_info(base, c) or {})
        except Exception:                                  # noqa: BLE001
            pass
    miss = [c for c in params.get("classes") or [] if c not in info]
    if miss:
        fail(f"this ComfyUI does not have {', '.join(miss)} - Direct3D-V3 1.1 is built into ComfyUI 0.49.0 and newer: update ComfyUI (Settings ▸ ComfyUI)")
    graph = params.get("graph") or {}
    mf = missing_files(info, params.get("files") or {}, graph)
    if mf:
        fail("ComfyUI does not list " + ", ".join(mf) + f" - {HELP} downloads them (restart ComfyUI after a download)")

    # 2. uploads
    stage(2, "sending the picture and the rough model to ComfyUI")
    try:
        up_pic = upload(base, str(pic))
        up_model = upload(base, str(coarse), "3d")
    except Exception as e:                                 # noqa: BLE001
        fail(f"could not upload to ComfyUI: {e}")
    say(f"[worker] uploaded {pic.name} -> {up_pic}, {coarse.name} -> {up_model}")
    graph = fill(graph, up_pic, up_model)
    (Path.cwd() / "d3v311_queued.json").write_text(json.dumps(graph, indent=1), encoding="utf-8")
    say("[meta] " + json.dumps({"engine": "Direct3D-V3 1.1 (ComfyUI)", "resolution": params.get("resolution"), "picture": pic.name, "rough": coarse.name}))

    # 3. render
    stage(3, f"Direct3D-V3 1.1 is carving the detail (512 up to {params.get('resolution')})")
    try:
        _comfy.clear_before_gen(base, cfg, say, graph)
        _pid, outputs = _CP.run(_comfy, base, graph, say, "carving")
    except _comfy.ComfyError as e:
        fail(str(e))
    it = glb_of(outputs)
    if not it:
        fail("ComfyUI finished but saved no .glb")

    # 4. into models3d/
    stage(4, "saving the model")
    name = free_name(models_dir, stem + "_detail", ".glb")
    dest = models_dir / name
    _comfy.download(base, it, dest)
    if not dest.exists() or dest.stat().st_size < 20 or dest.read_bytes()[:4] != b"glTF":
        fail(f"downloaded a broken .glb for {it.get('filename')}")
    link = output_dir / name
    try:
        if link.exists():
            link.unlink()
        os.link(dest, link)
    except OSError:
        shutil.copyfile(dest, link)
    say(f"[worker] {dest.stat().st_size // 1024} KB -> models3d/{name}")
    say(f"[worker] file 1/1 written -> {name}")
    say("@@MODEL3D " + name)
    say("@@OUT " + name)
    say("[worker] d3v311 complete")


if __name__ == "__main__":
    main()
