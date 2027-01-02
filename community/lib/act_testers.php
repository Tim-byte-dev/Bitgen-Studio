<?php
// bitGen Community (3.185.0) - TESTERS AND VERIFIED RELEASES.
// Tim (verbatim): "can we add tester as a category of user in the db, so i can be admin + tester and other testers can be
// assigned when requested by them. this way new releases won't go to the public immediately in case something breaks.
// update only versions verified working by a registered tester. when user clones the repo or installs only the verified
// components will be available to them" + "i think 1 tester is ok to release".
//
//   A member asks to be a tester (tester_request); an admin says yes / no (admin_tester). Admins are testers too.
//   A tester runs a new version and says ✓ works / ✗ broken (release_verdict - one verdict per tester per version, the
//   newest counts). A version is VERIFIED when a tester said ✓ and no tester says ✗ - or an admin promoted it; an admin
//   can hold one back (admin_release). "verified" (no sign-in, GET too) = the newest verified version: the repo's GitHub
//   job (.github/workflows/stable.yml) moves the "stable" branch - what everyone else installs and updates to - onto it.
declare(strict_types=1);
if (!defined('BGC')) { http_response_code(404); exit; }

const BGC_VERSION_RE = '/^\d{1,4}\.\d{1,4}\.\d{1,4}$/D';

function is_tester(array $u): bool
{
    return is_admin($u) || (int) ($u['tester'] ?? 0) === 1;
}

function v_version(array $b): string
{
    $v = $b['version'] ?? null;
    if (!is_string($v) || !preg_match(BGC_VERSION_RE, $v)) throw new ApiError(400, '"version" must be a version like 3.185.0.');
    return $v;
}

/** "3.185.0" -> a number that sorts versions (each part up to 9999) */
function version_key(string $v): int
{
    [$a, $b, $c] = array_map('intval', explode('.', $v));
    return ($a * 10000 + $b) * 10000 + $c;
}

/** a member: please make me a tester -> {tester, asked} */
function act_tester_request(array $b, array $me): array
{
    if (is_tester($me)) return ['tester' => true, 'asked' => false];
    if ((int) ($me['banned'] ?? 0) === 1) throw new ApiError(403, 'Not now.');
    q('UPDATE bgc_users SET tester_asked = ? WHERE id = ?', [now_ms(), (int) $me['id']]);
    return ['tester' => false, 'asked' => true];
}

/** the verdicts on a version -> {ok: n, broken: n, state, mine: true | false | null, notes: [{handle, ok, note, at}]} */
function release_tally(string $version, ?int $myId = null): array
{
    $rows = q_all('SELECT v.ok, v.note, v.at, v.user_id, u.handle FROM bgc_verdicts v LEFT JOIN bgc_users u ON u.id = v.user_id WHERE v.version = ? ORDER BY v.at DESC', [$version]);
    $ok = 0; $broken = 0; $mine = null; $notes = [];
    foreach ($rows as $r) {
        if ((int) $r['ok'] === 1) $ok++; else $broken++;
        if ($myId !== null && (int) $r['user_id'] === $myId) $mine = (int) $r['ok'] === 1;
        $notes[] = ['handle' => (string) ($r['handle'] ?? '(left)'), 'ok' => (int) $r['ok'] === 1, 'note' => (string) $r['note'], 'at' => iso((int) $r['at'])];
    }
    $state = (string) (q_val('SELECT state FROM bgc_releases WHERE version = ?', [$version]) ?? '');
    return ['version' => $version, 'ok' => $ok, 'broken' => $broken, 'state' => $state, 'mine' => $mine, 'notes' => $notes];
}

/** is it released to everyone? promoted by an admin, or a tester's ✓ and no ✗ - and not held */
function release_is_verified(array $t): bool
{
    if ($t['state'] === 'held') return false;
    if ($t['state'] === 'promoted') return true;
    return $t['ok'] >= 1 && $t['broken'] === 0;
}

