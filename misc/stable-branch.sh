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
#   3.605.0 (Tim: "digital signing in place so if git gets hacked it doesn't hack everyone"): once lib/updateKeys.js has a key, the version must be
#   SIGNED too (the Community server's ?a=signature): stable goes to the signed commit, and the signature is kept on the "signatures" branch as
#   well. Not what protects people - every install checks for itself before it changes a file - but stable never offers what they would refuse.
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
SIGN="$(cd "$(dirname "$0")/.." && pwd)/lib/updateSign.js"
if [ "$(node "$SIGN" keys)" != "0" ]; then
  F="$(mktemp)"; trap 'rm -f "$F"' EXIT
  curl -fsS --max-time 30 "${BGC_SIGNATURE_URL:-https://tigerart.com.au/bitgen-community/api.php?a=signature}&v=$V" -o "$F" 2>/dev/null || true
  if [ ! -s "$F" ]; then echo "::notice::$V is verified but not signed yet - $STABLE stays where it is"; exit 0; fi
  if ! T="$(node "$SIGN" check "$F" "$V" 2>&1)"; then echo "::warning::the signature of $V is not good ($T) - $STABLE stays where it is"; exit 0; fi
  if ! git merge-base --is-ancestor "$T" "$M"; then echo "::warning::the signed commit of $V is not on $MAIN - nothing done"; exit 0; fi
  git fetch --quiet "$REMOTE" "+refs/heads/signatures:refs/remotes/$REMOTE/signatures" 2>/dev/null || true
  OLD="$(git rev-parse -q --verify "refs/remotes/$REMOTE/signatures" || true)"; B="$(git hash-object -w "$F")"
  TREE="$({ if [ -n "$OLD" ]; then git ls-tree "$OLD" | grep -v "	$V.json\$" || true; fi; printf '100644 blob %s\t%s.json\n' "$B" "$V"; } | git mktree)"
  if [ -z "$OLD" ] || [ "$(git rev-parse "$OLD^{tree}")" != "$TREE" ]; then
    export GIT_AUTHOR_NAME=bitgen GIT_AUTHOR_EMAIL=bitgen@users.noreply.github.com GIT_COMMITTER_NAME=bitgen GIT_COMMITTER_EMAIL=bitgen@users.noreply.github.com
    C="$(git commit-tree "$TREE" ${OLD:+-p "$OLD"} -m "the signature of $V")"
    if [ "${DRY:-}" != "1" ]; then git push --quiet "$REMOTE" "$C:refs/heads/signatures"; echo "kept the signature of $V"; fi
  fi
fi
if [ "$(ver_at "$T")" != "$V" ]; then echo "::warning::the commit found ($T) is not $V - nothing done"; exit 0; fi
CUR="$(git rev-parse -q --verify "refs/remotes/$REMOTE/$STABLE" || true)"
if [ "$CUR" = "$T" ]; then echo "$STABLE is already $V ($T)"; exit 0; fi
echo "moving $STABLE to $V ($T)${CUR:+ - was $(ver_at "$CUR") ($CUR)}"
if [ "${DRY:-}" = "1" ]; then exit 0; fi
git push --force "$REMOTE" "$T:refs/heads/$STABLE"
