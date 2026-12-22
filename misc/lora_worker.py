#!/usr/bin/env python3
"""bitGen Studio - lora_worker.py (2.520.0): the LoRA trainer's queue jobs (lib/loraTrain.js).

Tim (verbatim): "build a lora floating docker for creating lora's like ai toolkit by ostris. keep our theme."

    mode install_aitoolkit   git clone ostris/ai-toolkit into <app>/ai-toolkit (or its zip when git is missing),
                             a venv (venvs/aitoolkit), PyTorch for this card (the torch index lib/setupGpu picks),
                             its requirements.txt, then <ai-toolkit>/.bitgen-installed
    mode lora_train          <venv python> run.py <config.yaml> in the ai-toolkit folder; its tqdm progress becomes
                             "step N/M" lines (the queue's progress bar); then the final LoRA is copied into ComfyUI's
                             loras folder as trained/<name>.safetensors + <name>.bitgen.json (the Model manager's card)
                             + <name>.preview.<ext> (the last sample)

    2.521.0: a FULL fine-tune (the presets marked "full", L["full"]) - ai-toolkit saves it in diffusers format; finish_full
    joins the transformer / unet shards into ONE .safetensors (merge_safetensors - pure Python, no torch) in ComfyUI's
    diffusion_models/trained/<name>.safetensors (+ its card + preview) - ComfyUI's UNETLoader reads diffusers keys

    3.496.0 (Tim: "ai toolkit won't install in bitgen or it is giving me the install button even after it is installed" +
    "refine the lora creator and checkpoint creator"): the install is ai-toolkit's OWN manager (python -m manager install /
    update - its .venv, the PyTorch for the card, its requirements pinned, FFmpeg for torchcodec on Windows), then
    misc/aitk_probe.py checks it starts; before every run the same probe checks the JOB (the config read by ai-toolkit's own
    classes, the arch known, the weights reachable with the token, the disk, the dataset) and a ✗ stops it before a long
    download. Output is UTF-8 (Windows stopped at the first character its code page lacks).

    python lora_worker.py job.json
"""
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.request
import zipfile
from datetime import date

IS_WIN = os.name == "nt"

# 3.496.0: Windows - a pipe's output is in the old code page and print() STOPS at the first character it lacks (a progress
# bar's block, an emoji in ai-toolkit's log). bitGen reads this output as UTF-8.
for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
HERE = os.path.dirname(os.path.abspath(__file__))


# 3.504.0 (Tim: "lora started and crashed, no log" + "the entire app crashed"): the run's log is written to the disk HERE, each line
# forced out, with the free RAM / graphics memory every few seconds - so it is still there when the app (or the PC) went down.
LOG = {"f": None, "low": None, "stop": None, "state": ""}
# 3.505.0: the run is on its own (no console) so it outlives a crash of the app - its programs must not open a console window each
HIDE = 0x08000000 if IS_WIN else 0


def to_log(msg):
    f = LOG["f"]
    if not f:
        return
    try:
        f.write(time.strftime("%H:%M:%S ") + str(msg) + "\n")
        f.flush()
        os.fsync(f.fileno())
    except (OSError, ValueError):
        pass


def say(msg):
    to_log(msg)
    try:
        print(msg, flush=True)
    except (OSError, ValueError):          # the app that read this is gone - the log file still has it
        pass


def memory():
    """(free RAM GB, free commit GB - RAM + page file, None off Windows, free graphics memory "a, b" GB or "")"""
    ram = commit = None
    if IS_WIN:
        import ctypes

        class M(ctypes.Structure):
            _fields_ = [("n", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [(k, ctypes.c_ulonglong) for k in ("tp", "ap", "tc", "ac", "tv", "av", "ae")]
        m = M()
        m.n = ctypes.sizeof(M)
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)):
            ram, commit = m.ap / 2 ** 30, m.ac / 2 ** 30
    else:
        try:
            ram = int(re.search(r"MemAvailable:\s+(\d+)", open("/proc/meminfo").read()).group(1)) / 2 ** 20
        except (OSError, AttributeError):
            pass
    gpu = ""
    try:
        o = subprocess.run(["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"], capture_output=True, timeout=10,
                           creationflags=HIDE)
        if o.returncode == 0:
            gpu = ", ".join("%.1f" % (int(x) / 1024) for x in o.stdout.decode().split() if x.isdigit())
    except (OSError, subprocess.SubprocessError):
        pass
    return ram, commit, gpu