/** a tester: {version, works: bool, note?} -> the version's tally */
function act_release_verdict(array $b, array $me): array
{
    if (!is_tester($me)) throw new ApiError(403, 'Only a tester can say whether a version works - ask to be one first.');
    $version = v_version($b);
    $works = v_bool($b, 'works');
    $note = isset($b['note']) && $b['note'] !== '' ? v_text($b, 'note', 0, 600, true, 'The note') : '';
    db_tx(static function () use ($version, $works, $note, $me): void {
        q('DELETE FROM bgc_verdicts WHERE version = ? AND user_id = ?', [$version, (int) $me['id']]);
        q('INSERT INTO bgc_verdicts (version, user_id, ok, note, at) VALUES (?, ?, ?, ?, ?)', [$version, (int) $me['id'], $works, $note, now_ms()]);
    });
    $t = release_tally($version, (int) $me['id']);
    return ['release' => $t + ['verified' => release_is_verified($t)], 'verified' => verified_now()];
}

/** a tester: {version} -> its tally (and my own verdict) */
function act_release_status(array $b, array $me): array
{
    if (!is_tester($me)) throw new ApiError(403, 'Only a tester can see that.');
    $t = release_tally(v_version($b), (int) $me['id']);
    return ['release' => $t + ['verified' => release_is_verified($t)], 'verified' => verified_now()];
}

/** the newest verified version -> {version, at} | null */
function verified_now(): ?array
{
    $vs = array_unique(array_merge(
        array_map(static fn ($r) => (string) $r['version'], q_all('SELECT DISTINCT version FROM bgc_verdicts')),
        array_map(static fn ($r) => (string) $r['version'], q_all('SELECT version FROM bgc_releases'))
    ));
    $vs = array_values(array_filter($vs, static fn ($v) => (bool) preg_match(BGC_VERSION_RE, $v)));
    usort($vs, static fn ($a, $c) => version_key($c) <=> version_key($a));
    foreach ($vs as $v) {
        $t = release_tally($v);
        if (release_is_verified($t)) {
            $at = (int) (q_val('SELECT MAX(at) FROM bgc_verdicts WHERE version = ? AND ok = ?', [$v, 1]) ?? 0);
            $at = max($at, (int) (q_val("SELECT at FROM bgc_releases WHERE version = ? AND state = 'promoted'", [$v]) ?? 0));
            return ['version' => $v, 'at' => $at ? iso($at) : null];
        }
    }
    return null;
}

/** anyone (GET too): the newest verified version - what the "stable" branch should be */
function act_verified(array $b, ?array $me): array
{
    return ['verified' => verified_now()];
}

/** admins: the testers, who asked, the recent versions */
function act_admin_testers(array $b, array $me): array
{
    $admins = bgc_settings()['admins'];
    $u = static fn ($r) => ['handle' => (string) $r['handle'], 'display' => (string) $r['display']];
    $testers = array_map($u, q_all('SELECT handle, display FROM bgc_users WHERE tester = ? AND banned = ? ORDER BY handle', [1, 0]));
    $asked = array_map(static fn ($r) => ['handle' => (string) $r['handle'], 'display' => (string) $r['display'], 'at' => iso((int) $r['tester_asked'])],
        q_all('SELECT handle, display, tester_asked FROM bgc_users WHERE tester = ? AND tester_asked IS NOT NULL AND banned = ? ORDER BY tester_asked', [0, 0]));
    $vs = array_unique(array_merge(
        array_map(static fn ($r) => (string) $r['version'], q_all('SELECT DISTINCT version FROM bgc_verdicts')),
        array_map(static fn ($r) => (string) $r['version'], q_all('SELECT version FROM bgc_releases'))
    ));
    usort($vs, static fn ($a, $c) => version_key($c) <=> version_key($a));
    $rel = [];
    foreach (array_slice($vs, 0, 12) as $v) { $t = release_tally($v); $rel[] = $t + ['verified' => release_is_verified($t), 'signed' => q_val('SELECT version FROM bgc_signatures WHERE version = ?', [$v]) !== null]; }
    return ['testers' => $testers, 'admins' => array_values($admins), 'asked' => $asked, 'releases' => $rel, 'verified' => verified_now()];
}

