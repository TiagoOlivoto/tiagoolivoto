// posts.js — renderiza posts no index, posts.html e post.html

// Variáveis de estado global para paginação
let allPosts = [];
let filteredPosts = [];
let showingCount = 0;
const INITIAL_COUNT = 3;
const INCREMENT_COUNT = 3;

// --- Cache de Elementos do DOM ---
const UI = {
    grid: document.getElementById("posts-grid"),
    toggleMoreBtn: document.getElementById('posts-toggle-more'),
    shownCountEl: document.getElementById('posts-shown-count'),
    seeAllLink: document.querySelector('#posts .load-more-container a.secondary')
};

// --- Funções Utilitárias ---
async function loadPosts() {
    try {
        const response = await fetch("/posts.json");
        if (!response.ok) throw new Error("Erro ao carregar posts.json");
        return await response.json();
    } catch (err) {
        console.error("Erro ao carregar posts:", err);
        return [];
    }
}

const renderTags = (tags) => {
    if (!tags || tags.length === 0) return '';
    
    // Mapeia cada tag para um <span> com uma classe de estilo
    const tagHtml = tags.map(tag => 
        `<span class="post-tag">${tag}</span>`
    ).join('');

    return `<div class="post-tags-container">${tagHtml}</div>`;
};

const getTranslation = (key, lang = window.currentLang || 'pt') => {
    return window.translations?.[lang]?.[key] || key;
};

// Localized post field (title/excerpt/content) with fallback: posts are written
// in pt and en only, so Spanish falls back to English, then Portuguese.
const postField = (post, field, lang = window.currentLang || 'pt') =>
    post[`${field}_${lang}`] || post[`${field}_en`] || post[`${field}_pt`] || '';

// Endereço do post no idioma atual (urls vem de scripts/build.mjs)
const postUrl = (post, lang = window.currentLang || 'pt') => post.urls?.[lang] || `/post.html?id=${post.id}`;
const rootPath = (src) => /^(https?:|\/|data:)/.test(src) ? src : `/${src}`;

function setupSearchAndFilter() {
    const searchInput = document.getElementById("post-search");
    const clearBtn = document.getElementById("post-clear-btn");
    
    if (!searchInput || !clearBtn) return;

    const applyFilter = (term) => {
        const lowerTerm = term.toLowerCase();

        filteredPosts = allPosts.filter((p) =>
            postField(p, 'title').toLowerCase().includes(lowerTerm) ||
            postField(p, 'excerpt').toLowerCase().includes(lowerTerm) ||
            (p.tags || []).some(t => t.toLowerCase().includes(lowerTerm))
        );

        // Se estiver na index, redefine a contagem de visualização para o início
        if (document.body.id === 'index-page') {
            showingCount = Math.min(INITIAL_COUNT, filteredPosts.length);
            renderIndexPosts(); 
        } else if (document.body.id === 'page-posts') {
            // Se estiver em posts.html, renderiza tudo
            renderPostsPage(false); // false para evitar loop de inicialização
        }
    };

    // Listener para busca (filtra a cada letra digitada)
    searchInput.addEventListener("input", (e) => applyFilter(e.target.value));

    // Listener para limpar
    clearBtn.addEventListener("click", () => {
        searchInput.value = "";
        applyFilter(""); // Aplica filtro vazio para restaurar todos
    });
}

const formatDate = (dateStr) => {
    const lang = window.currentLang === 'en' ? 'en-US' : (window.currentLang === 'es' ? 'es-ES' : 'pt-BR');
    // "YYYY-MM-DD" is parsed as UTC midnight, which shows the previous day in Brazil
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(`${dateStr}T12:00:00`) : new Date(dateStr);
    return date.toLocaleDateString(lang, {
        year: "numeric",
        month: "long",
        day: "numeric"
    });
};

// posts.js (Modificação na função renderPostCard)

