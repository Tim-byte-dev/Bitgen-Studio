// lib/composeSize.js - 3.435.0 COMPOSE AT YOUR SIZE (Tim, 17 Dec: "when i want to compose an image in 16:9 and use 9:16 reference
// images it defaults to 9:16 and i don't get the edit i want").
//
// The edit graphs take their canvas from picture 1 (GetImageSize -> the latent / scheduler in FLUX.2, Klein, P-H3; Ideogram 4.6's
// ReferenceMultiLatent makes its empty latent from the first picture - ComfyUI comfy_extras/nodes_edit_model.py). So a 16:9 picture
// asked for with 9:16 pictures in the reference tray came back 9:16. Cropping picture 1 to 16:9 (what the image editor's ✏ Edit does,
// 2.698.0) would cut the people out - here the pictures stay whole as REFERENCES and the new picture is drawn at Basic Settings' Size.
//
// decide({width, height, images}) -> {compose, picture: [w, h] | null, why}: only when a size was sent (Basic Settings ▸ Override style
// on + a size picked - "Style's own" sends none) and picture 1's shape differs from it by more than 3 %. Same shape = the edit runs as
// before (picture 1's size; Ideogram's Snapback keeps the untouched pixels). scripts/comfy_image.py apply_compose_size does the graph.
"use strict";
const fs = require("fs");
const { sizeOf } = require("./realRefs");

/** a picture's size from its header: PNG / JPEG (lib/realRefs.js) + WebP (VP8 / VP8L / VP8X) -> [w, h] | null (pure) */
function dimsOf(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 30) return null;
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") {
    const kind = buf.toString("latin1", 12, 16);
    if (kind === "VP8X") return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
    if (kind === "VP8L") { const b = buf.readUInt32LE(21); return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]; }
    if (kind === "VP8 ") return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
    return null;
  }
  return sizeOf(buf);
}

/** a file's size, reading only its head (a JPEG's size can sit after big EXIF blocks - 256 KB) */
function dims(file) {
  try {
    const fd = fs.openSync(file, "r");
    try { const b = Buffer.alloc(262144), n = fs.readSync(fd, b, 0, b.length, 0); return dimsOf(b.subarray(0, n)); } finally { fs.closeSync(fd); }
  } catch (e) { return null; }
}

const TOL = Math.log(1.03);
const ratioText = (w, h) => { const g = (a, b) => (b ? g(b, a % b) : a), d = g(Math.round(w), Math.round(h)) || 1, a = w / d, b = h / d; return a <= 32 && b <= 32 ? `${a}:${b}` : (w / h).toFixed(2) + ":1"; };

/** should this render compose at width x height with the pictures as references? (pure apart from reading picture 1's header) */
function decide(o) {
  const W = +o.width, H = +o.height, imgs = Array.isArray(o.images) ? o.images : [];
  if (!(W > 0 && H > 0) || !imgs.length) return { compose: false, picture: null, why: "" };
  const pic = o.picture || dims(imgs[0]);
  if (pic && Math.abs(Math.log((W / H) / (pic[0] / pic[1]))) <= TOL) return { compose: false, picture: pic, why: "picture 1 already has that shape" };
  return { compose: true, picture: pic, why: `composed at ${W}×${H} (${ratioText(W, H)}) - the reference pictures` + (pic ? ` (picture 1 is ${ratioText(pic[0], pic[1])})` : "") + " are used whole, not cropped" };
}

module.exports = { dimsOf, dims, decide, ratioText };