/** admins: {handle, tester: bool} - make someone a tester (their request is answered) or not */
function act_admin_tester(array $b, array $me): array
{
    $u = user_by_handle(v_handle($b));
    if ($u === null) throw new ApiError(404, 'There is no such user.');
    $on = v_bool($b, 'tester');
    q('UPDATE bgc_users SET tester = ?, tester_asked = NULL WHERE id = ?', [$on, (int) $u['id']]);
    return ['handle' => (string) $u['handle'], 'tester' => $on || is_admin($u)];
}

/** admins: {version, state: promote | hold | clear} - release it now / hold it back / leave it to the testers */
function act_admin_release(array $b, array $me): array
{
    $version = v_version($b);
    $st = $b['state'] ?? null;
    $map = ['promote' => 'promoted', 'hold' => 'held', 'clear' => ''];
    if (!is_string($st) || !array_key_exists($st, $map)) throw new ApiError(400, '"state" is one of: promote, hold, clear.');
    db_tx(static function () use ($version, $st, $map, $me): void {
        q('DELETE FROM bgc_releases WHERE version = ?', [$version]);
        if ($map[$st] !== '') q('INSERT INTO bgc_releases (version, state, by_id, at) VALUES (?, ?, ?, ?)', [$version, $map[$st], (int) $me['id'], now_ms()]);
    });
    $t = release_tally($version);
    return ['release' => $t + ['verified' => release_is_verified($t)], 'verified' => verified_now()];
}

/* ---------------- 3.605.0 (Tim: "can we have digital signing in place so if git gets hacked it doesn't hack everyone"): THE SIGNATURES. This
 * server only hands them on: it has no key and cannot make one. Each bitGen Studio checks the signature itself (lib/updateSign.js) before it
 * changes a file - so whoever owned this server too could stop updates, not send false ones. */

/** admins: {signature: {v, version, commit, root, at, key, sig}} - one per version, the newest counts */
function act_admin_signature(array $b, array $me): array
{
    $s = $b['signature'] ?? null;
    if (!is_array($s) || ($s['v'] ?? null) !== 1) throw new ApiError(400, '"signature" is missing.');
    $version = v_version($s);
    $re = ['commit' => '/^[0-9a-f]{40,64}$/', 'root' => '/^[0-9a-f]{64}$/', 'key' => '/^[0-9A-F]{8}$/', 'sig' => '#^[A-Za-z0-9+/]{86}==$#'];
    foreach ($re as $k => $r) if (!is_string($s[$k] ?? null) || !preg_match($r . 'D', $s[$k])) throw new ApiError(400, 'This is not a signature of an update ("' . $k . '").');
    if (!is_int($s['at'] ?? null) || $s['at'] <= 0) throw new ApiError(400, 'This is not a signature of an update ("at").');
    $j = json_encode(['v' => 1, 'version' => $version, 'commit' => $s['commit'], 'root' => $s['root'], 'at' => $s['at'], 'key' => $s['key'], 'sig' => $s['sig']], JSON_UNESCAPED_SLASHES);
    db_tx(static function () use ($version, $j, $me): void {
        q('DELETE FROM bgc_signatures WHERE version = ?', [$version]);
        q('INSERT INTO bgc_signatures (version, statement, by_id, at) VALUES (?, ?, ?, ?)', [$version, $j, (int) $me['id'], now_ms()]);
    });
    return ['version' => $version, 'signed' => true];
}

/** anyone (GET too, ?a=signature&v=3.606.0): a version's signature | 404 */
function act_signature(array $b, ?array $me): array
{
    $j = q_val('SELECT statement FROM bgc_signatures WHERE version = ?', [v_version($b)]);
    if (!is_string($j) || $j === '') throw new ApiError(404, 'This version is not signed.');
    return ['signature' => json_decode($j, true)];
}
