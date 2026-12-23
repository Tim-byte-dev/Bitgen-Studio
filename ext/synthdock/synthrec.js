/* bitGen Studio — ext/synthdock/synthrec.js (2.955.0): 🎹 THE SYNTH TAB's TAKE RECORDER (window.H3SynthRec).
 * Tim: "add a send to timeline button in keyboard, send last recorded piece, add a record button to looper and send button to send
 * last recorded piece to timeline".
 * Records what one part of the Synth tab plays - the keyboard's synth (● on the deck) or the looper and its pads (⏺ in the
 * looper) - as plain samples (no codec, a WAV when sent), so → 🎞 Timeline puts exactly that take on a new layer.
 *   create(ctx, node) -> {start(), stop({trim}) -> {chans: [L, R], sampleRate, seconds} | null, on()}
 *   create(ctx, node, {clock: true}) (2.960.0, the timeline's ● Rec): a 3rd channel carries the context's own clock (a
 *   ConstantSource ramping 1 per second), so stop() also gives t0 = the context time of the first sample - takes land on the
 *   timeline to the sample, whatever the browser's buffering (place(): each buffer put by its own clock).
 *   trimLead(chans, sr, thr) (pure) - the silence before the first sound cut off (a keyboard take starts at the first note)
 */
(function (root) {
  "use strict";
  function join(parts, n) { var out = new Float32Array(n), o = 0; parts.forEach(function (p) { out.set(p, o); o += p.length; }); return out; }
  /** the samples before the first one louder than thr (all channels) - cut, keeping 10 ms */
  function trimLead(chans, sr, thr) {
    thr = thr == null ? 0.0015 : thr;
    var n = chans[0].length, first = n;
    for (var c = 0; c < chans.length; c++) for (var i = 0; i < first; i++) if (Math.abs(chans[c][i]) > thr) { first = i; break; }
    if (first >= n) return chans.map(function () { return new Float32Array(0); });
    var from = Math.max(0, first - Math.round(sr * 0.01));
    return chans.map(function (ch) { return ch.slice(from); });
  }
  /* 3.521.0: the sound is taken on the browser's audio thread (an AudioWorklet), in pieces that say when they played: with the page
     busy for 0.4 s a take lost 0.35 s of its sound. prepare(ctx) loads it (synthdock.js, when the sound starts); not ready, or a
     browser without it (a phone over plain http) = the way before */
  var WORKLET = 'class H3Rec extends AudioWorkletProcessor{constructor(){super();this.B=1024;this.n=0;this.f=0;this.on=true;this.L=new Float32Array(this.B);this.R=new Float32Array(this.B);'
    + 'this.port.onmessage=()=>{this.send();this.port.postMessage({end:1});this.on=false}}'
    + 'send(){if(this.n)this.port.postMessage({f:this.f,L:this.L.slice(0,this.n),R:this.R.slice(0,this.n)});this.n=0}'
    + 'process(i){if(!this.on)return false;const a=i[0]&&i[0][0],b=(i[0]&&i[0][1])||a,k=a?a.length:128;if(!this.n)this.f=currentFrame;'
    + 'if(a){this.L.set(a,this.n);this.R.set(b,this.n)}else{this.L.fill(0,this.n,this.n+k);this.R.fill(0,this.n,this.n+k)}this.n+=k;if(this.n+k>this.B)this.send();return true}}registerProcessor("h3rec",H3Rec)';
  var ready = typeof WeakMap === "function" ? new WeakMap() : null;
  function prepare(ctx) {
    if (!ready || !ctx || !ctx.audioWorklet || !root.AudioWorkletNode || !root.Blob || !root.URL) return Promise.resolve(false);
    var was = ready.get(ctx); if (was) return was.p;
    var u = root.URL.createObjectURL(new root.Blob([WORKLET], { type: "text/javascript" })), st = { ok: false };
    st.p = ctx.audioWorklet.addModule(u).then(function () { st.ok = true; return true; }, function () { return false; }).then(function (v) { root.URL.revokeObjectURL(u); return v; });
    ready.set(ctx, st); return st.p;
  }
  function create(ctx, node, opt) {
    var wk = null, alive = false, ended = null, sp = null, mute = null, L = [], R = [], n = 0, running = false, clk = null, split = null, merge = null, t0 = null, tStart = 0, marks = [];
    return {
      on: function () { return running; },
      start: function () {
        if (running) return;
        L = []; R = []; n = 0; running = true;
        L = []; R = []; n = 0; t0 = null; tStart = ctx.currentTime; marks = [];
        var st = ready && ready.get(ctx);
        if (st && st.ok) {
          wk = new root.AudioWorkletNode(ctx, "h3rec", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 2, channelCountMode: "explicit", channelInterpretation: "speakers" });
          alive = true; mute = ctx.createGain(); mute.gain.value = 0;
          wk.port.onmessage = function (e) {
            var d = e.data; if (!alive) return;
            if (d.end) { if (ended) ended(); return; }
            marks.push([n, d.f / ctx.sampleRate, d.L.length]); L.push(d.L); R.push(d.R); n += d.L.length;
          };
          node.connect(wk); wk.connect(mute); mute.connect(ctx.destination); return;
        }
        var withClock = !!(opt && opt.clock && ctx.createConstantSource && ctx.createChannelMerger);
        sp = ctx.createScriptProcessor(4096, withClock ? 3 : 2, 2); mute = ctx.createGain(); mute.gain.value = 0;
        sp.onaudioprocess = function (e) {
          if (!running) return;
          var b = e.inputBuffer;
          if (withClock && b.numberOfChannels > 2) { var ck = b.getChannelData(2)[0]; if (ck > 0) { marks.push([n, ck, b.length]); if (t0 === null) t0 = ck - n / ctx.sampleRate; } } L.push(new Float32Array(b.getChannelData(0))); R.push(new Float32Array(b.numberOfChannels > 1 ? b.getChannelData(1) : b.getChannelData(0))); n += b.length;
        };
        if (withClock) {
          var now = ctx.currentTime; clk = ctx.createConstantSource(); clk.offset.setValueAtTime(now, now); clk.offset.linearRampToValueAtTime(now + 4000, now + 4000);
          split = ctx.createChannelSplitter(2); merge = ctx.createChannelMerger(3);
          node.connect(split); split.connect(merge, 0, 0); split.connect(merge, 1, 1); clk.connect(merge, 0, 2); merge.connect(sp); clk.start();
        } else node.connect(sp);
        sp.connect(mute); mute.connect(ctx.destination);
      },
      /** 3.521.0: stop, with what is still on its way from the audio thread -> a promise of stop()'s answer */
      stopLater: function (o) {
        var me = this; if (!running || !wk) return Promise.resolve(me.stop(o));
        return new Promise(function (ok) {
          var t = root.setTimeout(function () { ended = null; ok(me.stop(o)); }, 1500);
          ended = function () { root.clearTimeout(t); ended = null; ok(me.stop(o)); };
          wk.port.postMessage("stop");
        });
      },
      stop: function (o) {
        if (!running) return null;
        running = false;
        if (wk) { alive = false; try { node.disconnect(wk); } catch (e) { /* gone */ } try { wk.port.postMessage("stop"); wk.disconnect(); mute.disconnect(); } catch (e) { /* gone */ } wk = null; sp = null; return result(o); }
        try { node.disconnect(split || sp); } catch (e) { /* gone */ }
        try { if (clk) { clk.stop(); clk.disconnect(); merge.disconnect(); split.disconnect(); } } catch (e) { /* gone */ }
        clk = null; split = null; merge = null;
        try { sp.disconnect(); mute.disconnect(); } catch (e) { /* gone */ }
        return result(o);
      },
    };
    function result(o) {
        var chans = [join(L, n), join(R, n)], sr = ctx.sampleRate; if (!n) return null;
        var placed = marks.length ? place(marks, sr, chans) : null;   // 3.521.0: put in place first, the silence before it cut after (the other way round moved it)
        if (placed) chans = placed.chans;
        if (o && o.trim) chans = trimLead(chans, sr);
        if (!chans[0].length) return null;
        return { chans: chans, sampleRate: sr, seconds: chans[0].length / sr, t0: placed ? placed.t0 : (t0 === null ? tStart : t0), moved: placed ? placed.moved : 0 };
    }
  }
  /** every buffer put where its own clock says it played (pure): a browser can hand over a stale copy first, or drop buffers
   *  when busy - placed by the clock, a copy lands on itself and a dropped stretch stays silent. marks [[sample, clock, length]]
   *  -> {chans, t0 (context time of sample 0), moved (buffers that were not where counting samples would put them)} */
  function place(marks, sr, chans) {
    var t0 = Infinity, end = 0, moved = 0;
    marks.forEach(function (m) { t0 = Math.min(t0, m[1]); });
    marks.forEach(function (m) { end = Math.max(end, Math.round((m[1] - t0) * sr) + m[2]); });
    var out = chans.map(function () { return new Float32Array(end); }), first = marks[0];
    marks.forEach(function (m) {
      var dst = Math.round((m[1] - t0) * sr), len = Math.min(m[2], chans[0].length - m[0]);
      if (Math.abs(dst - (Math.round((first[1] - t0) * sr) + m[0] - first[0])) > 2) moved++;
      chans.forEach(function (ch, c) { out[c].set(ch.subarray(m[0], m[0] + len), dst); });
    });
    return { chans: out, t0: t0, moved: moved };
  }
  var api = { prepare: prepare, create: create, trimLead: trimLead, place: place };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.H3SynthRec = api;
})(typeof window !== "undefined" ? window : globalThis);
