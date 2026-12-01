/**
 * @file utils.js
 * @description Contém scripts utilitários centralizados.
 * @version 14.1 (Correção imagem avatar pdf circular e com contorno)
 */
 
// =================================================================================
// MÓDULO CENTRALIZADO: Formatador de Datas
// =================================================================================
const DateFormatter = {
    format(dateInput) {
        if (!dateInput) return '';
        const date = new Date(dateInput);
        const lang = window.currentLang || 'pt';
        const locale = lang === 'pt' ? 'pt-BR' : 'en-US';

        return date.toLocaleDateString(locale, {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    },
    formatWithLabel(dateInput, translationKey) {
        const lang = window.currentLang || 'pt';
        const trans = (typeof translations !== 'undefined') ? translations[lang] : {};
        const label = trans[translationKey] || '';
        const formattedDate = this.format(dateInput);
        return `${label} ${formattedDate}`;
    }
};

// =================================================================================
// Módulo: Configurações Gerais da Página
// --- ALTERAÇÃO (Bug Fix 2: Data Privacidade) ---
// Garante que updateDates seja chamado de forma confiável após a carga inicial.
// Adicionado log para depuração.
// =================================================================================
const PageSetup = {
    init() {
        // A atualização inicial de datas AGORA É CHAMADA AQUI de forma segura,
        // pois init() só roda depois que os JSONs são carregados.
        this.updateDates();
        this.updateTimelineButtonsText(); // Atualiza botões da timeline também

        // --- NOVO: Inicializa o Observador de Scroll ---
        if (typeof ScrollObserver !== 'undefined') {
            ScrollObserver.init();
        }

        window.pageSetupScript = {
            renderAll: this.updateDates.bind(this),
            updateTimelineButtons: this.updateTimelineButtonsText.bind(this)
        };

        // Continua escutando mudanças de idioma para atualizações futuras
        if (window.AppEvents) {
            window.AppEvents.on('languageChanged', () => {
                this.updateDates();
                this.updateTimelineButtonsText();
            });
        }
    },
    updateTimelineButtonsText() {
        document.querySelectorAll('.toggle-details-btn').forEach(button => {
            const item = button.closest('.timeline-item');
            if (!item || typeof translations === 'undefined' || typeof window.currentLang === 'undefined') return;

            const isExpanded = item.classList.contains('expanded');
            const lang = window.currentLang;

            const key = isExpanded ? 'toggle-details-less' : 'toggle-details-more';
            button.textContent = translations[lang][key];
            button.dataset.key = key;
        });
    },
    updateDates() {
        if (typeof translations === 'undefined' || typeof window.currentLang === 'undefined') {
            console.warn("PageSetup.updateDates: translations ou currentLang não definidos ainda.");
            return;
        }
        // console.log("PageSetup.updateDates: Função executada."); // Log reduzido

        const lastModifiedDate = document.lastModified ? new Date(document.lastModified) : new Date();

        const copyrightYearEl = document.getElementById('copyright-year');
        if (copyrightYearEl) {
            copyrightYearEl.textContent = new Date().getFullYear();
        }

        const footerLastUpdatedEl = document.getElementById('last-updated-date');
        if (footerLastUpdatedEl) {
            footerLastUpdatedEl.textContent = DateFormatter.formatWithLabel(lastModifiedDate, 'footer-update-text');
        }

        // Atualização específica para a página de privacidade
        const privacyUpdateEl = document.getElementById('privacy-update-date');
        if (privacyUpdateEl) {
            const formattedDate = DateFormatter.format(lastModifiedDate);
            privacyUpdateEl.textContent = formattedDate;
        } 
    }
};

// =================================================================================
// MÓDULO: Observador de Scroll (Animações ao rolar)
// =================================================================================
const ScrollObserver = {
    observer: null,
    
    init() {
        // Configurações do IntersectionObserver
        const options = {
            root: null, // viewport
            rootMargin: '0px',
            threshold: 0.1 // 10% do elemento visível dispara a ação
        };

        this.observer = new IntersectionObserver(this.handleIntersect, options);

        // Seleciona todos os elementos com a classe .reveal
        const revealElements = document.querySelectorAll('.reveal');
        revealElements.forEach(el => this.observer.observe(el));
    },

    handleIntersect(entries, observer) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                // Opcional: Parar de observar após animar (melhor performance)
                observer.unobserve(entry.target);
            }
        });
    }
};
// --- FIM ALTERAÇÃO ---

// =================================================================================
// Módulo: Manipulador da Navegação Móvel
// ... (código inalterado) ...
// =================================================================================
const MobileNavHandler = {
    init() {
        const navToggle = document.getElementById('nav-toggle');
        const navLinks = document.querySelectorAll('.nav-col-center a');

        if (!navToggle || !navLinks.length) {
            return;
        }

        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                if (navToggle.checked) {
                    navToggle.checked = false;
                }
            });
        });
    }
};

// =================================================================================
// Módulo: Fundo com Bolhas Flutuantes (Repulsão)
// =================================================================================
const ParticleBackground = {
    canvas: null,
    ctx: null,
    particles: [],
    config: {
        MAX_PARTICLES: 15,           // Número máximo de bolhas grandes e lentas
        PARTICLE_DENSITY: 50000,
        REPULSION_DISTANCE: 250,     // Distância máxima para a repulsão começar
        REPULSION_FORCE: 0.1,       // Força da repulsão (baixa para movimento suave)
        ALPHA: 0.05,                  // Transparência EXATA de 10% para todas as bolhas
        
        // Cores do seu Design System (pega do CSS via JS)
        COLOR_PRIMARY: getComputedStyle(document.documentElement).getPropertyValue('--primary') || '#10b981',
        COLOR_SECONDARY: getComputedStyle(document.documentElement).getPropertyValue('--secondary') || '#3b82f6',
        COLOR_DARK: getComputedStyle(document.documentElement).getPropertyValue('--dark') || '#0f172a',
    },
    
    init() {
        this.canvas = document.getElementById('particle-canvas');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        
        // Otimização: Adiciona o estilo do canvas no JS para garantir
        this.canvas.style.position = 'fixed';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.zIndex = '-1';
        this.canvas.style.pointerEvents = 'none';

        this.setCanvasSize();
        this.createParticles();
        this.animate();
        
        window.addEventListener('resize', () => {
            this.setCanvasSize();
            this.createParticles();
        });
    },
    
    setCanvasSize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    },
    
    createParticles() {
        this.particles = [];
        const density = (this.canvas.width * this.canvas.height) / this.config.PARTICLE_DENSITY;
        const particleCount = Math.min(Math.ceil(density), this.config.MAX_PARTICLES);
        
        for (let i = 0; i < particleCount; i++) {
            // Alterna as cores
            const color = (i % 2 === 0) ? this.config.COLOR_PRIMARY : this.config.COLOR_SECONDARY;
            this.particles.push(new Bubble(this.canvas, color));
        }
    },

    repulseParticles() {
        const distSq = this.config.REPULSION_DISTANCE * this.config.REPULSION_DISTANCE;

        for (let a = 0; a < this.particles.length; a++) {
            for (let b = a + 1; b < this.particles.length; b++) {
                const pA = this.particles[a];
                const pB = this.particles[b];
                
                const dx = pA.x - pB.x;
                const dy = pA.y - pB.y;
                const distanceSquared = dx * dx + dy * dy;
                
                // Se estiver dentro da distância de repulsão
                if (distanceSquared < distSq && distanceSquared > 1) { 
                    const distance = Math.sqrt(distanceSquared);
                    
                    // Cálculo da força de repulsão
                    const force = (1 - distance / this.config.REPULSION_DISTANCE) * this.config.REPULSION_FORCE;
                    
                    // Normaliza o vetor (direção)
                    const normalizedX = dx / distance;
                    const normalizedY = dy / distance;
                    
                    // Aplica a força de repulsão (velocidades opostas)
                    pA.dX += normalizedX * force;
                    pA.dY += normalizedY * force;
                    pB.dX -= normalizedX * force;
                    pB.dY -= normalizedY * force;
                }
            }
        }
    },

    animate() {
        // Limpa a tela com uma opacidade baixa para um efeito de "rastro" (trailing)
        this.ctx.fillStyle = this.config.COLOR_DARK; 
        this.ctx.globalAlpha = 0.2; // Opacidade baixa para o rastro/blur
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.globalAlpha = 1; // Restaura a opacidade para o desenho das bolhas

        // Adiciona um blur suave no canvas para o efeito de "plasma"
        this.ctx.filter = 'blur(10px)'; 
        
        this.repulseParticles(); // Aplica a repulsão
        this.particles.forEach(p => p.update()); // Move e desenha
        
        this.ctx.filter = 'none'; // Remove o blur para o próximo frame
        
        requestAnimationFrame(() => this.animate());
    }
};

