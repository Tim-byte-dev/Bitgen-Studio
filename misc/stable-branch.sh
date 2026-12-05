#!/usr/bin/env bash
# bitGen Studio — misc/stable-branch.sh (3.185.0): MOVE THE "stable" BRANCH ONTO THE NEWEST VERSION A TESTER VERIFIED.
# Run by .github/workflows/stable.yml (every 30 minutes, and by hand); scripts/test-stablebranch3185.js runs it on a
# scratch repo. Tim: "update only versions verified working by a registered tester. when user clones the repo or installs
# only the verified components will be available to them".
#   1. the Community server's ?a=verified (no sign-in) -> the newest verified version (a tester's ✓ and no ✗, or an admin's
#      promote; not held) - nothing verified yet / no answer = nothing done;
#   2. the LAST commit on main whose package.json says that version (main's head when it still does; else the parent of
#      the commit that moved package.json past it);
#   3. stable is moved there (forced - an admin's hold moves it BACK) unless it is there already.
# Env: BGC_VERIFIED_URL (default the real server), REMOTE (origin), MAIN (main), STABLE (stable), DRY=1 (print only).
set -euo pipefail
URL="${BGC_VERIFIED_URL:-https://tigerart.com.au/bitgen-community/api.php?a=verified}"
REMOTE="${REMOTE:-origin}"; MAIN="${MAIN:-main}"; STABLE="${STABLE:-stable}"
J="$(curl -fsS --max-time 30 "$URL" || true)"
if [ -z "$J" ]; then echo "the Community server did not answer - nothing done"; exit 0; fi
V="$(printf '%s' "$J" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);const v=j&&j.verified&&j.verified.version;process.stdout.write(/^\d+\.\d+\.\d+$/.test(v||"")?v:"")}catch(e){}})')"
if [ -z "$V" ]; then echo "nothing verified yet - $STABLE stays where it is"; exit 0; fi
git fetch --quiet "$REMOTE" "$MAIN"
git fetch --quiet "$REMOTE" "$STABLE" 2>/dev/null || true
ver_at() { git show "$1:package.json" 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(String(JSON.parse(s).version||""))}catch(e){}})'; }
M="$(git rev-parse "refs/remotes/$REMOTE/$MAIN")"
if [ "$(ver_at "$M")" = "$V" ]; then T="$M"
else
  # the newest commit on main that added or removed the line = the one that moved past it (or brought it in)
  N="$(git log "$M" --max-count=1 --format=%H -S"\"version\": \"$V\"" -- package.json)"
  if [ -z "$N" ]; then echo "::warning::$V is verified but no commit on $MAIN has it - nothing done"; exit 0; fi
  if [ "$(ver_at "$N")" = "$V" ]; then T="$N"; else T="$(git rev-parse "$N^")"; fi
fi
if [ "$(ver_at "$T")" != "$V" ]; then echo "::warning::the commit found ($T) is not $V - nothing done"; exit 0; fi
CUR="$(git rev-parse -q --verify "refs/remotes/$REMOTE/$STABLE" || true)"
if [ "$CUR" = "$T" ]; then echo "$STABLE is already $V ($T)"; exit 0; fi
echo "moving $STABLE to $V ($T)${CUR:+ - was $(ver_at "$CUR") ($CUR)}"
if [ "${DRY:-}" = "1" ]; then exit 0; fi
git push --force "$REMOTE" "$T:refs/heads/$STABLE"
