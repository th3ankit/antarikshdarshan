const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cms = require('./cms-shared.js');

const ROOT_DIR = __dirname;
const PORT = parseInt(process.env.PORT, 10) || 3000;
const CONTENT_JSON_PATH = path.join(ROOT_DIR, 'site-content.json');
const CONTENT_JS_PATH = path.join(ROOT_DIR, 'site-content.js');
const SUBMISSIONS_PATH = path.join(ROOT_DIR, 'submissions.json');
const BACKUPS_DIR = path.join(ROOT_DIR, '.cms-backups');
const UPLOADS_DIR = path.join(ROOT_DIR, 'assets', 'uploads');
const ENV_LOCAL_PATH = path.join(ROOT_DIR, '.env.local');
const AUTH_PATH = path.join(ROOT_DIR, '.cms-auth.json');
const SESSION_COOKIE_NAME = 'antariksh_cms_session';
const DEFAULT_PBKDF2_HASH = 'pbkdf2_sha256$120000$02ee644d8698feb989e4ec0b0491ccd8$a590a85216d9ac237fbc06c64b25545631e4a93fefc52bcae05d408f1352722d';
const loginAttempts = new Map();

const GITHUB_OWNER = 'th3ankit';
const GITHUB_REPO = 'antarikshdarshan';
const GITHUB_BRANCH = 'main';

const MIME_TYPES = {
    '.html': 'text/html; charset=UTF-8',
    '.css': 'text/css; charset=UTF-8',
    '.js': 'application/javascript; charset=UTF-8',
    '.json': 'application/json; charset=UTF-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2'
};

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.svg']);
const VIDEO_EXTS = new Set(['.mp4', '.webm']);
const PRIVATE_PREFIXES = ['/.cms-backups', '/.cms-auth.json', '/.cms-ratelimit.json', '/.git', '/.env', '/.htaccess', '/submissions.json'];
const NODE_HIDDEN_FILES = new Set(['/api.php', '/admin.php']);

function loadLocalEnvToken() {
    if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
    try {
        if (!fs.existsSync(ENV_LOCAL_PATH)) return '';
        const lines = fs.readFileSync(ENV_LOCAL_PATH, 'utf8').split(/\r?\n/);
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) continue;
            const eq = trimmed.indexOf('=');
            if (eq === -1) continue;
            const key = trimmed.slice(0, eq).trim();
            let val = trimmed.slice(eq + 1).trim();
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                val = val.slice(1, -1);
            }
            if (key === 'GITHUB_TOKEN' && val) return val;
        }
    } catch (_) {}
    return '';
}

function ensureDir(dirPath) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
}

function sendJson(res, statusCode, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=UTF-8',
        'Cache-Control': 'no-store'
    });
    res.end(body);
}

function readJsonBody(req, maxBytes = 40 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let total = 0;
        req.on('data', (chunk) => {
            total += chunk.length;
            if (total > maxBytes) {
                reject(new Error('Payload too large'));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            try {
                const raw = Buffer.concat(chunks).toString('utf8');
                resolve(raw ? JSON.parse(raw) : {});
            } catch (err) {
                reject(new Error('Invalid JSON payload'));
            }
        });
        req.on('error', reject);
    });
}