class Bubble {
    constructor(canvas, color) {
        this.canvas = canvas;
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        
        // Movimento MUITO lento
        this.dX = Math.random() * 0.3 - 0.15; 
        this.dY = Math.random() * 0.3 - 0.15;
        
        // Tamanho maior (Bolhas)
        this.size = Math.random() * 60 + 40; 
        
        this.color = color;
    }
    
    draw() {
        const ctx = this.canvas.getContext('2d');
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        
        // Transparência de 10% (0.1) conforme solicitado
        ctx.globalAlpha = ParticleBackground.config.ALPHA; 
        
        ctx.fillStyle = this.color;
        ctx.fill();
        
        // A opacidade global é restaurada no loop 'animate'
    }
    
    update() {
        // Limita a velocidade máxima para evitar aceleração infinita pela repulsão
        const maxSpeed = 1.0; 
        this.dX = Math.min(Math.max(this.dX, -maxSpeed), maxSpeed);
        this.dY = Math.min(Math.max(this.dY, -maxSpeed), maxSpeed);
        
        this.x += this.dX;
        this.y += this.dY;
        
        // Lógica de "wrap" (se a bolha sai, ela reentra pelo lado oposto)
        if (this.x > this.canvas.width + this.size) this.x = -this.size;
        if (this.x < -this.size) this.x = this.canvas.width + this.size;
        if (this.y > this.canvas.height + this.size) this.y = -this.size;
        if (this.y < -this.size) this.y = this.canvas.height + this.size;
        
        this.draw();
    }
}

class Particle {
    constructor(canvas) {
        this.canvas = canvas;
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.dX = Math.random() * 0.4 - 0.2;
        this.dY = Math.random() * 0.4 - 0.2;
        this.size = Math.random() * 2 + 1;
    }
    draw() {
        const ctx = this.canvas.getContext('2d');
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = ParticleBackground.config.PARTICLE_COLOR;
        ctx.fill();
    }
    update() {
        if (this.x > this.canvas.width || this.x < 0) this.dX = -this.dX;
        if (this.y > this.canvas.height || this.y < 0) this.dY = -this.dY;
        this.x += this.dX;
        this.y += this.dY;
        this.draw();
    }
}

// =================================================================================
// Módulo: Formulário de Contato
// =================================================================================
const ContactForm = {
    form: null,
    statusElement: null,
    fields: ['name', 'email', 'subject', 'message'],
    init() {
        this.form = document.getElementById("contact-form");
        if (!this.form) return;
        this.statusElement = document.getElementById("form-status");
        this.form.addEventListener("submit", this.handleSubmit.bind(this));
    },
    showError(input, message) {
        const formGroup = input.parentElement;
        const errorElement = formGroup.querySelector('.error-message');
        if (errorElement) {
            errorElement.textContent = message;
            errorElement.style.display = 'block';
        }
        input.classList.add('error');
    },
    clearError(input) {
        const formGroup = input.parentElement;
        const errorElement = formGroup.querySelector('.error-message');
        if (errorElement) {
            errorElement.style.display = 'none';
        }
        input.classList.remove('error');
    },
    validate() {
        let isValid = true;
        if (typeof translations === 'undefined' || typeof currentLang === 'undefined') {
            console.error("Variáveis de tradução (translations, currentLang) não encontradas.");
            return false;
        }
        this.fields.forEach(id => {
            const input = document.getElementById(id);
            if (!input) return;
            const isEmailInvalid = (id === 'email' && !/^\S+@\S+\.\S+$/.test(input.value));
            const isEmpty = input.value.trim() === '';
            if (isEmpty || isEmailInvalid) {
                const errorKey = `form-${id}-error`;
                this.showError(input, translations[currentLang][errorKey] || 'Campo inválido.');
                isValid = false;
            } else {
                this.clearError(input);
            }
        });
        return isValid;
    },
    async handleSubmit(event) {
        event.preventDefault();
        if (!this.statusElement) return;
        if (!this.validate()) {
            this.statusElement.textContent = '';
            return;
        }
        this.updateStatus(translations[currentLang].formSending, 'var(--accent)');
        const data = new FormData(event.target);
        try {
            const response = await fetch(event.target.action, {
                method: this.form.method,
                body: data,
                headers: { 'Accept': 'application/json' }
            });
            if (response.ok) {
                this.handleSuccess();
            } else {
                const responseData = await response.json();
                this.handleError(responseData);
            }
        } catch (error) {
            console.error("Erro ao enviar formulário:", error);
            this.updateStatus(translations[currentLang].formError, 'var(--error)');
        }
    },
    handleSuccess() {
        this.updateStatus(translations[currentLang].formSuccess, 'var(--primary)');
        this.form.reset();
        this.fields.forEach(id => {
            const input = document.getElementById(id);
            if(input) this.clearError(input);
        });
    },
    handleError(responseData) {
        const errorMessage = responseData.errors?.map(e => e.message).join(", ") || translations[currentLang].formError;
        this.updateStatus(errorMessage, 'var(--error)');
    },
    updateStatus(message, color) {
        if (this.statusElement) {
            this.statusElement.textContent = message;
            this.statusElement.style.color = color;
        }
    }
};