def memory_words(m):
    ram, commit, gpu = m
    return "free: " + " · ".join(x for x in (
        "RAM %.1f GB" % ram if ram is not None else "", "RAM + page file %.1f GB" % commit if commit is not None else "",
        "graphics memory %s GB" % gpu if gpu else "") if x)


def open_log(L):
    """the run's log on the disk + the memory watch (a line when it moved by 1 GB, or once a minute)"""
    p = L.get("log")
    if p:
        try:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            LOG["f"] = open(p, "a", encoding="utf-8", errors="replace")
        except OSError as e:
            say("[memory] the run's log file could not be made: %s" % e)
    if L.get("state"):          # lib/trainRoom.js orphan(): the app, started again, finds this run by it
        try:
            with open(L["state"], "w", encoding="utf-8") as f:
                json.dump({"pid": os.getpid(), "name": L.get("name"), "log": p}, f)
            LOG["state"] = L["state"]
        except OSError:
            pass
    for r in L.get("room") or []:
        say("[memory] " + str(r))
    m = memory()
    say("[memory] " + memory_words(m))
    if m[1] is not None and m[1] < 40:
        say("[memory] ⚠ under 40 GB of RAM + page file is free - when it runs out Windows ends programs, bitGen too. Close other programs, "
            "or let Windows manage the page file size (System > Advanced > Performance > Virtual memory)")
    stop = LOG["stop"] = threading.Event()

    def watch():
        seen, t = m[0], time.time()
        LOG["low"] = m[0]
        while not stop.wait(3):
            n = memory()
            if n[0] is None:
                continue
            LOG["low"] = min(LOG["low"], n[0]) if LOG["low"] is not None else n[0]
            if seen is None or abs(n[0] - seen) >= 1 or time.time() - t >= 60:
                seen, t = n[0], time.time()
                to_log("[memory] " + memory_words(n))
    threading.Thread(target=watch, daemon=True).start()


CODES = {0xC0000005: "it crashed inside a library or the graphics driver (access violation)", 0xC0000017: "Windows had no memory left",
         0xC000012D: "Windows had no memory left (RAM + page file full)", 0xC0000409: "it was ended by a library's own abort", 0xC000013A: "it was closed",
         -9: "it was killed - usually no memory left", -11: "it crashed inside a library (segmentation fault)"}


def close_log(code):
    if LOG["stop"]:
        LOG["stop"].set()
    code = 0 if code is None else int(code)
    why = CODES.get(code) or CODES.get(code & 0xFFFFFFFF)
    if why:
        say("[lora] exit %d: %s" % (code, why))
    if LOG["low"] is not None:
        say("[memory] the least free RAM during the run: %.1f GB" % LOG["low"])
    to_log("=== run ended, exit %d ===" % code)
    if LOG["state"]:
        try:
            os.remove(LOG["state"])
        except OSError:
            pass
    return code


def logged(fn, L):
    """a training run with its log on the disk -> its exit code"""
    open_log(L)
    try:
        return close_log(fn(L))
    except BaseException:
        import traceback
        say(traceback.format_exc())
        close_log(1)
        raise


def run(cmd, cwd=None, env=None, progress=False):
    """Run a command, streaming its output; tqdm's carriage returns become lines (at most one a second)."""
    say("[lora] $ " + " ".join(str(c) for c in cmd))
    # 3.504.0: below normal priority on Windows - the app and the desktop stay usable while it trains
    p = subprocess.Popen(cmd, cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, bufsize=0, creationflags=(0x4000 | HIDE) if IS_WIN else 0)
    buf, last = b"", 0.0
    rx = re.compile(r"(\d+)/(\d+)\s*\[")
    while True:
        ch = p.stdout.read(4096)
        if not ch:
            break
        buf += ch
        while True:
            m = re.search(rb"[\r\n]", buf)
            if not m:
                break
            line, buf = re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", buf[:m.start()].decode("utf-8", "replace")).strip(), buf[m.end():]   # 3.512.0: a bar's cursor moves
            if not line:
                continue
            hit = rx.search(line)
            if hit and progress:
                now = time.time()
                if now - last < 1.0 and hit.group(1) != hit.group(2):
                    continue
                last = now
                loss = re.search(r"loss[:=]\s*([0-9.eE+-]+)", line)
                say(f"[lora] step {hit.group(1)}/{hit.group(2)}" + (f" loss {loss.group(1)}" if loss else "") + "  " + line[-120:])
            elif hit:
                now = time.time()
                if now - last >= 2.0:
                    last = now
                    say(line[-200:])
            else:
                say(line[-400:])
    if buf.strip():
        say(buf.decode("utf-8", "replace").strip()[-400:])
    return p.wait()


