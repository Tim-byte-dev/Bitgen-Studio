"""bitGen Studio — a clip's sound through the VOICE ISOLATOR (3.26.0): the voice kept, everything else taken away.

Tim: "continue with the commercial stuff" -> docs/EDITOR-GAP.md R1.4: Voice Isolator as a timeline clip effect (Premiere's
Enhance Speech). Inworld's Voice Isolator (Apache-2.0 code and weights, the 🎙 Voice conversation add-on's own venv - it is
what the voice chat streams through since 2.919) run over a whole file: ffmpeg decodes it to 48 kHz, the isolator cleans the
mono voice in its streaming mode (20 ms look-ahead, the delay taken back out), and `amount` mixes the clean voice with the
original (1 = only the voice). The result is a 48 kHz stereo wav as long as the source, so the compile can play it in the
clip's place with the clip's own in / out / speed (scripts/clipfx_render.py).

  python voice_isolate.py <in> <out.wav> <amount 0..1> [cpu|cuda|auto]
  stdout: {"progress": 0..1} lines, then {"ok": true, "seconds": n} (or {"error": "..."} and exit 1)
"""
import json
import subprocess
import sys
import wave

import numpy as np

SR = 48000
CHUNK = SR // 2            # half a second per push


def say(o):
    sys.stdout.write(json.dumps(o) + "\n")
    sys.stdout.flush()


def decode(src):
    """the file's sound as float32 stereo [n, 2] at 48 kHz"""
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vn", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True)
    if r.returncode != 0:
        raise RuntimeError((r.stderr or b"").decode("utf8", "replace").strip().splitlines()[-1:] or ["ffmpeg could not read it"])
    x = np.frombuffer(r.stdout, dtype="<f4")
    return x[: len(x) // 2 * 2].reshape(-1, 2)


def isolate(mono, device):
    from inworld import voice_isolation  # noqa: PLC0415 - the add-on's venv only
    kw = {"mode": "streaming", "lookahead_frames": 2}
    if device == "cuda" or device == "auto":
        try:
            import torch  # noqa: PLC0415
            if torch.cuda.is_available():
                kw["device"] = "cuda"
        except Exception:                                  # noqa: BLE001
            pass
    iso = voice_isolation.VoiceIsolator("inworld/voice-isolator", **kw)
    st = iso.stream()
    out = []
    n = len(mono)
    for i in range(0, n, CHUNK):
        out.append(np.asarray(st.push(mono[i:i + CHUNK]), dtype=np.float32).reshape(-1))
        say({"progress": round(min(1.0, (i + CHUNK) / max(1, n)) * 0.95, 3)})
    out.append(np.asarray(st.flush(as_numpy=True), dtype=np.float32).reshape(-1))
    y = np.concatenate(out) if out else np.zeros(0, dtype=np.float32)
    # the look-ahead delays the stream: what came out beyond the input's length is that delay at the front
    if len(y) > n:
        y = y[len(y) - n:]
    elif len(y) < n:
        y = np.concatenate([y, np.zeros(n - len(y), dtype=np.float32)])
    return y


def blend(stereo, voice, amount):
    """amount 1 = the clean voice on both sides; less = the original under it"""
    a = max(0.0, min(1.0, float(amount)))
    return stereo * (1.0 - a) + voice[:, None] * a


def write(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())


def main():
    if len(sys.argv) < 4:
        print(__doc__, file=sys.stderr)
        return 2
    src, out, amount = sys.argv[1], sys.argv[2], float(sys.argv[3])
    device = sys.argv[4] if len(sys.argv) > 4 else "auto"
    try:
        st = decode(src)
        if not len(st):
            raise RuntimeError("it has no sound")
        voice = isolate(st.mean(axis=1), device)
        write(out, blend(st, voice, amount))
        say({"ok": True, "seconds": round(len(st) / SR, 2)})
        return 0
    except Exception as e:                                 # noqa: BLE001
        say({"error": str(e)[:400]})
        return 1


if __name__ == "__main__":
    sys.exit(main())