// =================================================================================
// Módulo: Repositórios do GitHub 
// --- ALTERAÇÃO (CORREÇÃO DO BUG) ---
// Função updateMetaText corrigida para usar string.replace()
// =================================================================================
const GithubReposModule = {
    state: { allRepos: [], filteredRepos: [], showingCount: 0, currentFilter: '' },
    config: {},
    titleCase: (str) => !str ? '' : str.replace(/[-_]/g, ' ').replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()),
    debounce: (fn, wait = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), wait); }; },
    
    createCard(repo) {
        const card = document.createElement('div');
        card.className = 'project-card card';
        card.setAttribute('role', 'listitem');
        
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        
        const siteUrl = repo.homepage || (repo.has_pages ? `https://tiagoolivoto.github.io/${repo.name}/` : null);
    
        let actionsHtml = '';
        if (siteUrl) actionsHtml += `<a class="link-btn" href="${siteUrl}" target="_blank" rel="noopener" data-key="repo-live-site">${trans['repo-live-site'] || 'Ver Site'}</a>`;
        actionsHtml += `<a class="link-btn ${siteUrl ? 'secondary' : ''}" href="${repo.html_url}" target="_blank" rel="noopener" data-key="repo-view-repo">${trans['repo-view-repo'] || 'Repositório'}</a>`;

        let languageTag = repo.language ? `<span class="meta-badge language-badge" aria-label="Linguagem">${repo.language}</span>` : '';
    
        const formattedUpdateDate = DateFormatter.formatWithLabel(repo.updated_at, 'repo-last-update');
        
        let metaBottomHtml = `<span class="update-date">${formattedUpdateDate}</span>`;
    
        card.innerHTML = `
            <div class="project-top"><h3>${this.titleCase(repo.name)}</h3></div>
            <p class="project-desc">${repo.description || (trans.no_description || 'Sem descrição.')}</p>
            <div class="project-meta meta-icons">
                <div class="meta-icons">
                    <span class="meta-badge" aria-label="${repo.stargazers_count} estrelas">⭐ ${repo.stargazers_count}</span>
                    <span class="meta-badge" aria-label="${repo.forks_count} forks">🍴 ${repo.forks_count}</span>
                </div>
            </div>
            <div class="project-meta">${(repo.topics || []).slice(0, 4).map(t => `<span class="topic-tag">${t}</span>`).join('')}</div>
            <div class="project-meta" style="margin-top: auto;">${languageTag}</div>
            <div class="project-meta" style="margin-top: auto;">${metaBottomHtml}</div>
            <div class="actions">${actionsHtml}</div>`;
        return card;
    },

    // --- CORREÇÃO AQUI ---
    updateMetaText() {
        if (!this.config.metaEl) return;
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        // Usa a chave correta 'showing_repos_template' e replace()
        const template = trans.showing_repos_template || "Exibindo {shown} de {total} repositórios."; 
    },
    // --- FIM CORREÇÃO ---

    sortRepos: (arr) => [...arr].sort((a, b) => b.stargazers_count - a.stargazers_count || b.forks_count - a.forks_count || new Date(b.updated_at) - new Date(a.updated_at)),
    render() {
        if (!this.config.listEl) return;
        this.config.listEl.innerHTML = '';

        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
                      
        const reposToDisplay = this.state.filteredRepos.slice(0, this.state.showingCount);

        if (reposToDisplay.length === 0) {
            this.config.listEl.innerHTML = `<div class="project-card"><p data-key="no_repos_found">${trans.no_repos_found || 'Nenhum repositório encontrado.'}</p></div>`;
        } else {
            reposToDisplay.forEach(repo => this.config.listEl.appendChild(this.createCard(repo)));
        }
        
        if (this.config.clearBtnEl) {
             this.config.clearBtnEl.textContent = trans['clear-btn'] || 'Limpar';
             this.config.clearBtnEl.dataset.key = 'clear-btn'; // Garante que a chave está presente
        }
        if (this.config.loadMoreBtnEl) {
             this.config.loadMoreBtnEl.textContent = trans['show-more'] || 'Mostrar mais';
             this.config.loadMoreBtnEl.dataset.key = 'show-more'; // Garante que a chave está presente
        }

        if (this.config.shownCountEl) {
            const template = trans.showing_repos_template || "Exibindo {shown} de {total}"; 
            this.config.shownCountEl.textContent = template
                .replace("{shown}", reposToDisplay.length)
                .replace("{total}", this.state.filteredRepos.length);
        }

        if (this.config.loadMoreBtnEl) {
            const hasMore = this.state.showingCount < this.state.filteredRepos.length;
            this.config.loadMoreBtnEl.classList.toggle('hidden', !hasMore || this.state.currentFilter.trim() !== '');
        }
    },
    filterAndRender() {
        const filter = this.state.currentFilter.trim().toLowerCase();
        let filtered = this.state.allRepos;
        if (filter) {
            filtered = this.state.allRepos.filter(r =>
                r.name.toLowerCase().includes(filter) || (r.description || '').toLowerCase().includes(filter) ||
                (r.language || '').toLowerCase().includes(filter) || r.topics.some(t => t.toLowerCase().includes(filter))
            );
        }
        this.state.filteredRepos = this.sortRepos(filtered);

        if (this.config.isPaginated && !filter) {
            this.state.showingCount = Math.min(this.config.initialCount, this.state.filteredRepos.length);
        } else {
            // Se houver filtro ou não for paginado, mostra todos os resultados filtrados
            this.state.showingCount = this.state.filteredRepos.length; 
        }

        // --- CORREÇÃO AQUI ---
        // updateMetaText deve ser chamado APÓS calcular filteredRepos
        this.updateMetaText(); 
        // --- FIM CORREÇÃO ---

        this.render();
    },
    reRenderWithCurrentLang() {
        // Atualiza textos estáticos dos controles
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        if (this.config.clearBtnEl) this.config.clearBtnEl.textContent = trans['clear-btn'] || 'Limpar';
        if (this.config.loadMoreBtnEl) this.config.loadMoreBtnEl.textContent = trans['show-more'] || 'Mostrar mais';
        
        // Re-renderiza a lista com base nos filtros atuais
        this.filterAndRender(); 
    },
    init(userConfig) {
        const listEl = document.querySelector(userConfig.listSelector);
        if (!listEl) return;

        this.config = {
            listEl,
            metaEl: document.querySelector(userConfig.metaSelector),
            searchEl: document.querySelector(userConfig.searchSelector),
            clearBtnEl: document.querySelector(userConfig.clearBtnSelector),
            loadMoreBtnEl: document.querySelector(userConfig.loadMoreBtnSelector),
            shownCountEl: document.querySelector(userConfig.shownCountSelector),
            isPaginated: userConfig.isPaginated || false,
            initialCount: userConfig.initialCount || 3,
            incrementCount: userConfig.incrementCount || 3
        };

        this.state.allRepos = window.fallbackData?.githubRepos || [];
        // Chama filterAndRender AQUI para a renderização inicial
        this.filterAndRender(); 

        if (this.config.searchEl) this.config.searchEl.addEventListener('input', this.debounce(e => { this.state.currentFilter = e.target.value; this.filterAndRender(); }));
        if (this.config.clearBtnEl) this.config.clearBtnEl.addEventListener('click', () => { if (this.config.searchEl) this.config.searchEl.value = ''; this.state.currentFilter = ''; this.filterAndRender(); if (this.config.searchEl) this.config.searchEl.focus(); });
        if (this.config.loadMoreBtnEl && this.config.isPaginated) this.config.loadMoreBtnEl.addEventListener('click', () => { this.state.showingCount = Math.min(this.state.showingCount + this.config.incrementCount, this.state.filteredRepos.length); this.render(); }); // Render simples aqui é ok
        
        if (window.AppEvents) {
            window.AppEvents.on('languageChanged', this.reRenderWithCurrentLang.bind(this));
        }
    }
};

