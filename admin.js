/* ==========================================================================
   ANTARIKSH DARSHAN - ELEMENTOR-STYLE VISUAL BUILDER CONTROLLER
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const cms = window.AntarikshCMS;
    if (!cms) return;

    const defaultContent = cms.getDefaultSiteContent();
    let siteContent = cms.mergeWithDefaults(window.SITE_CONTENT || defaultContent, defaultContent);

    // Editor UI State
    let backendMode = 'checking'; // 'local-node' | 'php-wordpress' | 'firebase' | 'browser'
    let authUser = null; // { username, isDefaultPassword }
    let studioBooted = false;
    let activeSection = null; // null = Navigator Section Tree
    let activeEdTab = 'content'; // 'content' | 'style' | 'advanced'
    let activeItemIndex = null;
    let editingLang = 'en';
    let isDirty = false;
    let previewReady = false;
    let assetsCache = [];
    let mediaCallback = null;
    let iconCallback = null;
    const DEFAULT_PBKDF2_HASH = 'pbkdf2_sha256$120000$02ee644d8698feb989e4ec0b0491ccd8$a590a85216d9ac237fbc06c64b25545631e4a93fefc52bcae05d408f1352722d';

    // Undo / Redo Stacks
    const undoStack = [];
    const redoStack = [];
    let lastHistoryStamp = 0;
    let lastSavedSnapshot = JSON.stringify(siteContent);

    // Curated FontAwesome Icons for Picker
    const ICON_CATALOG = [
        { cls: 'fa-solid fa-circle-nodes', label: 'Dome / Nodes' },
        { cls: 'fa-solid fa-sun', label: 'Sun / Solar' },
        { cls: 'fa-solid fa-moon', label: 'Moon' },
        { cls: 'fa-solid fa-star', label: 'Star' },
        { cls: 'fa-solid fa-vr-cardboard', label: 'VR Headset' },
        { cls: 'fa-solid fa-compass', label: 'Compass / Sundial' },
        { cls: 'fa-solid fa-scale-balanced', label: 'Gravity Scale' },
        { cls: 'fa-solid fa-rocket', label: 'Rocket' },
        { cls: 'fa-solid fa-satellite', label: 'Satellite' },
        { cls: 'fa-solid fa-satellite-dish', label: 'Dish' },
        { cls: 'fa-solid fa-meteor', label: 'Meteor' },
        { cls: 'fa-solid fa-globe', label: 'Globe' },
        { cls: 'fa-solid fa-earth-asia', label: 'Earth Asia' },
        { cls: 'fa-solid fa-binoculars', label: 'Binoculars' },
        { cls: 'fa-solid fa-eye', label: 'Observation' },
        { cls: 'fa-solid fa-map-location-dot', label: 'Venue Map' },
        { cls: 'fa-solid fa-bolt', label: 'Power' },
        { cls: 'fa-solid fa-shield-halved', label: 'Security' },
        { cls: 'fa-solid fa-hotel', label: 'Stay / Hotel' },
        { cls: 'fa-solid fa-faucet-drip', label: 'Water' },
        { cls: 'fa-solid fa-envelope', label: 'Email' },
        { cls: 'fa-solid fa-phone', label: 'Phone' },
        { cls: 'fa-solid fa-location-dot', label: 'Location' },
        { cls: 'fa-solid fa-users', label: 'Students / Crowd' },
        { cls: 'fa-solid fa-graduation-cap', label: 'Education' },
        { cls: 'fa-solid fa-landmark', label: 'Heritage' },
        { cls: 'fa-solid fa-calendar-days', label: 'Schedule' },
        { cls: 'fa-solid fa-award', label: 'Award' },
        { cls: 'fa-solid fa-circle-check', label: 'Checkmark' },
        { cls: 'fa-brands fa-facebook-f', label: 'Facebook' },
        { cls: 'fa-brands fa-twitter', label: 'Twitter / X' },
        { cls: 'fa-brands fa-instagram', label: 'Instagram' },
        { cls: 'fa-brands fa-linkedin-in', label: 'LinkedIn' },
        { cls: 'fa-brands fa-youtube', label: 'YouTube' }
    ];

    // DOM References
    const previewFrame = document.getElementById('preview-frame');
    const canvasStage = document.getElementById('ed-canvas-stage');
    const sidebarEl = document.getElementById('ed-sidebar');
    const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
    const inspectorTitle = document.getElementById('inspector-title');
    const inspectorTabs = document.getElementById('inspector-tabs');
    const inspectorBody = document.getElementById('inspector-body');
    const backToSectionsBtn = document.getElementById('back-to-sections-btn');
    const scrollToSectionBtn = document.getElementById('scroll-to-section-btn');
    const unsavedIndicator = document.getElementById('unsaved-indicator');
    const langSelect = document.getElementById('ed-lang-select');
    const undoBtn = document.getElementById('undo-btn');
    const redoBtn = document.getElementById('redo-btn');
    const publishBtn = document.getElementById('publish-btn');
    const backendPill = document.getElementById('backend-status-pill');
    const backendStatusText = document.getElementById('backend-status-text');
    const leadsCountBadge = document.getElementById('leads-count-badge');
    const loginGate = document.getElementById('ed-login-gate');
    const studioShell = document.getElementById('ed-studio-shell');
    const loginForm = document.getElementById('ed-login-form');
    const loginErrorBox = document.getElementById('login-error-box');
    const loginBackendHint = document.getElementById('login-backend-hint');

    // ==========================================
    // 1. TOASTS, HISTORY & LIVE PREVIEW SYNC
    // ==========================================
    function showToast(message, type = 'info') {
        const stack = document.getElementById('ed-toast-stack');
        if (!stack) return;
        const toast = document.createElement('div');
        toast.className = `ed-toast${type === 'success' ? ' ed-toast--success' : type === 'error' ? ' ed-toast--error' : ''}`;
        const icon = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-info';
        toast.innerHTML = `<i class="fa-solid ${icon}" style="color:${type === 'success' ? '#22c55e' : type === 'error' ? '#ef4444' : '#00C2FF'}"></i><span>${cms.escapeHtml(message)}</span>`;
        stack.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.25s ease';
            setTimeout(() => toast.remove(), 260);
        }, 3400);
    }

    function setDirty(dirty) {
        if (!dirty) {
            lastSavedSnapshot = JSON.stringify(siteContent);
        } else if (JSON.stringify(siteContent) === lastSavedSnapshot) {
            dirty = false;
        }
        isDirty = dirty;
        if (unsavedIndicator) {
            unsavedIndicator.textContent = dirty ? '● Unsaved edits (preview live)' : '✓ Published live';
            unsavedIndicator.style.color = dirty ? '#FFB800' : '#86efac';
        }
        try {
            if (dirty) {
                localStorage.setItem('antariksh_cms_draft', JSON.stringify(siteContent));
            } else {
                localStorage.removeItem('antariksh_cms_draft');
            }
        } catch (_) {}
    }

    function pushHistorySnapshot(force = false) {
        const now = Date.now();
        if (!force && now - lastHistoryStamp < 700 && undoStack.length > 0) {
            return;
        }
        lastHistoryStamp = now;
        undoStack.push(JSON.stringify(siteContent));
        if (undoStack.length > 40) undoStack.shift();
        redoStack.length = 0;
        updateUndoButtons();
    }

    function updateUndoButtons() {
        if (undoBtn) undoBtn.disabled = undoStack.length === 0;
        if (redoBtn) redoBtn.disabled = redoStack.length === 0;
    }

    function applyUndo() {
        if (!undoStack.length) return;
        redoStack.push(JSON.stringify(siteContent));
        siteContent = cms.mergeWithDefaults(JSON.parse(undoStack.pop()), defaultContent);
        updateUndoButtons();
        setDirty(true);
        syncPreview('all');
        renderInspector();
    }

    function applyRedo() {
        if (!redoStack.length) return;
        undoStack.push(JSON.stringify(siteContent));
        siteContent = cms.mergeWithDefaults(JSON.parse(redoStack.pop()), defaultContent);
        updateUndoButtons();
        setDirty(true);
        syncPreview('all');
        renderInspector();
    }

    if (undoBtn) undoBtn.addEventListener('click', applyUndo);
    if (redoBtn) redoBtn.addEventListener('click', applyRedo);

    document.addEventListener('keydown', (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            e.preventDefault();
            if (e.shiftKey) applyRedo();
            else applyUndo();
        } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            saveAndPublish();
        }
    });

    function syncPreview(changedSection = 'all') {
        if (!previewFrame || !previewFrame.contentWindow) return;
        previewFrame.contentWindow.postMessage({
            type: 'CMS_UPDATE',
            content: siteContent,
            lang: editingLang,
            changedSection,
            activeSection,
            activeItemIndex
        }, '*');
    }

    function scrollPreviewTo(section, itemIndex = null) {
        if (!previewFrame || !previewFrame.contentWindow) return;
        previewFrame.contentWindow.postMessage({
            type: 'CMS_SCROLL_TO',
            section,
            itemIndex
        }, '*');
    }

    window.addEventListener('message', (event) => {
        const msg = event.data;
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'CMS_PREVIEW_READY') {
            previewReady = true;
            syncPreview('all');
        } else if (msg.type === 'CMS_SELECT' && msg.section) {
            openSection(msg.section, msg.itemIndex ?? null, false);
        } else if (msg.type === 'CMS_SECTION_ACTION' && msg.section) {
            if (msg.action === 'up') moveSectionOrder(msg.section, -1);
            else if (msg.action === 'down') moveSectionOrder(msg.section, 1);
            else if (msg.action === 'toggle') toggleSectionVisibility(msg.section);
        }
    });

    // ==========================================
    // 2. DUAL BACKEND ADAPTER (NODE & PHP/WP) + AUTH GATE
    // ==========================================
    function isServerBackend() {
        return backendMode === 'local-node' || backendMode === 'php-wordpress';
    }

    function apiUrl(route, query = '') {
        if (backendMode === 'php-wordpress') {
            return `api.php?route=${encodeURIComponent(route)}${query ? '&' + query : ''}`;
        }
        return `/api/${route}${query ? '?' + query : ''}`;
    }

    async function apiFetch(route, options = {}, query = '') {
        const res = await fetch(apiUrl(route, query), {
            credentials: 'same-origin',
            ...options
        });
        if (res.status === 401 && route !== 'auth/login' && route !== 'auth/password') {
            lockStudio('Your session expired. Please sign in again.');
            throw new Error('Authentication required');
        }
        return res;
    }

    const GITHUB_OWNER = 'th3ankit';
    const GITHUB_REPO = 'antarikshdarshan';
    const GITHUB_BRANCH = 'main';

    function isStaticAuthenticated() {
        try {
            if (sessionStorage.getItem('antariksh_static_auth') === '1') return true;
            const raw = localStorage.getItem('antariksh_static_auth_persist');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.exp > Date.now()) return true;
                localStorage.removeItem('antariksh_static_auth_persist');
            }
        } catch (_) {}
        return false;
    }

    function setStaticAuthenticated(remember) {
        try {
            sessionStorage.setItem('antariksh_static_auth', '1');
            if (remember) {
                localStorage.setItem('antariksh_static_auth_persist', JSON.stringify({
                    username: 'admin',
                    exp: Date.now() + (7 * 86400 * 1000)
                }));
            } else {
                localStorage.removeItem('antariksh_static_auth_persist');
            }
        } catch (_) {}
    }

    function clearStaticAuthenticated() {
        try {
            sessionStorage.removeItem('antariksh_static_auth');
            localStorage.removeItem('antariksh_static_auth_persist');
        } catch (_) {}
    }

    function getSavedGithubToken() {
        try { return (localStorage.getItem('antariksh_gh_token') || '').trim(); } catch (_) { return ''; }
    }

    function utf8ToBase64(str) {
        const bytes = new TextEncoder().encode(str);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        return btoa(binary);
    }

    function base64ToUtf8(b64) {
        const clean = String(b64 || '').replace(/\s+/g, '');
        const binary = atob(clean);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return new TextDecoder().decode(bytes);
    }

    function fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const res = String(reader.result || '');
                const comma = res.indexOf(',');
                resolve(comma !== -1 ? res.slice(comma + 1) : res);
            };
            reader.onerror = () => reject(new Error('Failed reading file'));
            reader.readAsDataURL(file);
        });
    }

    async function gitBlobShaHex(text) {
        const payload = new TextEncoder().encode(text);
        const header = new TextEncoder().encode(`blob ${payload.length}\0`);
        const full = new Uint8Array(header.length + payload.length);
        full.set(header, 0);
        full.set(payload, header.length);
        const digest = await crypto.subtle.digest('SHA-1', full);
        return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    async function githubApiRequest(urlPath, token = '', method = 'GET', bodyObj = null) {
        const headers = {
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28'
        };
        if (token) headers.Authorization = `Bearer ${token}`;
        if (bodyObj) headers['Content-Type'] = 'application/json';
        const res = await fetch(`https://api.github.com${urlPath}`, {
            method,
            headers,
            body: bodyObj ? JSON.stringify(bodyObj) : undefined,
            cache: 'no-store'
        });
        const text = await res.text();
        let json = null;
        try { json = text ? JSON.parse(text) : null; } catch (_) {}
        if (!res.ok) {
            throw new Error((json && json.message) ? json.message : `GitHub HTTP ${res.status}`);
        }
        return json;
    }

    async function pushBrowserContentToGitHub(token, commitMessage) {
        const refData = await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/ref/heads/${GITHUB_BRANCH}`, token);
        const latestCommitSha = refData.object.sha;
        const commitData = await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/commits/${latestCommitSha}`, token);
        const baseTreeSha = commitData.tree.sha;
        const remoteTree = await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees/${baseTreeSha}?recursive=1`, token);

        const remoteShaByPath = new Map();
        if (remoteTree && Array.isArray(remoteTree.tree)) {
            remoteTree.tree.forEach((node) => {
                if (node.type === 'blob') remoteShaByPath.set(node.path, node.sha);
            });
        }

        const jsonText = JSON.stringify(siteContent, null, 2);
        const jsText = `/* Auto-generated by Antariksh Darshan CMS Backend (${siteContent.updatedAt || new Date().toISOString()}) */\nwindow.SITE_CONTENT = ${jsonText};\n`;
        const candidates = [
            { path: 'site-content.json', content: jsonText },
            { path: 'site-content.js', content: jsText }
        ];

        const treeEntries = [];
        const uploadedPaths = [];
        for (const item of candidates) {
            const localSha = await gitBlobShaHex(item.content);
            if (remoteShaByPath.get(item.path) === localSha) continue;
            const blobRes = await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/blobs`, token, 'POST', {
                content: utf8ToBase64(item.content),
                encoding: 'base64'
            });
            treeEntries.push({
                path: item.path,
                mode: '100644',
                type: 'blob',
                sha: blobRes.sha
            });
            uploadedPaths.push(item.path);
        }

        if (!treeEntries.length) {
            return {
                ok: true,
                upToDate: true,
                commitSha: latestCommitSha,
                filesUpdated: []
            };
        }

        const newTree = await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees`, token, 'POST', {
            base_tree: baseTreeSha,
            tree: treeEntries
        });

        const newCommit = await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/commits`, token, 'POST', {
            message: commitMessage || `CMS live update (${new Date().toISOString()})`,
            tree: newTree.sha,
            parents: [latestCommitSha]
        });

        await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/refs/heads/${GITHUB_BRANCH}`, token, 'PATCH', {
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

    async function verifyPbkdf2Browser(password, storedHash) {
        const parts = String(storedHash || '').split('$');
        if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
        const iterations = parseInt(parts[1], 10);
        const salt = parts[2];
        const expectedHex = parts[3];
        if (!window.crypto || !window.crypto.subtle) return false;
        const enc = new TextEncoder();
        const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
        const bits = await crypto.subtle.deriveBits({
            name: 'PBKDF2',
            salt: enc.encode(salt),
            iterations,
            hash: 'SHA-256'
        }, keyMaterial, 256);
        const hex = Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
        return hex === expectedHex;
    }

    function showLoginError(msg) {
        if (!loginErrorBox) return;
        loginErrorBox.textContent = msg;
        loginErrorBox.style.display = msg ? 'block' : 'none';
    }

    function lockStudio(reason = '') {
        authUser = null;
        if (studioShell) studioShell.style.display = 'none';
        if (loginGate) loginGate.style.display = 'flex';
        const pwIn = document.getElementById('login-password');
        if (pwIn) pwIn.value = '';
        showLoginError(reason);
    }

    async function unlockStudio(userObj) {
        authUser = userObj || { username: 'admin', isDefaultPassword: false };
        showLoginError('');
        if (loginGate) loginGate.style.display = 'none';
        if (studioShell) studioShell.style.display = 'flex';

        if (previewFrame && !previewFrame.getAttribute('src')) {
            const targetSrc = previewFrame.getAttribute('data-src') || 'index.html?editor=1';
            previewFrame.setAttribute('src', targetSrc);
        }

        if (!studioBooted) {
            studioBooted = true;
            await loadStudioData();
        } else {
            renderInspector();
            if (previewReady) syncPreview('all');
        }
    }

    async function detectBackend() {
        if (window.location.protocol.startsWith('http')) {
            // 1. Try Node.js local server (/api/health)
            try {
                const res = await fetch('/api/health', { cache: 'no-store', credentials: 'same-origin' });
                const ct = String(res.headers.get('content-type') || '');
                if (res.ok && ct.includes('application/json')) {
                    const data = await res.json();
                    if (data && data.ok && data.backend === 'local-node') {
                        backendMode = 'local-node';
                        updateStatusPill('Local Node Live', false);
                        if (loginBackendHint) loginBackendHint.textContent = 'Node.js Server Protected';
                        return data;
                    }
                }
            } catch (_) {}

            // 2. Try WordPress / Apache / Nginx PHP backend (api.php?route=health)
            try {
                const res = await fetch('api.php?route=health', { cache: 'no-store', credentials: 'same-origin' });
                const ct = String(res.headers.get('content-type') || '');
                if (res.ok && ct.includes('application/json')) {
                    const data = await res.json();
                    if (data && data.ok && data.backend === 'php-wordpress') {
                        backendMode = 'php-wordpress';
                        updateStatusPill('WordPress / PHP Live', false);
                        if (loginBackendHint) loginBackendHint.textContent = 'PHP Session Protected';
                        return data;
                    }
                }
            } catch (_) {}
        }

        if (typeof firebase !== 'undefined' && window.isFirebaseConfigured) {
            backendMode = 'firebase';
            updateStatusPill('Firebase Auth Mode', false);
            if (loginBackendHint) loginBackendHint.textContent = 'Firebase Auth';
        } else {
            backendMode = 'browser';
            const isGhPages = window.location.hostname.endsWith('github.io');
            updateStatusPill(isGhPages ? 'GitHub Pages Live' : 'Live Browser Mode', !getSavedGithubToken());
            if (loginBackendHint) loginBackendHint.textContent = isGhPages ? 'GitHub Pages Studio' : 'Browser Protected Mode';
        }
        return null;
    }

    async function initBackend() {
        const health = await detectBackend();

        if (isServerBackend() && health) {
            if (health.authenticated) {
                await unlockStudio({
                    username: health.username || 'admin',
                    isDefaultPassword: Boolean(health.isDefaultPassword)
                });
            } else {
                lockStudio('');
            }
            return;
        }

        if (backendMode === 'firebase') {
            firebase.auth().onAuthStateChanged(async (user) => {
                if (user) {
                    await unlockStudio({ username: user.email || 'admin', isDefaultPassword: false });
                } else {
                    lockStudio('');
                }
            });
            return;
        }

        // Static Browser Fallback session check
        if (isStaticAuthenticated()) {
            await unlockStudio({ username: 'admin', isDefaultPassword: false });
            return;
        }
        lockStudio('');
    }

    async function loadStudioData() {
        if (isServerBackend()) {
            try {
                const healthRes = await apiFetch('health', { cache: 'no-store' });
                if (healthRes.ok) {
                    const health = await healthRes.json();
                    if (leadsCountBadge) leadsCountBadge.textContent = String(health.submissionsCount || 0);
                }

                const contentRes = await apiFetch('content', { cache: 'no-store' });
                if (contentRes.ok) {
                    const data = await contentRes.json();
                    if (data && data.content) {
                        siteContent = cms.mergeWithDefaults(data.content, defaultContent);
                        lastSavedSnapshot = JSON.stringify(siteContent);
                    }
                }
                loadAssetsLibrary();
                loadLeads();
                loadRevisions();
            } catch (err) {
                console.warn('Server data fetch issue:', err.message);
            }
        } else {
            if (window.location.protocol.startsWith('http')) {
                try {
                    const liveRes = await fetch(`site-content.json?t=${Date.now()}`, { cache: 'no-store' });
                    if (liveRes.ok) {
                        const liveJson = await liveRes.json();
                        if (liveJson && liveJson.sections) {
                            siteContent = cms.mergeWithDefaults(liveJson, defaultContent);
                            lastSavedSnapshot = JSON.stringify(siteContent);
                        }
                    }
                } catch (_) {}
            }

            try {
                const browserSaved = localStorage.getItem('antariksh_cms_browser_published');
                if (browserSaved) {
                    const parsedSaved = JSON.parse(browserSaved);
                    const localTime = Date.parse((parsedSaved && parsedSaved.updatedAt) || '');
                    const liveTime = Date.parse((siteContent && siteContent.updatedAt) || '');
                    if (!Number.isNaN(localTime) && (Number.isNaN(liveTime) || localTime > liveTime)) {
                        siteContent = cms.mergeWithDefaults(parsedSaved, defaultContent);
                        lastSavedSnapshot = JSON.stringify(siteContent);
                    } else if (!Number.isNaN(localTime) && !Number.isNaN(liveTime) && liveTime >= localTime) {
                        localStorage.removeItem('antariksh_cms_browser_published');
                    }
                }
            } catch (_) {}

            loadAssetsLibrary();
            loadLeads();
            loadRevisions();
        }

        // Restore local draft if any unsaved edits exist
        try {
            const draftRaw = localStorage.getItem('antariksh_cms_draft');
            if (draftRaw) {
                const draftObj = JSON.parse(draftRaw);
                if (draftObj && draftObj.sections) {
                    siteContent = cms.mergeWithDefaults(draftObj, defaultContent);
                    setDirty(true);
                    showToast('Restored your unsaved local draft.', 'info');
                }
            }
        } catch (_) {}

        renderInspector();
        if (previewReady) syncPreview('all');
    }

    // Login Form Submit
    document.getElementById('toggle-login-pw')?.addEventListener('click', () => {
        const pwIn = document.getElementById('login-password');
        const eyeIcon = document.querySelector('#toggle-login-pw i');
        if (!pwIn) return;
        const show = pwIn.type === 'password';
        pwIn.type = show ? 'text' : 'password';
        if (eyeIcon) eyeIcon.className = show ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
    });

    loginForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = (document.getElementById('login-username')?.value || '').trim();
        const password = document.getElementById('login-password')?.value || '';
        const remember = Boolean(document.getElementById('login-remember')?.checked);
        const btn = document.getElementById('login-submit-btn');
        const origHtml = btn ? btn.innerHTML : '';

        showLoginError('');
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifying...';
        }

        try {
            if (isServerBackend()) {
                const res = await apiFetch('auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password, remember })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok || !data.ok) {
                    throw new Error(data.error || 'Invalid credentials');
                }
                await unlockStudio({
                    username: data.username || username,
                    isDefaultPassword: Boolean(data.isDefaultPassword)
                });
            } else if (backendMode === 'firebase') {
                await firebase.auth().signInWithEmailAndPassword(username, password);
            } else {
                const valid = username === 'admin' && await verifyPbkdf2Browser(password, DEFAULT_PBKDF2_HASH);
                if (!valid) throw new Error('Invalid username or password.');
                setStaticAuthenticated(remember);
                await unlockStudio({ username: 'admin', isDefaultPassword: false });
            }
        } catch (err) {
            showLoginError(err.message || 'Sign in failed.');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    });

    // Logout & Security Modal
    document.getElementById('logout-btn')?.addEventListener('click', async () => {
        if (isServerBackend()) {
            try { await apiFetch('auth/logout', { method: 'POST' }); } catch (_) {}
        } else if (backendMode === 'firebase') {
            try { await firebase.auth().signOut(); } catch (_) {}
        } else {
            clearStaticAuthenticated();
        }
        lockStudio('');
    });

    function openSecurityModal() {
        const modal = document.getElementById('security-modal');
        const banner = document.getElementById('sec-status-banner');
        const msgBox = document.getElementById('sec-pw-msg');
        const userIn = document.getElementById('sec-new-username');
        if (userIn && authUser && authUser.username) userIn.value = authUser.username;
        if (msgBox) msgBox.style.display = 'none';
        if (banner) {
            banner.innerHTML = isServerBackend()
                ? `Signed in as <strong style="color:#fff;">${cms.escapeHtml(authUser?.username || 'admin')}</strong> on <strong>${backendMode === 'php-wordpress' ? 'WordPress / PHP' : 'Local Node.js'}</strong> backend.`
                : 'Change password requires running on your PHP/WordPress subdomain or local Node server.';
        }
        modal?.classList.add('open');
    }

    document.getElementById('open-security-modal-btn')?.addEventListener('click', openSecurityModal);

    document.getElementById('change-password-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newUsername = (document.getElementById('sec-new-username')?.value || '').trim();
        const currentPassword = document.getElementById('sec-current-pw')?.value || '';
        const newPassword = document.getElementById('sec-new-pw')?.value || '';
        const confirmPw = document.getElementById('sec-confirm-pw')?.value || '';
        const msgBox = document.getElementById('sec-pw-msg');

        const showSecMsg = (text, ok) => {
            if (!msgBox) return;
            msgBox.style.display = 'block';
            msgBox.style.background = ok ? 'rgba(34, 197, 94, 0.14)' : 'rgba(239, 68, 68, 0.14)';
            msgBox.style.border = ok ? '1px solid rgba(34, 197, 94, 0.45)' : '1px solid rgba(239, 68, 68, 0.45)';
            msgBox.textContent = text;
        };

        if (newPassword !== confirmPw) {
            showSecMsg('New password and confirmation do not match.', false);
            return;
        }
        if (!isServerBackend()) {
            showSecMsg('Connect to PHP or Node backend to update server credentials.', false);
            return;
        }

        try {
            const res = await apiFetch('auth/password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ newUsername, currentPassword, newPassword })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.ok) throw new Error(data.error || 'Could not update credentials');

            authUser = { username: data.username, isDefaultPassword: false };
            document.getElementById('change-password-form').reset();
            document.getElementById('sec-new-username').value = data.username;
            showSecMsg('Credentials updated securely! Your new password is active immediately.', true);
            renderInspector();
            showToast('Admin password updated!', 'success');
        } catch (err) {
            showSecMsg(err.message, false);
        }
    });

    function updateStatusPill(label, isDraftStyle) {
        if (backendStatusText) backendStatusText.textContent = label;
        if (backendPill) backendPill.classList.toggle('is-draft', Boolean(isDraftStyle));
    }

    async function saveAndPublish() {
        const origHtml = publishBtn ? publishBtn.innerHTML : '';
        if (publishBtn) {
            publishBtn.disabled = true;
            publishBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
        }

        try {
            setDirty(false);
            if (siteContent.sections && siteContent.sections.proposal && siteContent.sections.proposal.autoCalculate !== false) {
                const totals = cms.calculateProposalTotals(siteContent.sections.proposal);
                if (totals) {
                    siteContent.sections.proposal.subtotal.cost = totals.subtotalFormatted;
                    siteContent.sections.proposal.gst.head = totals.gstLabel;
                    siteContent.sections.proposal.gst.cost = totals.gstFormatted;
                    siteContent.sections.proposal.grandTotal.cost = totals.grandFormatted;
                }
            }
            siteContent.updatedAt = new Date().toISOString();

            if (isServerBackend()) {
                const res = await apiFetch('content', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ content: siteContent })
                });
                const json = await res.json();
                if (!res.ok || !json.ok) {
                    throw new Error(json.error || 'Failed to save to backend');
                }
                siteContent = cms.mergeWithDefaults(json.content, defaultContent);
                loadRevisions();
            } else {
                try {
                    localStorage.setItem('antariksh_cms_browser_published', JSON.stringify(siteContent));
                } catch (_) {}
            }

            // Optional Firebase sync if configured
            if (typeof firebase !== 'undefined' && window.isFirebaseConfigured) {
                try {
                    if (!firebase.apps.length) firebase.initializeApp(window.firebaseConfig);
                    await firebase.firestore().collection('site_config').doc('main').set({
                        payload: siteContent,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                } catch (fbErr) {
                    console.warn('Firestore sync skipped:', fbErr.message);
                }
            }

            setDirty(false);
            syncPreview('all');
            showToast(
                isServerBackend()
                    ? 'Published live! site-content.json & site-content.js updated.'
                    : 'Saved locally! Use Push Live to publish to GitHub.',
                'success'
            );
            return true;
        } catch (err) {
            console.error(err);
            showToast('Save failed: ' + err.message, 'error');
            return false;
        } finally {
            if (publishBtn) {
                publishBtn.disabled = false;
                publishBtn.innerHTML = origHtml;
            }
        }
    }

    if (publishBtn) {
        publishBtn.addEventListener('click', saveAndPublish);
    }

    // ==========================================
    // 3. TOP BAR CONTROLS (VIEWS, DEVICES, LANG)
    // ==========================================
    document.querySelectorAll('.ed-mode-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
            const viewId = btn.getAttribute('data-view');
            document.querySelectorAll('.ed-mode-pill').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.querySelectorAll('.ed-view-pane').forEach(p => p.classList.toggle('active', p.id === viewId));

            if (viewId === 'leads-view') loadLeads();
            if (viewId === 'media-view') loadAssetsLibrary();
            if (viewId === 'revisions-view') loadRevisions();
        });
    });

    document.querySelectorAll('[data-device]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const dev = btn.getAttribute('data-device');
            document.querySelectorAll('[data-device]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            canvasStage.classList.remove('device-tablet', 'device-mobile', 'is-device-framed');
            if (dev === 'tablet') canvasStage.classList.add('device-tablet', 'is-device-framed');
            if (dev === 'mobile') canvasStage.classList.add('device-mobile', 'is-device-framed');
        });
    });

    if (langSelect) {
        langSelect.addEventListener('change', (e) => {
            editingLang = e.target.value;
            renderInspector();
            syncPreview('all');
        });
    }

    if (sidebarToggleBtn) {
        sidebarToggleBtn.addEventListener('click', () => {
            sidebarEl.classList.toggle('collapsed');
            const icon = sidebarToggleBtn.querySelector('i');
            if (icon) {
                icon.className = sidebarEl.classList.contains('collapsed')
                    ? 'fa-solid fa-chevron-right'
                    : 'fa-solid fa-chevron-left';
            }
        });
    }

    if (backToSectionsBtn) {
        backToSectionsBtn.addEventListener('click', () => {
            activeSection = null;
            activeItemIndex = null;
            renderInspector();
            syncPreview('all');
        });
    }

    if (scrollToSectionBtn) {
        scrollToSectionBtn.addEventListener('click', () => {
            if (activeSection) scrollPreviewTo(activeSection, activeItemIndex);
        });
    }

    document.querySelectorAll('.ed-inspector-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
            activeEdTab = tab.getAttribute('data-ed-tab');
            document.querySelectorAll('.ed-inspector-tab').forEach(t => t.classList.toggle('active', t === tab));
            renderInspector();
        });
    });

    // Export / Import JSON
    document.getElementById('export-json-btn')?.addEventListener('click', () => {
        const blob = new Blob([JSON.stringify(siteContent, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `antariksh-darshan-site-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    });

    const importFileInput = document.getElementById('import-json-file');
    document.getElementById('import-json-btn')?.addEventListener('click', () => importFileInput?.click());
    importFileInput?.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result));
                pushHistorySnapshot(true);
                siteContent = cms.mergeWithDefaults(parsed, defaultContent);
                setDirty(true);
                syncPreview('all');
                renderInspector();
                showToast('Imported JSON layout successfully!', 'success');
            } catch (err) {
                showToast('Invalid JSON file: ' + err.message, 'error');
            }
        };
        reader.readAsText(file);
        importFileInput.value = '';
    });

    // ==========================================
    // 4. SECTION NAVIGATION, ORDERING & VISIBILITY
    // ==========================================
    function openSection(sectionId, itemIdx = null, shouldScroll = true) {
        activeSection = sectionId;
        activeItemIndex = itemIdx;
        if (sectionId === 'global' || itemIdx !== null) activeEdTab = 'content';
        renderInspector();
        syncPreview(sectionId);
        if (shouldScroll && sectionId !== 'global') {
            scrollPreviewTo(sectionId, itemIdx);
        }
    }

    function getSectionObj(secId) {
        if (secId === 'header') return siteContent.header;
        if (secId === 'global') return siteContent.global;
        return siteContent.sections[secId];
    }

    function moveSectionOrder(secId, delta) {
        const order = siteContent.global.sectionOrder;
        const idx = order.indexOf(secId);
        const next = idx + delta;
        if (idx === -1 || next < 0 || next >= order.length) return;
        pushHistorySnapshot(true);
        const [moved] = order.splice(idx, 1);
        order.splice(next, 0, moved);
        setDirty(true);
        syncPreview('global');
        renderInspector();
        scrollPreviewTo(secId);
    }

    function toggleSectionVisibility(secId) {
        const obj = getSectionObj(secId);
        if (!obj) return;
        pushHistorySnapshot(true);
        obj.visible = obj.visible === false ? true : false;
        setDirty(true);
        syncPreview('global');
        renderInspector();
    }

    // ==========================================
    // 5. LOCALIZED VALUE READ / WRITE HELPERS
    // ==========================================
    function readFieldValue(path, i18nKey = null) {
        if (editingLang === 'en') {
            const val = cms.getByPath(siteContent, path);
            return val === undefined || val === null ? '' : val;
        }
        if (!siteContent.translations) siteContent.translations = {};
        const customVal = cms.getByPath(siteContent.translations[editingLang], path);
        if (customVal !== undefined && customVal !== null && customVal !== '') {
            return customVal;
        }
        const currentEn = cms.getByPath(siteContent, path);
        const defEn = cms.getByPath(defaultContent, path);
        if (currentEn === defEn && i18nKey && typeof translations !== 'undefined' && translations[editingLang]) {
            const dictVal = cms.getByPath(translations[editingLang], i18nKey);
            if (dictVal !== undefined && dictVal !== null) return dictVal;
        }
        return '';
    }

    function writeFieldValue(path, value, changedSection) {
        pushHistorySnapshot(false);
        if (editingLang === 'en') {
            cms.setByPath(siteContent, path, value);
        } else {
            if (!siteContent.translations) siteContent.translations = {};
            if (!siteContent.translations[editingLang]) siteContent.translations[editingLang] = {};
            cms.setByPath(siteContent.translations[editingLang], path, value);
        }
        setDirty(true);
        syncPreview(changedSection);
    }

    function writeDirectValue(path, value, changedSection) {
        pushHistorySnapshot(false);
        cms.setByPath(siteContent, path, value);
        setDirty(true);
        syncPreview(changedSection);
    }

    // ==========================================
    // 6. DECLARATIVE FIELD & REPEATER BUILDERS
    // ==========================================
    function makeGroup(title, iconClass, collapsed = false) {
        const group = document.createElement('div');
        group.className = `ed-group${collapsed ? ' collapsed' : ''}`;
        group.innerHTML = `
            <div class="ed-group__head">
                <span><i class="${iconClass}" style="color: var(--ed-gold); margin-right: 6px;"></i>${cms.escapeHtml(title)}</span>
                <i class="fa-solid fa-chevron-down chevron"></i>
            </div>
            <div class="ed-group__body"></div>
        `;
        group.querySelector('.ed-group__head').addEventListener('click', () => {
            group.classList.toggle('collapsed');
        });
        return { group, body: group.querySelector('.ed-group__body') };
    }

    function addTextField(parent, { label, hint, path, i18nKey, section, type = 'text', direct = false, placeholder = '', onChange = null }) {
        const wrap = document.createElement('div');
        wrap.className = 'ed-field';
        const val = direct ? (cms.getByPath(siteContent, path) ?? '') : readFieldValue(path, i18nKey);
        const enFallback = editingLang !== 'en' && !direct ? String(cms.getByPath(siteContent, path) || '') : placeholder;

        wrap.innerHTML = `
            <label class="ed-label">
                <span>${cms.escapeHtml(label)}</span>
                ${hint ? `<span class="ed-label-hint">${cms.escapeHtml(hint)}</span>` : ''}
            </label>
            ${type === 'textarea'
                ? `<textarea class="ed-textarea" placeholder="${cms.escapeHtml(enFallback)}"></textarea>`
                : `<input type="${type}" class="ed-input" placeholder="${cms.escapeHtml(enFallback)}">`
            }
        `;
        const input = wrap.querySelector('input, textarea');
        input.value = val;
        input.addEventListener('input', (e) => {
            const nextVal = type === 'number' ? e.target.value : e.target.value;
            if (direct) writeDirectValue(path, nextVal, section);
            else writeFieldValue(path, nextVal, section);
            if (onChange) onChange(nextVal);
        });
        parent.appendChild(wrap);
        return wrap;
    }

    function addSelectField(parent, { label, path, options, section, direct = true, onChange = null }) {
        const wrap = document.createElement('div');
        wrap.className = 'ed-field';
        const val = direct ? (cms.getByPath(siteContent, path) ?? '') : readFieldValue(path);
        wrap.innerHTML = `
            <label class="ed-label"><span>${cms.escapeHtml(label)}</span></label>
            <select class="ed-select">
                ${options.map(opt => `<option value="${cms.escapeHtml(opt.value)}">${cms.escapeHtml(opt.label)}</option>`).join('')}
            </select>
        `;
        const sel = wrap.querySelector('select');
        sel.value = String(val);
        sel.addEventListener('change', (e) => {
            const nextVal = e.target.value;
            if (direct) writeDirectValue(path, nextVal, section);
            else writeFieldValue(path, nextVal, section);
            if (onChange) onChange(nextVal);
        });
        parent.appendChild(wrap);
        return wrap;
    }

    function addToggleField(parent, { label, hint, path, section, defaultVal = true, onChange = null }) {
        const wrap = document.createElement('div');
        wrap.className = 'ed-switch-row';
        const current = cms.getByPath(siteContent, path);
        const checked = current === undefined ? defaultVal : Boolean(current);

        wrap.innerHTML = `
            <div>
                <div class="ed-label">${cms.escapeHtml(label)}</div>
                ${hint ? `<div class="ed-label-hint">${cms.escapeHtml(hint)}</div>` : ''}
            </div>
            <label class="ed-switch">
                <input type="checkbox" ${checked ? 'checked' : ''}>
                <span class="ed-switch__slider"></span>
            </label>
        `;
        wrap.querySelector('input').addEventListener('change', (e) => {
            writeDirectValue(path, e.target.checked, section);
            if (onChange) onChange(e.target.checked);
        });
        parent.appendChild(wrap);
        return wrap;
    }

    function addColorField(parent, { label, path, section, fallback = '#050a18' }) {
        const wrap = document.createElement('div');
        wrap.className = 'ed-field';
        const val = cms.getByPath(siteContent, path) || '';
        const pickerVal = /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;

        wrap.innerHTML = `
            <label class="ed-label"><span>${cms.escapeHtml(label)}</span></label>
            <div class="ed-color-row">
                <input type="color" class="ed-color-swatch" value="${pickerVal}">
                <input type="text" class="ed-input" value="${cms.escapeHtml(val)}" placeholder="Default (${fallback})">
                <button type="button" class="ed-icon-btn" title="Clear override"><i class="fa-solid fa-eraser"></i></button>
            </div>
        `;
        const swatch = wrap.querySelector('input[type="color"]');
        const textIn = wrap.querySelector('input[type="text"]');
        const clearBtn = wrap.querySelector('button');

        swatch.addEventListener('input', (e) => {
            textIn.value = e.target.value;
            writeDirectValue(path, e.target.value, section);
        });
        textIn.addEventListener('input', (e) => {
            if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) swatch.value = e.target.value;
            writeDirectValue(path, e.target.value, section);
        });
        clearBtn.addEventListener('click', () => {
            textIn.value = '';
            swatch.value = fallback;
            writeDirectValue(path, '', section);
        });
        parent.appendChild(wrap);
    }

    function addMediaField(parent, { label, path, section, mediaKind = 'image' }) {
        const wrap = document.createElement('div');
        wrap.className = 'ed-field';
        const val = String(cms.getByPath(siteContent, path) || '');
        const isVid = mediaKind === 'video' || /\.(mp4|webm)(\?.*)?$/i.test(val);

        wrap.innerHTML = `
            <label class="ed-label"><span>${cms.escapeHtml(label)}</span></label>
            <div class="ed-media-box">
                <div class="ed-media-preview">
                    ${isVid
                        ? `<video class="ed-media-thumb" muted src="${cms.escapeHtml(val)}"></video>`
                        : `<img class="ed-media-thumb" src="${cms.escapeHtml(val || 'assets/placeholder.png')}" onerror="this.style.opacity=0.25">`
                    }
                    <input type="text" class="ed-input" value="${cms.escapeHtml(val)}" placeholder="assets/... or https://...">
                </div>
                <div class="ed-media-actions">
                    <button type="button" class="ed-btn ed-btn--ghost ed-btn--sm" data-act="library"><i class="fa-solid fa-folder-open"></i> Media Library</button>
                    <button type="button" class="ed-btn ed-btn--blue ed-btn--sm" data-act="upload"><i class="fa-solid fa-cloud-arrow-up"></i> Upload File</button>
                    <input type="file" accept="${mediaKind === 'video' ? 'video/mp4,video/webm' : 'image/*,video/mp4,video/webm'}" style="display:none;">
                </div>
            </div>
        `;

        const textIn = wrap.querySelector('.ed-media-preview input[type="text"]');
        const thumb = wrap.querySelector('.ed-media-thumb');
        const fileIn = wrap.querySelector('input[type="file"]');

        function updateMediaUrl(newUrl) {
            textIn.value = newUrl;
            thumb.src = newUrl;
            thumb.style.opacity = '1';
            writeDirectValue(path, newUrl, section);
        }

        textIn.addEventListener('input', (e) => {
            thumb.src = e.target.value;
            writeDirectValue(path, e.target.value, section);
        });

        wrap.querySelector('[data-act="library"]').addEventListener('click', () => {
            openMediaModal(mediaKind, updateMediaUrl);
        });

        wrap.querySelector('[data-act="upload"]').addEventListener('click', () => fileIn.click());
        fileIn.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const uploadedUrl = await uploadMediaFile(file);
            if (uploadedUrl) updateMediaUrl(uploadedUrl);
            fileIn.value = '';
        });

        parent.appendChild(wrap);
    }

    function addIconField(parent, { label, path, section }) {
        const wrap = document.createElement('div');
        wrap.className = 'ed-field';
        const val = String(cms.getByPath(siteContent, path) || 'fa-solid fa-star');

        wrap.innerHTML = `
            <label class="ed-label"><span>${cms.escapeHtml(label)}</span></label>
            <div style="display:flex; gap:8px; align-items:center;">
                <div style="width:34px; height:32px; border-radius:5px; background:var(--ed-bg-input); border:1px solid var(--ed-border); display:flex; align-items:center; justify-content:center; color:var(--ed-gold); flex-shrink:0;">
                    <i class="${cms.escapeHtml(val)}"></i>
                </div>
                <input type="text" class="ed-input" value="${cms.escapeHtml(val)}">
                <button type="button" class="ed-btn ed-btn--ghost ed-btn--sm">Pick</button>
            </div>
        `;
        const iconPreview = wrap.querySelector('i');
        const textIn = wrap.querySelector('input');

        textIn.addEventListener('input', (e) => {
            iconPreview.className = e.target.value || 'fa-solid fa-star';
            writeDirectValue(path, e.target.value, section);
        });
        wrap.querySelector('button').addEventListener('click', () => {
            openIconModal((pickedCls) => {
                textIn.value = pickedCls;
                iconPreview.className = pickedCls;
                writeDirectValue(path, pickedCls, section);
            });
        });
        parent.appendChild(wrap);
    }

    function addRepeater(parent, {
        arrayPath,
        section,
        addLabel,
        createNewItem,
        getTitle,
        renderItemFields,
        openIndex = null,
        onItemFocus = null,
        onMutate = null
    }) {
        const container = document.createElement('div');
        container.className = 'ed-repeater';
        const list = cms.getByPath(siteContent, arrayPath) || [];

        list.forEach((item, idx) => {
            const card = document.createElement('div');
            const isOpen = openIndex === idx;
            card.className = `ed-rep-item${isOpen ? ' open active-highlight' : ''}`;
            card.innerHTML = `
                <div class="ed-rep-item__head">
                    <span class="ed-rep-item__title">${idx + 1}. ${cms.escapeHtml(getTitle(item, idx))}</span>
                    <div class="ed-rep-item__tools">
                        <button type="button" class="ed-icon-btn" data-rep="up" title="Move Up" ${idx === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
                        <button type="button" class="ed-icon-btn" data-rep="down" title="Move Down" ${idx === list.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
                        <button type="button" class="ed-icon-btn" data-rep="clone" title="Duplicate"><i class="fa-regular fa-clone"></i></button>
                        <button type="button" class="ed-icon-btn" data-rep="delete" title="Delete" style="color:#fca5a5;"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>
                <div class="ed-rep-item__body"></div>
            `;

            const head = card.querySelector('.ed-rep-item__head');
            const body = card.querySelector('.ed-rep-item__body');

            head.addEventListener('click', (e) => {
                if (e.target.closest('button')) return;
                const willOpen = !card.classList.contains('open');
                container.querySelectorAll(':scope > .ed-rep-item').forEach(el => {
                    el.classList.remove('open', 'active-highlight');
                });
                if (willOpen) {
                    card.classList.add('open', 'active-highlight');
                    if (onItemFocus) onItemFocus(idx);
                }
            });

            card.querySelector('[data-rep="up"]').addEventListener('click', () => {
                pushHistorySnapshot(true);
                const [moved] = list.splice(idx, 1);
                list.splice(idx - 1, 0, moved);
                setDirty(true);
                if (onItemFocus) onItemFocus(idx - 1);
                syncPreview(section);
                if (onMutate) onMutate(); else renderInspector();
            });

            card.querySelector('[data-rep="down"]').addEventListener('click', () => {
                pushHistorySnapshot(true);
                const [moved] = list.splice(idx, 1);
                list.splice(idx + 1, 0, moved);
                setDirty(true);
                if (onItemFocus) onItemFocus(idx + 1);
                syncPreview(section);
                if (onMutate) onMutate(); else renderInspector();
            });

            card.querySelector('[data-rep="clone"]').addEventListener('click', () => {
                pushHistorySnapshot(true);
                list.splice(idx + 1, 0, cms.deepClone(item));
                setDirty(true);
                if (onItemFocus) onItemFocus(idx + 1);
                syncPreview(section);
                if (onMutate) onMutate(); else renderInspector();
            });

            card.querySelector('[data-rep="delete"]').addEventListener('click', () => {
                if (list.length <= 1 && !confirm('Delete the last remaining item in this section?')) return;
                pushHistorySnapshot(true);
                list.splice(idx, 1);
                setDirty(true);
                syncPreview(section);
                if (onMutate) onMutate(); else renderInspector();
            });

            renderItemFields(body, item, idx, `${arrayPath}.${idx}`, () => {
                const titleEl = card.querySelector('.ed-rep-item__title');
                if (titleEl) titleEl.textContent = `${idx + 1}. ${getTitle(item, idx)}`;
            });

            container.appendChild(card);
        });

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'ed-add-btn';
        addBtn.innerHTML = `<i class="fa-solid fa-plus"></i> ${cms.escapeHtml(addLabel || 'Add Item')}`;
        addBtn.addEventListener('click', () => {
            pushHistorySnapshot(true);
            list.push(createNewItem(list.length));
            setDirty(true);
            if (onItemFocus) onItemFocus(list.length - 1);
            syncPreview(section);
            if (onMutate) onMutate(); else renderInspector();
        });

        container.appendChild(addBtn);
        parent.appendChild(container);
    }

    // ==========================================
    // 7. INSPECTOR RENDERING (NAVIGATOR + SECTIONS)
    // ==========================================
    function renderInspector() {
        inspectorBody.innerHTML = '';

        if (authUser && authUser.isDefaultPassword) {
            const pwWarn = document.createElement('div');
            pwWarn.className = 'ed-default-pw-alert';
            pwWarn.innerHTML = `
                <span><i class="fa-solid fa-triangle-exclamation"></i> Default password active.</span>
                <button type="button" class="ed-btn ed-btn--gold ed-btn--sm">Change Now</button>
            `;
            pwWarn.querySelector('button').addEventListener('click', openSecurityModal);
            inspectorBody.appendChild(pwWarn);
        }

        if (!activeSection) {
            inspectorTitle.innerHTML = '<i class="fa-solid fa-cubes"></i><span>Page Sections</span>';
            inspectorTabs.style.display = 'none';
            backToSectionsBtn.style.display = 'none';
            scrollToSectionBtn.style.display = 'none';
            renderSectionNavigator();
            return;
        }

        const meta = activeSection === 'global'
            ? { label: 'Global Theme & CSS', icon: 'fa-solid fa-wand-magic-sparkles' }
            : (cms.SECTION_META[activeSection] || { label: activeSection, icon: 'fa-solid fa-pen' });

        inspectorTitle.innerHTML = `<i class="${meta.icon}"></i><span>${cms.escapeHtml(meta.label)}</span>`;
        inspectorTabs.style.display = activeSection === 'global' ? 'none' : 'grid';
        document.querySelectorAll('.ed-inspector-tab').forEach(t => {
            t.classList.toggle('active', t.getAttribute('data-ed-tab') === activeEdTab);
        });
        backToSectionsBtn.style.display = 'inline-flex';
        scrollToSectionBtn.style.display = activeSection === 'global' ? 'none' : 'inline-flex';

        if (editingLang !== 'en') {
            const langObj = cms.SUPPORTED_LANGUAGES.find(l => l.code === editingLang);
            const banner = document.createElement('div');
            banner.className = 'ed-lang-banner';
            banner.innerHTML = `
                <span><i class="fa-solid fa-language" style="color: var(--ed-gold); margin-right:6px;"></i>Editing translation: <strong>${langObj ? langObj.name : editingLang.toUpperCase()}</strong></span>
                <button type="button" class="ed-btn ed-btn--ghost ed-btn--sm">Switch to EN</button>
            `;
            banner.querySelector('button').addEventListener('click', () => {
                editingLang = 'en';
                if (langSelect) langSelect.value = 'en';
                renderInspector();
                syncPreview('all');
            });
            inspectorBody.appendChild(banner);
        }

        if (activeSection === 'global') {
            renderGlobalThemeEditor(inspectorBody);
        } else if (activeEdTab === 'style') {
            renderSectionStyleTab(inspectorBody, activeSection);
        } else if (activeEdTab === 'advanced') {
            renderSectionAdvancedTab(inspectorBody, activeSection);
        } else {
            renderSectionContentTab(inspectorBody, activeSection);
        }

        // Scroll highlighted repeater item into view if opened from canvas click
        if (activeItemIndex !== null) {
            const highlighted = inspectorBody.querySelector('.ed-rep-item.active-highlight');
            if (highlighted) {
                setTimeout(() => highlighted.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
            }
        }
    }

    function renderSectionNavigator() {
        const pageLbl = document.createElement('div');
        pageLbl.className = 'ed-nav-group-label';
        pageLbl.innerHTML = '<span>Landing Page Sections</span><span style="color:var(--ed-text-muted); font-weight:500;">Click to edit • ↑↓ reorder</span>';
        inspectorBody.appendChild(pageLbl);

        const listEl = document.createElement('div');
        listEl.className = 'ed-section-list';

        const order = siteContent.global.sectionOrder || cms.DEFAULT_SECTION_ORDER;
        order.forEach((secId, idx) => {
            const meta = cms.SECTION_META[secId];
            const secData = siteContent.sections[secId];
            if (!meta || !secData) return;
            const isHidden = secData.visible === false;

            const card = document.createElement('div');
            card.className = `ed-sec-card${isHidden ? ' is-hidden' : ''}`;
            card.innerHTML = `
                <div class="ed-sec-card__main">
                    <div class="ed-sec-card__icon"><i class="${meta.icon}"></i></div>
                    <div style="min-width:0;">
                        <div class="ed-sec-card__name">${cms.escapeHtml(meta.label)}</div>
                        <div class="ed-sec-card__meta">${getSectionSummary(secId, secData)}</div>
                    </div>
                </div>
                <div class="ed-sec-card__actions">
                    <button type="button" class="ed-icon-btn" data-act="up" title="Move Up" ${idx === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
                    <button type="button" class="ed-icon-btn" data-act="down" title="Move Down" ${idx === order.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
                    <button type="button" class="ed-icon-btn" data-act="eye" title="${isHidden ? 'Show Section' : 'Hide Section'}"><i class="fa-solid ${isHidden ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
                </div>
            `;

            card.addEventListener('click', (e) => {
                const btn = e.target.closest('button');
                if (btn) {
                    e.stopPropagation();
                    const act = btn.getAttribute('data-act');
                    if (act === 'up') moveSectionOrder(secId, -1);
                    else if (act === 'down') moveSectionOrder(secId, 1);
                    else if (act === 'eye') toggleSectionVisibility(secId);
                    return;
                }
                openSection(secId, null, true);
            });
            listEl.appendChild(card);
        });
        inspectorBody.appendChild(listEl);

        const chromeLbl = document.createElement('div');
        chromeLbl.className = 'ed-nav-group-label';
        chromeLbl.style.marginTop = '18px';
        chromeLbl.innerHTML = '<span>Navigation, Footer &amp; Global Theme</span>';
        inspectorBody.appendChild(chromeLbl);

        const chromeList = document.createElement('div');
        chromeList.className = 'ed-section-list';
        [
            { id: 'header', name: 'Header & Navigation', icon: 'fa-solid fa-compass', sub: `${(siteContent.header.navLinks || []).length} menu links` },
            { id: 'footer', name: 'Footer & Socials', icon: 'fa-solid fa-shoe-prints', sub: `${(siteContent.sections.footer.links || []).length} directory links` },
            { id: 'global', name: 'Global Colors & Custom CSS', icon: 'fa-solid fa-wand-magic-sparkles', sub: 'Palette presets & site-wide CSS' }
        ].forEach((item) => {
            const card = document.createElement('div');
            card.className = 'ed-sec-card';
            card.innerHTML = `
                <div class="ed-sec-card__main">
                    <div class="ed-sec-card__icon"><i class="${item.icon}"></i></div>
                    <div>
                        <div class="ed-sec-card__name">${item.name}</div>
                        <div class="ed-sec-card__meta">${item.sub}</div>
                    </div>
                </div>
                <i class="fa-solid fa-chevron-right" style="color:var(--ed-text-muted); font-size:11px;"></i>
            `;
            card.addEventListener('click', () => openSection(item.id, null, item.id !== 'global'));
            chromeList.appendChild(card);
        });
        inspectorBody.appendChild(chromeList);
    }

    function getSectionSummary(secId, data) {
        if (data.visible === false) return 'Hidden on live site';
        switch (secId) {
            case 'banner': return 'Top event banner & headline';
            case 'hero': return `${(data.slides || []).length} hero slides`;
            case 'experiences': return `${(data.cards || []).length} activity cards`;
            case 'benefits': return `${(data.points || []).length} rationale points + visual`;
            case 'caseStudy': return `${(data.items || []).length} case studies`;
            case 'proposal': return `${(data.rows || []).length} budget rows + ${(data.requirements || []).length} reqs`;
            case 'gallery': return `${(data.items || []).length} gallery photos`;
            case 'testimonials': return `${(data.items || []).length} testimonials`;
            case 'partnerForm': return `${(data.fields || []).length} form fields`;
            default: return '';
        }
    }

    // ==========================================
    // 8. SECTION CONTENT EDITORS (ALL 7+ SECTIONS)
    // ==========================================
    function renderSectionContentTab(container, secId) {
        if (secId === 'banner') {
            const { group, body } = makeGroup('Event Banner Settings', 'fa-solid fa-panorama');
            addTextField(body, { label: 'Banner Headline', path: 'sections.banner.title', i18nKey: 'event_banner.title', section: 'banner', type: 'textarea' });
            addMediaField(body, { label: 'Banner Image', path: 'sections.banner.image', section: 'banner' });
            addTextField(body, { label: 'Image Alt Text', path: 'sections.banner.imageAlt', i18nKey: 'event_banner.alt', section: 'banner' });
            container.appendChild(group);
        }

        else if (secId === 'hero') {
            const { group: g1, body: b1 } = makeGroup('Hero Controls & CTA Buttons', 'fa-solid fa-sliders');
            addTextField(b1, { label: 'Slide Counter Prefix', path: 'sections.hero.experiencePrefix', i18nKey: 'hero.experience_label', section: 'hero' });
            addTextField(b1, { label: 'Primary CTA Label', path: 'sections.hero.primaryCtaText', i18nKey: 'hero.discover_experience', section: 'hero' });
            addTextField(b1, { label: 'Secondary CTA Label', path: 'sections.hero.secondaryCtaText', i18nKey: 'hero.request_proposal', section: 'hero' });
            addTextField(b1, { label: 'Secondary CTA Link', path: 'sections.hero.secondaryCtaHref', section: 'hero', direct: true });
            addToggleField(b1, { label: 'Autoplay Slider', path: 'sections.hero.autoplay', section: 'hero' });
            addTextField(b1, { label: 'Slide Duration (ms)', path: 'sections.hero.slideDurationMs', section: 'hero', direct: true, type: 'number' });
            container.appendChild(g1);

            const { group: g2, body: b2 } = makeGroup('Hero Slides (Home)', 'fa-solid fa-images');
            addRepeater(b2, {
                arrayPath: 'sections.hero.slides',
                section: 'hero',
                addLabel: 'Add Hero Slide',
                openIndex: activeItemIndex ?? 0,
                onItemFocus: (idx) => { activeItemIndex = idx; syncPreview('hero'); },
                createNewItem: (idx) => ({
                    id: `slide-${Date.now()}`,
                    bgImage: 'assets/indian-kids-planetarium.jpg',
                    cardTitle: `Experience ${idx + 1}`,
                    title: `New Experience:<br><span class="text-gold">Subtitle Highlight</span>`,
                    subtitle: 'Subheading Text',
                    description: 'Describe this astrotourism highlight...'
                }),
                getTitle: (item) => item.cardTitle || 'Slide',
                renderItemFields: (body, item, idx, basePath, updateTitle) => {
                    addTextField(body, { label: 'Card Short Title', path: `${basePath}.cardTitle`, i18nKey: `hero.card_title_${idx}`, section: 'hero', onChange: updateTitle });
                    addTextField(body, { label: 'Main Title', hint: 'Supports <br> & <span class="text-gold">', path: `${basePath}.title`, i18nKey: `hero.title_${idx}`, section: 'hero', type: 'textarea' });
                    addTextField(body, { label: 'Subtitle', path: `${basePath}.subtitle`, i18nKey: `hero.subtitle_${idx}`, section: 'hero' });
                    addTextField(body, { label: 'Description', path: `${basePath}.description`, i18nKey: `hero.description_${idx}`, section: 'hero', type: 'textarea' });
                    addMediaField(body, { label: 'Background & Card Image', path: `${basePath}.bgImage`, section: 'hero' });
                }
            });
            container.appendChild(g2);
        }

        else if (secId === 'experiences') {
            const { group: g1, body: b1 } = makeGroup('Section Header', 'fa-solid fa-heading');
            addTextField(b1, { label: 'Subtitle', path: 'sections.experiences.subtitle', i18nKey: 'experiences.subtitle', section: 'experiences' });
            addTextField(b1, { label: 'Section Title', path: 'sections.experiences.title', i18nKey: 'experiences.title', section: 'experiences' });
            container.appendChild(g1);

            const { group: g2, body: b2 } = makeGroup('Experience Activity Cards', 'fa-solid fa-rocket');
            addRepeater(b2, {
                arrayPath: 'sections.experiences.cards',
                section: 'experiences',
                addLabel: 'Add Experience Card',
                openIndex: activeItemIndex,
                onItemFocus: (idx) => { activeItemIndex = idx; },
                createNewItem: (idx) => ({
                    id: `exp-${Date.now()}`,
                    numLabel: `${String(idx + 1).padStart(2, '0')} / NEW EXPERIENCE`,
                    icon: 'fa-solid fa-star',
                    title: 'New Astrotourism Activity',
                    description: 'Detailed overview of the activity...',
                    mediaType: 'image',
                    mediaUrl: 'assets/indian-kids-planetarium.jpg',
                    mediaAlt: 'Activity visual',
                    posterUrl: '',
                    specsTitle: 'Department Integration Specs',
                    specs: [
                        { label: 'Capacity:', value: '500+ Visitors' },
                        { label: 'Setup:', value: 'Turnkey Mobile Unit' }
                    ]
                }),
                getTitle: (item) => item.title || 'Experience Card',
                renderItemFields: (body, item, idx, basePath, updateTitle) => {
                    addTextField(body, { label: 'Number / Tag', path: `${basePath}.numLabel`, i18nKey: `experiences.card_num_${idx}`, section: 'experiences' });
                    addIconField(body, { label: 'Card Icon', path: `${basePath}.icon`, section: 'experiences' });
                    addTextField(body, { label: 'Card Title', path: `${basePath}.title`, i18nKey: `experiences.card_title_${idx}`, section: 'experiences', onChange: updateTitle });
                    addTextField(body, { label: 'Description', path: `${basePath}.description`, i18nKey: `experiences.card_desc_${idx}`, section: 'experiences', type: 'textarea' });
                    addSelectField(body, {
                        label: 'Media Type',
                        path: `${basePath}.mediaType`,
                        section: 'experiences',
                        options: [
                            { value: 'image', label: 'Image' },
                            { value: 'video', label: 'Video (MP4)' }
                        ],
                        onChange: () => renderInspector()
                    });
                    addMediaField(body, {
                        label: item.mediaType === 'video' ? 'Video File (MP4)' : 'Card Image',
                        path: `${basePath}.mediaUrl`,
                        section: 'experiences',
                        mediaKind: item.mediaType === 'video' ? 'video' : 'image'
                    });
                    if (item.mediaType === 'video') {
                        addMediaField(body, { label: 'Video Poster Image', path: `${basePath}.posterUrl`, section: 'experiences', mediaKind: 'image' });
                    }
                    addTextField(body, { label: 'Specs Section Heading', path: `${basePath}.specsTitle`, i18nKey: `experiences.b2b_title_${idx}`, section: 'experiences' });

                    const spLabel = document.createElement('div');
                    spLabel.className = 'ed-label';
                    spLabel.textContent = 'Specification Bullets';
                    body.appendChild(spLabel);

                    addRepeater(body, {
                        arrayPath: `${basePath}.specs`,
                        section: 'experiences',
                        addLabel: 'Add Spec Bullet',
                        createNewItem: () => ({ label: 'Metric:', value: 'Value' }),
                        getTitle: (sp) => `${sp.label || ''} ${sp.value || ''}`,
                        renderItemFields: (spBody, sp, spIdx, spPath, updateSpTitle) => {
                            addTextField(spBody, { label: 'Label', path: `${spPath}.label`, section: 'experiences', onChange: updateSpTitle });
                            addTextField(spBody, { label: 'Value', path: `${spPath}.value`, section: 'experiences', onChange: updateSpTitle });
                        }
                    });
                }
            });
            container.appendChild(g2);
        }

        else if (secId === 'benefits') {
            const { group: g1, body: b1 } = makeGroup('Benefits Header', 'fa-solid fa-heading');
            addTextField(b1, { label: 'Subtitle', path: 'sections.benefits.subtitle', i18nKey: 'pitch.subtitle', section: 'benefits' });
            addTextField(b1, { label: 'Main Headline', path: 'sections.benefits.title', i18nKey: 'pitch.title', section: 'benefits', type: 'textarea' });
            container.appendChild(g1);

            const { group: g2, body: b2 } = makeGroup('Strategic Rationale Points', 'fa-solid fa-list-ol');
            addRepeater(b2, {
                arrayPath: 'sections.benefits.points',
                section: 'benefits',
                addLabel: 'Add Benefit Point',
                openIndex: activeItemIndex,
                onItemFocus: (idx) => { activeItemIndex = idx; },
                createNewItem: (idx) => ({
                    num: String(idx + 1).padStart(2, '0'),
                    title: 'New Strategic Benefit',
                    description: 'Explain how sponsoring astrotourism benefits the region...'
                }),
                getTitle: (pt) => `${pt.num || ''} — ${pt.title || 'Point'}`,
                renderItemFields: (body, pt, idx, basePath, updateTitle) => {
                    addTextField(body, { label: 'Point Number', path: `${basePath}.num`, i18nKey: `pitch.point_num_${idx + 1}`, section: 'benefits', onChange: updateTitle });
                    addTextField(body, { label: 'Point Title', path: `${basePath}.title`, i18nKey: `pitch.point_title_${idx + 1}`, section: 'benefits', onChange: updateTitle });
                    addTextField(body, { label: 'Description', path: `${basePath}.description`, i18nKey: `pitch.point_desc_${idx + 1}`, section: 'benefits', type: 'textarea' });
                }
            });
            container.appendChild(g2);

            const { group: g3, body: b3 } = makeGroup('Featured Right-Side Photo', 'fa-solid fa-image');
            addMediaField(b3, { label: 'Feature Image', path: 'sections.benefits.image', section: 'benefits' });
            addTextField(b3, { label: 'Image Focal Position', hint: 'CSS object-position e.g. 50% 15%', path: 'sections.benefits.imagePosition', section: 'benefits', direct: true });
            addTextField(b3, { label: 'Image Caption', path: 'sections.benefits.imageCaption', i18nKey: 'pitch.image_caption', section: 'benefits' });
            addTextField(b3, { label: 'Image Alt Text', path: 'sections.benefits.imageAlt', i18nKey: 'pitch.image_alt', section: 'benefits' });
            container.appendChild(g3);
        }

        else if (secId === 'caseStudy') {
            const { group: g1, body: b1 } = makeGroup('Case Studies Header', 'fa-solid fa-heading');
            addTextField(b1, { label: 'Subtitle', path: 'sections.caseStudy.subtitle', i18nKey: 'case.subtitle', section: 'caseStudy' });
            addTextField(b1, { label: 'Section Title', path: 'sections.caseStudy.title', i18nKey: 'case.title', section: 'caseStudy' });
            container.appendChild(g1);

            const { group: g2, body: b2 } = makeGroup('Campaign Case Study Tabs', 'fa-solid fa-earth-asia');
            addRepeater(b2, {
                arrayPath: 'sections.caseStudy.items',
                section: 'caseStudy',
                addLabel: 'Add Case Study',
                openIndex: activeItemIndex ?? 0,
                onItemFocus: (idx) => { activeItemIndex = idx; syncPreview('caseStudy'); },
                createNewItem: (idx) => ({
                    id: `case-${Date.now()}`,
                    tabTitle: `Campaign ${idx + 1}`,
                    badge: 'Special Campaign',
                    title: 'Antariksh Darshan: New City',
                    desc: 'Overview summary of the public-private astrotourism campaign.',
                    stats: [
                        { number: '1,000+', label: 'Visitors Engaged' },
                        { number: '3 Days', label: 'Site Activation' }
                    ],
                    paragraph1: 'Opening story paragraph...',
                    paragraph2: 'Second paragraph highlighting collaboration...',
                    videoUrl: '',
                    videoPoster: '',
                    videoCaption: 'Official Event Walkthrough',
                    paragraph3: 'Closing impact paragraph...',
                    images: [
                        { url: 'assets/hamirpur-dm-group.jpg', alt: 'Event photo 1', caption: 'Caption for photo 1' }
                    ]
                }),
                getTitle: (cs) => cs.tabTitle || cs.title || 'Case Study',
                renderItemFields: (body, cs, idx, basePath, updateTitle) => {
                    addTextField(body, { label: 'Tab Switcher Label', path: `${basePath}.tabTitle`, i18nKey: `case.tab_${idx}`, section: 'caseStudy', onChange: updateTitle });
                    addTextField(body, { label: 'Campaign Badge', path: `${basePath}.badge`, i18nKey: `case.badge_${idx}`, section: 'caseStudy' });
                    addTextField(body, { label: 'Case Study Title', path: `${basePath}.title`, i18nKey: `case.title_${idx}`, section: 'caseStudy', onChange: updateTitle });
                    addTextField(body, { label: 'Sidebar Summary', path: `${basePath}.desc`, i18nKey: `case.desc_${idx}`, section: 'caseStudy', type: 'textarea' });

                    const stLbl = document.createElement('div');
                    stLbl.className = 'ed-label';
                    stLbl.textContent = 'Key Impact Stats';
                    body.appendChild(stLbl);

                    addRepeater(body, {
                        arrayPath: `${basePath}.stats`,
                        section: 'caseStudy',
                        addLabel: 'Add Stat',
                        createNewItem: () => ({ number: '500+', label: 'Participants' }),
                        getTitle: (s) => `${s.number} — ${s.label}`,
                        renderItemFields: (sBody, s, sIdx, sPath, upd) => {
                            addTextField(sBody, { label: 'Stat Value', path: `${sPath}.number`, i18nKey: `case.stat_num_${idx}_${sIdx + 1}`, section: 'caseStudy', onChange: upd });
                            addTextField(sBody, { label: 'Stat Label', path: `${sPath}.label`, i18nKey: `case.stat_label_${idx}_${sIdx + 1}`, section: 'caseStudy', onChange: upd });
                        }
                    });

                    addTextField(body, { label: 'Paragraph 1', path: `${basePath}.paragraph1`, i18nKey: `case.paragraph_${idx}_1`, section: 'caseStudy', type: 'textarea' });
                    addTextField(body, { label: 'Paragraph 2', path: `${basePath}.paragraph2`, i18nKey: `case.paragraph_${idx}_2`, section: 'caseStudy', type: 'textarea' });
                    addMediaField(body, { label: 'Campaign Video (MP4)', path: `${basePath}.videoUrl`, section: 'caseStudy', mediaKind: 'video' });
                    addMediaField(body, { label: 'Video Poster Image', path: `${basePath}.videoPoster`, section: 'caseStudy', mediaKind: 'image' });
                    addTextField(body, { label: 'Video Caption', path: `${basePath}.videoCaption`, i18nKey: `case.video_caption_${idx}`, section: 'caseStudy' });
                    addTextField(body, { label: 'Paragraph 3', path: `${basePath}.paragraph3`, i18nKey: `case.paragraph_${idx}_3`, section: 'caseStudy', type: 'textarea' });

                    const imgLbl = document.createElement('div');
                    imgLbl.className = 'ed-label';
                    imgLbl.textContent = 'Bottom Case Images';
                    body.appendChild(imgLbl);

                    addRepeater(body, {
                        arrayPath: `${basePath}.images`,
                        section: 'caseStudy',
                        addLabel: 'Add Case Photo',
                        createNewItem: () => ({ url: 'assets/hamirpur-dm-group.jpg', alt: 'Event photo', caption: 'Photo caption' }),
                        getTitle: (im, imIdx) => im.caption || `Photo ${imIdx + 1}`,
                        renderItemFields: (imBody, im, imIdx, imPath, upd) => {
                            addMediaField(imBody, { label: 'Photo', path: `${imPath}.url`, section: 'caseStudy' });
                            addTextField(imBody, { label: 'Caption', path: `${imPath}.caption`, i18nKey: `case.image_caption_${idx}_${imIdx + 1}`, section: 'caseStudy', onChange: upd });
                            addTextField(imBody, { label: 'Alt Text', path: `${imPath}.alt`, section: 'caseStudy', direct: true });
                        }
                    });
                }
            });
            container.appendChild(g2);
        }

        else if (secId === 'proposal') {
            const { group: g1, body: b1 } = makeGroup('Proposal Header & Table Settings', 'fa-solid fa-file-invoice-dollar');
            addTextField(b1, { label: 'Subtitle', path: 'sections.proposal.subtitle', i18nKey: 'proposal.subtitle', section: 'proposal' });
            addTextField(b1, { label: 'Main Title', path: 'sections.proposal.title', i18nKey: 'proposal.title', section: 'proposal' });
            addTextField(b1, { label: 'Budget Table Heading', path: 'sections.proposal.tableTitle', i18nKey: 'proposal.table_header_budget', section: 'proposal' });
            addToggleField(b1, {
                label: 'Auto-Calculate Totals & GST',
                hint: 'Sum rows & apply GST automatically in INR',
                path: 'sections.proposal.autoCalculate',
                section: 'proposal',
                onChange: () => renderInspector()
            });
            addTextField(b1, { label: 'GST Percentage (%)', path: 'sections.proposal.gstPercent', section: 'proposal', direct: true, type: 'number' });
            container.appendChild(g1);

            const { group: g2, body: b2 } = makeGroup('Commercial Budget Line Items', 'fa-solid fa-table');
            addRepeater(b2, {
                arrayPath: 'sections.proposal.rows',
                section: 'proposal',
                addLabel: 'Add Cost Head Row',
                openIndex: activeItemIndex,
                onItemFocus: (idx) => { activeItemIndex = idx; },
                createNewItem: () => ({
                    head: 'New Program Component',
                    desc: 'Description of deliverables & capacity',
                    cost: '50,000'
                }),
                getTitle: (row) => `${row.head || 'Item'} — ₹${row.cost || '0'}`,
                renderItemFields: (body, row, idx, basePath, updateTitle) => {
                    addTextField(body, { label: 'Cost Head', path: `${basePath}.head`, i18nKey: `proposal.row_head_${idx + 1}`, section: 'proposal', onChange: updateTitle });
                    addTextField(body, { label: 'Description of Services', path: `${basePath}.desc`, i18nKey: `proposal.row_desc_${idx + 1}`, section: 'proposal', type: 'textarea' });
                    addTextField(body, { label: 'Cost (INR)', path: `${basePath}.cost`, i18nKey: `proposal.row_cost_${idx + 1}`, section: 'proposal', onChange: updateTitle });
                }
            });
            container.appendChild(g2);

            const { group: g3, body: b3 } = makeGroup('Totals Summary Labels', 'fa-solid fa-calculator', true);
            addTextField(b3, { label: 'Subtotal Description', path: 'sections.proposal.subtotal.desc', i18nKey: 'proposal.row_desc_subtotal', section: 'proposal' });
            addTextField(b3, { label: 'GST Description', path: 'sections.proposal.gst.desc', i18nKey: 'proposal.row_desc_gst', section: 'proposal' });
            addTextField(b3, { label: 'Grand Total Description', path: 'sections.proposal.grandTotal.desc', i18nKey: 'proposal.row_desc_grandtotal', section: 'proposal' });
            if (siteContent.sections.proposal.autoCalculate === false) {
                addTextField(b3, { label: 'Manual Subtotal Value', path: 'sections.proposal.subtotal.cost', section: 'proposal' });
                addTextField(b3, { label: 'Manual GST Label', path: 'sections.proposal.gst.head', section: 'proposal' });
                addTextField(b3, { label: 'Manual GST Value', path: 'sections.proposal.gst.cost', section: 'proposal' });
                addTextField(b3, { label: 'Manual Grand Total Value', path: 'sections.proposal.grandTotal.cost', section: 'proposal' });
            }
            container.appendChild(g3);

            const { group: g4, body: b4 } = makeGroup('Payment Terms', 'fa-solid fa-money-check-dollar', true);
            addTextField(b4, { label: 'Payment Terms Heading', path: 'sections.proposal.paymentTermsTitle', i18nKey: 'proposal.payment_terms_title', section: 'proposal' });
            addRepeater(b4, {
                arrayPath: 'sections.proposal.paymentTerms',
                section: 'proposal',
                addLabel: 'Add Payment Term',
                createNewItem: () => ({ label: 'Milestone', text: 'Terms description...' }),
                getTitle: (pt) => pt.label || 'Term',
                renderItemFields: (body, pt, idx, basePath, upd) => {
                    addTextField(body, { label: 'Milestone Label', path: `${basePath}.label`, section: 'proposal', onChange: upd });
                    addTextField(body, { label: 'Description', path: `${basePath}.text`, section: 'proposal', type: 'textarea' });
                }
            });
            container.appendChild(g4);

            const { group: g5, body: b5 } = makeGroup('Support Requested from Administration', 'fa-solid fa-clipboard-list', true);
            addTextField(b5, { label: 'Box Title', path: 'sections.proposal.requirementsTitle', i18nKey: 'proposal.requirements_title', section: 'proposal' });
            addRepeater(b5, {
                arrayPath: 'sections.proposal.requirements',
                section: 'proposal',
                addLabel: 'Add Requirement',
                createNewItem: () => ({ icon: 'fa-solid fa-circle-check', title: 'New Requirement', description: 'Details of administrative support needed...' }),
                getTitle: (rq) => rq.title || 'Requirement',
                renderItemFields: (body, rq, idx, basePath, upd) => {
                    addIconField(body, { label: 'Icon', path: `${basePath}.icon`, section: 'proposal' });
                    addTextField(body, { label: 'Title', path: `${basePath}.title`, i18nKey: `proposal.req_head_${idx + 1}`, section: 'proposal', onChange: upd });
                    addTextField(body, { label: 'Description', path: `${basePath}.description`, i18nKey: `proposal.req_desc_${idx + 1}`, section: 'proposal', type: 'textarea' });
                }
            });
            container.appendChild(g5);
        }

        else if (secId === 'gallery') {
            const { group: g1, body: b1 } = makeGroup('Gallery Header', 'fa-solid fa-heading');
            addTextField(b1, { label: 'Subtitle', path: 'sections.gallery.subtitle', i18nKey: 'gallery.subtitle', section: 'gallery' });
            addTextField(b1, { label: 'Section Title', path: 'sections.gallery.title', i18nKey: 'gallery.title', section: 'gallery' });
            container.appendChild(g1);

            const { group: g2, body: b2 } = makeGroup('Gallery Photos', 'fa-solid fa-images');
            addRepeater(b2, {
                arrayPath: 'sections.gallery.items',
                section: 'gallery',
                addLabel: 'Add Gallery Photo',
                openIndex: activeItemIndex,
                onItemFocus: (idx) => { activeItemIndex = idx; },
                createNewItem: () => ({
                    imageUrl: 'assets/moon-at-taj.jpg',
                    alt: 'Astrotourism event photo',
                    title: 'New Stargazing Event',
                    location: 'Heritage Site, India',
                    span: 'auto'
                }),
                getTitle: (item) => item.title || 'Gallery Photo',
                renderItemFields: (body, item, idx, basePath, upd) => {
                    addMediaField(body, { label: 'Photo', path: `${basePath}.imageUrl`, section: 'gallery' });
                    addTextField(body, { label: 'Caption Title', path: `${basePath}.title`, i18nKey: `gallery.item_title_${idx}`, section: 'gallery', onChange: upd });
                    addTextField(body, { label: 'Location Tag', path: `${basePath}.location`, i18nKey: `gallery.item_loc_${idx}`, section: 'gallery' });
                    addTextField(body, { label: 'Alt Text', path: `${basePath}.alt`, section: 'gallery', direct: true });
                    addSelectField(body, {
                        label: 'Grid Tile Span',
                        path: `${basePath}.span`,
                        section: 'gallery',
                        options: [
                            { value: 'auto', label: 'Auto (Default Masonry)' },
                            { value: '1x1', label: 'Standard (1x1)' },
                            { value: '2x1', label: 'Wide (2x1)' },
                            { value: '1x2', label: 'Tall (1x2)' },
                            { value: '2x2', label: 'Featured Large (2x2)' }
                        ]
                    });
                }
            });
            container.appendChild(g2);
        }

        else if (secId === 'testimonials') {
            const { group, body } = makeGroup('Testimonials Carousel', 'fa-solid fa-quote-left');
            addTextField(body, { label: 'Rotation Interval (ms)', path: 'sections.testimonials.autoplayMs', section: 'testimonials', direct: true, type: 'number' });
            addRepeater(body, {
                arrayPath: 'sections.testimonials.items',
                section: 'testimonials',
                addLabel: 'Add Testimonial',
                openIndex: activeItemIndex ?? 0,
                onItemFocus: (idx) => { activeItemIndex = idx; syncPreview('testimonials'); },
                createNewItem: () => ({
                    text: 'Share a quote from a District Magistrate, Principal, or Tourism Official...',
                    author: 'Official Name',
                    role: 'Designation, Organization'
                }),
                getTitle: (t) => t.author || 'Testimonial',
                renderItemFields: (b, t, idx, basePath, upd) => {
                    addTextField(b, { label: 'Quote', path: `${basePath}.text`, i18nKey: `testimonials.slide_text_${idx}`, section: 'testimonials', type: 'textarea' });
                    addTextField(b, { label: 'Author Name', path: `${basePath}.author`, i18nKey: `testimonials.slide_author_${idx}`, section: 'testimonials', onChange: upd });
                    addTextField(b, { label: 'Role / Organization', path: `${basePath}.role`, i18nKey: `testimonials.slide_role_${idx}`, section: 'testimonials' });
                }
            });
            container.appendChild(group);
        }

        else if (secId === 'partnerForm') {
            const { group: g1, body: b1 } = makeGroup('Left Column Contact Info', 'fa-solid fa-address-card');
            addTextField(b1, { label: 'Subtitle', path: 'sections.partnerForm.subtitle', i18nKey: 'contact.subtitle', section: 'partnerForm' });
            addTextField(b1, { label: 'Title', path: 'sections.partnerForm.title', i18nKey: 'contact.title', section: 'partnerForm' });
            addTextField(b1, { label: 'Intro Description', path: 'sections.partnerForm.text', i18nKey: 'contact.text', section: 'partnerForm', type: 'textarea' });
            addRepeater(b1, {
                arrayPath: 'sections.partnerForm.contactDetails',
                section: 'partnerForm',
                addLabel: 'Add Contact Row',
                createNewItem: () => ({ icon: 'fa-solid fa-circle-info', label: 'Contact Label', value: 'Contact Value', href: '' }),
                getTitle: (d) => d.label || 'Detail',
                renderItemFields: (b, d, idx, basePath, upd) => {
                    addIconField(b, { label: 'Icon', path: `${basePath}.icon`, section: 'partnerForm' });
                    addTextField(b, { label: 'Label', path: `${basePath}.label`, section: 'partnerForm', onChange: upd });
                    addTextField(b, { label: 'Value', path: `${basePath}.value`, section: 'partnerForm', type: 'textarea' });
                    addTextField(b, { label: 'Link URL (Optional)', hint: 'e.g. mailto:... or tel:...', path: `${basePath}.href`, section: 'partnerForm', direct: true });
                }
            });
            container.appendChild(g1);

            const { group: g2, body: b2 } = makeGroup('Partner With Us — Form Fields Builder', 'fa-solid fa-wpforms');
            addRepeater(b2, {
                arrayPath: 'sections.partnerForm.fields',
                section: 'partnerForm',
                addLabel: 'Add Form Field',
                openIndex: activeItemIndex,
                onItemFocus: (idx) => { activeItemIndex = idx; },
                createNewItem: (idx) => ({
                    id: `custom-field-${Date.now()}`,
                    name: `custom_${idx + 1}`,
                    label: 'New Field *',
                    placeholder: 'Enter value...',
                    type: 'text',
                    width: 'half',
                    required: false,
                    options: ''
                }),
                getTitle: (f) => `${f.label || f.name} (${f.type})`,
                renderItemFields: (b, f, idx, basePath, upd) => {
                    addTextField(b, { label: 'Field Label', path: `${basePath}.label`, section: 'partnerForm', onChange: upd });
                    addTextField(b, { label: 'Placeholder', path: `${basePath}.placeholder`, section: 'partnerForm' });
                    addSelectField(b, {
                        label: 'Field Type',
                        path: `${basePath}.type`,
                        section: 'partnerForm',
                        options: [
                            { value: 'text', label: 'Text Input' },
                            { value: 'email', label: 'Email Input' },
                            { value: 'tel', label: 'Phone Number' },
                            { value: 'number', label: 'Number' },
                            { value: 'date', label: 'Date Picker' },
                            { value: 'textarea', label: 'Long Textarea' },
                            { value: 'select', label: 'Dropdown Select' }
                        ],
                        onChange: () => renderInspector()
                    });
                    if (f.type === 'select') {
                        addTextField(b, { label: 'Dropdown Options', hint: 'Comma or newline separated', path: `${basePath}.options`, section: 'partnerForm', direct: true, type: 'textarea' });
                    }
                    addSelectField(b, {
                        label: 'Column Width',
                        path: `${basePath}.width`,
                        section: 'partnerForm',
                        options: [
                            { value: 'half', label: 'Half Width (50%)' },
                            { value: 'full', label: 'Full Width (100%)' }
                        ]
                    });
                    addTextField(b, { label: 'Submission Key Name', path: `${basePath}.name`, section: 'partnerForm', direct: true });
                    addToggleField(b, { label: 'Required Field', path: `${basePath}.required`, section: 'partnerForm' });
                }
            });
            container.appendChild(g2);

            const { group: g3, body: b3 } = makeGroup('Submission Delivery & Success Message', 'fa-solid fa-paper-plane', true);
            addSelectField(b3, {
                label: 'Form Submission Mode',
                path: 'sections.partnerForm.formSettings.submitMode',
                section: 'partnerForm',
                options: [
                    { value: 'dual', label: 'Dual: Save in Leads Inbox + Send FormSubmit Email' },
                    { value: 'local', label: 'Local Backend Leads Inbox Only' },
                    { value: 'formsubmit', label: 'Classic FormSubmit POST Redirect' }
                ]
            });
            addTextField(b3, { label: 'FormSubmit Action URL', path: 'sections.partnerForm.formSettings.actionUrl', section: 'partnerForm', direct: true });
            addTextField(b3, { label: 'Email Subject', path: 'sections.partnerForm.formSettings.subject', section: 'partnerForm', direct: true });
            addTextField(b3, { label: 'Submit Button Text', path: 'sections.partnerForm.formSettings.submitButtonText', i18nKey: 'contact.form_submit_btn', section: 'partnerForm' });
            addTextField(b3, { label: 'Success Headline', path: 'sections.partnerForm.formSettings.successTitle', i18nKey: 'contact.success_title', section: 'partnerForm' });
            addTextField(b3, { label: 'Success Message', path: 'sections.partnerForm.formSettings.successText', i18nKey: 'contact.success_text', section: 'partnerForm', type: 'textarea' });
            addTextField(b3, { label: 'Success Button Text', path: 'sections.partnerForm.formSettings.successBtnText', i18nKey: 'contact.success_return_btn', section: 'partnerForm' });
            addTextField(b3, { label: 'Success Button URL', path: 'sections.partnerForm.formSettings.successBtnUrl', section: 'partnerForm', direct: true });
            container.appendChild(g3);
        }

        else if (secId === 'header') {
            const { group: g1, body: b1 } = makeGroup('Brand Logos & Language Switcher', 'fa-solid fa-compass');
            addMediaField(b1, { label: 'Space India Logo', path: 'header.spaceLogo', section: 'header' });
            addTextField(b1, { label: 'Logo Click URL', path: 'header.spaceLogoLink', section: 'header', direct: true });
            addMediaField(b1, { label: 'Astro Tourism Badge Logo', path: 'header.astroLogo', section: 'header' });
            addToggleField(b1, { label: 'Show Language Selector', path: 'header.showLanguageSwitcher', section: 'header' });
            container.appendChild(g1);

            const { group: g2, body: b2 } = makeGroup('Navigation Links', 'fa-solid fa-bars');
            addRepeater(b2, {
                arrayPath: 'header.navLinks',
                section: 'header',
                addLabel: 'Add Menu Link',
                createNewItem: () => ({ label: 'New Link', href: '#hero', isCta: false }),
                getTitle: (lk) => `${lk.label} (${lk.href})`,
                renderItemFields: (b, lk, idx, basePath, upd) => {
                    addTextField(b, { label: 'Link Text', path: `${basePath}.label`, i18nKey: lk.i18nKey, section: 'header', onChange: upd });
                    addTextField(b, { label: 'Target Anchor / URL', path: `${basePath}.href`, section: 'header', direct: true, onChange: upd });
                    addToggleField(b, { label: 'Style as Gold CTA Button', path: `${basePath}.isCta`, section: 'header' });
                }
            });
            container.appendChild(g2);
        }

        else if (secId === 'footer') {
            const { group: g1, body: b1 } = makeGroup('Footer Brand & Legal', 'fa-solid fa-shoe-prints');
            addTextField(b1, { label: 'About Description', path: 'sections.footer.brandDesc', i18nKey: 'footer.brand_desc', section: 'footer', type: 'textarea' });
            addTextField(b1, { label: 'Directory Heading', path: 'sections.footer.linksTitle', i18nKey: 'footer.links_title', section: 'footer' });
            addTextField(b1, { label: 'Contact Heading', path: 'sections.footer.contactTitle', i18nKey: 'footer.contact_title', section: 'footer' });
            addTextField(b1, { label: 'Email', path: 'sections.footer.email', section: 'footer', direct: true });
            addTextField(b1, { label: 'Phone', path: 'sections.footer.phone', section: 'footer', direct: true });
            addTextField(b1, { label: 'Address', path: 'sections.footer.address', i18nKey: 'footer.contact_address_value', section: 'footer', type: 'textarea' });
            addTextField(b1, { label: 'Copyright Line', path: 'sections.footer.copyright', i18nKey: 'footer.copyright', section: 'footer' });
            addTextField(b1, { label: 'Bottom Right Subtitle', path: 'sections.footer.subtitle', i18nKey: 'footer.subtitle', section: 'footer' });
            container.appendChild(g1);

            const { group: g2, body: b2 } = makeGroup('Footer Directory Links', 'fa-solid fa-link', true);
            addRepeater(b2, {
                arrayPath: 'sections.footer.links',
                section: 'footer',
                addLabel: 'Add Directory Link',
                createNewItem: () => ({ label: 'Section Link', href: '#hero' }),
                getTitle: (lk) => lk.label || 'Link',
                renderItemFields: (b, lk, idx, basePath, upd) => {
                    addTextField(b, { label: 'Label', path: `${basePath}.label`, i18nKey: `footer.link_${idx}`, section: 'footer', onChange: upd });
                    addTextField(b, { label: 'Anchor / URL', path: `${basePath}.href`, section: 'footer', direct: true });
                }
            });
            container.appendChild(g2);

            const { group: g3, body: b3 } = makeGroup('Social Profiles', 'fa-solid fa-share-nodes', true);
            addRepeater(b3, {
                arrayPath: 'sections.footer.socials',
                section: 'footer',
                addLabel: 'Add Social Icon',
                createNewItem: () => ({ icon: 'fa-brands fa-linkedin-in', url: 'https://space-india.com' }),
                getTitle: (s) => s.url || s.icon,
                renderItemFields: (b, s, idx, basePath, upd) => {
                    addIconField(b, { label: 'Social Icon', path: `${basePath}.icon`, section: 'footer' });
                    addTextField(b, { label: 'Profile URL', path: `${basePath}.url`, section: 'footer', direct: true, onChange: upd });
                }
            });
            container.appendChild(g3);
        }
    }

    function renderSectionStyleTab(container, secId) {
        const base = secId === 'header' ? 'header.style' : `sections.${secId}.style`;
        const { group, body } = makeGroup('Colors & Spacing Overrides', 'fa-solid fa-palette');

        addColorField(body, { label: 'Background Color', path: `${base}.bgColor`, section: 'global', fallback: '#050a18' });
        addColorField(body, { label: 'Text Color', path: `${base}.textColor`, section: 'global', fallback: '#ffffff' });
        addColorField(body, { label: 'Accent / Highlight Color', path: `${base}.accentColor`, section: 'global', fallback: '#F79F35' });

        if (secId === 'experiences') {
            addColorField(body, { label: 'Card Background Color', path: `${base}.cardBg`, section: 'global', fallback: '#0d1633' });
            addSelectField(body, {
                label: 'Desktop Grid Columns',
                path: 'sections.experiences.columns',
                section: 'experiences',
                options: [
                    { value: '2', label: '2 Columns (Default)' },
                    { value: '3', label: '3 Columns' },
                    { value: '1', label: '1 Column Stack' }
                ]
            });
        }

        if (secId === 'gallery') {
            addSelectField(body, {
                label: 'Gallery Grid Layout',
                path: 'sections.gallery.columns',
                section: 'gallery',
                options: [
                    { value: 'asymmetric', label: 'Asymmetric Masonry (Default)' },
                    { value: '3', label: 'Uniform 3 Columns' },
                    { value: '4', label: 'Uniform 4 Columns' },
                    { value: '2', label: 'Uniform 2 Columns' }
                ]
            });
        }

        const row = document.createElement('div');
        row.className = 'ed-field-row';
        body.appendChild(row);
        addTextField(row, { label: 'Padding Top', hint: 'e.g. 6rem', path: `${base}.paddingTop`, section: 'global', direct: true });
        addTextField(row, { label: 'Padding Bottom', hint: 'e.g. 6rem', path: `${base}.paddingBottom`, section: 'global', direct: true });

        container.appendChild(group);
    }

    function renderSectionAdvancedTab(container, secId) {
        const prefix = secId === 'header' ? 'header' : `sections.${secId}`;
        const { group, body } = makeGroup('Visibility, CSS & Reset', 'fa-solid fa-sliders');

        addToggleField(body, { label: 'Show Section on Live Site', path: `${prefix}.visible`, section: 'global' });
        addTextField(body, { label: 'Custom CSS Class(es)', path: `${prefix}.style.customClass`, section: 'global', direct: true });
        addTextField(body, { label: 'Custom Scoped CSS', hint: 'Valid CSS rules', path: `${prefix}.style.customCss`, section: 'global', direct: true, type: 'textarea' });

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'ed-btn ed-btn--danger';
        resetBtn.style.marginTop = '8px';
        resetBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i> Reset This Section to Default';
        resetBtn.addEventListener('click', () => {
            if (!confirm('Reset this section back to its original factory defaults?')) return;
            pushHistorySnapshot(true);
            if (secId === 'header') {
                siteContent.header = cms.deepClone(defaultContent.header);
            } else {
                siteContent.sections[secId] = cms.deepClone(defaultContent.sections[secId]);
            }
            activeItemIndex = null;
            setDirty(true);
            syncPreview(secId);
            renderInspector();
            showToast('Section reset to defaults.', 'info');
        });
        body.appendChild(resetBtn);
        container.appendChild(group);
    }

    function renderGlobalThemeEditor(container) {
        const { group: g0, body: b0 } = makeGroup('Theme Color Presets', 'fa-solid fa-swatchbook');
        const presetRow = document.createElement('div');
        presetRow.style.display = 'flex';
        presetRow.style.gap = '8px';
        presetRow.innerHTML = `
            <button type="button" class="ed-btn ed-btn--gold ed-btn--sm" data-preset="heritage">Heritage Gold (Default)</button>
            <button type="button" class="ed-btn ed-btn--blue ed-btn--sm" data-preset="space">SPACE Electric Blue</button>
        `;
        presetRow.querySelector('[data-preset="heritage"]').addEventListener('click', () => {
            pushHistorySnapshot(true);
            siteContent.global.colors = cms.deepClone(defaultContent.global.colors);
            setDirty(true);
            syncPreview('global');
            renderInspector();
        });
        presetRow.querySelector('[data-preset="space"]').addEventListener('click', () => {
            pushHistorySnapshot(true);
            siteContent.global.colors = {
                ...siteContent.global.colors,
                primaryGold: '#FFB800',
                primaryGoldLight: '#00C2FF',
                spaceBlack: '#030C1E',
                spaceDark: '#071A38',
                spaceNavy: '#0A254C'
            };
            setDirty(true);
            syncPreview('global');
            renderInspector();
        });
        b0.appendChild(presetRow);
        container.appendChild(g0);

        const { group: g1, body: b1 } = makeGroup('Site Title & Brand Palette', 'fa-solid fa-palette');
        addTextField(b1, { label: 'Browser Page Title (<title>)', path: 'global.pageTitle', i18nKey: 'title', section: 'all' });
        addColorField(b1, { label: 'Primary Accent (Gold)', path: 'global.colors.primaryGold', section: 'global', fallback: '#F79F35' });
        addColorField(b1, { label: 'Accent Hover', path: 'global.colors.primaryGoldLight', section: 'global', fallback: '#ffbe76' });
        addColorField(b1, { label: 'Deep Space Black', path: 'global.colors.spaceBlack', section: 'global', fallback: '#050a18' });
        addColorField(b1, { label: 'Space Dark Section', path: 'global.colors.spaceDark', section: 'global', fallback: '#0a1128' });
        addColorField(b1, { label: 'Space Navy', path: 'global.colors.spaceNavy', section: 'global', fallback: '#1b264f' });
        addColorField(b1, { label: 'Light Canvas (Cream)', path: 'global.colors.heritageCream', section: 'global', fallback: '#fbf9f5' });
        addColorField(b1, { label: 'Light Canvas Alt', path: 'global.colors.heritageCreamDark', section: 'global', fallback: '#f5f0e6' });
        container.appendChild(g1);

        const { group: g2, body: b2 } = makeGroup('Global Custom CSS', 'fa-solid fa-code');
        addTextField(b2, { label: 'Additional CSS Rules', path: 'global.customCss', section: 'global', direct: true, type: 'textarea' });
        container.appendChild(g2);
    }

    // ==========================================
    // 9. MEDIA UPLOAD & ASSET PICKER MODAL
    // ==========================================
    async function uploadMediaFile(file) {
        if (!isServerBackend()) {
            const pat = getSavedGithubToken();
            if (!pat) {
                showToast('Enter your GitHub PAT in "Push Live" first to upload media directly to the live repo.', 'error');
                document.getElementById('open-github-modal-btn')?.click();
                return null;
            }
            if (file.size > 25 * 1024 * 1024) {
                showToast('Browser GitHub uploads support files up to 25 MB. Use local Node or Git for larger videos.', 'error');
                return null;
            }
            try {
                showToast(`Uploading ${file.name} to GitHub...`, 'info');
                const b64 = await fileToBase64(file);
                const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                const relPath = `assets/uploads/${Date.now()}-${cleanName}`;
                await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${relPath}`, pat, 'PUT', {
                    message: `Upload media asset ${cleanName}`,
                    content: b64,
                    branch: GITHUB_BRANCH
                });
                showToast(`Uploaded ${cleanName} to GitHub!`, 'success');
                assetsCache.unshift({ name: cleanName, path: relPath, folder: 'uploads', type: file.type.startsWith('video') ? 'video' : 'image', size: file.size, isUpload: true });
                renderMediaViewGrid();
                renderModalMediaGrid();
                return relPath;
            } catch (err) {
                showToast('Upload error: ' + err.message, 'error');
                return null;
            }
        }
        try {
            showToast(`Uploading ${file.name}...`, 'info');
            const res = await apiFetch('upload', {
                method: 'POST',
                headers: {
                    'Content-Type': file.type || 'application/octet-stream',
                    'X-File-Name': file.name
                },
                body: file
            });
            const data = await res.json();
            if (!res.ok || !data.ok) throw new Error(data.error || 'Upload failed');
            showToast(`Uploaded ${data.name}`, 'success');
            await loadAssetsLibrary();
            return data.url;
        } catch (err) {
            showToast('Upload error: ' + err.message, 'error');
            return null;
        }
    }

    async function loadAssetsLibrary() {
        if (isServerBackend()) {
            try {
                const res = await apiFetch('assets', { cache: 'no-store' });
                if (!res.ok) return;
                const data = await res.json();
                assetsCache = Array.isArray(data.assets) ? data.assets : [];
                renderMediaViewGrid();
                renderModalMediaGrid();
            } catch (_) {}
            return;
        }

        // Fallback for static GitHub Pages / Browser Mode: scan public GitHub tree or known content URLs
        try {
            const res = await fetch('https://api.github.com/repos/th3ankit/antarikshdarshan/git/trees/main?recursive=1', { cache: 'no-store' });
            if (res.ok) {
                const treeData = await res.json();
                const mediaExt = /\.(jpg|jpeg|png|webp|avif|gif|svg|mp4|webm)$/i;
                assetsCache = (treeData.tree || [])
                    .filter(n => n.type === 'blob' && n.path.startsWith('assets/') && mediaExt.test(n.path) && (n.size || 0) > 0)
                    .map(n => ({
                        name: n.path.split('/').pop(),
                        path: n.path,
                        folder: n.path.includes('assets/uploads/') ? 'uploads' : 'root',
                        type: /\.(mp4|webm)$/i.test(n.path) ? 'video' : 'image',
                        size: n.size || 0,
                        isUpload: n.path.startsWith('assets/uploads/')
                    }));
                renderMediaViewGrid();
                renderModalMediaGrid();
                return;
            }
        } catch (_) {}

        // Final offline fallback: extract URLs from current siteContent
        const urls = new Set();
        JSON.stringify(siteContent).replace(/"(assets\/[^"]+)"/g, (_, u) => urls.add(u));
        assetsCache = Array.from(urls).map(u => ({
            name: u.split('/').pop(),
            path: u,
            folder: 'root',
            type: /\.(mp4|webm)$/i.test(u) ? 'video' : 'image',
            size: 0,
            isUpload: false
        }));
        renderMediaViewGrid();
        renderModalMediaGrid();
    }

    function formatBytes(bytes) {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    function buildAssetCard(asset, onSelect, allowDelete = false) {
        const card = document.createElement('div');
        card.className = 'ed-asset-card';
        card.innerHTML = `
            <div class="ed-asset-card__thumb">
                ${asset.type === 'video'
                    ? `<video muted preload="metadata" src="${cms.escapeHtml(asset.path)}"></video>`
                    : `<img loading="lazy" src="${cms.escapeHtml(asset.path)}" alt="${cms.escapeHtml(asset.name)}">`
                }
                <span class="ed-asset-card__badge">${asset.type === 'video' ? 'MP4' : asset.folder === 'uploads' ? 'UPLOAD' : 'IMG'}</span>
            </div>
            <div class="ed-asset-card__meta">
                <div class="ed-asset-card__name" title="${cms.escapeHtml(asset.path)}">${cms.escapeHtml(asset.name)}</div>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span class="ed-asset-card__size">${formatBytes(asset.size)}</span>
                    ${allowDelete && asset.isUpload ? `<button type="button" class="ed-icon-btn" style="width:22px;height:22px;color:#fca5a5;" title="Delete Upload"><i class="fa-solid fa-trash"></i></button>` : ''}
                </div>
            </div>
        `;
        card.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            onSelect(asset);
        });
        const delBtn = card.querySelector('button');
        if (delBtn) {
            delBtn.addEventListener('click', async () => {
                if (!confirm(`Delete ${asset.name}?`)) return;
                if (isServerBackend()) {
                    const res = await apiFetch('upload', { method: 'DELETE' }, `path=${encodeURIComponent(asset.path)}`);
                    if (res.ok) {
                        showToast('Deleted uploaded file.', 'info');
                        loadAssetsLibrary();
                    }
                    return;
                }
                const pat = getSavedGithubToken();
                if (!pat) {
                    showToast('Enter your GitHub PAT in "Push Live" first to delete files.', 'error');
                    document.getElementById('open-github-modal-btn')?.click();
                    return;
                }
                try {
                    const meta = await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${asset.path}?ref=${GITHUB_BRANCH}`, pat);
                    await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${asset.path}`, pat, 'DELETE', {
                        message: `Delete uploaded media ${asset.name}`,
                        sha: meta.sha,
                        branch: GITHUB_BRANCH
                    });
                    showToast('Deleted uploaded file from GitHub.', 'info');
                    assetsCache = assetsCache.filter(a => a.path !== asset.path);
                    renderMediaViewGrid();
                    renderModalMediaGrid();
                } catch (err) {
                    showToast('Delete failed: ' + err.message, 'error');
                }
            });
        }
        return card;
    }

    function renderMediaViewGrid() {
        const grid = document.getElementById('media-view-grid');
        if (!grid) return;
        const q = (document.getElementById('media-view-search')?.value || '').toLowerCase().trim();
        const filtered = assetsCache.filter(a => !q || a.path.toLowerCase().includes(q));
        grid.innerHTML = '';
        filtered.forEach(asset => {
            grid.appendChild(buildAssetCard(asset, (a) => {
                navigator.clipboard?.writeText(a.path);
                showToast(`Copied path: ${a.path}`, 'success');
            }, true));
        });
    }

    function openMediaModal(mediaKind, cb) {
        mediaCallback = cb;
        const filterEl = document.getElementById('modal-media-filter');
        if (filterEl) filterEl.value = mediaKind === 'video' ? 'video' : 'all';
        renderModalMediaGrid();
        document.getElementById('media-modal').classList.add('open');
    }

    function renderModalMediaGrid() {
        const grid = document.getElementById('modal-media-grid');
        if (!grid) return;
        const q = (document.getElementById('modal-media-search')?.value || '').toLowerCase().trim();
        const f = document.getElementById('modal-media-filter')?.value || 'all';
        const filtered = assetsCache.filter(a => {
            if (f === 'image' && a.type !== 'image') return false;
            if (f === 'video' && a.type !== 'video') return false;
            if (f === 'uploads' && !a.isUpload) return false;
            return !q || a.path.toLowerCase().includes(q);
        });
        grid.innerHTML = '';
        if (!filtered.length) {
            grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:32px; color:var(--ed-text-muted);">No matching media files found.</div>';
            return;
        }
        filtered.forEach(asset => {
            grid.appendChild(buildAssetCard(asset, (a) => {
                if (mediaCallback) mediaCallback(a.path);
                document.getElementById('media-modal').classList.remove('open');
            }, false));
        });
    }

    document.getElementById('modal-media-search')?.addEventListener('input', renderModalMediaGrid);
    document.getElementById('modal-media-filter')?.addEventListener('change', renderModalMediaGrid);
    document.getElementById('media-view-search')?.addEventListener('input', renderMediaViewGrid);

    const modalUploadInput = document.getElementById('modal-upload-input');
    document.getElementById('modal-upload-btn')?.addEventListener('click', () => modalUploadInput?.click());
    modalUploadInput?.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const url = await uploadMediaFile(file);
        if (url && mediaCallback) {
            mediaCallback(url);
            document.getElementById('media-modal').classList.remove('open');
        }
        modalUploadInput.value = '';
    });

    const mediaViewFileIn = document.getElementById('media-view-file-input');
    const mediaViewDropzone = document.getElementById('media-view-dropzone');
    document.getElementById('media-view-upload-btn')?.addEventListener('click', () => mediaViewFileIn?.click());
    mediaViewDropzone?.addEventListener('click', () => mediaViewFileIn?.click());
    mediaViewDropzone?.addEventListener('dragover', (e) => { e.preventDefault(); mediaViewDropzone.classList.add('dragover'); });
    mediaViewDropzone?.addEventListener('dragleave', () => mediaViewDropzone.classList.remove('dragover'));
    mediaViewDropzone?.addEventListener('drop', async (e) => {
        e.preventDefault();
        mediaViewDropzone.classList.remove('dragover');
        for (const f of Array.from(e.dataTransfer.files || [])) {
            await uploadMediaFile(f);
        }
    });
    mediaViewFileIn?.addEventListener('change', async (e) => {
        for (const f of Array.from(e.target.files || [])) {
            await uploadMediaFile(f);
        }
        mediaViewFileIn.value = '';
    });

    // Icon Modal
    function openIconModal(cb) {
        iconCallback = cb;
        renderIconGrid('');
        document.getElementById('icon-modal').classList.add('open');
    }

    function renderIconGrid(query) {
        const grid = document.getElementById('icon-picker-grid');
        if (!grid) return;
        const q = query.toLowerCase().trim();
        const list = ICON_CATALOG.filter(ic => !q || ic.label.toLowerCase().includes(q) || ic.cls.toLowerCase().includes(q));
        grid.innerHTML = '';
        list.forEach(ic => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ed-icon-choice';
            btn.innerHTML = `<i class="${ic.cls}"></i><span>${cms.escapeHtml(ic.label)}</span>`;
            btn.addEventListener('click', () => {
                if (iconCallback) iconCallback(ic.cls);
                document.getElementById('icon-modal').classList.remove('open');
            });
            grid.appendChild(btn);
        });
    }

    document.getElementById('icon-search-input')?.addEventListener('input', (e) => renderIconGrid(e.target.value));

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById(btn.getAttribute('data-close-modal'))?.classList.remove('open');
        });
    });

    // ==========================================
    // 10. LEADS INBOX & REVISIONS
    // ==========================================
    let cachedLeads = [];

    async function loadLeads() {
        const tbody = document.getElementById('leads-table-body');
        if (!tbody) return;
        if (!isServerBackend()) {
            if (backendMode === 'firebase' && typeof firebase !== 'undefined' && window.isFirebaseConfigured) {
                try {
                    if (!firebase.apps.length) firebase.initializeApp(window.firebaseConfig);
                    const snap = await firebase.firestore().collection('submissions').orderBy('submittedAt', 'desc').limit(100).get();
                    cachedLeads = snap.docs.map(doc => ({
                        id: doc.id,
                        status: doc.data().status || 'new',
                        createdAt: doc.data().submittedAt || new Date().toISOString(),
                        data: doc.data()
                    }));
                } catch (_) {
                    cachedLeads = [];
                }
                if (cachedLeads.length) {
                    if (leadsCountBadge) leadsCountBadge.textContent = String(cachedLeads.length);
                    tbody.innerHTML = cachedLeads.map((item) => {
                        const d = item.data || {};
                        return `
                            <tr>
                                <td style="white-space:nowrap; color:var(--ed-text-muted);">${new Date(item.createdAt).toLocaleString()}</td>
                                <td><div style="font-weight:700; color:#fff;">${cms.escapeHtml(d.name || 'Unnamed')}</div><div style="color:var(--ed-gold); font-size:11.5px;">${cms.escapeHtml(d.organisation || '')}</div></td>
                                <td><div>${cms.escapeHtml(d.email || '-')}</div><div>${cms.escapeHtml(d.phone || '-')}</div><div>${cms.escapeHtml(d.location || '-')}</div></td>
                                <td>${cms.escapeHtml(item.status)}</td>
                                <td><span style="color:var(--ed-text-muted); font-size:11px;">Firestore</span></td>
                            </tr>
                        `;
                    }).join('');
                    return;
                }
            }
            if (leadsCountBadge) leadsCountBadge.textContent = 'Email';
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:32px; color:var(--ed-text-muted);">On GitHub Pages static hosting, partnership form inquiries are emailed directly via FormSubmit to <strong>dirpp@space-foundation.org</strong>. Connect PHP/WordPress, local Node, or Firebase to store an on-site inbox here.</td></tr>';
            return;
        }
        try {
            const res = await apiFetch('submissions', { cache: 'no-store' });
            const data = await res.json();
            cachedLeads = Array.isArray(data.submissions) ? data.submissions : [];
            if (leadsCountBadge) leadsCountBadge.textContent = String(cachedLeads.length);

            if (!cachedLeads.length) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:32px; color:var(--ed-text-muted);">No partnership inquiries received yet.</td></tr>';
                return;
            }

            tbody.innerHTML = cachedLeads.map((item) => {
                const d = item.data || {};
                const extraKeys = Object.keys(d).filter(k => !['name', 'organisation', 'email', 'phone', 'location', 'language', 'submittedAt'].includes(k));
                return `
                    <tr>
                        <td style="white-space:nowrap; color:var(--ed-text-muted);">${new Date(item.createdAt).toLocaleString()}</td>
                        <td>
                            <div style="font-weight:700; color:#fff;">${cms.escapeHtml(d.name || 'Unnamed')}</div>
                            <div style="color:var(--ed-gold); font-size:11.5px;">${cms.escapeHtml(d.organisation || '')}</div>
                        </td>
                        <td>
                            <div><i class="fa-solid fa-envelope" style="color:var(--ed-cyan); width:16px;"></i> ${cms.escapeHtml(d.email || '-')}</div>
                            <div><i class="fa-solid fa-phone" style="color:var(--ed-cyan); width:16px;"></i> ${cms.escapeHtml(d.phone || '-')}</div>
                            <div><i class="fa-solid fa-location-dot" style="color:var(--ed-cyan); width:16px;"></i> ${cms.escapeHtml(d.location || '-')}</div>
                            ${extraKeys.map(k => `<div style="margin-top:3px; color:var(--ed-text-muted);"><strong>${cms.escapeHtml(k)}:</strong> ${cms.escapeHtml(d[k])}</div>`).join('')}
                        </td>
                        <td>
                            <select class="ed-select lead-status-sel" data-id="${cms.escapeHtml(item.id)}" style="width:120px;">
                                <option value="new" ${item.status === 'new' ? 'selected' : ''}>New</option>
                                <option value="contacted" ${item.status === 'contacted' ? 'selected' : ''}>Contacted</option>
                                <option value="archived" ${item.status === 'archived' ? 'selected' : ''}>Archived</option>
                            </select>
                        </td>
                        <td>
                            <button type="button" class="ed-btn ed-btn--danger ed-btn--sm lead-del-btn" data-id="${cms.escapeHtml(item.id)}"><i class="fa-solid fa-trash"></i></button>
                        </td>
                    </tr>
                `;
            }).join('');

            tbody.querySelectorAll('.lead-status-sel').forEach(sel => {
                sel.addEventListener('change', async () => {
                    await apiFetch('submissions', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: sel.getAttribute('data-id'), status: sel.value })
                    });
                    showToast('Lead status updated.', 'success');
                });
            });

            tbody.querySelectorAll('.lead-del-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!confirm('Delete this inquiry?')) return;
                    await apiFetch('submissions', { method: 'DELETE' }, `id=${encodeURIComponent(btn.getAttribute('data-id'))}`);
                    loadLeads();
                });
            });
        } catch (err) {
            console.error(err);
        }
    }

    document.getElementById('refresh-leads-btn')?.addEventListener('click', loadLeads);
    document.getElementById('export-leads-csv-btn')?.addEventListener('click', () => {
        if (!cachedLeads.length) {
            showToast('No inquiries to export.', 'info');
            return;
        }
        const cols = ['createdAt', 'status', 'name', 'organisation', 'email', 'phone', 'location'];
        const csvLines = [cols.join(',')];
        cachedLeads.forEach(item => {
            const d = item.data || {};
            const row = [item.createdAt, item.status, d.name || '', d.organisation || '', d.email || '', d.phone || '', d.location || '']
                .map(v => `"${String(v).replace(/"/g, '""')}"`);
            csvLines.push(row.join(','));
        });
        const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `antariksh-darshan-leads-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    });

    async function loadRevisions() {
        const tbody = document.getElementById('revisions-table-body');
        if (!tbody) return;
        if (!isServerBackend()) {
            try {
                const commits = await githubApiRequest(
                    `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/commits?path=site-content.json&per_page=15`,
                    getSavedGithubToken()
                );
                if (!Array.isArray(commits) || !commits.length) {
                    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:32px; color:var(--ed-text-muted);">No published GitHub snapshots found yet.</td></tr>';
                    return;
                }
                tbody.innerHTML = commits.map(c => {
                    const sha = c.sha || '';
                    const msg = (c.commit && c.commit.message) ? c.commit.message.split('\n')[0] : 'Published update';
                    const dt = (c.commit && c.commit.author && c.commit.author.date) ? new Date(c.commit.author.date).toLocaleString() : '-';
                    return `
                        <tr>
                            <td style="font-family:monospace; color:var(--ed-cyan);" title="${cms.escapeHtml(sha)}">${cms.escapeHtml(sha.slice(0, 7))} — <span style="font-family:inherit; color:var(--ed-text);">${cms.escapeHtml(msg)}</span></td>
                            <td>${cms.escapeHtml(dt)}</td>
                            <td>GitHub Commit</td>
                            <td>
                                <button type="button" class="ed-btn ed-btn--ghost ed-btn--sm gh-rev-restore-btn" data-sha="${cms.escapeHtml(sha)}">
                                    <i class="fa-solid fa-clock-rotate-left"></i> Load Snapshot
                                </button>
                            </td>
                        </tr>
                    `;
                }).join('');

                tbody.querySelectorAll('.gh-rev-restore-btn').forEach(btn => {
                    btn.addEventListener('click', async () => {
                        const sha = btn.getAttribute('data-sha');
                        if (!confirm(`Load site-content.json from commit ${sha.slice(0, 7)} into the studio?`)) return;
                        try {
                            const fileMeta = await githubApiRequest(
                                `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/site-content.json?ref=${encodeURIComponent(sha)}`,
                                getSavedGithubToken()
                            );
                            let rawJsonText = '';
                            if (fileMeta && fileMeta.content) {
                                rawJsonText = base64ToUtf8(fileMeta.content);
                            } else if (fileMeta && fileMeta.sha) {
                                const blob = await githubApiRequest(`/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/blobs/${fileMeta.sha}`, getSavedGithubToken());
                                rawJsonText = base64ToUtf8(blob.content);
                            }
                            const parsed = JSON.parse(rawJsonText);
                            pushHistorySnapshot(true);
                            siteContent = cms.mergeWithDefaults(parsed, defaultContent);
                            setDirty(true);
                            syncPreview('all');
                            renderInspector();
                            showToast(`Loaded commit ${sha.slice(0, 7)}. Click Save & Publish or Push Live to apply.`, 'success');
                        } catch (err) {
                            showToast('Failed to load snapshot: ' + err.message, 'error');
                        }
                    });
                });
            } catch (err) {
                tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:32px; color:var(--ed-text-muted);">Could not load GitHub history (${cms.escapeHtml(err.message)}).</td></tr>`;
            }
            return;
        }
        try {
            const res = await apiFetch('revisions', { cache: 'no-store' });
            const data = await res.json();
            const revs = Array.isArray(data.revisions) ? data.revisions : [];
            if (!revs.length) {
                tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:32px; color:var(--ed-text-muted);">No previous snapshots yet. Snapshots are created automatically when you publish edits.</td></tr>';
                return;
            }
            tbody.innerHTML = revs.map(r => `
                <tr>
                    <td style="font-family:monospace; color:var(--ed-cyan);">${cms.escapeHtml(r.id)}</td>
                    <td>${new Date(r.updatedAt).toLocaleString()}</td>
                    <td>${formatBytes(r.size)}</td>
                    <td>
                        <button type="button" class="ed-btn ed-btn--ghost ed-btn--sm rev-restore-btn" data-id="${cms.escapeHtml(r.id)}">
                            <i class="fa-solid fa-clock-rotate-left"></i> Restore
                        </button>
                    </td>
                </tr>
            `).join('');

            tbody.querySelectorAll('.rev-restore-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const id = btn.getAttribute('data-id');
                    if (!confirm('Restore this snapshot as the live site content?')) return;
                    const resRestore = await apiFetch('revisions/restore', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id })
                    });
                    const restored = await resRestore.json();
                    if (restored.ok && restored.content) {
                        siteContent = cms.mergeWithDefaults(restored.content, defaultContent);
                        setDirty(false);
                        syncPreview('all');
                        renderInspector();
                        loadRevisions();
                        showToast('Snapshot restored live!', 'success');
                    }
                });
            });
        } catch (_) {}
    }

    document.getElementById('factory-reset-btn')?.addEventListener('click', async () => {
        if (!confirm('Reset the ENTIRE site back to original factory defaults? A snapshot backup will be saved first.')) return;
        pushHistorySnapshot(true);
        siteContent = cms.getDefaultSiteContent();
        await saveAndPublish();
        renderInspector();
        showToast('Site reset to factory defaults.', 'info');
    });

    // ==========================================
    // 11. PUSH LIVE TO GITHUB MODAL
    // ==========================================
    const ghModal = document.getElementById('github-modal');
    const ghTokenInput = document.getElementById('gh-token-input');
    const ghResultBox = document.getElementById('gh-push-result');

    document.getElementById('open-github-modal-btn')?.addEventListener('click', () => {
        try {
            const savedToken = localStorage.getItem('antariksh_gh_token');
            if (savedToken && ghTokenInput) ghTokenInput.value = savedToken;
        } catch (_) {}
        if (ghResultBox) ghResultBox.style.display = 'none';
        ghModal?.classList.add('open');
    });

    document.getElementById('gh-push-confirm-btn')?.addEventListener('click', async () => {
        const btn = document.getElementById('gh-push-confirm-btn');
        const token = (ghTokenInput?.value || '').trim();
        const message = (document.getElementById('gh-commit-msg')?.value || '').trim();
        const scope = document.getElementById('gh-scope-select')?.value || 'full';
        const remember = document.getElementById('gh-remember-token')?.checked;

        try {
            if (remember && token) localStorage.setItem('antariksh_gh_token', token);
            else if (!remember) localStorage.removeItem('antariksh_gh_token');
        } catch (_) {}

        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Pushing to GitHub...';
        ghResultBox.style.display = 'none';

        try {
            const savedOk = await saveAndPublish();
            if (!savedOk) throw new Error('Could not save local content first.');

            if (isServerBackend()) {
                const res = await apiFetch('github-push', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token, message, scope })
                });
                const data = await res.json();
                if (!res.ok || !data.ok) throw new Error(data.error || 'GitHub push failed');

                ghResultBox.style.display = 'block';
                ghResultBox.style.background = 'rgba(34, 197, 94, 0.14)';
                ghResultBox.style.border = '1px solid rgba(34, 197, 94, 0.45)';
                ghResultBox.innerHTML = data.upToDate
                    ? `<strong>Already Up to Date!</strong><br>No differences detected against <code>main</code>.`
                    : `<strong>Pushed Live to GitHub!</strong><br>Updated ${(data.filesUpdated || []).length} file(s).<br><a href="${cms.escapeHtml(data.commitUrl)}" target="_blank" style="color:var(--ed-gold); text-decoration:underline;">View Commit</a> • <a href="${cms.escapeHtml(data.liveUrl)}" target="_blank" style="color:var(--ed-cyan); text-decoration:underline;">Open GitHub Pages</a>`;
                showToast('Pushed live to GitHub!', 'success');
            } else {
                // Direct browser-side atomic Git Data API commit for site-content.json & site-content.js
                if (!token) throw new Error('Enter a GitHub Personal Access Token (repo scope) to push from browser.');
                const data = await pushBrowserContentToGitHub(token, message);
                updateStatusPill(window.location.hostname.endsWith('github.io') ? 'GitHub Pages Live' : 'Live Browser Mode', false);

                ghResultBox.style.display = 'block';
                ghResultBox.style.background = 'rgba(34, 197, 94, 0.14)';
                ghResultBox.style.border = '1px solid rgba(34, 197, 94, 0.45)';
                ghResultBox.innerHTML = data.upToDate
                    ? `<strong>Already Up to Date!</strong><br>No differences detected against <code>main</code>.`
                    : `<strong>Pushed Live to GitHub!</strong><br>Committed ${(data.filesUpdated || []).join(' &amp; ')} to <code>main</code>. GitHub Pages updates within ~30–60s.<br><a href="${cms.escapeHtml(data.commitUrl)}" target="_blank" style="color:var(--ed-gold); text-decoration:underline;">View Commit</a> • <a href="${cms.escapeHtml(data.liveUrl)}" target="_blank" style="color:var(--ed-cyan); text-decoration:underline;">Open GitHub Pages</a>`;
                showToast('Pushed live to GitHub!', 'success');
            }
        } catch (err) {
            ghResultBox.style.display = 'block';
            ghResultBox.style.background = 'rgba(239, 68, 68, 0.14)';
            ghResultBox.style.border = '1px solid rgba(239, 68, 68, 0.45)';
            ghResultBox.textContent = 'Push failed: ' + err.message;
            showToast('GitHub push failed: ' + err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-rocket"></i> Save & Push Live Now';
        }
    });

    // Boot Studio
    initBackend();
});