function readRawBody(req, maxBytes = 120 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let total = 0;
        req.on('data', (chunk) => {
            total += chunk.length;
            if (total > maxBytes) {
                reject(new Error('File exceeds 120 MB limit'));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
    });
}

function readSiteContent() {
    const defaults = cms.getDefaultSiteContent();
    try {
        if (fs.existsSync(CONTENT_JSON_PATH)) {
            const raw = fs.readFileSync(CONTENT_JSON_PATH, 'utf8');
            const parsed = JSON.parse(raw);
            return cms.mergeWithDefaults(parsed, defaults);
        }
    } catch (err) {
        console.warn('Warning reading site-content.json, falling back to defaults:', err.message);
    }
    return defaults;
}

function writeSiteContent(incomingContent, createBackup = true) {
    const defaults = cms.getDefaultSiteContent();
    const merged = cms.mergeWithDefaults(incomingContent, defaults);
    merged.updatedAt = new Date().toISOString();

    if (createBackup && fs.existsSync(CONTENT_JSON_PATH)) {
        try {
            ensureDir(BACKUPS_DIR);
            const prevRaw = fs.readFileSync(CONTENT_JSON_PATH, 'utf8');
            const stamp = new Date().toISOString().replace(/[:.]/g, '-');
            fs.writeFileSync(path.join(BACKUPS_DIR, `rev_${stamp}.json`), prevRaw, 'utf8');

            // Prune old backups beyond 25
            const files = fs.readdirSync(BACKUPS_DIR)
                .filter(f => f.startsWith('rev_') && f.endsWith('.json'))
                .sort()
                .reverse();
            files.slice(25).forEach((oldFile) => {
                try { fs.unlinkSync(path.join(BACKUPS_DIR, oldFile)); } catch (_) {}
            });
        } catch (err) {
            console.warn('Backup snapshot skipped:', err.message);
        }
    }

    const jsonText = JSON.stringify(merged, null, 2);
    const jsText = `/* Auto-generated by Antariksh Darshan CMS Backend (${merged.updatedAt}) */\nwindow.SITE_CONTENT = ${jsonText};\n`;

    const tmpJson = `${CONTENT_JSON_PATH}.tmp`;
    const tmpJs = `${CONTENT_JS_PATH}.tmp`;
    fs.writeFileSync(tmpJson, jsonText, 'utf8');
    fs.writeFileSync(tmpJs, jsText, 'utf8');
    fs.renameSync(tmpJson, CONTENT_JSON_PATH);
    fs.renameSync(tmpJs, CONTENT_JS_PATH);

    return merged;
}

function listAssets() {
    const assetsRoot = path.join(ROOT_DIR, 'assets');
    const results = [];

    function walk(dir) {
        if (!fs.existsSync(dir)) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.name.startsWith('.')) continue;
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                walk(fullPath);
            } else if (entry.isFile()) {
                const ext = path.extname(entry.name).toLowerCase();
                if (!IMAGE_EXTS.has(ext) && !VIDEO_EXTS.has(ext)) continue;
                const stats = fs.statSync(fullPath);
                if (!stats.size) continue;
                const relPath = path.relative(ROOT_DIR, fullPath).split(path.sep).join('/');
                const folderRel = path.relative(assetsRoot, dir).split(path.sep).join('/') || 'root';
                results.push({
                    name: entry.name,
                    path: relPath,
                    folder: folderRel,
                    type: VIDEO_EXTS.has(ext) ? 'video' : 'image',
                    size: stats.size,
                    mtime: stats.mtime.toISOString(),
                    isUpload: folderRel === 'uploads'
                });
            }
        }
    }

    walk(assetsRoot);
    results.sort((a, b) => {
        if (a.isUpload !== b.isUpload) return a.isUpload ? -1 : 1;
        if ((a.folder === 'root') !== (b.folder === 'root')) return a.folder === 'root' ? -1 : 1;
        return a.path.localeCompare(b.path);
    });
    return results;
}

function readSubmissions() {
    try {
        if (!fs.existsSync(SUBMISSIONS_PATH)) return [];
        const data = JSON.parse(fs.readFileSync(SUBMISSIONS_PATH, 'utf8'));
        return Array.isArray(data) ? data : [];
    } catch (_) {
        return [];
    }
}

