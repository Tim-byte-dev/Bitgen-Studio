// bitGen Studio — lib/trackDyn.js (3.26.0): a track's ⚡ dynamics (gate, de-esser, compressor, limiter) as /api/export
// sends them to the compile - static/trackdyn.js (the same file the 🎚 mixer uses) re-exported; scripts/mixfx.py track_dyn
// builds the ffmpeg chain on the track's own bus.
"use strict";
module.exports = require("../static/trackdyn.js");
