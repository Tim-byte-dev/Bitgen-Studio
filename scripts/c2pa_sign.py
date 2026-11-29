"""bitGen Studio — 🔏 CONTENT CREDENTIALS signed into the exported files (3.30.0, EDITOR-GAP Round 1 item 7).

scripts/deliver.py finish() calls sign() last, with the master and every format made from it. The job's tl["c2pa"] comes
from lib/c2pa.forJob: {tool, manifest, alg, sign_cert, private_key, test, level} or {missing: true}.
For each file C2PA Tool (c2patool, MIT OR Apache-2.0) is run as
    c2patool <file> -m <manifest.json> -o <file>.c2pa<ext> -f
and the signed copy replaces the file. The manifest gets the file's own title and the signer (alg, sign_cert,
private_key); no timestamp server is asked (offline). Only formats C2PA can carry are signed - MP4 / MOV / M4A, WAV, MP3,
AVI, PNG / JPEG / WebP / GIF; WebM / MKV / MXF are listed as skipped.
  signable(name) -> bool          manifest_for(cfg, title) -> dict      (pure)
  sign(files, cfg, say, runner=None) -> {signed: [names], skipped: [names], failed: [names]}
"""
import json
import os
import subprocess
import tempfile
from pathlib import Path

SIGNABLE = {".mp4", ".m4v", ".mov", ".m4a", ".wav", ".mp3", ".avi", ".png", ".jpg", ".jpeg", ".webp", ".gif"}


def signable(name):
    return Path(str(name)).suffix.lower() in SIGNABLE


def manifest_for(cfg, title):
    m = json.loads(json.dumps(cfg.get("manifest") or {}))
    m["title"] = str(title)
    m["alg"] = cfg.get("alg") or "es256"
    m["sign_cert"] = str(cfg.get("sign_cert") or "")
    m["private_key"] = str(cfg.get("private_key") or "")
    m.pop("ta_url", None)                                          # offline: no timestamp server
    return m


def _run(cmd):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, errors="replace", timeout=900, stdin=subprocess.DEVNULL)
        return r.returncode, (r.stderr or r.stdout or "").strip()
    except (OSError, subprocess.TimeoutExpired) as e:
        return 1, str(e)


def sign(files, cfg, say, runner=None):
    out = {"signed": [], "skipped": [], "failed": []}
    if not cfg:
        return out
    if cfg.get("missing"):
        say("[worker] 🔏 Content Credentials: " + (cfg.get("why") or "C2PA Tool is not installed - nothing was signed (Settings ▸ Add-ons ▸ C2PA Tool)"))
        return out
    tool = cfg.get("tool")
    if not tool or not Path(tool).exists():
        say("[worker] 🔏 Content Credentials: C2PA Tool is missing - nothing was signed (reinstall it in Settings ▸ Add-ons)")
        return out
    run = runner or _run
    lvl = {"all": "made by AI", "some": "partly made by AI"}.get(cfg.get("level"), "no AI renders in it")
    say("[worker] 🔏 Content Credentials: " + lvl + ("; signed with C2PA's TEST certificate - viewers show the signer as untrusted until you set your own (📤 Export ▸ 🔏)" if cfg.get("test") else "; signed with your certificate"))
    seen = set()
    for f in files:
        p = Path(f)
        if not p.exists() or str(p) in seen:
            continue
        seen.add(str(p))
        if not signable(p.name):
            out["skipped"].append(p.name)
            continue
        fd, mpath = tempfile.mkstemp(suffix=".json", prefix="c2pa_")
        tmp = p.with_name(p.stem + ".c2pa" + p.suffix)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                json.dump(manifest_for(cfg, p.name), fh)
            rc, msg = run([str(tool), str(p), "-m", mpath, "-o", str(tmp), "-f"])
            if rc == 0 and tmp.exists() and tmp.stat().st_size > 0:
                os.replace(tmp, p)
                out["signed"].append(p.name)
            else:
                out["failed"].append(p.name)
                say(f"[worker] 🔏 {p.name}: signing failed - " + ((msg.splitlines() or ["no answer"])[-1][:300]))
        finally:
            try:
                os.unlink(mpath)
            except OSError:
                pass
            if tmp.exists():
                try:
                    tmp.unlink()
                except OSError:
                    pass
    say("[worker] 🔏 Content Credentials: " + (", ".join(out["signed"]) + " signed" if out["signed"] else "nothing signed")
        + (" · not a C2PA format (left as it is): " + ", ".join(out["skipped"]) if out["skipped"] else "")
        + (" · failed: " + ", ".join(out["failed"]) if out["failed"] else ""))
    return out