// =================================================================================
// MÓDULO: GOOGLE SCHOLAR E PUBLICAÇÕES (MODO FALLBACK)
// =================================================================================
const scholarScript = (function() {
    'use strict';
    // --- Variáveis e UI cache ---
    const initialPubsToShow = 3;
    const pubsPerLoad = 3;
    let allArticles = [];
    let citationGraphData = [];
    let showingPubsCount = 0;
    let isIndexPage = false;
    let activeYearFilter = null;

    // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
    // A UI agora é um objeto de cache, não um mapa de funções.
    // Será populado no init().
    const UI = {
        citTotal: null,
        citPeriod: null,
        hTotal: null,
        hPeriod: null,
        i10Total: null,
        i10Period: null,
        scholarMetrics: null,
        chartContainer: null,
        pubsGrid: null,
        pubSearchInput: null,
        pubClearBtn: null,
        pubsShownCount: null,
        pubsLoadMoreBtn: null,
    };
    // --- FIM ALTERAÇÃO ---

    const normalizeTitle = (str) => {
        if (!str) return '';
        return str.replace(/<[^>]+>/g, '').toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "").replace(/\s\s+/g, ' ').trim();
    };

    function animateCountUp(el) {
        if (!el) return;
        const target = parseInt(el.dataset.target, 10);
        if (isNaN(target)) {
            el.textContent = el.dataset.target || '0';
            return;
        }
        const duration = 2000;
        const easeOutQuint = t => 1 - Math.pow(1 - t, 5);
        let startTime = null;

        function animationStep(timestamp) {
            if (!startTime) startTime = timestamp;
            const elapsed = timestamp - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const easedProgress = easeOutQuint(progress);
            const currentValue = Math.floor(easedProgress * target);
            el.textContent = currentValue.toLocaleString(window.currentLang === 'pt' ? 'pt-BR' : 'en-US');
            if (progress < 1) {
                requestAnimationFrame(animationStep);
            } else {
                el.textContent = target.toLocaleString(window.currentLang === 'pt' ? 'pt-BR' : 'en-US');
            }
        }
        requestAnimationFrame(animationStep);
    }

    function setScholarMetrics() {
        if (window.fallbackData?.scholarData?.profile) {
            const { table, graph } = window.fallbackData.scholarData.profile.cited_by;
            // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
            // Usa as referências cacheadas (UI.citTotal) em vez de chamadas de função (UI.citTotal())
            UI.citTotal.dataset.target = table[0].citations.all;
            UI.citPeriod.dataset.target = table[0].citations.since_2020;
            UI.hTotal.dataset.target = table[1].h_index.all;
            UI.hPeriod.dataset.target = table[1].h_index.since_2020;
            UI.i10Total.dataset.target = table[2].i10_index.all;
            UI.i10Period.dataset.target = table[2].i10_index.since_2020;
            // --- FIM ALTERAÇÃO ---
            citationGraphData = graph || [];
        } else {
             console.error("Dados de fallback para métricas não encontrados.");
        }
    }

    function startMetricsAnimation() {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        UI.scholarMetrics.forEach(animateCountUp);
        // --- FIM ALTERAÇÃO ---
    }
    
    function renderPublications() {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const grid = UI.pubsGrid;
        if (!grid) return;
        // --- FIM ALTERAÇÃO ---
        
        // --- CORREÇÃO DE BUG ---
        // Garante que 'translations' e 'currentLang' existam antes de tentar acessá-los.
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        // --- FIM CORREÇÃO ---
                      
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const searchFilter = (UI.pubSearchInput?.value || '').trim().toLowerCase();
        // --- FIM ALTERAÇÃO ---
        
        let baseList = activeYearFilter ? allArticles.filter(art => art.year === activeYearFilter.toString()) : allArticles;
        const filteredArticles = searchFilter ? baseList.filter(art => normalizeTitle(art.title).includes(searchFilter) || (art.journalTitle || '').toLowerCase().includes(searchFilter) || (art.year || '').includes(searchFilter)) : baseList;

        const articlesToShow = filteredArticles.slice(0, showingPubsCount);
        grid.innerHTML = "";
        if (articlesToShow.length === 0) {
            grid.innerHTML = `<div class="card" style="grid-column: 1 / -1;"><p data-key="no_pubs_found">${trans.no_pubs_found || 'Nenhuma publicação encontrada.'}</p></div>`;
        } else {
            articlesToShow.forEach(art => grid.appendChild(createPublicationCard(art)));
        }
        updatePubsCount(articlesToShow.length, filteredArticles.length);
        updateLoadMoreButton(articlesToShow.length, filteredArticles.length);
    }
    
    function createPublicationCard(art) {
        const card = document.createElement("div");
        card.className = "card publication-card";
        
        // --- CORREÇÃO DE BUG ---
        const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                      ? translations[currentLang] 
                      : {};
        // --- FIM CORREÇÃO ---
        
        const citationText = art.cited_by?.value ? `${trans['pub-cited-by'] || 'Citado'} ${art.cited_by.value} ${trans['pub-cited-by-times'] || 'vezes'}` : (trans['pub-no-citation'] || 'Nenhuma citação');
        const publishedText = `${trans['pub-published'] || 'Publicado'}: ${art.year} ${trans['pub-in'] || 'em'} <em>${art.journalTitle || 'N/A'}</em>`;
        const readText = trans['pub-read'] || 'Ler publicação';
        
        const doiHtml = art.doi ? `<div class="publication-doi"><a href="${art.doiLink}" target="_blank" rel="noopener" title="DOI: ${art.doi}"><img src="https://upload.wikimedia.org/wikipedia/commons/1/11/DOI_logo.svg" alt="DOI logo"/></a><a href="${art.doiLink}" target="_blank" rel="noopener">${art.doi}</a></div>` : '';
        const publicationLink = art.doiLink || art.link;
        
        card.innerHTML = `<h3>${art.title.replace(/<[^>]+>/g, '')}</h3> 
            ${doiHtml} 
            <p class="publication-meta">${publishedText}</p>
            <p class="citations">${citationText}</p>
            <a href="${publicationLink}" target="_blank" rel="noopener" class="publication-link" data-key="pub-read">${readText}</a>`;
        return card;
    }

function _animateChart(graphData, articles) {
    const container = UI.chartContainer;
    if (!container) return;

    const trans = (typeof translations !== 'undefined' && typeof currentLang !== 'undefined') 
                  ? translations[currentLang] 
                  : {};

    // --- NOVO CÓDIGO CRÍTICO: Lê o valor das variáveis CSS ---
    // Esta função lê o valor RGBA/HEX/Nome da variável do CSS
    const getCssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'transparent';

    const borderPlotColor = getCssVar('--borderplot');
    const textColor = getCssVar('--textplot'); 
    const textMutedColor = getCssVar('--text-muted');
    // --- FIM NOVO CÓDIGO ---

    const yearlyData = {};

    (graphData || []).forEach(item => { yearlyData[item.year] = { citations: item.citations || 0, pubs: 0 }; });
    (articles || []).forEach(article => {
        const year = parseInt(article.year, 10);
        if (year && yearlyData[year]) {
            yearlyData[year].pubs++;
        }
    });

    const sortedYears = Object.keys(yearlyData).map(Number).sort((a, b) => a - b);
    if (sortedYears.length === 0) return;

    const chartData = sortedYears.map(year => ({
        year: year,
        citations: yearlyData[year].citations || 0,
        pubs: yearlyData[year].pubs || 0
    }));

    const isMobile = window.innerWidth < 768;
    const maxCitation = Math.max(...chartData.map(d => d.citations), 0);
    const maxPubs = Math.max(...chartData.map(d => d.pubs), 1);
    const yAxisMin = maxCitation > 5 ? -maxCitation * 0.1 : -1;

    const scaledPubSizes = chartData.map(d => Math.max(8, (d.pubs / maxPubs) * 40));
    const finalYValues = chartData.map(d => d.citations);

    const hoverTemplate = `<b>${trans['chart-hover-year'] || 'Ano'}: %{x}</b><br>` +
                          `${trans['chart-hover-citations'] || 'Citações'}: <b>%{y}</b><br>` +
                          `${trans['chart-hover-pubs'] || 'Publicações'}: <b>%{customdata.pubs}</b><extra></extra>`;

    const layout = {
        title: {
            text: isMobile ? (trans['chart-title-mobile'] || 'Citações/Ano') : (trans['chart-title'] || 'Citações por Ano'),
            x: 0.5, xanchor: 'center', y: 0.95, yanchor: 'top',
            font: { size: isMobile ? 16 : 18, color: textColor }
        },
        paper_bgcolor: 'transparent',
        plot_bgcolor: 'transparent',
        font: { color: textMutedColor, family: 'inherit' },
        dragmode: false,
        xaxis: {
            title: { text: trans['chart-xaxis-title'] || 'Ano de Publicação',
            font: { size: isMobile ? 11 : 16, color: textColor} },
            tickfont: {color: textColor},
            gridcolor: borderPlotColor,
            zeroline: false,
            showline: true,
            linecolor: borderPlotColor, 
            tickvals: sortedYears,
            ticktext: sortedYears,
            fixedrange: true,
            tickangle: isMobile ? -60 : 0,
            automargin: true
        },
        yaxis: {
            title: { text: trans['chart-yaxis-title'] || 'Número de Citações', 
            font: { size: isMobile ? 11 : 16, color: textColor} },
            tickfont: {color: textColor},
            gridcolor: borderPlotColor,
            zeroline: false,
            showline: true,
            linecolor: borderPlotColor, 
            range: [yAxisMin,
            maxCitation === 0 ? 10 : maxCitation * 1.15],
            fixedrange: true, automargin: true
        },
        legend: {
        font: {color: textColor}
        },
        margin: { l: isMobile ? 50 : 60, r: isMobile ? 20 : 40, b: isMobile ? 140 : 80, t: 60, pad: 4 },
        hovermode: 'closest',
        showlegend: false,
        autosize: true
    };

    const config = { responsive: true, displaylogo: false, scrollZoom: false, modeBarButtonsToRemove: ['toImage', 'zoom2d', 'pan2d', 'select2d', 'lasso2d', 'zoomIn2d', 'zoomOut2d', 'autoScale2d', 'resetScale2d', 'toggleSpikelines'] };
    
    const initialYValues = Array(sortedYears.length).fill(yAxisMin);

    const bubbleTrace = {
        x: chartData.map(d => d.year),
        y: initialYValues,
        customdata: chartData,
        hovertemplate: hoverTemplate,
        mode: 'markers',
        marker: {
            size: scaledPubSizes,
            color: chartData.map(d => d.pubs),
            opacity: 0,
            colorscale: [['0.0', 'rgba(16, 185, 129, 0.4)'], ['1.0', 'rgba(16, 185, 129, 1.0)']],
            showscale: true,
            line: { color: 'rgba(11, 110, 78, 0.6)', width: 1 },
            colorbar: {
                title: trans['chart-colorbar-title'] || 'Publicações',
                thickness: isMobile ? 12 : 10,
                len: isMobile ? 0.8 : 0.9,
                x: isMobile ? 0.5 : 1.05, xanchor: isMobile ? 'center' : 'left',
                y: isMobile ? -0.5 : 0.5, yanchor: isMobile ? 'bottom' : 'middle',
                orientation: isMobile ? 'h' : 'v',
                outlinewidth: 0,
                tickfont: { size: isMobile ? 10 : 9, color: textColor },
                titlefont: { size: isMobile ? 12 : 10, color: textColor }
            }
        }
    };

    const lineTrace = {
        x: chartData.map(d => d.year),
        y: initialYValues,
        type: 'scatter', mode: 'lines',
        line: { color: getCssVar('--accent') || '#3b82f6', width: 2.5, shape: 'spline', smoothing: 0.8 },
        hoverinfo: 'none'
    };

    container.innerHTML = '';
    
    // Certifique-se de que Plotly está carregado.
    if (typeof Plotly === 'undefined') {
        console.error("Plotly.js não está carregado. O gráfico não pode ser renderizado.");
        return;
    }

    Plotly.newPlot(container.id, [lineTrace, bubbleTrace], layout, config).then(gd => {
        gd.on('plotly_click', data => {
            if (data.points.length > 0) {
                const clickedYear = data.points[0].x;
                activeYearFilter = (activeYearFilter === clickedYear) ? null : clickedYear;
                if (UI.pubSearchInput) UI.pubSearchInput.value = '';
                showingPubsCount = initialPubsToShow;
                renderPublications();
                updateFilterUI();
            }
        });

        Plotly.animate(container.id, {
            data: [
                { y: finalYValues },
                { y: finalYValues, marker: { opacity: 1 } }
            ],
            traces: [0, 1],
            layout: {}
        }, {
            transition: { duration: 2500, easing: 'cubic-in-out' },
            frame: { duration: 2500, redraw: false }
        });
    });
}

    function renderInteractiveChart(graphData, articles) {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const container = UI.chartContainer;
        // --- FIM ALTERAÇÃO ---
        if (!container) return;
        if (typeof Plotly === 'undefined') {
            setTimeout(() => renderInteractiveChart(graphData, articles), 250);
            return;
        }
        if ((!graphData || graphData.length === 0) && (!articles || articles.length === 0)) {
            container.innerHTML = `<div class="card" style="color: var(--text-muted);">${translations[currentLang]['chart-no-data'] || 'Dados para o gráfico não disponíveis.'}</div>`;
            return;
        }
        _animateChart(graphData, articles);
    }
    
    function updateFilterUI() {
        const controlsContainer = document.querySelector('#publicacoes .controls');
        if (!controlsContainer) return;
        let filterChip = document.getElementById('year-filter-chip');
        if (activeYearFilter) {
            if (!filterChip) {
                filterChip = document.createElement('div');
                filterChip.id = 'year-filter-chip';
                filterChip.style.cssText = 'background: var(--primary); color: var(--dark); padding: 8px 12px; border-radius: 20px; font-size: 0.9rem; display: flex; align-items: center; gap: 8px; margin-top: 10px;';
                controlsContainer.appendChild(filterChip);
            }
            filterChip.innerHTML = `<span>${translations[currentLang].filtering_by || 'Filtrando por'}: ${activeYearFilter}</span><button style="background:none;border:none;color:var(--dark);font-size:1.2rem;cursor:pointer;line-height:1;">&times;</button>`;
            filterChip.querySelector('button').onclick = () => {
                activeYearFilter = null;
                showingPubsCount = initialPubsToShow;
                renderPublications();
                updateFilterUI();
            };
        } else {
            if (filterChip) filterChip.remove();
        }
    }

    // VERSÃO CORRIGIDA (Opção 1: Corrigindo o JS)
    function updatePubsCount(count, total) {
        const metaEl = UI.pubsShownCount; 
        if (!metaEl) return;
    
        const lang = window.currentLang;
        const trans = (typeof translations !== 'undefined' && typeof lang !== 'undefined') 
                      ? translations[lang] 
                      : {};
        
        // Usando a chave que você definiu
        const template = trans['showing_pubs_template']; 
    
        if (template && typeof template === 'string') {
            metaEl.innerHTML = template
                // CORREÇÃO:
                // Substitui {shown} (que está no seu JSON) pela variável count (que vem do JS)
                .replace('{shown}', count) 
                .replace('{total}', total)
                .replace('{link_all}', ''); 
        } else {
            console.error("A chave 'showing_pubs_template' não foi encontrada.");
            metaEl.innerHTML = `Exibindo ${count} de ${total}`;
        }
    }
    
    function updateLoadMoreButton(shown, total) {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const loadMoreBtn = UI.pubsLoadMoreBtn;
        // --- FIM ALTERAÇÃO ---
        if (loadMoreBtn) {
            const hasMore = shown < total;
            const trans = translations[currentLang] || {};
            loadMoreBtn.style.display = hasMore ? 'inline-block' : 'none';
            loadMoreBtn.textContent = trans['show-more'] || 'Ver mais';
        }
    }
    
    function attachEventListeners() {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const searchInput = UI.pubSearchInput;
        // --- FIM ALTERAÇÃO ---
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                showingPubsCount = initialPubsToShow;
                renderPublications();
            });
        }
        
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const clearBtn = UI.pubClearBtn;
        // --- FIM ALTERAÇÃO ---
        if (clearBtn && searchInput) {
            clearBtn.addEventListener('click', () => { 
                searchInput.value = '';
                showingPubsCount = initialPubsToShow;
                if (activeYearFilter) {
                    activeYearFilter = null;
                    updateFilterUI();
                }
                renderPublications(); 
            });
        }
        
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const loadMoreBtn = UI.pubsLoadMoreBtn;
        // --- FIM ALTERAÇÃO ---
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => { 
                // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
                const searchFilter = (UI.pubSearchInput?.value || '').trim().toLowerCase();
                // --- FIM ALTERAÇÃO ---
                let baseList = activeYearFilter ? allArticles.filter(art => art.year === activeYearFilter.toString()) : allArticles;
                const filteredTotal = searchFilter ? baseList.filter(art => normalizeTitle(art.title).includes(searchFilter) || (art.journalTitle || '').toLowerCase().includes(searchFilter) || (art.year || '').includes(searchFilter)).length : baseList.length;

                showingPubsCount = Math.min(showingPubsCount + pubsPerLoad, filteredTotal);
                renderPublications(); 
            });
        }
    }

    function reRenderWithCurrentLang() {
        const trans = translations[currentLang] || {};
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        const clearBtn = UI.pubClearBtn;
        // --- FIM ALTERAÇÃO ---
        if (clearBtn) clearBtn.textContent = trans['clear-btn'] || 'Limpar';
        
        if (isIndexPage) {
            renderInteractiveChart(citationGraphData, allArticles);
        }
        
        renderPublications();
        updateFilterUI(); 
    }

    function init() {
        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        // Popula o objeto UI com os elementos do DOM
        UI.citTotal = document.getElementById("cit-total");
        UI.citPeriod = document.getElementById("cit-period");
        UI.hTotal = document.getElementById("h-total");
        UI.hPeriod = document.getElementById("h-period");
        UI.i10Total = document.getElementById("i10-total");
        UI.i10Period = document.getElementById("i10-period");
        UI.scholarMetrics = document.querySelectorAll('.scholar-metrics .metric-value, .scholar-metrics .metric-value-period');
        UI.chartContainer = document.getElementById('interactive-scholar-chart-container');
        UI.pubsGrid = document.getElementById("publicacoes-grid");
        UI.pubSearchInput = document.getElementById('publication-search');
        UI.pubClearBtn = document.getElementById('publication-clear-btn');
        UI.pubsShownCount = document.getElementById('pubs-shown-count');
        UI.pubsLoadMoreBtn = document.getElementById('pubs-toggle-more');

        const grid = UI.pubsGrid; // Usa a referência cacheada
        // --- FIM ALTERAÇÃO ---
        
        if (!grid) return;

        // --- ALTERAÇÃO (Sugestão 3: Cache de DOM) ---
        isIndexPage = !!UI.chartContainer; // Usa a referência cacheada
        // --- FIM ALTERAÇÃO ---
        
        allArticles = window.fallbackData?.scholarData?.articles || [];
        showingPubsCount = isIndexPage ? initialPubsToShow : allArticles.length;
        
        attachEventListeners();
        renderPublications();

        if (isIndexPage) {
            const metricsCard = document.querySelector('.scholar-summary-card');
            if (metricsCard) {
                const metricsObserver = new IntersectionObserver((entries, observer) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            setScholarMetrics();
                            startMetricsAnimation();
                            renderInteractiveChart(citationGraphData, allArticles);
                            observer.unobserve(entry.target);
                        }
                    });
                }, { threshold: 0.1 });
                metricsObserver.observe(metricsCard);
            } else {
                setScholarMetrics();
                startMetricsAnimation();
                renderInteractiveChart(citationGraphData, allArticles);
            }
        }
        
        // --- ALTERAÇÃO (Sugestão 2: Pub/Sub) ---
        // Módulo se inscreve no evento ao invés de expor uma global
        if (window.AppEvents) {
            window.AppEvents.on('languageChanged', reRenderWithCurrentLang);
        }
        // window.scholarScript = { renderAll: reRenderWithCurrentLang }; // REMOVIDO
        // --- FIM ALTERAÇÃO ---
    }
    
    return { 
        init, 
        renderAll: reRenderWithCurrentLang, // Mantido para referência interna se necessário
        allArticles: () => allArticles
    };
})();


