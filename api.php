<?php
/**
 * ANTARIKSH DARSHAN - WORDPRESS / APACHE / NGINX PHP BACKEND API
 * Mirrors server.js endpoints with session-based PBKDF2 authentication.
 */

error_reporting(E_ALL);
ini_set('display_errors', '0');

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

define('ROOT_DIR', __DIR__);
define('CONTENT_JSON_PATH', ROOT_DIR . '/site-content.json');
define('CONTENT_JS_PATH', ROOT_DIR . '/site-content.js');
define('SUBMISSIONS_PATH', ROOT_DIR . '/submissions.json');
define('BACKUPS_DIR', ROOT_DIR . '/.cms-backups');
define('UPLOADS_DIR', ROOT_DIR . '/assets/uploads');
define('AUTH_PATH', ROOT_DIR . '/.cms-auth.json');
define('RATELIMIT_PATH', ROOT_DIR . '/.cms-ratelimit.json');
define('ENV_LOCAL_PATH', ROOT_DIR . '/.env.local');

define('DEFAULT_PBKDF2_HASH', 'pbkdf2_sha256$120000$02ee644d8698feb989e4ec0b0491ccd8$a590a85216d9ac237fbc06c64b25545631e4a93fefc52bcae05d408f1352722d');
define('GITHUB_OWNER', 'th3ankit');
define('GITHUB_REPO', 'antarikshdarshan');
define('GITHUB_BRANCH', 'main');

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');

if (PHP_VERSION_ID >= 70300) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => $isHttps,
    ]);
} else {
    session_set_cookie_params(0, '/; samesite=Lax', '', $isHttps, true);
}
session_name('antariksh_php_session');
session_start();

function send_json($status, $payload) {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function read_json_body() {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        send_json(400, ['ok' => false, 'error' => 'Invalid JSON payload']);
    }
    return is_array($decoded) ? $decoded : [];
}

function ensure_dir($dir) {
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
}

function load_auth_config() {
    if (file_exists(AUTH_PATH)) {
        $raw = @file_get_contents(AUTH_PATH);
        $parsed = $raw ? json_decode($raw, true) : null;
        if (is_array($parsed) && !empty($parsed['passwordHash'])) {
            return $parsed;
        }
    }
    $initial = [
        'username' => 'admin',
        'passwordHash' => DEFAULT_PBKDF2_HASH,
        'isDefaultPassword' => true,
        'sessionSecret' => bin2hex(random_bytes(32)),
        'updatedAt' => gmdate('c'),
    ];
    save_auth_config($initial);
    return $initial;
}