const renderPostCard = (post) => {
    const lang = window.currentLang || 'pt';
    const title = postField(post, 'title', lang);
    const readMoreText = getTranslation('read-post', lang);

    const tagsHtml = renderTags(post.tags);

    return `
        <article class="post-card">
            ${post.image ? `<a class="post-image" href="${postUrl(post, lang)}" tabindex="-1" aria-hidden="true"><img src="${rootPath(post.image)}" alt="" loading="lazy" decoding="async"></a>` : ""}
            <div class="post-content">
                <h3><a href="${postUrl(post, lang)}">${title}</a></h3>
                <p class="post-date">${formatDate(post.date)}</p>
                ${tagsHtml} <p class="post-excerpt">${postField(post, 'excerpt', lang)}</p>
                <a href="${postUrl(post, lang)}" class="read-more-btn">${readMoreText} →</a>
            </div>
        </article>
    `;
};

// --- Lógica de Paginação e Renderização ---

function updateControls(shown, total) {
    // Atualiza o botão "Mostrar mais"
    const hasMore = shown < total;
    if (UI.toggleMoreBtn) {
        UI.toggleMoreBtn.classList.toggle('hidden', !hasMore);
        UI.toggleMoreBtn.textContent = getTranslation('show-more');
    }
    
    // Esconde o link "Ver todos" se não estiver paginando (ou seja, se já estamos no posts.html)
if (UI.seeAllLink) {
    UI.seeAllLink.textContent = getTranslation('see-all-posts');
    if (document.body.id === 'index-page') {
         UI.seeAllLink.classList.remove('hidden');
    } else {
         // Na página completa de posts, você pode decidir se quer esconder
         // ou deixar visível sempre
         UI.seeAllLink.classList.add('hidden'); // pode remover se quiser que funcione
    }
}



    // Atualiza a contagem de posts exibidos
    if (UI.shownCountEl) {
        const template = getTranslation('showing_posts_template') || "Exibindo {shown} de {total}";
        UI.shownCountEl.textContent = template
            .replace("{shown}", shown)
            .replace("{total}", total);
        
        // Esconde a contagem se não houver paginação e posts estiver na index.
        if (document.body.id !== 'index-page' && total === 0) {
            UI.shownCountEl.classList.add('hidden');
        } else {
            UI.shownCountEl.classList.remove('hidden');
        }
    }
}

// posts.js (Substitua a função renderIndexPosts)

function renderIndexPosts() {
    // Busca o elemento #posts-grid para renderização (se não foi cacheado)
    const gridElement = document.getElementById("posts-grid");
    if (!gridElement) return;

    // Nota: Agora usa filteredPosts, que é atualizado pela busca
    const postsToDisplay = filteredPosts.slice(0, showingCount);
    
    if (postsToDisplay.length === 0) {
        gridElement.innerHTML = `<div style="grid-column: 1 / -1;"><p>${getTranslation('no_posts_found') || 'Nenhum post encontrado.'}</p></div>`;
    } else {
        gridElement.innerHTML = postsToDisplay.map(renderPostCard).join("");
    }
    
    updateControls(postsToDisplay.length, filteredPosts.length);
}

function loadMorePosts() {
    showingCount = Math.min(showingCount + INCREMENT_COUNT, filteredPosts.length);
    renderIndexPosts();
}

// --- Funções de Inicialização (Detecção de Página) ---

async function initializePostsModule() {
    // 1. Carrega todos os posts e ordena
    allPosts = (await loadPosts()).sort((a, b) => new Date(b.date) - new Date(a.date));
    filteredPosts = allPosts; 
    
    // 2. Configura a contagem inicial para a página index
    if (document.body.id === 'index-page') {
        // Inicialmente mostra 3 posts
        showingCount = Math.min(INITIAL_COUNT, allPosts.length); 
        
        // Adiciona listener ao botão "Mostrar mais"
        if (UI.toggleMoreBtn) {
            UI.toggleMoreBtn.addEventListener('click', loadMorePosts);
        }
        
        // 3. Renderiza a página inicial com paginação
        renderIndexPosts();

    } else if (document.body.id === 'page-posts') {
        // Para a página posts.html, mostra todos os posts (sem paginação inicial)
        showingCount = allPosts.length;
        
        // Renderiza (inclui a lógica de busca que você já tinha)
        renderPostsPage(); 
    }
    
    // Certifica-se de que os textos dos botões são traduzidos no início
    updateControls(showingCount, allPosts.length);

    // Adiciona listener para tradução
    if (window.AppEvents) {
        window.AppEvents.on('languageChanged', () => {
             // Re-renderiza para atualizar textos e datas
            if (document.body.id === 'index-page') {
                renderIndexPosts();
            } else if (document.body.id === 'page-posts') {
                renderPostsPage();
            }
        });
    }
    // Mostra e adiciona ação ao link "Ver todos"
if (UI.seeAllLink) {
    // Garante que o texto está correto e o link está visível APENAS na index
    UI.seeAllLink.textContent = getTranslation('see-all-posts');
    UI.seeAllLink.classList.toggle('hidden', document.body.id !== 'index-page');
    
    // NENHUM addEventListener AQUI. O link HTML fará a navegação.
}
}