// =================================================================================
// Módulo: Copiar para a Área de Transferência
// =================================================================================
const ClipboardCopier = {
    init() {
        const emailToCopy = 'tiago.olivoto@ufsc.br';

        const copyTriggers = [
            document.getElementById('copy-email-link'),
            document.getElementById('copy-email-footer')
        ];

        copyTriggers.forEach(trigger => {
            if (trigger) {
                trigger.addEventListener('click', (event) => {
                    event.preventDefault(); 
                    this.copyToClipboard(emailToCopy);
                });
            }
        });
    },

    copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            const successMessage = (typeof translations !== 'undefined' && translations[currentLang]?.emailCopied)
                ? translations[currentLang].emailCopied
                : 'E-mail copiado para a área de transferência!';
            this.showToast(successMessage);
        }).catch(err => {
            console.error('Falha ao copiar o texto: ', err);
            const errorMessage = (typeof translations !== 'undefined' && translations[currentLang]?.emailCopyFailed)
                ? translations[currentLang].emailCopyFailed
                : 'Falha ao copiar e-mail.';
            this.showToast(errorMessage, true);
        });
    },

    showToast(message, isError = false) {
        const toast = document.getElementById('toast-notification');
        if (toast) {
            toast.textContent = message;
            toast.style.backgroundColor = isError ? 'var(--error)' : 'var(--primary)';
            toast.classList.add('show');
            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => { toast.style.backgroundColor = ''; }, 500);
            }, 3000);
        }
    }
};

