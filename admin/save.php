<?php
/* ====================================================================
   EPHE 341 course admin: save what students see, straight onto the
   UVic web server.

   admin/index.html calls this. It writes two files, and nothing else:
       ../course/hub/visibility.js         lectures, review decks, tools
       ../course/tools/tutor/selection.js  Tutor questions

   Who can use it: the admin folder's .htaccess makes the server ask for a
   NetLink sign-in and lets in only the IDs on its "Require user" line. This
   script checks the signed-in ID again against ADMINS below, so it stays
   shut even if that .htaccess goes missing.

   It does not accept file contents. It accepts a short list of settings,
   checks every one, and writes the two files itself, so nothing typed into
   the page can end up as code that students' browsers run.

   On GitHub Pages this file is never run (GitHub serves it as plain text),
   so the admin page falls back to saving into your own folder there.
   ==================================================================== */

$ADMINS = array('klimstra');      /* NetLink IDs; keep in step with admin/.htaccess */
@date_default_timezone_set('America/Vancouver');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply($code, $data) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

/* ---- who is signed in ---- */
$user = '';
foreach (array('REMOTE_USER', 'REDIRECT_REMOTE_USER', 'PHP_AUTH_USER') as $k) {
    if (!empty($_SERVER[$k])) { $user = $_SERVER[$k]; break; }
}
$user = strtolower(preg_replace('/@.*$/', '', trim($user)));
if ($user === '' || !in_array($user, $ADMINS, true)) {
    reply(403, array('ok' => false, 'error' =>
        $user === '' ? 'The server did not say who is signed in. Check that admin/.htaccess is on the server.'
                     : 'Signed in as ' . $user . ', who is not on the admin list in admin/save.php.'));
}

$root = realpath(__DIR__ . '/../course');
$FILES = array(
    'visibility' => $root ? $root . '/hub/visibility.js' : '',
    'selection'  => $root ? $root . '/tools/tutor/selection.js' : '',
);
function can_write($f) {
    return $f !== '' && (file_exists($f) ? is_writable($f) : is_writable(dirname($f)));
}

/* ---- a GET is the page asking whether saving here works ---- */
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    reply(200, array(
        'ok' => true, 'user' => $user, 'php' => PHP_VERSION,
        'found' => (bool)$root,
        'writable' => array('visibility' => can_write($FILES['visibility']),
                            'selection' => can_write($FILES['selection'])),
    ));
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(405, array('ok' => false, 'error' => 'POST only'));

/* ---- only from the admin page itself: another site cannot add this
   header or send JSON without the browser asking first, and it would also
   carry a different Origin ---- */
if (empty($_SERVER['HTTP_X_EPHE341_ADMIN']) ||
    stripos(isset($_SERVER['CONTENT_TYPE']) ? $_SERVER['CONTENT_TYPE'] : '', 'application/json') !== 0) {
    reply(400, array('ok' => false, 'error' => 'Not a request from the admin page.'));
}
if (!empty($_SERVER['HTTP_ORIGIN'])) {
    $host = parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_HOST);
    if (strcasecmp($host, $_SERVER['HTTP_HOST']) !== 0 &&
        strcasecmp($host, preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'])) !== 0) {
        reply(403, array('ok' => false, 'error' => 'Request from another site refused.'));
    }
}
if (!$root) reply(500, array('ok' => false, 'error' => 'No course folder beside the admin folder.'));

$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) reply(400, array('ok' => false, 'error' => 'Could not read the settings.'));