def venv_python(venv):
    return os.path.join(venv, "Scripts" if IS_WIN else "bin", "python.exe" if IS_WIN else "python")


# 3.452.0 (Tim: "AI toolkit won't install inside bitgen"): ai-toolkit wants Python 3.10 - 3.12 (3.12 recommended) - its pins
# (scipy==1.12.0, matplotlib, av, torchcodec ...) have no wheels for 3.13+, so pip tried to BUILD them and failed; and its diffusers line is
# a git+https URL, which pip cannot fetch without git. The venv is made with a Python that fits (lib/pyVersion.js's order), a venv of a
# Python that does not fit is made again, and without git the git+ lines become zip downloads.
FITS = (10, 11, 12)


def py_minor(py, pre=None):
    try:
        out = subprocess.run((pre or [py]) + ["-c", "import sys; print(sys.version_info[1])"], capture_output=True, text=True, timeout=60)
        return int(out.stdout.strip()) if out.returncode == 0 else -1
    except Exception:
        return -1


def find_uv(base):
    """uv: the app's runtime/uv, the PATH, ~/.local/bin, ~/.cargo/bin - else pip installs it into runtime/uv-pip (the app's Python)"""
    exe = "uv.exe" if IS_WIN else "uv"
    for c in [os.path.join(base, "runtime", "uv", exe), shutil.which("uv") or "", os.path.join(os.path.expanduser("~"), ".local", "bin", exe),
              os.path.join(os.path.expanduser("~"), ".cargo", "bin", exe)]:
        if c and os.path.isfile(c):
            return c
    pipdir = os.path.join(base, "runtime", "uv-pip")
    say("[lora] uv is not here - installing it (to fetch a Python 3.12 for ai-toolkit)")
    if run([sys.executable, "-m", "pip", "install", "--upgrade", "--target", pipdir, "uv"]) == 0:
        for root, _d, files in os.walk(pipdir):
            if exe in files and os.path.basename(root) in ("bin", "Scripts"):
                os.makedirs(os.path.join(base, "runtime", "uv"), exist_ok=True)
                dst = os.path.join(base, "runtime", "uv", exe)
                shutil.copyfile(os.path.join(root, exe), dst)
                if not IS_WIN:
                    os.chmod(dst, 0o755)
                return dst
    return ""


def make_venv(venv, base):
    """the venv from the first Python that fits: this one, the venv already there, py -3.12 / -3.11 / -3.10 (Windows), python3.12 ...
    on the PATH, else uv fetches Python 3.12 into the app's runtime/uv-python -> True / False"""
    py = venv_python(venv)
    if os.path.exists(py):
        m = py_minor(py)
        if m in FITS:
            return True
        say("[lora] ai-toolkit's environment was made with Python 3.%d - it needs 3.10 - 3.12 (scipy 1.12 and others have no wheels for it); making it again" % m)
        shutil.rmtree(venv, ignore_errors=True)
    me = sys.version_info[1]
    if me in FITS:
        return run([sys.executable, "-m", "venv", venv]) == 0 and os.path.exists(py)
    say("[lora] the app's Python is 3.%d - ai-toolkit needs 3.10 - 3.12; looking for one" % me)
    tries = []
    if IS_WIN and shutil.which("py"):
        tries += [[shutil.which("py"), "-3.%d" % m] for m in (12, 11, 10)]
    tries += [[shutil.which("python3.%d" % m)] for m in (12, 11, 10) if shutil.which("python3.%d" % m)]
    for pre in tries:
        if py_minor(None, pre) in FITS:
            say("[lora] using " + " ".join(pre))
            if run(pre + ["-m", "venv", venv]) == 0 and os.path.exists(py):
                return True
    uv = find_uv(base)
    if not uv:
        say("[lora] no Python 3.10 - 3.12 here and uv could not be installed - install Python 3.12 (winget install Python.Python.3.12), then Install again")
        return False
    env = dict(os.environ, UV_PYTHON_INSTALL_DIR=os.path.join(base, "runtime", "uv-python"))
    say("[lora] uv makes a Python 3.12 environment for ai-toolkit")
    return run([uv, "venv", "--seed", "-p", "3.12", venv], env=env) == 0 and os.path.exists(py)