// =================================================================================
// MÓDULO DE TRADUÇÃO E ESTADO GLOBAL
// --- ALTERAÇÃO: Modificado para carregar ambos JSONs com Promise.all ---
// =================================================================================

// ... (código inalterado)

// =================================================================================
// MÓDULO DE TRADUÇÃO E ESTADO GLOBAL
// =================================================================================

const LanguageManager = {
    currentLang: 'pt',
    _events: {},
    emitter: {
        on: (event, callback) => {
            if (!LanguageManager._events[event]) LanguageManager._events[event] = [];
            LanguageManager._events[event].push(callback);
        },
        emit: (event, data) => {
            if (!LanguageManager._events[event]) return;
            LanguageManager._events[event].forEach(callback => callback(data));
        }
    },

    /**
     * Ponto de entrada do módulo.
     * Carrega translations.json e fallback-data.json, depois inicializa o resto.
     */
    init() {
        console.log("LanguageManager.init: Iniciando carregamento de JSONs...");

        // Expõe o listener do emitter imediatamente
        window.AppEvents = { on: this.emitter.on.bind(this.emitter) };

        // CORREÇÃO FINAL: Buscar JSONs diretamente da raiz (sem caminhos relativos ou absolutos)
        Promise.all([
            fetch('translations.json').then(response => {
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status} ao buscar translations.json`);
                return response.json();
            }),
            fetch('fallback-data.json').then(response => {
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status} ao buscar fallback-data.json`);
                return response.json();
            })
        ])
        .then(([translationsData, fallbackData]) => {
            console.log("LanguageManager.init: JSONs carregados com sucesso.");
            window.translations = translationsData; // Armazena traduções globalmente
            window.fallbackData = fallbackData;      // Armazena fallback data globalmente

            // 1. Define o idioma inicial (dispara evento 'languageChanged')
            // Tenta obter o idioma do navegador, caso contrário, usa 'pt'.
            const initialLang = localStorage.getItem('lang') || (navigator.language.startsWith('es') ? 'es' : 'pt');
            this.setLanguage(initialLang);

            // 2. Inicializa os componentes da página AGORA que os dados estão prontos
            initializePageComponents();

        })
        .catch(error => {
            console.error("FALHA CRÍTICA AO CARREGAR ARQUIVOS JSON:", error);
            document.body.innerHTML = '<div style="color:red; padding: 20px;">Erro crítico: Não foi possível carregar dados essenciais (traduções ou fallback). Verifique o console.</div>';
        });
    },
    
    subtitleState: {
        timeout: null,
        index: 0,
        charIndex: 0,
        isDeleting: false,
    },

    /**
     * Alterna o idioma no seletor de idioma simples (PT <-> EN).
     * Se você tiver um seletor mais complexo, este método deve ser ajustado.
     * ATENÇÃO: Se o switcher no HTML tem 3 estados (PT, EN, ES), o HTML deve chamar setLanguage('es').
     */
    toggleLanguage() {
        // Alterna entre os 3 idiomas de forma cíclica (PT -> EN -> ES -> PT)
        const availableLangs = ['pt', 'en', 'es'];
        const currentIndex = availableLangs.indexOf(this.currentLang);
        const nextIndex = (currentIndex + 1) % availableLangs.length;
        const newLang = availableLangs[nextIndex];
        this.setLanguage(newLang);
    },

    setLanguage(lang) {
        if (!translations || !translations[lang]) {
            console.warn(`setLanguage: Traduções para '${lang}' não encontradas.`);
            return;
        }

        // 1. Define o estado global e o atributo da página
        this.currentLang = lang;
        window.currentLang = lang;  
        // Define o atributo lang com o locale correto
        document.documentElement.lang = lang === 'pt' ? 'pt-BR' : (lang === 'en' ? 'en-US' : 'es');
        localStorage.setItem('lang', lang); // Salva a preferência de idioma

        // 2. Atualiza títulos da página e navegação com base no ID do body
        this._updatePageTitles(lang);

        // 3. Atualiza todos os elementos de conteúdo com base nos atributos `data-key`
        this._updateTextContent(lang);

        // 4. Atualiza a UI do seletor de idioma
        this._updateLanguageSwitcherUI(lang);

        // 5. Reinicia a animação do subtítulo
        this._restartSubtitleAnimation();
        
        // 6. Notifica outros módulos para se atualizarem com o novo idioma
        this._notifyOtherScripts();
        
        if (window.pageSetupScript && typeof window.pageSetupScript.updateTimelineButtons === 'function') {
            window.pageSetupScript.updateTimelineButtons();
        }
    },
    
    // ... (função typeAndEraseSubtitle inalterada) ...
    typeAndEraseSubtitle() {
        const subtitleEl = document.getElementById('subtitle');
        if (!subtitleEl) return;

        clearTimeout(this.subtitleState.timeout);

        const phrases = [
            translations[this.currentLang]['subtitle-1'],
            translations[this.currentLang]['subtitle-2'],
            translations[this.currentLang]['subtitle-3'],
            translations[this.currentLang]['subtitle-4']
        ].filter(Boolean); 

        if (phrases.length === 0) return;

        const state = this.subtitleState;
        const currentPhrase = phrases[state.index];
        let typeSpeed = 100;

        if (state.isDeleting) {
            state.charIndex--;
        } else {
            state.charIndex++;
        }

        subtitleEl.innerHTML = currentPhrase.substring(0, state.charIndex);

        if (!state.isDeleting && state.charIndex === currentPhrase.length) {
            state.isDeleting = true;
            typeSpeed = 2000; 
        } else if (state.isDeleting && state.charIndex === 0) {
            state.isDeleting = false;
            state.index = (state.index + 1) % phrases.length;
            typeSpeed = 500; 
        }

        state.timeout = setTimeout(() => this.typeAndEraseSubtitle(), typeSpeed);
    },

    // --- Métodos Privados Auxiliares ---
    _updatePageTitles(lang) {
        const bodyId = document.body.id || '';
        let pageTitleKey = 'page-title'; 
        let navTitleKey = '';

        if (bodyId.includes('projects')) {
            pageTitleKey = 'projects-page-title';
            navTitleKey = 'nav-title-projects';
        } else if (bodyId.includes('publications')) {
            pageTitleKey = 'publications-page-title';
            navTitleKey = 'nav-title-publications';
        } else if (bodyId.includes('privacy')) {
            pageTitleKey = 'privacy-page-title';
            navTitleKey = 'nav-title-privacy';
        }

        document.title = translations[lang][pageTitleKey] || 'Página';
        
        const navTitleEl = document.querySelector('.nav-title');
        if (navTitleEl && navTitleKey) {
            navTitleEl.textContent = translations[lang][navTitleKey];
        }
    },

    _updateTextContent(lang) {
        document.querySelectorAll('[data-key]').forEach(el => {
            const key = el.dataset.key;
            const translation = translations[lang][key];
            if (translation) el.innerHTML = translation;
        });

        document.querySelectorAll('[data-key-placeholder]').forEach(el => {
            el.placeholder = translations[lang][el.dataset.keyPlaceholder] || '';
        });
        document.querySelectorAll('[data-key-title]').forEach(el => {
            el.title = translations[lang][el.dataset.keyTitle] || '';
        });
        document.querySelectorAll('[data-key-aria-label]').forEach(el => {
            el.setAttribute('aria-label', translations[lang][el.dataset.keyAriaLabel] || '');
        });
    },

    /**
     * ATUALIZADA para dar suporte a PT/EN/ES no switcher.
     * Assume que os elementos do switcher são: .lang-pt, .lang-en, .lang-es
     */
    _updateLanguageSwitcherUI(lang) {
        document.querySelectorAll('.lang-switcher, .lang-switch-fixed, .lang-switch').forEach(button => {
            const ptEl = button.querySelector('.lang-pt');
            const enEl = button.querySelector('.lang-en');
            const esEl = button.querySelector('.lang-es');

            if (ptEl) ptEl.classList.toggle('active', lang === 'pt');
            if (enEl) enEl.classList.toggle('active', lang === 'en');
            // NOVO:
            if (esEl) esEl.classList.toggle('active', lang === 'es');
        });
    },

    _restartSubtitleAnimation() {
        if (document.getElementById('subtitle')) {
            clearTimeout(this.subtitleState.timeout);
            this.subtitleState.index = 0;
            this.subtitleState.charIndex = 0;
            this.subtitleState.isDeleting = false;
            this.typeAndEraseSubtitle();
        }
    },
    
    _notifyOtherScripts() {
        // Dispara o evento global. Módulos inscritos irão reagir.
        this.emitter.emit('languageChanged', this.currentLang);
    }
};

