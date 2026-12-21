#!/usr/bin/env python3
"""bitGen Studio - aitk_probe.py (3.496.0): does ai-toolkit start here, and will THIS training job start?

Run by ai-toolkit's own Python, in its folder (lib/aitkFind.js, lib/loraTrain.js, lora_worker.py before a run).

    python aitk_probe.py <ai-toolkit folder>
        -> one JSON line: {ok, torch, cuda, gpu, vram_gb, bf16, python, error}
           imports torch and ai-toolkit's own job loader (toolkit.job - what run.py needs: diffusers, transformers ...)
    python aitk_probe.py <ai-toolkit folder> --job <config.yaml> [--vram <GB the preset needs>]
        -> {ok, checks: [{level: ok|warn|bad, what, detail}]} - 🩺 Check before training:
           the card + its memory, the config read by ai-toolkit's OWN config classes, the model's arch known to THIS
           ai-toolkit, the Hugging Face weights reachable with the token (gated ones need their licence accepted), already
           downloaded or how much disk the download needs room for, the dataset (pictures / clips, captions)

Prints the JSON on the LAST line; everything else (import noise) goes before it.
"""
import json
import os
import shutil
import sys
import traceback

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

PIC = (".png", ".jpg", ".jpeg", ".webp")
VID = (".mp4", ".mov", ".webm", ".mkv", ".avi")


def emit(obj):
    print(json.dumps(obj), flush=True)


def short(e):
    t = "".join(traceback.format_exception_only(type(e), e)).strip().splitlines()
    return (t[-1] if t else str(e))[:500]


def basic(aitk):
    r = {"ok": False, "python": sys.version.split()[0]}
    sys.path.insert(0, aitk)
    try:
        import torch
        r["torch"] = torch.__version__
        r["cuda"] = bool(torch.cuda.is_available())
        if r["cuda"]:
            p = torch.cuda.get_device_properties(0)
            r["gpu"] = p.name
            r["vram_gb"] = round(p.total_memory / 1024 ** 3, 1)
            try:
                r["bf16"] = bool(torch.cuda.is_bf16_supported())
            except Exception:
                r["bf16"] = None
    except Exception as e:
        r["error"] = "PyTorch does not load: " + short(e)
        return r
    sys.path.insert(0, aitk)
    os.chdir(aitk)
    try:
        from toolkit.job import get_job  # noqa: F401  - the same import run.py makes
    except ModuleNotFoundError as e:
        r["error"] = "ai-toolkit's code needs a package that is not installed: " + str(e.name) + " (⚙ Install / ⟳ Reinstall adds it)"
        return r
    except Exception as e:
        r["error"] = "ai-toolkit does not load: " + short(e)
        return r
    if not r["cuda"]:
        built = getattr(getattr(torch, "version", None), "cuda", None)
        r["warn"] = ("PyTorch here is the CPU-only build - training would not use the card. ⟳ Reinstall puts the CUDA build back."
                     if "+cpu" in r["torch"] or not built else
                     "PyTorch (CUDA %s) sees no NVIDIA card - is the driver installed and up to date?" % built)
    r["ok"] = True
    return r


def arch_in_source(aitk, arch):
    """is an arch defined in ai-toolkit's code (a model class's arch = "...", or one of the legacy ones)"""
    import re
    a = str(arch or "").split(":")[0]
    if a in ("sd1", "sd2", "sd3", "sdxl", "pixart", "pixart_sigma", "auraflow", "flux", "lumina2", "vega", "ssd", "flex1"):
        return True
    rx = re.compile(r"^\s+arch\s*=\s*[\"']" + re.escape(a) + r"[\"']", re.M)
    for sub in ("extensions_built_in", "extensions", "toolkit"):
        for root, _d, files in os.walk(os.path.join(aitk, sub)):
            for f in files:
                if f.endswith(".py"):
                    try:
                        if rx.search(open(os.path.join(root, f), encoding="utf-8", errors="ignore").read()):
                            return True
                    except OSError:
                        pass
    return False