GIT_REQ = re.compile(r"^\s*git\+https://github\.com/([^/\s]+)/([^@\s]+?)(?:\.git)?(?:@([^\s#]+))?\s*(?:#.*)?$")


def flat_requirements(aitk, have_git):
    """ai-toolkit's requirements (its -r includes followed) as one file; without git a git+https://github.com/o/r.git@rev line becomes
    https://github.com/o/r/archive/rev.zip (pip needs no git for it) -> the file's path"""
    out, seen = [], set()

    def walk(f):
        f = os.path.normpath(f)
        if f in seen or not os.path.exists(f):
            return
        seen.add(f)
        for line in open(f, encoding="utf8").read().splitlines():
            t = line.strip()
            m = re.match(r"^-r\s+(\S+)", t)
            if m:
                walk(os.path.join(os.path.dirname(f), m.group(1)))
                continue
            g = GIT_REQ.match(t)
            if g and not have_git:
                line = "https://github.com/%s/%s/archive/%s.zip" % (g.group(1), g.group(2), g.group(3) or "HEAD")
                say("[lora] no git: " + t + " -> " + line)
            out.append(line)
    walk(os.path.join(aitk, "requirements.txt"))
    dst = os.path.join(aitk, "requirements.bitgen.txt")
    with open(dst, "w", encoding="utf8") as fh:
        fh.write("\n".join(out) + "\n")
    return dst


def clean_env():
    """ai-toolkit's own rule: no stray PYTHONPATH / conda / pip settings leak into its installs"""
    env = dict(os.environ)
    for k in ("PYTHONPATH", "PYTHONHOME", "PYTHONSTARTUP", "PYTHONUSERBASE", "PIP_CONFIG_FILE", "VIRTUAL_ENV", "CONDA_PREFIX",
              "CONDA_DEFAULT_ENV", "PYENV_ROOT", "PYENV_VERSION"):
        env.pop(k, None)
    env.update({"PYTHONUTF8": "1", "PYTHONIOENCODING": "utf-8", "NO_COLOR": "1"})
    return env


def get_code(aitk):
    """ai-toolkit's code into aitk (git clone, else its zip) - a half-made folder from an earlier try is moved aside first"""
    if os.path.exists(os.path.join(aitk, "run.py")):
        return True
    if os.path.isdir(aitk) and os.listdir(aitk):
        aside = aitk + ".unfinished-" + time.strftime("%Y%m%d-%H%M%S")
        say("[lora] " + aitk + " is there but has no run.py (an earlier install stopped) - moved aside to " + aside)
        os.rename(aitk, aside)
    git = shutil.which("git")
    if git:
        if run([git, "clone", "--depth", "1", "https://github.com/ostris/ai-toolkit.git", aitk], env=clean_env()) != 0:
            say("[lora] git clone failed - the lines above say why")
            return False
        run([git, "submodule", "update", "--init", "--recursive"], cwd=aitk, env=clean_env())
    else:
        say("[lora] no git here - downloading ai-toolkit's zip")
        tmp = aitk + ".zip"
        urllib.request.urlretrieve("https://github.com/ostris/ai-toolkit/archive/refs/heads/main.zip", tmp)
        with zipfile.ZipFile(tmp) as z:
            z.extractall(os.path.dirname(aitk))
        os.remove(tmp)
        src = os.path.join(os.path.dirname(aitk), "ai-toolkit-main")
        if os.path.isdir(src) and not os.path.exists(aitk):
            os.rename(src, aitk)
    return os.path.exists(os.path.join(aitk, "run.py"))