function writeSubmissions(items) {
    const tmp = `${SUBMISSIONS_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(items, null, 2), 'utf8');
    fs.renameSync(tmp, SUBMISSIONS_PATH);
}

function sanitizeFilename(name) {
    const base = path.basename(String(name || 'file')).replace(/[^a-zA-Z0-9._-]/g, '_');
    return base || `upload_${Date.now()}`;
}

function listRevisions() {
    if (!fs.existsSync(BACKUPS_DIR)) return [];
    return fs.readdirSync(BACKUPS_DIR)
        .filter(f => f.startsWith('rev_') && f.endsWith('.json'))
        .sort()
        .reverse()
        .map(file => {
            const full = path.join(BACKUPS_DIR, file);
            const stat = fs.statSync(full);
            let updatedAt = stat.mtime.toISOString();
            try {
                const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
                if (parsed && parsed.updatedAt) updatedAt = parsed.updatedAt;
            } catch (_) {}
            return {
                id: file,
                size: stat.size,
                updatedAt,
                createdAt: stat.mtime.toISOString()
            };
        });
}

function gitBlobSha(buf) {
    const header = Buffer.from(`blob ${buf.length}\0`, 'utf8');
    return crypto.createHash('sha1').update(Buffer.concat([header, buf])).digest('hex');
}

async function githubRequest(urlPath, token, method = 'GET', bodyObj = null) {
    const res = await fetch(`https://api.github.com${urlPath}`, {
        method,
        headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/vnd.github+json',
            'User-Agent': 'Antariksh-Darshan-CMS',
            'X-GitHub-Api-Version': '2022-11-28',
            ...(bodyObj ? { 'Content-Type': 'application/json' } : {})
        },
        body: bodyObj ? JSON.stringify(bodyObj) : undefined
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (_) {}
    if (!res.ok) {
        const msg = (json && json.message) ? json.message : `GitHub HTTP ${res.status}`;
        throw new Error(msg);
    }
    return json;
}

async function pushFilesToGitHub({ token, commitMessage, scope = 'content' }) {
    const effectiveToken = (token || '').trim() || loadLocalEnvToken();
    if (!effectiveToken) {
        throw new Error('GitHub Personal Access Token is required.');
    }

    const filesToCheck = ['site-content.json', 'site-content.js'];
    if (fs.existsSync(UPLOADS_DIR)) {
        fs.readdirSync(UPLOADS_DIR).forEach((fname) => {
            if (fname.startsWith('.')) return;
            const full = path.join(UPLOADS_DIR, fname);
            if (fs.statSync(full).isFile()) {
                filesToCheck.push(`assets/uploads/${fname}`);
            }
        });
    }

    if (scope === 'full') {
        [
            'index.html',
            'style.css',
            'app.js',
            'cms-shared.js',
            'admin.html',
            'admin.js',
            'editor.css',
            'editor.html',
            'api.php',
            'admin.php',
            'server.js',
            '.htaccess',
            'WORDPRESS-DEPLOY.md',
            '.gitignore',
            '_config.yml'
        ].forEach((f) => {
            if (fs.existsSync(path.join(ROOT_DIR, f)) && !filesToCheck.includes(f)) {
                filesToCheck.push(f);
            }
        });
    }

    const refData = await githubRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/ref/heads/${GITHUB_BRANCH}`, effectiveToken);
    const latestCommitSha = refData.object.sha;
    const commitData = await githubRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/commits/${latestCommitSha}`, effectiveToken);
    const baseTreeSha = commitData.tree.sha;
    const remoteTree = await githubRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees/${baseTreeSha}?recursive=1`, effectiveToken);

    const remoteShaByPath = new Map();
    if (remoteTree && Array.isArray(remoteTree.tree)) {
        remoteTree.tree.forEach((node) => {
            if (node.type === 'blob') remoteShaByPath.set(node.path, node.sha);
        });
    }

    const treeEntries = [];
    const uploadedPaths = [];

    for (const relPath of filesToCheck) {
        const absPath = path.join(ROOT_DIR, relPath);
        if (!fs.existsSync(absPath)) continue;
        const buf = fs.readFileSync(absPath);
        const localSha = gitBlobSha(buf);
        if (remoteShaByPath.get(relPath) === localSha) {
            continue;
        }
        const blobRes = await githubRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/blobs`, effectiveToken, 'POST', {
            content: buf.toString('base64'),
            encoding: 'base64'
        });
        treeEntries.push({
            path: relPath,
            mode: '100644',
            type: 'blob',
            sha: blobRes.sha
        });
        uploadedPaths.push(relPath);
    }

    if (!treeEntries.length) {
        return {
            ok: true,
            upToDate: true,
            message: 'GitHub repository is already up to date with your published changes.',
            commitSha: latestCommitSha,
            filesUpdated: []
        };
    }

    const newTree = await githubRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees`, effectiveToken, 'POST', {
        base_tree: baseTreeSha,
        tree: treeEntries
    });

    const newCommit = await githubRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/commits`, effectiveToken, 'POST', {
        message: commitMessage || `CMS live update (${new Date().toISOString()})`,
        tree: newTree.sha,
        parents: [latestCommitSha]
    });

    await githubRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/refs/heads/${GITHUB_BRANCH}`, effectiveToken, 'PATCH', {
        sha: newCommit.sha,
        force: false
    });

    return {
        ok: true,
        upToDate: false,
        commitSha: newCommit.sha,
        commitUrl: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/commit/${newCommit.sha}`,
        liveUrl: `https://${GITHUB_OWNER}.github.io/${GITHUB_REPO}/`,
        filesUpdated: uploadedPaths
    };
}

