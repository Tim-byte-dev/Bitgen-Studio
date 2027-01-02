# bitGen Community — the server's API (2.710.0; names, email and the discussions 2.713.0)

Tim: "i would like to make bitgen a community, can we add a little chat to bitgen like fb - if a user adds a user id to
bitgen they join the community and can add other users as friends, first they ask, then if approved they become
friends. this should enable people to get help". Hosted as PHP 8.3 + MariaDB on Tim's tigerart.com.au hosting (any PHP
8.1+ host works; SQLite for a small / test install). bitGen's own Node server (lib/community.js) is the only client: it
calls this API server-to-server and keeps the user's token, so there is no CORS and no token in the browser. The
tigerart.com.au website (its account and discussions pages) runs the same actions in-process: `lib/boot.php` +
`bgc_call($action, $body, $token)` - the same checks, no HTTP hop.

2.713.0 (Tim: "let users enter first name, last name and email - and verify email so if we ban a user they can't just
change their username ... add a discussions page on tigerart for registered users to talk and allow guest access too"):
every member has a first name, last name and a CONFIRMED email address. Until the address is confirmed (a 6-digit code
emailed to it) an account may only `me`, `verify_email`, `resend_code`, `set_profile`, `logout`, `delete_account` and read
the discussions - anything else is `403` with `need: "verify"` (or `need: "profile"` for an account from before 2.713.0
that has no email yet). One account per address, compared reduced (lower-case, no `+tag`, Gmail without dots). A ban
also bans the address. Real names and addresses are never in a user object - only in `profile` (your own) and
`admin_user` (admins).

ONE ENDPOINT: `POST <base>/api.php?a=<action>` with a JSON body; `Authorization: Bearer <token>` for every action but
`info`, `register`, `login`. Every reply is JSON: `{ok: true, ...}` or `{ok: false, error: "words for a person"}` with an
HTTP 4xx/5xx status (400 bad input, 401 no / bad token, 403 not allowed / banned / blocked, 404 no such user, 409 taken,
429 too fast). Times are ISO-8601 UTC strings. A user as returned: `{handle, display, online}` (online = seen in the last
2 minutes). Handles: 3-24 characters a-z 0-9 _ . - (stored lower-case; unique); display: 1-40 printable characters
(default = the handle); password: 8-200 characters.

| action | body | reply |
|---|---|---|
| info | - | `{name, version, rules, users, help_room: "help"}` |
| join_check | `{}` | `{c, bits}` (2.756.3) - a sum for the joining program: find a number `n` so that sha256(`c` + ":" + `n`) starts with `bits` zero bits; good once, for 10 minutes |
| register | `{handle, password, display?, first_name, last_name, email, pow: {c, n}}` | `{token, user, profile, mail_sent}` - a code goes to the address (409 when the handle or the address is taken, 403 a banned address; 2.756.3: 400 without the done `join_check`, or a first / last name that looks machine-made) |
| login | `{handle, password}` | `{token, user, profile}` (401 wrong; 403 banned) |
| verify_email | `{code}` | `{profile}` - 6 digits, 15 minutes, 5 tries (400 wrong / run out, 429 too many) |
| resend_code | - | `{profile, mail_sent}` - 4 an hour per account, 10 per caller address |
| set_profile | `{first_name, last_name, email}` | `{profile, mail_sent}` - a new address is unconfirmed until its code is typed |
| logout | - | `{}` (this token only) |
| me | - | `{user, admin: bool, profile: {first_name, last_name, email, verified, needs_profile}}` |
| delete_account | `{password}` | `{}` - the user, their tokens, friendships, requests, blocks go; their messages show as from "(left)" |
| search | `{q}` | `{users: [{handle, display, online, relation}]}` - prefix match on handle or display, 20 at most, banned / blocked-either-way left out; relation = none / friend / requested (I asked) / incoming (they asked) |
| friend_request | `{handle}` | `{status: "requested" | "friends"}` - asking someone who already asked you = friends at once; 403 if either blocked the other |
| friend_respond | `{handle, accept}` | `{status: "friends" | "declined"}` (404 if there is no request from them) |
| friend_remove | `{handle}` | `{}` - unfriend, or cancel my request |
| friends | - | `{friends: [user + since], incoming: [user + at], outgoing: [user + at]}` |
| send | `{to: "help" | <friend handle>, body}` | `{message}` - body 1-2000 characters (trimmed); DMs only to an accepted friend; 30 messages a minute at most (429) |
| poll | `{since, at?}` | `{messages, deleted, incoming, now}` - every message with id > since the user can see (the Help room + their DMs, blocked / banned users' left out, deleted ones left out), oldest first, 200 at most; `deleted` = ids of messages deleted after `at` (the `now` of the client's previous poll); `incoming` = how many friend requests wait; marks the user seen (online) |
| history | `{room: "help" | <friend handle>, before?, limit?}` | `{messages}` - newest `limit` (default 50, max 200) with id < before, oldest first |
| block / unblock | `{handle}` | `{}` - block also ends a friendship / request; a blocked user's Help messages are hidden from the blocker and neither can ask or DM the other |
| report | `{id, reason}` | `{}` - a message reported to the admins (reason 1-500) |
| admin_reports | - | `{reports: [{id, message, reporter, reason, at}]}` (admins only) |
| admin_delete | `{id}` | `{}` - the message becomes deleted (body ""), every client drops it on its next poll |
| admin_ban | `{handle, banned}` | `{}` - a banned user cannot log in, their tokens stop working, their messages and posts are hidden, and their email address can never join again (banned: false lifts both) |
| admin_user | `{handle}` | `{user: {handle, display, online, first_name, last_name, email, verified, banned, joined}}` (admins only) |
| forum_list | `{category?, page?}` | `{categories: [{id, label}], topics: [{id, category, title, author, created, last_at, replies}], page, pages, total, pending? (admins)}` - a guest or a member; 25 a page, newest activity first |
| forum_topic | `{id, page?}` | `{topic, categories, posts: [{id, author, body, at, first, mine, can_delete, pending? (admins)}], page, pages}` - 30 a page |
| forum_new | `{category, title, body, guest_name?}` | `{topic_id, post_id, pending}` - category help / showcase / ideas / general, title 3-120, body 1-8000; a member's is live, a guest's (with guest_name, no token) waits (pending) |
| forum_reply | `{topic_id, body, guest_name?}` | `{post_id, pending}` - members 40 posts / 6 topics an hour; guests 4 an hour per address |
| forum_delete | `{post_id}` | `{topic_deleted}` - its writer or an admin; the first post takes its whole discussion |
| admin_forum_pending | - | `{posts: [{id, topic_id, title, new_topic, guest_name, body, at}]}` (admins) |
| admin_forum_moderate | `{post_id, approve}` | `{approved}` - approved shows (with its discussion); refused is deleted (admins) |
| admin_forum_pin | `{topic_id, pinned}` | `{pinned}` (2.721.0, admins) - a pinned discussion comes first in forum_list (newest activity first among them); forum_list's topics and forum_topic's topic carry `pinned` |
| admin_suspend | `{handle, days}` | `{suspended_until}` (2.723.0, admins) - days 1-3650 signs them out everywhere and refuses sign-in until it ends (told until when; their posts stay); 0 lifts it; not yourself. admin_user shows `suspended_until` |

| bug_report | `{title, severity, area?, app_version?, happened?, expected?, steps?, details?: {system, settings, recorded, page_errors, failed_requests, logs: {file: text}, notes}, screenshot?: data:image/png\|jpeg URL, source?: app\|web, guest_name?}` | `{bug_id, topic_id, pending, anonymous}` (2.714.0) - a discussion under "bugs" (Bug reports); a confirmed member's shows at once, without a token it is anonymous and waits for an admin; up to 7 MB (the only action over 16 KB), details 2 MB, screenshot 4 MB, PNG / JPEG by its bytes; members 10 / hour, anonymous 5 / hour per address. forum_topic of a bug has `bug: {id, status, status_label, severity, severity_label, area, app_version, anonymous, source, has_details, has_shot, details? (admins)}`; forum_list's bug topics carry `bug: {status, …}` |
| bug_shot | `{bug_id}` | `{type: png\|jpeg, data: base64}` (admins) |
| admin_bug_status | `{bug_id, status}` | `{status, status_label}` - open, working, fixed, duplicate, notabug, wontfix (admins) |
| pack_list | - | `{packs: [pack], max_bytes, mine?: [pack] (signed in: yours, any status, with review_note), pending?: [pack] (admins)}` (2.716.0) - the live language packs, by language, newest first |
| pack_get | `{id}` | `pack + {zip: base64}` - a live pack (yours or, for an admin, a waiting one too); a download is counted |
| pack_upload | `{zip: base64, note?, coverage?: {ui, patterns, guide, shortcuts, help, features, site: {done, total}}}` | `{id, pending, code, native, version, counts}` - confirmed members; waits for an admin (an admin's is live at once); a 5 MB zip at most, 10 a day; the zip must hold pack.json (id - a language code, not en / xx - and native) |
| pack_delete | `{id}` | `{deleted}` - yours, or any (admins) |
| admin_pack_moderate | `{id, approve, note?}` | `{approved}` - approved = live (the same person's older live pack of that language goes); refused keeps the note for the uploader, the zip is dropped (admins) |

An author (forum): `{handle, name}` for a member (name = the display name), `{guest: true, name}` for a guest,
`{left: true, name: "(left)"}` for a deleted account.

A language pack (2.716.0): `{id, code, native, name, version, app, status: pending | live | refused, by: author, note, counts: {ui,
patterns, files, coverage: {...}}, size, downloads, created, updated, review_note?}`. The pack format is bitGen Studio's
lib/langPacks.js; the app checks and cleans a pack again when it installs it.

A message: `{id, room: "help" | "dm", from: handle, from_display, to: handle | null, body, at}`. Deleted messages never
come back in poll / history; poll's `deleted` tells a client which ones to drop.

Config: `config.php` (copied from config.sample.php, never in git): `$BGC = ['dsn' => 'mysql:host=localhost;dbname=bitgen_community;charset=utf8mb4', 'user' => ..., 'pass' => ..., 'admins' => ['tim'], 'rules' => '...']`.
The environment variable BGC_DSN (sqlite:/path/file.db) overrides the dsn (tests). Tables are created on first use.

## bitGen Studio's own discussions (2.721.0)

`community/notes/*.json` (see notes/README.md) are posted as discussions by **bitGen Studio** - an author
`{official: true, name: "bitGen Studio"}` - the first time forum_list is read after they change: once each (by key),
pinned when the note says so; a higher `rev` updates the title and text; one an admin removed is not posted again. A
guest cannot post under a name with "bitgen" in it. A server whose database comes from BGC_DSN posts none unless
BGC_NOTES_DIR names a folder.


## Testers and verified releases (3.185.0)

New versions reach testers first; everyone else gets a version only once a tester says it works (one ✓ and no ✗ from a
tester), or an admin promotes it. Admins are testers. `me` also answers `tester` (bool) and `tester_asked` (waiting for an
admin). Schema 7 adds `bgc_users.tester`, `bgc_users.tester_asked`, `bgc_verdicts` and `bgc_releases`.

| action | body | reply |
|---|---|---|
| tester_request | `{}` | `{tester, asked}` - a member asks to be a tester (an admin answers) |
| release_verdict | `{version, works, note?}` | `{release, verified}` (testers) - ✓ / ✗ on a version like `3.185.0`; one per tester per version, the newest counts |
| release_status | `{version}` | `{release: {version, ok, broken, state, mine, notes[], verified}, verified}` (testers) |
| feature_report | `{feature, version, works, item?, note?}` (✗ needs a note) | `{report: {feature, state, version, item, note, by, on, at}}` (admins - 3.365.0: bitGen's 🔬 Self-test, confirmed) |
| features_reported | `{}` (no sign-in, GET too) | `{reports: [{feature, state works\|problem, version, item, note, by, on, at}]}` - the newest per feature (tigerart.com.au ▸ Features) |
| verified | - | `{verified: {version, at} \| null}` - no sign-in, GET too: the newest verified version (not held). The repo's `.github/workflows/stable.yml` moves the `stable` branch onto it |
| admin_testers | `{}` | `{testers[], admins[], asked[], releases[] (the 12 newest, tallied), verified}` (admins) |
| admin_tester | `{handle, tester}` | `{handle, tester}` (admins) - make a tester / take them off; answers their request |
| admin_release | `{version, state}` | `{release, verified}` (admins) - `promote` (release it now), `hold` (keep it back - stable moves back to the newest verified one), `clear` (back to the testers) |
| signature | `{version}` | `{signature}` - no sign-in, GET too (`?a=signature&v=3.606.0`); 404 = not signed. 3.605.0: every bitGen Studio checks it itself before it changes a file |
| admin_signature | `{signature: {v, version, commit, root, at, key, sig}}` | `{version, signed}` (admins) - made on the signing computer; the server has no key |