def find_python(aitk, legacy_venv):
    """the Python that runs ai-toolkit: its own .venv / venv (its manager / README), else bitGen's older venvs/aitoolkit"""
    for v in (os.path.join(aitk, ".venv"), os.path.join(aitk, "venv"), legacy_venv or ""):
        if v and os.path.exists(venv_python(v)):
            return venv_python(v)
    return ""


def probe(py, aitk, job=None, vram=0):
    """misc/aitk_probe.py with ai-toolkit's Python -> its JSON (or {ok: False, error})"""
    cmd = [py, "-u", os.path.join(HERE, "aitk_probe.py"), aitk] + (["--job", job, "--vram", str(vram or 0)] if job else [])
    try:
        out = subprocess.run(cmd, cwd=aitk, capture_output=True, timeout=600, creationflags=HIDE, env=dict(os.environ, PYTHONUTF8="1", PYTHONIOENCODING="utf-8"))
    except Exception as e:
        return {"ok": False, "error": "the check did not run: %s" % e}
    lines = [x for x in out.stdout.decode("utf-8", "replace").splitlines() if x.startswith("{")]
    try:
        return json.loads(lines[-1])
    except Exception:
        tail = out.stderr.decode("utf-8", "replace").strip().splitlines()[-3:]
        return {"ok": False, "error": " ".join(tail)[:600] or "the check printed nothing (exit %s)" % out.returncode}


def install(L):
    """3.496.0: ai-toolkit installed by ITS OWN manager (python -m manager install - the way its README recommends): a uv
    Python, the PyTorch build its spec picks for this card (cu130 for Blackwell), its requirements pinned against the torch,
    FFmpeg's libraries for torchcodec on Windows, Windows triton - in <ai-toolkit>/.venv. An ai-toolkit too old to have the
    manager falls back to bitGen's own steps (install_legacy). Then the check (aitk_probe.py) - the marker only when it starts."""
    aitk, venv = L["aitk_dir"], L["venv"]
    if not get_code(aitk):
        return 1
    say("[lora] ai-toolkit is in " + aitk)
    if os.path.isfile(os.path.join(aitk, "manager", "__main__.py")):
        again = bool(find_python(aitk, ""))
        cmd = [sys.executable, "-m", "manager", "update" if again else "install"] + (["--auto"] if again else []) + ([] if L.get("cuda") else ["--cpu"])
        say("[lora] ai-toolkit's own installer " + ("brings it up to date" if again else "sets it up") + " (its Python, PyTorch for your card, its requirements) - this takes a while")
        code = run(cmd, cwd=aitk, env=clean_env())
        if code != 0:
            say("[lora] ai-toolkit's installer stopped (exit %d) - its own diagnosis follows:" % code)
            run([sys.executable, "-m", "manager", "doctor"], cwd=aitk, env=clean_env())
            return 1
    else:
        code = install_legacy(L)
        if code != 0:
            return code
    py = find_python(aitk, venv)
    if not py:
        say("[lora] the install finished but left no Python environment in " + aitk)
        return 1
    say("[lora] checking that ai-toolkit starts with " + py)
    r = probe(py, aitk)
    rec = dict(r, py_version=r.get("python"), python=py, pyMtime=int(round(os.stat(py).st_mtime * 1000)), when=time.strftime("%Y-%m-%dT%H:%M:%S"))
    with open(os.path.join(aitk, ".bitgen-probe.json"), "w", encoding="utf-8") as f:
        json.dump(rec, f, indent=2)
    if not r.get("ok"):
        say("[lora] ai-toolkit is installed but does not start: " + str(r.get("error")))
        return 1
    if r.get("warn"):
        say("[lora] note: " + r["warn"])
    with open(os.path.join(aitk, ".bitgen-installed"), "w") as f:
        f.write(json.dumps({"when": time.strftime("%Y-%m-%d %H:%M:%S"), "python": py, "torch": r.get("torch")}))
    say("[lora] ai-toolkit is ready - PyTorch %s%s - the LoRA trainer can start" % (r.get("torch"), (" on " + r["gpu"]) if r.get("gpu") else ""))
    return 0