// --- Funções de página que não usam paginação (mantidas do seu original) ---

// ---- Share buttons (WhatsApp, LinkedIn, X, Facebook, Telegram, e-mail, copy, native)
const SHARE_ICONS = {
    whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.58-6.63 7.58H.48l8.6-9.83L0 1.15h7.59l5.24 6.93 6.07-6.93zm-1.29 19.5h2.04L6.48 3.24H4.3l13.31 17.41z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.62 23.1 24 18.1 24 12.07z"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.94 0A12 12 0 1 0 24 12 12 12 0 0 0 11.94 0zm5.89 8.18-1.97 9.28c-.15.66-.54.82-1.09.51l-3-2.21-1.45 1.39c-.16.16-.29.29-.6.29l.21-3.05 5.56-5.02c.24-.21-.05-.33-.38-.12l-6.87 4.33-2.96-.92c-.64-.2-.66-.64.14-.95l11.57-4.46c.54-.2 1.01.13.84.95z"/></svg>',
    email: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16.08a2.9 2.9 0 0 0-1.96.77L8.91 12.7a3.3 3.3 0 0 0 0-1.39l7.05-4.11A3 3 0 1 0 15 5a3 3 0 0 0 .09.7L8.04 9.81a3 3 0 1 0 0 4.38l7.12 4.16a2.8 2.8 0 0 0-.08.65A2.92 2.92 0 1 0 18 16.08z"/></svg>'
};

