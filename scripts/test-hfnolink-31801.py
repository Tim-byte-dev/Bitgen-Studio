#!/usr/bin/env python3
"""bitGen Studio — 3.18.1: lib/hfNoLink.js's Python preamble makes huggingface_hub COPY instead of symlink on Windows.
Tim's log: ✍ Continue's music-medium-800k download -> "OSError: [WinError 1314] A required privilege is not held by the client"
from huggingface_hub's _create_symlink (no Developer Mode / admin; the older library's thread race). This runs the preamble the
way an add-on download does (os.name set to 'nt' to stand in for Windows) and calls the library's own _create_symlink: the file
must arrive as a plain file, and os.symlink must never be called. Skips when huggingface_hub is not installed."""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
P = F = 0


def check(name, ok, got=None):
    global P, F
    if ok:
        P += 1
        print("PASS: " + name)
    else:
        F += 1
        print("FAIL: " + name + ("" if got is None else "\n      got " + repr(got)[:600]))


try:
    import huggingface_hub  # noqa: F401
except Exception:
    print("SKIP: huggingface_hub is not installed here")
    print("\nRESULT: 0 passed, 0 failed")
    sys.exit(0)

pre = subprocess.run(["node", "-e", "process.stdout.write(require('./lib/hfNoLink').PRE)"], cwd=ROOT, capture_output=True, text=True).stdout
check("the preamble comes from lib/hfNoLink.js and patches are_symlinks_supported only on Windows", "are_symlinks_supported" in pre and "_h3os.name == 'nt'" in pre, pre)
tmp = Path(tempfile.mkdtemp())
src, dst = tmp / "blobs" / "abc", tmp / "snapshots" / "rev" / "model.safetensors"
src.parent.mkdir(parents=True)
dst.parent.mkdir(parents=True)
src.write_bytes(b"weights")
prog = """
import os, sys, shutil, tempfile
import huggingface_hub.file_download            # loaded first (its imports need the real os.name)
os.name = 'nt'                                  # then stand in for Windows
calls = []
_real = os.symlink
def _no(*a, **k):
    calls.append(a)
    raise OSError(1314, 'A required privilege is not held by the client')
os.symlink = _no                                # Windows without Developer Mode
""" + pre + """
import huggingface_hub.file_download as fd
fd._create_symlink(sys.argv[1], sys.argv[2], new_blob=False)
print('SYMLINK_CALLS', len(calls))
print('IS_LINK', os.path.islink(sys.argv[2]))
print('CONTENT', open(sys.argv[2], 'rb').read().decode())
"""
r = subprocess.run([sys.executable, "-c", prog, str(src), str(dst)], capture_output=True, text=True)
out = r.stdout
check("on 'Windows' with no symlink rights the file arrives as a plain copy, and no symlink is even tried",
      r.returncode == 0 and "SYMLINK_CALLS 0" in out and "IS_LINK False" in out and "CONTENT weights" in out, (r.returncode, out, r.stderr[-400:]))
r2 = subprocess.run([sys.executable, "-c", prog.replace(pre, ""), str(src), str(tmp / "snapshots" / "rev" / "b.bin")], capture_output=True, text=True)
check("…(without the preamble the same call tries a symlink first - the patch is what stops it)", "SYMLINK_CALLS 0" not in r2.stdout, (r2.stdout, r2.stderr[-300:]))
for f in ("lib/speechAddons.js", "lib/cadGen.js", "lib/segment.js", "lib/setupModels.js"):
    s = (ROOT / f).read_text(encoding="utf-8")
    check(f"{f}: its Hugging Face download goes through hfNoLink (the preamble + HF_HUB_DISABLE_SYMLINKS)", 'require("./hfNoLink")' in s and "HN.env(" in s and ("HN.wrap(" in s or "HN.PRE" in s))
print(f"\n{P} passed, {F} failed")
print(f"RESULT: {F} failed")
sys.exit(1 if F else 0)
