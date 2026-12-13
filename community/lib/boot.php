<?php
// bitGen Community (2.713.0) - every part, loaded in order. api.php uses it, and so does the tigerart.com.au website
// (its discussions and account pages call bgc_call() in-process - the same actions, the same checks, no HTTP hop).
declare(strict_types=1);
if (!defined('BGC')) define('BGC', '3.365.0');

require __DIR__ . '/http.php';
require __DIR__ . '/settings.php';
require __DIR__ . '/db.php';
require __DIR__ . '/validate.php';
require __DIR__ . '/ratelimit.php';
require __DIR__ . '/mail.php';
require __DIR__ . '/auth.php';
require __DIR__ . '/users.php';
require __DIR__ . '/email.php';
require __DIR__ . '/messages.php';
require __DIR__ . '/human.php';              // 2.756.3: joining is for people
require __DIR__ . '/act_account.php';
require __DIR__ . '/act_friends.php';
require __DIR__ . '/act_chat.php';
require __DIR__ . '/act_admin.php';
require __DIR__ . '/act_forum.php';
require __DIR__ . '/act_bugs.php';
require __DIR__ . '/act_packs.php';            // 2.716.0: language packs
require __DIR__ . '/act_testers.php';          // 3.185.0: testers + verified releases
require __DIR__ . '/act_features.php';         // 3.365.0: confirmed self-tests per feature (the website's ✓ Tested)
require __DIR__ . '/dispatch.php';