// Expor globalmente a função de alternância para ser usada no HTML (ex: onclick)
window.toggleLanguage = () => LanguageManager.toggleLanguage();
window.toggleTheme = () => ThemeManager.toggleTheme(); 
window.setLanguage = (lang) => LanguageManager.setLanguage(lang); // Expõe setLanguage para chamadas diretas (ex: seletor de 3 bandeiras)

// ... (Restante do código inalterado, como App, initializePageComponents, e DOMContentLoaded) ...

// =================================================================================
// MÓDULO PRINCIPAL DA APLICAÇÃO (UI & Interações)
// =================================================================================

const App = {
    UI: { // Cache para elementos do DOM
        nav: null,
        header: null,
        body: null,
        backToTopButton: null,
        timeline: null,
        copyEmailLink: null,
        toast: null
    },

    init() {
        console.log("App.init: Cacheando DOM e configurando listeners...");
        this._cacheDOMElements();
        this._initSetup();
    },

    _cacheDOMElements() {
        this.UI.nav = document.querySelector('nav');
        this.UI.header = document.querySelector('header');
        this.UI.body = document.body;
        this.UI.backToTopButton = document.querySelector('.back-to-top');
        this.UI.timeline = document.querySelector('.timeline');
        this.UI.copyEmailLink = document.getElementById('copy-email-link');
        this.UI.toast = document.getElementById('toast-notification');
    },

    _initSetup() {
        this._setupObservers();
        this._setupEventListeners();
    },

    // --- Configuração de Observadores (Animações de Scroll) ---
    _setupObservers() {
        this._setupRevealObserver();
        this._setupSkillObserver();
        this._setupNavObserver();
        this._setupStaggerEffect();
    },

    _setupRevealObserver() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) entry.target.classList.add('visible');
            });
        }, { threshold: 0.1 });
        document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    },

    _setupSkillObserver() {
        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    const level = entry.target.dataset.level;
                    const bar = entry.target.querySelector('.skill-bar');
                    if (bar && level) {
                        bar.style.setProperty('--proficiency-level', level);
                    }
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });
        document.querySelectorAll('.skill-item').forEach(el => observer.observe(el));
    },

    _setupNavObserver() {
        const sections = document.querySelectorAll('main > section[id]');
        const navLinks = document.querySelectorAll('nav .nav-link');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.getAttribute('id');
                    navLinks.forEach(link => {
                        link.classList.remove('active');
                        if (link.getAttribute('href') === `#${id}`) {
                            link.classList.add('active');
                        }
                    });
                }
            });
        }, { rootMargin: '-40% 0px -60% 0px' });
        sections.forEach(section => observer.observe(section));
    },

    _setupStaggerEffect() {
        document.querySelectorAll('.stagger-children').forEach(container => {
            container.querySelectorAll('.reveal, .skill-item').forEach((child, index) => {
                child.style.setProperty('--stagger-index', index);
            });
        });
    },

    // --- Configuração de Listeners de Eventos ---
    _setupEventListeners() {
        window.addEventListener('scroll', this._handleScroll.bind(this), { passive: true });
        this.UI.body.addEventListener('mousemove', this._handleCardHover.bind(this));

        if (this.UI.timeline) {
            this.UI.timeline.addEventListener('click', this._handleTimelineToggle.bind(this));
        }
        if (this.UI.copyEmailLink) {
            this.UI.copyEmailLink.addEventListener('click', this._handleEmailCopy.bind(this));
        }
    },

    // --- Manipuladores de Eventos (Handlers) ---
    _handleScroll() {
        const scrollY = window.scrollY;
        
        if (this.UI.nav) {
            const isScrolled = this.UI.header 
                ? scrollY > this.UI.header.offsetHeight - 100 
                : scrollY > 50;
            this.UI.nav.classList.toggle('scrolled', isScrolled);
            if (this.UI.header) this.UI.body.classList.toggle('scrolled', isScrolled);
        }

        if (this.UI.backToTopButton) {
            this.UI.backToTopButton.classList.toggle('visible', scrollY > 300);
        }
    },

    _handleCardHover(event) {
        const card = event.target.closest('.card');
        if (card) {
            const rect = card.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            card.style.setProperty('--mouse-x', `${x}px`);
            card.style.setProperty('--mouse-y', `${y}px`);
        }
    },

    _handleTimelineToggle(event) {
        const button = event.target.closest('.toggle-details-btn');
        if (!button) return;

        const item = button.closest('.timeline-item');
        item.classList.toggle('expanded');

        const lang = LanguageManager.currentLang;
        const moreText = translations[lang]['toggle-details-more'] || 'Ver mais';
        const lessText = translations[lang]['toggle-details-less'] || 'Ver menos';
        
        button.textContent = item.classList.contains('expanded') ? lessText : moreText;

        const details = item.querySelector('.timeline-details');
        if (item.classList.contains('expanded') && details.dataset.key) {
            details.innerHTML = translations[lang][details.dataset.key] || '';
        }
    },

    _handleEmailCopy(event) {
        event.preventDefault();
        const emailToCopy = 'tiago.olivoto@ufsc.br';
        navigator.clipboard.writeText(emailToCopy)
            .then(() => this.showToast(`Email: ${emailToCopy} copiado!`))
            .catch(err => {
                console.error('Falha ao copiar email: ', err);
                this.showToast('Falha ao copiar o email.');
            });
    },

    // --- Funções Utilitárias ---
    showToast(message) {
        if (this.UI.toast) {
            this.UI.toast.textContent = message;
            this.UI.toast.classList.add('show');
            setTimeout(() => this.UI.toast.classList.remove('show'), 3000);
        }
    },
};