function save_auth_config($cfg) {
    $tmp = AUTH_PATH . '.tmp';
    @file_put_contents($tmp, json_encode($cfg, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
    @rename($tmp, AUTH_PATH);
}

function hash_password_pbkdf2($password) {
    $salt = bin2hex(random_bytes(16));
    $derived = hash_pbkdf2('sha256', (string)$password, $salt, 120000, 0, false);
    return 'pbkdf2_sha256$120000$' . $salt . '$' . $derived;
}

function verify_password_pbkdf2($password, $storedHash) {
    $parts = explode('$', (string)$storedHash);
    if (count($parts) !== 4 || $parts[0] !== 'pbkdf2_sha256') {
        return false;
    }
    $iterations = (int)$parts[1];
    $salt = $parts[2];
    $expected = $parts[3];
    if ($iterations < 1000 || $salt === '' || $expected === '') {
        return false;
    }
    $derived = hash_pbkdf2('sha256', (string)$password, $salt, $iterations, 0, false);
    return hash_equals($expected, $derived);
}

function get_pw_sig($authCfg) {
    return substr(hash('sha256', (string)$authCfg['passwordHash']), 0, 16);
}

function get_authenticated_user() {
    if (empty($_SESSION['auth']) || !is_array($_SESSION['auth'])) {
        return null;
    }
    $sess = $_SESSION['auth'];
    if (empty($sess['expires_at']) || $sess['expires_at'] < time()) {
        unset($_SESSION['auth']);
        return null;
    }
    $authCfg = load_auth_config();
    if (empty($sess['pw_sig']) || !hash_equals(get_pw_sig($authCfg), (string)$sess['pw_sig'])) {
        unset($_SESSION['auth']);
        return null;
    }
    return [
        'username' => $sess['username'] ?? ($authCfg['username'] ?? 'admin'),
        'isDefaultPassword' => !empty($authCfg['isDefaultPassword']),
    ];
}

function require_auth() {
    $user = get_authenticated_user();
    if (!$user) {
        send_json(401, ['ok' => false, 'error' => 'Authentication required. Please sign in.']);
    }
    return $user;
}

function get_client_ip() {
    return $_SERVER['REMOTE_ADDR'] ?? 'unknown';
}

function read_ratelimits() {
    if (!file_exists(RATELIMIT_PATH)) return [];
    $data = json_decode((string)@file_get_contents(RATELIMIT_PATH), true);
    return is_array($data) ? $data : [];
}

function check_rate_limit() {
    $ip = get_client_ip();
    $limits = read_ratelimits();
    $now = time();
    if (!isset($limits[$ip])) return 0;
    $entry = $limits[$ip];
    if (($entry['resetAt'] ?? 0) < $now) return 0;
    if (($entry['count'] ?? 0) >= 6) {
        return max(1, (int)$entry['resetAt'] - $now);
    }
    return 0;
}

function record_failed_login() {
    $ip = get_client_ip();
    $limits = read_ratelimits();
    $now = time();
    if (!isset($limits[$ip]) || ($limits[$ip]['resetAt'] ?? 0) < $now) {
        $limits[$ip] = ['count' => 1, 'resetAt' => $now + 300];
    } else {
        $limits[$ip]['count'] = ($limits[$ip]['count'] ?? 0) + 1;
    }
    @file_put_contents(RATELIMIT_PATH, json_encode($limits));
}

function clear_failed_login() {
    $ip = get_client_ip();
    $limits = read_ratelimits();
    if (isset($limits[$ip])) {
        unset($limits[$ip]);
        @file_put_contents(RATELIMIT_PATH, json_encode($limits));
    }
}

function read_site_content() {
    if (file_exists(CONTENT_JSON_PATH)) {
        $raw = @file_get_contents(CONTENT_JSON_PATH);
        $parsed = $raw ? json_decode($raw, true) : null;
        if (is_array($parsed)) {
            if (!isset($parsed['translations']) || empty($parsed['translations'])) {
                $parsed['translations'] = new stdClass();
            }
            return $parsed;
        }
    }
    return [];
}

function write_site_content($incoming) {
    if (!is_array($incoming) || !isset($incoming['sections'])) {
        send_json(400, ['ok' => false, 'error' => 'Invalid site content structure']);
    }

    if (file_exists(CONTENT_JSON_PATH)) {
        ensure_dir(BACKUPS_DIR);
        $prev = @file_get_contents(CONTENT_JSON_PATH);
        if ($prev !== false) {
            $stamp = str_replace([':', '.'], '-', gmdate('Y-m-d\TH:i:s')) . '-' . substr((string)microtime(true), -4);
            @file_put_contents(BACKUPS_DIR . '/rev_' . $stamp . '.json', $prev);

            $files = glob(BACKUPS_DIR . '/rev_*.json') ?: [];
            rsort($files);
            foreach (array_slice($files, 25) as $old) {
                @unlink($old);
            }
        }
    }

    $incoming['updatedAt'] = gmdate('c');
    if (!isset($incoming['translations']) || empty($incoming['translations'])) {
        $incoming['translations'] = new stdClass();
    } elseif (is_array($incoming['translations'])) {
        foreach ($incoming['translations'] as $tLang => $tMap) {
            if (empty($tMap)) {
                $incoming['translations'][$tLang] = new stdClass();
            }
        }
    }

    $jsonText = json_encode($incoming, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    $jsText = "/* Auto-generated by Antariksh Darshan PHP Backend ({$incoming['updatedAt']}) */\nwindow.SITE_CONTENT = {$jsonText};\n";

    $tmpJson = CONTENT_JSON_PATH . '.tmp';
    $tmpJs = CONTENT_JS_PATH . '.tmp';
    if (file_put_contents($tmpJson, $jsonText) === false || file_put_contents($tmpJs, $jsText) === false) {
        send_json(500, ['ok' => false, 'error' => 'Failed to write site-content files. Check folder permissions (0755/0644).']);
    }
    rename($tmpJson, CONTENT_JSON_PATH);
    rename($tmpJs, CONTENT_JS_PATH);

    return $incoming;
}

function list_revisions() {
    if (!is_dir(BACKUPS_DIR)) return [];
    $files = glob(BACKUPS_DIR . '/rev_*.json') ?: [];
    rsort($files);
    $out = [];
    foreach ($files as $full) {
        $name = basename($full);
        $mtime = filemtime($full) ?: time();
        $updatedAt = gmdate('c', $mtime);
        $raw = @file_get_contents($full);
        if ($raw) {
            $parsed = json_decode($raw, true);
            if (is_array($parsed) && !empty($parsed['updatedAt'])) {
                $updatedAt = $parsed['updatedAt'];
            }
        }
        $out[] = [
            'id' => $name,
            'size' => filesize($full) ?: 0,
            'updatedAt' => $updatedAt,
            'createdAt' => gmdate('c', $mtime),
        ];
    }
    return $out;
}

function list_assets() {
    $assetsRoot = ROOT_DIR . '/assets';
    if (!is_dir($assetsRoot)) return [];
    $imgExts = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'svg'];
    $vidExts = ['mp4', 'webm'];
    $results = [];

    $it = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($assetsRoot, FilesystemIterator::SKIP_DOTS)
    );
    foreach ($it as $fileInfo) {
        if (!$fileInfo->isFile()) continue;
        $name = $fileInfo->getFilename();
        if ($name[0] === '.') continue;
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        if (!in_array($ext, $imgExts, true) && !in_array($ext, $vidExts, true)) continue;
        $size = $fileInfo->getSize();
        if ($size <= 0) continue;

        $full = str_replace('\\', '/', $fileInfo->getPathname());
        $rootSlash = str_replace('\\', '/', ROOT_DIR) . '/';
        $relPath = strpos($full, $rootSlash) === 0 ? substr($full, strlen($rootSlash)) : $full;

        $dirSlash = str_replace('\\', '/', $fileInfo->getPath());
        $assetsSlash = str_replace('\\', '/', $assetsRoot);
        $folderRel = $dirSlash === $assetsSlash ? 'root' : ltrim(substr($dirSlash, strlen($assetsSlash)), '/');

        $results[] = [
            'name' => $name,
            'path' => $relPath,
            'folder' => $folderRel,
            'type' => in_array($ext, $vidExts, true) ? 'video' : 'image',
            'size' => $size,
            'mtime' => gmdate('c', $fileInfo->getMTime()),
            'isUpload' => $folderRel === 'uploads',
        ];
    }

    usort($results, function ($a, $b) {
        if ($a['isUpload'] !== $b['isUpload']) return $a['isUpload'] ? -1 : 1;
        if (($a['folder'] === 'root') !== ($b['folder'] === 'root')) return $a['folder'] === 'root' ? -1 : 1;
        return strcmp($a['path'], $b['path']);
    });

    return $results;
}

function read_submissions() {
    if (!file_exists(SUBMISSIONS_PATH)) return [];
    $data = json_decode((string)@file_get_contents(SUBMISSIONS_PATH), true);
    return is_array($data) ? $data : [];
}

function write_submissions($items) {
    $tmp = SUBMISSIONS_PATH . '.tmp';
    @file_put_contents($tmp, json_encode($items, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
    @rename($tmp, SUBMISSIONS_PATH);
}

function sanitize_filename($name) {
    $base = preg_replace('/[^a-zA-Z0-9._-]/', '_', basename((string)$name));
    return $base ?: ('upload_' . time());
}

function load_local_env_token() {
    if (!file_exists(ENV_LOCAL_PATH)) return '';
    $lines = file(ENV_LOCAL_PATH, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || $trimmed[0] === '#') continue;
        $eq = strpos($trimmed, '=');
        if ($eq === false) continue;
        $k = trim(substr($trimmed, 0, $eq));
        $v = trim(substr($trimmed, $eq + 1));
        $v = trim($v, "\"'");
        if ($k === 'GITHUB_TOKEN' && $v !== '') return $v;
    }
    return '';
}

function github_request($urlPath, $token, $method = 'GET', $bodyObj = null) {
    $url = 'https://api.github.com' . $urlPath;
    $headers = [
        'Authorization: Bearer ' . $token,
        'Accept: application/vnd.github+json',
        'User-Agent: Antariksh-Darshan-PHP-CMS',
        'X-GitHub-Api-Version: 2022-11-28',
    ];
    $bodyStr = null;
    if ($bodyObj !== null) {
        $headers[] = 'Content-Type: application/json';
        $bodyStr = json_encode($bodyObj, JSON_UNESCAPED_SLASHES);
    }

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
        curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
        curl_setopt($ch, CURLOPT_TIMEOUT, 30);
        if ($bodyStr !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $bodyStr);
        }
        $resp = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        if ($resp === false) {
            throw new Exception('cURL error: ' . $err);
        }
    } else {
        $ctx = stream_context_create([
            'http' => [
                'method' => $method,
                'header' => implode("\r\n", $headers),
                'content' => $bodyStr ?? '',
                'ignore_errors' => true,
                'timeout' => 30,
            ],
        ]);
        $resp = @file_get_contents($url, false, $ctx);
        $code = 500;
        if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
            $code = (int)$m[1];
        }
        if ($resp === false) {
            throw new Exception('HTTP request to GitHub failed.');
        }
    }

    $decoded = json_decode($resp, true);
    if ($code < 200 || $code >= 300) {
        $msg = is_array($decoded) && !empty($decoded['message']) ? $decoded['message'] : ('GitHub HTTP ' . $code);
        throw new Exception($msg);
    }
    return $decoded;
}

