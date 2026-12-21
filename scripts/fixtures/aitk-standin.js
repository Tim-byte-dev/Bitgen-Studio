/* bitGen Studio 3.496.0 - the stand-in ai-toolkit's Python side for the browser tests (test-ui520-ui, test-ui521-ui): since 3.496.0 the
 * app only calls ai-toolkit ready after misc/aitk_probe.py imported torch and ai-toolkit's own job loader with its Python, and a run
 * starts only after the same probe read the job with ai-toolkit's own config classes. These stubs answer like the real ones (a CUDA card,
 * config classes that take any keys, every arch known). stub(dir) writes them into the stand-in's folder; waitReady(api) waits for the
 * app's background check. Never used against a real ai-toolkit (stub() refuses a folder that has its real toolkit/). */
"use strict";
const fs = require("fs");
const path = require("path");
function stub(AT) {
  if (fs.existsSync(path.join(AT, "toolkit", "stable_diffusion_model.py"))) throw new Error("a REAL ai-toolkit is in " + AT + " - not stubbing it");
  const w = (rel, text) => { const f = path.join(AT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  w("torch/__init__.py", [
    "__version__ = '2.13.0+cu130'",
    "class _P:\n    name = 'Stand-in RTX'\n    total_memory = 32 * 1024 ** 3",
    "class cuda:\n    @staticmethod\n    def is_available(): return True\n    @staticmethod\n    def get_device_properties(i): return _P()\n    @staticmethod\n    def is_bf16_supported(): return True",
    "class version:\n    cuda = '13.0'", ""].join("\n"));
  w("toolkit/__init__.py", "");
  w("toolkit/job.py", "def get_job(*a, **k):\n    return None\n");
  w("toolkit/config_modules.py", ["class _C:\n    def __init__(self, **kw):\n        self.__dict__.update(kw)",
    "class ModelConfig(_C):\n    def __init__(self, **kw):\n        super().__init__(**kw)\n        self.arch = str(kw.get('arch') or 'sd1').split(':')[0]",
    "class TrainConfig(_C): pass", "class DatasetConfig(_C): pass", "class SampleConfig(_C): pass", "class SaveConfig(_C): pass", ""].join("\n"));
  w("toolkit/util/__init__.py", "");
  w("toolkit/util/get_model.py", "class StandIn: pass\ndef get_model_class(config):\n    return StandIn\n");
}
/** wait until GET /api/loratrain says ai-toolkit is ready (the app checks it in the background) -> the aitk object */
async function waitReady(api, ms) {
  const end = Date.now() + (ms || 40000);
  let a = null;
  for (let first = true; Date.now() < end; first = false) {
    if (first) await api("/api/loratrain/aitk/recheck", {}).catch(() => null);
    a = ((await api("/api/loratrain").catch(() => ({}))) || {}).aitk;
    if (a && (a.state === "ready" || a.state === "broken")) return a;
    await new Promise((r) => setTimeout(r, 700));
  }
  return a;
}
module.exports = { stub, waitReady };