function serveStaticFile(req, res, cleanPath) {
    let targetPath = cleanPath;
    if (targetPath === '/') targetPath = '/index.html';
    if (targetPath === '/editor' || targetPath === '/editor.html') targetPath = '/admin.html';

    if (NODE_HIDDEN_FILES.has(targetPath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
        return;
    }

    if (
        targetPath.startsWith('/.env') ||
        PRIVATE_PREFIXES.some(prefix => targetPath === prefix || targetPath.startsWith(prefix + '/'))
    ) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('403 Forbidden');
        return;
    }

    const safeRel = targetPath.replace(/^\/+/, '');
    const resolved = path.resolve(ROOT_DIR, safeRel);
    if (resolved !== ROOT_DIR && !resolved.startsWith(ROOT_DIR + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('403 Forbidden');
        return;
    }

    fs.stat(resolved, (err, stats) => {
        if (err || !stats.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('404 Not Found');
            return;
        }

        const ext = path.extname(resolved).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        const noCacheFiles = ['site-content.json', 'site-content.js', 'admin.html', 'admin.js', 'index.html', 'app.js', 'cms-shared.js'];
        const cacheHeader = noCacheFiles.includes(path.basename(resolved))
            ? 'no-store'
            : (VIDEO_EXTS.has(ext) || IMAGE_EXTS.has(ext) ? 'public, max-age=3600' : 'no-cache');

        const range = req.headers.range;
        if (range && stats.size > 0) {
            const match = /^bytes=(\d*)-(\d*)$/.exec(range);
            if (match) {
                const start = match[1] ? parseInt(match[1], 10) : 0;
                const end = match[2] ? Math.min(parseInt(match[2], 10), stats.size - 1) : stats.size - 1;
                if (start >= stats.size || start > end) {
                    res.writeHead(416, { 'Content-Range': `bytes */${stats.size}` });
                    res.end();
                    return;
                }
                res.writeHead(206, {
                    'Content-Range': `bytes ${start}-${end}/${stats.size}`,
                    'Accept-Ranges': 'bytes',
                    'Content-Length': end - start + 1,
                    'Content-Type': contentType,
                    'Cache-Control': cacheHeader
                });
                fs.createReadStream(resolved, { start, end }).pipe(res);
                return;
            }
        }

        res.writeHead(200, {
            'Content-Type': contentType,
            'Content-Length': stats.size,
            'Accept-Ranges': 'bytes',
            'Cache-Control': cacheHeader
        });
        fs.createReadStream(resolved).pipe(res);
    });
}

// Auth & Session Helpers (Shared PBKDF2 format with api.php)
function hashPassword(password, saltHex = crypto.randomBytes(16).toString('hex')) {
    const derived = crypto.pbkdf2Sync(String(password), saltHex, 120000, 32, 'sha256').toString('hex');
    return `pbkdf2_sha256$120000$${saltHex}$${derived}`;
}

function verifyPassword(password, storedHash) {
    const parts = String(storedHash || '').split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
    const iterations = parseInt(parts[1], 10);
    const salt = parts[2];
    const expectedHex = parts[3];
    if (!iterations || !salt || !expectedHex) return false;
    const derivedBuf = crypto.pbkdf2Sync(String(password), salt, iterations, 32, 'sha256');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

function loadAuthConfig() {
    try {
        if (fs.existsSync(AUTH_PATH)) {
            const parsed = JSON.parse(fs.readFileSync(AUTH_PATH, 'utf8'));
            if (parsed && parsed.passwordHash) {
                if (!parsed.sessionSecret) {
                    parsed.sessionSecret = crypto.randomBytes(32).toString('hex');
                    saveAuthConfig(parsed);
                }
                return parsed;
            }
        }
    } catch (_) {}

    const initial = {
        username: 'admin',
        passwordHash: DEFAULT_PBKDF2_HASH,
        isDefaultPassword: true,
        sessionSecret: crypto.randomBytes(32).toString('hex'),
        updatedAt: new Date().toISOString()
    };
    saveAuthConfig(initial);
    return initial;
}

function saveAuthConfig(cfg) {
    const tmp = `${AUTH_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2), 'utf8');
    fs.renameSync(tmp, AUTH_PATH);
}

function parseCookies(req) {
    const header = String(req.headers.cookie || '');
    const out = {};
    header.split(';').forEach((part) => {
        const idx = part.indexOf('=');
        if (idx === -1) return;
        const k = part.slice(0, idx).trim();
        const v = part.slice(idx + 1).trim();
        if (k) out[k] = decodeURIComponent(v);
    });
    return out;
}

function createSessionToken(username, authCfg, ttlSeconds) {
    const pwSig = crypto.createHash('sha256').update(authCfg.passwordHash).digest('hex').slice(0, 16);
    const payload = Buffer.from(JSON.stringify({
        u: username,
        s: pwSig,
        exp: Date.now() + (ttlSeconds * 1000)
    })).toString('base64url');
    const sig = crypto.createHmac('sha256', authCfg.sessionSecret).update(payload).digest('hex');
    return `${payload}.${sig}`;
}

function getAuthenticatedUser(req) {
    const authCfg = loadAuthConfig();
    const cookies = parseCookies(req);
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token || !token.includes('.')) return null;

    const [payloadB64, sigHex] = token.split('.', 2);
    const expectedSig = crypto.createHmac('sha256', authCfg.sessionSecret).update(payloadB64).digest('hex');
    const sigBuf = Buffer.from(sigHex || '', 'hex');
    const expBuf = Buffer.from(expectedSig, 'hex');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    try {
        const data = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
        const pwSig = crypto.createHash('sha256').update(authCfg.passwordHash).digest('hex').slice(0, 16);
        if (!data || data.exp < Date.now() || data.s !== pwSig) return null;
        return { username: data.u || authCfg.username || 'admin', isDefaultPassword: Boolean(authCfg.isDefaultPassword) };
    } catch (_) {
        return null;
    }
}

function setSessionCookie(res, token, maxAgeSeconds) {
    const attrs = [
        `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax'
    ];
    if (maxAgeSeconds > 0) attrs.push(`Max-Age=${maxAgeSeconds}`);
    res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function checkRateLimit(req) {
    const ip = req.socket.remoteAddress || 'local';
    const now = Date.now();
    const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + 300000 };
    if (now > entry.resetAt) {
        entry.count = 0;
        entry.resetAt = now + 300000;
    }
    if (entry.count >= 6) {
        return Math.ceil((entry.resetAt - now) / 1000);
    }
    return 0;
}

function recordFailedLogin(req) {
    const ip = req.socket.remoteAddress || 'local';
    const now = Date.now();
    const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + 300000 };
    if (now > entry.resetAt) {
        entry.count = 1;
        entry.resetAt = now + 300000;
    } else {
        entry.count += 1;
    }
    loginAttempts.set(ip, entry);
}