def install_legacy(L):
    """bitGen's own steps (before ai-toolkit had its manager): a Python 3.10-3.12 venv, PyTorch, the requirements"""
    aitk, venv = L["aitk_dir"], L["venv"]
    py = venv_python(venv)
    if not make_venv(venv, os.path.dirname(os.path.abspath(aitk))):   # 3.452.0: a Python 3.10 - 3.12
        say("[lora] could not make ai-toolkit's environment - see above")
        return 1
    run([py, "-m", "pip", "install", "--upgrade", "pip"])
    torch = ["torch", "torchvision", "torchaudio"]
    idx = L.get("torch") or ""
    if L.get("cuda") and idx:
        code = run([py, "-m", "pip", "install", "--no-cache-dir"] + torch + ["--index-url", "https://download.pytorch.org/whl/" + idx])
    else:
        code = run([py, "-m", "pip", "install", "--no-cache-dir"] + torch)
    if code != 0:
        say("[lora] PyTorch did not install")
        return 1
    # 3.496.0: pin the torch just installed, so a requirement cannot swap it for PyPI's CPU-only build (Windows)
    pins = subprocess.run([py, "-c", "import torch, torchvision, torchaudio as a; print(torch.__version__); print(torchvision.__version__); print(a.__version__)"],
                          capture_output=True, text=True)
    cons = os.path.join(aitk, "constraints.bitgen.txt")
    if pins.returncode == 0:
        v = pins.stdout.split()
        with open(cons, "w", encoding="utf8") as fh:
            fh.write("torch==%s\ntorchvision==%s\ntorchaudio==%s\n" % (v[0], v[1], v[2]))
    extra = ["-c", cons] + (["--extra-index-url", "https://download.pytorch.org/whl/" + idx] if L.get("cuda") and idx else []) if pins.returncode == 0 else []
    code = run([py, "-m", "pip", "install", "-r", flat_requirements(aitk, bool(shutil.which("git")))] + extra, cwd=aitk)   # 3.452.0
    if code != 0:
        say("[lora] ai-toolkit's requirements did not install - see above")
        return 1
    return 0


def finish(L):
    """Copy the finished LoRA into ComfyUI's loras folder with its card + preview."""
    out, name = L["output"], L["name"]
    try:
        files = sorted(f for f in os.listdir(out) if f.endswith(".safetensors"))
    except OSError:
        files = []
    final = name + ".safetensors" if name + ".safetensors" in files else (sorted(f for f in files if f.startswith(name + "_")) or files or [None])[-1]
    if not final:
        say("[lora] no .safetensors in " + out)
        return None
    dest_dir = os.path.join(L["loras_dir"], "trained") if L.get("loras_dir") else os.path.join(L["job_dir"], "result")
    os.makedirs(dest_dir, exist_ok=True)
    dest = os.path.join(dest_dir, name + ".safetensors")
    shutil.copy2(os.path.join(out, final), dest)
    card = {"v": 1, "user": {"title": name, "family": L.get("family") or "", "keywords": [L["trigger"]] if L.get("trigger") else [],
                             "released": date.today().isoformat(),
                             "description": f"Trained in bitGen Studio's LoRA trainer (ai-toolkit) on {L.get('base', '')}: "
                                            f"{L.get('images', 0)} pictures, {L.get('steps', 0)} steps"
                                            + (f", trigger word \"{L['trigger']}\"" if L.get("trigger") else "") + f". From {final}."}}
    with open(os.path.join(dest_dir, name + ".bitgen.json"), "w", encoding="utf-8") as f:
        json.dump(card, f, indent=2)
    sd = os.path.join(out, "samples")
    try:
        samples = sorted(f for f in os.listdir(sd) if re.search(r"\.(png|jpe?g|webp)$", f, re.I))
    except OSError:
        samples = []
    if samples:
        ext = os.path.splitext(samples[-1])[1].lower().replace(".jpg", ".jpeg")
        shutil.copy2(os.path.join(sd, samples[-1]), os.path.join(dest_dir, name + ".preview" + ext))
    with open(os.path.join(L["job_dir"], "installed.json"), "w") as f:
        json.dump({"file": dest, "from": final, "when": time.strftime("%Y-%m-%d %H:%M:%S")}, f)
    say(f"[lora] the LoRA is in ComfyUI's loras folder: trained/{name}.safetensors (the Model manager's LoRAs)")
    return dest


