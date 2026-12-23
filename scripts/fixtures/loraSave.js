/* bitGen Studio 3.522.0 - a small real .safetensors like ai-toolkit's LoRA saves (one tensor + its step in the metadata) for the tests.
 * bytes(step, size) -> Buffer; write(file, step, size, mtimeSeconds) */
"use strict";
const fs = require("fs");
function bytes(step, size) {
  const n = size || 4096, h = { "lora.down.weight": { dtype: "F32", shape: [n / 4], data_offsets: [0, n] } }; if (step != null) h.__metadata__ = { training_info: JSON.stringify({ step, epoch: 1 }), ss_output_name: "t" };
  const j = Buffer.from(JSON.stringify(h)), l = Buffer.alloc(8); l.writeBigUInt64LE(BigInt(j.length)); return Buffer.concat([l, j, Buffer.alloc(n, step || 1)]);
}
function write(file, step, size, t) { fs.writeFileSync(file, bytes(step, size)); if (t) fs.utimesSync(file, t, t); }
module.exports = { bytes, write };
