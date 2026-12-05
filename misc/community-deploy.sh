#!/usr/bin/env bash
# bitGen Studio — misc/community-deploy.sh (3.186.0): PUT THE COMMUNITY SERVER ON THE WEBSITE BY ITSELF.
# Tim: "can you bring the folders into the website automatically?" - until now community/ (api.php, relay.php, lib/) was
# uploaded by hand. Run by .github/workflows/stable.yml (the verified version -> tigerart.com.au, after stable moved) and
# .github/workflows/community.yml (main -> the test host, by hand or when main's community/ changes);
# scripts/test-communitydeploy3186.js runs it against a fake lftp.
#   1. the community/ folder as it is at REF (stable / main / a commit) - git's own copy, not the working folder;
#   2. nothing done when the website already has that exact folder (its git tree id, kept in .bitgen-tree up there);
#   3. else uploaded over FTPS (or sftp://) with lftp: new and changed files only. NEVER deleted on the website, NEVER
#      config.php (the database password), the database (*.db / *.sqlite), notes/ or the *.md files;
#   4. api.php?a=info must answer {"ok":true} afterwards (the first request also adds any new tables / columns),
#      then .bitgen-tree is written (a failed check leaves it, so the next run uploads again).
# Env: FTP_HOST (host or ftp:// / sftp:// URL; empty = no secrets, nothing done), FTP_USER, FTP_PASS, FTP_DIR (the folder
# on the host: Plesk httpdocs/bitgen-community, cPanel public_html/bitgen-community), SITE (the api.php URL to check),
# REF (default HEAD), FTP_INSECURE=1 (the FTP server's certificate is not checked - a Plesk server whose FTP has only
# its self-signed one), DRY=1 (say what would happen), LFTP (default lftp), FORCE=1 (upload even when unchanged).
set -euo pipefail
REF="${REF:-HEAD}"
if [ -z "${FTP_HOST:-}" ]; then echo "no FTP login in the secrets - the website was not updated (see misc/community-deploy.sh)"; exit 0; fi
: "${FTP_USER:?FTP_USER is not set}"; : "${FTP_PASS:?FTP_PASS is not set}"
FTP_DIR="${FTP_DIR:-httpdocs/bitgen-community}"
SITE="${SITE:-https://tigerart.com.au/bitgen-community/api.php}"
LFTP="${LFTP:-lftp}"
TREE="$(git rev-parse "$REF:community")"
VER="$(git show "$REF:package.json" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(String(JSON.parse(s).version||""))}catch(e){}})')"
echo "community/ at $REF (bitGen $VER, tree $TREE) -> $FTP_HOST:$FTP_DIR"
SSL="set ftp:ssl-force true; set ftp:ssl-protect-data true; set ssl:verify-certificate $([ "${FTP_INSECURE:-}" = 1 ] && echo no || echo yes)"
NET="set net:max-retries 3; set net:timeout 30; set net:reconnect-interval-base 5"
export LFTP_PASSWORD="$FTP_PASS"
lf() { "$LFTP" -u "$FTP_USER" --env-password -e "$SSL; $NET; $1; bye" "$FTP_HOST"; }
HAVE="$(lf "cat $FTP_DIR/.bitgen-tree" 2>/dev/null | tr -d '[:space:]' || true)"
if [ "$HAVE" = "$TREE" ] && [ "${FORCE:-}" != 1 ]; then echo "the website already has this community/ - nothing uploaded"; exit 0; fi
echo "the website has ${HAVE:-no marker (never uploaded by this job)} - uploading"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
git archive "$REF" community | tar -x -C "$TMP"
SRC="$TMP/community"
rm -rf "$SRC/notes" "$SRC/config.php"; find "$SRC" \( -name '*.md' -o -name '*.db' -o -name '*.sqlite' -o -name '*.sqlite3' \) -delete
echo "$(cd "$SRC" && find . -type f | sort | sed 's|^\./||' | tr '\n' ' ')"
if [ "${DRY:-}" = 1 ]; then echo "DRY: would upload the files above, check $SITE?a=info and write .bitgen-tree"; exit 0; fi
# mirror -R: uploads what is new or changed; without --delete nothing on the website is removed (config.php stays)
lf "mkdir -p -f $FTP_DIR; mirror -R --no-perms --verbose=1 --exclude-glob config.php $SRC $FTP_DIR"
J="$(curl -fsS --max-time 30 "$SITE?a=info" || true)"
if ! printf '%s' "$J" | grep -q '"ok":true'; then
  echo "::error::uploaded, but $SITE?a=info did not answer {\"ok\":true}: ${J:0:300}"; exit 1
fi
printf '%s\n' "$TREE" > "$TMP/.bitgen-tree"
lf "put -O $FTP_DIR $TMP/.bitgen-tree"
echo "the website has bitGen $VER's community/ now ($SITE answers)"
