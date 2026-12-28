#!/usr/bin/env bash
# bitGen Studio — rebuild static/vendor/three-rt.min.js (3.562.0). Needs network once (npm); the app never does.
#   bash scripts/vendor/build-rt.sh
# three-gpu-pathtracer (MIT, Garrett Johnson) 0.0.27 = the last one that draws with WebGL 2 (0.0.29+ needs WebGPU) and takes our three r186.
# Two lines of ours go into its shader:
#   - a single light path brighter than 24 is held there (the white specks round glass and chrome);
#   - the lamp is looked for from ABOVE the surface, always. It was looked for from below whenever the next bounce of a rough surface pointed into it:
#     a white sheet in the sun came out at 74 % (scripts/test-raytrace562-ui.js measures it).
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$HERE/../.."
T="$(mktemp -d)"; cp "$HERE/rt-entry.js" "$T/"
cd "$T" && npm init -y >/dev/null && npm i --no-save --silent --legacy-peer-deps three@0.186.1 three-mesh-bvh@0.9.15 three-gpu-pathtracer@0.0.27 esbuild >/dev/null
python3 - <<'P'
p = "node_modules/three-gpu-pathtracer/src/materials/pathtracing/PhysicalPathTracingMaterial.js"
s = open(p, encoding="utf8").read(); a = "gl_FragColor.a *= opacity;"; assert s.count(a) == 1
b = "gl_FragColor.rgb += directLightContribution( - ray.direction, surf, state, hitPoint );"; assert s.count(b) == 1
s = s.replace(b, "gl_FragColor.rgb += directLightContribution( - ray.direction, surf, state, surf.volumeParticle ? hitPoint : stepRayOrigin( ray.origin, ray.direction, surf.faceNormal, surfaceHit.dist ) );   // bitGen: from above the surface")
open(p, "w", encoding="utf8").write(s.replace(a, "gl_FragColor.rgb = min( max( gl_FragColor.rgb, vec3( 0.0 ) ), vec3( 24.0 ) );   // bitGen: no single path brighter than this\n\t\t\t\t\t" + a))
P
echo 'module.exports = globalThis.H3THREE;' > three-shim.cjs
cat > build.mjs <<'B'
import { build } from "esbuild"; import path from "node:path";
await build({ entryPoints: ["rt-entry.js"], bundle: true, format: "iife", globalName: "H3THREERT", minify: true, legalComments: "eof", outfile: process.argv[2],
  plugins: [{ name: "three", setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: path.resolve("three-shim.cjs") })); } }] });
B
node build.mjs "$ROOT/static/vendor/three-rt.min.js"
{ cat node_modules/three-gpu-pathtracer/LICENSE; echo; echo "--- three-mesh-bvh ---"; cat node_modules/three-mesh-bvh/LICENSE; } > "$ROOT/static/vendor/LICENSE-three-rt.txt"
echo "built $(du -h "$ROOT/static/vendor/three-rt.min.js" | cut -f1)"