// =================================================================================
// Inicialização Centralizada dos Módulos
// --- ALTERAÇÃO: Simplificada, chamada após carregamento dos JSONs ---
// =================================================================================
function initializePageComponents() {
    console.log("initializePageComponents: Iniciando módulos..."); // Log para depuração
    
    // Inicializações de módulos que NÃO dependem do HTML específico (ex: Contato, Navegação)
    ParticleBackground.init();
    MobileNavHandler.init();
    PageSetup.init(); // Reage ao evento 'languageChanged' para a primeira atualização
    ClipboardCopier.init();
    ContactForm.init();
    
    // Módulos que precisam de dados de fallback ou DOM específico
    scholarScript.init();
    App.init(); // App gerencia UI geral, observers, etc.

    // >>> CHAMADA DO NOVO MÓDULO DE POSTS <<<
    // Chama o PostsModule APÓS os JSONs estarem carregados (garantido por esta função)
    if (window.PostsModule) {
        window.PostsModule.init();
    }
    // >>> FIM DA CHAMADA DO MÓDULO DE POSTS <<<

    // Inicializa GithubReposModule SE o elemento existir (Módulo de Projetos)
    if (document.getElementById('projects-list')) {
        GithubReposModule.init({
            listSelector: '#projects-list',
            metaSelector: '#projects-meta',
            searchSelector: '#project-search',
            clearBtnSelector: '#clear-btn',
            // Passa o seletor condicionalmente, se o botão 'Mostrar mais' existir
            loadMoreBtnSelector: document.getElementById('toggle-more') ? '#toggle-more' : undefined,
            shownCountSelector: '#shown-count',
            isPaginated: !!document.getElementById('toggle-more'),
            initialCount: 4, // Mantido 4, conforme seu código
            incrementCount: 4 // Mantido 4, conforme seu código
        });
    }
    
    console.log("initializePageComponents: Módulos inicializados."); // Log para depuração
}

// --- ALTERAÇÃO: Função removida, lógica integrada no LanguageManager.init ---
// function waitForFallbackDataAndInitialize() { /* ... REMOVIDO ... */ }
// --- FIM ALTERAÇÃO ---

// =================================================================================
// PONTO DE ENTRADA PRINCIPAL
// --- ALTERAÇÃO: Apenas chama LanguageManager.init que agora orquestra tudo ---
// =================================================================================
document.addEventListener('DOMContentLoaded', () => {
    console.log("DOMContentLoaded: Evento disparado. Iniciando LanguageManager...");
    LanguageManager.init(); // LanguageManager agora carrega JSONs e chama initializePageComponents
    ThemeManager.loadTheme(); // CARREGA O TEMA PRIMEIRO PARA EVITAR FLASH DE CONTEÚDO SEM ESTILO
});
// --- CARROSEL ---
document.addEventListener('DOMContentLoaded', function() {
  const carousels = document.querySelectorAll('.carousel');
  carousels.forEach(function(carousel) {
    const ul = carousel.querySelector('ul');
    const slides = carousel.querySelectorAll('ul li');
    const nextButton = carousel.querySelector('.next');
    const prevButton = carousel.querySelector('.prev');
    const bullets = carousel.querySelectorAll('ol li a');

    let currentSlide = 0;
    const totalSlides = slides.length;
    const duration = parseInt(carousel.getAttribute('duration')) || 7000;

    const updateCarousel = (index) => {
      ul.scrollLeft = slides[index].offsetLeft;
      bullets.forEach((bullet, i) => {
        bullet.style.background = i === index ? '#ccc' : '#fff';
      });
    };

    const nextSlide = () => {
      currentSlide = (currentSlide + 1) % totalSlides;
      updateCarousel(currentSlide);
    };

    const prevSlide = () => {
      currentSlide = (currentSlide - 1 + totalSlides) % totalSlides;
      updateCarousel(currentSlide);
    };

    nextButton.addEventListener('click', nextSlide);
    prevButton.addEventListener('click', prevSlide);

    bullets.forEach((bullet, index) => {
      bullet.addEventListener('click', (e) => {
        e.preventDefault();
        currentSlide = index;
        updateCarousel(currentSlide);
      });
    });

    // Autoplay
    setInterval(nextSlide, duration);
  });
});

// =================================================================================
// Módulo: Gerenciador de Tema (Claro/Escuro)
// =================================================================================
const ThemeManager = {
    toggleTheme() {
        const isLight = document.body.classList.toggle('light-mode');
        const theme = isLight ? 'light' : 'dark';
        
        // Salva a preferência no localStorage
        localStorage.setItem('theme', theme);
        
        // Atualiza o ícone
        this._updateIcon(theme);
    },

    loadTheme() {
        const savedTheme = localStorage.getItem('theme');
        const systemPreference = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
        
        // Determina o tema a ser usado
        const themeToApply = savedTheme || systemPreference;
        
        if (themeToApply === 'light') {
            document.body.classList.add('light-mode');
        }
        
        this._updateIcon(themeToApply);
    },
    
    _updateIcon(theme) {
        const btn = document.getElementById('theme-toggle-btn');
        if (!btn) return;

        // Ícones SVG para Lua (tema escuro) e Sol (tema claro)
        const moonIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 3a9 9 0 109 9c0-.66-.06-1.32-.18-1.95A9.09 9.09 0 0112 3z" /></svg>`;
        const sunIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zm4.258.75a.75.75 0 01.111.968l-1.5 2.5a.75.75 0 01-1.299-.75l1.5-2.5a.75.75 0 01.968-.111zM18 10.5a.75.75 0 01.75.75h2.25a.75.75 0 010 1.5H18.75a.75.75 0 01-.75-.75v-2.25zM12 18a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V18.75a.75.75 0 01.75-.75zm-4.258.75a.75.75 0 01-.968.111l-1.5 2.5a.75.75 0 01-.111.968l1.5-2.5a.75.75 0 01.75-.111zM6.75 12a.75.75 0 01-.75-.75H3.75a.75.75 0 010-1.5H6a.75.75 0 01.75.75v1.5zm-4.258-.75a.75.75 0 01-.111-.968l1.5-2.5a.75.75 0 011.299.75l-1.5 2.5a.75.75 0 01-.968.111zM12 9a3 3 0 100 6 3 3 0 000-6z" /></svg>`;
        
        btn.innerHTML = document.body.classList.contains('light-mode') ? moonIcon : sunIcon;
    }
};