function renderShareBar(post, title) {
    const url = location.origin + postUrl(post);
    const u = encodeURIComponent(url), t = encodeURIComponent(title);
    const links = [
        ['whatsapp', 'WhatsApp', `https://wa.me/?text=${t}%20${u}`],
        ['linkedin', 'LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
        ['x', 'X', `https://twitter.com/intent/tweet?text=${t}&url=${u}`],
        ['facebook', 'Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
        ['telegram', 'Telegram', `https://t.me/share/url?url=${u}&text=${t}`],
        ['email', getTranslation('share-email'), `mailto:?subject=${t}&body=${t}%0A%0A${u}`]
    ];
    return `
        <div class="share-bar" data-url="${url}" data-title="${title.replace(/"/g, '&quot;')}">
            <span class="share-label">${getTranslation('share-title')}</span>
            <button type="button" class="share-btn share-native" data-share="native" title="${getTranslation('share-native')}" hidden>${SHARE_ICONS.share}<span>${getTranslation('share-native')}</span></button>
            ${links.map(([k, label, href]) => `<a class="share-btn share-${k}" href="${href}" target="_blank" rel="noopener" title="${label}" aria-label="${label}">${SHARE_ICONS[k]}</a>`).join('')}
            <button type="button" class="share-btn share-copy" data-share="copy" title="${getTranslation('share-copy')}" aria-label="${getTranslation('share-copy')}">${SHARE_ICONS.copy}</button>
        </div>`;
}

const readingMinutes = (html) => Math.max(1, Math.round(String(html || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 200));

const renderFullPost = (post) => {
    const lang = window.currentLang || 'pt';
    const title = postField(post, 'title', lang);
    const excerpt = postField(post, 'excerpt', lang);
    const content = postField(post, 'content', lang);
    const minutes = readingMinutes(content);
    const others = allPosts.filter(p => p.id !== post.id).slice(0, 3);

    return `
        <article class="reader-article">
            <header class="reader-head">
                ${renderTags(post.tags)}
                <h1>${title}</h1>
                ${excerpt ? `<p class="reader-lead">${excerpt}</p>` : ''}
                <p class="reader-meta">
                    <img src="https://avatars.githubusercontent.com/TiagoOlivoto?s=560" alt="" width="36" height="36">
                    <span><strong>Tiago Olivoto</strong><br>${formatDate(post.date)} · ${getTranslation('reading-time').replace('{n}', minutes)}</span>
                </p>
                ${renderShareBar(post, title)}
            </header>
            ${post.image ? `<figure class="reader-cover"><img src="${rootPath(post.image)}" alt=""></figure>` : ''}
            <div class="post-body reader-body">
                ${content || `<p>${getTranslation('full-content-not-available') || 'Conteúdo completo não disponível.'}</p>`}
            </div>
            <footer class="reader-end">
                <p class="reader-end-title">${getTranslation('share-end')}</p>
                ${renderShareBar(post, title)}
            </footer>
        </article>
        ${others.length ? `
        <section class="reader-more">
            <h2>${getTranslation('more-posts')}</h2>
            <div class="posts-grid">${others.map(renderPostCard).join('')}</div>
            <p class="reader-more-all"><a href="posts.html" class="link-btn secondary">${getTranslation('see-all-posts')}</a></p>
        </section>` : ''}
    `;
};

// share buttons: copy link / native share sheet (phones), and the reading progress bar
function setupReaderInteractions() {
    document.querySelectorAll('.share-native').forEach(b => { b.hidden = !navigator.share; });
    if (window._readerBound) return;
    window._readerBound = true;
    document.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-share]');
        if (!btn) return;
        const bar = btn.closest('.share-bar');
        const url = bar.dataset.url, title = bar.dataset.title;
        if (btn.dataset.share === 'native') {
            try { await navigator.share({ title, url }); } catch { /* cancelled */ }
        } else {
            try {
                await navigator.clipboard.writeText(url);
                showReaderToast(getTranslation('share-copied'));
            } catch { prompt(getTranslation('share-copy'), url); }
        }
    });
    const bar = document.querySelector('.read-progress span');
    if (bar) {
        const update = () => {
            const art = document.querySelector('.reader-article');
            if (!art) return;
            const r = art.getBoundingClientRect();
            const total = r.height - window.innerHeight;
            const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
            bar.style.transform = `scaleX(${p})`;
        };
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        update();
    }
}

function showReaderToast(msg) {
    const toast = document.getElementById('toast-notification');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2500);
}

// posts.js

async function renderPostsPage() {
    const container = document.getElementById("posts-grid"); // CORRETO
    const searchInput = document.getElementById("post-search");
    const clearBtn = document.getElementById("post-clear-btn");
    
    if (!container) return;

    // 1. Defina a lista completa (sem paginação, mas com filtro se houver)
    let listToRender = allPosts;
    const searchVal = searchInput?.value.toLowerCase() || '';
    
    if (searchVal) {
        listToRender = allPosts.filter((p) =>
            postField(p, 'title').toLowerCase().includes(searchVal) ||
            postField(p, 'excerpt').toLowerCase().includes(searchVal)
        );
    }
    
    // 2. Renderiza todos os cards (sem slice)
    container.innerHTML = listToRender.map(renderPostCard).join("");
    
    // 3. Oculta os controles de paginação (apenas para garantir)
    if (UI.toggleMoreBtn) UI.toggleMoreBtn.classList.add('hidden');
    if (UI.shownCountEl) UI.shownCountEl.classList.add('hidden'); // Oculta a contagem
    if (UI.seeAllLink) UI.seeAllLink.classList.add('hidden');    // Oculta o link "Ver Todos"
    
    // 4. Busca/limpar: registrados uma única vez por setupSearchAndFilter()
    //    (registrar aqui também duplicava os listeners a cada troca de idioma)
}