def read_st_header(path):
    """a .safetensors file's header (dict) and where its data starts"""
    with open(path, "rb") as f:
        n = int.from_bytes(f.read(8), "little")
        if n <= 0 or n > 100 * 1024 * 1024:
            raise ValueError(f"{path} is not a .safetensors file")
        head = json.loads(f.read(n).decode("utf-8"))
    return head, 8 + n


def merge_safetensors(files, dest):
    """join shards (diffusion_pytorch_model-0000N-of-0000M.safetensors) into one file, streamed (pure)"""
    tensors, meta = [], {}
    for fp in files:
        head, start = read_st_header(fp)
        for k, v in head.items():
            if k == "__metadata__":
                meta.update(v or {})
                continue
            tensors.append((k, v, fp, start))
    names = [t[0] for t in tensors]
    if len(set(names)) != len(names):
        raise ValueError("the shards share tensor names - not one model")
    out_head, off = {}, 0
    for k, v, fp, start in tensors:
        a, b = v["data_offsets"]
        out_head[k] = {"dtype": v["dtype"], "shape": v["shape"], "data_offsets": [off, off + (b - a)]}
        off += b - a
    meta = dict(meta)
    meta["bitgen"] = "joined by bitGen Studio (lora_worker.merge_safetensors)"
    out_head["__metadata__"] = {str(k): str(v) for k, v in meta.items()}
    hb = json.dumps(out_head, separators=(",", ":")).encode("utf-8")
    hb += b" " * ((8 - len(hb) % 8) % 8)
    tmp = dest + ".part"
    with open(tmp, "wb") as o:
        o.write(len(hb).to_bytes(8, "little"))
        o.write(hb)
        for k, v, fp, start in tensors:
            a, b = v["data_offsets"]
            with open(fp, "rb") as f:
                f.seek(start + a)
                left = b - a
                while left > 0:
                    ch = f.read(min(left, 64 * 1024 * 1024))
                    if not ch:
                        raise ValueError(f"{fp} is cut short")
                    o.write(ch)
                    left -= len(ch)
    os.replace(tmp, dest)
    return len(tensors)


def find_diffusers(out, name):
    """the newest transformer/ or unet/ folder ai-toolkit saved (the final one - <name>/ - first)"""
    cands = []
    for root, _dirs, files in os.walk(out):
        if os.path.basename(root) in ("transformer", "unet") and any(f.endswith(".safetensors") for f in files):
            cands.append(root)
    if not cands:
        return None
    final = [c for c in cands if os.path.basename(os.path.dirname(c)) == name]
    return max(final or cands, key=os.path.getmtime)


