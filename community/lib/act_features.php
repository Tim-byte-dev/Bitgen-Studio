<?php
// bitGen Community (3.365.0) - WHICH FEATURES WORK: an admin's confirmed self-test, read by the website.
// Tim (verbatim): "is there a way i can automate tests? get bitgen to do the tests automatically, show me the result of the
// tests it did and i confirm that it worked?" + "yes please build it that way, but also only make visible to user admin".
//
//   bitGen Studio's 🔬 Self-test (an admin only) runs a release's checks; the admin looks at what it did and presses ✓ Confirm
//   or ✗ with a note. That answer comes here (feature_report - admins only) by the feature's English name in docs/FEATURES.md.
//   features_reported (no sign-in, GET too) = the newest answer per feature - tigerart.com.au ▸ Features shows ✓ Tested /
//   ⚠ Problem reported from it (merged with the site's own data/feature-reports.json).
declare(strict_types=1);
if (!defined('BGC')) { http_response_code(404); exit; }

/** an admin: {feature, version, works, item?, note?} -> {report} (the feature's earlier answers replaced) */
function act_feature_report(array $b, array $me): array
{
    $feature = v_text($b, 'feature', 2, 120, false, 'The feature');
    $version = v_version($b);
    $works = v_bool($b, 'works');
    $item = isset($b['item']) && $b['item'] !== '' ? v_text($b, 'item', 1, 80, false, 'The item') : '';
    $note = isset($b['note']) && $b['note'] !== '' ? v_text($b, 'note', 0, 600, true, 'The note') : '';
    if (!$works && $note === '') throw new ApiError(400, 'Say what is wrong in "note" when it does not work.');
    $at = now_ms();
    db_tx(static function () use ($feature, $version, $works, $item, $note, $me, $at): void {
        q('DELETE FROM bgc_feature_reports WHERE feature = ?', [$feature]);
        q('INSERT INTO bgc_feature_reports (feature, version, ok, item, note, by_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$feature, $version, $works ? 1 : 0, $item, $note, (int) $me['id'], $at]);
    });
    return ['report' => feature_report_row(['feature' => $feature, 'version' => $version, 'ok' => $works ? 1 : 0, 'item' => $item, 'note' => $note, 'at' => $at])];
}

/** anyone: the newest answer per feature, newest first */
function act_features_reported(array $b, ?array $me): array
{
    $rows = q_all('SELECT feature, version, ok, item, note, at FROM bgc_feature_reports ORDER BY at DESC LIMIT 2000');
    return ['reports' => array_map('feature_report_row', $rows)];
}

function feature_report_row(array $r): array
{
    return [
        'feature' => (string) $r['feature'],
        'state' => ((int) $r['ok']) === 1 ? 'works' : 'problem',
        'version' => (string) $r['version'],
        'item' => (string) $r['item'],
        'note' => (string) $r['note'],
        'by' => 'bitGen self-test',
        'on' => gmdate('Y-m-d', intdiv((int) $r['at'], 1000)),
        'at' => (int) $r['at'],
    ];
}