/* ---- check every setting ---- */
$hidden = array();
foreach ((isset($in['hidden']) && is_array($in['hidden'])) ? $in['hidden'] : array() as $p) {
    if (!is_string($p) || !preg_match('#^lectures/[a-z0-9][a-z0-9._-]{0,80}$#', $p))
        reply(400, array('ok' => false, 'error' => 'Not a lecture folder: ' . substr((string)$p, 0, 60)));
    $hidden[$p] = true;
}
$tools = array();
foreach (array('tutor', 'work-loop') as $t) {
    $tools[$t] = !(isset($in['tools'][$t]) && $in['tools'][$t] === false);
}
$show = array();
foreach ((isset($in['show']) && is_array($in['show'])) ? $in['show'] : array() as $slug => $nums) {
    if (!is_string($slug) || !preg_match('/^[a-z0-9][a-z0-9-]{0,60}$/', $slug) || !is_array($nums))
        reply(400, array('ok' => false, 'error' => 'Not a Tutor section: ' . substr((string)$slug, 0, 60)));
    $list = array();
    foreach ($nums as $n) {
        $n = (string)$n;
        if (!preg_match('/^[A-Za-z0-9._-]{1,20}$/', $n))
            reply(400, array('ok' => false, 'error' => 'Not a question number: ' . substr($n, 0, 30)));
        $list[] = $n;
    }
    $show[$slug] = $list;
}

/* ---- write the files, in the same form admin/index.html writes them ---- */
$stamp = date('Y-m-d H:i');
$v = "/* Which lectures, review decks and tools the course page lists.\n" .
     "   Written by admin.html, " . $stamp . ". Change it there rather than by hand.\n\n" .
     "   hidden  the `path` of every deck (from hub/lectures.js) that is NOT listed.\n" .
     "           A deck not named here is shown, so a new lecture appears by default.\n" .
     "   tools   false hides that tool's card; missing or true shows it.\n\n" .
     "   Hidden only means \"not listed on the course page and not found by its\n" .
     "   search\". Anyone with a direct link can still open it. */\n" .
     "window.EPHE341_VISIBLE = {\n" .
     "  saved: '" . $stamp . "',\n" .
     "  hidden: [" . (count($hidden) ? "\n" . implode(",\n", array_map(function ($p) { return "    '" . $p . "'"; }, array_keys($hidden))) . "\n  " : '') . "],\n" .
     "  tools: { 'tutor': " . ($tools['tutor'] ? 'true' : 'false') . ", 'work-loop': " . ($tools['work-loop'] ? 'true' : 'false') . " }\n" .
     "};\n";
$rows = array();
foreach ($show as $slug => $list) {
    $rows[] = "    '" . $slug . "': [" . implode(', ', array_map(function ($n) { return "'" . $n . "'"; }, $list)) . "]";
}
$s = "/* Which questions the Tutor shows. Written by admin.html, " . $stamp . ".\n" .
     "   This file belongs in the Tutor's folder, beside index.html.\n\n" .
     "   Each list holds question_number values from Master_questions.csv. A section\n" .
     "   with an empty list is hidden; a section not listed here shows all of its\n" .
     "   questions, so a section added to the CSV later cannot vanish by accident.\n" .
     "   Students see what is left numbered 1, 2, 3...; the numbers below are the\n" .
     "   ones the answer log keeps. */\n" .
     "window.TUTOR_SELECTION = {\n  saved: '" . $stamp . "',\n  show: {" .
     (count($rows) ? "\n" . implode(",\n", $rows) . "\n  " : '') . "}\n};\n";

function put($file, $text) {
    $tmp = $file . '.tmp-' . getmypid();
    if (@file_put_contents($tmp, $text, LOCK_EX) === false) return false;
    @chmod($tmp, 0644);
    if (!@rename($tmp, $file)) { @unlink($tmp); return false; }
    return true;
}
$done = array('visibility' => put($FILES['visibility'], $v),
              'selection'  => put($FILES['selection'], $s));
if (!$done['visibility'] || !$done['selection']) {
    reply(500, array('ok' => false, 'done' => $done, 'error' =>
        'The web server could not write ' . (!$done['visibility'] ? 'course/hub/visibility.js' : 'course/tools/tutor/selection.js') .
        '. Its folder may not be writable by the server.'));
}
reply(200, array('ok' => true, 'saved' => $stamp, 'user' => $user,
                 'files' => array('hub/visibility.js' => $v, 'tools/tutor/selection.js' => $s)));