def repo_of(name):
    """a Hugging Face repo id from a name_or_path ("org/repo" or "org/repo/sub/file.safetensors") - None for a local path"""
    if not name or os.path.exists(name) or name.startswith((".", "/", "\\")) or ":" in name[1:3]:
        return None
    parts = name.replace("\\", "/").split("/")
    return "/".join(parts[:2]) if len(parts) >= 2 else None


def check_job(aitk, cfg_path, need_vram):
    checks = []

    def add(level, what, detail=""):
        checks.append({"level": level, "what": what, "detail": detail})

    b = basic(aitk)
    if not b["ok"]:
        add("bad", "ai-toolkit starts", b.get("error", ""))
        return checks
    add("ok", "ai-toolkit starts", "Python %s · PyTorch %s" % (b["python"], b["torch"]))
    if b.get("cuda"):
        lvl = "ok"
        det = "%s · %s GB" % (b.get("gpu"), b.get("vram_gb"))
        if need_vram and b.get("vram_gb") and b["vram_gb"] < need_vram:
            lvl, det = "warn", det + " - this model wants about %s GB: tick Low VRAM, or train it on a bigger machine (⤓ Export job)" % need_vram
        add(lvl, "the graphics card", det)
        if b.get("bf16") is False:
            add("warn", "bf16", "this card has no bf16 - ai-toolkit trains in bf16; it may be slow or fail")
    else:
        add("bad", "the graphics card", b.get("warn") or "no CUDA card seen by ai-toolkit's PyTorch")
    try:
        import yaml
        with open(cfg_path, "r", encoding="utf-8") as f:
            cfg = yaml.safe_load(f)
        proc = cfg["config"]["process"][0]
    except Exception as e:
        add("bad", "the config", "it does not read: " + short(e))
        return checks
    try:
        from toolkit.config_modules import ModelConfig, TrainConfig, DatasetConfig, SampleConfig, SaveConfig
        mc = ModelConfig(**(proc.get("model") or {}))
        TrainConfig(**(proc.get("train") or {}))
        SaveConfig(**(proc.get("save") or {}))
        for d in proc.get("datasets") or []:
            DatasetConfig(**d)
        if proc.get("sample"):
            SampleConfig(**proc["sample"])
        add("ok", "the config", "ai-toolkit's own config classes read it")
    except Exception as e:
        add("bad", "the config", "ai-toolkit refuses it: " + short(e))
        return checks
    try:
        import io
        import contextlib
        from toolkit.util.get_model import get_model_class
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            cls = get_model_class(mc)
        add("ok", "the model type", "%s (%s)" % (mc.arch, getattr(cls, "__name__", "?")))
    except ValueError as e:
        add("bad", "the model type", "this ai-toolkit does not know it: " + short(e) + " - ⟳ Reinstall gets a newer ai-toolkit")
    except Exception as e:
        # loading every model class failed for another reason (no card here, a broken extension) - read the source instead
        known = arch_in_source(aitk, mc.arch)
        if known:
            add("ok", "the model type", "%s (found in ai-toolkit's code; its model classes did not load here: %s)" % (mc.arch, short(e)[:160]))
        else:
            add("bad", "the model type", "%s is not in this ai-toolkit's code - ⟳ Reinstall gets a newer one" % mc.arch)
    # the weights
    tok = os.environ.get("HF_TOKEN") or None
    names = [("the base model", (proc.get("model") or {}).get("name_or_path")),
             ("the training adapter", (proc.get("model") or {}).get("assistant_lora_path"))]
    need_disk = 0
    for what, name in names:
        if not name:
            continue
        if os.path.exists(name):
            add("ok", what, "on this computer: " + name)
            continue
        rid = repo_of(name)
        if not rid:
            add("bad", what, "not found: " + name)
            continue
        try:
            import huggingface_hub as hh
            try:
                if hasattr(hh, "auth_check"):
                    hh.auth_check(rid, token=tok)
                info = hh.model_info(rid, token=tok, files_metadata=True)
                size = sum((s.size or 0) for s in (info.siblings or []) if s.rfilename.endswith((".safetensors", ".bin", ".gguf", ".json", ".model", ".txt")))
                cached = False
                try:
                    for r in hh.scan_cache_dir().repos:
                        if r.repo_id == rid and r.size_on_disk > 0.8 * size:
                            cached = True
                except Exception:
                    pass
                if cached:
                    add("ok", what, rid + " - downloaded already")
                else:
                    need_disk += size
                    add("ok", what, "%s - downloads on the first run (about %.1f GB)" % (rid, size / 1024 ** 3))
            except Exception as e:
                n = type(e).__name__
                if "Gated" in n:
                    add("bad", what, "%s is gated: open https://huggingface.co/%s, accept its licence with the account of your token, and put the token in Settings ▸ Hugging Face%s" % (rid, rid, "" if tok else " (no token is set)"))
                elif "RepositoryNotFound" in n:
                    add("bad", what, rid + " is not on Hugging Face, or it is private" + ("" if tok else " (no token is set)") + " - a typo in the model path?")
                else:
                    add("warn", what, rid + " - could not ask Hugging Face (offline? a firewall?): " + short(e)[:200])
        except Exception as e:
            add("warn", what, "could not check: " + short(e))
    if need_disk:
        try:
            home = os.environ.get("HF_HOME") or os.path.join(os.path.expanduser("~"), ".cache", "huggingface")
            os.makedirs(home, exist_ok=True)
            free = shutil.disk_usage(home).free
            lvl = "ok" if free > need_disk * 1.2 else "bad"
            add(lvl, "disk space", "%.0f GB free where Hugging Face keeps downloads (%s) - about %.0f GB needed" % (free / 1024 ** 3, home, need_disk / 1024 ** 3))
        except Exception as e:
            add("warn", "disk space", short(e))
    # the dataset
    for d in proc.get("datasets") or []:
        fp = d.get("folder_path")
        try:
            files = os.listdir(fp)
        except Exception:
            add("bad", "the dataset", "no folder " + str(fp))
            continue
        media = [f for f in files if f.lower().endswith(PIC + VID)]
        caps = [f for f in media if os.path.exists(os.path.join(fp, os.path.splitext(f)[0] + "." + (d.get("caption_ext") or "txt")))]
        vids = [f for f in media if f.lower().endswith(VID)]
        if not media:
            add("bad", "the dataset", "empty - add pictures" + (" or clips" if mc.arch and ("h3" in mc.arch or "wan" in mc.arch or "ltx" in mc.arch) else ""))
        else:
            lvl = "ok" if len(caps) == len(media) else "warn"
            add(lvl, "the dataset", "%d file(s)%s, %d with a caption" % (len(media), " (%d clips)" % len(vids) if vids else "", len(caps))
                + ("" if lvl == "ok" else " - ✨ caption the rest (or each is trained with the trigger word only)"))
    return checks


def main():
    if len(sys.argv) < 2:
        emit({"ok": False, "error": "usage: aitk_probe.py <ai-toolkit folder> [--job config.yaml]"})
        return 2
    aitk = os.path.abspath(sys.argv[1])
    if "--job" in sys.argv:
        cfg = sys.argv[sys.argv.index("--job") + 1]
        need = 0
        if "--vram" in sys.argv:
            try:
                need = float(sys.argv[sys.argv.index("--vram") + 1])
            except Exception:
                need = 0
        try:
            checks = check_job(aitk, cfg, need)
        except Exception as e:
            checks = [{"level": "bad", "what": "the check itself", "detail": short(e)}]
        emit({"ok": not any(c["level"] == "bad" for c in checks), "checks": checks})
        return 0
    emit(basic(aitk))
    return 0


if __name__ == "__main__":
    sys.exit(main())
