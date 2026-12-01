// admin.js — painel para editar posts.json e projects.json.
// Talks to the Netlify Function at /api/admin (see netlify/functions/admin.mjs).
// The password is checked on the server; this file holds no secrets.
(() => {
    'use strict';

    const API = '/api/admin';
    const TOKEN_KEY = 'admin-token';
    const LANGS = ['pt', 'en', 'es'];
    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    const state = {
        token: null,
        posts: { data: [], sha: null },
        projects: { data: { overrides: {}, custom: [] }, sha: null },
        repos: [],
        projectsDirty: false,
    };

    // ------------------------------------------------------------------ utils
    const storage = {
        get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
        set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } },
        del(k) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
    };

    function setStatus(msg, kind = 'ok') {
        const el = $('#status');
        el.textContent = msg || '';
        el.className = `status ${kind}`;
    }

    async function api(action, payload = {}) {
        const r = await fetch(API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}) },
            body: JSON.stringify({ action, ...payload }),
        });
        let j = {};
        try { j = await r.json(); } catch { /* non-JSON (e.g. function missing) */ }
        if (r.status === 401 && action !== 'login') { logout('Sessão expirada. Entre novamente.'); }
        if (!r.ok) {
            const msg = j.error || (r.status === 404
                ? 'A função do servidor não foi encontrada (o site foi publicado no Netlify com a pasta netlify/functions?).'
                : `Erro ${r.status}`);
            throw new Error(msg);
        }
        return j;
    }

    const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const bytesToB64 = (bytes) => {
        let s = '';
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(s);
    };

    const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'imagem';

    // ------------------------------------------------------------------ setup (hash generator)
    $('#setup-btn').addEventListener('click', async () => {
        const pass = $('#setup-pass').value;
        if (pass.length < 10) { alert('Use uma senha com pelo menos 10 caracteres.'); return; }
        const iterations = 210000;
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
        const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
        // ":" separators (a "$" may be interpreted as a variable when pasted in some tools)
        $('#setup-hash').value = `pbkdf2:${iterations}:${bytesToB64(salt)}:${bytesToB64(bits)}`;
        $('#setup-secret').value = b64url(crypto.getRandomValues(new Uint8Array(32)));
        $('#setup-out').hidden = false;
        $('#setup-pass').value = '';
    });
    $$('#setup-out input').forEach(i => i.addEventListener('focus', () => i.select()));

    // ------------------------------------------------------------------ login / logout
    $('#login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('#login-form button[type=submit]');
        btn.disabled = true;
        $('#login-msg').textContent = '';
        try {
            const j = await api('login', { user: $('#login-user').value.trim(), password: $('#login-pass').value });
            state.token = j.token;
            storage.set(TOKEN_KEY, j.token);
            $('#login-pass').value = '';
            await openPanel();
        } catch (err) {
            $('#login-msg').textContent = err.message;
        } finally {
            btn.disabled = false;
        }
    });

    function logout(msg) {
        state.token = null;
        storage.del(TOKEN_KEY);
        $('#panel-view').hidden = true;
        $('#login-view').hidden = false;
        $('#login-msg').textContent = msg || '';
    }
    $('#logout-btn').addEventListener('click', () => logout());

    window.addEventListener('beforeunload', (e) => {
        if (state.projectsDirty || !$('#post-form').hidden) { e.preventDefault(); e.returnValue = ''; }
    });

    async function openPanel() {
        setStatus('Carregando...', 'busy');
        const j = await api('load');
        state.posts = { data: JSON.parse(j['posts.json'].text || '[]'), sha: j['posts.json'].sha };
        const pj = j['projects.json'].text ? JSON.parse(j['projects.json'].text) : {};
        state.projects = { data: { overrides: pj.overrides || {}, custom: pj.custom || [] }, sha: j['projects.json'].sha };
        try {
            const fd = await (await fetch('fallback-data.json', { cache: 'no-cache' })).json();
            state.repos = fd.githubRepos || [];
        } catch { state.repos = []; }
        $('#login-view').hidden = true;
        $('#panel-view').hidden = false;
        renderPosts();
        renderProjects();
        setStatus('');
    }

    // ------------------------------------------------------------------ tabs
    $$('.tab').forEach(t => t.addEventListener('click', () => {
        $$('.tab').forEach(x => x.classList.toggle('active', x === t));
        $('#tab-posts').hidden = t.dataset.tab !== 'posts';
        $('#tab-projects').hidden = t.dataset.tab !== 'projects';
    }));

    // ================================================================== POSTS
    const sortPosts = () => state.posts.data.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id);

    function renderPosts() {
        sortPosts();
        const list = $('#posts-list');
        if (!state.posts.data.length) { list.innerHTML = '<p class="muted">Nenhum post ainda.</p>'; return; }
        list.innerHTML = state.posts.data.map(p => `
            <div class="row" data-id="${p.id}">
                ${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : '<img alt="">'}
                <div class="info"><strong>${esc(p.title_pt || p.title_en)}</strong>
                    <span>${esc(p.date)} · ${esc((p.tags || []).join(', '))}</span></div>
                <div class="actions">
                    <a class="btn small" href="post.html?id=${p.id}" target="_blank">Ver</a>
                    <button class="btn small" data-act="edit">Editar</button>
                    <button class="btn small danger" data-act="del">Excluir</button>
                </div>
            </div>`).join('');
    }

    $('#posts-list').addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const id = Number(btn.closest('.row').dataset.id);
        const post = state.posts.data.find(p => p.id === id);
        if (btn.dataset.act === 'edit') openPostForm(post);
        if (btn.dataset.act === 'del') {
            if (!confirm(`Excluir o post "${post.title_pt || post.title_en}"? Isso publica a mudança no site.`)) return;
            const before = state.posts.data;
            state.posts.data = before.filter(p => p.id !== id);
            try {
                await savePosts(`Admin: remove post "${post.title_pt || post.title_en}"`);
                renderPosts();
            } catch (err) { state.posts.data = before; setStatus(err.message, 'err'); }
        }
    });

    // ---- post form
    let draft = null;          // post being edited (all languages)
    let curLang = 'pt';
    let htmlMode = false;
    const localImages = new Map();  // object URL -> repository path (images inserted in the text)

    function openPostForm(post) {
        const isNew = !post;
        const nextId = Math.max(0, ...state.posts.data.map(p => p.id)) + 1;
        draft = post ? JSON.parse(JSON.stringify(post)) : { id: nextId, date: new Date().toISOString().slice(0, 10), tags: [], image: '' };
        $('#post-form-title').textContent = isNew ? 'Novo post' : `Editar post #${draft.id}`;
        $('#p-date').value = draft.date || '';
        $('#p-tags').value = (draft.tags || []).join(', ');
        $('#p-image').value = draft.image || '';
        $('#p-image-file').value = '';
        showPreview(draft.image);
        setHtmlMode(false);
        switchLang('pt', false);
        $('#post-form').hidden = false;
        $('#posts-list').hidden = true;
        $('#new-post-btn').hidden = true;
        $('#post-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function closePostForm() {
        draft = null;
        $('#post-form').hidden = true;
        $('#posts-list').hidden = false;
        $('#new-post-btn').hidden = false;
    }

    $('#new-post-btn').addEventListener('click', () => openPostForm(null));
    $('#post-cancel').addEventListener('click', () => {
        if (confirm('Descartar as alterações deste post?')) closePostForm();
    });

    function showPreview(src) {
        const img = $('#p-image-preview');
        img.hidden = !src;
        if (src) img.src = src;
    }
    $('#p-image').addEventListener('input', (e) => showPreview(e.target.value.trim()));

    // content of the editor -> HTML with repository paths for inserted images
    function editorHtml() {
        if (htmlMode) return $('#p-content-html').value.trim();
        const clone = $('#p-content').cloneNode(true);
        clone.querySelectorAll('img[data-src]').forEach(img => { img.setAttribute('src', img.dataset.src); img.removeAttribute('data-src'); });
        return clone.innerHTML.replace(/<p><br><\/p>/g, '').trim();
    }
    function setEditorHtml(html) {
        $('#p-content').innerHTML = html || '';
        $('#p-content-html').value = html || '';
    }

    function storeLangFields() {
        draft[`title_${curLang}`] = $('#p-title').value.trim();
        draft[`excerpt_${curLang}`] = $('#p-excerpt').value.trim();
        draft[`content_${curLang}`] = editorHtml();
        LANGS.forEach(l => { if (!draft[`title_${l}`]) delete draft[`title_${l}`]; if (!draft[`excerpt_${l}`]) delete draft[`excerpt_${l}`]; if (!draft[`content_${l}`]) delete draft[`content_${l}`]; });
    }

    function switchLang(lang, store = true) {
        if (store && draft) storeLangFields();
        curLang = lang;
        $$('.lang-tab').forEach(t => {
            t.classList.toggle('active', t.dataset.lang === lang);
            t.classList.toggle('filled', !!(draft && draft[`title_${t.dataset.lang}`]));
        });
        $('#p-title').value = draft[`title_${lang}`] || '';
        $('#p-excerpt').value = draft[`excerpt_${lang}`] || '';
        setEditorHtml(draft[`content_${lang}`] || '');
    }
    $$('.lang-tab').forEach(t => t.addEventListener('click', () => switchLang(t.dataset.lang)));

    function setHtmlMode(on) {
        if (on === htmlMode) return;
        if (on) { $('#p-content-html').value = editorHtml(); }
        else { $('#p-content').innerHTML = $('#p-content-html').value; }
        htmlMode = on;
        $('#p-content').hidden = on;
        $('#p-content-html').hidden = !on;
        $('#html-toggle').classList.toggle('on', on);
        $$('.toolbar button[data-cmd]').forEach(b => { b.disabled = on; });
    }
    $('#html-toggle').addEventListener('click', () => setHtmlMode(!htmlMode));

    // toolbar (document.execCommand is old but still the simplest way to do this)
    $$('.toolbar button[data-cmd]').forEach(b => b.addEventListener('mousedown', (e) => e.preventDefault()));
    $$('.toolbar button[data-cmd]').forEach(b => b.addEventListener('click', async () => {
        const cmd = b.dataset.cmd;
        $('#p-content').focus();
        if (cmd === 'createLink') {
            const url = prompt('Endereço do link (https://...)');
            if (url) document.execCommand('createLink', false, url);
            $$('#p-content a').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
        } else if (cmd === 'insertImage') {
            const file = await pickFile();
            if (!file) return;
            const sel = window.getSelection();
            const range = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
            const path = await uploadImage(file, `${slugify($('#p-title').value)}-${Date.now().toString(36)}`);
            if (!path) return;
            const url = URL.createObjectURL(file);
            localImages.set(url, path);
            $('#p-content').focus();
            if (range) { sel.removeAllRanges(); sel.addRange(range); }
            document.execCommand('insertHTML', false, `<img src="${url}" data-src="${esc(path)}" alt="">`);
        } else {
            document.execCommand(cmd, false, b.dataset.arg ? `<${b.dataset.arg}>` : null);
        }
    }));

    function pickFile() {
        return new Promise(resolve => {
            const inp = document.createElement('input');
            inp.type = 'file'; inp.accept = 'image/*';
            inp.onchange = () => resolve(inp.files[0] || null);
            inp.click();
        });
    }

    // resize to max 1200 px wide and encode as WebP in the browser, then upload
    async function toWebp(file, maxW = 1200) {
        const bmp = await createImageBitmap(file);
        const scale = Math.min(1, maxW / bmp.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bmp.width * scale);
        canvas.height = Math.round(bmp.height * scale);
        canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise(r => canvas.toBlob(r, 'image/webp', 0.82));
        return new Uint8Array(await blob.arrayBuffer());
    }

    async function uploadImage(file, base) {
        try {
            setStatus('Enviando imagem...', 'busy');
            const bytes = await toWebp(file);
            const name = `${slugify(base)}.webp`;
            const j = await api('upload', { name, content: bytesToB64(bytes) });
            setStatus(`Imagem enviada (${Math.round(bytes.length / 1024)} KB).`, 'ok');
            return j.path;
        } catch (err) {
            setStatus(`Falha ao enviar a imagem: ${err.message}`, 'err');
            return null;
        }
    }

    $('#p-image-file').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const base = `${$('#p-date').value || 'post'}-${slugify(draft[`title_pt`] || $('#p-title').value || 'capa')}`;
        const path = await uploadImage(file, base);
        if (path) {
            $('#p-image').value = path;
            showPreview(URL.createObjectURL(file));   // the file is on the site only after the next deploy
        }
    });

    async function savePosts(message) {
        setStatus('Publicando...', 'busy');
        sortPosts();
        const j = await api('save', { file: 'posts.json', data: state.posts.data, sha: state.posts.sha, message });
        state.posts.sha = j.sha;
        setStatus('Publicado! O site é atualizado em cerca de 1 minuto.', 'ok');
    }

    $('#post-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        storeLangFields();
        draft.date = $('#p-date').value;
        draft.tags = $('#p-tags').value.split(',').map(s => s.trim()).filter(Boolean);
        draft.image = $('#p-image').value.trim();
        if (!draft.title_pt && !draft.title_en) { setStatus('Escreva pelo menos o título em português ou inglês.', 'err'); return; }
        const before = state.posts.data;
        const idx = before.findIndex(p => p.id === draft.id);
        state.posts.data = idx >= 0 ? before.map(p => (p.id === draft.id ? draft : p)) : [...before, draft];
        const btn = $('#post-form button[type=submit]');
        btn.disabled = true;
        try {
            await savePosts(`Admin: ${idx >= 0 ? 'edita' : 'novo'} post "${draft.title_pt || draft.title_en}"`);
            closePostForm();
            renderPosts();
        } catch (err) {
            state.posts.data = before;
            setStatus(err.message, 'err');
        } finally { btn.disabled = false; }
    });

    // ================================================================== PROJECTS
    const titleCase = (s) => String(s || '').replace(/[-_]/g, ' ').replace(/\w\S*/g, t => t[0].toUpperCase() + t.slice(1).toLowerCase());
    const clean = (v) => (v && v !== 'null') ? v : '';

    function markProjectsDirty() {
        state.projectsDirty = true;
        $('#projects-save').disabled = false;
        $('#projects-dirty').textContent = 'Alterações não publicadas';
    }

    function renderProjects() {
        const ov = state.projects.data.overrides;
        const f = ($('#repo-filter').value || '').toLowerCase();
        const repos = [...state.repos]
            .filter(r => !f || r.name.toLowerCase().includes(f) || clean(r.description).toLowerCase().includes(f))
            .sort((a, b) => (b.stargazers_count - a.stargazers_count) || a.name.localeCompare(b.name));
        $('#repos-list').innerHTML = repos.map(r => {
            const o = ov[r.name] || {};
            const edited = ['title', 'description_pt', 'description_en', 'description_es', 'url'].some(k => o[k]);
            return `<div class="row ${o.hidden ? 'is-hidden' : ''}" data-name="${esc(r.name)}">
                <div class="info"><strong>${esc(o.title || titleCase(r.name))}
                    ${o.featured ? '<span class="tag feat">destaque</span>' : ''}${o.hidden ? '<span class="tag hid">oculto</span>' : ''}${edited ? '<span class="tag edit">editado</span>' : ''}</strong>
                    <span>⭐ ${r.stargazers_count} · ${esc(o.description_pt || clean(r.description) || 'sem descrição')}</span></div>
                <div class="actions">
                    <button class="btn small" data-act="feat">${o.featured ? 'Tirar destaque' : 'Destacar'}</button>
                    <button class="btn small" data-act="hide">${o.hidden ? 'Mostrar' : 'Ocultar'}</button>
                    <button class="btn small" data-act="edit">Editar</button>
                </div></div>`;
        }).join('') || '<p class="muted">Nenhum repositório encontrado.</p>';

        const custom = state.projects.data.custom;
        $('#custom-list').innerHTML = custom.length ? custom.map((c, i) => `
            <div class="row" data-i="${i}">
                <div class="info"><strong>${esc(c.title)} ${c.featured ? '<span class="tag feat">destaque</span>' : ''}</strong>
                    <span>${esc(c.description_pt || c.url || '')}</span></div>
                <div class="actions">
                    <button class="btn small" data-act="edit">Editar</button>
                    <button class="btn small danger" data-act="del">Excluir</button>
                </div></div>`).join('') : '<p class="muted">Nenhum projeto próprio.</p>';
    }
    $('#repo-filter').addEventListener('input', renderProjects);

    // keep overrides minimal: drop empty fields and entries
    function setOverride(name, patch) {
        const ov = state.projects.data.overrides;
        const o = { ...(ov[name] || {}), ...patch };
        Object.keys(o).forEach(k => { if (o[k] === '' || o[k] === false || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; });
        if (Object.keys(o).length) ov[name] = o; else delete ov[name];
        markProjectsDirty();
        renderProjects();
    }

    $('#repos-list').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const name = btn.closest('.row').dataset.name;
        const o = state.projects.data.overrides[name] || {};
        if (btn.dataset.act === 'feat') setOverride(name, { featured: !o.featured });
        if (btn.dataset.act === 'hide') setOverride(name, { hidden: !o.hidden });
        if (btn.dataset.act === 'edit') {
            const repo = state.repos.find(r => r.name === name);
            openProjectDialog({ ...o, _placeholderTitle: titleCase(name), _placeholderDesc: clean(repo?.description) }, false, (vals) => setOverride(name, vals));
        }
    });

    $('#custom-list').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const i = Number(btn.closest('.row').dataset.i);
        const list = state.projects.data.custom;
        if (btn.dataset.act === 'del') {
            if (!confirm(`Excluir "${list[i].title}"?`)) return;
            list.splice(i, 1); markProjectsDirty(); renderProjects();
        }
        if (btn.dataset.act === 'edit') {
            openProjectDialog(list[i], true, (vals) => { list[i] = { ...vals }; markProjectsDirty(); renderProjects(); });
        }
    });

    $('#new-project-btn').addEventListener('click', () => {
        openProjectDialog({ date: new Date().toISOString().slice(0, 10) }, true, (vals) => {
            state.projects.data.custom.push(vals); markProjectsDirty(); renderProjects();
        });
    });

    const PD_FIELDS = ['id', 'date', 'title', 'title_en', 'title_es', 'description_pt', 'description_en', 'description_es', 'url', 'repo', 'language'];
    function openProjectDialog(values, isCustom, onOk) {
        const dlg = $('#project-dialog');
        $('#project-dialog-title').textContent = isCustom ? (values.title ? 'Editar projeto' : 'Novo projeto') : 'Editar repositório';
        $('#pd-custom-only').hidden = !isCustom;
        $('#pd-repo-wrap').hidden = !isCustom;
        PD_FIELDS.forEach(k => { $(`#pd-${k}`).value = values[k] || ''; });
        $('#pd-title').placeholder = values._placeholderTitle || '';
        $('#pd-description_pt').placeholder = values._placeholderDesc || '';
        $('#pd-topics').value = (values.topics || []).join(', ');
        $('#pd-featured').checked = !!values.featured;
        dlg.returnValue = '';
        dlg.onclose = () => {
            if (dlg.returnValue !== 'ok') return;
            const vals = {};
            PD_FIELDS.forEach(k => { const v = $(`#pd-${k}`).value.trim(); if (v) vals[k] = v; });
            const topics = $('#pd-topics').value.split(',').map(s => s.trim()).filter(Boolean);
            if (topics.length) vals.topics = topics;
            vals.featured = $('#pd-featured').checked;
            if (isCustom) {
                if (!vals.title) { alert('O projeto precisa de um título.'); return; }
                vals.id = slugify(vals.id || vals.title);
                if (!vals.featured) delete vals.featured;
            } else {
                delete vals.id; delete vals.date; delete vals.repo;
                vals.hidden = !!(state.projects.data.overrides && values.hidden);
            }
            onOk(vals);
        };
        dlg.showModal();
    }

    $('#projects-save').addEventListener('click', async () => {
        const btn = $('#projects-save');
        btn.disabled = true;
        try {
            setStatus('Publicando...', 'busy');
            const j = await api('save', { file: 'projects.json', data: state.projects.data, sha: state.projects.sha, message: 'Admin: atualiza projetos' });
            state.projects.sha = j.sha;
            state.projectsDirty = false;
            $('#projects-dirty').textContent = '';
            setStatus('Publicado! O site é atualizado em cerca de 1 minuto.', 'ok');
        } catch (err) {
            btn.disabled = false;
            setStatus(err.message, 'err');
        }
    });

    // ------------------------------------------------------------------ start
    const saved = storage.get(TOKEN_KEY);
    if (saved) {
        state.token = saved;
        openPanel().catch(err => logout(err.message));
    }
})();