async function renderSinglePostPage() {
    const container = document.getElementById("post-content");
    if (!container) return;

    // Página gerada por scripts/build.mjs: o texto já está no HTML
    if ('static' in container.dataset) return setupReaderInteractions();

    // Busca post do array global que já foi carregado (allPosts)
    const params = new URLSearchParams(window.location.search);
    const id = parseInt(params.get("id"));
    const post = allPosts.find((p) => p.id === id);

    if (!post) {
        container.innerHTML = `<div class="reader-article"><h1>${getTranslation('post-not-found')}</h1>
            <p><a href="posts.html" class="link-btn secondary">${getTranslation('see-all-posts')}</a></p></div>`;
        return;
    }
    if (post.urls) return location.replace(postUrl(post)); // endereço antigo -> página do post
    container.innerHTML = renderFullPost(post);

    // title/description of the tab follow the post (and the language)
    const title = postField(post, 'title');
    document.title = `${title} — Tiago Olivoto`;
    const desc = postField(post, 'excerpt');
    const md = document.getElementById('meta-description');
    if (md && desc) md.setAttribute('content', desc.replace(/<[^>]+>/g, ''));
    setupReaderInteractions();
}


// --- Ponto de Entrada Principal ---
// --- Ponto de Entrada Principal CORRIGIDO ---

document.addEventListener("DOMContentLoaded", async () => {
    // Pages that load utils.js initialize posts through PostsModule.init() once the
    // translations are ready; running here as well initialized everything twice
    // (e.g. "Mostrar mais" added 6 posts instead of 3).
    if (typeof initializePageComponents === 'function') return;
    // 1. Carrega e ordena todos os posts uma única vez no DOMContentLoaded.
    allPosts = (await loadPosts()).sort((a, b) => new Date(b.date) - new Date(a.date));
    filteredPosts = allPosts; 
    
    // 2. Detecta a página e chama a inicialização apropriada.
    
    // a) Página Inicial (index.html)
    if (document.body.id === 'index-page') {
        if (UI.grid) initializePostsModule();
    } 
    
    // b) Página de Posts Completa (posts.html) - Assumindo body id='page-posts' ou #posts-container existe
    else if (document.body.id === 'page-posts' || document.getElementById('posts-container')) {
        // Inicializa o módulo para renderizar a lista completa + busca.
        // A função initializePostsModule() já foi ajustada para chamar renderPostsPage()
        // quando não for a 'index-page'.
        initializePostsModule();
    } 
    
    // c) Página de Postagem Única (post.html) - Detecta por #post-content
    else if (document.getElementById("post-content")) {
        // Renderiza o post único.
        renderSinglePostPage();
    }
});


// ... (Todo o seu código de variáveis e funções até aqui) ...

// --- Ponto de Entrada do Módulo ---
const PostsModule = {
    init: async () => {
        // 1. Carrega e ordena todos os posts uma única vez.
        allPosts = (await loadPosts()).sort((a, b) => new Date(b.date) - new Date(a.date));
        filteredPosts = allPosts; 
        
        // 2. Detecta a página e chama a inicialização apropriada.
        
        if (document.body.id === 'index-page') {
            if (UI.grid) {
                // Configura a contagem inicial para a página index
                showingCount = Math.min(INITIAL_COUNT, allPosts.length); 
                
                // Adiciona listener ao botão "Mostrar mais"
                if (UI.toggleMoreBtn) {
                    UI.toggleMoreBtn.addEventListener('click', loadMorePosts);
                }
                // ADICIONADO: Configura busca/filtro
                setupSearchAndFilter();
                renderIndexPosts();
            }
        } else if (document.body.id === 'page-posts' || document.getElementById('posts-container')) {
            setupSearchAndFilter();
            renderPostsPage();
        } else if (document.getElementById("post-content")) {
            // Página de Postagem Única (post.html)
            renderSinglePostPage();
        }
        
        // Configura o listener de tradução para todos os casos
        if (window.AppEvents) {
            window.AppEvents.on('languageChanged', () => {
                 if (document.body.id === 'index-page') {
                     renderIndexPosts();
                 } else if (document.body.id === 'page-posts') {
                     renderPostsPage();
                 } else if (document.getElementById("post-content")) {
                     renderSinglePostPage();
                 }
            });
        }

        // Garante que os controles sejam atualizados
        updateControls(showingCount, allPosts.length);
    },
    // Exponha outras funções se necessário (ex: para busca externa)
    renderAll: () => renderPostsPage() 
};

window.PostsModule = PostsModule; // Exponha o módulo globalmente
// posts.js (Adicione esta função no bloco de Funções Utilitárias)