function git_blob_sha($bytes) {
    return sha1('blob ' . strlen($bytes) . "\0" . $bytes);
}

$route = trim((string)($_GET['route'] ?? ''), '/');
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

try {
    // 1. AUTH ROUTES
    if ($route === 'auth/status' && $method === 'GET') {
        $user = get_authenticated_user();
        send_json(200, [
            'ok' => true,
            'authenticated' => $user !== null,
            'username' => $user ? $user['username'] : null,
            'isDefaultPassword' => $user ? $user['isDefaultPassword'] : false,
        ]);
    }

    if ($route === 'auth/login' && $method === 'POST') {
        $wait = check_rate_limit();
        if ($wait > 0) {
            send_json(429, ['ok' => false, 'error' => "Too many login attempts. Try again in {$wait} seconds."]);
        }
        $body = read_json_body();
        $authCfg = load_auth_config();
        $username = trim((string)($body['username'] ?? 'admin'));
        $password = (string)($body['password'] ?? '');
        $remember = !empty($body['remember']);
        $expectedUser = (string)($authCfg['username'] ?? 'admin');

        if ($username !== $expectedUser || !verify_password_pbkdf2($password, $authCfg['passwordHash'])) {
            record_failed_login();
            send_json(401, ['ok' => false, 'error' => 'Invalid username or password.']);
        }

        clear_failed_login();
        session_regenerate_id(true);
        $ttl = $remember ? (7 * 86400) : (12 * 3600);
        if ($remember) {
            setcookie(session_name(), session_id(), time() + $ttl, '/', '', $isHttps, true);
        }
        $_SESSION['auth'] = [
            'username' => $expectedUser,
            'pw_sig' => get_pw_sig($authCfg),
            'expires_at' => time() + $ttl,
        ];

        send_json(200, [
            'ok' => true,
            'authenticated' => true,
            'username' => $expectedUser,
            'isDefaultPassword' => !empty($authCfg['isDefaultPassword']),
        ]);
    }

    if ($route === 'auth/logout' && $method === 'POST') {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            setcookie(session_name(), '', time() - 3600, '/', '', $isHttps, true);
        }
        session_destroy();
        send_json(200, ['ok' => true, 'authenticated' => false]);
    }

    if ($route === 'auth/password' && $method === 'POST') {
        require_auth();
        $body = read_json_body();
        $currentPassword = (string)($body['currentPassword'] ?? '');
        $newPassword = (string)($body['newPassword'] ?? '');
        $newUsername = trim((string)($body['newUsername'] ?? ''));

        $authCfg = load_auth_config();
        if (!verify_password_pbkdf2($currentPassword, $authCfg['passwordHash'])) {
            send_json(403, ['ok' => false, 'error' => 'Current password is incorrect.']);
        }
        if (strlen($newPassword) < 6) {
            send_json(400, ['ok' => false, 'error' => 'New password must be at least 6 characters.']);
        }

        $authCfg['username'] = $newUsername !== '' ? $newUsername : ($authCfg['username'] ?? 'admin');
        $authCfg['passwordHash'] = hash_password_pbkdf2($newPassword);
        $authCfg['isDefaultPassword'] = false;
        $authCfg['updatedAt'] = gmdate('c');
        save_auth_config($authCfg);

        $_SESSION['auth'] = [
            'username' => $authCfg['username'],
            'pw_sig' => get_pw_sig($authCfg),
            'expires_at' => time() + (7 * 86400),
        ];

        send_json(200, [
            'ok' => true,
            'username' => $authCfg['username'],
            'isDefaultPassword' => false,
        ]);
    }

    // 2. HEALTH
    if ($route === 'health' && $method === 'GET') {
        $user = get_authenticated_user();
        send_json(200, [
            'ok' => true,
            'backend' => 'php-wordpress',
            'authenticated' => $user !== null,
            'username' => $user ? $user['username'] : null,
            'isDefaultPassword' => $user ? $user['isDefaultPassword'] : false,
            'phpVersion' => $user ? PHP_VERSION : null,
            'hasEnvGithubToken' => $user ? (load_local_env_token() !== '') : false,
            'assetsCount' => count(list_assets()),
            'submissionsCount' => $user ? count(read_submissions()) : 0,
            'revisionsCount' => $user ? count(list_revisions()) : 0,
        ]);
    }

    // 3. CONTENT
    if ($route === 'content' && $method === 'GET') {
        send_json(200, ['ok' => true, 'content' => read_site_content()]);
    }

    if ($route === 'content' && $method === 'POST') {
        require_auth();
        $body = read_json_body();
        $payload = isset($body['content']) && is_array($body['content']) ? $body['content'] : $body;
        $saved = write_site_content($payload);
        send_json(200, [
            'ok' => true,
            'content' => $saved,
            'updatedAt' => $saved['updatedAt'],
            'revisionsCount' => count(list_revisions()),
        ]);
    }

    // 4. REVISIONS
    if ($route === 'revisions' && $method === 'GET') {
        require_auth();
        send_json(200, ['ok' => true, 'revisions' => list_revisions()]);
    }

    if ($route === 'revisions/restore' && $method === 'POST') {
        require_auth();
        $body = read_json_body();
        $id = basename((string)($body['id'] ?? ''));
        if (strpos($id, 'rev_') !== 0 || substr($id, -5) !== '.json') {
            send_json(400, ['ok' => false, 'error' => 'Invalid revision ID']);
        }
        $revPath = BACKUPS_DIR . '/' . $id;
        if (!file_exists($revPath)) {
            send_json(404, ['ok' => false, 'error' => 'Revision not found']);
        }
        $parsed = json_decode((string)file_get_contents($revPath), true);
        if (!is_array($parsed)) {
            send_json(500, ['ok' => false, 'error' => 'Corrupted revision file']);
        }
        $restored = write_site_content($parsed);
        send_json(200, ['ok' => true, 'content' => $restored]);
    }

    // 5. ASSETS & UPLOAD
    if ($route === 'assets' && $method === 'GET') {
        require_auth();
        send_json(200, ['ok' => true, 'assets' => list_assets()]);
    }

    if ($route === 'upload' && $method === 'POST') {
        require_auth();
        ensure_dir(UPLOADS_DIR);
        $allowedExts = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'svg', 'mp4', 'webm'];
        $videoExts = ['mp4', 'webm'];

        $origName = '';
        $bytes = null;

        if (!empty($_FILES['file']) && is_uploaded_file($_FILES['file']['tmp_name'])) {
            $origName = sanitize_filename($_FILES['file']['name'] ?? 'upload.bin');
            $bytes = file_get_contents($_FILES['file']['tmp_name']);
        } else {
            $ct = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
            if (strpos($ct, 'application/json') !== false) {
                $body = read_json_body();
                $origName = sanitize_filename($body['filename'] ?? 'upload.png');
                $dataStr = (string)($body['dataUrl'] ?? ($body['base64'] ?? ''));
                $comma = strpos($dataStr, ',');
                $b64 = $comma !== false ? substr($dataStr, $comma + 1) : $dataStr;
                $bytes = base64_decode($b64, true);
            } else {
                $origName = sanitize_filename($_SERVER['HTTP_X_FILE_NAME'] ?? 'upload.bin');
                $bytes = file_get_contents('php://input');
            }
        }

        if ($bytes === false || $bytes === null || strlen($bytes) === 0) {
            $maxPost = ini_get('post_max_size') ?: 'unknown';
            send_json(413, ['ok' => false, 'error' => "Empty upload or exceeded PHP post_max_size ({$maxPost})."]);
        }

        $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
        if (!in_array($ext, $allowedExts, true)) {
            send_json(400, ['ok' => false, 'error' => 'Unsupported media type. Allowed: JPG, PNG, WEBP, GIF, SVG, MP4, WEBM.']);
        }

        $stem = substr(pathinfo($origName, PATHINFO_FILENAME), 0, 60);
        $finalName = $stem . '-' . time() . '.' . $ext;
        $targetFile = UPLOADS_DIR . '/' . $finalName;

        if (file_put_contents($targetFile, $bytes) === false) {
            send_json(500, ['ok' => false, 'error' => 'Failed to save file to assets/uploads/']);
        }

        send_json(200, [
            'ok' => true,
            'url' => 'assets/uploads/' . $finalName,
            'name' => $finalName,
            'type' => in_array($ext, $videoExts, true) ? 'video' : 'image',
            'size' => strlen($bytes),
        ]);
    }

    if ($route === 'upload' && $method === 'DELETE') {
        require_auth();
        $target = ltrim((string)($_GET['path'] ?? ''), '/');
        $resolved = realpath(ROOT_DIR . '/' . $target);
        $uploadsReal = realpath(UPLOADS_DIR);
        if (!$resolved || !$uploadsReal || strpos($resolved, $uploadsReal . DIRECTORY_SEPARATOR) !== 0 || !is_file($resolved)) {
            send_json(403, ['ok' => false, 'error' => 'Only uploaded files inside assets/uploads/ can be deleted.']);
        }
        @unlink($resolved);
        send_json(200, ['ok' => true]);
    }

    // 6. SUBMISSIONS (POST public for visitor form, GET/PATCH/DELETE protected)
    if ($route === 'submissions' && $method === 'GET') {
        require_auth();
        send_json(200, ['ok' => true, 'submissions' => read_submissions()]);
    }

    if ($route === 'submissions' && $method === 'POST') {
        $body = read_json_body();
        $items = read_submissions();
        $entry = [
            'id' => 'sub_' . time() . '_' . bin2hex(random_bytes(2)),
            'status' => 'new',
            'createdAt' => gmdate('c'),
            'data' => empty($body) ? new stdClass() : $body,
        ];
        array_unshift($items, $entry);
        write_submissions($items);
        send_json(200, ['ok' => true, 'entry' => $entry]);
    }

    if ($route === 'submissions' && $method === 'PATCH') {
        require_auth();
        $body = read_json_body();
        $items = read_submissions();
        $id = (string)($body['id'] ?? '');
        $found = null;
        foreach ($items as &$item) {
            if (($item['id'] ?? '') === $id) {
                $item['status'] = (string)($body['status'] ?? $item['status']);
                $found = $item;
                break;
            }
        }
        if ($found === null) {
            send_json(404, ['ok' => false, 'error' => 'Submission not found']);
        }
        write_submissions($items);
        send_json(200, ['ok' => true, 'entry' => $found]);
    }

    if ($route === 'submissions' && $method === 'DELETE') {
        require_auth();
        $id = (string)($_GET['id'] ?? '');
        $items = array_values(array_filter(read_submissions(), function ($it) use ($id) {
            return ($it['id'] ?? '') !== $id;
        }));
        write_submissions($items);
        send_json(200, ['ok' => true]);
    }

    // 7. GITHUB PUSH
    if ($route === 'github-push' && $method === 'POST') {
        require_auth();
        $body = read_json_body();
        $token = trim((string)($body['token'] ?? '')) ?: load_local_env_token();
        if ($token === '') {
            send_json(400, ['ok' => false, 'error' => 'GitHub Personal Access Token is required.']);
        }
        $scope = (string)($body['scope'] ?? 'content');
        $message = trim((string)($body['message'] ?? '')) ?: ('CMS live update (' . gmdate('c') . ')');

        $filesToCheck = ['site-content.json', 'site-content.js'];
        if (is_dir(UPLOADS_DIR)) {
            foreach (scandir(UPLOADS_DIR) ?: [] as $fname) {
                if ($fname[0] === '.') continue;
                if (is_file(UPLOADS_DIR . '/' . $fname)) {
                    $filesToCheck[] = 'assets/uploads/' . $fname;
                }
            }
        }
        if ($scope === 'full') {
            $extras = ['index.html', 'style.css', 'app.js', 'cms-shared.js', 'admin.html', 'admin.js', 'editor.css', 'editor.html', 'api.php', 'admin.php', '.htaccess', '.gitignore', '_config.yml'];
            foreach ($extras as $f) {
                if (file_exists(ROOT_DIR . '/' . $f) && !in_array($f, $filesToCheck, true)) {
                    $filesToCheck[] = $f;
                }
            }
        }

        $refData = github_request('/repos/' . GITHUB_OWNER . '/' . GITHUB_REPO . '/git/ref/heads/' . GITHUB_BRANCH, $token);
        $latestCommitSha = $refData['object']['sha'];
        $commitData = github_request('/repos/' . GITHUB_OWNER . '/' . GITHUB_REPO . '/git/commits/' . $latestCommitSha, $token);
        $baseTreeSha = $commitData['tree']['sha'];
        $remoteTree = github_request('/repos/' . GITHUB_OWNER . '/' . GITHUB_REPO . '/git/trees/' . $baseTreeSha . '?recursive=1', $token);

        $remoteShaMap = [];
        if (!empty($remoteTree['tree']) && is_array($remoteTree['tree'])) {
            foreach ($remoteTree['tree'] as $node) {
                if (($node['type'] ?? '') === 'blob') {
                    $remoteShaMap[$node['path']] = $node['sha'];
                }
            }
        }

        $treeEntries = [];
        $updatedPaths = [];
        foreach ($filesToCheck as $rel) {
            $abs = ROOT_DIR . '/' . $rel;
            if (!is_file($abs)) continue;
            $bytes = file_get_contents($abs);
            if ($bytes === false) continue;
            $localSha = git_blob_sha($bytes);
            if (($remoteShaMap[$rel] ?? '') === $localSha) continue;

            $blobRes = github_request('/repos/' . GITHUB_OWNER . '/' . GITHUB_REPO . '/git/blobs', $token, 'POST', [
                'content' => base64_encode($bytes),
                'encoding' => 'base64',
            ]);
            $treeEntries[] = [
                'path' => $rel,
                'mode' => '100644',
                'type' => 'blob',
                'sha' => $blobRes['sha'],
            ];
            $updatedPaths[] = $rel;
        }

        if (empty($treeEntries)) {
            send_json(200, [
                'ok' => true,
                'upToDate' => true,
                'message' => 'GitHub repository is already up to date.',
                'commitSha' => $latestCommitSha,
                'filesUpdated' => [],
            ]);
        }

        $newTree = github_request('/repos/' . GITHUB_OWNER . '/' . GITHUB_REPO . '/git/trees', $token, 'POST', [
            'base_tree' => $baseTreeSha,
            'tree' => $treeEntries,
        ]);
        $newCommit = github_request('/repos/' . GITHUB_OWNER . '/' . GITHUB_REPO . '/git/commits', $token, 'POST', [
            'message' => $message,
            'tree' => $newTree['sha'],
            'parents' => [$latestCommitSha],
        ]);
        github_request('/repos/' . GITHUB_OWNER . '/' . GITHUB_REPO . '/git/refs/heads/' . GITHUB_BRANCH, $token, 'PATCH', [
            'sha' => $newCommit['sha'],
            'force' => false,
        ]);

        send_json(200, [
            'ok' => true,
            'upToDate' => false,
            'commitSha' => $newCommit['sha'],
            'commitUrl' => 'https://github.com/' . GITHUB_OWNER . '/' . GITHUB_REPO . '/commit/' . $newCommit['sha'],
            'liveUrl' => 'https://' . GITHUB_OWNER . '.github.io/' . GITHUB_REPO . '/',
            'filesUpdated' => $updatedPaths,
        ]);
    }

    send_json(404, ['ok' => false, 'error' => 'API route not found']);
} catch (Throwable $e) {
    send_json(500, ['ok' => false, 'error' => $e->getMessage() ?: 'Server error']);
}