function clearFailedLogin(req) {
    const ip = req.socket.remoteAddress || 'local';
    loginAttempts.delete(ip);
}

function requireAuth(req, res) {
    const user = getAuthenticatedUser(req);
    if (!user) {
        sendJson(res, 401, { ok: false, error: 'Authentication required. Please sign in.' });
        return null;
    }
    return user;
}

// Ensure initial site-content & auth files exist on startup
if (!fs.existsSync(CONTENT_JSON_PATH) || !fs.existsSync(CONTENT_JS_PATH)) {
    writeSiteContent(readSiteContent(), false);
}
loadAuthConfig();

const server = http.createServer(async (req, res) => {
    try {
        const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        const pathname = decodeURIComponent(urlObj.pathname);

        // Auth Routes
        if (pathname === '/api/auth/status' && req.method === 'GET') {
            const user = getAuthenticatedUser(req);
            return sendJson(res, 200, {
                ok: true,
                authenticated: Boolean(user),
                username: user ? user.username : null,
                isDefaultPassword: user ? user.isDefaultPassword : false
            });
        }

        if (pathname === '/api/auth/login' && req.method === 'POST') {
            const waitSecs = checkRateLimit(req);
            if (waitSecs > 0) {
                return sendJson(res, 429, { ok: false, error: `Too many login attempts. Try again in ${waitSecs} seconds.` });
            }
            const body = await readJsonBody(req, 64 * 1024);
            const authCfg = loadAuthConfig();
            const username = String((body && body.username) || 'admin').trim();
            const password = String((body && body.password) || '');
            const remember = Boolean(body && body.remember);

            const expectedUser = String(authCfg.username || 'admin');
            if (username !== expectedUser || !verifyPassword(password, authCfg.passwordHash)) {
                recordFailedLogin(req);
                return sendJson(res, 401, { ok: false, error: 'Invalid username or password.' });
            }

            clearFailedLogin(req);
            const ttl = remember ? 7 * 86400 : 12 * 3600;
            const token = createSessionToken(expectedUser, authCfg, ttl);
            setSessionCookie(res, token, remember ? ttl : 0);
            return sendJson(res, 200, {
                ok: true,
                authenticated: true,
                username: expectedUser,
                isDefaultPassword: Boolean(authCfg.isDefaultPassword)
            });
        }

        if (pathname === '/api/auth/logout' && req.method === 'POST') {
            clearSessionCookie(res);
            return sendJson(res, 200, { ok: true, authenticated: false });
        }

        if (pathname === '/api/auth/password' && req.method === 'POST') {
            const user = requireAuth(req, res);
            if (!user) return;
            const body = await readJsonBody(req, 64 * 1024);
            const currentPassword = String((body && body.currentPassword) || '');
            const newPassword = String((body && body.newPassword) || '');
            const newUsername = String((body && body.newUsername) || '').trim();

            const authCfg = loadAuthConfig();
            if (!verifyPassword(currentPassword, authCfg.passwordHash)) {
                return sendJson(res, 403, { ok: false, error: 'Current password is incorrect.' });
            }
            if (newPassword.length < 6) {
                return sendJson(res, 400, { ok: false, error: 'New password must be at least 6 characters.' });
            }

            authCfg.username = newUsername || authCfg.username || 'admin';
            authCfg.passwordHash = hashPassword(newPassword);
            authCfg.isDefaultPassword = false;
            authCfg.updatedAt = new Date().toISOString();
            saveAuthConfig(authCfg);

            const token = createSessionToken(authCfg.username, authCfg, 7 * 86400);
            setSessionCookie(res, token, 7 * 86400);
            return sendJson(res, 200, {
                ok: true,
                username: authCfg.username,
                isDefaultPassword: false
            });
        }

        // API Routes
        if (pathname === '/api/health' && req.method === 'GET') {
            const user = getAuthenticatedUser(req);
            let hasGitDir = fs.existsSync(path.join(ROOT_DIR, '.git'));
            let gitRemoteUrl = '';
            if (hasGitDir && user) {
                try {
                    gitRemoteUrl = execSync('git remote get-url origin', { cwd: ROOT_DIR }).toString().trim();
                } catch (_) {}
            }
            return sendJson(res, 200, {
                ok: true,
                backend: 'local-node',
                authenticated: Boolean(user),
                username: user ? user.username : null,
                isDefaultPassword: user ? user.isDefaultPassword : false,
                nodeVersion: user ? process.version : undefined,
                hasGitDir,
                gitRemoteUrl,
                hasEnvGithubToken: user ? Boolean(loadLocalEnvToken()) : false,
                assetsCount: listAssets().length,
                submissionsCount: user ? readSubmissions().length : 0,
                revisionsCount: user ? listRevisions().length : 0
            });
        }

        if (pathname === '/api/content' && req.method === 'GET') {
            return sendJson(res, 200, { ok: true, content: readSiteContent() });
        }

        if (pathname === '/api/content' && req.method === 'POST') {
            if (!requireAuth(req, res)) return;
            const body = await readJsonBody(req);
            const payload = body && body.content ? body.content : body;
            const saved = writeSiteContent(payload, true);
            return sendJson(res, 200, {
                ok: true,
                content: saved,
                updatedAt: saved.updatedAt,
                revisionsCount: listRevisions().length
            });
        }

        if (pathname === '/api/revisions' && req.method === 'GET') {
            if (!requireAuth(req, res)) return;
            return sendJson(res, 200, { ok: true, revisions: listRevisions() });
        }

        if (pathname === '/api/revisions/restore' && req.method === 'POST') {
            if (!requireAuth(req, res)) return;
            const body = await readJsonBody(req);
            const id = path.basename(String((body && body.id) || ''));
            if (!id.startsWith('rev_') || !id.endsWith('.json')) {
                return sendJson(res, 400, { ok: false, error: 'Invalid revision ID' });
            }
            const revPath = path.join(BACKUPS_DIR, id);
            if (!fs.existsSync(revPath)) {
                return sendJson(res, 404, { ok: false, error: 'Revision not found' });
            }
            const parsed = JSON.parse(fs.readFileSync(revPath, 'utf8'));
            const restored = writeSiteContent(parsed, true);
            return sendJson(res, 200, { ok: true, content: restored });
        }

        if (pathname === '/api/assets' && req.method === 'GET') {
            if (!requireAuth(req, res)) return;
            return sendJson(res, 200, { ok: true, assets: listAssets() });
        }

        if (pathname === '/api/upload' && req.method === 'POST') {
            if (!requireAuth(req, res)) return;
            ensureDir(UPLOADS_DIR);
            const contentType = String(req.headers['content-type'] || '').toLowerCase();

            let rawBuffer;
            let origName;

            if (contentType.includes('application/json')) {
                const body = await readJsonBody(req, 50 * 1024 * 1024);
                origName = sanitizeFilename(body.filename || 'upload.png');
                const dataStr = String(body.dataUrl || body.base64 || '');
                const commaIdx = dataStr.indexOf(',');
                const b64 = commaIdx !== -1 ? dataStr.slice(commaIdx + 1) : dataStr;
                if (!b64) {
                    return sendJson(res, 400, { ok: false, error: 'Missing file data' });
                }
                rawBuffer = Buffer.from(b64, 'base64');
            } else {
                origName = sanitizeFilename(req.headers['x-file-name'] || 'upload.bin');
                rawBuffer = await readRawBody(req, 120 * 1024 * 1024);
            }

            const ext = path.extname(origName).toLowerCase();
            if (!IMAGE_EXTS.has(ext) && !VIDEO_EXTS.has(ext)) {
                return sendJson(res, 400, { ok: false, error: 'Unsupported media type. Allowed: JPG, PNG, WEBP, GIF, SVG, MP4, WEBM.' });
            }

            const stem = path.basename(origName, ext).slice(0, 60);
            const finalName = `${stem}-${Date.now()}${ext}`;
            const targetFile = path.join(UPLOADS_DIR, finalName);
            fs.writeFileSync(targetFile, rawBuffer);

            const relUrl = `assets/uploads/${finalName}`;
            return sendJson(res, 200, {
                ok: true,
                url: relUrl,
                name: finalName,
                type: VIDEO_EXTS.has(ext) ? 'video' : 'image',
                size: rawBuffer.length
            });
        }

        if (pathname === '/api/upload' && req.method === 'DELETE') {
            if (!requireAuth(req, res)) return;
            const target = String(urlObj.searchParams.get('path') || '');
            const cleanRel = target.replace(/^\/+/, '');
            const resolved = path.resolve(ROOT_DIR, cleanRel);
            if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
                return sendJson(res, 403, { ok: false, error: 'Only files inside assets/uploads/ can be deleted.' });
            }
            if (!fs.existsSync(resolved)) {
                return sendJson(res, 404, { ok: false, error: 'File not found' });
            }
            fs.unlinkSync(resolved);
            return sendJson(res, 200, { ok: true });
        }

        if (pathname === '/api/submissions' && req.method === 'GET') {
            if (!requireAuth(req, res)) return;
            return sendJson(res, 200, { ok: true, submissions: readSubmissions() });
        }

        if (pathname === '/api/submissions' && req.method === 'POST') {
            const body = await readJsonBody(req, 2 * 1024 * 1024);
            const items = readSubmissions();
            const entry = {
                id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                status: 'new',
                createdAt: new Date().toISOString(),
                data: body || {}
            };
            items.unshift(entry);
            writeSubmissions(items);
            return sendJson(res, 200, { ok: true, entry });
        }

        if (pathname === '/api/submissions' && req.method === 'PATCH') {
            if (!requireAuth(req, res)) return;
            const body = await readJsonBody(req, 1024 * 1024);
            const items = readSubmissions();
            const idx = items.findIndex(item => item.id === body.id);
            if (idx === -1) return sendJson(res, 404, { ok: false, error: 'Submission not found' });
            items[idx].status = String(body.status || items[idx].status);
            writeSubmissions(items);
            return sendJson(res, 200, { ok: true, entry: items[idx] });
        }

        if (pathname === '/api/submissions' && req.method === 'DELETE') {
            if (!requireAuth(req, res)) return;
            const id = urlObj.searchParams.get('id');
            const items = readSubmissions().filter(item => item.id !== id);
            writeSubmissions(items);
            return sendJson(res, 200, { ok: true });
        }

        if (pathname === '/api/github-push' && req.method === 'POST') {
            if (!requireAuth(req, res)) return;
            const body = await readJsonBody(req, 1024 * 1024);
            const result = await pushFilesToGitHub({
                token: body.token,
                commitMessage: body.message,
                scope: body.scope || 'content'
            });
            return sendJson(res, 200, result);
        }

        if (pathname.startsWith('/api/')) {
            return sendJson(res, 404, { ok: false, error: 'API route not found' });
        }

        // Static file fallback
        serveStaticFile(req, res, pathname);
    } catch (err) {
        console.error('Server error:', err);
        sendJson(res, 500, { ok: false, error: err.message || 'Internal Server Error' });
    }
});

server.listen(PORT, () => {
    console.log(`Antariksh Darshan CMS & Live Preview Server running at http://localhost:${PORT}`);
    console.log(`Elementor Page Builder Studio: http://localhost:${PORT}/admin.html`);
});
