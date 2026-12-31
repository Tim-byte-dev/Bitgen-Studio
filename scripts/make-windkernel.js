#!/usr/bin/env node
/* bitGen Studio — scripts/make-windkernel.js (3.583.0): the wind tunnel's inner loop (ext/pushpulldock/ppwindcalc.js kernel()) as WebAssembly, four cells at a time.
 * It writes the loop in AssemblyScript (Apache-2.0, a tool only: nothing of it is in bitGen), compiles it and puts the result into ext/pushpulldock/ppwindkernel.js as text.
 *   node scripts/make-windkernel.js <folder with node_modules/assemblyscript>       (only needed when the loop changes; the .js is in the repo) */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process"), C = require("../ext/pushpulldock/ppwindcalc.js"), { CX, CY, CZ, W } = C, OPP = CX.map((x, i) => CX.findIndex((q, j) => q === -x && CY[j] === -CY[i] && CZ[j] === -CZ[i]));
const back = { s: { add: (a, b) => `(${a}+${b})`, sub: (a, b) => `(${a}-${b})`, mul: (a, b) => `(${a}*${b})`, div: (a, b) => `(${a}/${b})`, sqrt: (a) => `Mathf.sqrt(${a})`, k: (v) => `<f32>${Number(v).toPrecision(9)}`, load: (p) => `load<f32>(${p})`, store: (p, v) => `store<f32>(${p},${v});` }, v: { add: (a, b) => `f32x4.add(${a},${b})`, sub: (a, b) => `f32x4.sub(${a},${b})`, mul: (a, b) => `f32x4.mul(${a},${b})`, div: (a, b) => `f32x4.div(${a},${b})`, sqrt: (a) => `f32x4.sqrt(${a})`, k: (v) => `f32x4.splat(<f32>${Number(v).toPrecision(9)})`, load: (p) => `v128.load(${p})`, store: (p, v) => `v128.store(${p},${v});` } };
function cell(b, wall) {
  const o = back[b], L = [], n = b, sum = (l) => l.reduce((a, x) => o.add(a, x)), let_ = (k, e) => { L.push(`${wall && /^a/.test(k) ? "let" : "const"} ${k}${n}=${e};`); return k + n; }, a = CX.map((_, q) => let_("a" + q, o.load(`f+q${q}+p`)));
  if (wall) { L.push("const rr:f64=<f64>load<f32>(rho+p)-1.0;"); for (let q = 1; q < 19; q++) { L.push(`if(load<u8>(fl+i-d${q})==2){const b=load<f32>(f+${OPP[q]}*n4+p);a${q}s=b;`); [["x", CX], ["y", CY], ["z", CZ]].forEach(([k, D]) => { if (D[q]) L.push(`F${k}+=${(-2 * D[q]).toFixed(1)}*<f64>b;P${k}+=${(-2 * D[q] * W[q]).toFixed(12)}*rr;`); }); L.push("}"); } }
  const r = let_("r", sum(a)), ir = let_("ir", o.div(o.k(1), r)), mom = (D) => o.mul(o.sub(sum(a.filter((_, q) => D[q] > 0)), sum(a.filter((_, q) => D[q] < 0))), ir), u = let_("u", mom(CX)), v = let_("v", mom(CY)), w = let_("w", mom(CZ)), two = (A, B) => { const p = a.filter((_, q) => A[q] * B[q] > 0), m = a.filter((_, q) => A[q] * B[q] < 0); return m.length ? o.sub(sum(p), sum(m)) : sum(p); };
  const uu = let_("uu", o.mul(u, u)), vv = let_("vv", o.mul(v, v)), ww = let_("ww", o.mul(w, w)), th = o.k(1 / 3), xx = let_("pxx", o.sub(two(CX, CX), o.mul(r, o.add(th, uu)))), yy = let_("pyy", o.sub(two(CY, CY), o.mul(r, o.add(th, vv)))), zz = let_("pzz", o.sub(two(CZ, CZ), o.mul(r, o.add(th, ww)))), xy = let_("pxy", o.sub(two(CX, CY), o.mul(r, o.mul(u, v)))), xz = let_("pxz", o.sub(two(CX, CZ), o.mul(r, o.mul(u, w)))), yz = let_("pyz", o.sub(two(CY, CZ), o.mul(r, o.mul(v, w))));
  const pi = let_("pi", o.sqrt(o.add(o.add(o.mul(xx, xx), o.add(o.mul(yy, yy), o.mul(zz, zz))), o.mul(o.k(2), o.add(o.mul(xy, xy), o.add(o.mul(xz, xz), o.mul(yz, yz))))))), t0 = let_("t0", o.add(b === "v" ? "TAU" : "tau", o.load("sp+(x<<2)"))), te = let_("te", o.mul(o.k(0.5), o.add(t0, o.sqrt(o.add(o.mul(t0, t0), o.mul(o.mul(b === "v" ? "CSS" : "cs", pi), ir)))))), k = let_("k", o.mul(o.k(4.5), o.sub(o.k(1), o.div(o.k(1), te)))), base = let_("base", o.mul(r, o.sub(o.k(1), o.mul(o.k(1.5), o.add(uu, o.add(vv, ww)))))), tr = let_("tr", o.mul(th, o.add(xx, o.add(yy, zz))));
  L.push(o.store("rho+p", r), o.store("ux+p", u), o.store("uy+p", v), o.store("uz+p", w), o.store("g+p", o.mul(o.k(W[0]), o.sub(base, o.mul(k, tr)))));
  for (let q = 1; q < 19; q += 1) { const m = OPP[q]; if (m < q) continue; const part = [[CX[q], u], [CY[q], v], [CZ[q], w]].filter((e) => e[0]), first = part[0], e = let_("e" + q, part.slice(1).reduce((s, x) => (x[0] === first[0] ? o.add(s, x[1]) : o.sub(s, x[1])), first[1])), sg = first[0]; const pp = [[CX[q] * CX[q], xx], [CY[q] * CY[q], yy], [CZ[q] * CZ[q], zz]].filter((x) => x[0]).map((x) => x[1]), cr = [[CX[q] * CY[q], xy], [CX[q] * CZ[q], xz], [CY[q] * CZ[q], yz]].filter((x) => x[0]); let s = sum(pp); if (cr.length) { const t = o.mul(o.k(2), cr[0][1]); s = cr[0][0] > 0 ? o.add(s, t) : o.sub(s, t); }
    const ev = let_("ev" + q, o.mul(o.k(W[q]), o.add(o.add(base, o.mul(o.mul(o.k(4.5), r), o.mul(e, e))), o.mul(k, o.sub(s, tr))))), od = let_("od" + q, o.mul(o.mul(o.k(3 * W[q]), r), e)); L.push(o.store(`g+${q}*n4+p`, sg > 0 ? o.add(ev, od) : o.sub(ev, od)), o.store(`g+${m}*n4+p`, sg > 0 ? o.sub(ev, od) : o.add(ev, od))); }
  return L.join("\n");
}
const src = `let Fx:f64=0,Fy:f64=0,Fz:f64=0,Px:f64=0,Py:f64=0,Pz:f64=0;
export function room(bytes:i32):void{const need=(bytes+65535)>>16;const have=memory.size();if(need>have)memory.grow(need-have);}
export function force(k:i32):f64{return k==0?Fx:k==1?Fy:k==2?Fz:k==3?Px:k==4?Py:Pz;}
export function step(f:i32,g:i32,rho:i32,ux:i32,uy:i32,uz:i32,fl:i32,sp:i32,nx:i32,ny:i32,nz:i32,tau:f32,cs:f32):void{
const n4:i32=(nx*ny*nz)<<2,sy:i32=nx,sz:i32=nx*ny,TAU=f32x4.splat(tau),CSS=f32x4.splat(cs);Fx=0;Fy=0;Fz=0;Px=0;Py=0;Pz=0;
${CX.map((_, q) => `const d${q}:i32=${CX[q]}+(${CY[q]})*sy+(${CZ[q]})*sz;const q${q}:i32=${q}*n4-(d${q}<<2);`).join("\n")}
for(let z:i32=1;z<nz-1;z++)for(let y:i32=1;y<ny-1;y++){let i:i32=1+sy*y+sz*z;let x:i32=1;
while(x<nx-1){const p:i32=i<<2;
if(x<nx-4&&load<u32>(fl+i)==0){${cell("v", false)}
x+=4;i+=4;continue;}
const t:u8=load<u8>(fl+i);if(t<2){if(t==1){${cell("s", true)}}else{${cell("s", false)}}}
x++;i++;}}}
export function add(d:i32,s:i32,n:i32):void{let i:i32=0;for(;i<n-3;i+=4){const p=i<<2;v128.store(d+p,f32x4.add(v128.load(d+p),v128.load(s+p)));}for(;i<n;i++){const p=i<<2;store<f32>(d+p,load<f32>(d+p)+load<f32>(s+p));}}
`;
const from = process.argv[2] || ".", dir = fs.mkdtempSync(path.join(os.tmpdir(), "windk-")), ts = path.join(dir, "k.ts"), wasm = path.join(dir, "k.wasm"); fs.writeFileSync(ts, src);
execFileSync(process.execPath, [path.join(from, "node_modules/assemblyscript/bin/asc.js"), ts, "-o", wasm, "-O3", "--noAssert", "--runtime", "stub", "--enable", "simd", "--maximumMemory", "65536"], { stdio: "inherit" });
const b = fs.readFileSync(wasm); fs.writeFileSync(path.join(__dirname, "../ext/pushpulldock/ppwindkernel.js"), "/* bitGen Studio — ext/pushpulldock/ppwindkernel.js (3.583.0): the wind tunnel's inner loop, compiled (scripts/make-windkernel.js makes this file; the loop to read is kernel() in ppwindcalc.js) */\n(function (root) { \"use strict\"; const K = \"" + b.toString("base64") + "\"; if (typeof module !== \"undefined\" && module.exports) module.exports = K; else root.PPWindKernel = K; })(typeof window !== \"undefined\" ? window : typeof self !== \"undefined\" ? self : globalThis);\n");
console.log("kernel: " + b.length + " bytes"); fs.rmSync(dir, { recursive: true });