def finish_full(L):
    """a full fine-tune: one .safetensors in ComfyUI's diffusion_models/trained + its card + preview"""
    out, name = L["output"], L["name"]
    dest_dir = os.path.join(L["models_dir"], "trained") if L.get("models_dir") else os.path.join(L["job_dir"], "result")
    os.makedirs(dest_dir, exist_ok=True)
    dest = os.path.join(dest_dir, name + ".safetensors")
    src = find_diffusers(out, name)
    if src:
        shards = sorted(os.path.join(src, f) for f in os.listdir(src) if f.endswith(".safetensors"))
        say(f"[lora] joining {len(shards)} file(s) from {src} into one checkpoint")
        n = merge_safetensors(shards, dest)
        frm = os.path.relpath(src, out)
        say(f"[lora] {n} tensors -> {dest}")
    else:
        try:
            files = sorted(f for f in os.listdir(out) if f.endswith(".safetensors"))
        except OSError:
            files = []
        one = name + ".safetensors" if name + ".safetensors" in files else (files or [None])[-1]
        if not one:
            say("[lora] no diffusers folder or .safetensors in " + out)
            return None
        shutil.copy2(os.path.join(out, one), dest)
        frm = one
    card = {"v": 1, "user": {"title": name, "family": L.get("family") or "", "keywords": [L["trigger"]] if L.get("trigger") else [],
                             "released": date.today().isoformat(), "category": "image",
                             "description": f"Fine-tuned (every weight) in bitGen Studio's trainer (ai-toolkit) from {L.get('base', '')}: "
                                            f"{L.get('images', 0)} pictures, {L.get('steps', 0)} steps"
                                            + (f", trigger word \"{L['trigger']}\"" if L.get("trigger") else "")
                                            + (". Load it with Load Checkpoint (checkpoints/trained)." if L.get("comfy_cat") == "checkpoints" else ". Load it with Load Diffusion Model (diffusion_models/trained).")}}
    with open(os.path.join(dest_dir, name + ".bitgen.json"), "w", encoding="utf-8") as f:
        json.dump(card, f, indent=2)
    sd = os.path.join(out, "samples")
    try:
        samples = sorted(f for f in os.listdir(sd) if re.search(r"\.(png|jpe?g|webp)$", f, re.I))
    except OSError:
        samples = []
    if samples:
        ext = os.path.splitext(samples[-1])[1].lower().replace(".jpg", ".jpeg")
        shutil.copy2(os.path.join(sd, samples[-1]), os.path.join(dest_dir, name + ".preview" + ext))
    cat = L.get("comfy_cat") if L.get("models_dir") else ""
    with open(os.path.join(L["job_dir"], "installed.json"), "w") as f:
        json.dump({"file": dest, "from": frm, "kind": "checkpoint", "cat": cat, "when": time.strftime("%Y-%m-%d %H:%M:%S")}, f)
    if cat == "checkpoints":
        say(f"[lora] the fine-tuned checkpoint is in ComfyUI's checkpoints folder: trained/{name}.safetensors (Load Checkpoint)")
    elif cat:
        say(f"[lora] the fine-tuned model is in ComfyUI's {cat} folder: trained/{name}.safetensors (Load Diffusion Model)")
    else:
        say(f"[lora] the fine-tuned model is in {dest} - ComfyUI cannot read this model's format yet")
    return dest


def train(L):
    py, aitk = L["python"], L["aitk_dir"]
    if not os.path.exists(py) or not os.path.exists(os.path.join(aitk, "run.py")):
        say("[lora] ai-toolkit is not installed - the trainer's ⚙ Install ai-toolkit first")
        return 1
    env = dict(os.environ)
    env["PYTHONUNBUFFERED"] = "1"
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"
    env.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")
    # 3.498.0: what bitGen did with the last run's saves (lib/trainRun.js - never resume from another run's / a broken optimizer.pt)
    for note in L.get("notes") or []:
        say("[lora] " + str(note))
    # 3.496.0: 🩺 the same check as the trainer window's, before a run that may first download tens of GB
    say("[lora] checking the job before it starts…")
    r = probe(py, aitk, L["config"], L.get("vram") or 0)
    for c in r.get("checks") or []:
        mark = {"ok": "✓", "warn": "⚠", "bad": "✗"}.get(c.get("level"), "·")
        say(f"[lora] {mark} {c.get('what')}: {c.get('detail', '')}")
    if r.get("error"):
        say("[lora] ⚠ the check itself did not run: " + str(r["error"]))
    if r.get("checks") and not r.get("ok"):
        say("[lora] not started - fix the ✗ lines above (🩺 Check in the trainer window shows the same)")
        return 1
    say(f"[lora] training {L['name']} - {L.get('images', 0)} pictures, {L.get('steps', 0)} steps on {L.get('base', '')}"
        + (" (your own YAML)" if L.get("custom_yaml") else ""))
    code = run([py, "run.py", L["config"]], cwd=aitk, env=env, progress=True)
    if code != 0:
        say(f"[lora] ai-toolkit stopped (exit {code}) - the lines above say why; checkpoints so far are in {L['output']}")
        return code
    return 0 if (finish_full(L) if L.get("full") else finish(L)) else 1


def main():
    job = json.load(open(sys.argv[1], encoding="utf-8"))
    p = job.get("params") or {}
    L = p.get("lora") or {}
    mode = p.get("mode")
    if mode == "install_aitoolkit":
        return install(L)
    if mode == "lora_train":
        return logged(train, L)
    say("[lora] unknown mode " + str(mode))
    return 2


if __name__ == "__main__":
    sys.exit(main())
