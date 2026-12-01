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
        const response = await fetch("posts.json");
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
function setupSearchAndFilter() {
    const searchInput = document.getElementById("post-search");
    const clearBtn = document.getElementById("post-clear-btn");
    
    if (!searchInput || !clearBtn) return;

    const applyFilter = (term) => {
        const lowerTerm = term.toLowerCase();
        const lang = window.currentLang || 'pt';
        const titleKey = `title_${lang}`;
        const excerptKey = `excerpt_${lang}`;

        filteredPosts = allPosts.filter((p) =>
            p[titleKey].toLowerCase().includes(lowerTerm) ||
            p[excerptKey].toLowerCase().includes(lowerTerm)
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
    const lang = window.currentLang === 'en' ? 'en-US' : 'pt-BR';
    const date = new Date(dateStr);
    return date.toLocaleDateString(lang, {
        year: "numeric",
        month: "long",
        day: "numeric"
    });
};

// posts.js (Modificação na função renderPostCard)

const renderPostCard = (post) => {
    const lang = window.currentLang || 'pt';
    const titleKey = `title_${lang}`;
    const excerptKey = `excerpt_${lang}`;
    const readMoreText = getTranslation('read-more', lang);

    // CHAME A FUNÇÃO renderTags AQUI
    const tagsHtml = renderTags(post.tags); // Assume que 'post.tags' existe agora
    
    return `
        <div class="post-card">
            ${post.image ? `<div class="post-image"><img src="${post.image}" alt="${post[titleKey]}"></div>` : ""}
            <div class="post-content">
                <h3>${post[titleKey]}</h3>
                <p class="post-date">${formatDate(post.date)}</p>
                ${tagsHtml} <p class="post-excerpt">${post[excerptKey]}</p>
                <a href="post.html?id=${post.id}" class="read-more-btn">${readMoreText} →</a>
            </div>
        </div>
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

// posts.js (Função renderFullPost)

// posts.js (Modificação na função renderFullPost)

const renderFullPost = (post) => {
    const lang = window.currentLang || 'pt';
    const titleKey = `title_${lang}`;
    const contentKey = `content_${lang}`;
    const backKey = 'back-to-all-posts';
    const backText = getTranslation(backKey) || '← Ver todos os posts';

    // 1. CHAMA A FUNÇÃO AUXILIAR DE TAGS
    const tagsHtml = renderTags(post.tags); 

    return `
        <article class="full-post">
            <h1>${post[titleKey]}</h1>
            <small>${formatDate(post.date)}</small>
            
            ${tagsHtml} ${post.image ? `<img src="${post.image}" alt="${post[titleKey]}" class="full-post-image">` : ""}
            <div class="post-body">
                ${post[contentKey] || `<p>${getTranslation('full-content-not-available') || 'Conteúdo completo não disponível.'}</p>`}
            </div>
            <div class="back-to-home-container">
                <a 
                    href="posts.html" 
                    class="link-btn secondary" 
                    data-key="${backKey}" 
                    aria-label="${backText}">
                    ${backText}
                </a>
            </div>
        </article>
    `;
};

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
        const lang = window.currentLang || 'pt';
        const titleKey = `title_${lang}`;
        const excerptKey = `excerpt_${lang}`;
        
        listToRender = allPosts.filter((p) =>
            p[titleKey].toLowerCase().includes(searchVal) ||
            p[excerptKey].toLowerCase().includes(searchVal)
        );
    }
    
    // 2. Renderiza todos os cards (sem slice)
    container.innerHTML = listToRender.map(renderPostCard).join("");
    
    // 3. Oculta os controles de paginação (apenas para garantir)
    if (UI.toggleMoreBtn) UI.toggleMoreBtn.classList.add('hidden');
    if (UI.shownCountEl) UI.shownCountEl.classList.add('hidden'); // Oculta a contagem
    if (UI.seeAllLink) UI.seeAllLink.classList.add('hidden');    // Oculta o link "Ver Todos"
    
    // 4. Lógica de busca e limpar (mantida)
    if (searchInput && clearBtn) {
        const handleSearch = (term) => {
            const lowerTerm = term.toLowerCase();
            const lang = window.currentLang || 'pt';
            const titleKey = `title_${lang}`;
            const excerptKey = `excerpt_${lang}`;

            const filtered = allPosts.filter((p) =>
                p[titleKey].toLowerCase().includes(lowerTerm) ||
                p[excerptKey].toLowerCase().includes(lowerTerm)
            );
            container.innerHTML = filtered.map(renderPostCard).join("");
        };

        searchInput.addEventListener("input", (e) => handleSearch(e.target.value));

        clearBtn.addEventListener("click", () => {
            searchInput.value = "";
            container.innerHTML = allPosts.map(renderPostCard).join(""); // Renderiza o completo
        });
    }
}


async function renderSinglePostPage() {
    const container = document.getElementById("post-content");
    if (!container) return;

    // Busca post do array global que já foi carregado (allPosts)
    const params = new URLSearchParams(window.location.search);
    const id = parseInt(params.get("id"));
    const post = allPosts.find((p) => p.id === id);

    container.innerHTML = post
        ? renderFullPost(post)
        : `<p>${getTranslation('post-not-found') || 'Post não encontrado.'}</p>`;
}


// --- Ponto de Entrada Principal ---
// --- Ponto de Entrada Principal CORRIGIDO ---

document.addEventListener("DOMContentLoaded", async () => {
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


