#!/usr/bin/env python3
"""3.452.0 - ai-toolkit's install (misc/lora_worker.py). Tim (18 Dec): "AI toolkit won't install inside bitgen".
ai-toolkit wants Python 3.10 - 3.12 (scipy==1.12.0 and other pins have no wheels for 3.13+) and its diffusers line is git+https (no git = no
install). Checked: the requirements flattened (its -r followed), git+ -> a zip without git, kept with git; the venv's Python decided."""
import os, sys, tempfile, shutil, importlib.util
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
spec = importlib.util.spec_from_file_location("lw", os.path.join(ROOT, "misc", "lora_worker.py")); lw = importlib.util.module_from_spec(spec); spec.loader.exec_module(lw)
P = F = 0
def ok(c, m, got=None):
    global P, F
    if c: P += 1; print("PASS", m)
    else: F += 1; print("FAIL", m, "" if got is None else repr(got)[:500])
d = tempfile.mkdtemp()
try:
    open(os.path.join(d, "requirements.txt"), "w").write("-r requirements_base.txt\nscipy==1.12.0\n")
    open(os.path.join(d, "requirements_base.txt"), "w").write("torchao==0.10.0\nsafetensors\ngit+https://github.com/huggingface/diffusers.git@c943837899b16cbae2f619b8dd4f7bb6f07dd81a\n#pip install git+https://github.com/huggingface/diffusers.git@refs/pull/13432/head\ntransformers==5.5.3\n")
    f = lw.flat_requirements(d, False); t = open(f).read()
    ok("https://github.com/huggingface/diffusers/archive/c943837899b16cbae2f619b8dd4f7bb6f07dd81a.zip" in t and "git+" not in t.split("#pip")[0].replace("#pip", ""), "no git: the diffusers git+https line -> its commit's zip (pip needs no git)", t)
    ok("scipy==1.12.0" in t and "torchao==0.10.0" in t and "transformers==5.5.3" in t and "-r " not in t, "its -r requirements_base.txt followed: one file with every line", t)
    ok("#pip install git+https" in t, "a comment line stays a comment", t)
    t2 = open(lw.flat_requirements(d, True)).read()
    ok("git+https://github.com/huggingface/diffusers.git@c943837899b16cbae2f619b8dd4f7bb6f07dd81a" in t2, "with git: kept as it is", t2)
    ok(lw.GIT_REQ.match("git+https://github.com/o/r") and lw.GIT_REQ.match("git+https://github.com/o/r").group(3) is None, "a git+ line without @rev -> HEAD's zip")
    ok(lw.py_minor(sys.executable) == sys.version_info[1], "py_minor: this Python's minor version")
    ok(lw.py_minor(os.path.join(d, "no-python")) == -1, "py_minor: no such Python -> -1")
    ok(lw.FITS == (10, 11, 12), "ai-toolkit's Pythons: 3.10 - 3.12")
    # a venv of a Python that does not fit is made again: a fake venv whose python reports 3.13
    v = os.path.join(d, "venv"); bindir = os.path.join(v, "Scripts" if lw.IS_WIN else "bin"); os.makedirs(bindir)
    fake = lw.venv_python(v)
    open(fake, "w").write("#!/bin/sh\necho 13\n"); os.chmod(fake, 0o755)
    calls = []
    real_run = lw.run
    lw.run = lambda cmd, cwd=None, env=None, progress=False: (calls.append(cmd), 1)[1]   # nothing really made here
    sys_minor = sys.version_info[1]
    r = lw.make_venv(v, d)
    ok(not os.path.exists(fake) and calls, "a venv made with Python 3.13 is removed and made again (here: the stand-in run makes nothing)", calls[:2])
    if sys_minor in lw.FITS:
        ok(calls[0][:3] == [sys.executable, "-m", "venv"], "this Python fits (3.%d): the venv is made from it" % sys_minor, calls[0])
    else:
        ok(any("venv" in c for c in calls), "this Python does not fit: another / uv is tried", calls)
    lw.run = real_run
    src = open(os.path.join(ROOT, "misc", "lora_worker.py"), encoding="utf8").read()
    ok("make_venv(venv, os.path.dirname(os.path.abspath(aitk)))" in src and "flat_requirements(aitk, bool(shutil.which(\"git\")))" in src, "install() uses both")
finally:
    shutil.rmtree(d, ignore_errors=True)
print("RESULT: %d passed, %d failed" % (P, F)); sys.exit(1 if F else 0)
