#!/usr/bin/env node
// bitGen Studio - scripts/get-models.js (3.595.0): the ready-made models (A310, its cockpit and seat, the test airfield) into ext/pushpulldock/examples, as the app does when one is opened.
// The tests need them: scripts/ci-units.sh runs this first. Nothing to fetch = nothing done.
"use strict";
require("../lib/ppExamples").fetchAll().then(() => console.log("models: here"), (e) => { console.log("models: " + e.message); process.exit(1); });
